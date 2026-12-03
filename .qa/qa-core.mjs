import {
  launchBrowser, goto, reload, settle, recorder, captureConsole,
  clickText, hasText, readCollection, sleep, screenshot, freshProfile,
} from './lib.mjs'
import { applySeed, isoDay } from './seed.mjs'

const profile = freshProfile('core')

const R = recorder('第七阶段 / 六模块功能与跨模块联动')
const browser = await launchBrowser({ userDataDir: profile })
let page
let consoleEvents = []

const urlPath = () => new URL(page.url()).pathname
const list = (key, field) => readCollection(page, key, field)
const countOf = async (selector) => (await page.$$(selector)).length
const texts = (selector) => page.$$eval(selector, (els) => els.map((el) => el.textContent.replace(/\s+/g, ' ').trim()))

async function setField(selector, value) {
  await page.$eval(selector, (el, v) => {
    const proto = el.tagName === 'TEXTAREA' ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype
    const setter = Object.getOwnPropertyDescriptor(proto, 'value').set
    setter.call(el, v)
    el.dispatchEvent(new Event('input', { bubbles: true }))
    el.dispatchEvent(new Event('change', { bubbles: true }))
  }, value)
}

async function dialogSubmit(label) {
  if (label) await clickText(page, '[role="dialog"] button[type="submit"]', label, { required: true })
  else await page.click('[role="dialog"] button[type="submit"]')
  await settle(page, 320)
}

async function confirmDanger(label = '确认删除') {
  await page.waitForSelector('.btn--danger', { visible: true, timeout: 6000 })
  await clickText(page, '.btn--danger', label, { required: true })
  await settle(page, 300)
}

async function toast() {
  return page.evaluate(() => document.querySelector('.toast')?.textContent?.trim() ?? '')
}

async function scenario(name, fn) {
  console.log(`\n--- ${name} ---`)
  try {
    await fn()
  } catch (error) {
    R.fail(`${name} / 执行异常`, error?.message ?? String(error))
  }
}

