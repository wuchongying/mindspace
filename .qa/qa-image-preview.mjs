import fs from 'node:fs'
import path from 'node:path'
import zlib from 'node:zlib'
import {
  launchBrowser, goto, settle, recorder, captureConsole, freshProfile,
  screenshot, hasText, sleep, QA_DIR,
} from './lib.mjs'
import { applySeed } from './seed.mjs'

/* Phase 8 acceptance. Everything runs in an isolated browser profile with
   `QA-` test data only — the user's real profile is never read or written. */

const R = recorder('第八阶段 / 笔记图片预览与缩放')
const profile = freshProfile('image-preview')
const browser = await launchBrowser({ userDataDir: profile, width: 1440, height: 900 })
const page = await browser.newPage()
const logs = captureConsole(page)

await page.evaluateOnNewDocument(() => {
  window.__qaRejections = []
  window.addEventListener('unhandledrejection', (event) => window.__qaRejections.push(String(event.reason)))
  window.__qaUrls = { created: [], revoked: [] }
  const create = URL.createObjectURL.bind(URL)
  const revoke = URL.revokeObjectURL.bind(URL)
  URL.createObjectURL = (...args) => {
    const url = create(...args)
    window.__qaUrls.created.push(url)
    return url
  }
  URL.revokeObjectURL = (url) => {
    window.__qaUrls.revoked.push(url)
    return revoke(url)
  }
})

const notesKey = 'mindspace.notes.v1'
const BIG = 'qa-big-image'
const SMALL = 'qa-small-image'
const TALL = 'qa-tall-image'
const GHOST = 'qa-ghost-image'

function crc32(buf) {
  let c = ~0
  for (const byte of buf) {
    c ^= byte
    for (let k = 0; k < 8; k += 1) c = (c >>> 1) ^ (0xedb88320 & -(c & 1))
  }
  return (~c) >>> 0
}
function chunk(type, data) {
  const len = Buffer.alloc(4)
  len.writeUInt32BE(data.length)
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data])
  const crc = Buffer.alloc(4)
  crc.writeUInt32BE(crc32(body))
  return Buffer.concat([len, body, crc])
}
function makePng(w, h) {
  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(w, 0)
  ihdr.writeUInt32BE(h, 4)
  ihdr[8] = 8
  ihdr[9] = 6
  const row = Buffer.alloc(1 + w * 4)
  for (let x = 0; x < w; x += 1) {
    const o = 1 + x * 4
    row[o] = 60 + (x % 180)
    row[o + 1] = 120
    row[o + 2] = 240
    row[o + 3] = 255
  }
  const raw = Buffer.concat(Array.from({ length: h }, () => row))
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', zlib.deflateSync(raw)),
    chunk('IEND', Buffer.alloc(0)),
  ])
}

async function injectImage(id, w, h) {
  const bytes = makePng(w, h)
  await page.evaluate(
    ({ imageId, data, width, height, createdAt }) =>
      new Promise((resolve, reject) => {
        const request = window.indexedDB.open('mindspace.images', 1)
        request.onerror = () => reject(new Error('open failed'))
        request.onupgradeneeded = () => {
          if (!request.result.objectStoreNames.contains('images')) {
            request.result.createObjectStore('images', { keyPath: 'id' })
          }
        }
        request.onsuccess = () => {
          const db = request.result
          const tx = db.transaction('images', 'readwrite')
          tx.objectStore('images').put({
            id: imageId,
            blob: new Blob([new Uint8Array(data)], { type: 'image/png' }),
            mime: 'image/png', width, height, size: data.length, createdAt,
          })
          tx.oncomplete = () => resolve(true)
          tx.onerror = () => reject(new Error('put failed'))
        }
      }),
    { imageId: id, data: Array.from(bytes), width: w, height: h, createdAt: new Date().toISOString() },
  )
}

async function appendImages(ids) {
  await page.evaluate(
    ({ key, imageIds }) => {
      const env = JSON.parse(window.localStorage.getItem(key))
      const note = env.notes.find((item) => item.id === 'n-rich')
      note.content += imageIds
        .map((id) => `<p><img src="mindspace:image/${id}" data-image-id="${id}" alt="${id}" /></p>`)
        .join('')
      window.localStorage.setItem(key, JSON.stringify(env))
    },
    { key: notesKey, imageIds: ids },
  )
}

const readNotes = () => page.evaluate((key) => window.localStorage.getItem(key), notesKey)
const lightboxOpen = () => page.$('[data-testid="image-lightbox"]').then(Boolean)
const percentText = () =>
  page.$eval('[data-testid="lightbox-percent"]', (el) => el.textContent.trim())
