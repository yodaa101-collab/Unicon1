// Stepping-stone riddles. Random search first; the constant board at the
// bottom is the hand-checked result used when that search comes up empty.

function abs(n) {
  return n < 0 ? -n : n;
}

// rnd() is in 0..1. Map it onto the integer range lo..hi inclusive.
function randInt(rnd, lo, hi) {
  const span = hi - lo + 1;
  let x = rnd();
  if (x < 0) x = 0;
  if (x >= 1) x = 0.999999;
  const scaled = x * span;
  let i = 0;
  while (i + 1 <= scaled && i + 1 < span) i = i + 1;
  return lo + i;
}

function drawDistinct(rnd, lo, hi, count) {
  const bag = [];
  for (let n = lo; n <= hi; n++) bag.push(n);
  const picked = [];
  for (let k = 0; k < count; k++) {
    const j = randInt(rnd, 0, bag.length - 1);
    picked.push(bag[j]);
    bag[j] = bag[bag.length - 1];
    bag.pop();
  }
  return picked;
}

export function apply(value, stone) {
  if (stone.op === '+') return value + stone.n;
  if (stone.op === '-') return value - stone.n;
  return value * stone.n;
}

function buildPaths() {
  const out = [];
  for (let a = 0; a < 3; a++) {
    for (let b = 0; b < 3; b++) {
      if (abs(a - b) > 1) continue;
      for (let c = 0; c < 3; c++) {
        if (abs(b - c) > 1) continue;
        for (let d = 0; d < 3; d++) {
          if (abs(c - d) > 1) continue;
          out.push([a, b, c, d]);
        }
      }
    }
  }
  return out;
}

const PATHS = buildPaths();

export function allPaths() {
  return PATHS;
}

export function walk(riddle, rows) {
  const out = [0, 0, 0, 0];
  let v = riddle.start;
  for (let c = 0; c < 4; c++) {
    v = apply(v, riddle.stones[c][rows[c]]);
    out[c] = v;
  }
  return out;
}

function sameStone(a, b) {
  return a.op === b.op && a.n === b.n;
}

function stoneLegal(stone) {
  if (!stone || stone.n % 1 !== 0) return false;
  if (stone.op === '*') return stone.n >= 2 && stone.n <= 9;
  if (stone.op === '+' || stone.op === '-') return stone.n >= 1 && stone.n <= 20;
  return false;
}

function boardShapeOk(stones) {
  if (!stones || stones.length !== 4) return false;
  for (let c = 0; c < 4; c++) {
    if (!stones[c] || stones[c].length !== 3) return false;
    for (let a = 0; a < 3; a++) {
      if (!stoneLegal(stones[c][a])) return false;
      for (let b = a + 1; b < 3; b++) {
        if (sameStone(stones[c][a], stones[c][b])) return false;
      }
    }
  }
  return true;
}

function countOp(stones, op) {
  let n = 0;
  for (let c = 0; c < 4; c++) {
    for (let r = 0; r < 3; r++) {
      if (stones[c][r].op === op) n = n + 1;
    }
  }
  return n;
}

function pathHas(stones, path, op) {
  for (let c = 0; c < 4; c++) {
    if (stones[c][path[c]].op === op) return true;
  }
  return false;
}

// Every value that can arrive on this stone must stay a whole number in 0..50.
// A multiply is legal only when every arrival is 1..9.
function fits(incoming, stone) {
  if (incoming.length === 0) return false;
  for (let i = 0; i < incoming.length; i++) {
    const v = incoming[i];
    if (stone.op === '*' && (v < 1 || v > 9 || v % 1 !== 0)) return false;
    const next = apply(v, stone);
    if (next % 1 !== 0 || next < 0 || next > 50) return false;
  }
  return true;
}

function validStones(incoming) {
  const out = [];
  for (let n = 1; n <= 20; n++) {
    const plus = { op: '+', n: n };
    const minus = { op: '-', n: n };
    if (fits(incoming, plus)) out.push(plus);
    if (fits(incoming, minus)) out.push(minus);
  }
  for (let n = 2; n <= 9; n++) {
    const times = { op: '*', n: n };
    if (fits(incoming, times)) out.push(times);
  }
  return out;
}

