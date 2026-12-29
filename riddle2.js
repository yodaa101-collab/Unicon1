// Puzzle maker for "find the baby rabbit's home".
// Places 0..5 run left to right as the player sees the row.
// A clue that needs a neighbour which is not there is false.

export function fits(puzzle, clueIndex, place) {
  if (!puzzle || !puzzle.burrows || !puzzle.clues) return false;
  if (clueIndex < 0 || clueIndex >= puzzle.clues.length) return false;
  if (place < 0 || place > 5) return false;
  if (!puzzle.burrows[place]) return false;
  return clueHolds(puzzle.burrows, puzzle.clues[clueIndex], place);
}

export function makeBurrows(rnd) {
  const catalog = buildCatalog();
  const attempts = 12;
  for (let attempt = 0; attempt < attempts; attempt++) {
    const burrows = randomBurrows(rnd);
    const viable = viableClues(burrows, catalog);
    if (viable.length < 3) continue;
    const wantFour = rnd() < 0.5;
    if (wantFour) {
      const four = trySize(burrows, viable, 4, rnd);
      if (four) return four;
    }
    const three = trySize(burrows, viable, 3, rnd);
    if (three) return three;
    const threeAgain = trySize(burrows, viable, 3, rnd);
    if (threeAgain) return threeAgain;
    if (!wantFour) {
      const four = trySize(burrows, viable, 4, rnd);
      if (four) return four;
    }
  }
  return fallbackPuzzle();
}

function trySize(burrows, viable, size, rnd) {
  const cap = size === 4 ? 14 : 24;
  const pool = sampleByKind(viable, cap, rnd);
  const found = size === 4 ? search4(pool) : search3(pool);
  if (!found) return null;
  const puzzle = assemble(burrows, found, rnd);
  if (!isValidPuzzle(puzzle)) return null;
  return puzzle;
}

function clueHolds(burrows, clue, place) {
  const mine = burrows[place];
  if (!mine || !clue) return false;

  if (clue.kind === "not-colour") {
    return mine.flower !== clue.colour;
  }

  if (clue.kind === "odd-even") {
    const odd = mine.stones % 2 === 1;
    if (clue.parity === "odd") return odd;
    return !odd;
  }

  if (clue.kind === "place") {
    const onRight = 5 - place;
    if (clue.where === "not-end") return place > 0 && place < 5;
    if (clue.where === "more-on-right") return onRight > place;
    if (clue.where === "more-on-left") return place > onRight;
    if (clue.where === "not-left-end") return place !== 0;
    if (clue.where === "not-right-end") return place !== 5;
    return false;
  }

  if (clue.kind === "compare") {
    const other = neighbourBurrow(burrows, place, clue.side);
    if (!other) return false;
    if (clue.feature === "stones") {
      if (clue.op === "more") return other.stones > mine.stones;
      if (clue.op === "fewer") return other.stones < mine.stones;
      if (clue.op === "same") return other.stones === mine.stones;
      return false;
    }
    if (clue.feature === "door") {
      if (clue.op === "same") return other.door === mine.door;
      if (clue.op === "different") return other.door !== mine.door;
      return false;
    }
    if (clue.feature === "flower") {
      if (clue.op === "same") return other.flower === mine.flower;
      if (clue.op === "different") return other.flower !== mine.flower;
      return false;
    }
    return false;
  }

  if (clue.kind === "sum") {
    const other = neighbourBurrow(burrows, place, clue.side);
    if (!other) return false;
    return mine.stones + other.stones === clue.total;
  }

  if (clue.kind === "beside") {
    return neighbourHas(burrows, place, "left", clue.feature, clue.value)
      || neighbourHas(burrows, place, "right", clue.feature, clue.value);
  }

  if (clue.kind === "between") {
    return neighbourHas(burrows, place, "left", clue.feature, clue.value)
      && neighbourHas(burrows, place, "right", clue.feature, clue.value);
  }

  if (clue.kind === "either-or") {
    const leftSide = featureEquals(mine, clue.a.feature, clue.a.value);
    const rightSide = featureEquals(mine, clue.b.feature, clue.b.value);
    return leftSide !== rightSide;
  }

  // If-then is false only when the "if" part is true and the "then" part is not.
  if (clue.kind === "if-then") {
    if (!conditionHolds(mine, clue.when)) return true;
    return conditionHolds(mine, clue.then);
  }

  return false;
}

