# The research

There were two rounds. The first organised agents like governments. The second tested flows based on game theory on real developer work.

- [Round one: agents organised like governments](#round-one-agents-organised-like-governments)
- [Round two: developer work](#round-two-developer-work)
- [The same 20 problems](#the-same-20-problems)
- [Run it yourself](#run-it-yourself)

# Round one: agents organised like governments

What happens if you organise AI agents like a monarchy, a democracy or a commune? This experiment ran seven leadership styles on the same problems, from small puzzles to research benchmarks, and checked every answer against a known solution or fixed rules.

![Seven leadership styles working on the same problem, replayed from a real run](images/seven-styles.gif)

The flows in this repository came out of it. For practical advice, use the [skill](../skills/choose-agent-flow/SKILL.md). This page explains the method and the results.

## The seven styles

| Style | How the agents work | Became |
|---|---|---|
| Autocracy | One ruler decides alone. This is also the single-agent comparison. | `single-agent` |
| Hierarchy | A manager splits the work, three workers report back, the manager decides | `manager-workers` |
| Democracy | Four citizens each propose an answer, then all four vote | |
| Communism | No leader. Four equals improve one shared draft in turn | |
| Free market | Four sellers compete, one buyer picks the best offer | |
| Technocracy | An expert drafts, two auditors check, a chief scientist decides | |
| Council of civilizations | All six styles send their answers, three delegates compare them, a chair merges the best parts | |

Two more flows were designed after the main results: the round table (`round-table`) and the editor (`draft-and-fix`).

## Main experiment

Average score from 0 to 100, on 5 problems per task. Bold is the highest before rounding. Where styles tie, the cheapest is bold.

| Task | Autocracy | Hierarchy | Democracy | Communism | Free market | Technocracy | Council |
|---|---:|---:|---:|---:|---:|---:|---:|
| Planning under limits | 97 | 99 | 99 | 98 | **99** | 97 | 99 |
| Auditing a long list | **100** | 99 | 100 | 100 | 100 | 100 | 100 |
| Combining private facts | 49 | 49 | 51 | 35 | 52 | 91 | **100** |
| Exact reasoning | **93** | 83 | 90 | 87 | 90 | 90 | 93 |
| Writing under strict rules | 81 | **90** | 83 | 89 | 78 | 87 | 90 |
| **Average** | 84 | 84 | 85 | 82 | 84 | 93 | **96** |
| Tokens per problem | 3,641 | 16,467 | 30,383 | 15,002 | 19,305 | 15,366 | 122,653 |

Most of the gap in the averages comes from one task, combining private facts. On the other four tasks the styles are much closer.

## Research benchmarks

Problems were drawn in a fixed random order, not hand-picked.

![Problems solved by each flow on HiddenBench, ArXivMath and ARC-AGI-2](images/frontier.png)

| Benchmark | What it is | Problems used |
|---|---|---:|
| [HiddenBench](https://arxiv.org/abs/2505.11556) | Group decisions where each agent holds different facts. Published at ICML 2026. | 12 of 65 |
| [ArXivMath](https://huggingface.co/datasets/MathArena/arxivmath-1126), November 2026 | Research-level maths questions taken from that month's papers | 8 of 49 |
| [ARC-AGI-2](https://github.com/arcprize/ARC-AGI-2) | Abstract puzzles where the rule must be worked out from a few examples | 8 of 120 |

**HiddenBench: how a team shares facts decides everything.** The round table solved 11 of 12. The council solved 5 with eight times the tokens. In all seven of its misses, true facts reached the council and were set aside, usually as "unverified". One agent given every fact solved all 12.

**ARC-AGI-2: teams had more tries, not better ideas.** Teams solved up to 2 puzzles and the single agent solved none. But every solved puzzle was one of the same two, and lone first attempts also solved those two in 10 of 24 tries.

**ArXivMath: nearly everything failed.** Only 3 of 64 final answers were right. Two were already right in the first draft. In the third, the final agent said it had guessed.

## Can civilizations work together in harmony?

Yes, when they share what they know before anyone proposes an answer. Hierarchy failed when the manager didn't know the workers had facts of their own. Communism lost facts as the draft was passed along. Democracy and the free market pick one complete answer, so nobody combines the facts.

**A tested idea that failed.** The round table's chair was first told that the reports are reliable, and that looked like the reason it worked. A test on 19 new problems showed otherwise: it solved 18 with that sentence and 19 without it. Technocracy solved 7 without the sentence and 10 with it, which may be chance. The published flow leaves the sentence out.

**The published flows** were then scored again through the library. The round table solved 20 of 20 new HiddenBench problems. On 8 new writing problems, draft and fix scored 93, manager with workers 90 and one agent 84.

## How far to trust this

- The samples are small: 5 to 20 problems per test. Differences of a few points, or of one or two problems, may be chance.
- Every agent was `claude-haiku-5-5` without tools, at low effort. ArXivMath and ARC-AGI-2 used high effort. Stronger models may behave differently.
- The benchmark numbers are not comparable with published scores. They use a small sample, one attempt per puzzle where ARC allows two, only smaller ARC puzzles with one test grid, and only maths questions with short answers.
- One HiddenBench problem was dropped from the 20 in the trust test, because the model's safety filter refused to answer it.
- Maths answers were compared with the official solution by a small agent. All 64 decisions were then checked again by Claude Opus 5.6, which ran this project, and none changed.
- The auditing task was too easy to separate the styles. In exact reasoning, every wrong answer was the same question type: counting letters in a sentence.
- Each style is one short set of instructions, and different wording could change its score. The results describe agent workflows. They say nothing about which political system is better for people.

# Round two: developer work

Round one showed that most teams were no better than one agent. Round two asked what does help, on work that developers really do. The full tables are in [results/games.md](results/games.md), and the main points are on the [evidence page](../skills/choose-agent-flow/references/evidence.md).

| Kind of work | Problems | What decides if an answer is right |
|---|---|---|
| Web pages | 6 pages, with a full and with a short request | A headless browser that clicks, types and measures: 16 to 18 rules per page |
| Scientific functions | 10 functions, with a full and with a short request | Known answers and hidden tests. Every reference answer was confirmed with a second, unrelated method. |
| Contest maths | 32 of the 33 problems of [HMMT February 2026](https://huggingface.co/datasets/MathArena/hmmt_feb_2026) | The official answer, compared by a small agent |
| Hard puzzles | 20 ARC-AGI-2 puzzles, solved with a program | The hidden output. The agent sees only the examples. |
| Research theorems | 20 from [BrokenArXiv](https://huggingface.co/datasets/MathArena/brokenarxiv-1126), each in a true and a false version | Whether the reply says that the theorem is true, false or not settled |

**How it was kept fair**

- All flows for one problem start from the same first answers. A difference comes from the flow, not from a lucky start.
- For the web pages, the check that agents get back covers only part of the rules. The final score covers all of them.
- True theorems are mixed with false ones, so always answering "false" does not win.
- Code written by a model runs in its own process, in an empty JavaScript context that has no file or network functions. This contains ordinary mistakes, but it is not a security barrier against hostile code. Web pages are opened without a network.

**What went against our expectations**

- The challenger was expected to be good at exposing false theorems. It was no better than one agent.
- Checked retries were expected to solve more hard puzzles. They did not.
- Early results looked better than the final ones: after four puzzles, 14 of 20 attempts were right, and after all twenty puzzles, 34 of 100.

**Left out or changed**

- One hidden test for a scientific function was removed for the short request, because the request did not say whether a trailing space is allowed. The first run was scored again without it.
- A run of the stronger model on the theorems stopped at its spending limit after 7 of 40 cases, and is not reported.
- Two of the ten functions have no saved runs with the full request. One contest problem failed for technical reasons.

# The same 20 problems

Round one gave the vote and the final wording of the round table different problems, so their scores could not be compared directly. We therefore repeated the vote on the 20 problems that the round table had solved, and both on 10 of them with Claude Sonnet 5.6. The vote did better than before: 9 of 20, after 3 of 12 in round one. The scores are in [results/same-problems.jsonl](results/same-problems.jsonl).

The chance of luck on the evidence page is an exact two-sided sign test on the problems that only one side solved. For the contest answers, it is Fisher's exact test on the first run, so that every problem counts once.

# Run it yourself

You need Node 20 or later and Claude Code, signed in. Runs use your Claude plan's usage. Run these commands in the `research` folder.

```
npm test
node src/run.mjs --seeds 201 --tasks negotiation --flows autocracy,roundtable --out results/quick.jsonl
npm run report -- results/quick.jsonl
```

`npm run experiment` repeats the main experiment: 775 small agent calls in about 12 minutes, equal to about $1.10 at list price. It stops itself at $1.60.

To score the published flows after changing them, download the benchmark questions first:

```
npm run benchmarks
node src/library-check.mjs --task hiddenbench --seeds 34-53 --flows round-table,single-agent
node src/library-check.mjs --task writing --seeds 201-208 --flows single-agent,draft-and-fix,manager-workers
```

To repeat round two, run one family at a time. The web pages need Microsoft Edge or Chrome.

```
node --experimental-websocket src/games.mjs --family web --seeds 1-6 --brief
node --experimental-websocket src/games.mjs --family science --seeds 1-10
node --experimental-websocket src/games.mjs --family puzzles --seeds 1-20 --effort medium --max-usd 2
node src/frontier.mjs
node src/games-report.mjs
```

To repeat the vote on the same 20 problems, and the round table with a stronger model:

```
node src/run.mjs --tasks hiddenbench --seeds 34-53 --flows democracy --out data/same-vote-haiku.jsonl
node src/library-check.mjs --seeds 34-43 --flows round-table --model sonnet --max-usd 0.7 --out data/same-table-sonnet.jsonl
node src/frontier.mjs
```

`--model sonnet` runs a stronger model, and `--max-usd` sets the spending limit.

The questions stay in `data/`, which is not published, because copies of test questions on the web end up in AI training data. For the same reason, the benchmark files in `results/` hold scores only.

## Sources

- HiddenBench: Li and others, [arXiv 2505.11556](https://arxiv.org/abs/2505.11556), MIT licence
- ArXivMath and BrokenArXiv: [MathArena](https://matharena.ai), CC BY-SA 4.0
- HMMT February 2026: [MathArena](https://matharena.ai), CC BY-NC-SA 4.0
- ARC-AGI-2: [ARC Prize](https://arcprize.org/arc-agi/2), Apache 2.0
