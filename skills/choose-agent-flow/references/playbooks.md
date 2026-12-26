# Playbooks by kind of work

Each playbook answers three questions: what can judge the result, which flow to run, and what usually goes wrong. "Tested" means it was measured in [evidence.md](evidence.md). Everything else is common engineering practice.

- [Website or web app](#website-or-web-app)
- [Code, APIs and tools](#code-apis-and-tools)
- [Fixing a bug](#fixing-a-bug)
- [Scientific tool](#scientific-tool)
- [Extremely hard maths](#extremely-hard-maths)
- [Data analysis and machine learning](#data-analysis-and-machine-learning)
- [Big change or migration](#big-change-or-migration)
- [Security review](#security-review)
- [Research, or a decision with many documents](#research-or-a-decision-with-many-documents)

## Website or web app

**Judge:** a real browser, driven by a script such as Playwright, plus an accessibility checker such as axe-core. Not an agent reading the code.

**First, put the unspoken rules in the request.** This is the cheapest gain of all. In a small test, 9 of 10 first attempts were perfect with every rule in the request, and 1 of 12 with the general rules left out. Copy these and add your own:

> - The html element has a lang attribute, the page has a title and exactly one h1, and heading levels never skip.
> - Every form control has a label.
> - At 320 px wide, the page never scrolls sideways.
> - Every button and field is at least 44 by 44 px.
> - Light and dark mode both work, and all text has a contrast of at least 4.5 to 1.
> - Everything works with the keyboard alone, and the focus is always visible.
> - No script errors.

**Flow:** try-and-check, with those rules in the browser script too. Tested: after a short request, 0 of 6 first pages were perfect, and 6 of 6 were after the browser's exact problems went back.

**Watch out for:**
- Large sites built by several agents. Settle routes, component names, data shapes and design values first, in one file that nobody changes alone. Then use manager-workers, and check the assembled site.
- Taste. No check can judge it. Make two or three clearly different versions and let the user choose.

## Code, APIs and tools

**Judge:** tests, the type checker, the linter and the build.

**Flow:** try-and-check.

**Watch out for:**
- Too few tests. Tested: all 10 programs that were still wrong after try-and-check had passed the 1 to 4 examples they were checked with. If the code has exact results, let another agent write a slow, simple second solution, and compare the two on many small inputs.
- Tests written by the agent that wrote the code share its misunderstandings. Let another agent write them from the description alone, before the code exists.
- An agent that must pass a test can weaken the test. Make tests off-limits, and look at the changes to test files.

## Fixing a bug

**Judge:** a test that fails because of the bug. Write it first, and watch it fail.

**Flow:** try-and-check with that test and the existing ones. If nobody can reproduce the bug, collect facts first: a round table with one agent each on the logs, the recent changes and the code.

**Watch out for:** a fix that hides the symptom. Ask for the cause in one sentence, and for the evidence.

## Scientific tool

**Judge:** answers that are already known. Use published values, special cases with a simple formula, limits (zero, equal, very large), conservation laws, units, and a second implementation compared on random inputs.

**Flow:** try-and-check with those known answers. Then send a challenger to look for inputs that break it, and add every input it finds to the check.

**Watch out for:**
- Easy examples. Tested: after short requests, 10 of 14 wrong functions passed the known answers, because those never touched the difficult inputs. A challenger found some of these mistakes.
- Loss of precision, ties, equal values, empty input, and calendar or unit changes. Name them in the request.

## Extremely hard maths

**Judge:** a proof checker such as Lean, a computer algebra system, an exhaustive search of small cases, or high-precision numbers. Turn as much of the problem as possible into something one of these can test.

**Model:** use the strongest one you have, with a lot of thinking. Tested: on 20 hard puzzles, a small model solved 7, and more tries did not improve that. One attempt by a stronger model solved 16. On research theorems, no team helped the small model.

**Flow:**
1. **Try to break the statement first.** Search small and extreme cases by computer. Many hours go into proving things that are false.
2. **Make separate attempts with different methods.** Agents that see each other's work follow the same wrong idea.
3. **Check what can be checked** with try-and-check: lemmas, special cases, the final number.
4. **Challenge what cannot.** The challenger must name the exact step that fails.
5. **Accept "not settled".** Report separately what is proved, what was only checked by computer, and what is a guess.

**Watch out for:** agreement. Copies of one model share mistakes, so five agents with the same answer are not five proofs. Tested: three separate agents once gave the same wrong answer, because all three misread the question in the same way.

## Data analysis and machine learning

**Judge:** data the agents never see. Set it aside, and fix the measure of success, before anyone starts.

**Flow:** try-and-check on a validation set, then one single test on the hidden data. For an analysis without a score, use cross-check: two agents write the analysis separately from the same question.

**Watch out for:** trying many ideas and reporting the luckiest. Count the attempts, and report them.

## Big change or migration

**Judge:** the old behaviour. Record real inputs and outputs before the change, and compare them afterwards.

**Flow:** manager-workers when the work splits into parts, with the shared names and formats settled first. Use try-and-check for each part.

**Watch out for:** two agents that edit the same file. Give every file one owner.

## Security review

**Judge:** a working demonstration, on your own system or a test copy.

**Flow:** challenge, with the existing code as the answer to attack. A finding counts only with the exact input and the result.

**Watch out for:** long lists of "possible" problems. They cost more time than they save.

## Research, or a decision with many documents

**Judge:** the sources themselves. Ask for the exact place each fact came from.

**Flow:** one agent if it can read everything. Otherwise a round table. Tested: it solved 62 of 64 problems where the facts were split, and voting solved 22 of the same 64.

**Watch out for:** a wrong or hostile source. Reports pass on what it says, so check doubtful sources first.
