import fs from 'node:fs'
import path from 'node:path'
import { launchBrowser, goto, captureConsole, screenshot, readCollection, QA_DIR } from './lib.mjs'
import { applySeed } from './seed.mjs'

const profile = path.join(QA_DIR, 'profiles', 'smoke')
fs.rmSync(profile, { recursive: true, force: true })

const browser = await launchBrowser({ userDataDir: profile })
try {
  const page = await browser.newPage()
  const logs = captureConsole(page)
  await applySeed(page)
  const stats = await page.$$eval('.stat__value', (els) => els.map((el) => el.textContent.trim()))
  const tasks = await readCollection(page, 'mindspace.tasks.v1', 'tasks')
  console.log(JSON.stringify({ stats, taskCount: tasks.length, logs }, null, 2))
  await screenshot(page, 'smoke-dashboard.png', true)
} finally {
  await browser.close()
}