const percentNum = async () => Number((await percentText()).replace('%', ''))
const imageBox = () =>
  page.evaluate(() => {
    const img = document.querySelector('[data-testid="lightbox-img"]')
    if (!img) return null
    const rect = img.getBoundingClientRect()
    return {
      w: Math.round(rect.width), h: Math.round(rect.height),
      nw: img.naturalWidth, nh: img.naturalHeight,
      transform: img.style.transform,
      src: img.getAttribute('src') ?? '',
    }
  })
const bodyOverflow = () => page.evaluate(() => document.body.style.overflow)

async function openAt(selector, clickCount = 1) {
  await page.click(selector, { clickCount })
  await page.waitForSelector('[data-testid="image-lightbox"]', { visible: true, timeout: 8000 }).catch(() => {})
  await settle(page, 260)
}
async function closeBy(key) {
  if (key === 'esc') await page.keyboard.press('Escape')
  else if (key === 'button') await page.click('[data-testid="lightbox-close"]')
  else if (key === 'toolbar') await page.click('[data-testid="lightbox-toolbar-close"]')
  else await page.mouse.click(12, 420)
  await page.waitForFunction(() => !document.querySelector('[data-testid="image-lightbox"]'), { timeout: 5000 }).catch(() => {})
  await settle(page, 120)
}