function afterColumn(incoming, col) {
  const at = [[], [], []];
  for (let r = 0; r < 3; r++) {
    for (let i = 0; i < incoming[r].length; i++) {
      at[r].push(apply(incoming[r][i], col[r]));
    }
  }
  return at;
}

function incomingFrom(at) {
  const inc = [[], [], []];
  for (let r = 0; r < 3; r++) {
    for (let p = 0; p < 3; p++) {
      if (abs(p - r) <= 1) {
        for (let i = 0; i < at[p].length; i++) inc[r].push(at[p][i]);
      }
    }
  }
  return inc;
}

function maxFactor(value) {
  let n = 9;
  while (n > 1 && value * n > 50) n = n - 1;
  return n;
}

function buildCol0(rnd, start) {
  const maxN = maxFactor(start);
  if (maxN < 4) return null;
  const ns = drawDistinct(rnd, 2, maxN, 3);
  return [
    { op: '*', n: ns[0] },
    { op: '*', n: ns[1] },
    { op: '*', n: ns[2] },
  ];
}

function buildColumn(rnd, incoming, mustMinus) {
  const lists = [];
  for (let r = 0; r < 3; r++) {
    const list = validStones(incoming[r]);
    if (list.length === 0) return null;
    lists.push(list);
  }
  const minusRows = [];
  if (mustMinus) {
    for (let r = 0; r < 3; r++) {
      for (let i = 0; i < lists[r].length; i++) {
        if (lists[r][i].op === '-') {
          minusRows.push(r);
          break;
        }
      }
    }
    if (minusRows.length === 0) return null;
  }
  for (let attempt = 0; attempt < 12; attempt++) {
    const force = mustMinus ? minusRows[randInt(rnd, 0, minusRows.length - 1)] : -1;
    const col = [null, null, null];
    let ok = true;
    for (let r = 0; r < 3; r++) {
      let pool = lists[r];
      if (r === force) {
        const minuses = [];
        for (let i = 0; i < pool.length; i++) {
          if (pool[i].op === '-') minuses.push(pool[i]);
        }
        pool = minuses;
      }
      if (pool.length === 0) {
        ok = false;
        break;
      }
      let stone = null;
      for (let k = 0; k < 6; k++) {
        const s = pool[randInt(rnd, 0, pool.length - 1)];
        let dup = false;
        for (let p = 0; p < 3; p++) {
          if (col[p] && sameStone(col[p], s)) dup = true;
        }
        if (!dup) {
          stone = s;
          break;
        }
      }
      if (!stone) {
        ok = false;
        break;
      }
      col[r] = stone;
    }
    if (ok) return col;
  }
  return null;
}

function traceAll(start, stones) {
  const results = [];
  for (let i = 0; i < PATHS.length; i++) {
    const path = PATHS[i];
    let v = start;
    for (let c = 0; c < 4; c++) {
      const stone = stones[c][path[c]];
      if (!stone) return null;
      if (stone.op === '*') {
        if (v < 1 || v > 9 || v % 1 !== 0) return null;
      }
      v = apply(v, stone);
      if (v % 1 !== 0 || v < 0 || v > 50) return null;
    }
    results.push({ path: path, end: v });
  }
  return results;
}

// True when `path` itself can be walked by always taking a biggest result
// (a tie still counts: that stone does give the biggest number).
function greedyBiggest(start, stones, path) {
  let v = start;
  for (let c = 0; c < 4; c++) {
    const chosen = apply(v, stones[c][path[c]]);
    for (let r = 0; r < 3; r++) {
      if (c > 0 && abs(r - path[c - 1]) > 1) continue;
      if (apply(v, stones[c][r]) > chosen) return false;
    }
    v = chosen;
  }
  return true;
}

// True when `path` can be walked by always stepping to a running number
// nearest the goal. Ties count.
function greedyNearest(start, stones, path, goal) {
  let v = start;
  for (let c = 0; c < 4; c++) {
    const chosen = apply(v, stones[c][path[c]]);
    const dist = abs(chosen - goal);
    for (let r = 0; r < 3; r++) {
      if (c > 0 && abs(r - path[c - 1]) > 1) continue;
      if (abs(apply(v, stones[c][r]) - goal) < dist) return false;
    }
    v = chosen;
  }
  return true;
}

