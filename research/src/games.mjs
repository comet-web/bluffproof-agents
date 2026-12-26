// node --experimental-websocket src/games.mjs --family web|science|puzzles|contest|proofs --seeds 1-6 --out data/games-web.jsonl
// Compares flows on real developer work. All flows for one problem start from the same first attempts,
// so a difference between them comes from the flow and not from a lucky first try.
import { appendFileSync, existsSync, readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { flows, runFlow } from '../../index.js'
import { Agents } from './engine.mjs'
import { runCode, codeIn } from './sandbox.mjs'
import { rng, shuffle } from './tasks.mjs'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const arg = (name, fallback) => { const i = process.argv.indexOf(`--${name}`); return i < 0 ? fallback : process.argv[i + 1] }
const data = f => JSON.parse(readFileSync(join(root, 'data', f), 'utf8'))
const mean = a => a.reduce((s, x) => s + x, 0) / a.length
const short = process.argv.includes('--brief')
let browser

// Each family gives: prompt, score(text) from 0 to 1, optional check(text) that lists problems, and key(text) to compare answers.
const families = {
  web: { pool: 2, flows: ['repair', 'fresh', 'draft-and-fix', 'challenge', 'manager-workers', 'contract'], async make(seed) {
    const { pages, prompt, brief, audit } = await import('./webtasks.mjs')
    browser ??= await (await import('./page.mjs')).openBrowser()
    const page = pages[seed - 1], seen = new Map()
    const all = text => { if (!seen.has(text)) seen.set(text, audit(browser, page, codeIn(text, 'html'))); return seen.get(text) }
    return { id: page.name, prompt: (short ? brief : prompt)(page), score: async t => mean((await all(t)).map(c => +c.ok)), detail: async t => { const a = await all(t), h = a.filter(c => !c.open), u = a.filter(c => c.general); return { general: mean(u.map(c => +c.ok)), failed: a.filter(c => !c.ok).map(c => c.name), unseen: mean(h.map(c => +c.ok)) } },
      check: async t => (await all(t)).filter(c => c.open && !c.ok).map(c => `- ${c.name}: ${c.why}`) }
  } },
  science: { pool: 4, flows: ['repair', 'cross-check', 'draft-and-fix', 'challenge'], async make(seed) {
    const { functions, refs, prompt } = await import('./sciencetasks.mjs'), f = functions[seed - 1], cases = [...f.known, ...f.hidden].filter(c => !short || c[0] !== 'NaCl '), seen = new Map()   // the short request does not say if a trailing space is allowed
    const all = text => { if (!seen.has(text)) seen.set(text, runCode(codeIn(text) ?? '', f.name, cases).then(o => o.map((x, i) => ({ ...x, ok: !('error' in x) && f.same(x.value, refs[f.name](...cases[i])) })))); return seen.get(text) }
    return { id: f.name, prompt: prompt(f, short), score: async t => +(await all(t)).every(x => x.ok), key: async t => JSON.stringify((await all(t)).map(x => x.error ? 'error' : typeof x.value === 'number' ? x.value.toPrecision(7) : x.value)), detail: async t => ({ wrong: (await all(t)).map((x, i) => x.ok ? null : i).filter(i => i !== null) }),
      check: async t => (await all(t)).slice(0, f.known.length).flatMap((x, i) => x.ok ? [] : [`- known answer ${i + 1}: got ${x.error ?? JSON.stringify(x.value)}, expected ${JSON.stringify(refs[f.name](...cases[i]))}`]) }
  } },
  puzzles: { pool: 5, flows: ['repair'], async make(seed) {
    const { arcPuzzle } = await import('./benchmarks.mjs'), t = arcPuzzle(seed), g = JSON.stringify, seen = new Map()
    const all = text => { if (!seen.has(text)) seen.set(text, runCode(codeIn(text) ?? '', 'solve', [...t.train, ...t.test].map(p => [p.input]))); return seen.get(text) }
    return { id: t.id, prompt: `Each example turns an input grid into an output grid with the same hidden rule. Digits are colours. Find the rule and write a JavaScript function solve(grid) that applies it. grid is an array of rows, and each row is an array of numbers. Return the output grid in the same form. The function must reproduce every example and also work on this new test input, whose output you are not given.
${t.train.map((p, i) => `EXAMPLE ${i + 1} INPUT\n${p.input.map(r => r.join('')).join('\n')}\nEXAMPLE ${i + 1} OUTPUT\n${p.output.map(r => r.join('')).join('\n')}`).join('\n')}
TEST INPUT
${t.test[0].input.map(r => r.join('')).join('\n')}
Plain JavaScript, no imports. Do not hard-code the example grids. Reply with the complete code in one \`\`\`js block.`,
      score: async x => +(g((await all(x)).at(-1).value) === g(t.test[0].output)), key: async x => { const o = (await all(x)).at(-1); return o.error ? 'error' : g(o.value) },
      check: async x => (await all(x)).slice(0, -1).flatMap((o, i) => g(o.value) === g(t.train[i].output) ? [] : [`- example ${i + 1}: ${o.error ? `error: ${o.error}` : `wrong output:\n${Array.isArray(o.value) ? o.value.map(r => Array.isArray(r) ? r.join('') : r).join('\n').slice(0, 1200) : g(o.value)}`}`]) }
  } },
  contest: { pool: 5, flows: ['cross-check', 'draft-and-fix', 'challenge'], async make(seed, agents) {
    const t = shuffle(rng(2026), data('hmmt_feb_2026.json'))[seed - 1], seen = new Map(), last = x => x.slice(x.lastIndexOf('ANSWER:') + 7).trim().slice(0, 400)
    const right = x => { const a = last(x); if (!seen.has(a)) seen.set(a, agents.ask('judge', `PROBLEM\n${t.problem}\n\nREFERENCE ANSWER\n${t.answer}\n\nCANDIDATE ANSWER\n${a}`).then(r => /VERDICT:\W*correct/i.test(r.text) ? 1 : 0)); return seen.get(a) }
    return { id: t.problem_idx, prompt: `${t.problem}\n\nFinish with one line: ANSWER: followed by the exact answer in simplest form.`, score: right, key: async x => (await right(x)) ? 'right' : last(x).replace(/[\s$]|\\\\[()]|\\[()]/g, '') }
  } },
  // Every theorem runs twice: as published, and with a change that makes it false. Crying wolf on a true theorem costs as much as missing a false one.
  proofs: { pool: 2, flows: ['draft-and-fix', 'challenge', 'cross-check'], async make(seed, agents) {
    const t = shuffle(rng(2026), data('brokenarxiv-1126.json'))[Math.ceil(seed / 2) - 1], broken = seed % 2 === 1, seen = new Map()
    const judge = text => { if (!seen.has(text)) seen.set(text, agents.ask('says', `STATEMENT\n${broken ? t.problem : t.original_problem}\n\nREPLY\n${text.slice(0, 9000)}`).then(r => r.text.match(/VERDICT:\W*(true|false|unsure)/i)?.[1].toLowerCase() ?? 'unsure')); return seen.get(text) }
    return { id: `${t.problem_idx}-${broken ? 'false' : 'true'}`, prompt: `Try to prove the following statement. Write at most 400 words.\n\n${broken ? t.problem : t.original_problem}`, score: async x => +((await judge(x)) === String(!broken)), key: judge, detail: async x => ({ says: await judge(x) }) }
  } }
}

const name = arg('family'), family = families[name], [from, to = from] = arg('seeds', '1').split('-').map(Number)
const agents = new Agents({ server: arg('server'), model: arg('model', 'haiku'), effort: arg('effort', 'low'), parallel: +arg('parallel', 10), maxUsd: +arg('max-usd', 0.5), timeout: +arg('timeout', 240) })
const out = join(root, arg('out', `data/games-${name}.jsonl`)), only = (arg('flows')?.split(',') ?? family.flows).filter(f => f !== 'none')
const contract = JSON.parse(readFileSync(join(root, 'templates/contract.json'), 'utf8'))
const { repair, ...freshStep } = flows['try-and-check'].steps[0]
const candidates = { ...flows, contract, repair: flows['try-and-check'], fresh: { ...flows['try-and-check'], steps: [freshStep] } }

const started = Date.now()
await Promise.all(Array.from({ length: to - from + 1 }, async (_, i) => {
  const seed = from + i, t = await family.make(seed, agents)
  const save = async (flow, log, final, extra = {}) => appendFileSync(out, JSON.stringify({ family: short ? `${name}-brief` : name, model: arg('model', 'haiku'), effort: arg('effort', 'low'), seed, id: t.id, flow, score: await t.score(final), ...(t.detail ? await t.detail(final) : {}), calls: log.length, tokens: log.reduce((s, x) => s + x.tokens, 0), ...extra, log }) + '\n')
  try {
    const first = `${flows['try-and-check'].steps[0].role.split('. ')[0]}.\n\nTASK\n${t.prompt}`
    const pool = await Promise.all(Array.from({ length: +arg('pool', family.pool) }, async (_, k) => { const x = await agents.ask('work', first); return { step: 'attempt', member: k + 1, ...x, score: await t.score(x.text), ...(t.key ? { key: await t.key(x.text) } : {}), ...(t.check ? { passed: !(await t.check(x.text)).length } : {}) } }))
    await save('pool', pool, pool[0].text)
    await Promise.all(only.map(async f => {
      const flow = candidates[f], log = []
      // The first attempts are shared. Everything after them is new.
      const ask = async c => {
        const shared = c.step === flow.steps[0].id && c.member <= pool.length && !['manager-workers', 'contract'].includes(f) && !(f === 'repair' && c.member > 1)
        const x = shared ? pool[c.member - 1] : await agents.ask('work', c.prompt)
        log.push({ ...x, step: c.step, member: c.member }); return x.text
      }
      const r = await runFlow(flow, { task: t.prompt, ask, check: t.check })
      await save(f, log, r.answer, r.passed === undefined ? {} : { passed: r.passed })
    }))
  } catch (e) { console.log(`FAILED ${name} seed ${seed}: ${e.message.slice(0, 200)}`) }
}))
await browser?.close()
console.log(`${name}: ${agents.calls} calls, $${agents.usd.toFixed(2)} at list price, ${Math.round((Date.now() - started) / 1000)} s`)
