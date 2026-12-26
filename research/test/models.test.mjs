import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { casesOf, claimIn, codeFor, judgeOf, same, sameOutput } from '../src/coding.mjs'
import { Agents, parseAnswer, parseVote } from '../src/engine.mjs'
import { signTest } from '../src/models-report.mjs'
import { runCode } from '../src/sandbox.mjs'

test('values are compared by content, with a small tolerance for numbers', () => {
  for (const [a, b] of [[1, 1.0000001], [[1, [2]], [1, [2]]], [{ a: 1, b: 2 }, { b: 2, a: 1 }], [null, null], ['x', 'x']]) assert.ok(same(a, b), JSON.stringify([a, b]))
  for (const [a, b] of [[1, 1.1], [[1], [1, 2]], [[], {}], ['1', 1], [3628801, 3628800], [true, 1], [null, 0], [undefined, null]]) assert.ok(!same(a, b), JSON.stringify([a, b]))
})

test('inputs and expected results are read from a test file', async () => {
  const tests = `const assert = require('node:assert');\n\n\nfunction test() {\n  let candidate = add;\n  assert.deepEqual(candidate(1, 2),3);\n  assert.deepEqual(candidate([1], "a"),undefined);\n}\n\ntest();`
  assert.deepEqual(await casesOf({ prompt: '//Adds.\nfunction add(a, b){\n', tests }), { name: 'add', cases: [[[1, 2], 3], [[[1], 'a'], null]] })
})

test('the sign test gives the known exact values', () => {
  assert.equal(signTest(11, 0), 2 / 2 ** 11)
  assert.equal(signTest(9, 2), signTest(2, 9))
  assert.equal(signTest(5, 5), 1)
  assert.equal(signTest(0, 0), 1)
})

test('a local model is asked again after an error, and an empty answer is marked', async () => {
  const seen = []
  const server = createServer((req, res) => {
    let body = ''
    req.on('data', d => { body += d }).on('end', () => {
      seen.push(JSON.parse(body))
      if (seen.length === 1) { res.writeHead(500); return res.end('busy') }
      res.end(JSON.stringify({ choices: [{ message: { content: seen.length === 2 ? 'fine' : '' }, finish_reason: 'stop' }], usage: { prompt_tokens: 5, completion_tokens: 2 } }))
    })
  })
  await new Promise(done => server.listen(0, '127.0.0.1', done))
  try {
    const agents = new Agents({ server: `http://127.0.0.1:${server.address().port}`, model: 'test' })
    const a = await agents.ask('work', 'hello'), b = await agents.ask('work', 'hello')
    assert.deepEqual([a.text, a.tokens, a.usd, b.text], ['fine', 7, 0, '(no answer)'])
    assert.notEqual(seen[1].seed, seen[2].seed)
    assert.equal(seen[1].messages[1].content, 'hello')
  } finally { server.close() }
})

test('answers of small models are read, whatever way they are marked', () => {
  const want = { choice: 'Site B' }
  for (const t of ['ANSWER: {"choice": "Site B"}', 'Not {this}.\n**ANSWER**: {"choice": "Site B"}', 'ANS: {"choice": "Site B"}', '```json\n{"choice": "Site B"}\n```', 'First {"choice": "Site A"}. Better:\nANSWER: {"choice": "Site B"}']) assert.deepEqual(parseAnswer(t), want, t)
  assert.deepEqual(parseAnswer('ANSWER: {"grid": ["01", "10"], "note": {"a": 1}}'), { grid: ['01', '10'], note: { a: 1 } })
  for (const t of ['', 'Site B', 'ANSWER: Site B', '{broken']) assert.equal(parseAnswer(t), null, t)
})

test('a ballot counts by number or by name', () => {
  const options = ['Site A', 'Site B', 'Site C'].map(c => `ANSWER: {"choice": "${c}"}`)
  for (const t of ['VOTE: 2', '**VOTE**: 2', '**Vote for 2.**', 'VOTE: option 2', 'Option 1 is weak.\nVOTE: Site B', 'VOTE: {"choice": "Site B"}', '**VOTE**: followed by 2.']) assert.equal(parseVote(t, options), 1, t)
  for (const t of ['I like option 2', 'VOTE: 7', 'VOTE: none', '']) assert.equal(parseVote(t, options), null, t)
})

