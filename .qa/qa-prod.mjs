import fs from 'node:fs'
import path from 'node:path'
import {
  launchBrowser, settle, recorder, captureConsole, freshProfile,
  screenshot, clickText, hasText, QA_DIR, sleep,
} from './lib.mjs'
import { buildTestData } from './seed.mjs'

const PROD = 'http://localhost:4173'
const R = recorder('生产构建与路由验收')
const profile = freshProfile('prod')
const browser = await launchBrowser({ userDataDir: profile })
const page = await browser.newPage()
const logs = captureConsole(page)
const downloadDir = path.join(QA_DIR, 'downloads-prod')
fs.mkdirSync(downloadDir, { recursive: true })
const downloadCdp = await page.createCDPSession()
await downloadCdp.send('Page.setDownloadBehavior', { behavior: 'allow', downloadPath: downloadDir })
const chunks = []
page.on('response', (res) => {
  const url = res.url()
  if (/SettingsView|NoteEditorView/.test(url) && url.endsWith('.js')) {
    chunks.push({ name: url.split('/').pop(), status: res.status() })
  }
})

async function gotoProd(route = '/') {
  const response = await page.goto(`${PROD}${route}`, { waitUntil: 'domcontentloaded' })
  await settle(page)
  // Settings fires two async IndexedDB reads on mount. Reloading the whole
  // origin before they settle can leave a transient browser-level IDB lock in
  // headless Chromium (the app itself uses SPA navigation and never reloads).
  // Wait for that work to finish before the next full page navigation.
  if (route === '/settings') await settle(page, 1200)
  return response
}

async function applyProdSeed() {
  await gotoProd('/')
  await page.evaluate(
    (pairs) => {
      for (const [key, value] of pairs) window.localStorage.setItem(key, value)
    },
    Object.entries(buildTestData()).map(([key, value]) => [key, JSON.stringify(value)]),
  )
  await gotoProd('/')
}

const routes = [
  '/', '/tasks', '/projects', '/projects/p-alpha', '/notes', '/notes/n-rich',
  '/notes/new', '/ideas', '/ideas/i-open', '/settings',
]

