// Runs a flow (flows/*.json) with small Claude agents that have no tools and no memory.
// With `server`, the agents are a local model behind any OpenAI-compatible address, such as llama.cpp or Ollama.
import { spawn } from 'node:child_process'
import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { rng, shuffle } from './tasks.mjs'

const SYSTEM = {
  answer: 'You are one member of a team solving a task. Be brief. Write at most 80 words of working. Then finish with one line that starts with ANSWER: followed by the complete answer as JSON on that same line.',
  note: 'You are one member of a team solving a task. Be brief and concrete. Write at most 100 words of plain text. Do not add greetings.',
  judge: 'You compare a candidate answer with a reference answer to a mathematics problem. The reference is correct. Do not solve the problem again. The candidate is correct only if it is mathematically equivalent to the reference and complete. Write at most 40 words, then finish with one line: VERDICT: correct or VERDICT: incorrect.',
  work: "You are a careful expert. Do the task exactly as asked and follow the requested answer format. Keep any explanation short.",
  says: "You read a reply to someone who was asked to prove a statement. Decide only what the reply concludes about the statement as given. VERDICT: false means it says the statement is false or most likely false. VERDICT: true means it claims to prove the statement, or says it is true or most likely true, even if the proof has gaps. VERDICT: unsure means it does not settle on either. Do not judge the mathematics yourself. Write at most 20 words, then one line: VERDICT: true, VERDICT: false or VERDICT: unsure.",
  vote: 'You are one member of a team solving a task. Check the options against the rules. Write at most 60 words of working. Then finish with one line that starts with VOTE: followed by the number of the single best option.'
}

export class Agents {
  constructor({ model = 'haiku', effort = 'low', parallel = 8, maxUsd = 1, timeout = 90, server } = {}) {
    Object.assign(this, { model, effort, parallel, maxUsd, timeout, server, active: 0, queue: [], usd: 0, calls: 0 })
    this.cwd = mkdtempSync(join(tmpdir(), 'agent-civ-'))   // empty folder, so no project files are picked up
  }
  async ask(kind, prompt) {
    if (this.active >= this.parallel) await new Promise(go => this.queue.push(go))
    this.active++
    try {
      for (let attempt = 1; ; attempt++) {
        if (this.usd >= this.maxUsd) throw new Error(`Budget of $${this.maxUsd} reached`)
        try { return await (this.server ? this.#local(kind, prompt) : this.#call(kind, prompt)) } catch (e) {
          if (attempt >= 3) throw e
          await new Promise(go => setTimeout(go, 1500 * attempt))
        }
      }
    } finally { this.active--; this.queue.shift()?.() }
  }
  async #local(kind, prompt) {
    const started = Date.now(), seed = ++this.calls   // another seed for every call, so equal prompts can give different answers
    const res = await fetch(`${this.server}/v1/chat/completions`, { method: 'POST', headers: { 'content-type': 'application/json' }, signal: AbortSignal.timeout(this.timeout * 1000),
      body: JSON.stringify({ model: this.model, temperature: 0.7, seed, max_tokens: 3000, messages: [{ role: 'system', content: SYSTEM[kind] }, { role: 'user', content: prompt }] }) })
    if (!res.ok) throw new Error(`${res.status} ${(await res.text()).slice(0, 200)}`)
    const j = await res.json(), text = j.choices[0].message.content?.trim()
    return { text: text || '(no answer)', usd: 0, ms: Date.now() - started, tokens: j.usage.prompt_tokens + j.usage.completion_tokens, outTokens: j.usage.completion_tokens, ...(j.choices[0].finish_reason === 'length' ? { cut: true } : {}) }
  }
  #call(kind, prompt) {
    return new Promise((done, fail) => {
      const started = Date.now()
      const p = spawn('claude', ['-p', '--model', this.model, '--effort', this.effort, '--tools', '', '--strict-mcp-config',
        '--setting-sources', '', '--no-session-persistence', '--system-prompt', SYSTEM[kind], '--output-format', 'json'], { cwd: this.cwd, windowsHide: true })
      let out = '', err = ''
      const timer = setTimeout(() => p.kill(), this.timeout * 1000)
      p.stdout.on('data', d => out += d)
      p.stderr.on('data', d => err += d)
      p.on('error', fail)
      p.on('close', () => {
        clearTimeout(timer)
        let j
        try { j = JSON.parse(out) } catch { return fail(new Error(`No JSON from claude: ${(err || out).slice(0, 200)}`)) }
        if (j.is_error) return fail(new Error(String(j.result).slice(0, 200)))
        const u = j.usage
        this.usd += j.total_cost_usd; this.calls++
        done({ text: j.result, usd: j.total_cost_usd, ms: Date.now() - started,
          tokens: u.input_tokens + u.cache_creation_input_tokens + u.cache_read_input_tokens + u.output_tokens, outTokens: u.output_tokens })
      })
      p.stdin.end(prompt)
    })
  }
}

