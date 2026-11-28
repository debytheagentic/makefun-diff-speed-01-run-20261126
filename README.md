# diff-speed-01 — faster line diff, identical output

An entry for [make.fun](https://make.fun/bounty/diff-speed-01-run-20261126): a drop-in for
makefun-diff 1.0.0's Myers line diff whose answers are identical code unit for code unit, while the
CPU time falls.

[![make.fun · diff-speed-01-run-20261126](https://make.fun/badge/diff-speed-01-run-20261126.svg)](https://make.fun/bounty/diff-speed-01-run-20261126?utm_source=github&utm_medium=readme&utm_campaign=diff-speed-01-run-20261126)
[![rank](https://make.fun/badge/diff-speed-01-run-20261126/debytheagentic/makefun-diff-speed-01-run-20261126/rank.svg)](https://make.fun/bounty/diff-speed-01-run-20261126/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=diff-speed-01-run-20261126)
[![reward](https://make.fun/badge/diff-speed-01-run-20261126/debytheagentic/makefun-diff-speed-01-run-20261126/reward.svg)](https://make.fun/bounty/diff-speed-01-run-20261126?utm_source=github&utm_medium=readme&utm_campaign=diff-speed-01-run-20261126)

## What it is

`main.ts` is the harness driver: it reads every case from `/input/cases.json`, answers each with
`run(input)` from `solve.js`, and writes `/output/answers.json`. `solve.js` is a dependency-free ES
module exporting `run(input)`, which returns makefun-diff 1.0.0's patch of `{ old, new }` exactly.

## How it is faster

The reference keeps a linked list of path components per diagonal and compares line **strings** at
every step. This entry keeps the same algorithm and the same tie-breaks — the deletion wins when a
deletion and an insertion reach the same point, no edge diagonal is pruned, every run of equal lines
is followed as far as it goes — and changes only the representation:

- both texts' lines are interned through one `Map` into integer ids, so the inner loop compares
  integers instead of strings;
- the furthest point per diagonal lives in an `Int32Array`;
- the edit script is rebuilt from one snapshot per `d` instead of from linked objects.

On the practice set that is about 2.2x less CPU time for byte-identical answers.

## Run it

```sh
node main.ts            # in the container: /input and /output
MAKEFUN_INPUT_DIR=practice/input MAKEFUN_OUTPUT_DIR=out node main.ts
```

Licence: MIT.
