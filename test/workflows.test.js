import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const load = async (file, input, agent, parallel = fns => Promise.all(fns.map(f => f()))) => {
  const text = readFileSync(new URL(`../workflows/${file}`, import.meta.url), 'utf8').replace('export const meta', 'const meta')
  const logs = []
  const run = new (async () => {}).constructor('args', 'agent', 'parallel', 'phase', 'log', text)
  const result = await run(input, agent, parallel, () => {}, line => logs.push(line))
  return { result, logs }
}

const good = { ran: true, problems: [], command: 'npm test', exitCode: 0, output: 'all 4 pass' }
const noCode = { ran: true, problems: [], command: 'npm test', output: 'ok' }

// Scripted inspector reports, queued in order. fingerprint is the reply of the fingerprint agent.
const tryRun = (reports, fingerprint = { files: [] }) => {
  const seen = { tries: [], inspectors: [], fingerprints: 0 }
  const agent = async (prompt, opts = {}) => {
    if (opts.label === 'fingerprint') { seen.fingerprints++; return fingerprint }
    if (opts.label.startsWith('inspector')) { seen.inspectors.push(prompt); return reports.shift() }
    seen.tries.push(prompt)
    return `work ${seen.tries.length}`
  }
  return { agent, seen }
}
const tc = (agent, input = { task: 't', check: 'npm test' }) => load('try-and-check.js', input, agent)

test('try-and-check passes on proof the script can see, and fingerprints nothing without protect', async () => {
  const { agent, seen } = tryRun([{ ...good }])
  const { result } = await tc(agent)
  const { note, ...rest } = result
  assert.deepEqual(rest, { passed: true, tries: 1, proof: { command: 'npm test', exitCode: 0, output: 'all 4 pass' }, work: 'work 1' })
  assert.match(note, /ran the check after the work was done/)
  assert.equal(seen.fingerprints, 0)
})

test('exit code 1 with an empty problem list does not pass', async () => {
  const { agent, seen } = tryRun([{ ...good, exitCode: 1, output: '2 failing' }, good])
  const { result } = await tc(agent)
  assert.deepEqual([result.passed, result.tries], [true, 2])
  assert.ok(seen.tries[1].includes('The check ended with exit code 1: 2 failing'))
})

test('a missing exit code twice gives passed:false and exactly 2 inspector calls', async () => {
  const { agent, seen } = tryRun([noCode, noCode])
  const { result } = await tc(agent)
  assert.deepEqual([result.passed, result.tries, seen.inspectors.length], [false, 1, 2])
  assert.match(result.problems[0], /no proof/)
  assert.match(result.note, /Run the check yourself/)
})

test('a missing exit code once, then proven, passes', async () => {
  const { agent, seen } = tryRun([noCode, good])
  const { result } = await tc(agent)
  assert.deepEqual([result.passed, result.tries, seen.inspectors.length], [true, 1, 2])
})

test('a silent command with exit code 0 passes', async () => {
  const { agent } = tryRun([{ ran: true, problems: [], command: 'npm run build', exitCode: 0, output: '' }])
  const { result } = await tc(agent)
  assert.deepEqual([result.passed, result.proof.output], [true, ''])
})

test('a check that is not a command needs output', async () => {
  const blank = tryRun([{ ran: true, problems: [], command: '', output: ' ' }, { ran: true, problems: [], command: '', output: ' ' }])
  const { result } = await tc(blank.agent, { task: 't', check: 'open the login page' })
  assert.deepEqual([result.passed, result.tries, blank.seen.inspectors.length], [false, 1, 2])

  const seen = tryRun([{ ran: true, problems: [], command: '', output: ' ' }, { ran: true, problems: [], command: '', output: 'Login page shows' }])
  const again = await tc(seen.agent, { task: 't', check: 'open the login page' })
  assert.deepEqual([again.result.passed, again.result.tries], [true, 1])
})

test('ran:false stops at once with the reason', async () => {
  const { agent, seen } = tryRun([{ ran: false, problems: ['npm is not installed'], command: 'npm test', output: '' }, good])
  const { result } = await tc(agent)
  assert.deepEqual([result.passed, result.tries, result.problems, seen.inspectors.length, seen.tries.length], [false, 1, ['npm is not installed'], 1, 1])
  assert.match(result.note, /could not run/)
})

test('a failure without an exit code still goes back to the worker', async () => {
  const { agent, seen } = tryRun([{ ran: true, problems: ['week 53 is wrong'], command: 'npm test', output: '' }, good])
  const { result } = await tc(agent)
  assert.deepEqual([result.passed, result.tries, seen.inspectors.length], [true, 2, 2])
  assert.ok(seen.tries[1].includes('week 53 is wrong'))
})

