---
name: choose-agent-flow
description: Read this before you start subagents or give any advice about using them. It holds test results and ready-made instructions that you cannot know from general knowledge: which multi-agent flow fits a task, when one agent is better, what should judge the result, and when to use a stronger model instead of more agents. Use it when the user mentions subagents, several agents, an agent team, voting, debate, a council, reviewers, orchestration or how many agents to use, or asks how to set up agents so the result can be trusted. It covers websites and apps, code, scientific tools, extremely hard maths and proofs, bugs, data analysis, migrations, security reviews and research across many documents. Also use it when agents agree on wrong answers, ignore facts, approve their own work, weaken tests, cost too much, or do worse than one agent.
license: MIT
compatibility: Works in Claude Code, Cursor, Codex, Antigravity and any other agent that can start subagents. The ready-made commands need Claude Code with dynamic workflows turned on.
---

# Choose an agent flow

Treat the work as a small game in which every agent does what wins. Agents that are judged by an opinion learn to sound right. So set the game up so that only a right answer can win: first find the judge, then pick the flow.

## 1. Find a judge that is not an opinion

Look for tests, a compiler, a real browser, a simulation, a proof checker, known answers, or the old behaviour of the system.

If there is none, try to change the task until there is one. This often helps more than adding agents:

- Ask for a program that must reproduce the examples, not only for the answer.
- Write a test that fails because of the bug before anyone fixes it.
- Search small and extreme cases by computer before anyone writes a proof.

Look at how much the check really covers. In a test, all 10 programs that were still wrong after try-and-check had passed the few examples they were checked with. If there are only a few, add cases first: the smallest, the largest, equal values, and cases that a second, slow and simple solution can confirm.

Then write down the rules that nobody has said aloud, such as dark mode, empty input or 5,000 rows. Agents miss what the request leaves out, and so do the agents that review them.

For websites, code, scientific tools, hard maths, data analysis, migrations, security and research, read the matching part of [references/playbooks.md](references/playbooks.md). It says what can judge each kind of work.

## 2. Pick the flow

**First ask whether one agent can read everything.** A few files, or a few dozen pages, are not a reason for several agents. With all the facts, one agent solved 61 of 64 test problems, about as many as a round table (62), for a quarter of the tokens. In that case, recommend one agent and say why, even if the user asked how to organise a team.

**A small coding task with a check that you can run yourself needs no flow either.** Do it, run the check, and show the result. In a test with 50 such tasks, Claude Code alone and try-and-check each got 42 right, and the flow took twice as long.

Otherwise, or when the result needs checking, take the first row that fits.

| Situation | Flow | Agent calls |
|---|---|---|
| The facts are in sources that one agent cannot read together | **round-table**: each agent reports facts, then one decides | One per source, plus 1 |
| The model has already failed several checked tries | **One agent with a stronger model** or more thinking, not a bigger team | 1 |
| A real check can judge the result | **try-and-check**: work, check, hand back the exact problems, repeat | Usually 2 to 4 |
| No check, but a mistake could be shown | **challenge**: an opponent must show a concrete mistake, then the author repairs it | 3 |
| No check, one right answer, and you must know how far to trust it | **cross-check**: two agents solve it unseen, a third settles where they differ | 3 |
| Many strict writing rules that no script can check | **draft-and-fix**: one writes, one checks every rule | 2 |
| Too big for one agent, and it splits into independent parts | **manager-workers**: settle shared names and formats first | 5 |
| Anything else | **One agent**, given everything | 1 |

Prefer a real check to a second opinion wherever one exists. It knows the rules, and it cost less in the tests. Checks and challengers find different mistakes, so flows can follow each other. A good order for work that must not fail is try-and-check, then challenge, then add what the challenger found to the check.

Every extra agent costs tokens. In Claude Code, each subagent used roughly 20,000 tokens even on a tiny task. If the user still wants a team after hearing that, or you cannot ask, do what they asked.

## 3. Run it

**In Claude Code with workflows on**, run one of these:

- `/bluffproof:try-and-check {"task": "...", "check": "npm test", "protect": ["test/a.test.js"]}` changes files in the project. `protect` is optional: if a listed file changes, the work cannot pass. Show the user the proof that comes back: the command, the exit code and the output. If a `dispute` comes back instead, the worker says that the check contradicts the task. Compare the two and let the user decide.
- `/bluffproof:challenge {"task": "...", "work": "optional path of existing work to attack"}`
- `/bluffproof:cross-check {"task": "..."}`
- `/bluffproof:round-table {"task": "...", "sources": ["path/a.md", "path/b.md"]}` uses at most 12 reporting agents. `"agents"` changes that, and `"reporters": "haiku"` gives the reading to a cheaper model.
- `/bluffproof:draft-and-fix {"task": "the task and all its rules"}`
- `/bluffproof:manager-workers {"task": "the task and all its rules"}`

**In any other tool, or without workflows**, start the subagents yourself with the exact instructions in [references/prompts.md](references/prompts.md). Give each subagent everything it needs in its prompt, because it does not see this conversation.

| Tool | How to start subagents |
|---|---|
| Claude Code | The Agent tool. Start the agents of one step in a single message, so that they run at the same time. |
| Cursor | Its subagents. Ask for them to run in parallel within a step. |
| Codex | Its subagents. At most settings, it starts them only when asked, so name the number and the job of each one. |
| Antigravity | `invoke_subagent`. The built-in `self` agent fits most steps. |

If the tool has no subagents, run the steps one after another in fresh conversations. A separate view is what makes a judge useful.

**If the user only wants advice**, answer with four short points: the judge, the flow, the rules to add to the request, and the most likely way it goes wrong.

## Rules for every flow

1. **Whoever does the work does not judge it.** Use a check, or a separate agent. A pass needs proof: the command, its exit code and its output.
2. **The judge is off-limits.** An agent must not change tests or expected results to pass. Look at what changed.
3. **Facts before opinions.** Collect everything that is known before anyone proposes an answer. Otherwise a true fact that only one agent knows gets dropped.
4. **Keep separate attempts separate.** Agents that see each other's answers follow the first one.
5. **Agreement is not proof.** Copies of one model make the same mistakes. A vote cannot fix that, and it cannot combine facts that different agents hold.
6. **The critic carries the burden of proof.** Only a concrete case counts. "Might be a problem" does not.
7. **"Not settled" is a valid answer.** If only a finished answer counts as success, agents will invent one.
8. **Stop at the first pass.** After three or four failures, change something: the method, the model or the question. On hard puzzles, extra tries did not help, and a stronger model solved most of them.

[references/game-theory.md](references/game-theory.md) explains where these rules come from and which of them were tested.

## How sure this is

The numbers come from small tests, mostly with one small model. Read [references/evidence.md](references/evidence.md) before you quote a number or argue against a user's choice.
