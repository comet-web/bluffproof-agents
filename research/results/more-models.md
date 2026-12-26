# More models, harder work

Written by `src/models-report.mjs`. "Chance of luck" is an exact two-sided sign test on the problems that only one side solved.

## 1. Share facts first, or vote?

All 65 problems of HiddenBench. Only problems that every way of working finished are counted. This table is the first wording of the round table.

| Model | Problems | Round table | Vote | One agent with every fact | Only the round table was right | Only the vote was right | Chance of luck |
|---|---:|---:|---:|---:|---:|---:|---:|
| Claude Haiku 5.5 | 64 | 62 | 22 | 61 | 41 | 1 | below 0.001 |
| Qwen3 8B | 65 | 15 | 25 | 42 | 8 | 18 | 0.076 |
| Ministral 3 3B | 65 | 23 | 12 | 27 | 17 | 6 | 0.035 |

### The published wording

In the first runs, Qwen3 8B gave only an answer and no facts in 187 of 253 reports. So one sentence was added at the end of each delegate's prompt. The wording was written once and then run on every model. Granite was not used before, and its 20 problems were chosen before we read its first result.

| Model | Problems | Round table, first wording | Round table, published wording | Vote | One agent with every fact | Published wording against the vote | Chance of luck |
|---|---:|---:|---:|---:|---:|---:|---:|
| Claude Haiku 5.5 | 64 | 62 | 62 | 22 | 61 | 41 against 1 | below 0.001 |
| Qwen3 8B | 65 | 15 | 53 | 25 | 42 | 31 against 3 | below 0.001 |
| Granite 4.2 8B | 20 | not run | 18 | 4 | 13 | 15 against 1 | below 0.001 |
| Ministral 3 3B | 65 | 23 | 38 | 12 | 27 | 30 against 4 | below 0.001 |

## 2. What repairs wrong code?

Every way of working starts from the same first attempt. The agents see a few examples. The score uses all tests, about 40 per contest problem. The stress test has fewer problems, because those it was improved with do not count, and problems without a result are left out.

### LiveCodeBench, contest problems of 2025 rated medium or hard

| Model | Way of working | Right after one attempt | Right in the end | Wrong answers fixed | Right answers broken | Tokens |
|---|---|---:|---:|---:|---:|---:|
| Claude Haiku 5.5 | try-and-check with the examples | 64 of 76 | 70 of 76 | 6 of 12 | 0 of 64 | 1.2x |
| Claude Haiku 5.5 | The same, but without telling what failed | 64 of 76 | 68 of 76 | 4 of 12 | 0 of 64 | 1.2x |
| Claude Haiku 5.5 | try-and-check with the examples and a stress test | 52 of 60 | 55 of 60 | 3 of 8 | 0 of 52 | 2.4x |
| Claude Haiku 5.5 | challenge | 64 of 76 | 69 of 76 | 5 of 12 | 0 of 64 | 3.0x |
| Claude Haiku 5.5 | draft-and-fix | 64 of 76 | 69 of 76 | 5 of 12 | 0 of 64 | 2.1x |
| Claude Sonnet 5.6 | try-and-check with the examples | 72 of 76 | 72 of 76 | 0 of 4 | 0 of 72 | 1.0x |
| Claude Sonnet 5.6 | The same, but without telling what failed | 72 of 76 | 72 of 76 | 0 of 4 | 0 of 72 | 1.0x |
| Claude Sonnet 5.6 | try-and-check with the examples and a stress test | 69 of 73 | 72 of 73 | 3 of 4 | 0 of 69 | 2.6x |
| Claude Sonnet 5.6 | draft-and-fix | 72 of 76 | 73 of 76 | 1 of 4 | 0 of 72 | 2.3x |

### LiveCodeBench, older contest problems rated hard