const A = 'a'.repeat(40), B = 'b'.repeat(40)
test('a changed protected file blocks the pass even with exit code 0, and reaches the next worker', async () => {
  const fp = { files: [{ path: 'test/dates.test.js', hash: A }] }
  const changed = { ...good, files: [{ path: 'E:\\app\\test\\dates.test.js', hash: B }] }
  const kept = { ...good, files: [{ path: 'test/dates.test.js', hash: A }] }
  const { agent, seen } = tryRun([changed, kept], fp)
  const { result } = await tc(agent, { task: 't', check: 'npm test', protect: 'test/dates.test.js' })
  assert.deepEqual([result.passed, result.tries], [true, 2])
  assert.ok(seen.tries[0].includes('OFF-LIMITS') && seen.tries[0].includes('test/dates.test.js'))
  assert.ok(seen.tries[1].includes('test/dates.test.js was changed or removed, and it is off-limits. Put it back exactly as it was.'))
  assert.ok(seen.inspectors[0].includes('git hash-object'))
})

test('a command check cannot pass with a description in place of an exit code', async () => {
  for (const check of ['npm test', './check.sh', 'pytest', 'go test ./...']) {
    const vague = { ran: true, problems: [], command: '', output: 'looks fine' }
    const { result } = await tc(tryRun([vague, vague]).agent, { task: 't', check })
    assert.equal(result.passed, false, check)
  }
})

test('files with the same name in two folders are not mixed up', async () => {
  const input = { task: 't', check: 'npm test', tries: 1, protect: ['a.test.js', 'sub/a.test.js'] }
  const files = (root, sub) => [{ path: 'sub/a.test.js', hash: sub }, { path: 'a.test.js', hash: root }]
  const go = async after => (await tc(tryRun([{ ...good, files: after }, { ...good, files: after }], { files: files(A, B) }).agent, input)).result.passed
  assert.equal(await go(files(A, B).reverse()), true)
  assert.equal(await go(files('c'.repeat(40), B)), false)
  assert.equal(await go(files(A, B).slice(0, 1)), false)
})

test('an inspector that crashes twice confirms nothing', async () => {
  const { result } = await tc(async (prompt, opts) => { if (opts.label.startsWith('inspector')) throw new Error('bad report'); return 'work' })
  assert.deepEqual([result.passed, result.tries], [false, 1])
})

test('a removed protected file counts as changed', async () => {
  const fp = { files: [{ path: 'a.test.js', hash: A }] }, gone = { ...good, files: [{ path: 'a.test.js', hash: 'fatal: could not open a.test.js' }] }
  const { agent, seen } = tryRun([gone, gone, { ...good, files: fp.files }], fp)
  const { result } = await tc(agent, { task: 't', check: 'npm test', protect: ['a.test.js'] })
  assert.deepEqual([result.passed, result.tries, seen.inspectors.length], [true, 2, 3])
  assert.ok(seen.tries[1].includes('a.test.js was changed or removed'))
})

test('a missing fingerprint, or an error in its place, stops before any work', async () => {
  for (const files of [[], [{ path: 'test/dates.test.js', hash: 'fatal: could not open' }]]) {
    const { agent, seen } = tryRun([good], { files })
    const { result } = await tc(agent, { task: 't', check: 'npm test', protect: ['test/dates.test.js'] })
    assert.deepEqual([result.passed, result.tries, seen.tries.length], [false, 0, 0])
    assert.deepEqual(result.problems, ['test/dates.test.js could not be fingerprinted.'])
  }
})

test('repair prompts hold the exact problems', async () => {
  const { agent, seen } = tryRun([{ ...good, problems: ['FAIL week 53 parses as null'], exitCode: 1, output: 'x' }, good])
  await tc(agent)
  assert.ok(!seen.tries[0].includes('PROBLEMS FOUND'))
  assert.ok(seen.tries[1].includes('Your last answer did not pass the check.') && seen.tries[1].includes('PROBLEMS FOUND BY THE CHECK\nFAIL week 53 parses as null'))
})

// Fake round-table agent. empty(prompt) makes that reporter return nothing.
const rt = async (input, empty = () => false) => {
  const calls = []
  const agent = async (prompt, opts = {}) => {
    calls.push({ prompt, opts })
    if (opts.label === 'chair') return 'decided'
    return empty(prompt) ? '' : `facts for ${opts.label}`
  }
  const { result, logs } = await load('round-table.js', input, agent)
  return { result, logs, calls, reporters: calls.filter(c => c.opts.label !== 'chair') }
}

test('round-table with 30 sources makes 12 reporters and 1 chair, and every source is read once', async () => {
  const sources = Array.from({ length: 30 }, (_, i) => `notes/${i + 1}.md`)
  const { result, logs, calls, reporters } = await rt({ task: 't', sources })
  assert.equal(result, 'decided')
  assert.equal(reporters.length, 12)
  assert.equal(calls.length, 13)
  const read = reporters.flatMap(c => c.prompt.split('\n').filter(l => l.startsWith('- ')).map(l => l.slice(2)))
  assert.deepEqual(read.sort(), [...sources].sort())
  assert.ok(reporters.every(c => c.prompt.includes('of 12 at a round table')))
  assert.ok(logs.some(l => l.includes('30 sources are shared between 12 agents') && l.includes('"agents"')))
})

