import fs from 'node:fs'
import path from 'node:path'
import { createRequire } from 'node:module'
import zlib from 'node:zlib'
import {
  launchBrowser, goto, reload, settle, recorder, captureConsole, screenshot,
  clickText, hasText, readCollection, freshProfile, sleep, QA_DIR, ROOT,
} from './lib.mjs'
import { applySeed, isoDay } from './seed.mjs'

const require = createRequire(path.join(ROOT, 'package.json'))
const { unzipSync, strFromU8 } = require('fflate')

const R = recorder('数据安全、备份恢复与稳定性验收')
const profile = freshProfile('safety')
const downloadDir = path.join(QA_DIR, 'downloads')
const tmpDir = path.join(QA_DIR, 'tmp')
fs.mkdirSync(downloadDir, { recursive: true })
fs.mkdirSync(tmpDir, { recursive: true })

const list = (page, key, field) => readCollection(page, key, field)
const countOf = (page, selector) => page.$$(selector).then((h) => h.length)

function setField(page, selector, value) {
  return page.$eval(selector, (el, v) => {
    const proto = el.tagName === 'TEXTAREA' ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype
    Object.getOwnPropertyDescriptor(proto, 'value').set.call(el, v)
    el.dispatchEvent(new Event('input', { bubbles: true }))
    el.dispatchEvent(new Event('change', { bubbles: true }))
  }, value)
}

async function confirmDanger(page, label = '确认删除') {
  await page.waitForSelector('.btn--danger', { visible: true, timeout: 6000 })
  await clickText(page, '.btn--danger', label, { required: true })
  await settle(page, 300)
}

/** Minimal valid 32×32 RGBA PNG, generated locally (no network assets). */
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
function makePng(size = 32) {
  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(size, 0)
  ihdr.writeUInt32BE(size, 4)
  ihdr[8] = 8
  ihdr[9] = 6
  const row = Buffer.alloc(1 + size * 4)
  for (let x = 0; x < size; x += 1) {
    const o = 1 + x * 4
    row[o] = 70 + x * 3
    row[o + 1] = 120
    row[o + 2] = 240
    row[o + 3] = 255
  }
  const raw = Buffer.concat(Array.from({ length: size }, () => row))
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', zlib.deflateSync(raw)),
    chunk('IEND', Buffer.alloc(0)),
  ])
}

async function storedImageIds(page) {
  return page.evaluate(
    () =>
      new Promise((resolve) => {
        let request
        try {
          request = window.indexedDB.open('mindspace.images', 1)
        } catch {
          resolve([])
          return
        }
        request.onerror = () => resolve([])
        request.onsuccess = () => {
          const db = request.result
          const keys = db.transaction('images', 'readonly').objectStore('images').getAllKeys()
          keys.onsuccess = () => resolve(keys.result.map(String))
          keys.onerror = () => resolve([])
        }
      }),
  )
}

async function waitForNewFile(before, ms = 15000) {
  const start = Date.now()
  while (Date.now() - start < ms) {
    const fresh = fs
      .readdirSync(downloadDir)
      .filter((name) => !before.has(name) && !name.endsWith('.crdownload'))
    if (fresh.length) return path.join(downloadDir, fresh[0])
    await sleep(200)
  }
  return null
}

/** Puts one real image Blob in IndexedDB and references it from an existing
 *  note, so the backup test can prove that binary resources are exported. */
async function injectReferencedImage(page, id, pngBuffer) {
  await page.evaluate(
    ({ imageId, bytes, createdAt }) =>
      new Promise((resolve, reject) => {
        const request = window.indexedDB.open('mindspace.images', 1)
        request.onerror = () => reject(new Error('open failed'))
        request.onsuccess = () => {
          const db = request.result
          const tx = db.transaction('images', 'readwrite')
          tx.objectStore('images').put({
            id: imageId,
            blob: new Blob([new Uint8Array(bytes)], { type: 'image/png' }),
            mime: 'image/png',
            width: 32,
            height: 32,
            size: bytes.length,
            createdAt,
          })
          tx.oncomplete = () => resolve(true)
          tx.onerror = () => reject(new Error('put failed'))
        }
      }),
    { imageId: id, bytes: Array.from(pngBuffer), createdAt: new Date().toISOString() },
  )
  await page.evaluate((imageId) => {
    const key = 'mindspace.notes.v1'
    const env = JSON.parse(window.localStorage.getItem(key))
    const note = env.notes.find((item) => item.id === 'n-rich')
    note.content += `<p><img src="mindspace:image/${imageId}" data-image-id="${imageId}" /></p>`
    window.localStorage.setItem(key, JSON.stringify(env))
  }, id)
  await goto(page, '/')
}

