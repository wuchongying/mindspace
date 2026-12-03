import fs from 'node:fs'
import path from 'node:path'
import { launchBrowser, goto, settle, clickText, QA_DIR } from './lib.mjs'
import { applySeed } from './seed.mjs'

const profile = path.join(QA_DIR, 'profiles', 'probe-dialogs')
fs.rmSync(profile, { recursive: true, force: true })
const browser = await launchBrowser({ userDataDir: profile })

async function dump(page, label) {
  await settle(page, 250)
  const fields = await page.evaluate(() =>
    [...document.querySelectorAll('[role="dialog"] input, [role="dialog"] textarea, [role="dialog"] select, [role="dialog"] button, [role="dialog"] [contenteditable]')].map((el) => ({
      tag: el.tagName.toLowerCase(),
      id: el.id || '',
      cls: (el.className || '').toString().slice(0, 70),
      text: (el.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 30),
      aria: el.getAttribute('aria-label') || '',
      placeholder: el.getAttribute('placeholder') || '',
      type: el.getAttribute('type') || '',
    })),
  )
  console.log(`\n=== ${label} ===`)
  for (const f of fields) console.log(`${f.tag}#${f.id}[${f.type || f.placeholder || f.aria}] ${f.cls} "${f.text}"`)
}

try {
  const page = await browser.newPage()
  await applySeed(page)

  await goto(page, '/projects')
  await clickText(page, 'button', '新建项目', { required: true })
  await dump(page, 'project-form')

  await goto(page, '/ideas')
  await clickText(page, 'button', '新建灵感', { required: true })
  await dump(page, 'idea-form')

  await goto(page, '/ideas/i-open')
  await clickText(page, 'button', '转为任务', { required: true })
  await dump(page, 'idea-convert')

  await goto(page, '/notes/new')
  await settle(page, 500)
  console.log('\n=== note-editor ===')
  console.log(await page.evaluate(() =>
    [...document.querySelectorAll('input,textarea,select,[contenteditable],button')]
      .filter((el) => el.id || el.getAttribute('contenteditable') !== null)
      .map((el) => `${el.tagName.toLowerCase()}#${el.id}[${el.getAttribute('type') || ''}] ${(el.className || '').toString().slice(0, 50)}`)
      .slice(0, 40).join('\n'),
  ))
} finally {
  await browser.close()
}
