// node src/library-check.mjs --task hiddenbench --seeds 34-53 --flows round-table,single-agent --out data/library-check.jsonl
// Scores the published library (../index.js) instead of the experiment engine, so the shipped wording is what gets tested.
import { appendFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { runFlow } from '../../index.js'
import { Agents, parseAnswer } from './engine.mjs'
import { benchmarks } from './benchmarks.mjs'
import { tasks as own } from './tasks.mjs'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const arg = (name, fallback) => { const i = process.argv.indexOf(`--${name}`); return i < 0 ? fallback : process.argv[i + 1] }
const task = arg('task', 'hiddenbench'), [from, to = from] = arg('seeds', '34').split('-').map(Number)
const agents = new Agents({ server: arg('server'), model: arg('model', 'haiku'), parallel: +arg('parallel', 9), maxUsd: +arg('max-usd', 0.3) })
const totals = {}
await Promise.all(Array.from({ length: to - from + 1 }, async (_, i) => {
  const t = { ...own, ...benchmarks }[task].make(from + i)
  for (const flow of arg('flows', 'round-table,single-agent').split(',')) try {
    const log = []
    const ask = async c => { const x = await agents.ask(c.kind, c.prompt); log.push({ step: c.step, member: c.member, ...x }); return x.text }
    const r = await runFlow(flow, { task: t.prompt, sources: (t.facts ?? []).map(f => f.replace('Private fact that only you know: ', '')), ask })
    const answer = parseAnswer(r.answer), score = await t.score(answer), tokens = log.reduce((s, x) => s + x.tokens, 0)
    appendFileSync(join(root, arg('out', 'data/library-check.jsonl')), JSON.stringify({ task, seed: from + i, flow: `library:${flow}`, answer, score, calls: log.length, tokens, log }) + '\n')
    const s = totals[flow] ??= { problems: 0, score: 0, tokens: 0 }; s.problems++; s.score += score; s.tokens += tokens
  } catch (e) { console.log(`FAILED ${flow} seed ${from + i}: ${e.message.slice(0, 200)}`) }
}))
for (const [flow, s] of Object.entries(totals)) console.log(flow, `average score ${(100 * s.score / s.problems).toFixed(1)}, ${Math.round(s.tokens / s.problems)} tokens, ${s.problems} problems`)
console.log(agents.calls, 'calls', '$' + agents.usd.toFixed(3))
