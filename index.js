// Run a multi-agent flow with any model. No dependencies.
import { readFileSync } from 'node:fs'

const load = name => JSON.parse(readFileSync(new URL(`./flows/${name}.json`, import.meta.url), 'utf8'))

/** The flows, as plain data. */
export const flows = Object.fromEntries(['single-agent', 'try-and-check', 'round-table', 'challenge', 'cross-check', 'draft-and-fix', 'manager-workers'].map(name => [name, load(name)]))

/**
 * Runs one flow.
 * @param {string | object} flow  a name from `flows`, or your own flow object
 * @param {{ task: string, sources?: string[], ask: Function, check?: Function }} options
 *   ask: sends one prompt to a model and returns its text
 *   check: tests an answer for real and returns the list of problems. An empty list means it passed.
 */
export async function runFlow(flow, { task, sources = [], ask, check }) {
  if (typeof flow === 'string') {
    if (!flows[flow]) throw new Error(`Unknown flow "${flow}". Use one of: ${Object.keys(flows).join(', ')}`)
    flow = flows[flow]
  }
  if (!task) throw new Error('task is required')
  if (typeof ask !== 'function') throw new Error('ask must be a function that sends a prompt to a model and returns its text')
  const split = flow.steps.some(s => s.per === 'source')
  if (split && sources.length < 2) throw new Error(`${flow.name} needs at least two sources. With one source, use single-agent.`)
  if (flow.steps.some(s => s.until === 'check') && typeof check !== 'function') throw new Error(`${flow.name} needs a check function that returns a list of problems. If nothing can check the answer, use challenge or cross-check.`)

  const steps = {}
  let passed
  for (const step of flow.steps) {
    const count = step.per === 'source' ? sources.length : step.count ?? 1
    const call = async (i, extra = []) => {
      const parts = [step.role.replaceAll('{n}', i + 1).replaceAll('{count}', count), `TASK\n${task}`]
      if (step.per === 'source') parts.push(`YOUR SOURCE\n${sources[i]}`)
      else if (!split) sources.forEach((s, k) => parts.push(`SOURCE ${k + 1}\n${s}`))
      for (const id of step.sees ?? []) steps[id].forEach((text, k) => parts.push(`${id.toUpperCase()} ${k + 1}\n${text}`))
      const text = await ask({ prompt: [...parts, ...extra].join('\n\n'), step: step.id, kind: step.kind, member: i + 1 })
      // A missing report means missing facts, so stop instead of deciding without them.
      if (typeof text !== 'string' || !text.trim()) throw new Error(`${flow.name}: step "${step.id}", agent ${i + 1} returned nothing`)
      return text
    }
    if (step.until !== 'check') { steps[step.id] = await Promise.all(Array.from({ length: count }, (_, i) => call(i))); continue }

    let best, last
    for (let i = 0; i < step.tries && !passed; i++) {
      const text = await call(i, last && step.repair ? [`${step.repair}\n\nLAST ANSWER\n${last.text}\n\nPROBLEMS FOUND BY THE CHECK\n${last.problems.join('\n')}`] : [])
      last = { text, problems: await check(text) }
      if (!Array.isArray(last.problems)) throw new Error('check must return a list of problems. An empty list means the answer passed.')
      passed = !last.problems.length
      if (!best || last.problems.length < best.problems.length) best = last
    }
    steps[step.id] = [best.text]
  }
  return { answer: steps[flow.steps.at(-1).id][0], steps, ...(passed === undefined ? {} : { passed }) }
}
