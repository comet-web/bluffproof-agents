import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { flows, runFlow } from '../index.js'

const read = f => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8')
const json = f => JSON.parse(read(f))

test('round-table shows each delegate one source, and gives the chair every report', async () => {
  const calls = []
  const { answer, steps } = await runFlow('round-table', { task: 'Pick one', sources: ['fact A', 'fact B', 'fact C'], ask: async c => { calls.push(c); return c.step === 'facts' ? `report ${c.member}` : 'done' } })
  assert.equal(answer, 'done')
  assert.deepEqual(steps.facts, ['report 1', 'report 2', 'report 3'])
  assert.ok(calls[0].prompt.includes('delegate 1 of 3') && calls[0].prompt.includes('fact A') && !calls[0].prompt.includes('fact B'))
  assert.ok(['report 1', 'report 2', 'report 3'].every(r => calls[3].prompt.includes(r)))
})
test('single-agent sees every source', async () => {
  await runFlow('single-agent', { task: 't', sources: ['fact A', 'fact B'], ask: async c => { assert.ok(c.prompt.includes('fact A') && c.prompt.includes('fact B')); return 'x' } })
})
test('flows without a check make the promised number of calls', async () => {
  for (const [name, n] of [['single-agent', 1], ['manager-workers', 5], ['draft-and-fix', 2], ['challenge', 3], ['cross-check', 3]]) { let c = 0; await runFlow(name, { task: 't', ask: async () => { c++; return 'x' } }); assert.equal(c, n) }
})
test('an empty report stops the flow, and bad input is explained', async () => {
  await assert.rejects(runFlow('round-table', { task: 't', sources: ['a', 'b'], ask: async c => c.member === 2 ? '' : 'x' }), /returned nothing/)
  await assert.rejects(runFlow('round-table', { task: 't', sources: ['a'], ask: async () => 'x' }), /at least two sources/)
  await assert.rejects(runFlow('nope', { task: 't', ask: async () => 'x' }), /Unknown flow/)
})
test('try-and-check stops at the first pass and hands back the exact problems', async () => {
  const prompts = [], ask = async c => { prompts.push(c.prompt); return `answer ${prompts.length}` }
  const good = await runFlow('try-and-check', { task: 't', ask, check: a => a === 'answer 3' ? [] : [`${a} is wrong`] })
  assert.deepEqual([good.answer, good.passed, prompts.length], ['answer 3', true, 3])
  assert.ok(!prompts[0].includes('LAST ANSWER') && prompts[2].includes('answer 2 is wrong') && !prompts[2].includes('answer 1 is wrong'))
})
test('try-and-check never hides a failure, and keeps the attempt with the fewest problems', async () => {
  let n = 0
  const bad = await runFlow('try-and-check', { task: 't', ask: async () => `answer ${++n}`, check: a => a === 'answer 2' ? ['one'] : ['one', 'two'] })
  assert.deepEqual([bad.answer, bad.passed, n], ['answer 2', false, 4])
  await assert.rejects(runFlow('try-and-check', { task: 't', ask: async () => 'x' }), /needs a check function/)
  await assert.rejects(runFlow('try-and-check', { task: 't', ask: async () => 'x', check: () => true }), /list of problems/)
})
test('maxCalls stops a flow that needs too many calls before any call is made', async () => {
  let asked = 0
  const ask = async () => { asked++; return 'x' }
  await assert.rejects(runFlow('round-table', { task: 't', sources: ['a', 'b', 'c'], ask, maxCalls: 2 }), /needs at least 4 agent calls here, and maxCalls is 2/)
  assert.equal(asked, 0)
})
test('maxCalls limits the retries of try-and-check, and the result is a fail', async () => {
  let n = 0
  const bad = await runFlow('try-and-check', { task: 't', ask: async () => `answer ${++n}`, check: () => ['wrong'], maxCalls: 2 })
  assert.deepEqual([bad.passed, n], [false, 2])
  assert.equal(bad.answer, 'answer 1')
})
test('without maxCalls, a flow runs as before, and bad limits are refused', async () => {
  let n = 0
  await runFlow('try-and-check', { task: 't', ask: async () => `answer ${++n}`, check: () => ['wrong'] })
  assert.equal(n, 4)
  for (const maxCalls of [0, -1, '5', NaN, null]) {
    let asked = 0
    await assert.rejects(runFlow('single-agent', { task: 't', ask: async () => { asked++; return 'x' }, maxCalls }), /maxCalls must be a number of at least 1/, String(maxCalls))
    assert.equal(asked, 0)
  }
})
test('cross-check solvers do not see each other', async () => {
  const seen = []
  await runFlow('cross-check', { task: 't', ask: async c => { seen.push(c.prompt); return `solution ${c.member}` } })
  assert.ok(!seen[1].includes('solution 1') && seen[2].includes('solution 1') && seen[2].includes('solution 2'))
})
test('workflows carry the same instructions as the flow files', () => {
  for (const f of readdirSync(new URL('../workflows', import.meta.url))) {
    const name = f.replace('.js', ''), text = read(`workflows/${f}`)
    assert.ok(text.startsWith('export const meta = {') && text.includes(`name: '${name}'`), name)
    for (const step of flows[name].steps) {
      assert.ok(text.includes(`${step.id}: '${step.role}'`), `${name} ${step.id}`)
      if (step.last) assert.ok(text.includes(`${step.id}Last: '${step.last}'`), `${name} ${step.id}, last words`)
    }
  }
})
test('the skill quotes the same instructions as the flow files, and all its links work', () => {
  const dir = 'skills/choose-agent-flow/', prompts = read(dir + 'references/prompts.md')
  for (const f of Object.values(flows)) if (f.name !== 'single-agent') for (const s of f.steps) for (const line of [s.role, s.repair, s.last].filter(Boolean)) assert.ok(prompts.includes(`> ${line}`), `${f.name} ${s.id}`)
  for (const f of ['SKILL.md', ...readdirSync(new URL(`../${dir}references`, import.meta.url)).map(x => `references/${x}`)])
    for (const [, link] of read(dir + f).matchAll(/\]\((?!https?:|#)([^)#]+)/g)) read(dir + (f.includes('/') ? 'references/' : '') + link)
  for (const name of readdirSync(new URL('../workflows', import.meta.url))) assert.ok(read(dir + 'SKILL.md').includes(`/bluffproof:${name.replace('.js', '')} `), name)
})
test('every tool gets a manifest with the same name and version', () => {
  const pkg = json('package.json'), repo = `https://github.com/comet-web/${pkg.name}`
  for (const f of ['.claude-plugin/plugin.json', '.cursor-plugin/plugin.json', '.antigravity-plugin/plugin.json', 'plugin.json']) {
    const m = json(f)
    assert.deepEqual([m.name, m.version, m.repository, m.license], ['bluffproof', pkg.version, repo, pkg.license], f)
    for (const image of [m.logo, m.extensions?.['com.openai'].interface.logo].filter(Boolean)) read(image)
  }
  for (const f of ['.claude-plugin/marketplace.json', '.cursor-plugin/marketplace.json', '.agents/plugins/marketplace.json']) {
    const m = json(f)
    assert.deepEqual([m.name, m.plugins.length, m.plugins[0].name], ['bluffproof', 1, 'bluffproof'], f)
  }
  assert.equal(json('.agents/plugins/marketplace.json').plugins[0].source.url, `${repo}.git`)
})
test('the Antigravity manifest uses only the keys that its schema allows', () => {
  const allowed = ['$schema', 'name', 'displayName', 'description', 'version', 'disabled', 'logo', 'suggestedPrompts', 'skills', 'author', 'homepage', 'repository', 'license', 'keywords', 'extensions']
  const m = json('.antigravity-plugin/plugin.json')
  assert.deepEqual(Object.keys(m).filter(k => !allowed.includes(k)), [])
  assert.ok(m.suggestedPrompts.length <= 3)
})
test('the skill description fits every tool', () => {
  const skill = read('skills/choose-agent-flow/SKILL.md'), description = skill.match(/^description: (.*)$/m)[1]
  assert.match(skill, /^---\nname: choose-agent-flow\n/)
  assert.ok(description.length <= 1024, `description is ${description.length} characters`)
})
test('the numbers on the front page match the saved scores', () => {
  const rows = read('research/results/more-models.jsonl').trim().split('\n').map(l => JSON.parse(l)).filter(r => r.model === 'haiku')
  // Only problems that all three ways finished. The model refused one problem in the vote.
  const facts = rows.filter(r => r.test === 'facts'), ways = ['round-table', 'vote', 'one-agent-with-every-fact']
  const done = [...new Set(facts.map(r => r.seed))].filter(s => ways.every(w => facts.some(r => r.seed === s && r.flow === w)))
  const solved = flow => facts.filter(r => r.flow === flow && done.includes(r.seed)).reduce((n, r) => n + r.score, 0)
  const table = solved('round-table'), vote = solved('vote'), one = solved('one-agent-with-every-fact')
  const readme = read('README.md')
  assert.ok(readme.includes(`agents that voted solved ${vote} of ${done.length} problems. When the same agents shared their facts first, they solved ${table}.`))
  assert.ok(readme.includes(`Agents that vote solve ${vote}. The same agents, sharing their facts first, solve ${table}.`))
  assert.ok(readme.includes(`Sharing first solved **${table} of ${done.length}** problems. Voting solved **${vote} of ${done.length}**`))
  assert.ok(readme.includes(`One agent that could read every fact solved ${one} of the ${done.length} problems`))
  for (const f of ['llms.txt', 'skills/choose-agent-flow/references/evidence.md', 'skills/choose-agent-flow/references/game-theory.md', 'skills/choose-agent-flow/references/playbooks.md', 'skills/choose-agent-flow/SKILL.md']) assert.ok(read(f).includes(`${table} of ${done.length}`) || read(f).includes(`${one} of ${done.length}`), f)
  for (const [m, name] of [['qwen3-8b', 'Qwen3 8B'], ['ministral-3-3b', 'Ministral 3 3B'], ['granite-4.2-8b', 'Granite 4.2 8B']]) {
    const all = read('research/results/more-models.jsonl').trim().split('\n').map(l => JSON.parse(l)).filter(r => r.test === 'facts' && r.model === m), n = f => all.filter(r => r.flow === f && r.score === 1).length
    assert.match(readme, new RegExp(`${n('round-table-with-reminder')} against ${n('vote')} of ${all.filter(r => r.flow === 'vote').length} (problems )?with ${name.replace('.', '\\.')}`), name)
  }
  const plug = rows.filter(r => r.test === 'plugin'), last = plug.filter(r => r.way === 'plugin-final'), alone = plug.filter(r => r.way === 'plain' && last.some(x => x.kind === r.kind && x.seed === r.seed))
  assert.equal(last.filter(r => r.right).length, alone.filter(r => r.right).length)
  assert.ok(readme.includes(`We gave Claude Code ${last.length} small coding tasks, with and without this plugin. It got ${last.filter(r => r.right).length} right both ways`))
  const code = flow => rows.filter(r => (r.test === 'hard' || r.test === 'more') && r.flow === flow), count = a => `${a.filter(r => r.score === 1).length} of ${a.length}`
  assert.ok(readme.includes(`**${count(code('try-and-check'))}** were right with a check and repairs, and **${count(code('one-attempt'))}** without`))
  const first = read('research/results/games.jsonl').trim().split('\n').map(l => JSON.parse(l)).filter(r => r.run === 'games-contest' && r.flow === 'pool').map(r => r.log)
  const right = same => { const r = first.filter(([a, b]) => (a.same === b.same) === same); return `${r.reduce((n, [a]) => n + a.score, 0)} of ${r.length}` }
  assert.ok(readme.includes(`When they agreed, **${right(true)}** answers were right. When they differed, **${right(false)}**`))
})
test('the round table repeats "facts only" as the last thing a delegate reads, and only there', async () => {
  const seen = []
  await runFlow('round-table', { task: 'Pick one. End with ANSWER.', sources: ['a', 'b'], ask: async c => { seen.push(c.prompt); return 'x' } })
  const last = flows['round-table'].steps[0].last
  assert.ok(seen[0].endsWith(last) && seen[1].endsWith(last) && !seen[2].includes(last))
})