function neighbourBurrow(burrows, place, side) {
  const index = sidePlace(place, side);
  if (index < 0 || index > 5) return null;
  return burrows[index];
}

function sidePlace(place, side) {
  if (side === "left") return place - 1;
  if (side === "right") return place + 1;
  return -1;
}

function neighbourHas(burrows, place, side, feature, value) {
  const other = neighbourBurrow(burrows, place, side);
  if (!other) return false;
  return featureEquals(other, feature, value);
}

function featureEquals(burrow, feature, value) {
  if (feature === "flower") return burrow.flower === value;
  if (feature === "door") return burrow.door === value;
  if (feature === "stones") return burrow.stones === value;
  return false;
}

function conditionHolds(burrow, cond) {
  if (!cond) return false;
  if (cond.feature === "door") return burrow.door === cond.value;
  if (cond.feature === "flower") return burrow.flower === cond.value;
  if (cond.feature === "stones") return burrow.stones === cond.value;
  if (cond.feature === "stones-min") return burrow.stones >= cond.value;
  if (cond.feature === "stones-max") return burrow.stones <= cond.value;
  if (cond.feature === "not-flower") return burrow.flower !== cond.value;
  if (cond.feature === "parity") {
    const odd = burrow.stones % 2 === 1;
    if (cond.value === "odd") return odd;
    return !odd;
  }
  return false;
}

function bitCount(mask) {
  let count = 0;
  let bits = mask;
  while (bits > 0) {
    if (bits & 1) count = count + 1;
    bits = bits >> 1;
  }
  return count;
}

function onlyIndex(mask) {
  let index = 0;
  let bits = mask;
  while (bits > 1) {
    bits = bits >> 1;
    index = index + 1;
  }
  return index;
}

function maskOf(burrows, clue) {
  let mask = 0;
  for (let place = 0; place < 6; place++) {
    if (clueHolds(burrows, clue, place)) mask = mask | (1 << place);
  }
  return mask;
}

function categoryOf(kind) {
  if (kind === "beside" || kind === "between") return "beside-between";
  return kind;
}

function categoriesEnough(kinds) {
  const seen = [];
  for (let i = 0; i < kinds.length; i++) {
    const category = categoryOf(kinds[i]);
    let known = false;
    for (let j = 0; j < seen.length; j++) {
      if (seen[j] === category) known = true;
    }
    if (!known) seen.push(category);
  }
  return seen.length >= 3;
}

function randIndex(rnd, count) {
  let x = rnd();
  if (!(x >= 0)) x = 0;
  if (x > 1) x = 1;
  let index = (x * count) | 0;
  if (index < 0) index = 0;
  if (index >= count) index = count - 1;
  return index;
}

function shuffle(list, rnd) {
  for (let i = list.length - 1; i > 0; i--) {
    const j = randIndex(rnd, i + 1);
    const tmp = list[i];
    list[i] = list[j];
    list[j] = tmp;
  }
}

function stonePhrase(count) {
  if (count === 1) return "1 stone";
  return count + " stones";
}

function doorPhrase(door) {
  if (door === "oval") return "an oval door";
  return "a round door";
}

