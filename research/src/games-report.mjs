// node src/games-report.mjs [results/games.jsonl]
// Turns the saved scores of the developer-work tests into tables.
import { readFileSync, writeFileSync } from 'node:fs'

const file = process.argv[2] ?? 'results/games.jsonl'
const rows = readFileSync(file, 'utf8').trim().split('\n').map(l => JSON.parse(l))
const out = []
const say = (...x) => out.push(...x)
const sum = (a, f) => a.reduce((s, x) => s + f(x), 0)
const count = (a, f) => a.filter(f).length
const full = x => +(x.score === 1)
const isStrong = r => r.run.startsWith('games-stronger')
const small = rows.filter(r => !isStrong(r))
const pools = small.filter(r => r.flow === 'pool')

const titles = {
  web: 'Web pages, every rule in the request',
  'web-brief': 'Web pages, general rules left out',
  science: 'Scientific functions, traps pointed out',
  'science-brief': 'Scientific functions, short request',
  contest: 'University maths contest',
  puzzles: 'ARC-AGI-2 puzzles, solved with a program'
}
const names = {
  repair: 'try-and-check',
  challenge: 'challenge',
  'draft-and-fix': 'draft-and-fix',
  'cross-check': 'cross-check',
  'manager-workers': 'manager-workers',
  contract: 'manager-workers with a contract'
}

const pairs = small.flatMap(r => {
  const base = pools.find(p => p.run === r.run && p.seed === r.seed)
  return r.flow === 'pool' || !base ? [] : [{ ...r, one: full(base), now: full(r), cost: base.log[0].tokens }]
})
function table(list) {
  say('| Flow | One agent | With the flow | Wrong answers fixed | Right answers broken | Tokens |', '|---|---:|---:|---:|---:|---:|')
  for (const f of Object.keys(names)) {
    const a = list.filter(r => r.flow === f)
    if (!a.length) continue
    const right = sum(a, r => r.one)
    const cost = (sum(a, r => r.tokens) / sum(a, r => r.cost)).toFixed(1)
    say(`| ${names[f]} | ${right} of ${a.length} | ${sum(a, r => r.now)} of ${a.length} | ${count(a, r => r.now > r.one)} of ${a.length - right} | ${count(a, r => r.now < r.one)} of ${right} | ${cost}x |`)
  }
  say('')
}

say('# Results on developer work', '', 'An answer counts only if it is completely right. "One agent" is the first attempt, and every flow starts from that same attempt, except manager-workers. Written by `src/games-report.mjs`.', '')
say('## All kinds of work together', '', 'Without the puzzles and the theorems, which are listed below. The flows were not all run on the same problems, so compare each row with its own "one agent" column.', '')
table(pairs.filter(r => r.family !== 'puzzles' && r.family !== 'proofs'))
for (const [f, title] of Object.entries(titles)) {
  const p = pools.filter(r => r.family === f).flatMap(r => r.log)
  say(`## ${title}`, '', `First attempts that were completely right: ${sum(p, full)} of ${p.length}.`, '')
  table(pairs.filter(r => r.family === f))
}

const tries = pools.filter(r => r.family === 'puzzles').flatMap(r => r.log)
const two = pools.filter(r => r.family === 'contest').map(r => r.log)
const agree = two.filter(([a, b]) => a.same === b.same)
const differ = two.filter(([a, b]) => a.same !== b.same)
say('## What tells you that an answer is right?', '', '| Signal | Right when the signal is good | Right when it is bad |', '|---|---:|---:|')
say(`| A puzzle program reproduces every example | ${count(tries, l => l.passed && l.score)} of ${count(tries, l => l.passed)} | ${count(tries, l => !l.passed && l.score)} of ${count(tries, l => !l.passed)} |`)
say(`| Two separate contest answers agree | ${sum(agree, l => l[0].score)} of ${agree.length} | ${sum(differ, l => l[0].score)} of ${differ.length} (first answer) |`, '')

function verdicts(list, label) {
  for (const v of ['false', 'true']) {
    const a = list.filter(r => r.id.endsWith(`-${v}`))
    say(`| ${label} | ${v} | ${count(a, r => r.says === v)} of ${a.length} | ${count(a, r => r.says !== v && r.says !== 'unsure')} | ${count(a, r => r.says === 'unsure')} |`)
  }
}
say('## Is this research theorem true? (BrokenArXiv)', '', 'Every theorem was given twice: as published, and with a change that makes it false.', '', '| Flow | Theorem is | Right verdict | Wrong verdict | Unsure |', '|---|---|---:|---:|---:|')
for (const [f, label] of [['pool', 'One agent'], ['draft-and-fix', 'draft-and-fix'], ['cross-check', 'cross-check'], ['challenge', 'challenge']]) verdicts(small.filter(r => r.family === 'proofs' && r.flow === f), label)

const strong = rows.filter(r => isStrong(r) && r.flow === 'pool')
say('')
const s = strong.filter(r => r.family === 'puzzles')
if (s.length) {
  const ids = s.map(r => r.seed)
  const weak = pools.filter(r => r.family === 'puzzles' && ids.includes(r.seed))
  const again = small.filter(r => r.family === 'puzzles' && r.flow === 'repair' && ids.includes(r.seed))
  const usd = a => (sum(a, r => sum(r.log, l => l.usd)) / a.length).toFixed(3)
  const failed = list => new Set(list.filter(r => !full(r)).map(r => r.seed))
  const lost = s.filter(r => failed(weak).has(r.seed) && failed(again).has(r.seed))
  say('## A stronger model instead of more agents', '', `The same ${s.length} puzzles.`, '', '| Setup | Solved | List price per puzzle |', '|---|---:|---:|')
  say(`| Small model, one attempt | ${sum(weak, full)} of ${weak.length} | $${(sum(weak, r => r.log[0].usd) / weak.length).toFixed(3)} |`)
  say(`| Small model, try-and-check with up to 4 tries | ${sum(again, full)} of ${again.length} | $${usd(again)} |`)
  say(`| Stronger model, one attempt | ${sum(s, full)} of ${s.length} | $${usd(s)} |`, '')
  say(`Of the ${lost.length} puzzles that the small model failed both ways, the stronger model solved ${sum(lost, full)}.`, '')
}
const text = out.join('\n').trimEnd() + '\n'
writeFileSync(file.replace('.jsonl', '.md'), text)
console.log(text)
