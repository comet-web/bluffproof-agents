// Checks each reference answer with a second, unrelated method.
import test from 'node:test'
import assert from 'node:assert/strict'
import { functions, refs } from '../src/sciencetasks.mjs'
const near = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol * Math.max(1e-12, Math.abs(b)), `${msg}: ${a} vs ${b}`)
const fact = n => n < 2 ? 1n : BigInt(n) * fact(n - 1), C = (n, k) => k < 0 || k > n ? 0n : fact(n) / fact(k) / fact(n - k)
const subsets = (n, k) => { const out = []; const go = (i, s) => { if (s.length === k) out.push(s); else for (let j = i; j < n; j++) go(j + 1, [...s, j]) }; go(0, []); return out }

test('Fisher: whole-number arithmetic gives the same p-values', () => {
  for (const [a, b, c, d] of [[3, 1, 1, 3], [8, 2, 1, 5], [10, 10, 10, 10], [0, 25, 30, 2], [7, 12, 0, 5], [5, 0, 0, 5]]) {
    const w = x => C(a + b, x) * C(c + d, a + c - x); let s = 0n
    for (let x = 0; x <= a + c; x++) if (w(x) <= w(a)) s += w(x)
    near(refs.fisherExact(a, b, c, d), Number(s * 10n ** 40n / C(a + b + c + d, a + c)) / 1e40, 1e-9, 'fisher')
  }
})
test('Rank sum: listing every split gives the same p-value', () => {
  for (const [x, y] of functions[2].known.concat([[[1.5, 2.5, 2.5, 9], [2.5, 3, 4]], [[3, 3, 3], [3, 3]], [[1, 4, 4, 7, 8], [2, 4, 9, 9, 10, 11]]])) {
    const v = [...x, ...y], rank = v.map(q => v.filter(p => p < q).length + (v.filter(p => p === q).length + 1) / 2), mean = x.length * (v.length + 1) / 2
    const far = s => Math.abs(s.reduce((t, i) => t + rank[i], 0) - mean), obs = far(x.map((_, i) => i)), all = subsets(v.length, x.length)
    near(refs.rankSumP(x, y), all.filter(s => far(s) >= obs - 1e-9).length / all.length, 1e-12, 'rank sum')
  }
})
test('Kepler: the answers solve the equation', () => { for (const [M, e] of functions[3].hidden) { const E = refs.eccentricAnomaly(M, e); assert.ok(Math.abs(E - e * Math.sin(E) - M) < 1e-12 * Math.max(1, Math.abs(M)) * 10) } })
test('Decay chain: the textbook formulas agree', () => {
  const bateman = (n0, L, t) => { let s = 0; for (let i = 0; i < L.length; i++) s += Math.exp(-L[i] * t) / L.reduce((p, l, j) => j === i ? p : p * (l - L[i]), 1); return n0 * s * L.slice(0, -1).reduce((p, l) => p * l, 1) }
  near(refs.decayChain(1e6, [1, 2, 3, 4], 1.5), bateman(1e6, [1, 2, 3, 4], 1.5), 1e-10, 'distinct')
  near(refs.decayChain(3, [5, .01], 8), bateman(3, [5, .01], 8), 1e-10, 'far apart')
  near(refs.decayChain(500, [.3, .3, .3], 2), 500 * (.6 ** 2 / 2) * Math.exp(-.6), 1e-12, 'equal')
  near(refs.decayChain(1, [.3, .3000000001], 2), .6 * Math.exp(-.6), 1e-9, 'almost equal')
})
test('Kaplan-Meier: without censoring it is the ordinary lower median', () => { for (const n of [1, 4, 6, 14, 98, 99]) assert.equal(refs.kmMedian(Array.from({ length: n }, (_, i) => i + 1), Array(n).fill(1)), Math.ceil(n / 2)) })
test('Benjamini-Hochberg: the definition gives the same values', () => { for (const [ps] of functions[5].hidden) { const v = ps.filter(p => p !== null).sort((a, b) => a - b); refs.adjustP(ps).forEach((q, i) => { if (ps[i] === null) return assert.equal(q, null); near(q, Math.min(1, ...v.map((p, k) => p >= ps[i] ? p * v.length / (k + 1) : 1)), 1e-12, 'bh') }) } })
test('Julian day: published dates and day-by-day counting', () => {
  for (const [d, want] of [[[2000, 1, 1.5], 2451545], [[1957, 10, 4.81], 2436116.31], [[333, 1, 27.5], 1842713], [[-1000, 7, 12.5], 1356001], [[-4712, 1, 1.5], 0], [[1582, 10, 15], 2299160.5], [[1582, 10, 4], 2299159.5]]) near(refs.julianDay(...d), want, 1e-9, d.join('-'))
  let last = refs.julianDay(-6, 12, 31)
  for (let y = -5; y < 2030; y++) for (let m = 1; m < 13; m++) for (let d = 1; d < 32; d++) { const j = refs.julianDay(y, m, d); if (j !== null) { assert.equal(j, last + 1); last = j } }
})
test('Formula mass: worked by hand', () => { const w = functions[7].known[0][1]; near(refs.formulaMass('K4[Fe(CN)6]·3H2O', w), 4 * 39.098 + 55.845 + 6 * (12.011 + 14.007) + 3 * (2 * 1.008 + 15.999), 1e-12, 'mass'); for (const f of ['', 'Xx2', 'Ca(OH', 'Ca(OH]2', 'H2O)', 'NaCl ', 'CuSO4··H2O', '()']) assert.equal(refs.formulaMass(f, w), null, f) })
test('Alignment: trying every alignment gives the same score', () => {
  const brute = (a, b, m, x, o, e) => { let best = -Infinity; const go = (i, j, s, was) => { if (i === a.length) best = Math.max(best, s); if (i < a.length && j < b.length) go(i + 1, j + 1, s + (a[i] === b[j] ? m : x), 0); if (i < a.length) go(i + 1, j, s - e - (was === 1 ? 0 : o), 1); if (j < b.length && i < a.length) go(i, j + 1, s - e - (was === 2 ? 0 : o), 2) }; for (let j = 0; j <= b.length; j++) go(0, j, 0, 0); return best }
  for (const c of [['ACG', 'TACTG', 2, -3, 1, 1], ['AAAA', 'TTTT', 1, -9, 1, 1], ['GATT', 'GCATG', 1, -1, 1, .1], ['ACGT', 'TTACTT', 2, -3, 5, 2], ['', 'AC', 1, -1, 2, 1], ['ACG', '', 1, -1, 2, 1]]) near(refs.alignScore(...c), brute(...c), 1e-9, c.join())
})
test('Clopper-Pearson: closed forms and published values', () => {
  near(refs.exactInterval(0, 10, .95)[1], 1 - .025 ** .1, 1e-10, 'k=0'); near(refs.exactInterval(10, 10, .95)[0], .025 ** .1, 1e-10, 'k=n')
  const [lo, hi] = refs.exactInterval(5, 20, .95); near(lo, .0865714691, 1e-7, 'low'); near(hi, .4910459, 1e-6, 'high')
})