function buildCatalog() {
  const clues = [];
  const flowers = ["blue", "yellow", "pink"];
  const doors = ["round", "oval"];
  const sides = ["left", "right"];

  for (let i = 0; i < flowers.length; i++) {
    clues.push({
      kind: "not-colour",
      colour: flowers[i],
      text: "I have no " + flowers[i] + " flowers."
    });
  }

  clues.push({
    kind: "odd-even",
    parity: "odd",
    text: "I have an odd number of stones."
  });
  clues.push({
    kind: "odd-even",
    parity: "even",
    text: "I have an even number of stones."
  });

  clues.push({
    kind: "place",
    where: "not-end",
    text: "I do not live at either end."
  });
  clues.push({
    kind: "place",
    where: "more-on-right",
    text: "There are more burrows on my right than on my left."
  });
  clues.push({
    kind: "place",
    where: "more-on-left",
    text: "There are more burrows on my left than on my right."
  });
  clues.push({
    kind: "place",
    where: "not-left-end",
    text: "I do not live at the left end."
  });
  clues.push({
    kind: "place",
    where: "not-right-end",
    text: "I do not live at the right end."
  });

  for (let s = 0; s < sides.length; s++) {
    const side = sides[s];
    clues.push({
      kind: "compare",
      side: side,
      feature: "stones",
      op: "more",
      text: "The burrow on my " + side + " has more stones than mine."
    });
    clues.push({
      kind: "compare",
      side: side,
      feature: "stones",
      op: "fewer",
      text: "The burrow on my " + side + " has fewer stones than mine."
    });
    clues.push({
      kind: "compare",
      side: side,
      feature: "stones",
      op: "same",
      text: "The burrow on my " + side + " has the same number of stones as mine."
    });
    clues.push({
      kind: "compare",
      side: side,
      feature: "door",
      op: "same",
      text: "The burrow on my " + side + " has the same kind of door as mine."
    });
    clues.push({
      kind: "compare",
      side: side,
      feature: "door",
      op: "different",
      text: "The burrow on my " + side + " has a different kind of door from mine."
    });
    clues.push({
      kind: "compare",
      side: side,
      feature: "flower",
      op: "same",
      text: "The burrow on my " + side + " has the same flowers as mine."
    });
    clues.push({
      kind: "compare",
      side: side,
      feature: "flower",
      op: "different",
      text: "The burrow on my " + side + " has flowers different from mine."
    });
  }

  for (let s = 0; s < sides.length; s++) {
    const side = sides[s];
    for (let total = 3; total <= 7; total++) {
      clues.push({
        kind: "sum",
        side: side,
        total: total,
        text: "My stones and my " + side + " neighbour's stones make " + total + "."
      });
    }
  }

  clues.push({
    kind: "beside",
    feature: "door",
    value: "oval",
    text: "I live beside a burrow with an oval door."
  });
  clues.push({
    kind: "beside",
    feature: "door",
    value: "round",
    text: "I live beside a burrow with a round door."
  });
  for (let i = 0; i < flowers.length; i++) {
    clues.push({
      kind: "beside",
      feature: "flower",
      value: flowers[i],
      text: "I live beside a burrow with " + flowers[i] + " flowers."
    });
  }
  for (let stones = 1; stones <= 4; stones++) {
    clues.push({
      kind: "beside",
      feature: "stones",
      value: stones,
      text: "I live beside a burrow with " + stonePhrase(stones) + "."
    });
  }

  clues.push({
    kind: "between",
    feature: "door",
    value: "oval",
    text: "The burrows on my left and my right both have oval doors."
  });
  clues.push({
    kind: "between",
    feature: "door",
    value: "round",
    text: "The burrows on my left and my right both have round doors."
  });
  for (let i = 0; i < flowers.length; i++) {
    clues.push({
      kind: "between",
      feature: "flower",
      value: flowers[i],
      text: "The burrows on my left and my right both have " + flowers[i] + " flowers."
    });
  }

  for (let f = 0; f < flowers.length; f++) {
    for (let stones = 1; stones <= 4; stones++) {
      clues.push({
        kind: "either-or",
        a: { feature: "flower", value: flowers[f] },
        b: { feature: "stones", value: stones },
        text: "I have " + flowers[f] + " flowers or " + stonePhrase(stones) + ", but not both."
      });
    }
  }
  for (let d = 0; d < doors.length; d++) {
    for (let f = 0; f < flowers.length; f++) {
      clues.push({
        kind: "either-or",
        a: { feature: "door", value: doors[d] },
        b: { feature: "flower", value: flowers[f] },
        text: "I have " + doorPhrase(doors[d]) + " or " + flowers[f] + " flowers, but not both."
      });
    }
    for (let stones = 1; stones <= 4; stones++) {
      clues.push({
        kind: "either-or",
        a: { feature: "door", value: doors[d] },
        b: { feature: "stones", value: stones },
        text: "I have " + doorPhrase(doors[d]) + " or " + stonePhrase(stones) + ", but not both."
      });
    }
  }

  addDoorStoneIfs(clues);
  for (let f = 0; f < flowers.length; f++) {
    for (let d = 0; d < doors.length; d++) {
      clues.push({
        kind: "if-then",
        when: { feature: "flower", value: flowers[f] },
        then: { feature: "door", value: doors[d] },
        text: "If I have " + flowers[f] + " flowers, my door is " + doors[d] + "."
      });
    }
    clues.push({
      kind: "if-then",
      when: { feature: "flower", value: flowers[f] },
      then: { feature: "parity", value: "even" },
      text: "If I have " + flowers[f] + " flowers, I have an even number of stones."
    });
    clues.push({
      kind: "if-then",
      when: { feature: "flower", value: flowers[f] },
      then: { feature: "parity", value: "odd" },
      text: "If I have " + flowers[f] + " flowers, I have an odd number of stones."
    });
  }
  for (let s = 0; s < 2; s++) {
    const stones = s === 0 ? 1 : 4;
    for (let d = 0; d < doors.length; d++) {
      clues.push({
        kind: "if-then",
        when: { feature: "stones", value: stones },
        then: { feature: "door", value: doors[d] },
        text: "If I have " + stonePhrase(stones) + ", my door is " + doors[d] + "."
      });
    }
  }
  for (let d = 0; d < doors.length; d++) {
    for (let f = 0; f < flowers.length; f++) {
      clues.push({
        kind: "if-then",
        when: { feature: "door", value: doors[d] },
        then: { feature: "not-flower", value: flowers[f] },
        text: "If my door is " + doors[d] + ", I have no " + flowers[f] + " flowers."
      });
    }
  }

  return clues;
}