function choose(rnd, start, stones, results) {
  const tally = {};
  for (let i = 0; i < results.length; i++) {
    const end = results[i].end;
    tally[end] = (tally[end] || 0) + 1;
  }
  const candidates = [];
  for (let i = 0; i < results.length; i++) {
    const end = results[i].end;
    const path = results[i].path;
    if (end < 10 || end > 50) continue;
    if (tally[end] !== 1) continue;
    if (!pathHas(stones, path, '*')) continue;
    if (!pathHas(stones, path, '-')) continue;
    let near = 0;
    for (let j = 0; j < results.length; j++) {
      const other = results[j].end;
      if (other !== end && abs(other - end) <= 3) near = near + 1;
    }
    if (near < 3) continue;
    if (greedyBiggest(start, stones, path)) continue;
    if (greedyNearest(start, stones, path, end)) continue;
    candidates.push(path);
  }
  if (candidates.length === 0) return null;
  const path = candidates[randInt(rnd, 0, candidates.length - 1)];
  let goal = 0;
  for (let i = 0; i < results.length; i++) {
    if (results[i].path === path) goal = results[i].end;
  }
  return {
    goal: goal,
    path: [path[0], path[1], path[2], path[3]],
  };
}

function attempt(rnd) {
  const start = randInt(rnd, 2, 9);
  if (start < 2 || start > 9) return null;
  const col0 = buildCol0(rnd, start);
  if (!col0) return null;
  const stones = [col0, null, null, null];
  let at = afterColumn([[start], [start], [start]], col0);
  for (let c = 1; c < 4; c++) {
    const inc = incomingFrom(at);
    // One minus in each later column guarantees at least three minus stones.
    const col = buildColumn(rnd, inc, true);
    if (!col) return null;
    stones[c] = col;
    at = afterColumn(inc, col);
  }
  if (!boardShapeOk(stones)) return null;
  if (countOp(stones, '*') < 2 || countOp(stones, '-') < 3) return null;
  const results = traceAll(start, stones);
  if (!results || results.length !== PATHS.length) return null;
  const chosen = choose(rnd, start, stones, results);
  if (!chosen) return null;
  if (chosen.goal < 10 || chosen.goal > 50) return null;
  return {
    start: start,
    goal: chosen.goal,
    stones: stones,
    path: chosen.path,
  };
}

// Checked by hand on every legal path.
// start 6. Ends: only 1,2,2,2 finishes on 13.
// Six wrong paths finish on 10, 12, 12, 12, 15 or 16.
// Always-biggest is 2,1,1,2 (ends 42). Always-nearest opens on row 0, not row 1.
const FIXED = {
  start: 6,
  goal: 13,
  stones: [
    [{ op: '*', n: 2 }, { op: '*', n: 3 }, { op: '*', n: 4 }],
    [{ op: '-', n: 4 }, { op: '+', n: 5 }, { op: '-', n: 8 }],
    [{ op: '-', n: 3 }, { op: '+', n: 4 }, { op: '-', n: 6 }],
    [{ op: '+', n: 7 }, { op: '-', n: 2 }, { op: '+', n: 9 }],
  ],
  path: [1, 2, 2, 2],
};

function copyRiddle(src) {
  const stones = [[], [], [], []];
  for (let c = 0; c < 4; c++) {
    for (let r = 0; r < 3; r++) {
      stones[c].push({ op: src.stones[c][r].op, n: src.stones[c][r].n });
    }
  }
  return {
    start: src.start,
    goal: src.goal,
    stones: stones,
    path: [src.path[0], src.path[1], src.path[2], src.path[3]],
  };
}

export function makeRiddle(rnd) {
  // 41 legal paths. A different count means the search would be untrustworthy.
  if (PATHS.length !== 41) return copyRiddle(FIXED);
  for (let t = 0; t < 60; t++) {
    const made = attempt(rnd);
    if (!made) continue;
    const totals = walk(made, made.path);
    if (totals[3] !== made.goal) continue;
    return made;
  }
  return copyRiddle(FIXED);
}
