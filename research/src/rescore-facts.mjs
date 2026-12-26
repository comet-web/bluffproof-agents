// node src/rescore-facts.mjs data/same-vote-haiku.jsonl [--save]
// Reads the saved replies again and scores them with the current rules, without asking a model. Votes are counted again too.
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { benchmarks } from './benchmarks.mjs'
import { parseAnswer, runFlow } from './engine.mjs'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
for (const file of process.argv.slice(2).filter(f => !f.startsWith('--'))) {
  const rows = readFileSync(file, 'utf8').trim().split('\n').map(l => JSON.parse(l)), changes = []
  for (const r of rows.filter(r => r.task === 'hiddenbench')) {
    const task = benchmarks.hiddenbench.make(r.seed), path = join(root, `flows/${r.flow}.json`), flow = existsSync(path) ? JSON.parse(readFileSync(path, 'utf8')) : null
    let answer
    if (flow && !flow.council) {   // the engine asks step by step and member by member, so the saved replies can be handed out in that order
      const replies = flow.steps.flatMap(s => r.log.filter(l => l.step === s.id).sort((a, b) => a.member - b.member))
      ;({ answer } = await runFlow({ ask: async () => replies.shift() }, flow, task, r.seed))
    } else answer = parseAnswer(r.log.at(-1).text)
    const score = await task.score(answer)
    if (score !== r.score) changes.push(`${r.flow} seed ${r.seed}: ${r.score} -> ${score}`)
    Object.assign(r, { answer, score })
  }
  const total = {}
  for (const r of rows) { const t = total[r.flow] ??= [0, 0]; t[0] += r.score; t[1]++ }
  console.log(file, Object.entries(total).map(([f, [a, n]]) => `${f} ${+a.toFixed(2)} of ${n}`).join(', '), changes.length ? `\n  changed: ${changes.join('; ')}` : '| nothing changed')
  if (process.argv.includes('--save')) writeFileSync(file, rows.map(r => JSON.stringify(r)).join('\n') + '\n')
}
