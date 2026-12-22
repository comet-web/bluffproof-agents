export const meta = {
  name: 'try-and-check',
  description: 'Do work that a real check can judge, and repeat until it passes. One subagent does the work, a separate inspector runs the check, and the work goes back with the exact problems. Changes files in the project. Input: {"task": "...", "check": "npm test, or how to check it", "tries": 4}',
  whenToUse: 'Tests, a build, a linter, a browser, a simulation, a proof checker or known answers can tell right from wrong. If nothing can check the result, use challenge or cross-check.',
  phases: [{ title: 'Try' }, { title: 'Check' }],
}

const roles = {
  try: 'Produce a complete answer that follows every rule. A real check will test it, and only an answer that passes counts.',
}
const repair = 'Your last answer did not pass the check. Find the cause of each problem, then give the complete corrected answer.'

let input = args
if (typeof input === 'string') { try { input = JSON.parse(input) } catch { input = { task: input } } }
const { task, check } = input ?? {}
if (!task || !check) return 'Nothing was run. Pass a task and a check, for example {"task": "Make the date parser accept ISO weeks", "check": "npm test"}. If nothing can check the result, use challenge or cross-check.'
const tries = Math.min(Math.max(Number(input.tries) || 4, 1), 8)

let problems = []
for (let n = 1; n <= tries; n++) {
  const work = await agent(`${n > 1 ? repair : roles.try}\n\nTASK\n${task}\n\nHOW IT WILL BE CHECKED\n${check}\n\n${n > 1 ? `The work so far is in the project files.\n\nPROBLEMS FOUND BY THE CHECK\n${problems.join('\n')}\n\n` : ''}Work directly in the project files. Do not change the check, its tests or its expected results to make it pass. If the check itself is wrong, leave it alone and say so. Finish with a short list of the files you changed.`, { label: `try ${n}`, phase: 'Try' })
  if (!work) { problems = ['The agent stopped before it finished.']; continue }

  // The agent that did the work does not judge it.
  const report = await agent(`You are the inspector. You did not do this work, and you do not fix it. Run the check and report what happened. If it is a command, run it exactly as written and on its own, from the project folder: no extra parts, pipes or redirects, because the user may have allowed only that exact command. If you cannot run it, set ran to false and give the reason as a problem. Also look at what changed: if tests, expected results or the check itself were weakened or skipped, report that as a problem. Do not change any file.\n\nTASK\n${task}\n\nCHECK\n${check}\n\nREPORT FROM THE AGENT THAT DID THE WORK\n${work}`, {
    label: `inspector ${n}`, phase: 'Check', effort: 'low',
    schema: { type: 'object', required: ['ran', 'problems'], properties: { ran: { type: 'boolean', description: 'true if the check really ran' }, problems: { type: 'array', items: { type: 'string' }, description: 'One entry per failure, with the exact message. Empty if everything passed.' } } },
  })
  if (report?.ran && !report.problems.length) return { passed: true, tries: n, work }
  problems = report?.problems?.length ? report.problems : ['The check did not run, so nothing is confirmed.']
  if (report && !report.ran) return { passed: false, tries: n, problems, note: 'The check could not run. Fix that first, because more tries would not help.' }
  log(`Try ${n} of ${tries}: ${problems.length} problem(s) left`)
}
return { passed: false, tries, problems, note: 'The work did not pass. The last version is in the project files. Do not report it as finished.' }