try {
  await applySeed(page)
  await injectImage(BIG, 1600, 1200)
  await injectImage(SMALL, 32, 32)
  await injectImage(TALL, 300, 1200)
  await appendImages([BIG, SMALL, TALL, GHOST])
  await goto(page, '/notes/n-rich')
  await settle(page, 600)

  console.log('\n--- 只读态：打开预览与初始展示 ---')
  const hydrated = await page.$$eval('.note-prose img[data-image-id]', (els) =>
    els.map((el) => ({ id: el.getAttribute('data-image-id'), src: (el.getAttribute('src') ?? '').slice(0, 5) })),
  )
  R.check('V1 正文图片已从 IndexedDB 正确 hydrate', hydrated.filter((i) => i.src === 'blob:').length === 3, JSON.stringify(hydrated))
  R.check('V2 缺失图片显示为占位而非破图', (await page.$$('.note-prose__image-missing')).length >= 1)
  R.check('V3 悬停时光标显示可点击反馈', await page.$eval(
    `.note-prose img[data-image-id="${BIG}"]`,
    (el) => getComputedStyle(el).cursor === 'zoom-in',
  ))

  const contentBefore = await readNotes()
  await openAt(`.note-prose img[data-image-id="${BIG}"]`)
  R.check('V4 只读态单击图片打开预览', await lightboxOpen())
  const layer = await page.$eval('[data-testid="image-lightbox"]', (el) => ({
    z: Number(getComputedStyle(el).zIndex), position: getComputedStyle(el).position,
  }))
  R.check('V5 预览层 fixed 且层级高于所有弹窗（>100）', layer.position === 'fixed' && layer.z > 100, JSON.stringify(layer))
  const box0 = await imageBox()
  R.check('V6 预览图片保持原始宽高比不拉伸', !!box0 && Math.abs(box0.w / box0.h - box0.nw / box0.nh) < 0.02, JSON.stringify(box0))
  const vp = page.viewport()
  R.check('V7 初始适应屏幕，未超出可视区域', !!box0 && box0.w <= vp.width && box0.h <= vp.height, JSON.stringify({ box0, vp }))
  R.check('V8 预览使用独立 blob: 地址', !!box0 && box0.src.startsWith('blob:'))
  const fitPercent = await percentNum()
  R.check('V9 当前缩放比例显示正确', Math.abs(fitPercent - Math.round((box0.w / box0.nw) * 100)) <= 1, `${fitPercent}% / ${Math.round((box0.w / box0.nw) * 100)}%`)
  R.check('V10 打开预览时背景禁止滚动', (await bodyOverflow()) === 'hidden')
  await screenshot(page, 'phase8-lightbox.png')

  console.log('\n--- 缩放交互 ---')
  await page.click('[data-testid="lightbox-zoom-in"]')
  await settle(page, 90)
  const afterIn = await percentNum()
  R.check('V11 工具栏放大按钮逐级放大', afterIn > fitPercent, `${fitPercent}% -> ${afterIn}%`)
  await page.click('[data-testid="lightbox-zoom-out"]')
  await settle(page, 90)
  const afterOut = await percentNum()
  R.check('V12 工具栏缩小按钮逐级缩小', afterOut < afterIn && Math.abs(afterOut - fitPercent) <= 1, `${afterIn}% -> ${afterOut}%`)

  await page.mouse.move(vp.width / 2, vp.height / 2)
  await page.mouse.wheel({ deltaY: -120 })
  await settle(page, 120)
  const afterWheelUp = await percentNum()
  R.check('V13 鼠标滚轮向上放大', afterWheelUp > afterOut, `${afterOut}% -> ${afterWheelUp}%`)
  await page.mouse.wheel({ deltaY: 120 })
  await settle(page, 120)
  R.check('V14 鼠标滚轮向下缩小', (await percentNum()) < afterWheelUp)

  await page.click('[data-testid="lightbox-img"]', { clickCount: 2 })
  await settle(page, 120)
  R.check('V15 预览内双击图片放大一级', (await percentNum()) > fitPercent, `${await percentNum()}%`)

  for (let i = 0; i < 20; i += 1) await page.click('[data-testid="lightbox-zoom-in"]')
  await settle(page, 150)
  const maxPct = await percentNum()
  for (let i = 0; i < 30; i += 1) await page.click('[data-testid="lightbox-zoom-out"]')
  await settle(page, 150)
  const minPct = await percentNum()
  R.check('V16 连续快速缩放有最大/最小边界且状态正常', maxPct <= 800 && minPct >= 10 && minPct < maxPct, `max=${maxPct}% min=${minPct}%`)

  console.log('\n--- 拖拽与恢复 ---')
  for (let i = 0; i < 6; i += 1) await page.click('[data-testid="lightbox-zoom-in"]')
  await settle(page, 150)
  const zoomed = await imageBox()
  const pannable = await page.$eval('[data-testid="lightbox-img"]', (el) => el.classList.contains('is-pannable'))
  R.check('V17 放大超出可视区时图片变为可拖拽', pannable && (zoomed.w > vp.width || zoomed.h > vp.height), JSON.stringify({ zoomed, vp }))
  await page.mouse.move(vp.width / 2, vp.height / 2)
  await page.mouse.down()
  await page.mouse.move(vp.width / 2 + 180, vp.height / 2 + 120, { steps: 6 })
  await page.mouse.up()
  await settle(page, 120)
  const dragged = await imageBox()
  R.check('V18 鼠标拖拽可平移查看不同区域', dragged.transform !== zoomed.transform, `${zoomed.transform} -> ${dragged.transform}`)
  await page.mouse.move(vp.width / 2, vp.height / 2)
  await page.mouse.down()
  await page.mouse.move(vp.width / 2 + 4000, vp.height / 2 + 4000, { steps: 4 })
  await page.mouse.up()
  await settle(page, 120)
  const clampedBox = await imageBox()
  const match = /translate\(([-\d.]+)px,\s*([-\d.]+)px\)/.exec(clampedBox.transform)
  const maxX = Math.max(0, (clampedBox.w - vp.width) / 2)
  const maxY = Math.max(0, (clampedBox.h - vp.height) / 2)
  R.check('V19 拖拽有边界保护，图片不会移出可视区', !!match && Math.abs(Number(match[1])) <= maxX + 2 && Math.abs(Number(match[2])) <= maxY + 2, JSON.stringify({ transform: clampedBox.transform, maxX, maxY }))

  await page.click('[data-testid="lightbox-fit"]')
  await settle(page, 140)
  const fitted = await imageBox()
  R.check('V20 适应屏幕恢复完整展示并回到居中', Math.abs((await percentNum()) - fitPercent) <= 1 && /translate\(0px,\s*0px\)/.test(fitted.transform), `${await percentNum()}% ${fitted.transform}`)
  await page.click('[data-testid="lightbox-zoom-in"]')
  await settle(page, 90)
  await page.click('[data-testid="lightbox-reset"]')
  await settle(page, 90)
  R.check('V21 一键恢复按钮回到初始尺寸', Math.abs((await percentNum()) - fitPercent) <= 1)

  console.log('\n--- 关闭方式与数据完整性 ---')
  await closeBy('esc')
  R.check('V22 ESC 可关闭预览', !(await lightboxOpen()))
  R.check('V23 关闭后恢复背景滚动', (await bodyOverflow()) !== 'hidden', await bodyOverflow())
  await openAt(`.note-prose img[data-image-id="${BIG}"]`)
  await closeBy('button')
  R.check('V24 右上角关闭按钮可关闭预览', !(await lightboxOpen()))
  await openAt(`.note-prose img[data-image-id="${BIG}"]`)
  await closeBy('toolbar')
  R.check('V25 工具栏关闭按钮可关闭预览', !(await lightboxOpen()))
  await openAt(`.note-prose img[data-image-id="${BIG}"]`)
  await closeBy('backdrop')
  R.check('V26 点击图片以外遮罩可关闭预览', !(await lightboxOpen()))
  R.check('V27 全部预览操作未修改笔记内容（无自动保存）', (await readNotes()) === contentBefore)

  await page.click(`.note-prose img[data-image-id="${BIG}"]`, { clickCount: 2 })
  await page.waitForSelector('[data-testid="image-lightbox"]', { visible: true, timeout: 8000 }).catch(() => {})
  await settle(page, 300)
  R.check('V28 只读态双击图片以放大尺寸打开', (await lightboxOpen()) && (await percentNum()) > fitPercent, `${await percentNum()}% vs ${fitPercent}%`)
  await closeBy('esc')

  // Portrait / landscape / square must all keep their exact aspect ratio.
  await openAt(`.note-prose img[data-image-id="${TALL}"]`)
  const tallBox = await imageBox()
  R.check('V28b 竖版图片比例正确且不超出可视区', !!tallBox && Math.abs(tallBox.w / tallBox.h - 300 / 1200) < 0.02 && tallBox.h <= vp.height, JSON.stringify(tallBox))
  await closeBy('esc')

  console.log('\n--- 编辑态接入 ---')
  await goto(page, '/notes/n-rich/edit')
  await page.waitForSelector('.rte-image__img', { timeout: 10000 })
  await settle(page, 350)
  R.check('V29 编辑态图片节点仍正常渲染', (await page.$$('.rte-image__img')).length >= 3)
  await page.click('.rte-image__img')
  await settle(page, 360)
  R.check('V30 编辑态单击只选中节点、不打开预览', (await page.$$('.rte-image.is-selected')).length >= 1 && !(await lightboxOpen()))
  const editorContentBefore = await readNotes()
  await page.click('.rte-image__img', { clickCount: 2 })
  await page.waitForSelector('[data-testid="image-lightbox"]', { visible: true, timeout: 8000 }).catch(() => {})
  await settle(page, 300)
  R.check('V31 编辑态双击图片打开同一套预览', await lightboxOpen())
  await page.click('[data-testid="lightbox-zoom-in"]')
  await settle(page, 100)
  await page.keyboard.press('Escape')
  await settle(page, 220)
  R.check('V32 编辑态 ESC 关闭预览且不误触发离开弹窗', !(await lightboxOpen()) && (await page.$$('.modal-backdrop')).length === 0)
  const saveStateText = await page.$eval('.save-state', (el) => el.textContent.trim()).catch(() => '(无状态)')
  const drafts = await page.evaluate(() =>
    Object.keys(window.sessionStorage).filter((k) => k.startsWith('mindspace.noteDraft.')),
  )
  R.check('V33 预览操作不触发编辑器内容修改 / 自动保存', (await readNotes()) === editorContentBefore && saveStateText === '已保存' && drafts.length === 0, `${saveStateText} / drafts=${drafts.length}`)

  // Regression: the dirty guard above must NOT swallow real typing.
  const typingPage = await browser.newPage()
  await goto(typingPage, '/notes/new')
  await typingPage.waitForSelector('.ProseMirror', { timeout: 10000 })
  await typingPage.click('.ProseMirror')
  await typingPage.keyboard.type('QA 真实输入验证')
  await settle(typingPage, 350)
  const typingState = await typingPage.$eval('.save-state', (el) => el.textContent.trim()).catch(() => '(无状态)')
  R.check('V33b 真实输入仍会正确标记为未保存（回归）', typingState !== '已保存', typingState)
  await typingPage.close()

  // Regression: `ignoreMutation` on the NodeView must not break the editor's
  // own "删除图片" action or the real dirty detection for a document edit.
  const deletePage = await browser.newPage()
  await goto(deletePage, '/notes/n-rich/edit')
  await deletePage.waitForSelector('.rte-image', { timeout: 10000 })
  await settle(deletePage, 350)
  const nodesBefore = (await deletePage.$$('.rte-image')).length
  await deletePage.click('.rte-image__remove')
  await settle(deletePage, 350)
  const nodesAfter = (await deletePage.$$('.rte-image')).length
  const deleteState = await deletePage.$eval('.save-state', (el) => el.textContent.trim()).catch(() => '(无状态)')
  R.check('V33c 编辑器内删除图片仍正常且被识别为真实编辑', nodesAfter === nodesBefore - 1 && deleteState !== '已保存', `${nodesBefore} -> ${nodesAfter} / ${deleteState}`)
  await deletePage.close()

  console.log('\n--- 异常处理与边界 ---')
  // Missing resource: the DOM still holds the hydrated blob, but the Blob is gone.
  await page.evaluate((id) => {
    const req = window.indexedDB.open('mindspace.images', 1)
    req.onsuccess = () => {
      const tx = req.result.transaction('images', 'readwrite')
      tx.objectStore('images').delete(id)
    }
  }, BIG)
  await settle(page, 350)
  await goto(page, '/notes/n-rich')
  await settle(page, 500)
  R.check('V34 图片资源丢失时正文显示占位提示', await hasText(page, '图片资源已丢失'))

  await goto(page, '/notes/n-rich/edit')
  await page.waitForSelector('.rte-image__img', { timeout: 10000 })
  await settle(page, 300)
  await page.evaluate(() => {
    window.__origGet = IDBObjectStore.prototype.get
    IDBObjectStore.prototype.get = function () { throw new Error('QA: simulated IndexedDB failure') }
  })
  // Open via the shared service on a still-valid node view.
  await page.click('.rte-image__img', { clickCount: 2 })
  await settle(page, 500)
  R.check('V35 IndexedDB 读取异常时预览显示明确错误', await hasText(page, 'IndexedDB', '[data-testid="lightbox-error"]'), await page.$eval('body', (el) => el.textContent.includes('无法读取本地图片库') ? '含中文错误提示' : '未找到'))
  await page.evaluate(() => { IDBObjectStore.prototype.get = window.__origGet })
  await closeBy('esc')

  console.log('\n--- 快速切换 / 尺寸变化 / 资源释放 ---')
  await goto(page, '/notes/n-rich')
  await settle(page, 500)
  const imgSelector = (id) => `.note-prose img[data-image-id="${id}"]`
  for (let i = 0; i < 6; i += 1) {
    await openAt(imgSelector(i % 2 ? SMALL : TALL))
    await closeBy('esc')
  }
  R.check('V36 快速连续打开/关闭多张图片无异常', (await page.$$('[data-testid="image-lightbox"]')).length === 0)
  await openAt(imgSelector(SMALL))
  const smallBox = await imageBox()
  R.check('V37 快速切换后显示的是最后点击的图片（无错乱）', smallBox?.nw === 32 && smallBox?.nh === 32, JSON.stringify(smallBox))
  await page.click('[data-testid="lightbox-zoom-in"]')
  await settle(page, 90)
  R.check('V38 小尺寸图片也允许放大', (await percentNum()) > Math.round((smallBox.w / smallBox.nw) * 100))

  await page.setViewport({ width: 1024, height: 768 })
  await settle(page, 300)
  await page.click('[data-testid="lightbox-fit"]')
  await settle(page, 180)
  const resizedBox = await imageBox()
  R.check('V39 窗口尺寸变化后重新适应且不超出新窗口', resizedBox.w <= 1024 && resizedBox.h <= 768, JSON.stringify(resizedBox))
  await closeBy('esc')

  await page.setViewport({ width: 390, height: 844 })
  await settle(page, 250)
  await openAt(imgSelector(SMALL))
  const toolbar = await page.$eval('.lightbox__toolbar', (el) => {
    const r = el.getBoundingClientRect()
    return { left: Math.round(r.left), right: Math.round(r.right), bottom: Math.round(r.bottom) }
  })
  R.check('V40 手机视口下工具栏完整可见', toolbar.left >= 0 && toolbar.right <= 390 && toolbar.bottom <= 844, JSON.stringify(toolbar))
  await closeBy('esc')

  const urls = await page.evaluate(() => {
    const { created, revoked } = window.__qaUrls
    const dead = created.filter((u) => !revoked.includes(u))
    return { created: created.length, revoked: revoked.length, live: dead.length }
  })
  R.check('V41 多次开关后无 Object URL 泄漏', urls.live <= 4, JSON.stringify(urls))
  const rejections = await page.evaluate(() => window.__qaRejections ?? [])
  R.check('V42 全程无未处理 Promise 异常', rejections.length === 0, JSON.stringify(rejections.slice(0, 3)))
  const problems = logs.filter(
    (e) => (e.type === 'pageerror' || e.type === 'error' || e.type.startsWith('http-4') || e.type.startsWith('http-5')) &&
      !e.text.includes('net::ERR_ABORTED'),
  )
  R.check('V43 全程无控制台错误', problems.length === 0, JSON.stringify(problems.slice(0, 4)))

  await page.setViewport({ width: 1440, height: 900 })
  await goto(page, '/notes/n-rich')
  await settle(page, 400)
  await screenshot(page, 'phase8-note-images.png', true)
  R.save('image-preview-results.json')
} finally {
  await browser.close()
  R.summary()
}
