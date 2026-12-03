import fs from 'node:fs'
import path from 'node:path'
import { ROOT } from './lib.mjs'

const SRC = path.join(ROOT, 'src')

function walk(dir) {
  const out = []
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) out.push(...walk(full))
    else if (/\.(vue|ts|css)$/.test(entry.name)) out.push(full)
  }
  return out
}

const files = walk(SRC)
const contents = new Map(files.map((file) => [file, fs.readFileSync(file, 'utf8')]))
const sourceFiles = [...contents.keys()].filter((f) => /\.(vue|ts)$/.test(f))
const all = [...contents.values()].join('\n')

/* Unreferenced Vue components */
const vueFiles = sourceFiles.filter((f) => f.endsWith('.vue'))
const unreferenced = vueFiles.filter((file) => {
  const base = path.basename(file, '.vue')
  return ![...contents.entries()].some(
    ([other, text]) => other !== file && (text.includes(`${base}.vue`) || text.includes(`/${base}'`)),
  )
})

/* Dependency usage */
const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'))
const deps = Object.keys(pkg.dependencies)
const unusedDeps = deps.filter((dep) => !all.includes(`'${dep}`) && !all.includes(`"${dep}`) && !all.includes(`${dep}/`))

/* Code-smell counters */
const count = (pattern) => (all.match(pattern) ?? []).length
const voidCalls = [...all.matchAll(/\bvoid\s+([A-Za-z_$][\w$.]*)\s*\(/g)].map((m) => m[1])
const consoles = [...all.matchAll(/console\.(warn|error|log)\(/g)].map((m) => m[0])
const listeners = {
  addEventListener: count(/addEventListener\(/g),
  removeEventListener: count(/removeEventListener\(/g),
  setTimeout: count(/setTimeout\(/g),
  clearTimeout: count(/clearTimeout\(/g),
}
const tsIgnores = count(/@ts-ignore|@ts-expect-error/g)
const deepWatchers = count(/\{\s*deep:\s*true\s*\}/g)

const report = {
  sourceFileCount: files.length,
  vueComponentCount: vueFiles.length,
  unreferencedComponents: unreferenced.map((f) => path.relative(ROOT, f).replace(/\\/g, '/')),
  declaredDependencies: deps,
  unusedDependencyCandidates: unusedDeps,
  voidCalls: [...new Set(voidCalls)],
  consoleCalls: consoles,
  listeners,
  tsIgnores,
  deepWatchers,
}
fs.writeFileSync(path.join(ROOT, '.qa', 'static-results.json'), JSON.stringify(report, null, 2))
console.log(JSON.stringify(report, null, 2))
