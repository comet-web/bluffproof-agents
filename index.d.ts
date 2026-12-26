export interface Step {
  id: string
  /** "note" is working material for later steps. "answer" is a complete answer. */
  kind: 'note' | 'answer'
  /** The instruction. {n} and {count} are replaced with the agent's number and the number of agents. */
  role: string
  /** How many agents run this step at the same time. Default 1. */
  count?: number
  /** Run one agent per source. Each agent sees only its own source. */
  per?: 'source'
  /** Earlier steps whose output this step receives. */
  sees?: string[]
  /** Repeat this step until `check` finds no problems. */
  until?: 'check'
  /** The most attempts, when `until` is set. */
  tries?: number
  /** Added to every retry, together with the last answer and its problems. Without it, every try starts fresh. */
  repair?: string
  /** Repeated at the very end of the prompt, because small models follow what they read last. */
  last?: string
}
export interface Flow {
  name: string
  idea?: string
  use_when?: string
  avoid_when?: string
  agent_calls?: string
  steps: Step[]
}
export type FlowName = 'single-agent' | 'try-and-check' | 'round-table' | 'challenge' | 'cross-check' | 'draft-and-fix' | 'manager-workers'
export interface Call { prompt: string; step: string; kind: Step['kind']; member: number }
export interface Options {
  task: string
  sources?: string[]
  /** Sends one prompt to a model and returns its text. */
  ask: (call: Call) => Promise<string>
  /** Tests an answer for real and returns the problems it found. An empty list means the answer passed. Needed by try-and-check. */
  check?: (answer: string) => string[] | Promise<string[]>
  /** Most agent calls allowed. A flow that needs more throws before it starts. Retries use only the calls the later steps do not need. Default: no limit. */
  maxCalls?: number
}
export interface Result {
  answer: string
  steps: Record<string, string[]>
  /** Only set by flows with a check. If false, `answer` is the attempt with the fewest problems. */
  passed?: boolean
}
export const flows: Record<FlowName, Flow>
export function runFlow(flow: FlowName | Flow, options: Options): Promise<Result>
