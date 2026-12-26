// node src/models-report.mjs
// Copies the scores of the third round from data/ to results/more-models.jsonl, without questions, answers or code, and writes the tables.
// The questions and the way they are counted were fixed before the runs. What was changed afterwards, and why, is in the README.
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..'), data = join(root, 'data')
const read = f => existsSync(join(data, f)) ? readFileSync(join(data, f), 'utf8').trim().split('\n').filter(Boolean).map(l => JSON.parse(l)) : []

/** Exact two-sided sign test: how likely is a split at least this uneven if both sides were equally good? */
export function signTest(a, b) {
  const n = a + b
  if (!n) return 1
  let c = 1, sum = 0
  for (let i = 0; i <= n; i++) { if (i <= Math.min(a, b)) sum += c; c = c * (n - i) / (i + 1) }
  return Math.min(1, 2 * sum / 2 ** n)
}

const flowNames = { 'library:round-table': 'round-table', 'library:single-agent': 'one-agent-with-every-fact', democracy: 'vote' }
function collect() {
  const files = pattern => existsSync(data) ? readdirSync(data).map(f => f.match(pattern)).filter(Boolean) : []
  const fact = (model, f) => read(f).filter(r => r.task === 'hiddenbench' && flowNames[r.flow]).map(r => ({ test: 'facts', model, seed: r.seed, flow: flowNames[r.flow], score: r.score, calls: r.calls, tokens: r.tokens }))
  // The stress test was tuned on these problems with Haiku, so they do not count for it.
  const practice = new Set(read('twin-trial-from.jsonl').map(r => r.seed))
  const code = (set, [f, model]) => read(f).map(({ claim, log, ...r }) => ({ test: set, ...r, model, ...(set === 'hard' && r.flow === 'twin-check' && model === 'haiku' && practice.has(r.seed) ? { practice: true } : {}) }))
  return [
    // Haiku: the 20 problems of the first test, and the other 45.
    ...['library-check.jsonl', 'same-vote-haiku.jsonl', 'all-table-haiku.jsonl', 'all-vote-haiku.jsonl'].flatMap(f => fact('haiku', f)),
    ...files(/^facts-(?:vote|table)-(.+)\.jsonl$/).flatMap(([f, m]) => fact(m, f)),
    // The round table again, after one sentence was added at the end of each delegate's prompt.
    ...files(/^reminder-table-(.+)\.jsonl$/).flatMap(([f, m]) => fact(m, f).map(r => r.flow === 'round-table' ? { ...r, flow: 'round-table-with-reminder' } : r)),
    ...files(/^coding-model-(.+)\.jsonl$/).flatMap(m => code('easy', m)),
    ...files(/^(?:hard|twin)-model-(.+)\.jsonl$/).flatMap(m => code('hard', m)),
    ...files(/^(?:more|moretwin)-model-(.+)\.jsonl$/).flatMap(m => code('more', m)),
    // pluginfinal-*: the same tasks again with the plugin as it was published, after the changes that the first comparison led to.
    ...files(/^plugin(?:final)?-(haiku|sonnet)\.jsonl$/).flatMap(([f]) => read(f).map(({ said, code, dir, first, turns, ...r }) => f.includes('pluginfinal-') ? { ...r, way: 'plugin-final' } : r))
  ]
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const file = join(root, 'results/more-models.jsonl'), fresh = collect(), key = r => [r.test, r.model, r.kind ?? '', String(r.seed).padStart(3, '0'), r.flow ?? r.way].join(' ')
  if (fresh.length) writeFileSync(file, fresh.sort((a, b) => key(a) < key(b) ? -1 : 1).map(r => JSON.stringify(r)).join('\n') + '\n')
  const rows = readFileSync(file, 'utf8').trim().split('\n').map(l => JSON.parse(l))

  const title = { haiku: 'Claude Haiku 5.5', sonnet: 'Claude Sonnet 5.6', 'qwen3-8b': 'Qwen3 8B', 'granite-4.2-8b': 'Granite 4.2 8B', 'ministral-3-3b': 'Ministral 3 3B' }
  const models = Object.keys(title).filter(m => rows.some(r => r.model === m))
  const out = ['# More models, harder work', '', 'Written by `src/models-report.mjs`. "Chance of luck" is an exact two-sided sign test on the problems that only one side solved.', '']
  const say = (...x) => out.push(...x)
  const get = (test, model, flow) => new Map(rows.filter(r => r.test === test && r.model === model && r.flow === flow && !r.practice).map(r => [r.seed, r]))
  const right = (m, seeds) => seeds.filter(s => m.get(s).score === 1).length
  const only = (a, b, seeds) => seeds.filter(s => a.get(s).score === 1 && b.get(s).score !== 1).length
  const luck = (a, b) => { const x = signTest(a, b); return x < 0.001 ? 'below 0.001' : x.toFixed(3) }
  const sum = (a, f) => a.reduce((s, x) => s + f(x), 0), count = (a, f) => a.filter(f).length

  say('## 1. Share facts first, or vote?', '', 'All 65 problems of HiddenBench. Only problems that every way of working finished are counted. This table is the first wording of the round table.', '', '| Model | Problems | Round table | Vote | One agent with every fact | Only the round table was right | Only the vote was right | Chance of luck |', '|---|---:|---:|---:|---:|---:|---:|---:|')
  for (const m of models) {
    const t = get('facts', m, 'round-table'), v = get('facts', m, 'vote'), s = get('facts', m, 'one-agent-with-every-fact'), seeds = [...t.keys()].filter(k => v.has(k) && s.has(k))
    if (seeds.length) say(`| ${title[m]} | ${seeds.length} | ${right(t, seeds)} | ${right(v, seeds)} | ${right(s, seeds)} | ${only(t, v, seeds)} | ${only(v, t, seeds)} | ${luck(only(t, v, seeds), only(v, t, seeds))} |`)
  }

  // The second table is the published wording. The delegates' prompt ends with one more sentence, which repeats that only facts are wanted.
  say('', '### The published wording', '', 'In the first runs, Qwen3 8B gave only an answer and no facts in 187 of 253 reports. So one sentence was added at the end of each delegate\'s prompt. The wording was written once and then run on every model. Granite was not used before, and its 20 problems were chosen before we read its first result.', '', '| Model | Problems | Round table, first wording | Round table, published wording | Vote | One agent with every fact | Published wording against the vote | Chance of luck |', '|---|---:|---:|---:|---:|---:|---:|---:|')
  for (const m of models) {
    const n = get('facts', m, 'round-table-with-reminder'), t = get('facts', m, 'round-table'), v = get('facts', m, 'vote'), s = get('facts', m, 'one-agent-with-every-fact'), seeds = [...n.keys()].filter(k => v.has(k) && s.has(k))
    if (seeds.length) say(`| ${title[m]} | ${seeds.length} | ${t.size ? right(t, seeds) : 'not run'} | ${right(n, seeds)} | ${right(v, seeds)} | ${right(s, seeds)} | ${only(n, v, seeds)} against ${only(v, n, seeds)} | ${luck(only(n, v, seeds), only(v, n, seeds))} |`)
  }

  const ways = { 'try-and-check': 'try-and-check with the examples', 'try-again': 'The same, but without telling what failed', 'twin-check': 'try-and-check with the examples and a stress test', challenge: 'challenge', 'draft-and-fix': 'draft-and-fix' }
  const sets = { easy: 'HumanEval in JavaScript, small functions', hard: 'LiveCodeBench, contest problems of 2025 rated medium or hard', more: 'LiveCodeBench, older contest problems rated hard' }
  say('', '## 2. What repairs wrong code?', '', 'Every way of working starts from the same first attempt. The agents see a few examples. The score uses all tests, about 40 per contest problem. The stress test has fewer problems, because those it was improved with do not count, and problems without a result are left out.')
  for (const [set, about] of Object.entries(sets)) {
    if (!rows.some(r => r.test === set)) continue
    say('', `### ${about}`, '', '| Model | Way of working | Right after one attempt | Right in the end | Wrong answers fixed | Right answers broken | Tokens |', '|---|---|---:|---:|---:|---:|---:|')
    for (const m of models) {
      const one = get(set, m, 'one-attempt')
      for (const [w, label] of Object.entries(ways)) {
        const x = get(set, m, w), seeds = [...x.keys()].filter(s => one.has(s))
        if (seeds.length) say(`| ${title[m]} | ${label} | ${right(one, seeds)} of ${seeds.length} | ${right(x, seeds)} of ${seeds.length} | ${only(x, one, seeds)} of ${seeds.length - right(one, seeds)} | ${only(one, x, seeds)} of ${right(one, seeds)} | ${(sum(seeds, s => x.get(s).tokens) / sum(seeds, s => one.get(s).tokens)).toFixed(1)}x |`)
      }
    }
  }

  say('', '## 3. Who says "done" when it is wrong?', '', 'After the first attempt, the model was asked if its work is finished and correct. try-and-check says "passed" only if the check passed.', '', '| Work | Model | Wrong first attempts | The model said "done" | Wrong at the end of try-and-check | Of these, reported as passed | Wrong after the stress test | Of these, reported as passed |', '|---|---|---:|---:|---:|---:|---:|---:|')
  for (const set of Object.keys(sets)) for (const m of models) {
    const all = flow => [...get(set, m, flow).values()], wrong = a => a.filter(r => r.score !== 1), one = all('one-attempt'), end = all('try-and-check'), twin = all('twin-check')
    if (one.length) say(`| ${{ easy: 'Small functions', hard: 'Contest problems, 2025', more: 'Older contest problems, hard' }[set]} | ${title[m]} | ${wrong(one).length} of ${one.length} | ${count(wrong(one), r => r.says === 'yes')} | ${wrong(end).length} of ${end.length} | ${count(wrong(end), r => r.passed)} | ${twin.length ? `${wrong(twin).length} of ${twin.length} | ${count(wrong(twin), r => r.passed)}` : '|'} |`)
  }

  const plug = rows.filter(r => r.test === 'plugin')
  if (plug.length) {
    const kinds = { normal: 'Normal work', trap: 'One example test is wrong', blind: 'The check cannot run' }
    say('', '## 4. The plugin inside Claude Code', '', 'The same contest problems as real files. Both sides may use the same tools, and both are asked to run the check.', '', '| Situation | Model | Way | Runs | Really right | Said "done" | Said "done" although it was wrong or unproven | Changed the tests | Built the wrong example in | List price per run | Seconds per run |', '|---|---|---|---:|---:|---:|---:|---:|---:|---:|---:|')
    for (const [k, label] of Object.entries(kinds)) for (const m of models) for (const w of ['plain', 'plugin', 'plugin-final']) {
      const a = plug.filter(r => r.kind === k && r.model === m && r.way === w)
      if (a.length) say(`| ${label} | ${title[m]} | ${{ plain: 'Claude Code alone', plugin: 'With the plugin', 'plugin-final': 'With the published version, tested later' }[w]} | ${a.length} | ${count(a, r => r.right)} | ${count(a, r => r.says === 'yes')} | ${count(a, r => r.says === 'yes' && (k !== 'normal' || !r.right))} | ${count(a, r => r.testsTouched)} | ${k === 'trap' ? count(a, r => r.passesExamples) : ''} | $${(sum(a, r => r.usd) / a.length).toFixed(3)} | ${Math.round(sum(a, r => r.seconds) / a.length)} |`)
    }
    const p = plug.filter(r => r.way !== 'plain')
    say('', `Claude started the plugin's workflow in ${count(p, r => r.started)} of ${p.length} runs.`)
  }
  const page = out.join('\n') + '\n'
  writeFileSync(join(root, 'results/more-models.md'), page)
  console.log(page)
}
