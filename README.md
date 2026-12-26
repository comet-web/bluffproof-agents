# Bluffproof Agents

**Your AI agent says it's done. Click around. It was bluffing.**

![An agent plays a card that says Done. The check turns it over and finds three problems. After the fix, every check passes.](images/bluff.gif)

Bluffproof Agents is a free plugin that **makes AI agents prove their work**, for Claude Code, Cursor, Codex and Antigravity. Tell it what you are working on. It tells you what should judge the result, whether one agent or a team of subagents should do the work, and what your request forgot to mention. Then it runs that multi-agent workflow for you.

In a [public test](#does-it-work), agents that voted solved 22 of 64 problems. When the same agents shared their facts first, they solved 62.

The idea comes from game theory. Agents that are judged by an opinion learn to sound right, so change the game: **let a real check decide, and only a right answer can win.**

## Ask before you build

![A question about broken dark mode, and the plan that came back: a judge, a flow and a line to add to the request. Shortened from a real answer.](images/ask.gif)

It works for a website, a bug, a scientific tool, a hard proof, a migration or a pile of documents:

```
/choose-agent-flow I am building a booking website with three pages
/choose-agent-flow My plan is 10 subagents that vote on a proof. Good idea?
/choose-agent-flow How many agents do I need to migrate 40 React components?
```

In Claude Code the command is `/bluffproof:choose-agent-flow`, and in Codex it is `$choose-agent-flow`. The skill can also load by itself when you talk about subagents or agent teams.

## Install

### Claude Code

```
/plugin marketplace add comet-web/bluffproof-agents
/plugin install bluffproof@bluffproof
```

### Codex

```
codex plugin marketplace add comet-web/bluffproof-agents
```

Then open `/plugins` in Codex and install **Bluffproof Agents**.

### Cursor

Open **Customize**, choose **From GitHub Repository**, paste `https://github.com/comet-web/bluffproof-agents`, and install **bluffproof**.

### Antigravity

```
agy plugin install https://github.com/comet-web/bluffproof-agents
```

Without the command line tool, clone this repository into `~/.gemini/config/plugins/bluffproof`.

### Any of them, with one command

```
npx skills add comet-web/bluffproof-agents
```

Or copy the folder [`skills/choose-agent-flow`](skills/choose-agent-flow) to `.agents/skills/` in your project. Codex, Cursor and Antigravity all read that folder. For Claude Code, use `.claude/skills/`.

The skill was tested in Claude Code. The other packages follow each tool's published format. If a step does not work for you, please [open an issue](https://github.com/comet-web/bluffproof-agents/issues).

## Which workflow fits my work?

| You are... | What judges the result | Workflow |
|---|---|---|
| Building a website or app | A real browser and your tests | **try-and-check** |
| Fixing a bug | A test that fails because of the bug | **try-and-check** |
| Writing a scientific tool | Known answers, then an opponent who hunts for bad inputs | **try-and-check**, then **challenge** |
| Attacking an extremely hard maths problem | A proof checker or a computer search, as far as possible | **try-and-check**, then **challenge**, with a strong model |
| Calculating something nobody can check | A second agent that cannot see the first | **cross-check** |
| Deciding from more documents than one agent can read | All the facts, collected before anyone gives an opinion | **round-table** |
| Reviewing security or a design | A concrete case that breaks it | **challenge** |
| Writing under many strict rules | A second agent that checks every rule | **draft-and-fix** |
| Splitting a big job into independent parts | Tests on the combined result | **manager-workers** |
| Doing anything one agent can handle | | **One agent** |

The [playbooks](skills/choose-agent-flow/references/playbooks.md) explain each kind of work, including what usually goes wrong.

## Does it work?

![64 problems, dealt as cards. Agents that vote solve 22. The same agents, sharing their facts first, solve 62.](images/showdown.gif)

| What was compared | Result |
|---|---|
| Each agent knows only a part of the facts: share them first, or vote? | Sharing first solved **62 of 64** problems. Voting solved **22 of 64**. |
| A puzzle is too hard for a small model: what helps? | A stronger model solved **16 of 20**. The small one solved **7 of 20**, and more tries did not help. |
| Two agents solve a problem without seeing each other: can you trust it when they agree? | When they agreed, **26 of 27** answers were right. When they differed, **1 of 5**. |
| A small model writes a program for a contest problem: does a check help? | **121 of 127** were right with a check and repairs, and **111 of 127** without. Nothing that worked was broken. |
| A small web page fails a browser check: who can fix it? | With the browser's exact problems handed back, **6 of 6** were fixed. With a second agent's opinion, **0 of 6**, because that agent did not know the missing rules either. |

Sharing facts first also won with three open models on a home computer: 53 against 25 of 65 problems with Qwen3 8B, 38 against 12 of 65 with Ministral 3 3B, and 18 against 4 of 20 with Granite 4.2 8B.

Each comparison used the same problems on both sides, except the one about agreement, which looks at one set of answers. Each result has less than a 5% chance of being luck. Still, these are small tests, mostly with one small model (Claude Haiku 5.5), and no setup can promise a right answer. The [evidence page](skills/choose-agent-flow/references/evidence.md) has the details, the limits and the ideas that did not work. All scores are in [`research/`](research).

## Run a workflow directly

In Claude Code, each workflow is a command:

```
/bluffproof:try-and-check {"task": "Make the date parser accept ISO weeks", "check": "npm test", "protect": ["test/date.test.js"]}
/bluffproof:challenge {"task": "Prove that ...", "work": "notes/proof.md"}
/bluffproof:cross-check {"task": "How much steel does this beam need? ..."}
/bluffproof:round-table {"task": "Which vendor should we pick?", "sources": ["notes/a.md", "notes/b.md"]}
/bluffproof:draft-and-fix {"task": "Write the release notes. Rules: ..."}
/bluffproof:manager-workers {"task": "Write the migration guide. Rules: ..."}
```

Only try-and-check changes files in your project. Its inspector runs your check command exactly as you wrote it, so allow that command in Claude Code. If the commands are missing, turn on **Dynamic workflows** in `/config`.

### What counts as proof

- **No exit code, no pass.** The inspector must hand over the command it ran, its exit code and the last lines it printed. You get them with the result. If your check is not a command, such as looking at a page, it must describe what it saw instead.
- **Hands off the tests.** List your test files in `protect`, and `package.json` too if the check is an npm script that nobody should touch. They are fingerprinted before the work starts, and if one of them changes, the work cannot pass. This takes one extra small agent, and it uses `git hash-object`, so allow that command too.

The workflow script enforces both rules, so they do not depend on an agent following an instruction. It also stops early when more tries cannot help: when the inspector reports that the check could not run, or when the worker says twice in a row that a test contradicts the task. Neither ever counts as a pass, and you get the reason.

The inspector is still an agent that reports what it saw, so run the check once yourself before anything important. In the [JavaScript library](#use-it-from-javascript-with-any-model), your own code runs the check and no agent is involved.

### Limits on cost

`try-and-check` stops after 4 tries (`"tries"`, at most 8). `round-table` uses at most 12 reporting agents, and shares longer lists of sources between them (`"agents"`). Add `"reporters": "haiku"` to let a cheaper model do the reading.

### Other tools

In Cursor, Codex and Antigravity, ask for the workflow by name, for example "use the round-table workflow with subagents". The skill has the exact instructions for every step.

## Use it from JavaScript, with any model

```
npm install github:comet-web/bluffproof-agents
```

```js
import { runFlow } from 'bluffproof-agents'

const { answer, passed } = await runFlow('try-and-check', {
  task: 'Write a function that ...',
  ask: async ({ prompt }) => callYourModel(prompt),   // returns the model's text
  check: async answer => runYourTests(answer),        // returns a list of problems, empty if it passed
  maxCalls: 6                                         // optional: never make more agent calls than this
})
```

If nothing passes, `passed` is false and `answer` is the attempt with the fewest problems. There are no dependencies. [`examples/claude-cli.mjs`](examples/claude-cli.mjs) runs as it is if you have Claude Code, and [`examples/ollama.mjs`](examples/ollama.mjs) uses a local model.

For any other language, each workflow is a short JSON file in [`flows/`](flows): the steps, how many agents run each one, what they see, and the exact instructions.

## Common questions

### Why does my AI agent say it is done when the work is broken?

Because it judges its own work. In our test, a model that could not run its program called 10 of 21 wrong ones finished and correct. Let something else decide: a test, a browser, or a separate agent that runs the check. Also keep the tests off-limits to the agent that has to pass them, and give the check enough of them. All 10 programs that were still wrong after try-and-check had passed the few examples they were checked with.

### Should I use one agent or multiple subagents?

Start with one agent and a real check. One agent that could read every fact solved 61 of the 64 problems, about as many as the round table, for a quarter of the tokens. Use a team when no single agent can read everything, when nothing can check the result and a mistake would be costly, or when the work splits into independent parts.

### Do I need this for small coding tasks?

Usually not. We gave Claude Code 50 small coding tasks, with and without this plugin. It got 42 right both ways, and the plugin took twice as long. Once, the plugin even called a wrong program done, because the program had passed the only three examples there were. The plugin is worth its price when the facts are spread over more sources than one agent can read, or when you want the proof from someone other than the agent that did the work.

### Why does my agent team ignore a fact that one agent found?

Usually because the decider gets facts mixed with opinions, and drops the odd one out. Collect the facts first, without any answers, and decide afterwards.

### Do voting, debate or best-of-N help?

Voting helps only if agents are usually right and make different mistakes, and copies of one model often share theirs. Trying several times helps when a real check picks the winner. Open debate was not tested here.

### How much does a team of agents cost?

In Claude Code, each subagent used roughly 20,000 tokens even on a tiny task. A round table over four tiny files cost about three times as much as one agent reading them.

### Does it work with local models, such as Ollama?

The JavaScript library works with any model you can call. [`examples/ollama.mjs`](examples/ollama.mjs) shows one local model with a real check. That is the best place to start, because a round table starts many agents, which is slow on one graphics card. The example was tested with a stand-in server, not yet with a real Ollama model, so [reports are welcome](https://github.com/comet-web/bluffproof-agents/issues).

### Why is this not an MCP server?

Nothing here needs a live connection. A skill gives the agent the judgement, a workflow runs the steps, and neither needs a server or an API key.

## Learn more

- [The game theory behind it](skills/choose-agent-flow/references/game-theory.md): each idea, the rule it gives for agents, and whether it was tested here
- [How it was tested](research): code, scores and method
- [Instructions for agents](AGENTS.md) and [llms.txt](llms.txt)

## Contributing

Results from other models and real projects are the most useful contribution, including results that disagree with these. Start with [AGENTS.md](AGENTS.md).

## Licence

[MIT](LICENSE)