function addDoorStoneIfs(clues) {
  clues.push({
    kind: "if-then",
    when: { feature: "door", value: "round" },
    then: { feature: "stones-min", value: 2 },
    text: "If my door is round, I have 2 stones or more."
  });
  clues.push({
    kind: "if-then",
    when: { feature: "door", value: "round" },
    then: { feature: "stones-max", value: 3 },
    text: "If my door is round, I have 3 stones or fewer."
  });
  clues.push({
    kind: "if-then",
    when: { feature: "door", value: "oval" },
    then: { feature: "stones-min", value: 2 },
    text: "If my door is oval, I have 2 stones or more."
  });
  clues.push({
    kind: "if-then",
    when: { feature: "door", value: "oval" },
    then: { feature: "stones-max", value: 3 },
    text: "If my door is oval, I have 3 stones or fewer."
  });
}

function randomBurrows(rnd) {
  const flowers = ["blue", "yellow", "pink"];
  const doors = ["round", "oval"];
  const all = [];
  for (let f = 0; f < flowers.length; f++) {
    for (let stones = 1; stones <= 4; stones++) {
      for (let d = 0; d < doors.length; d++) {
        all.push({ flower: flowers[f], stones: stones, door: doors[d] });
      }
    }
  }
  shuffle(all, rnd);
  return [all[0], all[1], all[2], all[3], all[4], all[5]];
}

function viableClues(burrows, catalog) {
  const viable = [];
  for (let i = 0; i < catalog.length; i++) {
    const mask = maskOf(burrows, catalog[i]);
    const count = bitCount(mask);
    if (count >= 3 && count <= 5) {
      viable.push({ clue: catalog[i], mask: mask, count: count });
    }
  }
  return viable;
}

