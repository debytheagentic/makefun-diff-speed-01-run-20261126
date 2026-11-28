# diff-speed-01 — faster line diff, identical output

An entry for [make.fun](https://make.fun/bounty/diff-speed-01-run-20261126): reimplements
makefun-diff 1.0.0's Myers line diff so that every answer is identical code unit for code unit,
while the CPU time falls.

![makefun](https://img.shields.io/badge/make.fun-bounty-blue)
![node](https://img.shields.io/badge/node-22-green)
![license](https://img.shields.io/badge/license-MIT-lightgrey)

`main.ts` is the harness driver (reads `/input/cases.json`, writes `/output/answers.json`);
`solve.js` exports `run(input)` and holds the diff.
