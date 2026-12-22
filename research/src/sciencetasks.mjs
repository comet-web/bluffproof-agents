// Ten small scientific functions with known traps: ties, rounding at a limit, loss of precision, calendars.
// `known` are the known answers a developer would have. `hidden` tests are only used for the final score.
import { rng } from './tasks.mjs'

const lf = (() => { const t = [0]; return n => { for (let i = t.length; i <= n; i++) t.push(t[i - 1] + Math.log(i)); return t[n] } })()
const close = rel => (got, want) => typeof want === 'number' ? typeof got === 'number' && Math.abs(got - want) <= rel * Math.max(Math.abs(want), 1e-300) : got === want
const list = rel => (got, want) => Array.isArray(got) && got.length === want.length && want.every((w, i) => close(rel)(got[i], w))

export const refs = {
  fisherExact(a, b, c, d) {
    const r1 = a + b, r2 = c + d, c1 = a + c, n = r1 + r2
    const p = x => Math.exp(lf(r1) + lf(r2) + lf(c1) + lf(n - c1) - lf(n) - lf(x) - lf(r1 - x) - lf(c1 - x) - lf(r2 - c1 + x))
    const po = p(a); let s = 0
    for (let x = Math.max(0, c1 - r2); x <= Math.min(r1, c1); x++) { const q = p(x); if (q <= po * (1 + 1e-7)) s += q }
    return Math.min(1, s)
  },
  kmMedian(times, events) {
    const ts = [...new Set(times.filter((_, i) => events[i]))].sort((x, y) => x - y); let num = 1n, den = 1n
    for (const t of ts) { const risk = times.filter(x => x >= t).length, dead = times.filter((x, i) => x === t && events[i]).length; num *= BigInt(risk - dead); den *= BigInt(risk); if (2n * num <= den) return t }
    return null
  },
  rankSumP(x, y) {
    const all = [...x, ...y].sort((p, q) => p - q), rank2 = v => all.indexOf(v) + all.lastIndexOf(v) + 2
    const r = [...x, ...y].map(rank2), n = x.length, N = r.length, ways = Array.from({ length: n + 1 }, () => new Map()); ways[0].set(0, 1)
    for (const v of r) for (let k = n; k > 0; k--) for (const [s, w] of ways[k - 1]) ways[k].set(s + v, (ways[k].get(s + v) ?? 0) + w)
    const mean = n * (N + 1), obs = Math.abs(x.reduce((s, v) => s + rank2(v), 0) - mean); let hit = 0, tot = 0
    for (const [s, w] of ways[n]) { tot += w; if (Math.abs(s - mean) >= obs) hit += w }
    return hit / tot
  },
  eccentricAnomaly(M, e) {
    const k = Math.round(M / (2 * Math.PI)), m = M - k * 2 * Math.PI; let lo = -Math.PI, hi = Math.PI
    for (let i = 0; i < 200; i++) { const x = (lo + hi) / 2; x - e * Math.sin(x) < m ? lo = x : hi = x }
    return (lo + hi) / 2 + k * 2 * Math.PI
  },
  decayChain(n0, rates, t) {   // uniformization: only sums of positive terms, so equal rates are no problem
    const top = Math.max(...rates) * 1.0000001, q = top * t; let v = rates.map((_, i) => i ? 0 : 1), out = 0
    for (let k = 0; k < q + 12 * Math.sqrt(q) + 60; k++) { out += Math.exp(-q + k * Math.log(q) - lf(k)) * v.at(-1); v = v.map((x, i) => x * (1 - rates[i] / top) + (i ? v[i - 1] * rates[i - 1] / top : 0)) }
    return n0 * out
  },
  adjustP(ps) {
    const ok = ps.map((p, i) => [p, i]).filter(([p]) => p !== null).sort((x, y) => y[0] - x[0]), out = ps.map(() => null); let low = 1
    ok.forEach(([p, i], k) => { low = Math.min(low, p * ok.length / (ok.length - k)); out[i] = low }); return out
  },
  julianDay(y, m, d) {
    const D = Math.floor(d), key = y * 10000 + m * 100 + D, greg = key >= 15821015
    if (m < 1 || m > 12 || D < 1 || (key > 15821004 && key < 15821015)) return null
    const leap = greg ? (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0 : ((y % 4) + 4) % 4 === 0
    if (D > [31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][m - 1]) return null
    const a = Math.floor((14 - m) / 12), Y = y + 4800 - a, M = m + 12 * a - 3
    return D + Math.floor((153 * M + 2) / 5) + 365 * Y + Math.floor(Y / 4) + (greg ? -Math.floor(Y / 100) + Math.floor(Y / 400) - 32045 : -32083) - .5 + (d - D)
  },
  formulaMass(f, w) {
    let total = 0
    for (const part of f.split('·')) {
      let i = 0; const lead = part.match(/^\d+/); if (lead) i = lead[0].length
      const num = () => { const m = part.slice(i).match(/^\d+/); if (m) i += m[0].length; return m ? +m[0] : 1 }
      const group = end => { let s = 0; while (i < part.length && part[i] !== end) { const o = '([{'.indexOf(part[i]); if (o >= 0) { i++; const g = group(')]}'[o]); if (part[i] !== ')]}'[o]) throw 0; i++; s += g * num() } else { const m = part.slice(i).match(/^[A-Z][a-z]?/); if (!m || !(m[0] in w)) throw 0; i += m[0].length; s += w[m[0]] * num() } } return s }
      try { const g = group(); if (i !== part.length || !g) return null; total += g * (lead ? +lead[0] : 1) } catch { return null }
    }
    return total
  },
  alignScore(a, b, match, mismatch, open, extend) {   // ends of b are free, all of a must be aligned
    const I = -Infinity, w = b.length + 1; let M = Array(w).fill(0), X = Array(w).fill(I), Y = Array(w).fill(I)
    for (let i = 1; i <= a.length; i++) {
      const m = Array(w).fill(I), x = Array(w).fill(I), y = Array(w).fill(I)
      for (let j = 0; j < w; j++) {
        x[j] = Math.max(Math.max(M[j], Y[j]) - open - extend, X[j] - extend)
        if (j) { m[j] = Math.max(M[j - 1], X[j - 1], Y[j - 1]) + (a[i - 1] === b[j - 1] ? match : mismatch); y[j] = Math.max(Math.max(m[j - 1], x[j - 1]) - open - extend, y[j - 1] - extend) }
      }
      M = m; X = x; Y = y
    }
    return Math.max(...M, ...X)
  },
  exactInterval(k, n, conf) {
    const a = (1 - conf) / 2, term = (i, p) => Math.exp(lf(n) - lf(i) - lf(n - i) + (i ? i * Math.log(p) : 0) + (n - i ? (n - i) * Math.log1p(-p) : 0))
    const sum = (from, to, p) => { let s = 0; for (let i = from; i <= to; i++) s += term(i, p); return s }
    const solve = below => { let lo = 0, hi = 1; for (let i = 0; i < 200; i++) { const p = (lo + hi) / 2; below(p) ? lo = p : hi = p } return (lo + hi) / 2 }
    return [k ? solve(p => sum(k, n, p) < a) : 0, k < n ? solve(p => sum(0, k, p) > a) : 1]
  }
}

const W = { H: 1.008, C: 12.011, N: 14.007, O: 15.999, Na: 22.990, Mg: 24.305, Al: 26.982, S: 32.06, Cl: 35.45, K: 39.098, Ca: 40.078, Fe: 55.845, Co: 58.933, Cu: 63.546 }
const r = rng(77), many = (n, f) => Array.from({ length: n }, f), int = (a, b) => a + Math.floor(r() * (b - a + 1))
const seq = n => many(n, () => 'ACGT'[int(0, 3)]).join('')

export const functions = [
  { name: 'fisherExact', same: close(1e-6), about: `fisherExact(a, b, c, d) returns the two-sided p-value of Fisher's exact test for the table [[a, b], [c, d]]. Add the probabilities of all tables with the same row and column totals whose probability is at most the probability of the observed table, using a relative tolerance of 1e-7 for ties. Totals can be as large as 5,000, and a row or column can be all zeros. Relative accuracy: 1e-6.`,
    known: [[3, 1, 1, 3], [8, 2, 1, 5]], hidden: [[0, 0, 4, 6], [10, 10, 10, 10], [1200, 1300, 1150, 1350], [0, 25, 30, 2], [2400, 100, 2300, 200], [5, 0, 0, 5], [7, 12, 0, 5]] },
  { name: 'kmMedian', same: close(1e-12), about: `kmMedian(times, events) returns the Kaplan-Meier median survival time: the smallest event time t at which the estimated survival S(t) is 0.5 or less. events[i] is 1 for a death and 0 for a censored patient. At equal times, deaths come before censoring, so a patient censored at t is still at risk at t. Return null if S never reaches 0.5. The data may be unsorted. When S(t) is mathematically exactly 0.5, that time counts, so rounding errors must not change the result.`,
    known: [[[1, 2, 3, 4], [1, 1, 1, 1]], [[5, 3, 8, 3, 9], [1, 0, 1, 1, 0]]], hidden: [[[6, 1, 2, 3, 4, 5], [1, 1, 1, 1, 1, 1]], [[1, 2, 3], [0, 0, 0]], [[2, 2, 2, 2], [1, 0, 1, 0]], [many(14, (_, i) => i + 1), many(14, () => 1)], [many(98, (_, i) => i + 1), many(98, () => 1)], [[], []], ...many(8, () => { const n = int(5, 22); return [many(n, () => int(1, 12)), many(n, () => int(0, 3) ? 1 : 0)] })] },
  { name: 'rankSumP', same: close(1e-9), about: `rankSumP(x, y) returns the exact two-sided p-value of the Wilcoxon rank-sum test (Mann-Whitney). Give tied values their average rank. The p-value is the share of all ways to choose x.length of the pooled values as group x whose rank sum is at least as far from its expected value as the observed one. Ties must be handled exactly, without a normal approximation. It must finish within a second for 25 values in each group. Relative accuracy: 1e-9.`,
    known: [[[1, 2, 3], [4, 5, 6]], [[1, 1, 2], [2, 3, 3]]], hidden: [[[5], [5]], [[1.5, 2.5, 2.5, 9], [2.5, 3, 4]], [many(25, () => int(1, 30)), many(25, () => int(4, 36))], [many(20, () => int(1, 5)), many(24, () => int(1, 5))], [many(12, () => r()), many(9, () => r() + .3)], [[3, 3, 3], [3, 3]]] },
  { name: 'eccentricAnomaly', same: (g, w) => typeof g === 'number' && Math.abs(g - w) <= 1e-9 * Math.max(1e-3, Math.abs(w)), about: `eccentricAnomaly(M, e) solves Kepler's equation M = E - e·sin(E) for E, in radians. M can be any real number, also negative or many turns, and E must be on the same turn as M, so E - M is never more than e in size. e is from 0 up to 0.999999. It must be accurate to about 1e-9 for every input, including small M with e close to 1.`,
    known: [[1, 0.1], [Math.PI, 0.5], [0.2, 0.9]], hidden: [[0, 0.99], [1e-4, 0.999999], [0.01, 0.9999], [-0.05, 0.999], [100, 0.7], [-31.3, 0.97], [6.28, 0.9995], [3.2, 0.999999], [0.5, 0], [1e-6, 0.99999], [12.566, 0.99]] },
  { name: 'decayChain', same: close(1e-8), about: `decayChain(n0, rates, t) gives the amount of the last nuclide in a radioactive decay chain at time t. The chain starts with n0 atoms of the first nuclide and none of the others. rates[i] is the decay constant of nuclide i, which decays into nuclide i+1, and the last nuclide decays too. The chain has 1 to 8 nuclides, all rates are positive, and t ≥ 0. Some rates can be equal or almost equal, for example 0.3 and 0.3000000001. Relative accuracy: 1e-8 for rates × t up to about 50.`,
    known: [[1000, [0.1], 5], [1000, [0.1, 0.5], 3], [100, [0.2, 0.2], 4]], hidden: [[1, [0.3, 0.3000000001], 2], [500, [0.3, 0.3, 0.3], 2], [1e6, [1, 2, 3, 4], 1.5], [10, [0.5, 0.500001, 0.2, 0.2], 6], [1, [0.1, 0.11, 0.12, 0.13, 0.14, 0.15, 0.16, 0.17], 1], [7, [2, 2, 2, 1, 1, 1], 9], [3, [5, 0.01], 8], [1000, [1, 1.0000001, 1.0000002], 0.5]] },
  { name: 'adjustP', same: list(1e-12), about: `adjustP(ps) returns the Benjamini-Hochberg adjusted p-values in the original order. Entries that are null stay null and do not count towards the number of tests. No adjusted value is above 1, and the adjusted values never decrease when the original p-values increase. Do not change the input array. Relative accuracy: 1e-12.`,
    known: [[[0.01, 0.04, 0.03]], [[0.5, null, 0.01]]], hidden: [[[]], [[null, null]], [[0.9, 0.8, 1]], [[0.02, 0.02, 0.02, 0.5]], [[0, 0.2, null, 0.05, 0.049]], [many(40, () => +(r() ** 2).toFixed(4))], [many(200, () => +(r() ** 3).toFixed(3))]] },
  { name: 'julianDay', same: close(1e-13), about: `julianDay(year, month, day) returns the astronomical Julian Date. day can have a fraction, so 1.5 is noon on the first. Dates from 15 October 1582 are Gregorian, and dates up to 4 October 1582 are in the Julian calendar. Years are astronomical, so the year 0 exists and is 1 BC, and years go back to -4712. Return null for dates that do not exist, including 5 to 14 October 1582 and days that the month does not have in the calendar in force.`,
    known: [[2000, 1, 1.5], [1957, 10, 4.81], [1582, 10, 10]], hidden: [[-4712, 1, 1.5], [1582, 10, 4], [1582, 10, 15], [1500, 2, 29], [1900, 2, 29], [0, 2, 29.25], [-1000, 7, 12.5], [2024, 2, 29.75], [2023, 2, 29], [333, 1, 27.5], [-4, 2, 29], [2026, 13, 1], [2026, 4, 31.2], [2026, 12, 31.9], [1582, 10, 14.99], [-100, 3, 1]] },
  { name: 'formulaMass', same: close(1e-9), about: `formulaMass(formula, masses) returns the molar mass of a chemical formula. masses maps element symbols to atomic masses. Formulas can have counts, nested brackets of the types ( ), [ ] and { }, and parts joined by "·" where a part can start with a factor, as in "CuSO4·5H2O". Return null when the formula is empty, has an element that is not in masses, has brackets that do not match, or has any other character. Relative accuracy: 1e-9.`,
    known: [['H2O', W], ['Ca(OH)2', W], ['CuSO4·5H2O', W]], hidden: [['K4[Fe(CN)6]·3H2O', W], ['Co3[Co(CN)6]2', W], ['Mg(Al(SO4)2)2·12H2O', W], ['', W], ['Xx2', W], ['Ca(OH', W], ['Ca(OH]2', W], ['CO', W], ['Co', W], ['C6H12O6', W], ['{[Cu(NH3)4]SO4}2·H2O', W], ['H2O)', W], ['NaCl ', W], ['C12H22O11', W], ['CuSO4··H2O', W], ['()', W]] },
  { name: 'alignScore', same: close(1e-9), about: `alignScore(a, b, match, mismatch, open, extend) returns the best score for aligning all of the read a to any part of the reference b. Letters of b before the start and after the end of the alignment cost nothing. A pair of letters scores match or mismatch (mismatch is negative). A gap of length k, in a or in b, costs open + k × extend, where open and extend are positive numbers. A gap in one sequence can directly follow a gap in the other, and each pays its own open. Both strings can have up to 1,000 letters, and either can be empty.`,
    known: [['ACGT', 'TTACGTTT', 2, -3, 5, 2], ['ACGT', 'TTACTTT', 2, -3, 5, 2]], hidden: [['', 'ACG', 1, -1, 2, 1], ['ACG', '', 1, -1, 2, 1], ['AAAA', 'TTTT', 1, -9, 1, 1], ['ACGTACGT', 'ACGTTTTACGT', 2, -4, 3, 0.5], ['GATTACA', 'GCATGCTTACG', 1, -1, 1, 0.1], ...many(5, () => [seq(int(5, 14)), seq(int(5, 30)), 2, -3, int(1, 5), int(1, 2)]), [seq(300), seq(900), 1, -2, 3, 1]] },
  { name: 'exactInterval', same: (g, w) => Array.isArray(g) && g.length === 2 && w.every((x, i) => typeof g[i] === 'number' && Math.abs(g[i] - x) <= 1e-8), about: `exactInterval(k, n, confidence) returns [low, high], the Clopper-Pearson exact confidence interval for k successes in n trials, for example with confidence 0.95. low is exactly 0 when k = 0, and high is exactly 1 when k = n. n can be as large as 5,000. Absolute accuracy: 1e-8.`,
    known: [[0, 10, 0.95], [5, 20, 0.95]], hidden: [[10, 10, 0.95], [1, 1, 0.9], [1, 5000, 0.95], [2500, 5000, 0.99], [4990, 5000, 0.95], [3, 7, 0.5], [50, 1000, 0.999]] }
]
/** The same functions, asked for the way people often do: the traps are not pointed out. */
const briefs = {
  fisherExact: "fisherExact(a, b, c, d) returns the two-sided p-value of Fisher's exact test for the table [[a, b], [c, d]]: the total probability of all tables that are at most as likely as this one. Totals go up to 5,000.",
  kmMedian: "kmMedian(times, events) returns the Kaplan-Meier median survival time, which is the first time the survival estimate is 0.5 or less, or null if that never happens. events[i] is 1 for a death and 0 for a censored patient.",
  rankSumP: "rankSumP(x, y) returns the exact two-sided permutation p-value of the Wilcoxon rank-sum test, based on how far the rank sum of x is from its expected value. Each group has up to 25 values.",
  eccentricAnomaly: "eccentricAnomaly(M, e) solves Kepler's equation M = E - e·sin(E) for E, for any real M and any e from 0 to 0.999999.",
  decayChain: "decayChain(n0, rates, t) gives the amount of the last nuclide in a radioactive decay chain at time t. It starts with n0 atoms of the first nuclide. rates[i] is the decay constant of nuclide i, which decays into nuclide i+1. The last one decays too. A chain has up to 8 nuclides.",
  adjustP: "adjustP(ps) returns the Benjamini-Hochberg adjusted p-values in the original order. Missing values are null and stay null.",
  julianDay: "julianDay(year, month, day) returns the astronomical Julian Date. day can have a fraction. Use the Julian calendar up to 4 October 1582 and the Gregorian calendar from 15 October 1582, with astronomical year numbers. Return null for dates that do not exist.",
  formulaMass: "formulaMass(formula, masses) returns the molar mass of a chemical formula, including brackets and hydrates such as \"CuSO4·5H2O\". masses maps element symbols to atomic masses. Return null if the formula is not valid.",
  alignScore: "alignScore(a, b, match, mismatch, open, extend) returns the best score for aligning the whole read a to any part of the reference b. The rest of b costs nothing. A gap of length k costs open + k × extend. mismatch is a negative score.",
  exactInterval: "exactInterval(k, n, confidence) returns [low, high], the Clopper-Pearson confidence interval for k successes in n trials. n goes up to 5,000."
}
export const prompt = (f, short = false) => `${short ? `Write this JavaScript function for a scientific tool.\n\n${briefs[f.name]}` : `Write this JavaScript function. It must be correct for every input described.\n\n${f.about}`}

Known answers:
${f.known.map(c => `${f.name}(${c.map(x => x === W ? 'masses' : JSON.stringify(x)).join(', ')}) = ${JSON.stringify(refs[f.name](...c))}`).join('\n')}${f.name === 'formulaMass' ? `\nwith masses = ${JSON.stringify(W)}` : ''}

Plain JavaScript, no imports, no input or output. Helper functions are allowed. Reply with the complete code in one \`\`\`js block.`
