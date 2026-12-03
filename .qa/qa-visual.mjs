import {
  launchBrowser, goto, settle, recorder, captureConsole, screenshot,
  freshProfile, clickText, hasText,
} from './lib.mjs'
import { applySeed } from './seed.mjs'

const R = recorder('视觉交互与响应式验收')
const profile = freshProfile('visual')
const browser = await launchBrowser({ userDataDir: profile })
const page = await browser.newPage()
const logs = captureConsole(page)
const countOf = async (selector) => (await page.$$(selector)).length

const viewports = [
  { name: '1920×1080 桌面', w: 1920, h: 1080, tag: '1920' },
  { name: '1366×768 笔记本', w: 1366, h: 768, tag: '1366' },
  { name: '1024×768 平板', w: 1024, h: 768, tag: '1024' },
  { name: '390×844 手机', w: 390, h: 844, tag: '390' },
]
const routes = [
  '/', '/tasks', '/projects', '/projects/p-alpha', '/notes',
  '/notes/n-rich', '/notes/new', '/ideas', '/ideas/i-open', '/settings',
]

try {
  await applySeed(page)

  for (const vp of viewports) {
    console.log(`\n--- ${vp.name} ---`)
    await page.setViewport({ width: vp.w, height: vp.h })
    const overflows = []
    const cardEdges = []
    for (const route of routes) {
      await goto(page, route)
      await settle(page, 150)
      const m = await page.evaluate(() => {
        const doc = document.documentElement
        const cards = [...document.querySelectorAll('.card')].map((el) => el.getBoundingClientRect())
        return {
          sw: doc.scrollWidth,
          bodyW: document.body.scrollWidth,
          iw: window.innerWidth,
          badCards: cards.filter((r) => r.right > window.innerWidth + 2 || r.left < -2).length,
          cardCount: cards.length,
        }
      })
      if (m.sw > m.iw + 1 || m.bodyW > m.iw + 1) overflows.push(`${route}(${m.sw}/${m.iw})`)
      if (m.badCards > 0) cardEdges.push(`${route}:${m.badCards}`)
    }
    R.check(`${vp.name} · 10 个页面无横向溢出`, overflows.length === 0, overflows.join('; '))
    R.check(`${vp.name} · 卡片未越出可视边界`, cardEdges.length === 0, cardEdges.join('; '))

    // Dialog geometry + three close paths.
    await goto(page, '/tasks')
    await page.click('.tasks-head__create')
    await settle(page, 300)
    const box = await page.evaluate(() => {
      const modal = document.querySelector('[role="dialog"]').getBoundingClientRect()
      const submit = document.querySelector('[role="dialog"] button[type="submit"]').getBoundingClientRect()
      return {
        left: Math.round(modal.left), right: Math.round(modal.right),
        top: Math.round(modal.top), bottom: Math.round(modal.bottom),
        submitBottom: Math.round(submit.bottom), submitRight: Math.round(submit.right),
      }
    })
    R.check(
      `${vp.name} · 弹窗与提交按钮在可视区内`,
      box.left >= -1 && box.right <= vp.w + 1 && box.submitBottom <= vp.h + 2 && box.submitRight <= vp.w + 1,
      JSON.stringify(box),
    )
    await page.keyboard.press('Escape')
    await settle(page, 260)
    R.check(`${vp.name} · Esc 可关闭弹窗`, (await countOf('[role="dialog"]')) === 0)
    await page.click('.tasks-head__create')
    await settle(page, 260)
    await page.mouse.click(4, 4)
    await settle(page, 260)
    R.check(`${vp.name} · 点击遮罩可关闭弹窗`, (await countOf('[role="dialog"]')) === 0)
    await page.click('.tasks-head__create')
    await settle(page, 260)
    await clickText(page, '[role="dialog"] button', '取消', { required: true })
    await settle(page, 260)
    R.check(`${vp.name} · 取消按钮可关闭弹窗`, (await countOf('[role="dialog"]')) === 0)

    // Mobile navigation drawer.
    if (vp.w <= 1024) {
      await goto(page, '/')
      const hasMenu = await page.evaluate(() =>
        [...document.querySelectorAll('button')].some(
          (b) => (b.getAttribute('aria-label') ?? '').includes('打开导航'),
        ),
      )
      R.check(`${vp.name} · 小屏提供导航开关`, hasMenu)
      if (hasMenu) {
        await page.click('button[aria-label="打开导航"]')
        await settle(page, 320)
        R.check(`${vp.name} · 导航抽屉可打开`, (await countOf('.sidenav.is-open')) === 1)
        await page.click('.sidenav__close')
        await settle(page, 320)
        R.check(`${vp.name} · 导航抽屉可关闭`, (await countOf('.sidenav.is-open')) === 0)
      }
    }

    await goto(page, '/')
    await settle(page, 220)
    await screenshot(page, `visual-${vp.tag}-dashboard.png`, true)
    if (vp.w === 1920) {
      await goto(page, '/settings')
      await settle(page, 300)
      await screenshot(page, 'visual-1920-settings.png', true)
    }
    if (vp.w === 1024) {
      await goto(page, '/projects/p-alpha')
      await settle(page, 220)
      await screenshot(page, 'visual-1024-project-detail.png', true)
    }
    if (vp.w === 390) {
      await goto(page, '/tasks')
      await settle(page, 220)
      await screenshot(page, 'visual-390-tasks.png', true)
      await goto(page, '/settings')
      await settle(page, 300)
      await screenshot(page, 'visual-390-settings.png', true)
      await goto(page, '/tasks')
      await page.click('.tasks-head__create')
      await settle(page, 300)
      await screenshot(page, 'visual-390-dialog.png')
      await page.keyboard.press('Escape')
    }
  }

  // Search empty-state + toast feedback are visible on the smallest screen too.
  await page.setViewport({ width: 390, height: 844 })
  await goto(page, '/tasks')
  await page.$eval('#task-search', (el) => {
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set
    setter.call(el, 'zzz-不存在')
    el.dispatchEvent(new Event('input', { bubbles: true }))
  })
  await settle(page, 220)
  R.check('手机端搜索无结果有友好提示', await hasText(page, '没有找到'))
  R.check('手机端空状态有引导按钮', (await countOf('.empty__action')) >= 1)

  const problems = logs.filter((e) =>
    e.type === 'pageerror' || e.type === 'error' || e.type.startsWith('http-4') || e.type.startsWith('http-5') || e.type === 'requestfailed',
  )
  R.check('视觉验收全程无控制台错误 / 失败资源', problems.length === 0, JSON.stringify(problems.slice(0, 5)))
} finally {
  await browser.close()
  R.save('visual-results.json')
  R.summary()
}
