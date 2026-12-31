// The story round the ride: saddle up, climb on, and a lost fawn to bring across the stream.
import { makeRiddle, walk } from './riddle.js';
import { createHome } from './burrows.js';
const STOP = 48.2, ROWZ = 46, PITCH = 1.15; // where the unicorn stops and where the stones lie, metres into the 60 m piece
const FIRST = 40, AGAIN = 150, VISITS = 4; // seconds of riding before the first and the next meetings; meetings in one sitting

export function createStory(c) { // c: what woods.js shares
  const { THREE, $, sst, clamp, mix, tack, seat, hips, fawn, level, ground, centre, halfW, scene, uni, burst, play, names } = c, { sin, cos, PI, min, max, abs } = Math;
  const st = { phase: 'ride', stopAt: null, cam: null, face: 0, off: 0, busy: () => st.phase !== 'ride' };
  let t = 0, rode = 0, met = 0, due = c.soon ? 0 : FIRST; const go = (p) => { st.phase = p; t = 0; };
  const say = (html, ms = 0) => { $('ask').innerHTML = html; $('ask').className = $('go').className = html.includes('<small>') ? 'side' : ''; $('ask').hidden = !html; clearTimeout(say.id); if (ms) say.id = setTimeout(() => say(''), ms); };
  const safe = (s) => s.replace(/[&<>]/g, (k) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[k]);
  const V = new THREE.Vector3(), W = new THREE.Vector3(), Q0 = new THREE.Quaternion(), Q1 = new THREE.Quaternion(), Q2 = new THREE.Quaternion(), ID = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0);

  // ---------- saddling up
  const KIT = { cloth: [tack.cloth], saddle: [tack.saddle, tack.stirhang], bridle: [tack.bridle] }, worn = {};
  const drops = [];
  function dressed(all) { for (const k in KIT) { worn[k] = all; for (const m of KIT[k]) m.visible = all; } tack.stir.visible = tack.reins.visible = all; tack.stirhang.visible = false; }
  function wear(k) {
    if (k === 'saddle' && !worn.cloth) { say('Ouch! A bare saddle would rub her back. What goes underneath?', 5000); play('no'); return false; }
    worn[k] = true; play('leather'); play('sparkle'); for (const m of KIT[k]) { m.visible = true; drops.push([m.userData.drop, 0]); m.userData.drop.value = .5; } burst(V.set(uni.position.x, uni.position.y + 1.7, uni.position.z), 1);
    if (worn.cloth && worn.saddle && worn.bridle) { say(`${safe(names.get('name'))} is ready!`); $('tray').hidden = true; $('go').textContent = 'Climb on!'; $('go').hidden = false; } else say('');
    return true;
  }
  for (const b of $('tray').children) {
    let from = null; const home = () => { b.style.transform = ''; b.classList.remove('held'); from = null; };
    b.onpointerdown = (e) => { if (from) return; from = [e.clientX, e.clientY, 0, e.pointerId]; b.classList.remove('nudge'); b.setPointerCapture(e.pointerId); b.classList.add('held'); };
    b.onpointermove = (e) => { if (from?.[3] !== e.pointerId) return; const x = e.clientX - from[0], y = e.clientY - from[1]; from[2] = max(from[2], Math.hypot(x, y)); b.style.transform = `translate(${x}px,${y}px) scale(1.12)`; };
    b.onpointercancel = b.onlostpointercapture = (e) => { if (from?.[3] === e.pointerId) home(); };
    b.onpointerup = (e) => { if (from?.[3] !== e.pointerId) return; const far = from[2], up = e.clientY < innerHeight * .74; home(); if (far < 12) { b.classList.remove('nudge'); void b.offsetWidth; b.classList.add('nudge'); say(`Drag it onto ${safe(names.get('name'))}`, 3000); } else if (up && wear(b.dataset.k)) b.hidden = true; };
  }
  st.saddleUp = () => { dressed(false); for (const b of $('tray').children) b.hidden = false; $('tray').hidden = false; $('view').hidden = true; st.off = 1; st.cam = [[5.0, 1.7, .5], [0, 1.22, .05], 52]; say(`Get ${safe(names.get('name'))} ready to ride`); go('dress'); };
  $('go').onclick = () => { if (st.phase === 'dress') { $('go').hidden = true; say(''); play('sparkle'); go('mount'); } else if (st.phase === 'puzzle' && picks.length === 4) send(); else home.go(); };

  // the girl on her own feet beside the unicorn (u = 1) floating up into the saddle (u = 0)
  const DIR = {}, DOWN = { thigh: [0, -1, .03], shin: [0, -1, -.05], arm: [.16, -1, .02], fore: [.05, -1, .32] };
  for (const s of ['L', 'R']) for (const [n, next] of [['thigh', 'shin'], ['shin', 'foot'], ['arm', 'fore'], ['fore', 'hand']]) { const m = s === 'L' ? 1 : -1, d = DOWN[n]; DIR[n + s] = new THREE.Quaternion().setFromUnitVectors(seat[next + s].at.clone().sub(seat[n + s].at).normalize(), V.set(d[0] * m, d[1], d[2]).normalize()); }
  st.stand = (now) => {
    const u = st.off; if (u <= 0) return; const P = seat.pelvis, k = sst(u, .1, .9), lift = u < 1 ? (.62 * sin(PI * u) ** 1.2) : 0;
    P.b.position.copy(P.p).add(V.set(mix(0, .98, k), mix(0, .965 - hips.y, sst(u, 0, .85)) + lift, mix(0, .62 - hips.z, k)).applyQuaternion(P.i));
    c.pose('pelvis', 0, 1.0 * k); c.pose('waist', -.13 * k); c.pose('chest', -.12 * k + .012 * sin(now * 1.9) * k); c.pose('head', .06 * k, (-.25 + .12 * sin(now * .6)) * k, .04 * sin(now * .9) * k);
    for (const s of ['L', 'R']) for (const [a, b, e] of [['thigh', 'shin', 'foot'], ['arm', 'fore', 'hand']]) {
      Q0.copy(ID).slerp(DIR[a + s], k); c.pose(a + s, 0, 0, 0, Q0); Q1.copy(ID).slerp(DIR[b + s], k); Q2.copy(Q0).invert().multiply(Q1); c.pose(b + s, 0, 0, 0, Q2); if (e === 'foot') c.pose(e + s, 0, 0, 0, Q1.invert()); }
  };

  // ---------- the crossing: twelve stones, each changes the running number
  const near = centre(ROWZ) + halfW(ROWZ), far = centre(ROWZ) - halfW(ROWZ), place = new THREE.Group(), stones = []; scene.add(place);
  for (let i = 0; i < 4; i++) for (let r = 0; r < 3; r++) {
    const m = new THREE.Mesh(c.rocks[[0, 1, 3][(i + r) % 3]], c.rockMat), z = ROWZ + (r - 1) * PITCH + (i % 2 ? .06 : -.06), x = far + (i + .5) * (near - far) / 4; m.receiveShadow = true;
    m.geometry.computeBoundingBox(); const b = m.geometry.boundingBox.getSize(V); m.scale.set(.86 / b.x, .42 / b.y, .92 / b.z); m.rotation.y = (i + r * 2) % 4 < 2 ? 0 : PI; const top = level(z) + .17; m.position.set(x, top - m.geometry.boundingBox.max.y * m.scale.y, z); place.add(m);
    const chip = document.createElement('button'); chip.className = 'chip'; chip.onclick = () => pick(i, r); $('chips').append(chip); stones.push({ i, r, m, chip, y0: m.position.y, at: new THREE.Vector3(x, top, z), dip: 0 }); }
  const stone = (i, r) => stones[i * 3 + r], SAFE = new THREE.Vector3(near + .75, 0, ROWZ), LOST = new THREE.Vector3(far - .5, 0, ROWZ); SAFE.y = ground(SAFE.x, SAFE.z); LOST.y = ground(LOST.x, LOST.z);
  let rid = null, picks = [], wrong = 0, wait = 0, hops = [], hopT = 0, lit = null, running = 0, right = false; const fpos = LOST.clone(); let fyaw = 1.35, fwant = 1.35;
  const label = (s) => ({ '+': '+', '-': '−', '*': '×' })[s.op] + s.n;
  const task = () => { const n = safe(names.get('fawn') || 'The fawn'); return `<b>${n} has ${rid.start}. Get to ${rid.goal}!</b><small>Each stone changes the number.<br>Pick 4 stones, from far to near.<br>Every hop goes straight or one stone sideways.</small>`; };
  function paint() { for (const s of stones) { s.chip.classList.toggle('on', picks[s.i] === s.r); s.chip.classList.toggle('lit', lit === s); s.chip.setAttribute('aria-pressed', picks[s.i] === s.r); } $('go').hidden = picks.length < 4 || st.phase === 'hops'; $('go').textContent = 'Hop!'; }
  function pick(i, r) {
    if (st.phase !== 'puzzle') return;
    if (picks[i] === r) picks.length = i; else if (i > picks.length || (i && abs(picks[i - 1] - r) > 1)) { const e = stone(i, r).chip; e.classList.remove('no'); void e.offsetWidth; e.classList.add('no'); play('no'); return; } else { picks.length = i; picks[i] = r; }
    if (lit && i <= lit.i) lit = null; play('pick'); paint();
  }
  $('help').onclick = () => { if (st.phase !== 'puzzle') { home.help(); return; } let k = 0; while (k < picks.length && picks[k] === rid.path[k]) k++; picks.length = min(picks.length, k); if (k < 4) { lit = stone(k, rid.path[k]); burst(W.copy(lit.at).setY(lit.at.y + .2), 1); play('sparkle'); } paint(); wait = -20; $('help').hidden = true; };
  st.riddle = () => rid; st.lit = () => lit && [lit.i, lit.r];
  function begin() { st.cam = [[-.9, 4.9, -2.2], [-6.75, -.2, -2.2], 56]; rid = makeRiddle(Math.random); picks = []; wrong = 0; wait = 0; lit = null; stones.forEach((s) => { s.chip.textContent = label(rid.stones[s.i][s.r]); s.chip.hidden = false; }); say(task()); $('chips').hidden = false; paint(); go('puzzle'); }
  function send() { const way = picks.map((r, i) => stone(i, r)), sums = walk(rid, picks); right = sums[3] === rid.goal; go('hops'); $('help').hidden = true; lit = null; paint(); running = rid.start;
    hops = way.map((s, i) => [s.at, .62, () => { running = sums[i]; s.dip = 1; }]); hops.push(right ? [SAFE, .7, null] : [null, .7, null]); hopT = -.3; say(''); $('count').hidden = false; }
  const A = new THREE.Vector3(); let air = 0, lift = 0;
  function hopping(dt) {
    if (!hops.length) return true; const [to, T, land] = hops[0];
    if (hopT < 0) { hopT += dt; if (hopT >= 0) { hopT = 0; A.copy(fpos); } return false; }
    if (!to) { hopT += dt; if (hopT > 1.1) { hops = [...picks.slice(0, 3).map((r, i) => stone(i, r)).reverse().map((s) => [s.at, .42, null]), [LOST, .5, null]]; hopT = 0; A.copy(fpos); $('count').hidden = true; } return false; }
    hopT += dt / T; const u = min(1, hopT); fpos.lerpVectors(A, to, sst(u, .12, .9)); lift = .42 * sin(PI * clamp((u - .12) / .76, 0, 1)); fpos.y = mix(A.y, to.y, u) + lift; air = u > .12 && u < .9 ? (u - .12) / .78 : 0; fwant = Math.atan2(to.x - A.x, to.z - A.z);
    if (u >= 1) { air = lift = 0; land?.(); play(to === SAFE || to === LOST ? 'land' : 'stone'); burst(W.copy(to), .4); hops.shift(); hopT = hops.length ? (hops[0][0] ? -.16 : 0) : 0; if (hops.length && !hops[0][0]) { say(`That makes ${running}, not ${rid.goal}. Try another way!`); play('no'); } }
    return !hops.length;
  }
  st.newLap = () => { if (st.phase === 'ride' && !st.stopAt) { fpos.copy(LOST); fwant = fyaw = 1.35; } };

  // ---------- the rabbit takes turns with the fawn; whoever has no name yet comes first
  let zNow = 0, next = c.only || (names.get('fawn') && !names.get('rabbit') ? 'rabbit' : 'fawn');
  const rideOn = () => { met++; rode = 0; due = AGAIN; st.cam = null; st.face = 0; st.stopAt = null; $('view').hidden = false; next = next === 'fawn' ? 'rabbit' : 'fawn'; go('ride'); };
  const home = createHome({ ...c, st, say, safe, go, z: () => zNow, done: rideOn }); st.home = home;

  st.pending = () => st.auto && met < VISITS && rode > due - 3;
  // ---------- every frame
  st.update = (dt, now, z, woods) => {
    t += dt; zNow = z; const copy = z > ROWZ + 14 ? 1 : 0; place.position.set(0, copy * c.RISE, copy * c.P);
    for (let i = drops.length; i--;) { const d = drops[i]; d[1] = min(1, d[1] + dt / .6); const k = d[1]; d[0].value = .5 * (1 - k) ** 2 * abs(cos(k * PI * 1.5)); if (k >= 1) drops.splice(i, 1); }
    if (st.phase === 'mount') { st.off = 1 - clamp(t / 1.9, 0, 1); if (t < 1.7 && Math.random() < dt * 9) burst(V.set(uni.position.x + st.off * .9, uni.position.y + 1.2 + (1 - st.off), uni.position.z + .3), .35);
      if (st.off < .06 && !tack.reins.visible) { tack.stir.visible = tack.reins.visible = true; tack.stirhang.visible = false; }
      if (t > 2.6) { st.cam = null; st.stopAt = null; $('view').hidden = false; $('hint').style.opacity = 1; setTimeout(() => { $('hint').style.opacity = 0; }, 8000); go('ride'); } }
    else if (st.phase === 'ride') { rode += dt; if (woods && st.auto && met < VISITS && rode > due && z > 13 && z < 22) { $('hint').style.opacity = 0; $('view').hidden = true; if (next === 'rabbit') { st.stopAt = home.STOP; home.start(); } else { fpos.copy(LOST); fwant = 1.35; st.stopAt = STOP; go('meet'); } } }
    else if (st.phase === 'meet') { if (z > STOP - 12) st.cam = [[-4.4, 1.25, -1.5], [-8.8, .42, -2.2], 40]; if (z >= STOP - .05) { st.face = -1.45; if (!st.told) { st.told = 1; t = 0; say(names.get('fawn') ? `${safe(names.get('fawn'))} is stuck again!` : 'A baby deer is stuck across the stream!'); } if (t > 2.4) { st.told = 0; begin(); } } }
    else if (st.phase === 'puzzle') { wait += dt; if ($('help').hidden && !lit && (wait > 60 || (wrong > 1 && wait > 0))) { $('help').textContent = `✨ Ask ${names.get('name')}`; $('help').hidden = false; } }
    else if (st.phase === 'hops') { if (hopping(dt)) { $('count').hidden = true; if (right) { $('chips').hidden = true; for (let i = 0; i < 5; i++) burst(V.set(SAFE.x + (i - 2) * .3, SAFE.y + .6, SAFE.z), 1); fwant = .95; say(`${rid.start} became ${rid.goal}. You did it!`); play('happy'); st.cam = [[-6.7, 1.45, -5.2], [-1.6, .95, -.5], 52]; go('thanks'); } else { wrong++; fwant = 1.35; picks = []; go('puzzle'); paint(); say(task()); } } }
    else if (st.phase === 'thanks' && t < 4.6) { if (t > 1.6) fwant = 2.6; } // first a look at the unicorn, then her face
    else if (st.phase === 'thanks' && !st.asking) { st.asking = true; const on = () => { st.asking = false; say(''); rideOn(); }; if (names.get('fawn')) on(); else { say(''); names.ask('fawn', 'What is the fawn’s name?', 'Hello!').then(on); } }
    home.update(dt, now, copy);
    // the fawn
    fyaw += (fwant - fyaw) * (1 - Math.exp(-dt * 7)); fawn.root.position.set(fpos.x, fpos.y + place.position.y, fpos.z + place.position.z); fawn.root.rotation.y = fyaw; fawn.move(now, air, st.phase === 'thanks' ? 1 : 0, lift);
    place.visible = fawn.root.visible = st.phase !== 'ride' || abs(place.position.z + ROWZ - c.camera.position.z) < 26; // costs nothing while far away
    for (const s of stones) { if (s.dip > 0) s.dip = max(0, s.dip - dt * 1.6); s.m.position.y = s.y0 - .05 * sin(PI * s.dip); }
  };
  const put = (e, p) => { V.copy(p).project(c.camera); e.style.transform = `translate(-50%,-50%) translate(${((V.x + 1) * innerWidth / 2).toFixed(1)}px,${((1 - V.y) * innerHeight / 2).toFixed(1)}px)`; };
  st.labels = () => { home.labels(put); if ($('chips').hidden) return; for (const s of stones) put(s.chip, W.copy(s.at).setY(s.at.y + .06)); if (!$('count').hidden) { if ($('count').textContent !== String(running)) $('count').textContent = running; put($('count'), W.copy(fawn.root.position).setY(fawn.root.position.y + 1.25)); } };
  $('chips').hidden = true; dressed(true);
  return st;
}
