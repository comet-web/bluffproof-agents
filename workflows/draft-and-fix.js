export const meta = {
  name: 'draft-and-fix',
  description: 'Produce something that must follow many strict rules. One subagent drafts, a second checks every rule and fixes the draft. Input: {"task": "the task and all its rules"}',
  whenToUse: 'The output must follow many strict rules that a script cannot check. If a test or linter can check them, use that instead. Start it with the Workflow tool, not the Skill tool.',
  phases: [{ title: 'Draft' }, { title: 'Fix' }],
}

const roles = {
  draft: 'You are the writer. Produce a complete first answer that follows every rule.',
  fix: 'You are the editor. Check the draft against every rule, one rule at a time, and count exactly instead of estimating. Fix every mistake and give the complete corrected answer.',
}

let input = args
if (typeof input === 'string') { try { input = JSON.parse(input) } catch { input = { task: input } } }
const task = input?.task
if (!task) return 'Nothing was run. Pass a task, for example {"task": "Write the release notes. Rules: ..."}'
const noEdits = 'Do not change any file. Give your work as text.'

phase('Draft')
const draft = await agent(`${roles.draft}\n\nTASK\n${task}\n\n${noEdits}`, { label: 'writer', phase: 'Draft' })
if (!draft) return 'Nothing was produced, because the writer returned nothing. Run it again.'

phase('Fix')
return (await agent(`${roles.fix}\n\nTASK\n${task}\n\nDRAFT\n${draft}\n\n${noEdits}`, { label: 'editor', phase: 'Fix' })) ?? `The editor returned nothing, so this draft is unchecked:\n\n${draft}`
