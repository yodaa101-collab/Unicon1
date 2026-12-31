// The lost rabbit's puzzle: six different burrows and three plain clues that only together leave one home.
const P = [0, 1, 2, 3, 4, 5], VALUES = { door: ['round', 'oval'], flower: ['pink', 'blue', 'yellow'], stones: [1, 2, 3, 4] };
const thing = (f, v) => f === 'door' ? `${v === 'oval' ? 'an' : 'a'} ${v} door` : f === 'flower' ? `${v} flowers` : `${v} stone${v > 1 ? 's' : ''}`;
const clue = (where, not, feature, value) => ({ where, not, feature, value,
  text: where === 'next' ? `Next door has ${thing(feature, value)}.` : not ? `I do not have ${thing(feature, value)}.` : feature === 'door' ? `My door is ${value}.` : `I have ${thing(feature, value)}.` });
const ALL = Object.entries(VALUES).flatMap(([f, vs]) => vs.flatMap((v) => [clue('me', false, f, v), clue('next', false, f, v), ...(f === 'door' ? [] : [clue('me', true, f, v)])]));
const EACH = VALUES.door.flatMap((door) => VALUES.flower.flatMap((flower) => VALUES.stones.map((stones) => ({ flower, stones, door }))));
const holds = (burrows, q, p) => q.where === 'next' ? [p - 1, p + 1].some((k) => burrows[k]?.[q.feature] === q.value) : (burrows[p][q.feature] === q.value) !== q.not;

export const fits = (puzzle, clueIndex, place) => holds(puzzle.burrows, puzzle.clues[clueIndex], place);

export function makeBurrows(rnd) {
  const pick = (a) => a[Math.floor(rnd() * a.length)];
  // the harder of three shapes each time: a "not" clue, a "next door" clue, or one of each
  const shape = pick([['not'], ['next'], ['not', 'next']]), kind = (k) => ALL.filter((q) => k === 'not' ? q.not : k === 'next' ? q.where === 'next' : q.where === 'me' && !q.not), home = pick(P);
  for (let n = 0; n < 3000; n++) {
    const rest = EACH.slice(), burrows = P.map(() => rest.splice(Math.floor(rnd() * rest.length), 1)[0]);
    const clues = ['me', ...(shape.length < 2 ? ['me'] : []), ...shape].map((k) => pick(kind(k))), own = clues.filter((q) => q.where === 'me').map((q) => q.feature);
    if (new Set(own).size < own.length || new Set(clues.map((q) => q.feature)).size < 2) continue;
    const left = (...I) => P.filter((p) => I.every((i) => holds(burrows, clues[i], p))), all = left(0, 1, 2);
    if (all.length === 1 && all[0] === home && [[0, 1], [0, 2], [1, 2]].every((I) => left(...I).length > 1) && [0, 1, 2].every((i) => left(i).length < 6)) return { burrows, home, clues };
  }
  // round: 0 1 2 3, pink: 0 1 4, next to blue: 1 2 3 4 -> only 1
  return { burrows: [['pink', 1, 'round'], ['pink', 2, 'round'], ['blue', 3, 'round'], ['blue', 1, 'round'], ['pink', 3, 'oval'], ['yellow', 4, 'oval']].map(([flower, stones, door]) => ({ flower, stones, door })), home: 1, clues: [clue('me', false, 'door', 'round'), clue('me', false, 'flower', 'pink'), clue('next', false, 'flower', 'blue')] };
}