function sampleByKind(viable, cap, rnd) {
  const groups = {};
  const keys = [];
  for (let i = 0; i < viable.length; i++) {
    const key = categoryOf(viable[i].clue.kind);
    if (!groups[key]) {
      groups[key] = [];
      keys.push(key);
    }
    groups[key].push(viable[i]);
  }
  for (let k = 0; k < keys.length; k++) {
    const group = groups[keys[k]];
    shuffle(group, rnd);
    const loose = [];
    const tight = [];
    for (let i = 0; i < group.length; i++) {
      if (group[i].count === 3) tight.push(group[i]);
      else loose.push(group[i]);
    }
    groups[keys[k]] = loose.concat(tight);
  }
  shuffle(keys, rnd);
  const sample = [];
  let added = true;
  while (sample.length < cap && added) {
    added = false;
    for (let k = 0; k < keys.length; k++) {
      if (sample.length >= cap) break;
      const group = groups[keys[k]];
      if (group.length > 0) {
        sample.push(group.pop());
        added = true;
      }
    }
  }
  shuffle(sample, rnd);
  return sample;
}

function search3(pool) {
  const n = pool.length;
  for (let i = 0; i < n; i++) {
    for (let j = i + 1; j < n; j++) {
      const ij = pool[i].mask & pool[j].mask;
      if (bitCount(ij) < 2) continue;
      for (let k = j + 1; k < n; k++) {
        const ik = pool[i].mask & pool[k].mask;
        const jk = pool[j].mask & pool[k].mask;
        if (bitCount(ik) < 2 || bitCount(jk) < 2) continue;
        const all = ij & pool[k].mask;
        if (bitCount(all) !== 1) continue;
        const kinds = [pool[i].clue.kind, pool[j].clue.kind, pool[k].clue.kind];
        if (!categoriesEnough(kinds)) continue;
        return [pool[i], pool[j], pool[k]];
      }
    }
  }
  return null;
}

function search4(pool) {
  const n = pool.length;
  for (let i = 0; i < n; i++) {
    for (let j = i + 1; j < n; j++) {
      const ij = pool[i].mask & pool[j].mask;
      if (bitCount(ij) < 2) continue;
      for (let k = j + 1; k < n; k++) {
        const ik = pool[i].mask & pool[k].mask;
        const jk = pool[j].mask & pool[k].mask;
        if (bitCount(ik) < 2 || bitCount(jk) < 2) continue;
        const ijk = ij & pool[k].mask;
        if (bitCount(ijk) < 2) continue;
        for (let l = k + 1; l < n; l++) {
          const il = pool[i].mask & pool[l].mask;
          const jl = pool[j].mask & pool[l].mask;
          const kl = pool[k].mask & pool[l].mask;
          if (bitCount(il) < 2 || bitCount(jl) < 2 || bitCount(kl) < 2) continue;
          const ijl = ij & pool[l].mask;
          const ikl = ik & pool[l].mask;
          const jkl = jk & pool[l].mask;
          if (bitCount(ijl) < 2 || bitCount(ikl) < 2 || bitCount(jkl) < 2) continue;
          const all = ijk & pool[l].mask;
          if (bitCount(all) !== 1) continue;
          const kinds = [
            pool[i].clue.kind,
            pool[j].clue.kind,
            pool[k].clue.kind,
            pool[l].clue.kind
          ];
          if (!categoriesEnough(kinds)) continue;
          return [pool[i], pool[j], pool[k], pool[l]];
        }
      }
    }
  }
  return null;
}

function assemble(burrows, picked, rnd) {
  const clues = [];
  let mask = (1 << 6) - 1;
  for (let i = 0; i < picked.length; i++) {
    clues.push(picked[i].clue);
    mask = mask & picked[i].mask;
  }
  shuffle(clues, rnd);
  return {
    burrows: burrows,
    home: onlyIndex(mask),
    clues: clues
  };
}

