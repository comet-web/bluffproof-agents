# Evidence

All tests ran in December 2026 with Claude Haiku 5.5 (`claude-haiku-5-5`), a small model, unless a table says otherwise. The agents had no tools. The scores and the code are in [`research/`](https://github.com/comet-web/bluffproof-agents/tree/main/research).

This page has three parts: [results that hold up](#results-that-hold-up), [useful, but not proven](#useful-but-not-proven), and [what did not help](#what-did-not-help). A result is in the first part only if the two sides were compared on the same problems, or on one set of answers, and the difference has less than a 5% chance of being luck.

## Results that hold up

### 1. Share facts before deciding

[HiddenBench](https://arxiv.org/abs/2505.11556) (ICML 2026) gives each agent a different fact, and the group must make one decision. All three ways of working got the same 20 problems.

| Way of working | Solved | Tokens per problem |
|---|---:|---:|
| **Round table**: every agent reports its facts, then one decides | **20 of 20** | 8,200 |
| Every agent proposes an answer, then all vote | 9 of 20 | 16,700 |
| One agent that can read every fact | 20 of 20 | 1,900 |

The round table solved 11 problems that the vote missed, and the vote solved none that the round table missed (exact sign test, p = 0.001). The last row matters just as much: **if one agent can read everything, you do not need a team.**

The first 10 problems were repeated with a stronger model, Claude Sonnet 5.6. The round table solved 10 of 10 and the vote 6 of 10. That points the same way, but 10 problems are too few to be sure (p = 0.13).

### 2. When a problem is too hard, change the model

20 puzzles from [ARC-AGI-2](https://github.com/arcprize/ARC-AGI-2), solved by writing a program that must reproduce the examples.

| Setup | Solved | List price per puzzle |
|---|---:|---:|
| Small model, one attempt | 7 of 20 | $0.011 |
| Small model, up to 4 tries with a check | 7 of 19 | $0.036 |
| **Stronger model (Claude Sonnet 5.6), one attempt** | **16 of 20** | $0.077 |

The stronger model solved 9 puzzles that the small one missed, and missed none that the small one solved (p = 0.004). One puzzle has no result in the second row, because that run reached its spending limit.

### 3. Agreement between separate agents is a strong sign, not proof

32 university contest problems. Two agents worked on each one without seeing each other. The whole test was then repeated on the same problems.

| The two answers | Right, first run | Right, second run |
|---|---:|---:|
| Agree | 26 of 27 | 27 of 29 |
| Differ (first answer) | 1 of 5 | 2 of 3 |

The first run, which counts every problem once, shows a clear difference (p = 0.001). The two runs use the same problems, so do not add them up as if they were 64 separate ones. On one problem, three separate agents gave the same wrong answer, because all three read the question in the same way.

A check on real examples is a strong sign too. Puzzle programs that reproduced every example were right in 31 of 35 cases. The others were right in 3 of 65.

### 4. Hand back what the check found, not an opinion

Six small web pages, such as a cart, a sortable table and a dialog. The request was short, and a browser clicked, typed and measured. None of the first pages passed every rule.

| What the agent got back | Pages fixed |
|---|---:|
| The browser's exact problems | 6 of 6 |
| A challenger's or an editor's findings | 0 of 6 each |

(p = 0.03.) The pages mostly lacked dark mode and buttons of at least 44 px, which the short request did not mention. The browser check knew those rules, and the reviewing agents did not. So this shows the value of a check that knows the rules. It does not show that reviewers are useless.

## Useful, but not proven

These point in a clear direction, but the samples are too small to rely on.

- **Write the unspoken rules in the request.** With every rule in the request, 9 of 10 first attempts at a web page were perfect. With the general rules left out, 1 of 12. All five pages that were tried both ways improved.
- **A check repairs more than a second opinion, for less.** Over all kinds of work, try-and-check fixed 8 of 13 wrong answers for 1.3 times the tokens of one agent. Challenge fixed 5 of 18 for 2.9 times, draft-and-fix 4 of 18 for 2.1 times, and cross-check 3 of 11 for 2.8 times. Together, the four flows broke 1 right answer. Six of the eight repairs are the web pages above.
- **Easy examples hide mistakes.** Of 14 wrong scientific functions written from a short request, 10 passed the known answers, because those never touched the difficult inputs. A challenger and an editor each repaired 2 of 5.
- **A second agent helps with strict writing rules.** In two tests of 8 texts each, one agent scored 78 and 84 out of 100, and draft-and-fix 86 and 93 for about twice the tokens.
- **Other team shapes lose facts too.** On 12 other HiddenBench problems, a manager with workers solved 10, a draft passed down a chain 8, a council of six teams 5, a vote 3, and one judge choosing between four answers 3.

## What did not help

- **More tries on hard puzzles.** See the table above.
- **A team on research theorems.** [BrokenArXiv](https://huggingface.co/datasets/MathArena/brokenarxiv-1126) contains theorems that were changed so that they are false. 20 theorems were given both ways. One agent was right in 6 of 40 cases, and the three flows in 4 to 8. Most replies were "unsure". No flow gave the small model the knowledge it lacked.
- **A team on research maths.** On [ArXivMath](https://huggingface.co/datasets/MathArena/arxivmath-1126), November 2026, one agent solved 0 of 8 and the best team 1 of 8.
- **Splitting a small web page between workers.** It cost more than three times the tokens and passed on 5 of 5 pages, where one agent passed on 4 of 5.
- **Telling the decider to trust the reports.** On 19 problems, the round table solved 18 with that sentence and 19 without it, so the skill leaves it out.

## Cost inside Claude Code

In hand-run trials with small tasks, each subagent used 19,000 to 24,000 tokens, mostly Claude Code's own instructions. A round table over four tiny files cost about three times as much as one agent reading them.

## Limits

- Samples are small, and most tests used one small model.
- The scored tests used agents without tools. The Claude Code workflows were tried by hand on small tasks, not scored. The packages for Cursor, Codex and Antigravity follow each tool's published format and were not tried in those tools.
- The web pages and functions are small. Large projects, visual design and open debate were not tested.
- No test included agents or sources that lie on purpose, apart from one hand-run trial with a hostile sentence in a source. The agents ignored it.
- Contest answers were compared with the official ones by a small agent.
