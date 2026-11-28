const FORMAT = 'makefun-diff/1';
const CONTEXT = 3;
const KEEP = '=';
const DELETE = '-';
const INSERT = '+';

function tokenize(text, map) {
  const lines = [];
  let start = 0;
  while (true) {
    const idx = text.indexOf('\n', start);
    if (idx === -1) {
      if (start < text.length) lines.push(text.slice(start));
      break;
    }
    lines.push(text.slice(start, idx + 1));
    start = idx + 1;
  }
  const ids = new Int32Array(lines.length);
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    let id = map.get(line);
    if (id === undefined) {
      id = map.size + 1;
      map.set(line, id);
    }
    ids[i] = id;
  }
  return { lines, ids };
}

function written(op, line) {
  return line.endsWith('\n') ? `${op}${line}` : `${op}${line}\n%\n`;
}

function editRuns(aIds, bIds) {
  const oldLen = aIds.length;
  const newLen = bIds.length;
  const maxEdit = oldLen + newLen;
  const offset = maxEdit + 1;
  const v = new Int32Array(2 * maxEdit + 3).fill(-3);
  const history = [];

  v[offset] = -1;
  let oldPos = -1;
  let newPos = -1;
  while (newPos + 1 < newLen && oldPos + 1 < oldLen && aIds[oldPos + 1] === bIds[newPos + 1]) {
    newPos++;
    oldPos++;
  }
  v[offset] = oldPos;
  history[0] = new Int32Array([oldPos]);

  let endD = -1;
  let endK = 0;
  if (oldPos + 1 >= oldLen && newPos + 1 >= newLen) {
    endD = 0;
    endK = 0;
  } else {
    outer: for (let d = 1; d <= maxEdit; d++) {
      const snap = new Int32Array(d + 1);
      history[d] = snap;
      for (let k = -d; k <= d; k += 2) {
        const removeOldPos = v[offset + k - 1];
        const addOldPos = v[offset + k + 1];
        const canRemove = removeOldPos >= -1 && removeOldPos + 1 < oldLen;
        const canAdd = addOldPos >= -1 && addOldPos - k < newLen;
        if (!canRemove && !canAdd) {
          v[offset + k] = -3;
          snap[(k + d) >> 1] = -3;
          continue;
        }
        const byDeletion = canRemove ? removeOldPos + 1 : -2;
        const byInsertion = canAdd ? addOldPos : -2;
        const isDelete = byDeletion >= byInsertion;
        let curOldPos = isDelete ? removeOldPos + 1 : addOldPos;
        let curNewPos = curOldPos - k;
        while (curNewPos + 1 < newLen && curOldPos + 1 < oldLen && aIds[curOldPos + 1] === bIds[curNewPos + 1]) {
          curNewPos++;
          curOldPos++;
        }
        v[offset + k] = curOldPos;
        snap[(k + d) >> 1] = curOldPos;
        if (curOldPos + 1 >= oldLen && curNewPos + 1 >= newLen) {
          endD = d;
          endK = k;
          break outer;
        }
      }
    }
  }

  if (endD === -1) {
    throw new Error('makefun-diff: the search ended without reaching both ends');
  }

  const rawRuns = [];
  let curK = endK;
  let curOld = history[endD][(endK + endD) >> 1];
  for (let d = endD; d >= 1; d--) {
    const prevSnap = history[d - 1];
    const prevD = d - 1;
    const removeIdx = (curK - 1 + prevD) >> 1;
    const addIdx = (curK + 1 + prevD) >> 1;
    const prevRemoveOld = (removeIdx >= 0 && removeIdx <= prevD) ? prevSnap[removeIdx] : -3;
    const prevAddOld = (addIdx >= 0 && addIdx <= prevD) ? prevSnap[addIdx] : -3;

    const canRemove = prevRemoveOld >= -1 && prevRemoveOld + 1 < oldLen;
    const canAdd = prevAddOld >= -1 && prevAddOld - curK < newLen;
    const byDeletion = canRemove ? prevRemoveOld + 1 : -2;
    const byInsertion = canAdd ? prevAddOld : -2;
    const isDelete = byDeletion >= byInsertion;

    const prevOld = isDelete ? prevRemoveOld : prevAddOld;
    const startOld = isDelete ? prevOld + 1 : prevOld;
    const common = curOld - startOld;
    if (common > 0) rawRuns.push({ kind: KEEP, count: common });
    rawRuns.push({ kind: isDelete ? DELETE : INSERT, count: 1 });
    curOld = prevOld;
    curK = isDelete ? curK - 1 : curK + 1;
  }
  if (curOld > -1) {
    rawRuns.push({ kind: KEEP, count: curOld + 1 });
  }
  rawRuns.reverse();

  const runs = [];
  for (const r of rawRuns) {
    if (runs.length > 0 && runs[runs.length - 1].kind === r.kind) {
      runs[runs.length - 1].count += r.count;
    } else {
      runs.push({ kind: r.kind, count: r.count });
    }
  }
  return runs;
}