function isValidPuzzle(puzzle) {
  if (!puzzle || !puzzle.burrows || puzzle.burrows.length !== 6) return false;
  if (!puzzle.clues) return false;
  const clueCount = puzzle.clues.length;
  if (clueCount !== 3 && clueCount !== 4) return false;
  if (puzzle.home < 0 || puzzle.home > 5) return false;

  for (let i = 0; i < 6; i++) {
    if (!validBurrow(puzzle.burrows[i])) return false;
    for (let j = i + 1; j < 6; j++) {
      if (sameBurrow(puzzle.burrows[i], puzzle.burrows[j])) return false;
    }
  }

  const kinds = [];
  for (let i = 0; i < clueCount; i++) {
    const clue = puzzle.clues[i];
    if (!clue || !oneSentence(clue.text)) return false;
    kinds.push(clue.kind);
    let alone = 0;
    for (let place = 0; place < 6; place++) {
      if (clueHolds(puzzle.burrows, clue, place)) alone = alone + 1;
    }
    if (alone < 3) return false;
  }
  if (!categoriesEnough(kinds)) return false;

  let matched = 0;
  let matchedPlace = -1;
  for (let place = 0; place < 6; place++) {
    if (placeFitsAll(puzzle, place, -1)) {
      matched = matched + 1;
      matchedPlace = place;
    }
  }
  if (matched !== 1 || matchedPlace !== puzzle.home) return false;

  for (let skip = 0; skip < clueCount; skip++) {
    let left = 0;
    for (let place = 0; place < 6; place++) {
      if (placeFitsAll(puzzle, place, skip)) left = left + 1;
    }
    if (left < 2) return false;
  }

  if (clueCount === 4) {
    for (let a = 0; a < clueCount; a++) {
      for (let b = a + 1; b < clueCount; b++) {
        let both = 0;
        for (let place = 0; place < 6; place++) {
          const first = clueHolds(puzzle.burrows, puzzle.clues[a], place);
          const second = clueHolds(puzzle.burrows, puzzle.clues[b], place);
          if (first && second) both = both + 1;
        }
        if (both < 2) return false;
      }
    }
  }

  return true;
}

function placeFitsAll(puzzle, place, skip) {
  for (let i = 0; i < puzzle.clues.length; i++) {
    if (i === skip) continue;
    if (!clueHolds(puzzle.burrows, puzzle.clues[i], place)) return false;
  }
  return true;
}

function validBurrow(burrow) {
  if (!burrow) return false;
  if (burrow.flower !== "blue" && burrow.flower !== "yellow" && burrow.flower !== "pink") return false;
  if (burrow.door !== "round" && burrow.door !== "oval") return false;
  if (burrow.stones !== 1 && burrow.stones !== 2 && burrow.stones !== 3 && burrow.stones !== 4) return false;
  return true;
}

function sameBurrow(a, b) {
  return a.flower === b.flower && a.stones === b.stones && a.door === b.door;
}

function oneSentence(text) {
  if (typeof text !== "string") return false;
  if (text.length < 10) return false;
  if (text.charAt(text.length - 1) !== ".") return false;
  let periods = 0;
  for (let i = 0; i < text.length; i++) {
    if (text.charAt(i) === ".") periods = periods + 1;
  }
  return periods === 1;
}

// Hand-checked. Each clue fits 3 places and each pair fits 2, so only place 2 fits all three.
// 0 blue 1 round, 1 pink 2 oval, 2 yellow 4 oval,
// 3 pink 1 round, 4 blue 2 round, 5 pink 3 oval.
// more on the right: 0, 1, 2. Even stones: 1, 2, 4. No pink: 0, 2, 4.
function fallbackPuzzle() {
  return {
    burrows: [
      { flower: "blue", stones: 1, door: "round" },
      { flower: "pink", stones: 2, door: "oval" },
      { flower: "yellow", stones: 4, door: "oval" },
      { flower: "pink", stones: 1, door: "round" },
      { flower: "blue", stones: 2, door: "round" },
      { flower: "pink", stones: 3, door: "oval" }
    ],
    home: 2,
    clues: [
      {
        kind: "place",
        where: "more-on-right",
        text: "There are more burrows on my right than on my left."
      },
      {
        kind: "odd-even",
        parity: "even",
        text: "I have an even number of stones."
      },
      {
        kind: "not-colour",
        colour: "pink",
        text: "I have no pink flowers."
      }
    ]
  };
}
