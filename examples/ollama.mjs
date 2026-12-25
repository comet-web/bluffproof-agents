// node examples/ollama.mjs llama3.2
// Runs try and check with a local Ollama model. No API key needed.
// The check is plain JavaScript that tests the JSON plan. It never runs code that the model wrote.
import { runFlow } from '../index.js'

const model = process.argv[2] ?? 'llama3.2'
const url = process.env.OLLAMA_URL ?? 'http://localhost:11434'
const fail = message => { console.error(message); process.exit(1) }

// In a round table, ask() can pick a model by step, for example
// `const model = step === 'decide' ? 'llama3.3' : 'llama3.2'`: small models report, a stronger one decides.
const ask = async ({ prompt, step }) => {
  let res
  try {
    res = await fetch(`${url}/api/chat`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ model, stream: false, messages: [{ role: 'user', content: prompt }] }) })
  } catch {
    fail(`Could not reach Ollama at ${url}. Start it with "ollama serve", or set OLLAMA_URL.`)
  }
  const data = await res.json().catch(() => ({}))
  if (!res.ok) fail(`Ollama answered with an error (${data.error ?? res.status}). Check the model name, or install it with "ollama pull ${model}".`)
  if (typeof data.message?.content !== 'string') fail('Ollama sent an answer without any text. Try again, or try another model.')
  return data.message.content
}

const people = ['Ana', 'Ben', 'Cem', 'Dia']
const shifts = ['Mon day', 'Mon night', 'Tue day', 'Tue night']

// Returns exact problems. An empty list means the plan passed.
const check = answer => {
  const text = answer.match(/```(?:json)?\s*([\s\S]*?)```/)?.[1] ?? answer
  let plan
  try { plan = JSON.parse(text) } catch (e) { return [`The answer is not valid JSON (${e.message}). Reply with only a JSON object.`] }
  if (!plan || typeof plan !== 'object' || Array.isArray(plan)) return ['The answer must be one JSON object with one key per shift.']
  const problems = Object.keys(plan).filter(name => !shifts.includes(name)).map(name => `"${name}" is not a shift. Use only: ${shifts.join(', ')}.`)
  const count = {}
  for (const shift of shifts) {
    const who = plan[shift]
    if (!Array.isArray(who) || who.length !== 2 || new Set(who).size !== 2) { problems.push(`${shift} needs a list of exactly 2 different people.`); continue }
    for (const p of who) {
      if (!people.includes(p)) problems.push(`${p} is not one of ${people.join(', ')}.`)
      count[p] = (count[p] ?? 0) + 1
    }
    if (shift === 'Tue night' && who.includes('Ana')) problems.push('Ana cannot work Tue night.')
  }
  for (const p of people) if ((count[p] ?? 0) > 2) problems.push(`${p} works ${count[p]} shifts. The limit is 2.`)
  return problems
}

let tries = 0
const checkAndShow = answer => {
  const problems = check(answer)
  console.log(`\n--- try ${++tries}`)
  if (problems.length) problems.forEach(p => console.log(`  - ${p}`))
  else console.log('  no problems')
  return problems
}

const { answer, passed } = await runFlow('try-and-check', {
  task: `Make a two-day shift plan. Shifts: ${shifts.join(', ')}. People: ${people.join(', ')}.
Rules: every shift has exactly 2 different people. Nobody works more than 2 shifts. Ana cannot work Tue night.
Reply with only a JSON object with one key per shift, for example {"Mon day": ["Ana", "Ben"], ...}.`,
  ask,
  check: checkAndShow,
  maxCalls: 4
})
console.log(`\n=== ${passed ? 'passed the check' : 'failed the check'}\n${answer}`)
