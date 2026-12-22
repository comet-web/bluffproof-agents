# Results

Scores run from 0 to 100. **Bold** is the highest average. * marks a clear gain over a single agent, and ! a clear loss (95% range, paired by problem).

| Task | autocracy | hierarchy | democracy | communism | free-market | technocracy | council | roundtable | editor | all-facts |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| HiddenBench (teamwork) | 17 | 83* | 25 | 67* | 25 | 42 | 42 | 92* | – | **100*** |
| ARC-AGI-2 (abstract puzzles) | 0 | 13 | 25 | 25 | 25 | 13 | 25 | – | **25** | – |
| ArXivMath (research maths) | 0 | 0 | 0 | 13 | 0 | 13 | 0 | – | **13** | – |
| **All tasks** | 7 | 39* | 18 | **39*** | 18 | 25* | 25 | – | – | – |
| Agent calls per problem | 1 | 5 | 8 | 4 | 5 | 4 | 31 | – | – | – |
| Tokens per problem | 6,233 | 32,517 | 51,705 | 23,581 | 34,881 | 28,531 | 205,920 | – | – | – |
| Seconds per problem | 22.9 | 63.6 | 56.2 | 81.5 | 55.1 | 80 | 135.8 | – | – | – |

## Difference from a single agent

| Task | Flow | Average gain | 95% range | Better / worse / same |
|---|---|---:|---|---|
| HiddenBench (teamwork) | hierarchy | +67 | 42 to 92 | 8 / 0 / 4 |
| HiddenBench (teamwork) | democracy | +8 | 0 to 25 | 1 / 0 / 11 |
| HiddenBench (teamwork) | communism | +50 | 25 to 75 | 6 / 0 / 6 |
| HiddenBench (teamwork) | free-market | +8 | -17 to 33 | 2 / 1 / 9 |
| HiddenBench (teamwork) | technocracy | +25 | 0 to 50 | 3 / 0 / 9 |
| HiddenBench (teamwork) | council | +25 | -8 to 58 | 4 / 1 / 7 |
| HiddenBench (teamwork) | roundtable | +75 | 50 to 100 | 9 / 0 / 3 |
| HiddenBench (teamwork) | all-facts | +83 | 58 to 100 | 10 / 0 / 2 |
| ARC-AGI-2 (abstract puzzles) | hierarchy | +13 | 0 to 38 | 1 / 0 / 7 |
| ARC-AGI-2 (abstract puzzles) | democracy | +25 | 0 to 63 | 2 / 0 / 6 |
| ARC-AGI-2 (abstract puzzles) | communism | +25 | 0 to 63 | 2 / 0 / 6 |
| ARC-AGI-2 (abstract puzzles) | free-market | +25 | 0 to 63 | 2 / 0 / 6 |
| ARC-AGI-2 (abstract puzzles) | technocracy | +13 | 0 to 38 | 1 / 0 / 7 |
| ARC-AGI-2 (abstract puzzles) | council | +25 | 0 to 63 | 2 / 0 / 6 |
| ARC-AGI-2 (abstract puzzles) | editor | +25 | 0 to 63 | 2 / 0 / 6 |
| ArXivMath (research maths) | hierarchy | +0 | 0 to 0 | 0 / 0 / 8 |
| ArXivMath (research maths) | democracy | +0 | 0 to 0 | 0 / 0 / 8 |
| ArXivMath (research maths) | communism | +13 | 0 to 38 | 1 / 0 / 7 |
| ArXivMath (research maths) | free-market | +0 | 0 to 0 | 0 / 0 / 8 |
| ArXivMath (research maths) | technocracy | +13 | 0 to 38 | 1 / 0 / 7 |
| ArXivMath (research maths) | council | +0 | 0 to 0 | 0 / 0 / 8 |
| ArXivMath (research maths) | editor | +13 | 0 to 38 | 1 / 0 / 7 |
