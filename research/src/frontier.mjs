// node src/frontier.mjs
// Copies runs from data/ to results/, without any question or answer text.
import { readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { benchmarks } from './benchmarks.mjs'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const load = pattern => readdirSync(join(root, 'data')).filter(f => pattern.test(f)).flatMap(f => readFileSync(join(root, 'data', f), 'utf8').trim().split('\n').map(l => ({ run: f.replace(/-[a-d]\.jsonl$|\.jsonl$/, ''), ...JSON.parse(l) })))
const save = (name, rows) => { if (rows.length) { writeFileSync(join(root, `results/${name}.jsonl`), rows.map(r => JSON.stringify(r)).join('\n') + '\n'); console.log(rows.length, `runs saved to results/${name}.jsonl`) } }

for (const [pattern, name] of [[/^frontier-.*\.jsonl$/, 'frontier'], [/^trust-.*\.jsonl$/, 'trust-test'], [/^library-check.*\.jsonl$/, 'library-check']])
  save(name, load(pattern).sort((a, b) => a.task.localeCompare(b.task) || a.seed - b.seed || a.flow.localeCompare(b.flow))
    .map(({ run, answer, final, log, ...r }) => ({ ...r, id: benchmarks[r.task]?.make(r.seed).id, log: log.map(({ text, ...l }) => l) })))

// `same` groups equal answers with a letter, so agreement can be counted without showing an answer.
save('games', load(/^games-.*\.jsonl$/).sort((a, b) => a.run.localeCompare(b.run) || a.seed - b.seed || a.flow.localeCompare(b.flow)).map(({ log, ...r }) => {
  const keys = [...new Set(log.map(l => l.key))]
  return { ...r, log: log.map(({ text, key, ...l }) => ({ ...l, ...(key === undefined ? {} : r.family === 'proofs' ? { says: key } : { same: 'abcdefgh'[keys.indexOf(key)] }) })) }
}))

// The same 20 problems for every way of working. The first 10 were repeated with a stronger model.
const rows = (pattern, model, names) => load(pattern).filter(r => names[r.flow]).map(r => ({ model, flow: names[r.flow], task: r.task, seed: r.seed, id: benchmarks[r.task].make(r.seed).id, score: r.score, calls: r.calls, tokens: r.tokens }))
const table = { 'library:round-table': 'round-table' }
save('same-problems', [...rows(/^library-check\.jsonl$/, 'haiku', { ...table, 'library:single-agent': 'one-agent-with-every-fact' }), ...rows(/^same-vote-haiku/, 'haiku', { democracy: 'vote' }), ...rows(/^same-table-sonnet/, 'sonnet', table), ...rows(/^same-vote-sonnet/, 'sonnet', { democracy: 'vote' })]
  .sort((a, b) => a.model.localeCompare(b.model) || a.flow.localeCompare(b.flow) || a.seed - b.seed))
