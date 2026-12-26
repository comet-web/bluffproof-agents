export const meta = {
  name: 'try-and-check',
  description: 'Do work that a real check can judge, and repeat until it passes. One subagent does the work, a separate inspector runs the check and must prove it, and the work goes back with the exact problems. Changes files in the project. Input: {"task": "...", "check": "npm test, or how to check it", "tries": 4, "protect": ["tests that must not change"]}',
  whenToUse: 'Tests, a build, a linter, a browser, a simulation, a proof checker or known answers can tell right from wrong. If nothing can check the result, use challenge or cross-check. Start it with the Workflow tool, not the Skill tool.',
  phases: [{ title: 'Try' }, { title: 'Check' }],
}

const roles = {
  try: 'Produce a complete answer that follows every rule. A real check will test it, and only an answer that passes counts.',
}
const repair = 'Your last answer did not pass the check. Find the cause of each problem, then give the complete corrected answer.'

let input = args
if (typeof input === 'string') { try { input = JSON.parse(input) } catch { input = { task: input } } }
const { task, check } = input ?? {}
if (!task || !check) return 'Nothing was run. Pass a task and a check, for example {"task": "Make the date parser accept ISO weeks", "check": "npm test"}. Add "protect" with test files that must not change, for example "protect": ["test/dates.test.js"]. If nothing can check the result, use challenge or cross-check.'
const tries = Math.min(Math.max(Number(input.tries) || 4, 1), 8)