export function run(input) {
  if (input === null || typeof input !== 'object' || typeof input.old !== 'string' || typeof input.new !== 'string') {
    throw new TypeError('makefun-diff: the input is { old, new }, two strings');
  }
  const map = new Map();
  const { lines: a, ids: aIds } = tokenize(input.old, map);
  const { lines: b, ids: bIds } = tokenize(input.new, map);
  const n = a.length;
  const m = b.length;

  let prefix = 0;
  while (prefix < n && prefix < m && aIds[prefix] === bIds[prefix]) prefix++;
  let suffix = 0;
  while (suffix < n - prefix && suffix < m - prefix && aIds[n - 1 - suffix] === bIds[m - 1 - suffix]) suffix++;

  const runs = [];
  if (prefix > 0) runs.push({ kind: KEEP, count: prefix });
  const oldLen = n - prefix - suffix;
  const newLen = m - prefix - suffix;
  if (oldLen > 0 || newLen > 0) {
    const middleRuns = editRuns(
      aIds.subarray(prefix, n - suffix),
      bIds.subarray(prefix, m - suffix)
    );
    for (const r of middleRuns) {
      if (runs.length > 0 && runs[runs.length - 1].kind === r.kind) {
        runs[runs.length - 1].count += r.count;
      } else {
        runs.push(r);
      }
    }
  }
  if (suffix > 0) {
    if (runs.length > 0 && runs[runs.length - 1].kind === KEEP) {
      runs[runs.length - 1].count += suffix;
    } else {
      runs.push({ kind: KEEP, count: suffix });
    }
  }

  const changes = [];
  let o = 0;
  let p = 0;
  let deleted = 0;
  let inserted = 0;
  for (const r of runs) {
    if (r.kind === KEEP) {
      o += r.count;
      p += r.count;
      continue;
    }
    let c = changes.at(-1);
    if (c === undefined || c.o + c.dels !== o || c.p + c.ins !== p) {
      c = { o, p, dels: 0, ins: 0 };
      changes.push(c);
    }
    if (r.kind === DELETE) {
      c.dels += r.count;
      o += r.count;
      deleted += r.count;
    } else {
      c.ins += r.count;
      p += r.count;
      inserted += r.count;
    }
  }

  const hunks = [];
  for (const c of changes) {
    const h = hunks.at(-1);
    const prev = h?.at(-1);
    if (prev !== undefined && c.o - (prev.o + prev.dels) <= 2 * CONTEXT) h.push(c);
    else hunks.push([c]);
  }
  const out = [`${FORMAT} old=${n} new=${m} hunks=${hunks.length} deleted=${deleted} inserted=${inserted}\n`];
  for (const h of hunks) {
    const first = h[0];
    const last = h.at(-1);
    const oldStart = Math.max(0, first.o - CONTEXT);
    const newStart = first.p - (first.o - oldStart);
    const after = Math.min(CONTEXT, n - (last.o + last.dels));
    const oldEnd = last.o + last.dels + after;
    const newEnd = last.p + last.ins + after;
    out.push(`@ ${oldStart + 1} ${oldEnd - oldStart} ${newStart + 1} ${newEnd - newStart}\n`);
    let at = oldStart;
    for (const c of h) {
      for (; at < c.o; at++) out.push(written(KEEP, a[at]));
      for (let i = 0; i < c.dels; i++) out.push(written(DELETE, a[c.o + i]));
      for (let i = 0; i < c.ins; i++) out.push(written(INSERT, b[c.p + i]));
      at = c.o + c.dels;
    }
    for (; at < oldEnd; at++) out.push(written(KEEP, a[at]));
  }
  return out.join('');
}

export { run as diffPatch };