try {
  await applyProdSeed()

  console.log('\n--- 生产路由 ---')
  for (const route of routes) {
    const response = await gotoProd(route)
    const rendered = await page.$eval('#app', (el) => el.children.length > 0)
    R.check(`R ${route} 返回 200/304 且正常渲染`, (response.status() === 200 || response.status() === 304) && rendered, `status=${response.status()}`)
  }
  await gotoProd('/not-a-real-page')
  R.check('R11 未知路由回退到首页', await hasText(page, '让今天的工作'))

  console.log('\n--- 懒加载与静态资源 ---')
  R.check('R12 设置页懒加载 chunk 加载成功', chunks.some((c) => c.name.startsWith('SettingsView') && c.status === 200), JSON.stringify(chunks))
  R.check('R13 富文本编辑器懒加载 chunk 加载成功', chunks.some((c) => c.name.startsWith('NoteEditorView') && c.status === 200), JSON.stringify(chunks))
  const faviconStatus = await page.evaluate(async () => (await fetch('/favicon.svg')).status)
  R.check('R14 favicon 静态资源路径正确', faviconStatus === 200, `status=${faviconStatus}`)

  console.log('\n--- 生产环境交互与图片 ---')
  await gotoProd('/')
  const cards = await page.$$('.stat')
  await cards[2].click()
  await settle(page, 280)
  R.check('R15 生产环境统计卡深链跳转正常', page.url().endsWith('/tasks?status=completed'), page.url())
  R.check('R16 生产环境 query 预置筛选生效', (await page.$$('.task-card')).length === 1)

  const pngPath = path.join(QA_DIR, 'tmp', 'qa-image.png')
  if (!fs.existsSync(pngPath)) {
    fs.writeFileSync(
      pngPath,
      Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64'),
    )
  }
  await gotoProd('/notes/new')
  await settle(page, 550)
  await page.$eval('#editor-title', (el) => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(el, 'QA-生产环境图片笔记')
    el.dispatchEvent(new Event('input', { bubbles: true }))
  })
  await page.click('.ProseMirror')
  await page.keyboard.type('QA 生产环境正文，用于验证富文本保存。')
  const fileInput = await page.$('input[type="file"]')
  await fileInput.uploadFile(pngPath)
  // First insert on a fresh origin also creates the IndexedDB store, so wait
  // for the real node instead of assuming a fixed delay.
  await page.waitForSelector('.ProseMirror img', { timeout: 15000 }).catch(() => {})
  await settle(page, 350)
  const editorImages = await page.$$('.ProseMirror img')
  console.log(`  [debug] 编辑器内图片节点=${editorImages.length}`)
  await clickText(page, 'button', '保存笔记', { required: true })
  await settle(page, 1200)
  const savedNotes = await page.evaluate(() => {
    try {
      return JSON.parse(window.localStorage.getItem('mindspace.notes.v1')).notes
    } catch {
      return []
    }
  })
  const created = savedNotes.find((note) => note.title === 'QA-生产环境图片笔记')
  console.log(`  [debug] 保存后笔记=${JSON.stringify(savedNotes.map((n) => ({ t: n.title, c: n.content.slice(0, 90) })))}`)
  R.check('R17 生产环境笔记保存成功', !!created, page.url())
  R.check('R17b 生产环境图片引用写入正文', (created?.content ?? '').includes('mindspace:image/'), (created?.content ?? '').slice(0, 120))
  let imgSrc = ''
  if (created) {
    await gotoProd(`/notes/${created.id}`)
    await settle(page, 550)
    imgSrc = await page.evaluate(() => document.querySelector('.note-prose img')?.getAttribute('src') ?? '')
  }
  R.check('R18 生产环境笔记图片可正常加载', imgSrc.startsWith('blob:'), imgSrc.slice(0, 60))

  console.log('\n--- 生产环境图片预览（阶段八） ---')
  const prodImage = await page.$('.note-prose img[data-image-id]')
  if (!prodImage) {
    R.check('R18b 生产环境可打开图片预览层', false, '正文中未找到已 hydrate 的图片节点')
    R.check('R18c 生产环境预览缩放可用', false, ' skipped: no image')
    R.check('R18d 生产环境 ESC 可关闭图片预览', false, ' skipped: no image')
  } else {
    await prodImage.click()
    await page
      .waitForSelector('[data-testid="image-lightbox"]', { visible: true, timeout: 10000 })
      .catch(() => {})
    R.check('R18b 生产环境可打开图片预览层', !!(await page.$('[data-testid="image-lightbox"]')))
    const readPercent = () =>
      page.$eval('[data-testid="lightbox-percent"]', (el) => Number(el.textContent.replace('%', ''))).catch(() => 0)
    const prodPct0 = await readPercent()
    await page.click('[data-testid="lightbox-zoom-in"]')
    await settle(page, 120)
    const prodPct1 = await readPercent()
    R.check('R18c 生产环境预览缩放可用', prodPct1 > prodPct0, `${prodPct0}% -> ${prodPct1}%`)
    await page.keyboard.press('Escape')
    await settle(page, 200)
    R.check('R18d 生产环境 ESC 可关闭图片预览', !(await page.$('[data-testid="image-lightbox"]')))
  }

  console.log('\n--- 生产环境备份导出 ---')
  await gotoProd('/settings')
  await settle(page, 400)
  await clickText(page, 'button', '导出全部数据', { required: true })
  await page
    .waitForFunction(
      () => (document.querySelector('.settings-banner__text')?.textContent ?? '').includes('备份已导出'),
      { timeout: 15000 },
    )
    .catch(() => {})
  await settle(page, 200)
  const exportBanner = await page.evaluate(
    () => document.querySelector('.settings-banner__text')?.textContent?.replace(/\s+/g, ' ').trim() ?? '(无提示)',
  )
  R.check('R19 生产环境 ZIP 备份可导出', await hasText(page, '备份已导出'), exportBanner.slice(0, 200))
  console.log(`  [debug] 设置页按钮=${JSON.stringify(await page.$$eval('button', (els) => els.map((e) => e.textContent.trim()).filter(Boolean).slice(0, 12)))}`)
  console.log(`  [debug] 最近日志=${JSON.stringify(logs.slice(-6))}`)

  const problems = logs.filter(
    (e) =>
      (e.type === 'pageerror' || e.type === 'error' || e.type === 'requestfailed' || e.type.startsWith('http-4') || e.type.startsWith('http-5')) &&
      !e.text.includes('net::ERR_ABORTED'), // navigation-cancelled requests are benign
  )
  R.check('R20 生产环境无控制台错误 / 资源加载失败', problems.length === 0, JSON.stringify(problems.slice(0, 5)))
  await gotoProd('/')
  await screenshot(page, 'prod-dashboard.png', true)
} finally {
  await browser.close()
  R.save('prod-results.json')
  R.summary()
}
