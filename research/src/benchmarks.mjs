// Public research benchmarks, in the same shape as the tasks in tasks.mjs.
// Seed 1, 2, 3 ... walks through a fixed random order, chosen before any run, so problems are never hand-picked.
import { existsSync, readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { rng, shuffle } from './tasks.mjs'

const data = join(dirname(fileURLToPath(import.meta.url)), '..', 'data')
const cache = {}
const pick = (file, seed, keep = () => true) => {
  if (!existsSync(join(data, file))) throw new Error('Benchmarks not downloaded yet. Run: node src/fetch.mjs')
  const rows = cache[file] ??= shuffle(rng(2026), JSON.parse(readFileSync(join(data, file), 'utf8')).filter(keep))
  if (seed > rows.length) throw new Error(`${file} only has ${rows.length} usable tasks`)
  return rows[seed - 1]
}

function hidden(seed) {
  const t = pick('hiddenbench.json', seed)
  return {
    id: t.id,
    prompt: `${t.description}

Facts that every team member knows:
${t.shared_information.map(x => `- ${x}`).join('\n')}
Each team member may also know one fact that nobody else knows. It can change the right choice, so always state the fact that only you know.
Choose exactly one of: ${t.possible_answers.map(x => `"${x}"`).join(', ')}.
Answer format: {"choice": "${t.possible_answers[0]}"}`,
    facts: t.hidden_information.map(x => `Private fact that only you know: ${x}`),
    best: { choice: t.correct_answer },
    score: ans => String(ans?.choice).trim().toLowerCase() === t.correct_answer.trim().toLowerCase() ? 1 : 0
  }
}

// One test grid, and at most 6,000 characters of examples, to keep the cost of 38 agent calls per puzzle low.
const rowsOf = g => g.map(r => r.join('')).join('\n')
const small = t => t.test.length === 1 && t.train.concat(t.test).reduce((s, p) => s + rowsOf(p.input).length + rowsOf(p.output).length, 0) <= 6000
/** The raw puzzle, for flows that write a program instead of a grid. */
export const arcPuzzle = seed => pick('arc-agi-2.json', seed, small)
function arc(seed) {
  const t = pick('arc-agi-2.json', seed, small)
  const truth = rowsOf(t.test[0].output)
  return {
    id: t.id, clip: 6000,
    prompt: `Each example turns an input grid into an output grid with the same hidden rule. Digits are colours. Find the rule and give the output grid for the test input. Every cell must be right.
${t.train.map((p, i) => `EXAMPLE ${i + 1} INPUT\n${rowsOf(p.input)}\nEXAMPLE ${i + 1} OUTPUT\n${rowsOf(p.output)}`).join('\n')}
TEST INPUT
${rowsOf(t.test[0].input)}
Write the grid as a list of rows, each row a string of digits.
Answer format: {"grid": ["012", "345"]}`,
    best: { grid: truth.split('\n') },
    score: ans => Array.isArray(ans?.grid) && ans.grid.map(r => Array.isArray(r) ? r.join('') : String(r).replace(/\s/g, '')).join('\n') === truth ? 1 : 0
  }
}

// Only questions with a short reference answer, so that a small judge can compare answers reliably.
const verdicts = new Map()
function maths(seed) {
  const t = pick('arxivmath.json', seed, x => x.answer.length <= 90)
  return {
    id: t.problem_idx, clip: 4000,
    prompt: `Solve this research-level mathematics problem.\n${t.problem}\nAnswer format: {"answer": "your complete final answer in LaTeX"}`,
    best: null,
    parse: text => { const i = text.lastIndexOf('ANSWER:'); return i < 0 ? null : text.slice(i + 7).trim().slice(0, 1500) || null },
    async score(ans, agents) {
      if (!ans) return 0
      const key = `${t.problem_idx}\n${ans}`
      if (!verdicts.has(key)) verdicts.set(key, agents.ask('judge', `PROBLEM\n${t.problem}\n\nREFERENCE ANSWER\n${t.answer}\n\nCANDIDATE ANSWER\n${ans}`).then(r => /VERDICT:\W*correct/i.test(r.text) ? 1 : 0))
      return verdicts.get(key)
    }
  }
}

export const benchmarks = {
  hiddenbench: { title: 'HiddenBench (teamwork)', make: hidden },
  arc: { title: 'ARC-AGI-2 (abstract puzzles)', make: arc },
  arxivmath: { title: 'ArXivMath (research maths)', make: maths }
}
