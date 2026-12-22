// node examples/claude-cli.mjs
// Runs a round table with small Claude agents through the Claude Code command line. No API key needed.
// To use another model, replace ask() with your own call. It gets a prompt and returns text.
import { spawn } from 'node:child_process'
import { runFlow } from '../index.js'

const ask = ({ prompt }) => new Promise((done, fail) => {
  const p = spawn('claude', ['-p', '--model', 'haiku', '--effort', 'low', '--tools', '', '--system-prompt', 'Be brief and exact.'])
  let out = ''
  p.stdout.on('data', d => out += d)
  p.on('error', fail)
  p.on('close', code => code === 0 ? done(out.trim()) : fail(new Error(`claude exited with code ${code}`)))
  p.stdin.end(prompt)
})

const { answer, steps } = await runFlow('round-table', {
  task: 'Which region should we launch in on 14 March: Singapore, Frankfurt or Oregon? It must meet every requirement.',
  sources: [
    'Sales: the team likes Singapore best. Expected load at launch is 64 GPU nodes.',
    'Legal: one launch customer does not allow its data in the European Union before 1 June.',
    'Capacity: Singapore has 40 GPU nodes, Frankfurt 128 and Oregon 72. Traffic cannot be split between regions.',
    'Network: response times are 38 ms in Singapore, 95 ms in Frankfurt and 142 ms in Oregon. The limit is 200 ms.'
  ],
  ask
})
steps.facts.forEach((report, i) => console.log(`\n--- report ${i + 1}\n${report}`))
console.log(`\n=== decision\n${answer}`)