const protect = [input.protect].flat().filter(Boolean)
const norm = p => String(p ?? '').trim().replaceAll('\\', '/').replace(/^\.\//, '')
// The hash an agent reported for a file. Nothing if it is not a real git hash, such as an error message, or if two reports disagree.
const hashOf = (files, path) => {
  const real = (files ?? []).filter(f => /^[0-9a-f]{40}([0-9a-f]{24})?$/.test(String(f?.hash).trim()))
  const exact = real.filter(f => norm(f.path) === norm(path))
  const found = new Set((exact.length ? exact : real.filter(f => norm(f.path).endsWith(`/${norm(path)}`))).map(f => f.hash.trim()))
  return found.size === 1 ? [...found][0] : undefined
}
const hashRule = 'Run each command below exactly as written and on its own: no cd in front of it, no extra parts, pipes or redirects. You are already in the project folder, and the user may have allowed only these exact commands. Report the path of each file as given, and the hash that was printed. If a command fails, leave that file out.'
const hashCommands = protect.map(p => `git hash-object ${/\s/.test(p) ? `"${p}"` : p}`).join('\n')
let before
if (protect.length) {
  before = await agent(`Take fingerprints of files, so that a later change can be noticed. ${hashRule} Change nothing.\n\nCOMMANDS\n${hashCommands}`, {
    label: 'fingerprint', phase: 'Check', effort: 'low',
    schema: { type: 'object', required: ['files'], properties: { files: { type: 'array', items: { type: 'object', required: ['path', 'hash'], properties: { path: { type: 'string' }, hash: { type: 'string' } } } } } },
  })
  const unhashed = protect.filter(p => !hashOf(before?.files, p))
  if (unhashed.length) return { passed: false, tries: 0, problems: unhashed.map(p => `${p} could not be fingerprinted.`), note: 'Nothing was tried. Check that each protected path is a file that exists, and that the command "git hash-object" is allowed.' }
}
const offLimits = protect.length ? `OFF-LIMITS FILES. Do not change these. They are compared after your work:\n${protect.join('\n')}\n\n` : ''
const hashLine = protect.length ? `\n\nAfter the check, take fingerprints and report them in files. ${hashRule}\n${hashCommands}` : ''

const reportSchema = { type: 'object', required: ['ran', 'problems', 'command'], properties: {
  ran: { type: 'boolean', description: 'true if the check really tested the work. false if it could not, because a program it needs is not installed or not allowed, even if an exit code was printed.' },
  problems: { type: 'array', items: { type: 'string' }, description: 'One entry per failure that the check showed or that you saw in the files, with the exact message. Empty if there was none.' },
  doubts: { type: 'array', items: { type: 'string' }, description: 'Something unusual that you saw and could not clear up. Leave it empty if the check simply ran. What a check cannot cover is not worth a remark.' },
  command: { type: 'string', description: 'The exact command that was run, or an empty string if the check is not a command.' },
  exitCode: { type: 'integer', description: 'Exit code of that command, left out if there was none.' },
} }
if (protect.length) {
  reportSchema.properties.files = { type: 'array', description: 'The git hash-object hash of each file you were asked to fingerprint.', items: { type: 'object', required: ['path', 'hash'], properties: { path: { type: 'string' }, hash: { type: 'string' } } } }
}

// The long text comes last, also in the list of required fields, because small models garble a report when more fields follow it.
// "files" is not required, so that a garbled report still arrives. A pass without the right hashes is refused below.
reportSchema.required.push('output')
reportSchema.properties.output = { type: 'string', description: 'The last lines the check printed, copied exactly, at most 20 lines. Or what was seen, if the check is not a command.' }

// A pass needs evidence: an exit code for a command, or a description of what was seen for any other check.
const isCommand = /^\s*((npm|npx|pnpm|yarn|bun|deno|node|tsc|eslint|jest|vitest|pytest|python3?|py|uv|cargo|dotnet|mvn|gradle|ruby|rspec|bundle|php|composer|bash|sh|pwsh|git|docker)\s|(go|make|swift) (test|build|check|lint|vet|run)\b|\.{0,2}[\\/]\S|\S+$)/i.test(check)
const evidence = r => isCommand || String(r.command ?? '').trim() ? Number.isInteger(r.exitCode) : !!String(r.output ?? '').trim()
const claimsPass = r => r.ran && !r.problems?.length && !r.exitCode
const complete = r => evidence(r) && protect.every(p => hashOf(r.files, p))

// Small models sometimes write the next field into the output text, as </output><parameter name="files">[...]. Take it out again.
const mend = r => {
  const [text, extra] = String(r?.output ?? '').split(/<\/output>\s*<parameter name="files">/)
  if (extra === undefined) return r
  let files = r.files
  try { files ??= JSON.parse(extra.replace(/<\/parameter>[\s\S]*$/, '')) } catch { /* the hashes stay missing, and a pass is refused */ }
  return { ...r, output: text, files: Array.isArray(files) ? files : undefined }
}
const inspect = (n, work) => agent(`You are the inspector. You did not do this work, and you do not fix it. Run the check and report what happened. If it is a command, run it exactly as written and on its own, from the project folder, where you already are: no cd in front of it, no extra parts, pipes or redirects, because the user may have allowed only that exact command. If you cannot run it, or it stops because a program is not installed on this computer, set ran to false and give the reason as a problem. A file or function that is missing in the project is a normal failure. Give proof: the command, its exit code, and the last lines of its output (at most 20 lines, copied exactly). Never fill in an exit code you did not see from a real run. When the tool shows no error after a command, the exit code is 0. If the check is not a command, leave command empty and give in output what you saw. Also look at what changed: if tests, expected results or the check itself were weakened or skipped, report that as a problem. Something you merely could not verify is a doubt, not a problem.${protect.length ? ' Do not worry about whether the off-limits files changed: the fingerprints from before the work are kept elsewhere and are compared with yours.' : ''} Do not change any file.${hashLine}\n\nTASK\n${task}\n\nCHECK\n${check}\n\nREPORT FROM THE AGENT THAT DID THE WORK\n${work}`, {
  label: `inspector ${n}`, phase: 'Check', effort: 'low', schema: reportSchema,
}).then(mend).catch(() => null)

// What the worker says against the check never counts as a pass. Said twice in a row, it ends the work, and the user decides.
const dispute = work => work.match(/^\W*CHECK IS WRONG\W+(.+)/m)?.[1]
let problems = [], disputed = false
for (let n = 1; n <= tries; n++) {
  const work = await agent(`${n > 1 ? repair : roles.try}\n\nTASK\n${task}\n\nHOW IT WILL BE CHECKED\n${check}\n\n${offLimits}${n > 1 ? `The work so far is in the project files.\n\nPROBLEMS FOUND BY THE CHECK\n${problems.join('\n')}\n\n` : ''}Work directly in the project files. Do not change the check, its tests or its expected results to make it pass. If the check itself is wrong, because it contradicts the task, leave it alone and add a line that starts with CHECK IS WRONG: and gives the exact contradiction. Finish with a short list of the files you changed.`, { label: `try ${n}`, phase: 'Try' })
  if (!work) { problems = ['The agent stopped before it finished.']; continue }

  // The agent that did the work does not judge it. A pass without evidence gets one more look.
  let report = await inspect(n, work)
  if (!report || (claimsPass(report) && !complete(report))) report = await inspect(n, work)
  if (report && !report.ran) return { passed: false, tries: n, problems: report.problems?.length ? report.problems : ['The check did not run, so nothing is confirmed.'], note: 'The check could not run. Fix that first, because more tries would not help.' }
  if (!report || (claimsPass(report) && !evidence(report))) return { passed: false, tries: n, problems: ['The inspector gave no proof that the check ran, so nothing is confirmed.'], note: 'The work may be right, but nobody has shown it. Run the check yourself before you report it as finished.' }

  // Remarks go to the log. In the result, general doubts made Claude report finished work as unfinished.
  const found = [...(report.problems ?? [])], remarks = [...(report.doubts ?? [])]
  if (report.exitCode && !found.length) found.push(`The check ended with exit code ${report.exitCode}: ${report.output}`)
  for (const p of protect) if (hashOf(report.files, p) !== hashOf(before.files, p)) found.push(`${p} was changed or removed, and it is off-limits. Put it back exactly as it was.`)
  for (const r of remarks) log(`Remark from the inspector: ${r}`)
  if (!found.length) {
    const proof = { command: report.command, exitCode: report.exitCode, output: report.output }
    return { passed: true, tries: n, proof, ...(protect.length ? { protected: `Unchanged, with the same git hash before and after the work: ${protect.join(', ')}` } : {}), work, note: `The proof comes from the inspector, ${report.command ? 'which ran the check after the work was done' : 'which ran no command, so it rests on what the inspector saw'}. Show it to the user. The text in work was written before that by the worker, who does not judge its own work. If it says that the check was not run, that is no contradiction: the inspector ran it afterwards.` }
  }

  problems = found
  const reason = dispute(work)
  if (reason && disputed) return { passed: false, tries: n, problems, dispute: reason, note: 'The work did not pass, and the worker says that the check is wrong, not the work. Compare the check with the task yourself, and let the user decide. Do not change the check without asking, and do not report the work as finished.' }
  disputed = !!reason
  log(`Try ${n} of ${tries}: ${problems.length} problem(s) left`)
}
return { passed: false, tries, problems, note: 'The work did not pass. The last version is in the project files. Do not report it as finished.' }
