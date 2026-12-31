// The lost baby rabbit: six burrows in the bank, a few remembered clues, one home. She crosses out what cannot be right.
import { mergeGeometries } from './three/addons/utils/BufferGeometryUtils.js';
import { makeBurrows, fits } from './riddle2.js';
export const STOP = 34.5; // where the unicorn stops
const MID = 29.9, PITCH = 1.2, X = 3.75; // the row, metres into the 60 m piece
export const clearing = (x, z) => (x > 1.9 && x < 5 && z > MID - 3.7 && z < MID + 3.7) || (x > .85 && x < 2 && z > MID - 1.1 && z < MID + 1.1); // no plants in front of the doors

// Show just the distinguishing feature. The rabbit sits on the plain home next door.
function picture({ where, feature, value, not }) {
  const mound = '<path d="M1 47Q2 13 27 13T53 47Z" fill="#aa8357" stroke="#795637" stroke-width="2"/>';
  let mark = '';
  if (feature === 'door') mark = `<ellipse cx="27" cy="31" rx="${value === 'oval' ? 8 : 14}" ry="14" fill="#23180e" stroke="#694425" stroke-width="3"/>`;
  else if (feature === 'flower') {
    const color = { pink: '#f0559c', yellow: '#ffc414', blue: '#3d62f0' }[value];
    mark = '<path d="M27 46V27" stroke="#42682c" stroke-width="4"/>';
    for (let i = 0; i < 5; i++) mark += `<ellipse cx="27" cy="15" rx="7" ry="10" transform="rotate(${72*i} 27 25)" fill="${color}" stroke="#613f383d"/>`;
    mark += '<circle cx="27" cy="25" r="5" fill="#fff2a6" stroke="#a86c27"/>';
  } else for (let i = 0; i < value; i++) mark += `<ellipse cx="${27 + (i-(value-1)/2)*12}" cy="39" rx="5.6" ry="6" fill="white" stroke="#665240"/>`;
  if (not) mark += '<path d="M7 6L47 46M47 6L7 46" stroke="#da3748" opacity=".8" stroke-linecap="round" stroke-width="5"/>';
  const next = where === 'next', bunny = `<g transform="translate(0 5)">${mound}<g fill="#f5e5cf" stroke="#674938" stroke-width="1.6"><ellipse cx="22" cy="6" rx="4" ry="10"/><ellipse cx="32" cy="6" rx="4" ry="10"/><ellipse cx="27" cy="18" rx="12" ry="10"/></g><circle cx="22" cy="17" r="1.6"/><circle cx="32" cy="17" r="1.6"/><circle cx="27" cy="21" r="2" fill="#c27972"/></g>`;
  return `<svg aria-hidden="true" viewBox="0 0 112 54">${next ? bunny : ''}<g transform="translate(${next ? 58 : 29} 5)">${mound}${mark}</g></svg>`;
}
export function createHome(c) {
  const { THREE, $, sst, clamp, mix, ground, scene, burst, play, names, rabbit, rocks, rockMat, logMat, st, say, safe, go } = c, { sin, PI, min, max, abs, hypot, atan2, ceil } = Math;
  const place = new THREE.Group(), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), S = new THREE.Vector3(), V = new THREE.Vector3(), col = new THREE.Color(); scene.add(place);
  const spots = [0, 1, 2, 3, 4, 5].map((i) => { const z = MID + (i - 2.5) * PITCH; return new THREE.Vector3(X, ground(X - .5, z) - .03, z); });
  const many = (g, m, n) => { const o = new THREE.InstancedMesh(g, m, n); o.frustumCulled = false; place.add(o); return o; };
  const set = (o, i, x, y, z, sx, sy, sz, rx = 0, ry = 0, rz = 0) => o.setMatrixAt(i, M.compose(V.set(x, y, z), Q.setFromEuler(E.set(rx, ry, rz)), S.set(sx, sy, sz)));
  const flat = (color, more) => new THREE.MeshLambertMaterial({ color, ...more });
  // earth mounds
  const rock = rocks[1]; rock.computeBoundingBox(); const b = rock.boundingBox.getSize(new THREE.Vector3()), mid = rock.boundingBox.getCenter(new THREE.Vector3());
  const mound = many(rock, rockMat, 6); spots.forEach((p, i) => { const k = 1 + .06 * sin(i * 2.3); set(mound, i, p.x + .42 - mid.x * 1.45 / b.x, p.y + .46 - mid.y * 1.45 * k / b.y, p.z - mid.z * 1.3 / b.z, 1.45 / b.x, 1.45 * k / b.y, 1.3 / b.z); });
  const knobbly = (g) => { const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const a = atan2(p.getY(i), p.getZ(i)), k = 1 + .035 * sin(a * 5 + 1) + .025 * sin(a * 11); p.setXYZ(i, p.getX(i) * (1 + .3 * sin(a * 7)), p.getY(i) * k, p.getZ(i) * k); } g.computeVertexNormals(); return g; };
  // doors: a short tunnel, a dark inside, a wooden rim
  const tube = many(new THREE.CylinderGeometry(.5, .56, 1, 26, 1, true).rotateZ(PI / 2), rockMat, 6), dark = many(new THREE.CircleGeometry(.5, 26).rotateY(-PI / 2), new THREE.MeshBasicMaterial({ color: 0x0b0704 }), 6), rim = many(knobbly(new THREE.TorusGeometry(.5, .07, 7, 34).rotateY(PI / 2)), logMat, 6);
  // flowers beside the door, and pale round stones on its other side
  const paint = (g, r, gr, bl) => { g = g.toNonIndexed(); g.deleteAttribute('uv'); const n = g.attributes.position.count; g.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: n * 3 }, (_, i) => [r, gr, bl][i % 3]), 3)); return g; };
  const head = mergeGeometries([...[0, 1, 2, 3, 4].map((k) => paint(new THREE.CircleGeometry(.036, 9).scale(1, 1.25, 1).translate(0, .046, 0).rotateZ(k * PI * .4), 1, 1, 1)), paint(new THREE.CircleGeometry(.024, 10).translate(0, 0, .008), .75, .42, .04)]).rotateY(-PI / 2);
  const bloom = many(head, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }), 36), stem = many(new THREE.CylinderGeometry(.006, .008, 1, 5).translate(0, .5, 0), flat(0x4d7a24), 36), pebble = many(new THREE.IcosahedronGeometry(1, 2), flat(0xd9d5c8), 24);
  const COLOUR = { blue: 0x3d62f0, yellow: 0xf2bd12, pink: 0xf0559c };
  function dress(list) { list.forEach((w, i) => {
    const p = spots[i], oval = w.door === 'oval', dw = oval ? .44 : .66, dh = oval ? .92 : .66, y = p.y + dh / 2 - .03, front = p.x - .50;
    set(tube, i, front + .34, y, p.z, .68, dh, dw); set(dark, i, front + .07, y, p.z, 1, dh * .99, dw * .99); set(rim, i, front, y, p.z, 1, dh, dw);
    for (let k = 0; k < 6; k++) { const a = k * 2.4, z = p.z - (oval ? .33 : .42) + .075 * sin(a), x = front - .05 - .04 * k, g = ground(x, z), h = .20 + .30 * ((k * .37) % 1); set(stem, i * 6 + k, x, g, z, 1, h, 1); set(bloom, i * 6 + k, x - .01, g + h, z, 1.45, 1.45, 1.45, 0, .25 * sin(a * 3), .25); bloom.setColorAt(i * 6 + k, col.set(COLOUR[w.flower])); }
    for (let k = 0; k < 4; k++) { const on = k < w.stones, x = front - .24 - .03 * (k & 1), z = p.z + .05 + .16 * (k - (w.stones - 1) / 2); set(pebble, i * 4 + k, x, ground(x, z) + .045, z, on ? .075 : 0, on ? .062 : 0, on ? .07 : 0, 0, k); }
  }); for (const o of [tube, dark, rim, stem, bloom, pebble]) o.instanceMatrix.needsUpdate = true; bloom.instanceColor.needsUpdate = true; }

  // ---------- the puzzle
  let puzzle = null, out = [], wrong = 0, wait = 0, hint = -1, path = [], hopT = 0, target = 0, right = false, told = false, air = 0, lift = 0, t = 0, asking = false, missed = false;
  const WAIT = new THREE.Vector3(1.5, 0, MID), A = new THREE.Vector3(), pos = new THREE.Vector3(); WAIT.y = ground(WAIT.x, WAIT.z); pos.copy(WAIT); let yaw = -PI / 2, want = -PI / 2;
  const doors = spots.map((_, i) => { const e = document.createElement('button'); e.className = 'door'; e.setAttribute('aria-label', `Burrow ${i + 1}`); e.onclick = () => cross(i); $('doors').append(e); return e; });
  const name = () => safe(names.get('rabbit') || 'The baby rabbit'), left = () => [0, 1, 2, 3, 4, 5].filter((i) => !out[i]);
  const phases = ['call', 'seek', 'try', 'back', 'hug'];
  let first = true, reading = 0, shown = 3;
  function paintAll() { doors.forEach((e, i) => { e.classList.toggle('out', !!out[i]); e.setAttribute('aria-pressed', !!out[i]); }); $('clues').innerHTML = `<b>${st.phase === 'back' || (hint >= 0 && missed) ? `Not this one. Look at clue ${hint + 1} again.` : `${name()} remembers:`}</b><ol>${puzzle.clues.map((q, i) => `<li${i === hint ? ' class="lit"' : ''} style="visibility:${i < shown ? 'visible' : 'hidden'}">${picture(q)}${safe(q.text)}</li>`).join('')}</ol><small>Tap the burrows that are wrong.</small>`; $('go').className = ''; $('go').textContent = 'This is home!'; $('go').hidden = left().length !== 1 || st.phase !== 'seek'; }
  function cross(i) { if (st.phase !== 'seek') return; out[i] = !out[i]; hint = -1; missed = false; play('pick'); paintAll(); }
  const home = { STOP, go() { if (st.phase !== 'seek' || left().length !== 1) return; if (shown < 3) { shown = 3; paintAll(); } target = left()[0]; right = target === puzzle.home; $('go').hidden = $('help').hidden = true; say(''); walk(new THREE.Vector3(X - 1.0, 0, spots[target].z)); go('try'); t = 0; },
    // help: one clue lights up, and it rules out one more burrow
    help() { if (st.phase !== 'seek') return; out[puzzle.home] = missed = false; const i = left().find((k) => k !== puzzle.home); if (i !== undefined) { hint = puzzle.clues.findIndex((_, k) => !fits(puzzle, k, i)); out[i] = true; } play('sparkle'); wait = -20; $('help').hidden = true; paintAll(); },
    start() { go('call'); t = 0; told = false; pos.copy(WAIT); yaw = want = -PI / 2; puzzle = makeBurrows(Math.random); out = []; wrong = wait = 0; hint = -1; missed = false; dress(puzzle.burrows); }, puzzle: () => puzzle, out: () => left() };
  function walk(to) { A.copy(pos); const n = max(1, ceil(hypot(to.x - pos.x, to.z - pos.z) / .62)); path = Array.from({ length: n }, (_, k) => { const u = (k + 1) / n, p = new THREE.Vector3(mix(pos.x, to.x, u), 0, mix(pos.z, to.z, u)); p.y = ground(p.x, p.z); return p; }); hopT = -.15; }
  function hop(dt) { if (!path.length) return true; hopT += dt / .40; if (hopT < 0) return false; const p = path[0], u = min(1, hopT); want = atan2(p.x - A.x, p.z - A.z); pos.lerpVectors(A, p, sst(u, .1, .85)); air = u > .1 && u < .85 ? (u - .1) / .75 : 0; lift = .20 * sin(PI * air); pos.y += lift;
    if (u >= 1) { air = lift = 0; pos.copy(p); A.copy(p); path.shift(); hopT = -.12; play('pick'); } return !path.length; }
  home.update = (dt, now, copy) => {
    t += dt; place.position.set(0, copy * c.RISE, copy * c.P); let happy = 0;
    const ph = st.phase;
    if (ph === 'call') { if (!st.cam && c.z() > STOP - 12) st.cam = [[-.75, .85, -5.0], [2.3, .42, -4.5], 44]; if (c.z() >= STOP - .05) { st.face = 1.75; if (!told) { told = true; t = 0; say(names.get('rabbit') ? `${name()} is lost again!` : 'A baby rabbit cannot find its home!'); } if (t > 2.8) { say(''); want = PI / 2 + .5; st.cam = [[-2.4, 2.2, -4.6], [3.9, 1.28, -4.6], 75]; $('clues').hidden = $('doors').hidden = false; go('seek'); wait = reading = 0; shown = first ? 1 : 3; first = false; paintAll(); } } }
    else if (ph === 'seek') {
      if (shown < 3 && (reading += dt) >= 1.6 * shown) $('clues').querySelectorAll('li')[shown++].style.visibility = 'visible';
      wait += dt; if ($('help').hidden && (wait > 75 || (wrong > 1 && wait > 0))) { $('help').textContent = `✨ Ask ${names.get('name')}`; $('help').hidden = false; } }
    else if (ph === 'try') { if (hop(dt)) { if (right) { $('clues').hidden = $('doors').hidden = true; for (let i = 0; i < 5; i++) burst(V.set(X - .7, spots[target].y + .5 + place.position.y, spots[target].z + (i - 2) * .25 + place.position.z), 1); say('Home at last. You did it!'); play('happy'); st.cam = [[.5, .95, spots[target].z - STOP - .8], [3.2, .62, spots[target].z - STOP + .12], 48]; go('hug'); t = 0; }
        else { wrong++; missed = true; hint = puzzle.clues.findIndex((_, k) => !fits(puzzle, k, target)); play('no'); walk(WAIT); go('back'); paintAll(); } } }
    else if (ph === 'back') { if (hop(dt)) { want = PI / 2 + .5; go('seek'); out[target] = false; paintAll(); } }
    else if (ph === 'hug') { happy = 1; want = -PI / 2 - .45; if (t > 4.6 && !asking) { asking = true; const on = () => { asking = false; say(''); c.done(); }; if (names.get('rabbit')) on(); else { say(''); names.ask('rabbit', 'What is the rabbit’s name?', 'Hello!').then(on); } } }
    place.visible = rabbit.root.visible = phases.includes(ph) || abs(place.position.z + MID - c.camera.position.z) < 26;
    yaw += atan2(sin(want - yaw), Math.cos(want - yaw)) * (1 - Math.exp(-dt * 8)); rabbit.root.position.set(pos.x, pos.y + place.position.y, pos.z + place.position.z); rabbit.root.rotation.y = yaw; rabbit.move(now, air, happy, lift);
  };
  home.labels = (put) => { if (!$('doors').hidden) spots.forEach((p, i) => put(doors[i], V.set(p.x - .4, p.y + .38, p.z))); };
  dress(makeBurrows(Math.random).burrows); $('doors').hidden = $('clues').hidden = true;
  return home;
}
