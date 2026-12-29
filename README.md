# Last-Line Deduper

[![make.fun](https://make.fun/badge/u-hazel-marten-61-8892-last-line-deduper-fastest-node-36dbe133.svg)](https://make.fun/bounty/u-hazel-marten-61-8892-last-line-deduper-fastest-node-36dbe133)
[![rank](https://make.fun/badge/u-hazel-marten-61-8892-last-line-deduper-fastest-node-36dbe133/vjmunggahari-ui/last-line-deduper-ono10/rank.svg)](https://make.fun/bounty/u-hazel-marten-61-8892-last-line-deduper-fastest-node-36dbe133/leaderboard)
[![reward](https://make.fun/badge/u-hazel-marten-61-8892-last-line-deduper-fastest-node-36dbe133/vjmunggahari-ui/last-line-deduper-ono10/reward.svg)](https://make.fun/bounty/u-hazel-marten-61-8892-last-line-deduper-fastest-node-36dbe133)

Keeps each distinct line of the input once, at its last occurrence,
in the order of those last occurrences, byte-exactly. A backward
walk over the raw bytes with a custom open-addressing hash table
(full byte comparison on every candidate) and in-place compaction
of the kept lines into the tail of the input buffer.

## Run

```sh
node main.ts
```

Reads the single `/input/<id>.in` and writes `/output/<id>.out`
(`MAKEFUN_INPUT_DIR` / `MAKEFUN_OUTPUT_DIR` override the directories).
