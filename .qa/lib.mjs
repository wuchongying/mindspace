import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import puppeteer from 'puppeteer-core'

/** Project root is derived from this file's location, so the suite runs on any
 *  machine / checkout path without editing a single line. */
const HERE = path.dirname(fileURLToPath(import.meta.url))
export const ROOT = path.resolve(HERE, '..')

/** Dev-server base URL. `localhost` resolves to ::1 first on many machines
 *  while Vite listens on IPv4 only, which makes navigation hang — so the
 *  default sticks to the explicit IPv4 literal. Override with
 *  MINDSPACE_BASE_URL when the app runs elsewhere. */
export const BASE = process.env.MINDSPACE_BASE_URL || 'http://127.0.0.1:5173'
export const QA_DIR = HERE
export const SHOT_DIR = path.join(QA_DIR, 'screenshots')

/** Browser binary. Override with MINDSPACE_BROWSER when Edge lives elsewhere
 *  (or on a machine that only ships Chrome). */
const EDGE_CANDIDATES = [
  process.env.MINDSPACE_BROWSER,
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
  path.join(os.homedir(), 'Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge'),
  '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
  '/usr/bin/microsoft-edge',
  '/usr/bin/google-chrome',
].filter(Boolean)

export const EDGE = EDGE_CANDIDATES.find((candidate) => fs.existsSync(candidate)) || EDGE_CANDIDATES[0]

export const STORAGE_KEYS = [
  'mindspace.tasks.v1',
  'mindspace.projects.v1',
  'mindspace.notes.v1',
  'mindspace.noteCategories.v1',
  'mindspace.ideas.v1',
  'mindspace.ideaCategories.v1',
  'mindspace.preferences.v1',
]

export function ensureDirs() {
  fs.mkdirSync(SHOT_DIR, { recursive: true })
  fs.mkdirSync(path.join(QA_DIR, 'profiles'), { recursive: true })
}

/** A brand-new browser profile per run. Never deletes anything (the sandbox
 *  routes fs.rmSync through the trash and large Chromium profiles can fail),
 *  and never reuses the user's real browser data. */
export function freshProfile(name) {
  const dir = path.join(QA_DIR, 'profiles', `${name}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`)
  fs.mkdirSync(dir, { recursive: true })
  return dir
}

export const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

export async function launchBrowser({ userDataDir, width = 1440, height = 900 } = {}) {
  if (!fs.existsSync(EDGE)) {
    throw new Error(
      `找不到浏览器可执行文件：${EDGE}\n请安装 Edge / Chrome，或用 MINDSPACE_BROWSER 环境变量指定路径。`,
    )
  }
  return puppeteer.launch({
    executablePath: EDGE,
    headless: true,
    userDataDir,
    args: ['--no-sandbox', '--disable-dev-shm-usage', `--window-size=${width},${height}`],
    defaultViewport: { width, height },
    protocolTimeout: 120000,
  })
}

export function recorder(title) {
  const rows = []
  const ok = (name, detail = '') => {
    rows.push({ status: 'PASS', name, detail })
    console.log(`  PASS  ${name}${detail ? ' — ' + detail : ''}`)
  }
  const fail = (name, detail = '') => {
    rows.push({ status: 'FAIL', name, detail })
    console.log(`  FAIL  ${name}${detail ? ' — ' + detail : ''}`)
  }
  const check = (name, condition, detail = '') => {
    condition ? ok(name, detail) : fail(name, detail)
  }
  const save = (file) => {
    fs.writeFileSync(path.join(QA_DIR, file), JSON.stringify({ title, rows }, null, 2))
  }
  const summary = () => {
    const passed = rows.filter((r) => r.status === 'PASS').length
    const failed = rows.length - passed
    console.log(`\n[${title}] ${passed}/${rows.length} passed, ${failed} failed`)
    return { passed, failed, total: rows.length }
  }
  return { rows, ok, fail, check, save, summary }
}

export function captureConsole(page) {
  const events = []
  page.on('console', (msg) => {
    const type = msg.type()
    if (type === 'log' || type === 'debug') return
    events.push({ type, text: msg.text() })
  })
  page.on('pageerror', (err) => events.push({ type: 'pageerror', text: err.message }))
  page.on('requestfailed', (req) =>
    events.push({ type: 'requestfailed', text: `${req.url()} ${req.failure()?.errorText ?? ''}` }),
  )
  page.on('response', (res) => {
    if (res.status() >= 400) events.push({ type: `http-${res.status()}`, text: res.url() })
  })
  return events
}

export async function settle(page, ms = 220) {
  await page.waitForFunction(
    () => !!document.querySelector('#app') && document.querySelector('#app').children.length > 0,
    { timeout: 15000 },
  ).catch(() => {})
  await sleep(ms)
}

export async function goto(page, route = '/') {
  await page.goto(`${BASE}${route}`, { waitUntil: 'domcontentloaded' })
  await settle(page)
}

export async function reload(page) {
  await page.reload({ waitUntil: 'domcontentloaded' })
  await settle(page)
}

export async function readStorage(page) {
  return page.evaluate((keys) => {
    const result = {}
    for (const key of keys) {
      const raw = window.localStorage.getItem(key)
      try {
        result[key] = raw ? JSON.parse(raw) : null
      } catch {
        result[key] = raw
      }
    }
    return result
  }, STORAGE_KEYS)
}

export async function readCollection(page, key, field) {
  const store = await readStorage(page)
  const payload = store[key]
  return Array.isArray(payload) ? payload : (payload?.[field] ?? [])
}

export async function clickText(page, selector, text, { required = false, nth = 0 } = {}) {
  const handles = await page.$$(selector)
  let seen = 0
  for (const handle of handles) {
    const label = await handle.evaluate((el) => (el.textContent ?? '').replace(/\s+/g, ' ').trim())
    if (label.includes(text)) {
      if (seen === nth) {
        await handle.click()
        return true
      }
      seen += 1
    }
  }
  if (required) throw new Error(`clickText not found: ${selector} / ${text}`)
  return false
}

export async function hasText(page, text, selector = 'body') {
  return page.evaluate(
    (needle, sel) => (document.querySelector(sel)?.textContent ?? '').includes(needle),
    text,
    selector,
  )
}

export function normalizeText(text = '') {
  return text.replace(/\s+/g, ' ').trim()
}

export async function screenshot(page, name, fullPage = false) {
  ensureDirs()
  const file = path.join(SHOT_DIR, name)
  await page.screenshot({ path: file, fullPage })
  return file
}