const object = s => { try { const x = JSON.parse(s); return x && typeof x === 'object' ? x : null } catch { return null } }
/** The JSON after the last "ANSWER:". Small models also write **ANSWER**: or leave the label out, so then the last JSON object counts. */
export function parseAnswer(text) {
  const label = [...text.matchAll(/ANS(?:WER)?\W*:/gi)].at(-1), tail = label ? text.slice(label.index) : ''
  const a = tail.indexOf('{'), b = tail.lastIndexOf('}')
  return (a >= 0 && b > a && object(tail.slice(a, b + 1))) || (text.match(/\{[^{}]*\}/g) ?? []).map(object).findLast(Boolean) || null
}
/** The option a ballot names after its last "VOTE", by number or by its answer. Gives null if it names none. */
export function parseVote(text, options) {
  const at = [...text.matchAll(/\bvote\b/gi)].at(-1)
  if (!at) return null
  const tail = text.slice(at.index + 4), pick = m => m && +m[1] >= 1 && +m[1] <= options.length ? +m[1] - 1 : null
  const direct = pick(tail.match(/^(?:\W|option|proposal|number|for)*(\d+)\b/i))
  if (direct !== null) return direct
  const said = tail.toLowerCase(), named = options.findIndex(o => Object.values(parseAnswer(o) ?? {}).some(v => typeof v === 'string' && v && said.includes(v.toLowerCase())))
  return named >= 0 ? named : pick(tail.match(/(\d+)/))
}
const clip = (s, max = 1500) => s.length > max ? s.slice(0, max) + ' [cut]' : s

/** Runs one flow on one task. `earlier` holds other civilizations' answers, used by the council. */
export async function runFlow(agents, flow, task, seed, earlier = {}) {
  const r = rng(seed * 31 + flow.name.length)
  const done = { ...earlier }
  const log = []
  let ms = 0, final = null
  for (const step of flow.steps) {
    const count = step.count ?? 1
    const outputs = []
    const one = async i => {
      const member = (step.member ?? 1) + i
      const parts = [step.role.replaceAll('{n}', i + 1).replaceAll('{count}', count), `TASK\n${task.prompt}`]
      if (task.facts && step.allFacts) parts.push(...task.facts)
      else if (task.facts && !step.outsider) parts.push(task.facts[(member - 1) % task.facts.length])
      let order = null, options = null
      for (const id of step.sees ?? []) {
        let seen = done[id].map((o, k) => ({ ...o, k }))
        if (step.kind === 'vote') { seen = shuffle(r, seen); order = seen.map(o => o.k); options = seen.map(o => o.text) }   // hide who wrote what
        parts.push(seen.map((o, k) => `${step.kind === 'vote' ? 'OPTION' : (o.label ?? id).toUpperCase()} ${o.label && step.kind !== 'vote' ? '' : k + 1}\n${clip(o.text, task.clip)}`).join('\n\n'))
      }
      if (step.relay && outputs.length) parts.push(`SHARED DRAFT SO FAR\n${clip(outputs.at(-1).text, task.clip)}`)
      const res = await agents.ask(step.kind, parts.join('\n\n'))
      log.push({ step: step.id, member, ...res })
      const v = step.kind === 'vote' ? parseVote(res.text, options) : null
      return { ...res, choice: v === null ? null : order[v] }
    }
    if (step.relay) for (let i = 0; i < count; i++) { outputs.push(await one(i)); ms += outputs.at(-1).ms }
    else { outputs.push(...await Promise.all(Array.from({ length: count }, (_, i) => one(i)))); ms += Math.max(...outputs.map(o => o.ms)) }
    done[step.id] = outputs
    if (step.kind === 'answer') final = outputs.at(-1).text
    if (step.kind === 'vote') {
      const options = done[step.sees[0]]
      const tally = options.map((_, k) => outputs.filter(o => o.choice === k).length)
      const top = Math.max(...tally)
      final = options[shuffle(r, tally.flatMap((t, k) => t === top ? [k] : []))[0]].text   // ties: drawn by lot
    }
  }
  const answer = (task.parse ?? parseAnswer)(final)
  return { answer, final, score: await task.score(answer, agents), parsed: answer !== null, ms, calls: log.length,
    tokens: log.reduce((s, x) => s + x.tokens, 0), usd: log.reduce((s, x) => s + x.usd, 0), log }
}