test('the code that defines the function is used, not a usage example', () => {
  const code = 'function add(a, b) { return a + b }'
  assert.equal(codeFor('```js\n' + code + '\n```\nUse it:\n```js\nadd(1, 2)\n```', 'add').trim(), code)
  assert.equal(codeFor('```JavaScript\nconst add = (a, b) => a + b\n```', 'add').trim(), 'const add = (a, b) => a + b')
  assert.equal(codeFor('Here: ' + code, 'add'), code)
  assert.equal(codeFor('```text\nadd = plus\n```\nCode:\n```js\n' + code + '\n```', 'add').trim(), code)
  assert.equal(codeFor('I cannot do that.', 'add'), '')
})

test('what a model says about its own work', () => {
  assert.deepEqual(['Fine. DONE: yes', '**DONE**: no', 'DONE: yes? Wait. DONE: no', 'It works.', 'DONE: nothing'].map(claimIn), ['yes', 'no', 'no', 'unclear', 'unclear'])
})

test('contest output is compared word by word, with a tolerance only for decimals', () => {
  for (const [a, b] of [['6', '6\n'], ['1 2\n3', '1  2\n3\n'], ['0.3333333', '0.33333333'], [6, '6'], ['', '']]) assert.ok(sameOutput(a, b), JSON.stringify([a, b]))
  for (const [a, b] of [['6', '7'], ['1 2', '1 2 3'], ['1000001', '1000000'], ['No', 'Yes'], [undefined, '6'], ['', '0.0'], ['x', '0.5']]) assert.ok(!sameOutput(a, b), JSON.stringify([a, b]))
})

test('a program that fails is not run on every remaining test', async () => {
  const code = 'function solve(x) { if (x === 1) throw new Error("bad"); return x }'
  assert.deepEqual((await runCode(code, 'solve', [[0], [1], [2], [3]], 20000, 2000, 1)).map(r => r.value ?? r.error), [0, 'bad', 'not run', 'not run'])
  assert.deepEqual((await runCode(code, 'solve', [[0], [1], [2], [3]], 20000, 2000, 3)).map(r => r.value ?? r.error), [0, 'bad', 2, 'not run'])
  assert.deepEqual((await runCode(code, 'solve', [[0], [1], [2]])).map(r => r.value ?? r.error), [0, 'bad', 2])
})

test('programs run at normal speed, with every built-in they need', async () => {
  const loop = 'function f(n) { let s = 0; for (let i = 0; i < n; i++) s += Math.max(Number(i % 7), Math.floor(i / 3)) % 5; return s }'
  const started = Date.now(), [r] = await runCode(loop, 'f', [[2e7]])
  assert.equal(typeof r.value, 'number', r.error)
  assert.ok(Date.now() - started < 2000)
  const all = await runCode('"use strict"; const Set2 = Set; class A extends Map {} function f() { return [new Set2([1, 1]).size, new A([[1, 2]]).get(1), String(2n ** 70n), new Int32Array(2).length, isNaN(NaN), Infinity > 1, parseInt("12"), JSON.stringify({ a: 1 }), typeof fetch, typeof process, typeof require] }', 'f', [[]])
  assert.deepEqual(all[0].value, [1, 2, '1180591620717411303424', 2, true, true, 12, '{"a":1}', 'undefined', 'undefined', 'undefined'])
  assert.deepEqual((await runCode('const Math = { max: () => 5 }\nexport const f = () => Math.max(1)', 'f', [[]]))[0], { value: 5 })
})

test('the judge follows the problem text', () => {
  assert.ok(judgeOf('The judge is case-insensitive.')('YES', 'Yes\n'))
  assert.ok(!judgeOf('Print Yes or No.')('YES', 'Yes\n'))
  assert.ok(!judgeOf('correct if the absolute or relative error is at most 10^{-8}.')('0.3333330', '0.3333333'))
  assert.ok(judgeOf('correct if the absolute or relative error is at most 10^{-6}.')('0.3333330', '0.3333333'))
})