test('round-table with 3 sources makes 3 reporters and 1 chair, with no model option', async () => {
  const { result, calls, reporters } = await rt({ task: 't', sources: ['a.md', 'b.md', 'c.md'] })
  assert.equal(result, 'decided')
  assert.equal(reporters.length, 3)
  assert.equal(calls.length, 4)
  assert.ok(calls.every(c => !('model' in c.opts)))
  assert.ok(reporters[0].prompt.includes('YOUR SOURCE\na.md'))
})

test('reporters sets the model for the reporters only', async () => {
  const { calls } = await rt({ task: 't', sources: ['a.md', 'b.md', 'c.md'], reporters: 'haiku' })
  assert.ok(calls.filter(c => c.opts.label !== 'chair').every(c => c.opts.model === 'haiku'))
  assert.ok(!('model' in calls.find(c => c.opts.label === 'chair').opts))
})

test('a failed group names all of its sources', async () => {
  const { result } = await rt({ task: 't', sources: ['notes/a.md', 'notes/b.md', 'notes/c.md', 'notes/d.md'], agents: 2 }, p => p.includes('notes/c.md'))
  assert.ok(result.startsWith('Nothing was decided'))
  assert.ok(result.includes('notes/c.md') && result.includes('notes/d.md') && !result.includes('notes/a.md'))
})

test('the long output is the last field an inspector writes, and a file list inside it is recovered', async () => {
  let schema
  const fp = { files: [{ path: 'a.test.js', hash: A }] }, input = { task: 't', check: 'npm test', protect: ['a.test.js'], tries: 1 }
  const go = async output => {
    const { agent } = tryRun([{ ...good, output }, { ...good, output }], fp)
    return (await tc(async (p, o) => { if (o.label.startsWith('inspector')) schema = o.schema; return agent(p, o) }, input)).result
  }
  const slipped = h => `4 pass</output>\n<parameter name="files">[{"path":"a.test.js","hash":"${h}"}]`
  const kept = await go(slipped(A))
  assert.deepEqual([kept.passed, kept.proof.output], [true, '4 pass'])
  assert.equal((await go(slipped(B))).passed, false)
  assert.equal((await go('4 pass</output>\n<parameter name="files">[{"path"')).passed, false)
  assert.equal((await go('4 pass')).passed, false)
  assert.equal(schema.required.at(-1), 'output')
  assert.equal(Object.keys(schema.properties).at(-1), 'output')
})

test('a doubt does not fail the work, and goes to the log', async () => {
  const { agent, seen } = tryRun([{ ...good, doubts: ['no baseline to compare with'] }])
  const { result, logs } = await tc(agent)
  assert.deepEqual([result.passed, result.tries, seen.tries.length], [true, 1, 1])
  assert.deepEqual(logs, ['Remark from the inspector: no baseline to compare with'])
  assert.ok(!JSON.stringify(result).includes('no baseline'))
  assert.ok(seen.inspectors[0].includes('a doubt, not a problem'))
})

test('a passed result names the unchanged protected files, and says who ran the check', async () => {
  const fp = { files: [{ path: 'a.test.js', hash: A }] }
  const { result } = await tc(tryRun([{ ...good, ...fp }], fp).agent, { task: 't', check: 'npm test', protect: ['a.test.js'] })
  assert.match(result.protected, /same git hash.*a\.test\.js/)
  assert.match(result.note, /no contradiction: the inspector ran it afterwards/)
  assert.ok(!('protected' in (await tc(tryRun([good]).agent)).result))
})

test('a worker that calls the check wrong twice in a row ends the work, and never passes it', async () => {
  const failed = { ...good, exitCode: 1, problems: ['example 2 expected 7'], output: 'x' }
  const go = async (replies, reports) => {
    const seen = []
    const { result } = await tc(async (prompt, opts) => { seen.push(opts.label); return opts.label.startsWith('try') ? replies.shift() : reports.shift() })
    return { result, tries: seen.filter(l => l.startsWith('try')).length }
  }
  const claim = 'Changed a.js.\n**CHECK IS WRONG:** the task says 6, example 2 says 7.'
  const twice = await go([claim, claim, 'x', 'x'], [failed, failed, failed, failed])
  assert.deepEqual([twice.result.passed, twice.result.tries, twice.tries], [false, 2, 2])
  assert.match(twice.result.dispute, /the task says 6/)
  assert.match(twice.result.note, /let the user decide/)
  assert.equal((await go([claim, 'fixed it', claim, 'x'], [failed, failed, failed, failed])).tries, 4)
  assert.deepEqual((await go([claim, 'fixed it'], [failed, good])).result.passed, true)
  assert.equal((await go([claim], [good])).result.passed, true)
})