try {
  page = await browser.newPage()
  consoleEvents = captureConsole(page)
  await applySeed(page)

  /* ========== 1. Dashboard ========== */
  await scenario('Dashboard 统计数据与空状态', async () => {
    await goto(page, '/')
    const stats = await texts('.stat__value')
    R.check('D1 首页三张统计卡与真实数据一致', JSON.stringify(stats) === JSON.stringify(['1项', '1项', '1项']), stats.join('/'))
    R.check('D2 笔记数量正确', await hasText(page, '共 2 篇笔记'))
    R.check('D3 灵感数量正确', await hasText(page, '2 条灵感'))
    R.check('D4 最近笔记实时显示', await hasText(page, 'QA笔记-富文本'))
    R.check('D5 最近灵感实时显示', await hasText(page, 'QA-待转化灵感'))
    R.check('D6 今日重点含今日与逾期任务', (await hasText(page, 'QA-今日任务A')) && (await hasText(page, 'QA-逾期任务B')))

    const cards = await page.$$('.stat')
    await cards[0].click()
    await settle(page, 260)
    R.check('D7 统计卡「今日任务」可跳转到任务模块', urlPath() === '/tasks', page.url())
    await goto(page, '/')
    const cards2 = await page.$$('.stat')
    await cards2[1].click()
    await settle(page, 260)
    R.check('D8 统计卡「进行中项目」可跳转到项目模块', urlPath() === '/projects', page.url())
    await goto(page, '/')
    const cards3 = await page.$$('.stat')
    await cards3[2].click()
    await settle(page, 260)
    R.check('D9 统计卡「已完成任务」可跳转到任务模块', urlPath() === '/tasks', page.url())

    // Empty workspace: six empty envelopes must not resurrect demo data.
    await page.evaluate(() => {
      const blank = {
        'mindspace.tasks.v1': { version: 1, tasks: [] },
        'mindspace.projects.v1': { version: 1, projects: [] },
        'mindspace.notes.v1': { version: 1, notes: [] },
        'mindspace.noteCategories.v1': { version: 1, categories: [] },
        'mindspace.ideas.v1': { version: 1, ideas: [] },
        'mindspace.ideaCategories.v1': { version: 1, categories: [] },
      }
      for (const [key, value] of Object.entries(blank)) window.localStorage.setItem(key, JSON.stringify(value))
    })
    // Navigate explicitly: the previous assertion may have landed on
    // /tasks?status=completed, and a plain reload would stay off the dashboard.
    await goto(page, '/')
    const zero = await texts('.stat__value')
    R.check('D10 空数据状态统计为 0', JSON.stringify(zero) === JSON.stringify(['0项', '0项', '0项']), zero.join('/'))
    R.check('D11 空数据有明确引导', (await hasText(page, '今天的重点都处理完了')) && (await hasText(page, '还没有笔记')) && (await hasText(page, '还没有项目')) && (await hasText(page, '还没有灵感')))
    await screenshot(page, 'dashboard-empty.png', true)
    await applySeed(page)
  })

  /* ========== 2. Tasks ========== */
  await scenario('Tasks 增删改 / 状态 / 筛选 / 搜索', async () => {
    await goto(page, '/tasks')
    R.check('T1 任务列表条数正确', (await countOf('.task-card')) === 3)
    await page.click('.tasks-head__create')
    await settle(page, 250)
    R.check('T2 新建弹窗正常打开', (await countOf('[role="dialog"] #task-title')) === 1)
    await setField('#task-title', 'QA-新建任务D')
    await setField('#task-description', '验收用任务')
    await page.select('#task-priority', 'high')
    await setField('#task-due', isoDay(0))
    await dialogSubmit('创建任务')
    const afterCreate = await list('mindspace.tasks.v1', 'tasks')
    R.check('T3 新建任务写入持久化数据', afterCreate.length === 4 && afterCreate.some((t) => t.title === 'QA-新建任务D'), `条数=${afterCreate.length}`)
    R.check('T4 新建成功有操作反馈', (await toast()).includes('任务已创建'))
    R.check('T5 新建任务优先级/截止日期正确', (() => {
      const t = afterCreate.find((x) => x.title === 'QA-新建任务D')
      return t?.priority === 'high' && t?.dueDate === isoDay(0)
    })())

    const newTask = afterCreate.find((t) => t.title === 'QA-新建任务D')
    await page.select(`#status-${newTask.id}`, 'completed')
    await settle(page, 220)
    const afterStatus = await list('mindspace.tasks.v1', 'tasks')
    R.check('T6 任务状态切换持久化', afterStatus.find((t) => t.id === newTask.id)?.status === 'completed')

    await page.click(`[aria-label="编辑「QA-新建任务D」"]`)
    await settle(page, 250)
    await setField('#task-title', 'QA-已编辑任务D')
    await dialogSubmit('保存修改')
    const afterEdit = await list('mindspace.tasks.v1', 'tasks')
    R.check('T7 编辑任务生效', afterEdit.some((t) => t.title === 'QA-已编辑任务D') && !afterEdit.some((t) => t.title === 'QA-新建任务D'))

    await setField('#task-search', 'QA-已编辑任务D')
    await settle(page, 200)
    R.check('T8 任务搜索命中', (await countOf('.task-card')) === 1)
    await setField('#task-search', 'zzz-不存在')
    await settle(page, 200)
    R.check('T9 搜索无结果有友好提示', await hasText(page, '没有找到'))
    await clickText(page, 'button', '重置筛选', { required: false })
    await setField('#task-search', '')
    await clickText(page, 'button', '已完成', { required: false })
    await settle(page, 200)
    const doneCount = await countOf('.task-card')
    R.check('T10 状态筛选可用', doneCount === 2, `已完成条数=${doneCount}`)
    await clickText(page, 'button', '全部任务', { required: false })
    await settle(page, 180)

    await page.click(`[aria-label="删除「QA-已编辑任务D」"]`)
    await settle(page, 220)
    R.check('T11 删除有二次确认', (await countOf('[role="alertdialog"]')) === 1)
    await clickText(page, 'button', '取消', { required: true })
    await settle(page, 220)
    R.check('T12 取消删除不丢数据', (await list('mindspace.tasks.v1', 'tasks')).length === 4)
    // Wait for the fade-out to finish: clicking the delete button while the
    // leaving backdrop is still on top would hit the backdrop instead.
    await page
      .waitForFunction(() => !document.querySelector('[role="alertdialog"]'), { timeout: 6000 })
      .catch(() => {})
    await settle(page, 180)
    await page.click(`[aria-label="删除「QA-已编辑任务D」"]`)
    await settle(page, 320)
    await confirmDanger()
    R.check('T13 确认删除生效', (await list('mindspace.tasks.v1', 'tasks')).length === 3)
    R.check('T14 已完成任务展示合理（划线样式）', (await countOf('.task-card.is-done')) === 1)
  })

  /* ========== 3. Projects ========== */
  await scenario('Projects 增删改 / 进度 / 关联 / 状态', async () => {
    await applySeed(page)
    await goto(page, '/projects')
    R.check('P1 项目列表条数正确', (await countOf('.project-card')) === 2)
    await goto(page, '/projects/p-alpha')
    const detailStats = await texts('.detail-stats__value')
    R.check('P2 项目进度与任务统计准确', detailStats.join('/') === '2/0/1/1/0%', detailStats.join('/'))
    R.check('P3 项目详情列出关联任务', (await countOf('.detail-tasks__list .task-card')) === 2)
    await page.click('[aria-label="完成「QA-今日任务A」"]')
    await settle(page, 300)
    const recomputed = await texts('.detail-stats__value')
    R.check('P2b 任务状态变化后项目进度实时重算', recomputed[1] === '1' && recomputed[4] === '50%', recomputed.join('/'))

    await goto(page, '/projects')
    await page.click('.projects-head__create')
    await settle(page, 250)
    await setField('#project-name', 'QA项目丙')
    await setField('#project-description', '联动验收用')
    await page.select('#project-status', 'in_progress')
    await dialogSubmit('创建项目')
    const projects = await list('mindspace.projects.v1', 'projects')
    R.check('P4 新建项目持久化', projects.length === 3 && projects.some((p) => p.name === 'QA项目丙'))
    await goto(page, '/')
    const stats = await texts('.stat__value')
    R.check('P5 项目状态变化实时反映在首页', stats[1] === '2项', `首页进行中项目=${stats[1]}`)

    // Deleting a project keeps tasks / notes / ideas and clears references only.
    await goto(page, '/projects')
    await page.click('[aria-label="删除「QA项目甲」"]')
    await settle(page, 220)
    await confirmDanger('确认删除项目')
    const tasks = await list('mindspace.tasks.v1', 'tasks')
    const notes = await list('mindspace.notes.v1', 'notes')
    const ideas = await list('mindspace.ideas.v1', 'ideas')
    R.check('P6 删除项目后任务保留且解除关联', tasks.length === 3 && tasks.every((t) => t.projectId === null))
    R.check('P7 删除项目后笔记保留且解除关联', notes.length === 2 && notes.every((n) => n.projectId === null))
    R.check('P8 删除项目后灵感保留且解除关联', ideas.length === 2 && ideas.every((i) => i.projectId === null))
    await goto(page, '/projects/p-alpha')
    R.check('P9 已删除项目深链有友好提示', await hasText(page, '项目不存在'))
  })

  /* ========== 4. Notes ========== */
  await scenario('Notes CRUD / 富文本 / 筛选 / 收藏 / 项目关联', async () => {
    await applySeed(page)
    await goto(page, '/notes')
    R.check('N1 笔记列表条数正确', (await countOf('.note-card')) === 2)
    await goto(page, '/notes/n-rich')
    const richHtml = await page.evaluate(() => document.querySelector('.note-prose')?.innerHTML ?? '')
    R.check('N2 富文本格式保存后可恢复', richHtml.includes('<h2') && richHtml.includes('<strong'), richHtml.slice(0, 120))
    R.check('N3 笔记关联项目显示正确', await hasText(page, 'QA项目甲'))

    await goto(page, '/notes')
    await setField('#filter-note-search', 'QA笔记-纯文本')
    await settle(page, 200)
    R.check('N4 笔记搜索命中', (await countOf('.note-card')) === 1)
    await setField('#filter-note-search', 'zzz-不存在')
    await settle(page, 200)
    R.check('N5 搜索无结果有友好提示', await hasText(page, '没有找到匹配的笔记'))
    await setField('#filter-note-search', '')
    await settle(page, 180)
    await clickText(page, 'button', '技术学习', { required: false })
    await settle(page, 200)
    R.check('N6 分类筛选可用', (await countOf('.note-card')) === 1)
    await clickText(page, 'button', '全部笔记', { required: false })
    await settle(page, 180)
    await clickText(page, 'button', '仅看收藏', { required: false })
    await settle(page, 200)
    R.check('N7 收藏筛选可用', (await countOf('.note-card')) === 1)

    // Create a real rich note through the editor.
    await goto(page, '/notes')
    await clickText(page, 'button', '新建笔记', { required: true })
    // NoteEditorView is a lazy-loaded route chunk; wait for the real field
    // instead of a fixed delay (which is flaky under a loaded CI/browser).
    await page.waitForSelector('#editor-title', { timeout: 12000 }).catch(() => {})
    await settle(page, 200)
    R.check('N8 富文本编辑器可打开', (await countOf('#editor-title')) === 1)
    await setField('#editor-title', 'QA-编辑器新建笔记')
    await page.click('.ProseMirror')
    await page.keyboard.type('QA 编辑器正文，用于验证保存与刷新。')
    await clickText(page, 'button', '保存笔记', { required: true })
    await settle(page, 650)
    const allNotes = await list('mindspace.notes.v1', 'notes')
    const created = allNotes.find((n) => n.title === 'QA-编辑器新建笔记')
    R.check('N9 新建笔记保存成功', !!created, `笔记数=${allNotes.length}`)
    R.check('N10 编辑器内容写入正文', (created?.content ?? '').includes('QA 编辑器正文'))
    await reload(page)
    R.check('N11 刷新后新建笔记仍可打开', await hasText(page, 'QA-编辑器新建笔记'))

    // Edit an existing rich note and verify persistence after reload.
    await goto(page, '/notes/n-rich/edit')
    await settle(page, 550)
    await setField('#editor-title', 'QA笔记-富文本(已改)')
    await clickText(page, 'button', '保存笔记', { required: true })
    await settle(page, 650)
    await reload(page)
    R.check('N12 编辑标题刷新后保持', await hasText(page, 'QA笔记-富文本(已改)'))
    const edited = (await list('mindspace.notes.v1', 'notes')).find((n) => n.id === 'n-rich')
    R.check('N13 编辑后富文本格式保留', (edited?.content ?? '').includes('<strong>'))

    await goto(page, '/notes')
    await page.click('[aria-label="删除「QA-编辑器新建笔记」"]')
    await settle(page, 220)
    await confirmDanger()
    R.check('N14 删除笔记生效', (await list('mindspace.notes.v1', 'notes')).length === 2)
  })

  /* ========== 5. Ideas ========== */
  await scenario('Ideas CRUD / 筛选 / 转化 / 转化后状态', async () => {
    await applySeed(page)
    await goto(page, '/ideas')
    R.check('I1 灵感列表条数正确', (await countOf('.idea-card')) === 2)
    await clickText(page, 'button', '新建灵感', { required: true })
    await settle(page, 250)
    await setField('#idea-title', 'QA-新建灵感')
    await setField('#idea-content', '这是一条验收用灵感。')
    await page.select('#idea-category', 'ic-study')
    await dialogSubmit('记录灵感')
    const ideas = await list('mindspace.ideas.v1', 'ideas')
    R.check('I2 新建灵感持久化', ideas.length === 3 && ideas.some((i) => i.title === 'QA-新建灵感'))
    R.check('I3 新建灵感分类正确', ideas.find((i) => i.title === 'QA-新建灵感')?.categoryId === 'ic-study')

    await setField('#filter-idea-search', 'QA-新建灵感')
    await settle(page, 200)
    R.check('I4 灵感搜索命中', (await countOf('.idea-card')) === 1)
    await setField('#filter-idea-search', 'zzz-不存在')
    await settle(page, 200)
    R.check('I5 搜索无结果有友好提示', await hasText(page, '没有找到匹配的灵感'))
    await setField('#filter-idea-search', '')
    await settle(page, 180)
    await clickText(page, 'button', '我的收藏', { required: false })
    await settle(page, 200)
    R.check('I6 收藏筛选可用', (await countOf('.idea-card')) === 1)
    await clickText(page, 'button', '全部灵感', { required: false })
    await settle(page, 180)

    // Convert an open idea into a REAL task.
    await goto(page, '/ideas/i-open')
    await clickText(page, 'button', '转为任务', { required: true })
    await settle(page, 280)
    const prefill = await page.$eval('#convert-task-title', (el) => el.value)
    R.check('I7 转化弹窗自动带入灵感标题', prefill === 'QA-待转化灵感', prefill)
    await dialogSubmit('创建任务')
    const tasks = await list('mindspace.tasks.v1', 'tasks')
    const convertedIdeas = await list('mindspace.ideas.v1', 'ideas')
    const source = convertedIdeas.find((i) => i.id === 'i-open')
    const linkedTask = tasks.find((t) => t.id === source?.convertedTaskId)
    R.check('I8 转化生成真实任务', tasks.length === 4 && !!linkedTask, `任务数=${tasks.length}`)
    R.check('I9 原灵感保留且标记已转化', !!source && source.status === 'converted')
    R.check('I10 任务 ID 关联正确', linkedTask?.title === 'QA-待转化灵感')
    await goto(page, '/tasks')
    R.check('I11 Tasks 模块同步出现转化任务', await hasText(page, 'QA-待转化灵感'))
    await goto(page, '/ideas/i-open')
    R.check('I12 已转化灵感不重复转化', !(await page.evaluate(() => [...document.querySelectorAll('.detail-hero__actions button')].some((b) => b.textContent.trim() === '转为任务'))))

    // Deleting the converted task must be handled explicitly by Ideas.
    await goto(page, '/tasks')
    await page.click('[aria-label="删除「QA-已完成任务C」"]')
    await settle(page, 220)
    await confirmDanger()
    await goto(page, '/ideas/i-conv')
    R.check('I13 删除转化任务后灵感保留', await hasText(page, 'QA-已转化灵感'))
    R.check('I14 删除转化任务后有明确失效提示', await hasText(page, '关联的任务已被删除'))
  })

  /* ========== 6. Settings ========== */
  await scenario('Settings 数据统计与一致性检查', async () => {
    await applySeed(page)
    await goto(page, '/settings')
    await settle(page, 350)
    const values = await texts('.overview__value')
    R.check('S1 数据概况与业务数据一致', JSON.stringify(values.slice(0, 4)) === JSON.stringify(['3', '2', '2', '2']), values.join('/'))
    await clickText(page, 'button', '运行检查', { required: true })
    await settle(page, 500)
    R.check('S2 一致性检查可执行', (await toast()).includes('检查完成'))
    await applySeed(page)
  })

  /* ========== 7. Cross-module linkage ========== */
  await scenario('跨模块数据联动', async () => {
    await applySeed(page)
    // 1) create a task -> dashboard updates without reload
    await goto(page, '/tasks')
    await page.click('.tasks-head__create')
    await settle(page, 230)
    await setField('#task-title', 'QA-联动任务')
    await setField('#task-due', isoDay(0))
    await dialogSubmit('创建任务')
    await goto(page, '/')
    const stats = await texts('.stat__value')
    R.check('L1 创建任务后首页统计更新', stats[0] === '2项', `今日任务=${stats[0]}`)

    // 2) create a project -> task linking options include it
    await goto(page, '/projects')
    await page.click('.projects-head__create')
    await settle(page, 230)
    await setField('#project-name', 'QA-联动项目')
    await dialogSubmit('创建项目')
    await goto(page, '/ideas/i-open')
    await clickText(page, 'button', '转为任务', { required: true })
    await settle(page, 260)
    const options = await page.$$eval('#convert-task-project option', (els) => els.map((e) => e.textContent.trim()))
    R.check('L2 新项目出现在任务关联选项中', options.includes('QA-联动项目'), options.join('/'))
    await clickText(page, '[role="dialog"] button', '取消', { required: true })
    await settle(page, 220)

    // 3) delete project -> all child records survive (checked in Projects group too)
    await goto(page, '/projects')
    await page.click('[aria-label="删除「QA-联动项目」"]')
    await settle(page, 220)
    await confirmDanger('确认删除项目')
    R.check('L3 删除项目后任务与笔记数量不变', (await list('mindspace.tasks.v1', 'tasks')).length === 4 && (await list('mindspace.notes.v1', 'notes')).length === 2)

    // 4) idea conversion -> Tasks shows it (checked in Ideas group; verify live store here)
    await goto(page, '/ideas/i-open')
    await clickText(page, 'button', '转为任务', { required: true })
    await settle(page, 260)
    await dialogSubmit('创建任务')
    const tasks = await list('mindspace.tasks.v1', 'tasks')
    const ideas = await list('mindspace.ideas.v1', 'ideas')
    R.check('L4 灵感转化后任务出现在统一数据源', tasks.length === 5 && tasks.some((t) => t.id === ideas.find((i) => i.id === 'i-open')?.convertedTaskId))

    // 5) delete converted task -> Ideas handles the dangling link
    const convertedId = ideas.find((i) => i.id === 'i-open')?.convertedTaskId
    await goto(page, '/tasks')
    await page.click(`[aria-label="删除「QA-待转化灵感」"]`)
    await settle(page, 220)
    await confirmDanger()
    await goto(page, '/ideas/i-open')
    R.check('L5 删除转化任务后灵感状态被正确处理', (await list('mindspace.tasks.v1', 'tasks')).length === 4 && (await hasText(page, '关联的任务已被删除')))
    R.check('L6 失效关联可被一致性检查发现', await (async () => {
      await goto(page, '/settings')
      // The integrity report is computed asynchronously (IndexedDB read +
      // snapshot check); wait for the result instead of a fixed delay.
      await page
        .waitForFunction(() => (document.body?.textContent ?? '').includes('转化任务已被删除'), { timeout: 10000 })
        .catch(() => {})
      return hasText(page, '转化任务已被删除')
    })())

    // 7) reload keeps everything consistent
    await reload(page)
    const afterReload = await texts('.overview__value')
    R.check('L7 修改后刷新页面数据保持一致', JSON.stringify(afterReload.slice(0, 4)) === JSON.stringify(['4', '2', '2', '2']), afterReload.join('/'))
  })

  R.check('C1 全流程无控制台错误', consoleEvents.filter((e) => e.type === 'pageerror' || e.type === 'error' || e.type === 'http-404').length === 0, JSON.stringify(consoleEvents.slice(0, 6)))
} finally {
  await browser.close()
  R.save('core-results.json')
  R.summary()
}
