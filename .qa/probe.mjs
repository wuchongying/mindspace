import fs from 'node:fs'
import path from 'node:path'
import { launchBrowser, goto, settle, screenshot, QA_DIR } from './lib.mjs'
import { applySeed } from './seed.mjs'

const profile = path.join(QA_DIR, 'profiles', 'probe')
fs.rmSync(profile, { recursive: true, force: true })

const routes = [
  '/', '/tasks', '/projects', '/projects/p-alpha', '/projects/p-beta',
  '/notes', '/notes/new', '/notes/n-rich', '/ideas', '/ideas/i-open', '/settings',
]

const browser = await launchBrowser({ userDataDir: profile })
const result = {}
try {
  const page = await browser.newPage()
  await applySeed(page)
  for (const route of routes) {
    await goto(page, route)
    await settle(page, 350)
    result[route] = await page.evaluate(() => {
      const pick = (el) => ({
        tag: el.tagName.toLowerCase(),
        id: el.id || '',
        cls: (el.className || '').toString().slice(0, 90),
        text: (el.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 48),
        placeholder: el.getAttribute?.('placeholder') || '',
        aria: el.getAttribute?.('aria-label') || '',
        type: el.getAttribute?.('type') || '',
        href: el.getAttribute?.('href') || '',
      })
      return {
        title: (document.querySelector('h1')?.textContent || '').replace(/\s+/g, ' ').trim(),
        buttons: [...document.querySelectorAll('button')].map(pick).slice(0, 40),
        inputs: [...document.querySelectorAll('input,textarea,select')].map(pick).slice(0, 40),
        links: [...document.querySelectorAll('a')].map(pick).slice(0, 30),
      }
    })
  }
  await screenshot(page, 'probe-settings.png', true)
  fs.writeFileSync(path.join(QA_DIR, 'probe.json'), JSON.stringify(result, null, 2))
  for (const [route, info] of Object.entries(result)) {
    console.log(`\n=== ${route} === h1=${info.title}`)
    console.log('BUTTONS:', info.buttons.map((b) => `${b.id ? '#' + b.id : ''}${b.text || b.aria || b.cls}`).join(' | '))
    console.log('INPUTS:', info.inputs.map((i) => `${i.id ? '#' + i.id : i.tag}[${i.type || i.placeholder || i.aria}]`).join(' | '))
  }
} finally {
  await browser.close()
}
