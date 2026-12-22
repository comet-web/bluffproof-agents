// node src/report.mjs results/main.jsonl [more.jsonl ...]
// Writes a table (.md) and the numbers (.summary.json) next to the first file.
//
// Rules, fixed before any results were seen:
//   best        = highest average score
//   recommended = the flow using the fewest tokens among those within 0.03 of the best
//   clear gain  = the 95% range of (flow - single agent), paired by problem, stays above 0
import { readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { rng, tasks as own } from './tasks.mjs'
import { benchmarks } from './benchmarks.mjs'

const tasks = { ...own, ...benchmarks }

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const files = process.argv.length > 2 ? process.argv.slice(2) : ['results/main.jsonl']
const rows = files.flatMap(f => readFileSync(join(root, f), 'utf8').trim().split('\n').map(l => JSON.parse(l)))
const name = files[0].replace(/\.jsonl$/, '')
const CLOSE = 0.03, BASE = 'autocracy'
const order = ['autocracy', 'hierarchy', 'democracy', 'communism', 'free-market', 'technocracy', 'council', 'roundtable', 'roundtable-no-trust', 'technocracy-trust', 'editor', 'all-facts']
if (!rows.some(r => r.flow === BASE)) { console.error('The report compares every flow with a single agent. Run again with autocracy included in --flows.'); process.exit(1) }
const flows = order.filter(f => rows.some(r => r.flow === f))
const mean = a => a.reduce((s, x) => s + x, 0) / a.length
const round = (x, d = 2) => +x.toFixed(d)

function range(values) {   // bootstrap 95% range of the mean
  const r = rng(7), means = []
  for (let i = 0; i < 4000; i++) means.push(mean(values.map(() => values[Math.floor(r() * values.length)])))
  means.sort((a, b) => a - b)
  return [round(means[100]), round(means[3899])]
}
function compare(subset) {
  const key = r => `${r.task}/${r.seed}`
  const base = Object.fromEntries(subset.filter(r => r.flow === BASE).map(r => [key(r), r.score]))
  const count = f => new Set(subset.filter(r => r.flow === f).map(key)).size   // a flow is compared only if it ran on every problem
  const cells = flows.filter(f => count(f) === count(BASE)).map(flow => {
    const own = subset.filter(r => r.flow === flow)
    const gains = own.map(r => r.score - base[key(r)])
    const gain95 = range(gains)
    return { flow, problems: own.length, score: round(mean(own.map(r => r.score)), 3), gain: round(mean(gains), 3), gain95,
      clearGain: flow !== BASE && gain95[0] > 0, clearLoss: flow !== BASE && gain95[1] < 0,
      wins: gains.filter(g => g > 1e-9).length, losses: gains.filter(g => g < -1e-9).length,
      calls: round(mean(own.map(r => r.calls)), 1), tokens: Math.round(mean(own.map(r => r.tokens))), seconds: round(mean(own.map(r => r.ms)) / 1000, 1),
      unreadable: own.filter(r => !r.parsed).length }
  })
  const top = Math.max(...cells.map(c => c.score))
  const best = cells.filter(c => c.score === top).sort((a, b) => a.tokens - b.tokens)[0].flow
  const recommended = cells.filter(c => c.score >= top - CLOSE).sort((a, b) => a.tokens - b.tokens)[0].flow
  return { best, recommended, cells }
}

const names = Object.keys(tasks).filter(t => rows.some(r => r.task === t))
const summary = { model: 'claude-haiku-5-5, low effort, no tools', totalCalls: rows.reduce((s, r) => s + r.log.length, 0),
  totalTokens: rows.flatMap(r => r.log).reduce((s, x) => s + x.tokens, 0), totalUsd: round(rows.flatMap(r => r.log).reduce((s, x) => s + x.usd, 0), 2),
  overall: compare(rows), byTask: Object.fromEntries(names.map(t => [t, { title: tasks[t].title, ...compare(rows.filter(r => r.task === t)) }])) }
writeFileSync(join(root, `${name}.summary.json`), JSON.stringify(summary, null, 2) + '\n')

const pct = x => `${Math.round(x * 100)}`
const md = [`# Results`, '', `Scores run from 0 to 100. **Bold** is the highest average. * marks a clear gain over a single agent, and ! a clear loss (95% range, paired by problem).`, '',
  `| Task | ${flows.join(' | ')} |`, `|---|${flows.map(() => '---:').join('|')}|`,
  ...[...names.map(t => [tasks[t].title, summary.byTask[t]]), ['**All tasks**', summary.overall]].map(([title, c]) =>
    `| ${title} | ${flows.map(f => c.cells.find(x => x.flow === f)).map(x => !x ? '–' : `${x.flow === c.best ? `**${pct(x.score)}**` : pct(x.score)}${x.clearGain ? '*' : x.clearLoss ? '!' : ''}`).join(' | ')} |`),
  `| Agent calls per problem | ${flows.map(f => summary.overall.cells.find(x => x.flow === f)?.calls ?? '–').join(' | ')} |`,
  `| Tokens per problem | ${flows.map(f => summary.overall.cells.find(x => x.flow === f)?.tokens.toLocaleString('en') ?? '–').join(' | ')} |`,
  `| Seconds per problem | ${flows.map(f => summary.overall.cells.find(x => x.flow === f)?.seconds ?? '–').join(' | ')} |`, '',
  '## Difference from a single agent', '', '| Task | Flow | Average gain | 95% range | Better / worse / same |', '|---|---|---:|---|---|',
  ...names.flatMap(t => summary.byTask[t].cells.filter(c => c.flow !== BASE).map(c => `| ${tasks[t].title} | ${c.flow} | ${c.gain >= 0 ? '+' : ''}${pct(c.gain)} | ${pct(c.gain95[0])} to ${pct(c.gain95[1])} | ${c.wins} / ${c.losses} / ${c.problems - c.wins - c.losses} |`)), ''].join('\n')
writeFileSync(join(root, `${name}.md`), md)
console.log(md)
console.log('Recommended:', Object.fromEntries(names.map(t => [t, summary.byTask[t].recommended])))
console.log(`${summary.totalCalls} calls, ${summary.totalTokens.toLocaleString('en')} tokens, $${summary.totalUsd}`)
