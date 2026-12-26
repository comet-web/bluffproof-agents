// node src/twin.mjs --from data/hard-model-haiku.jsonl --model haiku --out data/twin-model-haiku.jsonl
// Can a stronger check be built when there are only a few examples?
// A second agent, who never sees the first solution, writes a slow and simple solution and a list of small inputs. The computer runs
// both programs on them. Every difference goes back to the author, together with the failed examples. A few inputs of the largest allowed size
// show if the first solution is too slow or crashes. The hidden tests are only used for the score.
// It starts from the first attempts that a finished run of coding.mjs saved, so it can be compared with every way of working there.
import { appendFileSync, existsSync, readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { runFlow } from '../../index.js'
import { codeFor, sets } from './coding.mjs'
import { Agents } from './engine.mjs'
import { runCode } from './sandbox.mjs'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const arg = (name, fallback) => { const i = process.argv.indexOf(`--${name}`); return i < 0 ? fallback : process.argv[i + 1] }
const read = f => existsSync(f) ? readFileSync(f, 'utf8').trim().split('\n').filter(Boolean).map(l => JSON.parse(l)) : []
const out = join(root, arg('out')), model = arg('model', 'haiku'), finished = new Set(read(out).map(r => r.seed))
const agents = new Agents({ server: arg('server'), model, effort: arg('effort', 'low'), parallel: +arg('parallel', 6), maxUsd: +arg('max-usd', 5), timeout: +arg('timeout', 400) })
const set = sets[arg('set', 'hard')], rows = set.rows()

let busy = 0
const line = [], turn = async work => { if (busy >= 3) await new Promise(go => line.push(go)); busy++; try { return await work() } finally { busy--; line.shift()?.() } }
const run = (code, name, inputs, open = inputs.length) => turn(() => runCode(code, name, inputs.map(i => [i]), 200000, 4000, open))

const TWIN = `You check the work of a colleague by solving the same problem in a different way. You do not see their solution.
Write three JavaScript functions in one \`\`\`js block:
1. solve(input): the simplest solution that is surely right. Try every possibility if you can. It only has to handle small inputs, so it may be very slow. Follow the problem text word for word.
2. inputs(): returns an array of 500 to 1000 different small valid inputs as strings, built with loops, in exactly the input format of the problem. First the smallest sizes and special cases: equal values, zeros, limits of the rules. Then random cases that grow, up to the largest size that your solve can handle in about 20 milliseconds. Many mistakes only show up near that size, so put at least half of the cases there. Use a simple fixed random formula instead of Math.random.
3. big(): returns an array of 3 or 4 valid inputs of the largest size that the problem allows, as strings, built with loops. Make them different in kind: random values, all equal, and the shape that is worst for a slow or deeply recursive solution. They test speed only.
Plain JavaScript, no imports.`

async function one(first) {
  const row = rows[first.seed - 1], p = await set.make(row), log = [{ ...first.log[0], step: 'try' }]
  if (p.id !== first.id) throw new Error(`the order of problems changed: ${p.id} is not ${first.id}`)
  const examples = p.cases.slice(0, p.open)
  const failures = async code => (await run(code, 'solve', examples.map(c => c[0][0]))).flatMap((x, i) => !('error' in x) && p.equal(x.value, examples[i][1]) ? [] : [p.show(examples[i], x)])

  // The second solution must reproduce the examples itself. It gets one chance to repair that.
  let twin = null, big = [], note = ''
  for (let i = 0; i < 2 && !twin; i++) {
    const x = await agents.ask('work', `${TWIN}\n\nTASK\n${p.task}${note}`)
    log.push({ ...x, step: 'twin' })
    const code = codeFor(x.text, 'inputs'), bad = await failures(code)
    const [list] = bad.length ? [{}] : await run(code, 'inputs', [''])
    const inputs = Array.isArray(list.value) ? [...new Set(list.value.filter(s => typeof s === 'string' && s.trim()))].slice(0, 1000) : []
    if (bad.length || inputs.length < 5) { note = `\n\nYOUR LAST ANSWER\n${x.text}\n\nPROBLEMS\n${bad.join('\n') || 'inputs() did not return at least 5 inputs.'}`; continue }
    const cases = [], began = Date.now()
    for (let k = 0; k < inputs.length && Date.now() - began < 20000; k += 50) {
      const part = inputs.slice(k, k + 50), want = await turn(() => runCode(code, 'solve', part.map(s => [s]), 20000, 1000))
      part.forEach((s, j) => { if (!('error' in want[j])) cases.push([s, String(want[j].value)]) })
    }
    if (cases.length >= 5) {
      twin = cases
      const [large] = await run(code, 'big', [''])
      big = Array.isArray(large.value) ? large.value.filter(s => typeof s === 'string' && s.length < 2e7).slice(0, 4) : []
    }
    else note = `\n\nYOUR LAST ANSWER\n${x.text}\n\nPROBLEMS\nYour solve failed or was too slow on almost all of your own inputs.`
  }

  let differences = 0, tooSlow = 0
  const check = async text => {
    const code = codeFor(text, 'solve'), problems = await failures(code)
    if (problems.length || !twin) return problems
    const got = await run(code, 'solve', twin.map(c => c[0]), 1e9)
    const heavy = big.length ? await run(code, 'solve', big) : []
    const slow = heavy.flatMap((x, i) => x.error ? [`- For a valid input of the largest size (${big[i].length} characters, it starts with ${JSON.stringify(big[i].slice(0, 80))}), your solve failed: ${x.error}. It must finish within 2 seconds.`] : [])
    const other = twin.flatMap((c, i) => !('error' in got[i]) && p.equal(got[i].value, c[1]) ? [] : [[c, got[i]]])
    if (!log.some(l => l.checked)) { differences = other.length; tooSlow = slow.length }
    log.at(-1).checked = true
    return [...other.sort((a, b) => a[0][0].length - b[0][0].length).slice(0, 3).map(([c, x]) => `- For the input\n${c[0].slice(0, 400)}\nyour solve ${x.error ? `failed: ${x.error}` : `returned\n${String(x.value).slice(0, 300)}`}\nA separate, simpler solution returned\n${c[1].slice(0, 300)}\nOne of the two is wrong. Work out this small case by hand from the problem text before you change anything.`), ...slow.slice(0, 2)]
  }
  let asked = 0
  const ask = async c => { if (!asked++) return first.log[0].text; const x = await agents.ask('work', c.prompt); log.push({ ...x, step: 'repair' }); return x.text }
  const r = await runFlow('try-and-check', { task: p.task, ask, check })
  const all = await run(codeFor(r.answer, 'solve'), 'solve', p.cases.map(c => c[0][0]), p.open)
  const score = +all.every((x, i) => !('error' in x) && p.equal(x.value, p.cases[i][1]))
  appendFileSync(out, JSON.stringify({ model, seed: first.seed, id: p.id, difficulty: p.difficulty, tests: p.cases.length, open: p.open, flow: 'twin-check', score, before: first.score, passed: r.passed, twin: !!twin, compared: twin?.length ?? 0, big: big.length, differences, tooSlow, calls: log.length, tokens: log.reduce((s, x) => s + x.tokens, 0), log }) + '\n')
}

const todo = read(join(root, arg('from'))).filter(r => r.flow === 'one-attempt' && !finished.has(r.seed)), started = Date.now()
await Promise.all(Array.from({ length: agents.parallel }, async () => { while (todo.length) { const f = todo.shift(); try { await one(f) } catch (e) { console.log(`FAILED ${f.seed}: ${e.message.slice(0, 200)}`) } } }))
console.log(`${model}: ${agents.calls} calls, $${agents.usd.toFixed(2)} at list price, in ${Math.round((Date.now() - started) / 1000)} s`)
