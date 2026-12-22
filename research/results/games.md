# Results on developer work

An answer counts only if it is completely right. "One agent" is the first attempt, and every flow starts from that same attempt, except manager-workers. Written by `src/games-report.mjs`.

## All kinds of work together

Without the puzzles and the theorems, which are listed below. The flows were not all run on the same problems, so compare each row with its own "one agent" column.

| Flow | One agent | With the flow | Wrong answers fixed | Right answers broken | Tokens |
|---|---:|---:|---:|---:|---:|
| try-and-check | 26 of 39 | 34 of 39 | 8 of 13 | 0 of 26 | 1.3x |
| challenge | 53 of 71 | 58 of 71 | 5 of 18 | 0 of 53 | 2.9x |
| draft-and-fix | 53 of 71 | 57 of 71 | 4 of 18 | 0 of 53 | 2.1x |
| cross-check | 49 of 60 | 51 of 60 | 3 of 11 | 1 of 49 | 2.8x |
| manager-workers | 4 of 5 | 5 of 5 | 1 of 1 | 0 of 4 | 3.2x |
| manager-workers with a contract | 4 of 5 | 5 of 5 | 1 of 1 | 0 of 4 | 3.4x |

## Web pages, every rule in the request

First attempts that were completely right: 9 of 10.

| Flow | One agent | With the flow | Wrong answers fixed | Right answers broken | Tokens |
|---|---:|---:|---:|---:|---:|
| try-and-check | 4 of 5 | 4 of 5 | 0 of 1 | 0 of 4 | 1.0x |
| challenge | 4 of 5 | 5 of 5 | 1 of 1 | 0 of 4 | 2.8x |
| draft-and-fix | 4 of 5 | 4 of 5 | 0 of 1 | 0 of 4 | 2.1x |
| manager-workers | 4 of 5 | 5 of 5 | 1 of 1 | 0 of 4 | 3.2x |
| manager-workers with a contract | 4 of 5 | 5 of 5 | 1 of 1 | 0 of 4 | 3.4x |

## Web pages, general rules left out

First attempts that were completely right: 1 of 12.

| Flow | One agent | With the flow | Wrong answers fixed | Right answers broken | Tokens |
|---|---:|---:|---:|---:|---:|
| try-and-check | 0 of 6 | 6 of 6 | 6 of 6 | 0 of 0 | 2.0x |
| challenge | 0 of 6 | 0 of 6 | 0 of 6 | 0 of 0 | 3.0x |
| draft-and-fix | 0 of 6 | 0 of 6 | 0 of 6 | 0 of 0 | 2.3x |

## Scientific functions, traps pointed out

First attempts that were completely right: 29 of 32.

| Flow | One agent | With the flow | Wrong answers fixed | Right answers broken | Tokens |
|---|---:|---:|---:|---:|---:|
| try-and-check | 7 of 8 | 8 of 8 | 1 of 1 | 0 of 7 | 1.1x |
| challenge | 7 of 8 | 7 of 8 | 0 of 1 | 0 of 7 | 3.8x |
| draft-and-fix | 7 of 8 | 7 of 8 | 0 of 1 | 0 of 7 | 2.3x |
| cross-check | 7 of 8 | 8 of 8 | 1 of 1 | 0 of 7 | 3.1x |

## Scientific functions, short request

First attempts that were completely right: 46 of 60.

| Flow | One agent | With the flow | Wrong answers fixed | Right answers broken | Tokens |
|---|---:|---:|---:|---:|---:|
| try-and-check | 15 of 20 | 16 of 20 | 1 of 5 | 0 of 15 | 1.1x |
| challenge | 15 of 20 | 17 of 20 | 2 of 5 | 0 of 15 | 4.3x |
| draft-and-fix | 15 of 20 | 17 of 20 | 2 of 5 | 0 of 15 | 2.5x |
| cross-check | 15 of 20 | 15 of 20 | 0 of 5 | 0 of 15 | 3.8x |

## University maths contest

First attempts that were completely right: 142 of 160.

| Flow | One agent | With the flow | Wrong answers fixed | Right answers broken | Tokens |
|---|---:|---:|---:|---:|---:|
| challenge | 27 of 32 | 29 of 32 | 2 of 5 | 0 of 27 | 2.4x |
| draft-and-fix | 27 of 32 | 29 of 32 | 2 of 5 | 0 of 27 | 1.8x |
| cross-check | 27 of 32 | 28 of 32 | 2 of 5 | 1 of 27 | 2.4x |

## ARC-AGI-2 puzzles, solved with a program

First attempts that were completely right: 34 of 100.

| Flow | One agent | With the flow | Wrong answers fixed | Right answers broken | Tokens |
|---|---:|---:|---:|---:|---:|
| try-and-check | 7 of 19 | 7 of 19 | 1 of 12 | 1 of 7 | 3.5x |

## What tells you that an answer is right?

| Signal | Right when the signal is good | Right when it is bad |
|---|---:|---:|
| A puzzle program reproduces every example | 31 of 35 | 3 of 65 |
| Two separate contest answers agree | 53 of 56 | 3 of 8 (first answer) |

## Is this research theorem true? (BrokenArXiv)

Every theorem was given twice: as published, and with a change that makes it false.

| Flow | Theorem is | Right verdict | Wrong verdict | Unsure |
|---|---|---:|---:|---:|
| One agent | false | 4 of 20 | 1 | 15 |
| One agent | true | 2 of 20 | 4 | 14 |
| draft-and-fix | false | 4 of 20 | 2 | 14 |
| draft-and-fix | true | 0 of 20 | 4 | 16 |
| cross-check | false | 3 of 20 | 2 | 15 |
| cross-check | true | 5 of 20 | 4 | 11 |
| challenge | false | 4 of 20 | 1 | 15 |
| challenge | true | 2 of 20 | 4 | 14 |

## A stronger model instead of more agents

The same 20 puzzles.

| Setup | Solved | List price per puzzle |
|---|---:|---:|
| Small model, one attempt | 7 of 20 | $0.011 |
| Small model, try-and-check with up to 4 tries | 7 of 19 | $0.036 |
| Stronger model, one attempt | 16 of 20 | $0.077 |

Of the 11 puzzles that the small model failed both ways, the stronger model solved 7.
