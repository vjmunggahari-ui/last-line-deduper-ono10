// Last-Line Deduper: keep each distinct line once, at its last
// occurrence, in the order of those last occurrences. Byte-exact:
// a line ends at LF and nowhere else, and two lines are the same
// only when every byte matches.
//
// Method: walk the file backwards line by line (Buffer.lastIndexOf
// finds each LF natively). The first time a line is met on this
// backward walk is its last occurrence, so it is kept; later
// meetings are duplicates and dropped. Kept lines are copied into
// the tail of the same buffer (the output is never longer than the
// input, and the tail region has already been processed), so the
// answer ends up as one contiguous suffix, written in one write.
//
// Seen lines live in a custom open-addressing hash table. The hash
// mixes the first four bytes, the last four bytes, the middle four
// bytes of a long line, and the length; it only chooses a bucket.
// Equality is always decided by comparing the length and then every
// byte, so lines crafted to collide under a usual 32-bit hash, or
// to agree in length and at both ends, are still told apart. The
// table stores the position of the kept copy in the output tail,
// whose bytes are never overwritten again. If the table fills past
// three quarters it doubles and rehashes, so a file whose distinct
// lines far outnumber the sampled estimate still finishes.

import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const inputDir = process.env.MAKEFUN_INPUT_DIR || "/input";
const outputDir = process.env.MAKEFUN_OUTPUT_DIR || "/output";
const inputName = readdirSync(inputDir).find((name) => name.endsWith(".in"));
if (inputName === undefined) {
  throw new Error(`no .in file in ${inputDir}`);
}
const id = inputName.slice(0, -".in".length);
const buf = readFileSync(join(inputDir, inputName));
const n = buf.length;

// A single line is its own answer; write it back untouched.
if (buf.indexOf(10) === n - 1) {
  writeFileSync(join(outputDir, `${id}.out`), buf);
} else {
  // Estimate the line count from LF density in three samples, then
  // size the table for about twice that many distinct lines.
  let sampledBytes = 0;
  let sampledLines = 0;
  for (const at of [0, n >> 1, Math.max(0, n - 16384)]) {
    const stop = Math.min(n, at + 16384);
    for (let i = at; i < stop; i++) {
      if (buf[i] === 10) sampledLines++;
    }
    sampledBytes += stop - at;
  }
  // Distinct lines never outnumber lines, so twice the estimate
  // keeps the load factor near one half on a typical file; the
  // grow path below covers a file the samples misjudge.
  const estimatedLines = Math.ceil((n * sampledLines) / Math.max(1, sampledBytes));
  let cap = 1024;
  while (cap < estimatedLines * 2 && cap < n) cap <<= 1;
  let mask = cap - 1;
  let pos = new Int32Array(cap); // kept-copy position + 1; 0 = empty
  let lens = new Int32Array(cap);
  let hashes = new Uint32Array(cap);
  let used = 0;

  const dv = new DataView(buf.buffer, buf.byteOffset, n);
  let write = n;
  let end = n - 1; // index of the LF ending the current line
  while (end >= 0) {
    const nl = buf.lastIndexOf(10, end - 1);
    const s = nl + 1;
    const len = end - s;
    let h: number;
    if (len >= 4) {
      h =
        (dv.getUint32(s, true) ^
          Math.imul(dv.getUint32(end - 4, true), 2654435761) ^
          Math.imul(len, 40503)) >>>
        0;
    } else {
      let v = len;
      for (let i = s; i < end; i++) v = v * 256 + buf[i];
      h = Math.imul(v ^ 0x9e3779b9, 2654435761) >>> 0;
    }
    if (len > 16) {
      h = (h ^ Math.imul(dv.getUint32(s + ((len >> 1) & ~3), true), 2246822519)) >>> 0;
    }
    let idx = h & mask;
    for (;;) {
      const p = pos[idx];
      if (p === 0) {
        write -= len + 1;
        buf.copy(buf, write, s, end + 1);
        pos[idx] = write + 1;
        lens[idx] = len;
        hashes[idx] = h;
        used++;
        if (used * 4 > cap * 3) {
          // Grow: rehash every stored entry into a table twice the
          // size. Stored positions point into the output tail and
          // stay valid.
          const oldPos = pos;
          const oldLens = lens;
          const oldHashes = hashes;
          cap <<= 1;
          mask = cap - 1;
          pos = new Int32Array(cap);
          lens = new Int32Array(cap);
          hashes = new Uint32Array(cap);
          for (let i = 0; i < oldPos.length; i++) {
            if (oldPos[i] === 0) continue;
            let j = oldHashes[i] & mask;
            while (pos[j] !== 0) j = (j + 1) & mask;
            pos[j] = oldPos[i];
            lens[j] = oldLens[i];
            hashes[j] = oldHashes[i];
          }
        }
        break;
      }
      if (hashes[idx] === h && lens[idx] === len) {
        const d = p - 1;
        let eq = true;
        let i = 0;
        for (; i + 4 <= len; i += 4) {
          if (dv.getUint32(s + i, true) !== dv.getUint32(d + i, true)) {
            eq = false;
            break;
          }
        }
        if (eq) {
          for (; i < len; i++) {
            if (buf[s + i] !== buf[d + i]) {
              eq = false;
              break;
            }
          }
        }
        if (eq) break; // duplicate of a kept line: drop it
      }
      idx = (idx + 1) & mask;
    }
    end = nl;
  }
  writeFileSync(join(outputDir, `${id}.out`), buf.subarray(write));
}
