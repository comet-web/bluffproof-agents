// node src/rescore-coding.mjs data/hard-model-haiku.jsonl [--wrong] [--save]
// Scores the saved programs again with the current rules. If a program now gets another verdict from the open examples, the agents
// were told something wrong during the run. That problem is taken out, and coding.mjs runs it again.
// --wrong scores only the programs that count as wrong, one at a time. Do this when nothing else runs: on a busy computer, a right program can miss the time limit.
import { readFileSync, writeFileSync } from 'node:fs'
import { codeFor, sets } from './coding.mjs'
import { runCode } from './sandbox.mjs'

const save = process.argv.includes('--save'), quiet = process.argv.includes('--wrong')
for (const file of process.argv.slice(2).filter(f => !f.startsWith('--'))) {
  const saved = readFileSync(file, 'utf8').trim().split('\n').map(l => JSON.parse(l)), set = /(^|[\\/])more/.test(file) ? sets.more : sets.hard, rows = set.rows()
  const seeds = [...new Set(saved.filter(r => !quiet || r.score !== 1).map(r => r.seed))], out = new Set(), notes = []
  await Promise.all(Array.from({ length: quiet ? 1 : 4 }, async () => { while (seeds.length) {
    const seed = seeds.shift(), p = await set.make(rows[seed - 1]), mine = saved.filter(r => r.seed === seed), seen = new Map()
    if (p.id !== mine[0].id || p.open >= p.cases.length) { out.add(seed); notes.push(`${mine[0].id} left out`); continue }
    const run = text => { if (!seen.has(text)) seen.set(text, runCode(codeFor(text, p.name), p.name, p.cases.map(c => c[0]), 200000, 4000, p.open).then(o => o.map((x, i) => !('error' in x) && p.equal(x.value, p.cases[i][1])))); return seen.get(text) }
    if (quiet) {
      for (const r of mine.filter(r => r.score !== 1)) {
        // A failed example already means a score of 0. For the stress test, the replies of the second agent are not answers.
        if ('passed' in r && r.passed === false) continue
        const verdict = await run(r.log.filter(l => l.step !== 'twin').at(-1).text)
        if (verdict.every(Boolean)) { notes.push(`${r.id} ${r.flow}: 0 -> 1`); r.score = 1 }
      }
      continue
    }
    for (const r of mine) {
      const checked = r.flow.startsWith('try-'), verdicts = await Promise.all(r.log.map(async l => (await run(l.text)).slice(0, p.open).every(Boolean)))
      // With a check, every try but the last one must have failed the examples, and the last one passed exactly if the run says so.
      if (checked && (verdicts.slice(0, -1).some(Boolean) || (verdicts.at(-1) !== r.passed))) { out.add(seed); notes.push(`${r.id} ${r.flow}: other verdict from the examples`) }
      if (r.flow === 'one-attempt') r.passed = verdicts[0]
      if (checked && !r.passed) continue   // the best failed try was returned, and a failed example already means a score of 0
      const score = +(await run(r.log.at(-1).text)).every(Boolean)
      if (score !== r.score) { notes.push(`${r.id} ${r.flow}: ${r.score} -> ${score}`); r.score = score }
    }
  } }))
  console.log(`${file}: ${new Set(saved.map(r => r.seed)).size} problems, ${out.size} to run again or left out\n  ${notes.join('\n  ')}`)
  if (save) writeFileSync(file, saved.filter(r => !out.has(r.seed)).map(r => JSON.stringify(r)).join('\n') + '\n')
}
