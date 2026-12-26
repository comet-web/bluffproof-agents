# The game theory behind the flows

Game theory studies what players do when each one follows its own reward. Language models are not selfish, but they are trained to give answers that look good. That makes the same question useful: **what does an agent have to do to win here, and is that the same as being right?**

"Tested here" points to [evidence.md](evidence.md). The other ideas are established theory or other people's research, applied to agents.

| Idea | What it says | Rule for agents | Status |
|---|---|---|---|
| **Inspection game** | People follow a rule when somebody really checks | The worker never judges its own work. A real check does. | Tested here |
| **Incomplete contracts** | What the contract leaves out, nobody has to deliver | Write down the unspoken rules before starting | Tested here on a few web pages, with a clear direction |
| **Hidden information** | A group decides badly when facts stay with single members | Share the facts first, then decide | Tested here: 62 of 64 problems, against 22 of 64 with a vote |
| **Burden of proof** | A critic who is paid for complaints complains about everything | A challenger wins only with a concrete case | Tested here, with mixed results |
| **Screening** | A cheap test can separate cases before you spend more | Switch to a stronger model when a check keeps failing | Tested here: the stronger model solved more, and trying the small one first saved almost nothing |
| **Jury theorem** (Condorcet) | Voting helps only if voters are usually right and make different mistakes | Do not count votes from copies of one model as separate evidence | Partly tested here, and in [other research](https://arxiv.org/abs/2605.29800) |
| **Herding** | People who see earlier choices copy them | Keep separate attempts sealed until all are in. Then agreement means something. | Partly tested here: sealed answers that agreed were right in 26 of 27 cases |
| **Moral hazard** | When a measure becomes the target, people bend the measure | Tests are off-limits to the worker, and an inspector looks for weakened tests | Seen working in one trial, not measured |
| **Coordination game** | Any shared choice works, as long as everyone makes the same one | Settle names, formats and file owners before parallel work | Not measured |
| **Honest scoring** | If a guess can win and "I don't know" always loses, everyone guesses | Accept "not settled", and ask what is proved and what is a guess | Not measured |
| **Optimal stopping** | Search only while the next try is worth more than it costs | Stop at the first pass, and change the approach after repeated failures | Tested here on hard puzzles, where extra tries did not help |

## Why a check beats a vote

Suppose one attempt is right with probability *p*, and attempts are independent.

- **With a reliable check**, one right attempt is enough. The chance of success after *n* attempts is 1 − (1 − p)ⁿ. For p = 30%, four attempts give 76%.
- **With a majority vote**, more than half must be right. For p = 30%, five voters are right only 16% of the time, which is worse than one agent. Voting helps only when p is above 50%.

Real attempts by one model are not independent, so both numbers are optimistic. For voting this is the bigger problem, because shared mistakes look like agreement. One study found that [nine judges from seven model families were worth about two independent votes](https://arxiv.org/abs/2605.29800). Repeated attempts, on the other hand, [turn directly into solved problems where answers can be checked automatically](https://arxiv.org/abs/2407.21787).

## Why not simply ask the agent to review itself?

Models [struggle to correct their own reasoning without outside feedback, and sometimes get worse](https://arxiv.org/abs/2310.01798). Something new has to enter: a failing test, a fact, or an opponent with a different goal.

## Why not a debate?

With the same budget, [simply trying several times often beats more complex strategies, and debate can get worse as it gets longer](https://arxiv.org/abs/2406.06461). The challenge flow is therefore short: one attack, which must be concrete, and one repair. Open debate was not tested here.
