export const meta = {
  name: 'manager-workers',
  description: 'Produce something that must follow many strict rules. A manager splits the task, three workers do their parts at the same time, and the manager checks everything against the rules. Input: {"task": "the task and all its rules"}',
  whenToUse: 'The output must follow many strict rules that a script cannot check, and the work splits into independent parts. Otherwise use draft-and-fix, which is cheaper. Start it with the Workflow tool, not the Skill tool.',
  phases: [{ title: 'Plan' }, { title: 'Work' }, { title: 'Check and combine' }],
}

const roles = {
  orders: 'You are the manager of three workers. Do not solve the task yourself. Split it into three short assignments labelled WORKER 1, WORKER 2 and WORKER 3. The workers work at the same time and cannot see each other, so make each assignment independent. Pass on any fact they need.',
  report: 'You are worker {n} of 3. The workers work at the same time, so do not wait for the others. Do only the assignment your manager gave to WORKER {n}, and report your findings, including any fact only you know.',
  decide: 'You are the manager. Check the reports from your workers against every rule, then give the complete final answer.',
}

let input = args
if (typeof input === 'string') { try { input = JSON.parse(input) } catch { input = { task: input } } }
const task = input?.task
if (!task) return 'Nothing was run. Pass a task, for example {"task": "Write the release notes. Rules: ..."}'
const noEdits = 'Do not change any file. Give your work as text.'

phase('Plan')
const orders = await agent(`${roles.orders}\n\nTASK\n${task}\n\n${noEdits}`, { label: 'manager: plan', phase: 'Plan' })
if (!orders) return 'Nothing was produced, because the manager did not return a plan. Run it again.'

phase('Work')
const reports = await parallel([1, 2, 3].map(n => () =>
  agent(`${roles.report.replaceAll('{n}', n)}\n\nTASK\n${task}\n\nORDERS\n${orders}\n\n${noEdits}`, { label: `worker ${n}`, phase: 'Work' })))
const missing = [1, 2, 3].filter(n => !reports[n - 1])
if (missing.length) return `Nothing was produced, because no report came back from worker ${missing.join(' and ')}. Run it again.`

phase('Check and combine')
return await agent(`${roles.decide}\n\nTASK\n${task}\n\nORDERS\n${orders}\n\n${reports.map((r, i) => `REPORT ${i + 1}\n${r}`).join('\n\n')}\n\n${noEdits}`, { label: 'manager: final', phase: 'Check and combine' })
