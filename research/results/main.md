# Results

Scores run from 0 to 100. **Bold** is the highest average. * marks a clear gain over a single agent, and ! a clear loss (95% range, paired by problem).

| Task | autocracy | hierarchy | democracy | communism | free-market | technocracy | council |
|---|---:|---:|---:|---:|---:|---:|---:|
| Planning under limits | 97 | 99 | 99 | 98 | **99** | 97 | 99 |
| Auditing a long list | **100** | 99 | 100 | 100 | 100 | 100 | 100 |
| Negotiation with private facts | 49 | 49 | 51 | 35 | 52 | 91 | **100*** |
| Exact reasoning | **93** | 83! | 90 | 87 | 90 | 90 | 93 |
| Writing under strict rules | 81 | **90*** | 83 | 89 | 78 | 87* | 90 |
| **All tasks** | 84 | 84 | 85 | 82 | 84 | 93 | **96*** |
| Agent calls per problem | 1 | 5 | 8 | 4 | 5 | 4 | 31 |
| Tokens per problem | 3,641 | 16,467 | 30,383 | 15,002 | 19,305 | 15,366 | 122,653 |
| Seconds per problem | 11.2 | 26.6 | 24.3 | 42.2 | 23.2 | 32.8 | 68.8 |

## Difference from a single agent

| Task | Flow | Average gain | 95% range | Better / worse / same |
|---|---|---:|---|---|
| Planning under limits | hierarchy | +2 | 0 to 4 | 2 / 0 / 3 |
| Planning under limits | democracy | +2 | 0 to 4 | 2 / 0 / 3 |
| Planning under limits | communism | +1 | 0 to 3 | 1 / 0 / 4 |
| Planning under limits | free-market | +2 | 0 to 4 | 2 / 0 / 3 |
| Planning under limits | technocracy | -1 | -2 to 0 | 0 / 1 / 4 |
| Planning under limits | council | +2 | 0 to 4 | 2 / 0 / 3 |
| Auditing a long list | hierarchy | -1 | -3 to 0 | 0 / 1 / 4 |
| Auditing a long list | democracy | +0 | 0 to 0 | 0 / 0 / 5 |
| Auditing a long list | communism | +0 | 0 to 0 | 0 / 0 / 5 |
| Auditing a long list | free-market | +0 | 0 to 0 | 0 / 0 / 5 |
| Auditing a long list | technocracy | +0 | 0 to 0 | 0 / 0 / 5 |
| Auditing a long list | council | +0 | 0 to 0 | 0 / 0 / 5 |
| Negotiation with private facts | hierarchy | 0 | -34 to 40 | 2 / 2 / 1 |
| Negotiation with private facts | democracy | +1 | 0 to 3 | 2 / 0 / 3 |
| Negotiation with private facts | communism | -14 | -37 to 3 | 1 / 2 / 2 |
| Negotiation with private facts | free-market | +2 | -34 to 41 | 1 / 2 / 2 |
| Negotiation with private facts | technocracy | +42 | -5 to 88 | 3 / 2 / 0 |
| Negotiation with private facts | council | +51 | 13 to 89 | 5 / 0 / 0 |
| Exact reasoning | hierarchy | -10 | -17 to -3 | 0 / 3 / 2 |
| Exact reasoning | democracy | -3 | -10 to 0 | 0 / 1 / 4 |
| Exact reasoning | communism | -7 | -13 to 0 | 0 / 2 / 3 |
| Exact reasoning | free-market | -3 | -10 to 0 | 0 / 1 / 4 |
| Exact reasoning | technocracy | -3 | -10 to 0 | 0 / 1 / 4 |
| Exact reasoning | council | +0 | 0 to 0 | 0 / 0 / 5 |
| Writing under strict rules | hierarchy | +10 | 4 to 14 | 4 / 0 / 1 |
| Writing under strict rules | democracy | +2 | -2 to 7 | 3 / 2 / 0 |
| Writing under strict rules | communism | +8 | -1 to 18 | 3 / 1 / 1 |
| Writing under strict rules | free-market | -3 | -9 to 4 | 2 / 3 / 0 |
| Writing under strict rules | technocracy | +6 | 1 to 9 | 4 / 1 / 0 |
| Writing under strict rules | council | +9 | -3 to 21 | 3 / 2 / 0 |
