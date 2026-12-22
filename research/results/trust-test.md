# Results

Scores run from 0 to 100. **Bold** is the highest average. * marks a clear gain over a single agent, and ! a clear loss (95% range, paired by problem).

| Task | autocracy | technocracy | roundtable | roundtable-no-trust | technocracy-trust |
|---|---:|---:|---:|---:|---:|
| HiddenBench (teamwork) | 26 | 37 | 95* | **100*** | 53 |
| **All tasks** | 26 | 37 | 95* | **100*** | 53 |
| Agent calls per problem | 1 | 4 | 5 | 5 | 4 |
| Tokens per problem | 1,685 | 9,030 | 8,484 | 8,421 | 9,080 |
| Seconds per problem | 4.1 | 16.1 | 8.7 | 8.4 | 16 |

## Difference from a single agent

| Task | Flow | Average gain | 95% range | Better / worse / same |
|---|---|---:|---|---|
| HiddenBench (teamwork) | technocracy | +11 | -16 to 42 | 5 / 3 / 11 |
| HiddenBench (teamwork) | roundtable | +68 | 42 to 89 | 14 / 1 / 4 |
| HiddenBench (teamwork) | roundtable-no-trust | +74 | 53 to 95 | 14 / 0 / 5 |
| HiddenBench (teamwork) | technocracy-trust | +26 | 0 to 53 | 7 / 2 / 10 |
