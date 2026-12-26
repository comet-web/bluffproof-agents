// node src/run.mjs --seeds 1-6 --out results/main.jsonl [--tasks planning,review] [--flows autocracy,democracy] [--max-usd 1]
import { appendFileSync, mkdirSync, readFileSync, readdirSync, existsSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { Agents, runFlow } from './engine.mjs'
import { tasks as own } from './tasks.mjs'
import { benchmarks } from './benchmarks.mjs'

const tasks = { ...own, ...benchmarks }

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const arg = (name, fallback) => { const i = process.argv.indexOf(`--${name}`); return i < 0 ? fallback : process.argv[i + 1] }
const [from, to = from] = arg('seeds', '1').split('-').map(Number)
const out = join(root, arg('out', 'results/run.jsonl'))
const load = dir => readdirSync(join(root, dir)).filter(f => f.endsWith('.json')).map(f => JSON.parse(readFileSync(join(root, dir, f), 'utf8')))
const civilizations = load('flows'), all = [...civilizations, ...load('templates')]   // templates only run when named with --flows
const wanted = arg('flows', civilizations.map(f => f.name).join(',')).split(',')
const flows = all.filter(f => wanted.includes(f.name))
const names = arg('tasks', Object.keys(own).join(',')).split(',')
const agents = new Agents({ server: arg('server'), model: arg('model', 'haiku'), effort: arg('effort', 'low'), parallel: +arg('parallel', 8), maxUsd: +arg('max-usd', 1), timeout: +arg('timeout', 90) })

mkdirSync(dirname(out), { recursive: true })
const finished = new Set(existsSync(out) ? readFileSync(out, 'utf8').trim().split('\n').filter(Boolean).map(l => { const j = JSON.parse(l); return `${j.task}/${j.seed}/${j.flow}` }) : [])
const started = Date.now()
const save = (task, seed, flow, res, extra = {}) => appendFileSync(out, JSON.stringify({ task, seed, flow, ...res, ...extra }) + '\n')

const jobs = names.flatMap(name => Array.from({ length: to - from + 1 }, (_, i) => ({ name, seed: from + i })))
const results = await Promise.allSettled(jobs.map(async ({ name, seed }) => {
  if (flows.every(f => finished.has(`${name}/${seed}/${f.name}`))) return
  const task = tasks[name].make(seed)
  const civs = flows.filter(f => !f.council)
  const done = await Promise.all(civs.map(async f => [f, await runFlow(agents, f, task, seed)]))
  const rows = done.map(([f, res]) => [f.name, res])
  for (const f of flows.filter(f => f.council)) {
    const answers = done.map(([c, res], i) => ({ text: res.final, label: `Civilization ${i + 1}` }))
    const res = await runFlow(agents, f, task, seed, { civilizations: answers })
    const sum = k => done.reduce((s, [, d]) => s + d[k], 0)   // a council also pays for its members' work
    rows.push([f.name, { ...res, calls: res.calls + sum('calls'), tokens: res.tokens + sum('tokens'), usd: res.usd + sum('usd'), ms: res.ms + Math.max(...done.map(([, d]) => d.ms)) }])
  }
  for (const [flow, res] of rows) save(name, seed, flow, res)   // saved together, so a failed problem can simply be rerun
}))
for (const [i, x] of results.entries()) if (x.status === 'rejected') console.log(`FAILED ${jobs[i].name} seed ${jobs[i].seed}: ${x.reason.message}`)
console.log(`${agents.calls} agent calls, $${agents.usd.toFixed(3)} at list price, ${Math.round((Date.now() - started) / 1000)} s`)
