import test from 'node:test'
import assert from 'node:assert/strict'
import { tasks } from '../src/tasks.mjs'
import { parseAnswer } from '../src/engine.mjs'

test('the known best answer scores 1, and an empty answer scores 0', () => {
  for (const [name, t] of Object.entries(tasks)) for (let seed = 1; seed <= 60; seed++) {
    const x = t.make(seed)
    if (x.best) assert.equal(x.score(x.best), 1, `${name} seed ${seed}`)
    assert.equal(x.score(null), 0)
    assert.equal(x.score({}), 0)
    assert.equal(t.make(seed).prompt, x.prompt)
  }
})
test('no treaty deal can beat the best one, and illegal deals score 0', () => {
  for (let seed = 1; seed <= 6; seed++) {
    const x = tasks.negotiation.make(seed)
    for (let a = 0; a <= 60; a++) for (let b = 0; b <= 60; b++) for (let c = 0; c <= 60; c += 2) { const v = x.score({ Aru: a, Belo: b, Cira: c, Dune: 100 - a - b - c }); assert.ok(v >= 0 && v <= 1 + 1e-9) }
    assert.equal(x.score({ Aru: 100, Belo: 100, Cira: 100, Dune: 100 }), 0)
  }
})
test('charter rules are checked one by one', () => {
  const x = tasks.writing.make(1), n = x.prompt.match(/in order: ([\d, ]+)/)[1].split(', ').map(Number), w = x.prompt.match(/letters spell (\w+)/)[1], k = +x.prompt.match(/exactly (\d+) times/)[1]
  // filler of short words, which may repeat; "water" and "?" are placed as the rules ask
  const lines = n.map((c, i) => [w[i] + 'oo', ...Array(c - 1).fill('to').map((f, j) => j === 0 && i < k ? 'water' : f)].join(' ') + (i > w.length - 3 ? '?' : '.'))
  assert.ok(Math.abs(x.score({ lines }) - 1) < 1e-9, String(x.score({ lines })))
  assert.ok(x.score({ lines: lines.slice(1) }) < 0.6)
})
test('answers are read from the last ANSWER line', () => {
  assert.deepEqual(parseAnswer('work ANSWER: {"a":1}\nANSWER: {"a":2}'), { a: 2 })
  assert.equal(parseAnswer('ANSWER: none'), null)
})
