// node src/rescore.mjs data/games-science-brief.jsonl
// Scores saved science answers again, for example after a test was found to be unfair.
import { readFileSync, writeFileSync } from 'node:fs'
import { functions, refs } from './sciencetasks.mjs'
import { codeIn, runCode } from './sandbox.mjs'

const file = process.argv[2], rows = readFileSync(file, 'utf8').trim().split('\n').map(l => JSON.parse(l)), seen = new Map()
const test = (r, text) => { const f = functions[r.seed - 1], short = r.family.endsWith('-brief'), key = f.name + text
  if (!seen.has(key)) { const cases = [...f.known, ...f.hidden].filter(c => !short || c[0] !== 'NaCl '); seen.set(key, runCode(codeIn(text) ?? '', f.name, cases).then(o => o.flatMap((x, i) => !('error' in x) && f.same(x.value, refs[f.name](...cases[i])) ? [] : [i]))) }
  return seen.get(key) }
let changed = 0
for (const r of rows) {
  for (const l of r.log) if (l.score !== undefined) l.score = +!(await test(r, l.text)).length
  r.wrong = await test(r, r.flow === 'pool' ? r.log[0].text : r.log.at(-1).text)
  const now = +!r.wrong.length; if (now !== r.score) { changed++; console.log(r.id, r.flow, r.score, '->', now) } r.score = now
}
writeFileSync(file, rows.map(r => JSON.stringify(r)).join('\n') + '\n'); console.log(rows.length, 'rows,', changed, 'scores changed')
