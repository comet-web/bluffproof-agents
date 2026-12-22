// Task generators and scorers. Every task has an answer that code can score from 0 to 1.
// A seed always produces the same instance, so every civilization faces identical problems.

export function rng(seed) {
  let a = (seed * 2654435761) >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
export const int = (r, lo, hi) => lo + Math.floor(r() * (hi - lo + 1))
export function shuffle(r, list) {
  const a = [...list]
  for (let i = a.length - 1; i > 0; i--) { const j = int(r, 0, i);[a[i], a[j]] = [a[j], a[i]] }
  return a
}

// ---------------------------------------------------------------- 1. planning
function planning(seed) {
  const r = rng(seed + 1000)
  const ids = [...'ABCDEFGHIJKLMNOP'], n = ids.length
  const items = ids.map(id => {
    const cost = int(r, 5, 30), workers = int(r, 3, 20), months = int(r, 1, 9)
    return { id, cost, workers, months, benefit: Math.max(5, Math.round((cost + workers + 2 * months) * (0.6 + r() * 0.7))) }
  })
  const pick = shuffle(r, ids.map((_, i) => i))
  const needs = [[pick[0], pick[1]], [pick[2], pick[3]], [pick[4], pick[5]], [pick[6], pick[1]]]
  const clash = [[pick[7], pick[8]], [pick[9], pick[10]], [pick[3], pick[11]]]
  const keys = ['cost', 'workers', 'months']
  const limit = Object.fromEntries(keys.map(k => [k, Math.round(items.reduce((s, x) => s + x[k], 0) * 0.42)]))
  const value = m => {
    if (needs.some(([a, b]) => m >> a & 1 && !(m >> b & 1)) || clash.some(([a, b]) => m >> a & 1 && m >> b & 1)) return -1
    let v = 0; const used = { cost: 0, workers: 0, months: 0 }
    for (let i = 0; i < n; i++) if (m >> i & 1) { v += items[i].benefit; for (const k of keys) if ((used[k] += items[i][k]) > limit[k]) return -1 }
    return v
  }
  let best = 0, bestMask = 0
  for (let m = 0; m < 1 << n; m++) { const v = value(m); if (v > best) { best = v; bestMask = m } }
  return {
    prompt: `Choose which projects a city should build to get the highest total benefit.
${items.map(x => `${x.id}: cost ${x.cost}, workers ${x.workers}, months ${x.months}, benefit ${x.benefit}`).join('\n')}
Limits on the totals: cost ${limit.cost}, workers ${limit.workers}, months ${limit.months}.
${needs.map(([a, b]) => `${ids[a]} requires ${ids[b]}.`).join(' ')} ${clash.map(([a, b]) => `${ids[a]} and ${ids[b]} cannot both be built.`).join(' ')}
Breaking any rule scores zero.
Answer format: {"projects": ["A", "B"]}`,
    best: { projects: ids.filter((_, i) => bestMask >> i & 1) },
    // 1 is the best possible plan. Half of the best benefit, or a broken rule, is 0.
    score(ans) {
      if (!Array.isArray(ans?.projects) || ans.projects.some(p => !ids.includes(p))) return 0
      return Math.max(0, value(ans.projects.reduce((m, p) => m | 1 << ids.indexOf(p), 0)) / best * 2 - 1)
    }
  }
}

// --------------------------------------------------- 2. auditing a long list
function auditing(seed) {
  const r = rng(seed + 2000)
  const people = ['Ana', 'Ben', 'Cho', 'Dev', 'Eli', 'Fay', 'Gus', 'Hana', 'Ivo', 'Jun', 'Kai', 'Lea', 'Mo', 'Nia', 'Oz', 'Pia']
  const managers = people.slice(0, 5), directors = people.slice(5, 7)
  const days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'], kinds = ['travel', 'tools', 'food', 'emergency']
  const pickOf = list => list[int(r, 0, list.length - 1)]
  const rows = []
  for (let i = 0; i < 60; i++) {
    const old = i > 8 && r() < 0.07 ? rows[int(r, 0, i - 1)] : null
    const who = old?.who ?? pickOf(people), kind = old?.kind ?? pickOf(kinds)
    const amount = old?.amount ?? [int(r, 20, 99), int(r, 100, 500), int(r, 501, 1500), int(r, 1501, 4000)][Math.min(3, Math.floor(r() * 4.4))]
    let by = amount > 1500 ? pickOf(directors) : amount > 500 ? pickOf([...managers, ...directors]) : pickOf(people)
    if (r() < 0.06) by = pickOf(people)
    if (by === who && r() < 0.6) by = directors.find(d => d !== who)
    rows.push({ who, kind, amount, by, day: r() < 0.09 ? pickOf(days.slice(5)) : pickOf(days.slice(0, 5)), receipt: amount < 50 ? r() < 0.4 : r() < 0.94 })
  }
  const wrong = (x, i) => x.by === x.who
    || (x.amount > 1500 && !directors.includes(x.by))
    || (x.amount > 500 && ![...managers, ...directors].includes(x.by))
    || (!x.receipt && x.amount >= (x.kind === 'travel' ? 50 : 100))
    || (['Sat', 'Sun'].includes(x.day) && x.kind !== 'emergency')
    || rows.slice(0, i).some(y => y.who === x.who && y.kind === x.kind && y.amount === x.amount)
  const truth = rows.flatMap((x, i) => wrong(x, i) ? [i + 1] : [])
  return {
    prompt: `Audit these 60 payments. List the number of every payment that breaks at least one rule.
Managers: ${managers.join(', ')}. Directors: ${directors.join(', ')}. Directors can approve anything a manager can.
Rules:
1. Nobody approves their own payment.
2. Over 500 needs a manager or a director. Over 1500 needs a director.
3. A receipt is needed from 50 for travel, and from 100 for everything else.
4. No payments on Sat or Sun, except emergency.
5. If a person, type and amount all match an earlier payment, the later one is a duplicate and breaks the rules.
Payments (number, person, type, amount, approved by, day, receipt):
${rows.map((x, i) => `${i + 1}, ${x.who}, ${x.kind}, ${x.amount}, ${x.by}, ${x.day}, ${x.receipt ? 'yes' : 'no'}`).join('\n')}
Missing a bad payment and listing a good one both lose points.
Answer format: {"bad": [1, 2]}`,
    best: { bad: truth },
    score(ans) {
      if (!Array.isArray(ans?.bad)) return 0
      const got = new Set(ans.bad.map(Number)), hit = truth.filter(x => got.has(x)).length
      return got.size + truth.length ? 2 * hit / (got.size + truth.length) : 0
    }
  }
}

// ------------------------------------------ 3. negotiation with private facts
function treaty(seed) {
  const r = rng(seed + 3000)
  const names = ['Aru', 'Belo', 'Cira', 'Dune'], total = 100
  let nations
  do {
    const gains = shuffle(r, [2, 3, 4, 5, 6, 7])
    nations = names.map((name, i) => { const min = int(r, 6, 36), max = min + int(r, 6, 24); return { name, min, max, gain: gains[i], goal: int(r, min + 3, max), bonus: int(r, 3, 9) * 10 } })
  } while (nations.reduce((s, n) => s + n.min, 0) > 82 || nations.reduce((s, n) => s + n.max, 0) < 112)
  const worth = (n, x) => x * n.gain + (x >= n.goal ? n.bonus : 0)
  let best = -1, worst = Infinity, bestDeal
  const [A, B, C, D] = nations
  for (let a = A.min; a <= A.max; a++) for (let b = B.min; b <= B.max; b++) for (let c = C.min; c <= C.max; c++) for (let d = D.min; d <= D.max && a + b + c + d <= total; d++) {
    const v = worth(A, a) + worth(B, b) + worth(C, c) + worth(D, d)
    if (v > best) { best = v; bestDeal = { Aru: a, Belo: b, Cira: c, Dune: d } }
    if (v < worst) worst = v
  }
  return {
    prompt: `Four nations share a river with ${total} units of water: ${names.join(', ')}. Decide how many whole units each nation gets, to give the highest total benefit for all four together.
Each nation has a minimum it must have, a maximum it can use, a benefit per unit, and a bonus if it reaches its goal. Breaking a minimum, a maximum or the total scores zero.
These numbers are not public: each team member may know only one nation's numbers. Always state the numbers you know, because others need them. If numbers are missing, make your best estimate.
Answer format: {"Aru": 25, "Belo": 25, "Cira": 25, "Dune": 25}`,
    facts: nations.map(n => `Private fact that only you know: ${n.name} must have at least ${n.min}, can use at most ${n.max}, gains ${n.gain} per unit, and gains a bonus of ${n.bonus} if it gets ${n.goal} or more.`),
    best: bestDeal,
    // 1 is the best legal deal and 0 is the worst legal deal. An illegal deal is also 0.
    score(ans) {
      if (!ans || nations.some(n => !Number.isInteger(ans[n.name]) || ans[n.name] < n.min || ans[n.name] > n.max)) return 0
      if (nations.reduce((s, n) => s + ans[n.name], 0) > total) return 0
      return (nations.reduce((s, n) => s + worth(n, ans[n.name]), 0) - worst) / (best - worst)
    }
  }
}

// -------------------------------------------------------- 4. exact reasoning
const WORDS = 'river gather peace market teacher bridge seven letter engineer harvest velvet green member forest never settle remember between freedom keeper'.split(' ')
function reasoning(seed) {
  const r = rng(seed + 4000)
  const q = []
  const prime = n => { for (let i = 2; i * i <= n; i++) if (n % i === 0) return false; return n > 1 }
  { const n = int(r, 300, 900); let c = 0; for (let i = 1; i <= n; i++) if ([4, 6, 9].filter(d => i % d === 0).length === 1) c++; q.push([`How many whole numbers from 1 to ${n} are divisible by exactly one of 4, 6 and 9?`, c]) }
  { const a = int(r, 2134, 9876), b = int(r, 312, 987); q.push([`What is the sum of the digits of ${a} x ${b}?`, [...String(a * b)].reduce((s, x) => s + +x, 0)]) }
  { const s = [...shuffle(r, WORDS), ...shuffle(r, WORDS)].slice(0, 26).join(' '); q.push([`How many times does the letter "e" appear in: "${s}"?`, [...s].filter(x => x === 'e').length]) }
  { const a = [7, 13, 17, 23, 27, 33][int(r, 0, 5)], b = int(r, 40, 99); let x = 1; for (let i = 0; i < b; i++) x = x * a % 1000; q.push([`What is the remainder when ${a} to the power ${b} is divided by 1000?`, x]) }
  { let x = int(r, 60, 400); const start = x, k = int(r, 14, 20); for (let i = 0; i < k; i++) x = x % 2 ? 3 * x + 1 : x / 2; q.push([`Start with ${start}. Repeat ${k} times: if the number is even, halve it; if it is odd, multiply by 3 and add 1. What is the final number?`, x]) }
  { const a = int(r, 100, 400), b = a + int(r, 90, 160); let c = 0; for (let i = a; i <= b; i++) if (prime(i)) c++; q.push([`How many prime numbers are there from ${a} to ${b}?`, c]) }
  const best = Object.fromEntries(q.map(([, a], i) => [`q${i + 1}`, a]))
  return {
    prompt: `Answer these six questions exactly.
${q.map(([t], i) => `q${i + 1}: ${t}`).join('\n')}
Answer format: {"q1": 12, "q2": 12, "q3": 12, "q4": 12, "q5": 12, "q6": 12}`,
    best,
    score: ans => ans ? q.filter(([, a], i) => { const v = ans[`q${i + 1}`]; return v !== null && v !== '' && Number(v) === a }).length / q.length : 0
  }
}

// ----------------------------------------------- 5. writing under constraints
function writing(seed) {
  const r = rng(seed + 5000)
  const word = ['FRIENDSHIP', 'COMMUNITIES', 'PROSPERITY', 'CELEBRATION', 'GENERATIONS', 'NEIGHBOURS'][int(r, 0, 5)]
  const per = [...word].map(() => int(r, 5, 11)), water = int(r, 4, 6)
  const banned = ['b', 'g', 'k', 'v', 'y'].filter(c => !word.toLowerCase().includes(c))[int(r, 0, 2)]
  const words = l => (l.match(/[A-Za-z0-9'-]+/g) || [])
  const twice = all => { const seen = {}; for (const w of all.map(w => w.toLowerCase()).filter(w => w.length > 3 && w !== 'water')) seen[w] = (seen[w] ?? 0) + 1; return Object.values(seen).filter(c => c > 1).length }
  return {
    prompt: `Write a peace charter between nations as a list of lines. It must follow every rule:
1. Exactly ${word.length} lines, whose first letters spell ${word}.
2. The lines have exactly this many words, in order: ${per.join(', ')}.
3. The word "water" appears exactly ${water} times in the whole charter.
4. The letter "${banned}" appears nowhere.
5. No word longer than 3 letters is used more than once, except "water".
6. Exactly two lines are questions ending with "?".
7. No commas anywhere.
Answer format: {"lines": ["First line", "Second line"]}`,
    best: null,
    score(ans) {
      const L = ans?.lines
      if (!Array.isArray(L) || !L.length || L.some(x => typeof x !== 'string')) return 0
      const all = L.flatMap(words), text = L.join(' ').toLowerCase()
      return [
        L.length === word.length && L.map(l => l.trim()[0]?.toUpperCase()).join('') === word ? 1 : 0,
        3 * per.filter((n, i) => words(L[i] ?? '').length === n).length / Math.max(per.length, L.length),
        all.filter(w => w.toLowerCase() === 'water').length === water ? 1 : 0,
        Math.max(0, 1 - (text.split(banned).length - 1) / 3),
        Math.max(0, 1 - twice(all) / 3),
        L.filter(l => l.trim().endsWith('?')).length === 2 ? 1 : 0,
        text.includes(',') ? 0 : 1
      ].reduce((a, b) => a + b, 0) / 9
    }
  }
}

export const tasks = {
  planning: { title: 'Planning under limits', make: planning },
  auditing: { title: 'Auditing a long list', make: auditing },
  negotiation: { title: 'Negotiation with private facts', make: treaty },
  reasoning: { title: 'Exact reasoning', make: reasoning },
  writing: { title: 'Writing under strict rules', make: writing }
}