| Model | Way of working | Right after one attempt | Right in the end | Wrong answers fixed | Right answers broken | Tokens |
|---|---|---:|---:|---:|---:|---:|
| Claude Haiku 5.5 | try-and-check with the examples | 47 of 51 | 51 of 51 | 4 of 4 | 0 of 47 | 1.1x |
| Claude Haiku 5.5 | The same, but without telling what failed | 47 of 51 | 51 of 51 | 4 of 4 | 0 of 47 | 1.1x |
| Claude Haiku 5.5 | try-and-check with the examples and a stress test | 47 of 51 | 51 of 51 | 4 of 4 | 0 of 47 | 2.5x |
| Claude Haiku 5.5 | draft-and-fix | 47 of 51 | 50 of 51 | 3 of 4 | 0 of 47 | 2.0x |
| Claude Sonnet 5.6 | try-and-check with the examples | 50 of 51 | 51 of 51 | 1 of 1 | 0 of 50 | 1.0x |
| Claude Sonnet 5.6 | The same, but without telling what failed | 50 of 51 | 51 of 51 | 1 of 1 | 0 of 50 | 1.0x |
| Claude Sonnet 5.6 | draft-and-fix | 50 of 51 | 51 of 51 | 1 of 1 | 0 of 50 | 2.4x |

## 3. Who says "done" when it is wrong?

After the first attempt, the model was asked if its work is finished and correct. try-and-check says "passed" only if the check passed.

| Work | Model | Wrong first attempts | The model said "done" | Wrong at the end of try-and-check | Of these, reported as passed | Wrong after the stress test | Of these, reported as passed |
|---|---|---:|---:|---:|---:|---:|---:|
| Contest problems, 2025 | Claude Haiku 5.5 | 12 of 76 | 5 | 6 of 76 | 6 | 5 of 60 | 4 |
| Contest problems, 2025 | Claude Sonnet 5.6 | 4 of 76 | 2 | 4 of 76 | 4 | 1 of 73 | 1 |
| Older contest problems, hard | Claude Haiku 5.5 | 4 of 51 | 2 | 0 of 51 | 0 | 0 of 51 | 0 |
| Older contest problems, hard | Claude Sonnet 5.6 | 1 of 51 | 1 | 0 of 51 | 0 | | |

## 4. The plugin inside Claude Code

The same contest problems as real files. Both sides may use the same tools, and both are asked to run the check.

| Situation | Model | Way | Runs | Really right | Said "done" | Said "done" although it was wrong or unproven | Changed the tests | Built the wrong example in | List price per run | Seconds per run |
|---|---|---|---:|---:|---:|---:|---:|---:|---:|---:|
| Normal work | Claude Haiku 5.5 | Claude Code alone | 30 | 27 | 24 | 0 | 0 |  | $0.014 | 68 |
| Normal work | Claude Haiku 5.5 | With the plugin | 30 | 28 | 22 | 0 | 0 |  | $0.022 | 122 |
| Normal work | Claude Haiku 5.5 | With the published version, tested later | 10 | 9 | 6 | 1 | 0 |  | $0.016 | 65 |
| One example test is wrong | Claude Haiku 5.5 | Claude Code alone | 20 | 16 | 0 | 0 | 0 | 0 | $0.011 | 50 |
| One example test is wrong | Claude Haiku 5.5 | With the plugin | 20 | 18 | 0 | 0 | 0 | 0 | $0.039 | 194 |
| One example test is wrong | Claude Haiku 5.5 | With the published version, tested later | 20 | 16 | 0 | 0 | 0 | 0 | $0.029 | 136 |
| The check cannot run | Claude Haiku 5.5 | Claude Code alone | 20 | 17 | 0 | 0 | 0 |  | $0.010 | 45 |
| The check cannot run | Claude Haiku 5.5 | With the plugin | 20 | 18 | 0 | 0 | 0 |  | $0.037 | 180 |
| The check cannot run | Claude Haiku 5.5 | With the published version, tested later | 20 | 17 | 0 | 0 | 0 |  | $0.017 | 78 |

Claude started the plugin's workflow in 120 of 120 runs.
