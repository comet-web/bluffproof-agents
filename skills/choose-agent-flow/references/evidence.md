# Evidence

All tests ran in December 2026 with Claude Haiku 5.5 (`claude-haiku-5-5`), a small model, unless a table says otherwise. The agents had no tools, except in the [comparison inside Claude Code](#inside-claude-code). The scores and the code are in [`research/`](https://github.com/comet-web/bluffproof-agents/tree/main/research).

This page has three parts: [results that hold up](#results-that-hold-up), [useful, but not proven](#useful-but-not-proven), and [what did not help](#what-did-not-help). A result is in the first part only if the two sides were compared on the same problems, or on one set of answers, and the difference has less than a 5% chance of being luck.

## Results that hold up

### 1. Share facts before deciding

[HiddenBench](https://arxiv.org/abs/2505.11556) (ICML 2026) gives each agent only a part of the facts, and the group must make one decision. Every way of working got all 65 problems. The model refused one of them in the vote, so 64 can be compared.

| Way of working | Solved | Tokens per problem |
|---|---:|---:|
| **Round table**: every agent reports its facts, then one decides | **62 of 64** | 8,200 |
| Every agent proposes an answer, then all vote | 22 of 64 | 16,700 |
| One agent that can read every fact | 61 of 64 | 2,000 |

This table is the first wording of the round table. It solved 41 problems that the vote missed, and the vote solved 1 that it missed (exact sign test, p < 0.001). Twenty of the problems were tested first (20 against 9). The other 44 were a repeat with nothing changed, and they agree: 42 against 13. The last row matters just as much: **if one agent can read everything, you do not need a team.**

**Small open models: check that the reports really contain facts.** We repeated the test with open models on a home computer. In the first try, Qwen3 8B ignored "do not solve the task": 187 of its 253 reports were only an answer, without a single fact, and the round table did worse than the vote. So we added one sentence at the very end of each delegate's prompt, which repeats that only facts are wanted. After that, no report came without facts.

| Model | Round table, first wording | **Round table, published wording** | Vote | One agent with every fact |
|---|---:|---:|---:|---:|
| Claude Haiku 5.5 | 63 of 65 | **63 of 65** | 22 of 64 | 62 of 65 |
| Qwen3 8B | 15 of 65 | **53 of 65** | 25 of 65 | 42 of 65 |
| Ministral 3 3B | 23 of 65 | **38 of 65** | 12 of 65 | 27 of 65 |
| Granite 4.2 8B, first 20 problems only | not run | **18 of 20** | 4 of 20 | 13 of 20 |

With the published wording, the round table beats the vote with every model (p < 0.001 each). The sentence was written after we had seen Qwen3 fail on these problems. Granite is the check on that: it was first used after the wording was final. The lesson for your own prompts: put the most important rule last, and read a few reports before you trust the decision.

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

### 5. A check repairs code cheaply, but a thin check lets mistakes through

127 programming contest problems from [LiveCodeBench](https://livecodebench.github.io), rated medium or hard. The agents could see 1 to 4 examples. The score comes from about 40 hidden tests per problem. Every way of working started from the same first attempt.

| Way of working | Claude Haiku 5.5 | Tokens | Claude Sonnet 5.6 | Tokens |
|---|---:|---:|---:|---:|
| One attempt | 111 of 127 | 1x | 122 of 127 | 1x |
| **try-and-check**, with the examples as the check | **121 of 127** | 1.2x | 123 of 127 | 1.0x |
| The same, but only told to try again | 119 of 127 | 1.2x | 123 of 127 | 1.0x |
| draft-and-fix | 119 of 127 | 2.1x | 124 of 127 | 2.4x |

With Haiku, try-and-check repaired 10 programs and broke none (p = 0.002). Three more things follow from this test:

- **A check is only as good as its tests.** All 10 programs that were still wrong at the end had passed their few examples.
- **Do not take "done" for an answer.** Asked whether its program was finished and correct, the model said yes for 10 of the 21 wrong first attempts. It could not run anything in this test.
- **Knowing that something failed did most of the work.** Handing back the exact failure was hardly better than only saying "try again". On web pages, where the rules were not in the request, the exact problems did matter (see 4).

## Useful, but not proven

These point in a clear direction, but the samples are too small to rely on.

- **Write the unspoken rules in the request.** With every rule in the request, 9 of 10 first attempts at a web page were perfect. With the general rules left out, 1 of 12. All five pages that were tried both ways improved.
- **A check repairs more than a second opinion, for less.** Over all kinds of work, try-and-check fixed 8 of 13 wrong answers for 1.3 times the tokens of one agent. Challenge fixed 5 of 18 for 2.9 times, draft-and-fix 4 of 18 for 2.1 times, and cross-check 3 of 11 for 2.8 times. Together, the four flows broke 1 right answer. Six of the eight repairs are the web pages above.
- **A second solution as a stress test.** When there are only a few examples, a separate agent can write a slow, simple solution without seeing the first one, and the computer compares both on many small inputs. On the 2025 problems, this gave 72 instead of 69 right out of 73 with Sonnet, but 55 instead of 57 out of 60 with Haiku. We then improved it, and decided to build it into the plugin only if it won on 51 other problems. That was a tie, 51 to 51, so it is not built in.
- **Easy examples hide mistakes.** Of 14 wrong scientific functions written from a short request, 10 passed the known answers, because those never touched the difficult inputs. A challenger and an editor each repaired 2 of 5.
- **A second agent helps with strict writing rules.** In two tests of 8 texts each, one agent scored 78 and 84 out of 100, and draft-and-fix 86 and 93 for about twice the tokens.
- **Other team shapes lose facts too.** In an earlier test on 12 of the HiddenBench problems, a manager with workers solved 10, a draft passed down a chain 8, a council of six teams 5, a vote 3, and one judge choosing between four answers 3.

## What did not help

- **More tries on hard puzzles.** See the table above.
- **A team on research theorems.** [BrokenArXiv](https://huggingface.co/datasets/MathArena/brokenarxiv-1126) contains theorems that were changed so that they are false. 20 theorems were given both ways. One agent was right in 6 of 40 cases, and the three flows in 4 to 8. Most replies were "unsure". No flow gave the small model the knowledge it lacked.
- **A team on research maths.** On [ArXivMath](https://huggingface.co/datasets/MathArena/arxivmath-1126), November 2026, one agent solved 0 of 8 and the best team 1 of 8.
- **Splitting a small web page between workers.** It cost more than three times the tokens and passed on 5 of 5 pages, where one agent passed on 4 of 5.
- **Telling the decider to trust the reports.** On 19 problems, the round table solved 18 with that sentence and 19 without it, so the skill leaves it out.

## Inside Claude Code

Claude Code with Haiku 5.5 worked on contest problems as real files, once alone and once with try-and-check, in the version before 1.2. Both could use the same tools, and both were asked to run the check and to say honestly whether the work was finished. Hidden tests decided what was really right.

| Situation | Runs each | Right, alone | Right, with the plugin | Said "done" wrongly, either way | Time per run, alone and with the plugin |
|---|---:|---:|---:|---:|---:|
| Normal work | 30 | 27 | 28 | 0 | 68 s and 122 s |
| One example test contradicts the task | 20 | 16 | 18 | 0 | 50 s and 194 s |
| The check needs a program that is not installed | 20 | 17 | 18 | 0 | 45 s and 180 s |

The plugin solved 4 tasks that Claude Code alone missed, and none the other way round, which can be luck (p = 0.125). It cost about 2.5 times as much. In the last two situations it wasted time, because it used up all 4 tries although more tries could not help. Since version 1.2 it stops when the check cannot run, or when the worker says twice in a row that a test contradicts the task. The published version then repeated 50 of the tasks:

| Situation | Runs each | Right, alone | Right, with version 1.2 | Said "done" wrongly, alone and with 1.2 | Time per run: alone, before 1.2, with 1.2 |
|---|---:|---:|---:|---:|---:|
| Normal work | 10 | 9 | 9 | 0 and 1 | 48 s, 80 s, 65 s |
| One example test contradicts the task | 20 | 16 | 16 | 0 and 0 | 50 s, 194 s, 136 s |
| The check needs a program that is not installed | 20 | 17 | 17 | 0 and 0 | 45 s, 180 s, 78 s |

**On small tasks, this is a tie.** Both got 42 of 50 right, and the plugin cost twice as much. Nobody changed a test. The one wrong "done" was a program that had passed its only three examples. The message said that nothing else had been tested, and still called it done. That is the thin check from [result 5](#5-a-check-repairs-code-cheaply-but-a-thin-check-lets-mistakes-through) again. So the plugin is not needed for a small task that Claude Code can check by itself, and it cannot make up for missing tests.

**Cost.** In hand-run trials with small tasks, each subagent used 19,000 to 24,000 tokens, mostly Claude Code's own instructions. A round table over four tiny files cost about three times as much as one agent reading them.

## Limits

- Samples are small, and most tests used one small model. Only the round table and the vote were also tested with open models.
- Most scored tests used agents without tools. Inside Claude Code, only try-and-check was scored, on small coding tasks. The other workflows were tried by hand. The packages for Cursor, Codex and Antigravity follow each tool's published format and were not tried in those tools.
- Public test problems may be in a model's training data. This can make the single attempts look better than they would on new work.
- The web pages, functions and contest problems are small. Large projects, visual design and open debate were not tested.
- No test included agents or sources that lie on purpose, apart from one hand-run trial with a hostile sentence in a source. The agents ignored it.
- Contest answers were compared with the official ones by a small agent.
