# Instructions for agents

## Here to plan how agents should do a task?

Read and follow [`skills/choose-agent-flow/SKILL.md`](skills/choose-agent-flow/SKILL.md). It is short. Then open only what you need from the `references` folder next to it:

- `playbooks.md`: websites, code, bugs, scientific tools, hard maths, data, migrations, security, research
- `prompts.md`: the exact instruction for every step of every flow
- `evidence.md`: test results, sample sizes and limits
- `game-theory.md`: why the rules work

## Here to use this in a project?

| You need | Use |
|---|---|
| A skill for Codex, Cursor or Antigravity | Copy `skills/choose-agent-flow/` to `.agents/skills/` in the project, or to `~/.agents/skills/` for every project |
| A skill for Claude Code | Copy it to `.claude/skills/`, or install the plugin below |
| A Claude Code plugin | `/plugin marketplace add comet-web/bluffproof-agents`, then `/plugin install bluffproof@bluffproof` |
| A Codex plugin | `codex plugin marketplace add comet-web/bluffproof-agents`, then install it from `/plugins` |
| A Cursor plugin | **Customize**, then **From GitHub Repository** |
| An Antigravity plugin | `agy plugin install https://github.com/comet-web/bluffproof-agents` |
| JavaScript or TypeScript | `npm install github:comet-web/bluffproof-agents`, then `import { runFlow, flows } from 'bluffproof-agents'`. Types are in `index.d.ts`. |
| Another language | Read `flows/*.json` and follow the rules below |

To run a flow file yourself:

1. Run the steps in order. Wait for every agent in a step before starting the next.
2. A step runs `count` agents at the same time (default 1). With `"per": "source"`, it runs one agent per source, and each agent sees only its own source.
3. Each prompt is the `role`, then the task, then the output of the steps listed in `sees`. Replace `{n}` with the agent's number and `{count}` with the number of agents.
4. In flows without a `per` step, give every agent all the sources.
5. A step with `"until": "check"` runs one agent, then your own check. If there are problems, run it again with the `repair` text, the last answer and the exact problems, up to `tries` times. If nothing passes, say so. If an agent runs the check for you, a pass needs the command, its exit code and its output.
6. If an agent returns nothing, stop. Do not decide with missing facts.
7. The output of the last step is the answer.

## Here to change this repository?

- `flows/*.json` is the source of the instructions. The same text is in `workflows/*.js`, because workflow scripts cannot load files. They are quoted in `references/prompts.md` too. `npm test` fails if any of them differ.
- If you change an instruction, score it again before you claim it works. The commands are in `research/README.md`.
- Keep the library free of dependencies.
- State sample sizes next to results, and keep results that disagree.
- Do not commit `research/data/`. It holds benchmark questions, and published copies end up in AI training data.
- Every tool reads its own manifest: `.claude-plugin/`, `.cursor-plugin/`, `.antigravity-plugin/`, `.agents/plugins/` and `plugin.json` (Codex and the open Agent Plugins format). They all use the same `skills/` folder. Raise the version in all of them and in `package.json`. `npm test` fails if they differ.
- The animations in `images/` are drawn by `images/source/make.mjs`. The one with the 20 cards reads the saved scores.

Before committing:

```
npm test
claude plugin validate .
```
