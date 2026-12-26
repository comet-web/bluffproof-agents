export const meta = {
  name: 'cross-check',
  description: 'Get one right answer when nothing can check it. Two subagents solve the task without seeing each other, and a third settles the exact point where they differ. Good for calculations, derivations and estimates. Input: {"task": "..."}',
  whenToUse: 'There is one right answer, no test can check it, and a wrong answer is costly. If a test or tool can check it, use try-and-check. Start it with the Workflow tool, not the Skill tool.',
  phases: [{ title: 'Solve separately' }, { title: 'Settle' }],
}

const roles = {
  solve: 'You are solver {n} of {count}. Another solver works on the same task, and you cannot see each other. Solve the task completely on your own.',
  settle: 'Two solvers worked separately. If their answers differ, find the first point where they part, and work that point out yourself from the task. Do not split the difference, and do not prefer the one that sounds more certain. If they agree, test the answer once in a different way. Give the complete final answer.',
}

let input = args
if (typeof input === 'string') { try { input = JSON.parse(input) } catch { input = { task: input } } }
const task = input?.task
if (!task) return 'Nothing was run. Pass a task, for example {"task": "How much steel does this beam need? ..."}'
const rules = 'Do not change any file, and do not leave notes where another agent could read them. Put the complete result in your reply.'

phase('Solve separately')
const answers = await parallel([1, 2].map(n => () => agent(`${roles.solve.replaceAll('{n}', n).replaceAll('{count}', 2)}\n\nTASK\n${task}\n\n${rules}`, { label: `solver ${n}`, phase: 'Solve separately' })))
if (answers.some(a => !a)) return `Only one solver answered, so nothing was cross-checked. Run it again.\n\n${answers.find(Boolean) ?? ''}`

phase('Settle')
const final = await agent(`${roles.settle}\n\nTASK\n${task}\n\n${answers.map((a, i) => `SOLVE ${i + 1}\n${a}`).join('\n\n')}\n\nStart your reply with AGREED or DIFFERED. ${rules}`, { label: 'settle', phase: 'Settle' })
return final ?? `Nothing was settled. These are the two separate answers.\n\n${answers.join('\n\n---\n\n')}`