const browser = await launchBrowser({ userDataDir: profile })
const page = await browser.newPage()
const logs = captureConsole(page)
await page.evaluateOnNewDocument(() => {
  window.addEventListener('unhandledrejection', (event) => {
    try {
      const all = JSON.parse(window.sessionStorage.getItem('qa.rejections') ?? '[]')
      all.push(String(event.reason))
      window.sessionStorage.setItem('qa.rejections', JSON.stringify(all))
    } catch { /* storage blocked */ }
  })
})

let exportedZip = null
let imageId = null
let preFailureTasks = null

try {
  await applySeed(page)

  /* ---- 1. Persistence across reload ---- */
  console.log('\n--- 刷新 / 持久化 ---')
  await goto(page, '/tasks')
  await page.click('[aria-label="完成「QA-今日任务A」"]')
  await settle(page, 300)
  await reload(page)
  let tasks = await list(page, 'mindspace.tasks.v1', 'tasks')
  R.check('A1 刷新后业务数据保留', tasks.length === 3 && tasks.find((t) => t.id === 't-today')?.status === 'completed')
  await goto(page, '/')
  R.check('A2 刷新后首页统计与新状态一致', (await page.$$eval('.stat__value', (els) => els.map((e) => e.textContent.trim())))[2] === '2项')

  /* ---- 2. Corrupt localStorage ---- */
  console.log('\n--- localStorage 异常 ---')
  await page.evaluate(() => window.localStorage.setItem('mindspace.tasks.v1', '{broken json'))
  const warnBefore = logs.length
  await goto(page, '/tasks')
  await settle(page, 300)
  const warnTexts = logs.slice(warnBefore).map((e) => e.text).join(' | ')
  R.check('A3 损坏的 localStorage 不导致白屏', (await page.$eval('#app', (el) => el.children.length)) > 0)
  R.check('A4 损坏数据给出明确中文提示', warnTexts.includes('本地任务数据'))
  const repaired = await page.evaluate(() => {
    try {
      return JSON.parse(window.localStorage.getItem('mindspace.tasks.v1'))
    } catch {
      return null
    }
  })
  R.check('A5 损坏数据被安全自愈为合法 envelope', !!repaired && Array.isArray(repaired.tasks), JSON.stringify(repaired)?.slice(0, 80))
  R.check('A6 异常数据未产生未捕获异常', !logs.some((e) => e.type === 'pageerror'))
  await applySeed(page)

  /* ---- 3. IndexedDB failure ---- */
  console.log('\n--- IndexedDB 读取失败 ---')
  const idbPage = await browser.newPage()
  const idbLogs = captureConsole(idbPage)
  await idbPage.evaluateOnNewDocument(() => {
    try {
      IDBFactory.prototype.open = function () {
        throw new Error('QA: simulated IndexedDB failure')
      }
    } catch { /* ignore */ }
  })
  await goto(idbPage, '/settings')
  await settle(idbPage, 700)
  R.check('A7 IndexedDB 失败时设置页显示明确提示', await hasText(idbPage, '本地图片库读取失败'))
  const beforeFailedExport = new Set(fs.readdirSync(downloadDir))
  const cdp = await idbPage.createCDPSession()
  await cdp.send('Page.setDownloadBehavior', { behavior: 'allow', downloadPath: downloadDir })
  await clickText(idbPage, 'button', '导出全部数据', { required: true })
  await settle(idbPage, 900)
  R.check('A8 图片库不可读时拒绝导出不完整备份', await hasText(idbPage, '导出失败'))
  R.check('A9 导出失败提示说明具体原因', await hasText(idbPage, 'IndexedDB'))
  const failedDownload = await waitForNewFile(beforeFailedExport, 2500)
  R.check('A10 导出失败时未生成 ZIP 文件', failedDownload === null, failedDownload ?? '无文件')
  R.check('A11 IndexedDB 异常未产生未捕获 Promise 异常', !idbLogs.some((e) => e.type === 'pageerror'))
  await idbPage.close()

  /* ---- 4. Image lifecycle ---- */
  console.log('\n--- 图片插入 / 显示 / 刷新 / 删除笔记后清理 ---')
  const pngPath = path.join(tmpDir, 'qa-image.png')
  fs.writeFileSync(pngPath, makePng(32))
  await goto(page, '/notes/new')
  await settle(page, 650)
  await setField(page, '#editor-title', 'QA-图片笔记')
  await page.click('.ProseMirror')
  await page.keyboard.type('QA 图片笔记正文。')
  const fileInput = await page.$('input[type="file"]')
  await fileInput.uploadFile(pngPath)
  // The first insert on a fresh profile also creates the IndexedDB store, so
  // wait for the real node instead of assuming a fixed delay.
  await page.waitForSelector('.ProseMirror img', { timeout: 15000 }).catch(() => {})
  await settle(page, 200)
  R.check('A12 图片可插入富文本编辑器', (await countOf(page, '.ProseMirror img')) === 1)
  await clickText(page, 'button', '保存笔记', { required: true })
  await settle(page, 950)
  const notesWithImage = await list(page, 'mindspace.notes.v1', 'notes')
  const imageNote = notesWithImage.find((n) => n.title === 'QA-图片笔记')
  imageId = imageNote?.content.match(/mindspace:image\/([A-Za-z0-9_-]+)/)?.[1] ?? null
  R.check('A13 笔记正文只保存图片资源 ID', !!imageNote && !!imageId && !imageNote.content.includes('base64'), imageId ?? '未找到')
  const idsAfterInsert = await storedImageIds(page)
  R.check('A14 图片二进制写入 IndexedDB', !!imageId && idsAfterInsert.includes(imageId), idsAfterInsert.join(','))
  await goto(page, `/notes/${imageNote?.id ?? ''}`)
  await settle(page, 600)
  const imgState = await page.evaluate(() => {
    const img = document.querySelector('.note-prose img')
    return img ? { src: img.getAttribute('src') ?? '', id: img.getAttribute('data-image-id') ?? '' } : null
  })
  R.check('A15 详情页图片正常显示（object URL）', !!imgState && imgState.src.startsWith('blob:'), JSON.stringify(imgState))
  await reload(page)
  await settle(page, 600)
  R.check('A16 刷新后图片依然存在', (await countOf(page, '.note-prose img')) === 1)
  await goto(page, '/notes')
  await page.click('[aria-label="删除「QA-图片笔记」"]')
  await settle(page, 250)
  await confirmDanger(page)
  await settle(page, 900)
  const idsAfterDelete = await storedImageIds(page)
  R.check('A17 删除笔记后无引用图片被安全清理', !idsAfterDelete.includes(imageId), idsAfterDelete.join(','))
  R.check('A18 删除笔记不影响其他笔记', (await list(page, 'mindspace.notes.v1', 'notes')).length === 2)

  /* ---- 5. Duplicate / rapid operations ---- */
  console.log('\n--- 重复点击与快速连续操作 ---')
  await applySeed(page)
  await goto(page, '/tasks')
  await page.click('.tasks-head__create')
  await settle(page, 260)
  await setField(page, '#task-title', 'QA-重复点击任务')
  await page.evaluate(() => {
    const button = document.querySelector('[role="dialog"] button[type="submit"]')
    button.click()
    button.click()
    button.click()
  })
  await settle(page, 550)
  tasks = await list(page, 'mindspace.tasks.v1', 'tasks')
  const dupTasks = tasks.filter((t) => t.title === 'QA-重复点击任务').length
  R.check('A19 任务表单重复点击保存不产生重复数据', dupTasks === 1, `重复条数=${dupTasks}`)

  await applySeed(page)
  await goto(page, '/notes/new')
  await settle(page, 650)
  await setField(page, '#editor-title', 'QA-重复保存笔记')
  await page.click('.ProseMirror')
  await page.keyboard.type('重复点击测试正文')
  await page.evaluate(() => {
    const button = [...document.querySelectorAll('button')].find((b) => b.textContent.trim() === '保存笔记')
    button?.click()
    button?.click()
  })
  await settle(page, 1100)
  const noteDup = (await list(page, 'mindspace.notes.v1', 'notes')).filter((n) => n.title === 'QA-重复保存笔记').length
  R.check('A20 笔记编辑器重复点击保存不产生重复数据', noteDup === 1, `重复条数=${noteDup}`)

  await applySeed(page)
  await goto(page, '/tasks')
  await page.evaluate(() => {
    const button = document.querySelector('[aria-label="完成「QA-今日任务A」"]')
    for (let i = 0; i < 5; i += 1) button.click()
  })
  await settle(page, 400)
  const rapid = await list(page, 'mindspace.tasks.v1', 'tasks')
  R.check('A21 连续快速操作后状态与持久化一致', rapid.length === 3 && rapid.find((t) => t.id === 't-today')?.status === 'completed')
  await goto(page, '/tasks')
  R.check('A22 连续快速操作后界面显示一致', (await countOf(page, '.task-card.is-done')) === 2)

  /* ---- 6. Backup / restore ---- */
  console.log('\n--- ZIP 备份 / 错误拦截 / 完整恢复 ---')
  await applySeed(page)
  // The image from the previous scenario was intentionally pruned; add one
  // referenced image again so ZIP completeness can be proven with a real Blob.
  await injectReferencedImage(page, 'qa-fixed-image', makePng(32))
  imageId = 'qa-fixed-image'
  await goto(page, '/settings')
  await settle(page, 450)
  const cdpMain = await page.createCDPSession()
  await cdpMain.send('Page.setDownloadBehavior', { behavior: 'allow', downloadPath: downloadDir })
  const beforeExport = new Set(fs.readdirSync(downloadDir))
  await clickText(page, 'button', '导出全部数据', { required: true })
  await settle(page, 700)
  exportedZip = await waitForNewFile(beforeExport)
  R.check('A23 导出生成 ZIP 备份文件', !!exportedZip && exportedZip.endsWith('.zip'), exportedZip ?? '未生成')
  if (exportedZip) {
    const files = unzipSync(new Uint8Array(fs.readFileSync(exportedZip)))
    const names = Object.keys(files)
    R.check('A24 备份包含全部必需文件', ['manifest.json', 'data.json', 'resources/index.json', 'README.txt'].every((n) => names.includes(n)), names.slice(0, 8).join(','))
    const manifest = JSON.parse(strFromU8(files['manifest.json']))
    R.check('A25 备份清单统计与真实数据一致', manifest.counts.tasks === 3 && manifest.counts.projects === 2 && manifest.counts.notes === 2 && manifest.counts.ideas === 2, JSON.stringify(manifest.counts))
    const data = JSON.parse(strFromU8(files['data.json']))
    R.check('A26 备份含六个业务集合与偏好草稿', ['tasks', 'projects', 'notes', 'noteCategories', 'ideas', 'ideaCategories'].every((k) => k in data.collections) && !!data.preferences && !!data.drafts)
    const imageIndex = JSON.parse(strFromU8(files['resources/index.json']))
    R.check('A27 备份资源索引含已插入图片', imageIndex.some((i) => i.id === imageId), `索引数=${imageIndex.length}`)
    R.check('A28 备份包含图片二进制文件', names.filter((n) => n.startsWith('resources/') && n !== 'resources/index.json').length === imageIndex.length)
  }

  // Bad backup must be rejected without touching a single record.
  const badZip = path.join(tmpDir, 'bad-backup.zip')
  fs.writeFileSync(badZip, 'this is definitely not a zip file')
  const beforeBad = JSON.stringify(await list(page, 'mindspace.tasks.v1', 'tasks'))
  let zipInput = await page.$('input[type="file"][accept*="zip"]')
  await zipInput.uploadFile(badZip)
  await settle(page, 600)
  R.check('A29 错误备份文件被正确拦截', await hasText(page, '备份校验未通过'))
  R.check('A30 错误备份未改动任何业务数据', JSON.stringify(await list(page, 'mindspace.tasks.v1', 'tasks')) === beforeBad)
  await page.click('.restore__close').catch(() => {})
  await settle(page, 260)

  // Successful full replacement.
  await goto(page, '/tasks')
  await page.click('[aria-label="删除「QA-已完成任务C」"]')
  await settle(page, 240)
  await confirmDanger(page)
  R.check('A31 恢复前先制造数据差异', (await list(page, 'mindspace.tasks.v1', 'tasks')).length === 2)
  await goto(page, '/settings')
  await settle(page, 400)
  zipInput = await page.$('input[type="file"][accept*="zip"]')
  await zipInput.uploadFile(exportedZip)
  await settle(page, 700)
  R.check('A32 合法备份通过校验并弹出二次确认', await hasText(page, '确认恢复这份备份'))
  await clickText(page, 'button', '确认完整替换', { required: true })
  await settle(page, 1400)
  const restored = await list(page, 'mindspace.tasks.v1', 'tasks')
  R.check('A33 恢复后任务数据完整回到备份状态', restored.length === 3 && restored.some((t) => t.id === 't-done'))
  R.check('A34 恢复成功有明确结果提示', await hasText(page, '恢复完成'))
  await goto(page, '/')
  R.check('A35 恢复后首页统计同步更新', (await page.$$eval('.stat__value', (els) => els.map((e) => e.textContent.trim())))[2] === '1项')
  await reload(page)
  R.check('A36 恢复结果在刷新后仍然一致', (await list(page, 'mindspace.tasks.v1', 'tasks')).length === 3)

  /* ---- 7. Restore failure rollback ---- */
  console.log('\n--- 恢复中途失败的数据保护 ---')
  await goto(page, '/settings')
  await settle(page, 400)
  preFailureTasks = JSON.stringify(await list(page, 'mindspace.tasks.v1', 'tasks'))
  // Simulate an IndexedDB write failure that happens AFTER the inspection but
  // DURING the atomic image replacement.
  await page.evaluate(() => {
    IDBObjectStore.prototype.clear = function () {
      throw new Error('QA: simulated image write failure')
    }
  })
  zipInput = await page.$('input[type="file"][accept*="zip"]')
  await zipInput.uploadFile(exportedZip)
  await settle(page, 700)
  await clickText(page, 'button', '确认完整替换', { required: true })
  await settle(page, 1600)
  R.check('A37 恢复失败时给出失败提示', await hasText(page, '恢复未完成'))
  R.check('A38 恢复失败时原有业务数据受保护', JSON.stringify(await list(page, 'mindspace.tasks.v1', 'tasks')) === preFailureTasks)
  await goto(page, '/')
  const failureStats = await page.$$eval('.stat__value', (els) => els.map((e) => e.textContent.trim()))
  R.check('A39 恢复失败后界面数据未错乱', failureStats.join('/') === '1项/1项/1项', failureStats.join('/'))

  const rejections = await page.evaluate(() => {
    try {
      return JSON.parse(window.sessionStorage.getItem('qa.rejections') ?? '[]')
    } catch {
      return []
    }
  })
  R.check('A40 全程无未处理的 Promise 异常', rejections.length === 0, JSON.stringify(rejections.slice(0, 3)))
  const errors = logs.filter((e) => e.type === 'pageerror' || e.type === 'error' || e.type.startsWith('http-4'))
  R.check('A41 安全验收全程无控制台错误', errors.length === 0, JSON.stringify(errors.slice(0, 5)))

  await screenshot(page, 'safety-settings-final.png', true)
} finally {
  await browser.close()
  R.save('safety-results.json')
  const result = R.summary()

  // Reopen the SAME isolated profile: closing the browser must not lose data.
  console.log('\n--- 关闭浏览器后重新打开 ---')
  const browser2 = await launchBrowser({ userDataDir: profile })
  try {
    const page2 = await browser2.newPage()
    await goto(page2, '/')
    const tasks2 = await list(page2, 'mindspace.tasks.v1', 'tasks')
    R.check('A42 关闭浏览器重新打开后数据仍保留', tasks2.length === 3, `条数=${tasks2.length}`)
    R.check('A43 重新打开后首页统计正确', (await page2.$$eval('.stat__value', (els) => els.map((e) => e.textContent.trim())))[2] === '1项')
  } finally {
    await browser2.close()
  }
  R.save('safety-results.json')
  R.summary()
  console.log(`(初次汇总 ${result.passed}/${result.total})`)
}
