// Live woods test. The world is one 60 m piece of forest shown three times; the unicorn runs along +Z and wraps round unseen.
import * as THREE from 'three';
import { GLTFLoader } from './three/addons/loaders/GLTFLoader.js';
import { createValley, edges, widths, fall, waterY, bankDistance, riverCenter, riverHalf } from './valley.js';
import { bend, trail, hills, BEND, SUN, AIR, time, lap, lightMap, lit } from './air.js';
import { createStream } from './stream.js';
import { createMagic } from './magic.js';
import { createStory } from './story.js';
import { createFawn } from './fawn.js';
import { clearing } from './burrows.js';
import { createSound } from './sound.js';

const Q = new URLSearchParams(location.search), num = (k, d) => (Q.has(k) ? +Q.get(k) : d);
const low = Q.get('q') === 'low', frozen = Q.has('t') ? +Q.get('t') : null;
const P = 60, RISE = .6, WATER = -.55, STRIDE = 3.84, LOOP = 16 / 30, SPEED = STRIDE / LOOP, W = Math.PI * 2 / P;
const $ = (id) => document.getElementById(id), { sin, cos, abs, hypot, min, max, PI, floor } = Math;
const clamp = (x, a, b) => min(b, max(a, x)), sst = (x, a, b) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const mix = (a, b, t) => a + (b - a) * t;
function rng(a) { return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

// ---------- renderer
const gl = new THREE.WebGLRenderer({ canvas: $('c'), antialias: true, powerPreference: 'high-performance' });
gl.toneMapping = THREE.ACESFilmicToneMapping; gl.toneMappingExposure = 1.2;
gl.shadowMap.enabled = true; gl.shadowMap.type = THREE.PCFShadowMap; gl.info.autoReset = false;
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(40, 1, .1, 140);
scene.fog = new THREE.Fog(0x8fae9f, 1, 100);
const sun = new THREE.DirectionalLight(0xffd59a, 5.2); scene.add(sun, sun.target);
sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); sun.shadow.bias = -.0006; sun.shadow.normalBias = .07; sun.shadow.radius = 4;
Object.assign(sun.shadow.camera, { left: -3.2, right: 3.2, top: 3.2, bottom: -3.2, near: 1, far: 16 });
scene.add(new THREE.HemisphereLight(0xb9dccb, 0x55632f, 2.0));
const shadeSky = new THREE.Mesh(new THREE.SphereGeometry(110, 32, 20), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, toneMapped: true, uniforms: { uHills: hills, fogNear: { value: 0 } },
  vertexShader: 'varying vec3 d; void main(){ d = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
  fragmentShader: `#define HILLS\nvarying vec3 d; ${AIR} void main(){ gl_FragColor = vec4(grade(airColor(normalize(d), 1.)), 1.); gl_FragColor.rgb = toneMapping(gl_FragColor.rgb);\n#include <colorspace_fragment>\n}` }));
shadeSky.frustumCulled = false; shadeSky.renderOrder = .9; scene.add(shadeSky);

// ---------- loading
const load = new THREE.TextureLoader(), aniso = min(8, gl.capabilities.getMaxAnisotropy());
const tex = (n, color = true, repeat = true) => load.loadAsync(`./tex/${n}.webp`).then((t) => {
  t.colorSpace = color ? THREE.SRGBColorSpace : THREE.NoColorSpace; if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = aniso; return t; });
const names = ['body', 'hair', 'spray', 'fern', 'floor', 'mud', 'rock', 'log', 'stump', 'strands', 'tack', 'rider', 'fawn', 'rabbit'], datas = ['fur', 'hair_n', 'bark', 'bark_n', 'light', 'rock_n', 'mud_n'];
const [gW, gU, gF, gR, ...ts] = await Promise.all([new GLTFLoader().loadAsync('./woods.glb'), new GLTFLoader().loadAsync('./unicorn.glb'), new GLTFLoader().loadAsync('./fawn.glb'), new GLTFLoader().loadAsync('./rabbit.glb'), ...names.map((n) => tex(n)), ...datas.map((n) => tex(n, false))]);
const T = Object.fromEntries([...names, ...datas].map((n, i) => [n, ts[i]]));
for (const n of ['body', 'hair', 'hair_n', 'rock', 'rock_n', 'log', 'stump', 'strands', 'tack', 'rider', 'fawn', 'rabbit']) T[n].flipY = false;
lightMap.value = T.light;
const parts = {}; gW.scene.traverse((o) => { if (o.isMesh) { o.updateWorldMatrix(true, false); parts[o.name] = o.geometry.applyMatrix4(o.matrixWorld); } });

// ---------- shape of the land (same recipe as the film)
const wave = (() => { const r = rng(5), g = Array.from({ length: 7 }, () => [r() * 2 - 1, Math.round((r() * 2 - 1) * 9), r() * 6.3]);
  return (x, z, f, s) => { let o = 0; for (const [a, b, c] of g) o += sin(x * f * a * 1.6 + z * W * Math.round(b * f * 1.1 + Math.sign(b)) + c + s); return o / 2.6; }; })();
const centre = (z) => -5.3 + 1.1 * sin(z * W + .6) + .5 * sin(z * W * 2);
const stream = createStream(THREE, { length: P, width: 4, center: centre, sun: SUN, seed: 3, quality: low ? 'low' : 'high', rocks: false });
const wrap = (z) => z - floor(z / P) * P, climb = (z) => floor(z / P) * RISE;
const level = (z) => WATER + stream.waterLevel(wrap(z)) + climb(z);
const pathY = (z) => z * RISE / P;
function ground(x, z) {
  const d = abs(x - centre(z)) - stream.halfW(wrap(z));
  const land = pathY(z) + .045 * wave(x, z, .9, 1) * sst(abs(x), .7, 2) + 1.5 * sst(x, 1.6, 9) + .32 * wave(x, z, .35, 2) * sst(abs(x), 1.8, 6) + 1.6 * sst(-x, 9.5, 18);
  const wl = level(z); if (d < 0) return wl - .10 + d * .6;
  return mix(wl - .10, max(land, wl + .16), sst(d, 0, 1.15));
}
const dry = (x, z) => ground(x, z) > level(z) + .13;

// ---------- materials
const lam = (o) => new THREE.MeshLambertMaterial(o);
const floorMat = lit(lam({ map: T.floor, normalMap: T.mud_n, normalScale: new THREE.Vector2(.9, .9) }), {
  uniforms: { uMud: { value: T.mud }, uNoise: { value: T.bark } }, vertPars: 'attribute vec3 zone; varying vec3 vZone;', vert: 'vZone = zone;', pars: 'uniform sampler2D uMud, uNoise; varying vec3 vZone;',
  color: `{ vec3 mud = texture2D(uMud, vMapUv * 1.1).rgb, leaf = diffuseColor.rgb; float n = texture2D(uNoise, vMapUv * .5).g, n2 = texture2D(uNoise, vMapUv * .1).b;
    vec3 moss = mix(vec3(.03, .06, .008), vec3(.13, .20, .025), n);
    vec3 g = mix(leaf * vec3(.62, .75, .42), moss, smoothstep(.38, .60, n2 + (n - .5) * .4 + .10));
    float p = smoothstep(.35, .65, vZone.x + (n - .5) * .5);
    diffuseColor.rgb = mix(g, mud * mix(vec3(1.05, .92, .74), leaf * 2.2, .18), p) * mix(1., .45, vZone.y);
    vec3 field = mix(vec3(.023,.091,.012), vec3(.23,.365,.047), smoothstep(.20,.81,n2*.7+n*.3)) * (.60+.75*n);
    vec3 trail = vec3(.43,.235,.112)*(.53 + .73*n) + mud*.55;
    diffuseColor.rgb = mix(diffuseColor.rgb, mix(field,trail,p), vZone.z); }` });
const barkMat = lit(lam({ vertexColors: true }), { uniforms: { uBark: { value: T.bark }, uBarkN: { value: T.bark_n } }, vertPars: 'varying vec3 vNo;', vert: 'vNo = normal;', pars: 'uniform sampler2D uBark, uBarkN; varying vec3 vNo; float mossy;',
  color: `vec3 w2 = abs(vNo); float side = w2.x / (w2.x + w2.z + .001); side = smoothstep(.3, .7, side);
    vec2 u1 = vec2(vL.z, vL.y * .35) * .62, u2 = vec2(vL.x, vL.y * .35) * .62;
    vec3 b = mix(texture2D(uBark, u2).rgb, texture2D(uBark, u1).rgb, side); float fine = mix(texture2D(uBark, vL.xy * 1.6).g, texture2D(uBark, vL.zy * 1.6).g, side);
    float m = vColor.r - .2 + b.b * .62 + fine * .32; mossy = smoothstep(.62, .80, m);
    diffuseColor.rgb = mix(mix(vec3(.022, .014, .009), vec3(.17, .115, .075), b.r * (.7 + .5 * fine)), mix(vec3(.030, .055, .006), vec3(.17, .23, .03), fine), mossy);`,
  normal: `{ vec3 bn = mix(texture2D(uBarkN, u2).xyz, texture2D(uBarkN, u1).xyz, side) * 2. - 1.; vec3 tx = normalize((viewMatrix * vec4(mix(vec3(1., 0., 0.), vec3(0., 0., 1.), side), 0.)).xyz), ty = normalize((viewMatrix * vec4(0., 1., 0., 0.)).xyz);
    normal = normalize(normal + (tx * bn.x * sign(side > .5 ? 1. : 1.) + ty * bn.y) * mix(.75, .30, mossy)); }` });
const breeze = (a) => `{ float b = sin(uTime * 1.7 + wp.x * .8 + (wp.z + uLap) * .6) + .5 * sin(uTime * 3.1 + wp.x * 2.1); wp.x += b * ${a}; wp.z += b * ${a} * .6; }`;
const card = (map, back, sway, extra = '') => lit(lam({ map, alphaTest: .35, alphaToCoverage: true, side: THREE.DoubleSide }), { back, sway: breeze(sway), color: extra });
const leafMat = card(T.spray, 1.5, '.035', 'diffuseColor.rgb *= vec3(.95, 1., .7) * mix(1., .48, fogNear);');
const fernMat = card(T.fern, 1.0, 'transformed.y * .05', 'diffuseColor.rgb *= vec3(1.35, 1.65, .95) * (.35 + .65 * smoothstep(0., .5, vMapUv.y));');
const grassMat = lit(lam({ vertexColors: true, side: THREE.DoubleSide }), { back: 1.1, sway: breeze('transformed.y * .16') });
const petals = () => lit(lam({ vertexColors: true, side: THREE.DoubleSide }), { back: .5, sway: breeze('transformed.y * .12') }), petalMat = petals(), litterMat = petals(); // two, because only the litter has per-item shades
const mossTop = (k) => ({ uniforms: { uNoise: { value: T.bark } }, vertPars: 'varying vec3 vUp;', vert: `vUp = normal;
    #ifdef USE_INSTANCING
    vUp = normalize(mat3(instanceMatrix) * normal);
    #endif`, pars: 'uniform sampler2D uNoise; varying vec3 vUp;', color: `{ float n = texture2D(uNoise, vW.xz * .8 + vW.y * .5).g; float m = smoothstep(.35, .75, vUp.y * .8 + n * .6 - ${k});
    diffuseColor.rgb = mix(diffuseColor.rgb * 1.5, mix(vec3(.035, .065, .008), vec3(.16, .24, .03), n), m); }` });
const rockMat = lit(lam({ map: T.rock, normalMap: T.rock_n }), mossTop('.12')), logMat = lit(lam({ map: T.log }), mossTop('.42')), stumpMat = lit(lam({ map: T.stump }), mossTop('.30'));

// ---------- one 60 m piece
const piece = new THREE.Group(), layers = [], R = rng(11), U = (a, b) => a + (b - a) * R(), N = () => sqrtN(); function sqrtN() { return Math.sqrt(-2 * Math.log(1 - R())) * cos(6.2832 * R()); }
const xs = []; for (let i = 0; i <= 14; i++) xs.push(-46 + i * 2.4); for (let x = -12; x < 5; x += .24) xs.push(x); for (let i = 0; i <= 18; i++) xs.push(5 + i * 2.3);
function terrain(group, height, open) {
  const nz = open ? 120 : 150, nx = xs.length, pos = [], nor = [], uv = [], zone = [], idx = [];
  for (let j = 0; j <= nz; j++) for (const x of xs) { const z = j * P / nz, y = height(x, z), e = .12, n = new THREE.Vector3(height(x - e, z) - height(x + e, z), 2 * e, height(x, z - e) - height(x, z + e)).normalize();
    pos.push(x, y, z); nor.push(n.x, n.y, n.z); uv.push(x * .4, z * .4); zone.push(1 - sst(abs(x) + .22 * wave(x, z, 1.6, 5), .65, 1.3), 1 - sst(y - level(z), -.02, .22), open ? open(z) : 0); }
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx - 1; i++) { const a = j * nx + i; idx.push(a, a + nx, a + 1, a + 1, a + nx, a + nx + 1); }
  const g = new THREE.BufferGeometry(), A = (n, d, k) => g.setAttribute(n, new THREE.Float32BufferAttribute(d, k)); A('position', pos, 3); A('normal', nor, 3); A('uv', uv, 2); A('zone', zone, 3); g.setIndex(idx);
  const m = new THREE.Mesh(g, floorMat); m.receiveShadow = true; m.renderOrder = .8; group.add(m); return m; }
const floorMesh = terrain(piece, ground);
// Sample the same two triangles as the renderer, including the channel at each ford.
function floorHeight(mesh, x, u) {
  const p = mesh.geometry.attributes.position.array, n = xs.length;
  const i = x >= 5 ? 86 : 15 + floor((x + 12) / .24), v = u * (p.length / (3*n) - 1) / P;
  const j = floor(v), k = 3 * (j*n+i) + 1, a = (x-xs[i])/(xs[i+1]-xs[i]), b = v-j;
  const y = p[k], right = p[k+3], far = p[k+3*n];
  return a+b < 1 ? y+(right-y)*a+(far-y)*b : p[k+3*n+3]*(a+b-1)+right*(1-b)+far*(1-a);
}

// Clearance along each bank, sampled once per decimetre. Keep room for the head
// and hindquarters, then taper the approach over another four metres.
const left = new Float32Array(P*10).fill(2.2), right = new Float32Array(P*10).fill(2.2);
function avoid(side, edge, z, length) {
  if (edge >= 2.2) return;
  for (let i=0; i<side.length; i++) {
    const dz = abs(i/10-z);
    side[i] = min(side[i],mix(edge,2.2,sst(min(dz,P-dz)-length,1.6,5.6)));
  }
}
for (let i=0; i<left.length; i++) avoid(left,-centre(i/10)-stream.halfW(i/10)-.88,i/10,0);
const M4 = new THREE.Matrix4(), QT = new THREE.Quaternion(), EU = new THREE.Euler(), V1 = new THREE.Vector3(), V2 = new THREE.Vector3();
// items: [x, y, z, scale, yaw, tiltX, tiltZ]. slabs: split along the ride so that far slabs can show fewer.
function scatter(geo, mat, items, { slabs = 1, thin = 0, shade = 0, receive = false, near = 0, far = 90 } = {}) {
  for (let s = 0; s < slabs; s++) {
    const L = items.filter((p) => floor(p[2] / P * slabs) === s); if (!L.length) continue;
    const m = new THREE.InstancedMesh(geo, mat, L.length);
    L.forEach(([x, y, z, k, yaw, tx = 0, tz = 0], i) => { if (clearing(x, z)) k = 0; m.setMatrixAt(i, M4.compose(V1.set(x, y, z), QT.setFromEuler(EU.set(tx, yaw, tz, 'YXZ')), V2.set(k, k, k))); if (shade) m.setColorAt(i, new THREE.Color().setScalar(U(1 - shade, 1 + shade))); });
    if (mat === rockMat || mat === logMat || mat === stumpMat || mat === barkMat && !near) {
      const p = geo.attributes.position;
      L.forEach(([x,,z],i) => {
        if (abs(x)>7 || abs(x)<.5 || clearing(x,z)) return;
        m.getMatrixAt(i,M4);
        let edge=Infinity, length=0;
        for (let j=0;j<p.count;j++) {
          V1.fromBufferAttribute(p,j).applyMatrix4(M4);
          if (V1.y>pathY(V1.z)+2.75 || V1.y<pathY(V1.z)-.08) continue;
          edge=min(edge,abs(V1.x)); length=max(length,abs(V1.z-z));
        }
        avoid(x<0 ? left : right,edge-.46,z,length);
      });
    }
    m.computeBoundingSphere(); m.receiveShadow = receive; piece.add(m); m.userData = { thin, all: L.length, mid: (s + .5) * P / slabs, half: P / slabs / 2, near, far };
  }
}
const giants = [[4.6, 3.5, 2, 1, 1.05], [3.7, 14, 1, 4, 1], [5.4, 24, 0, 3, 1], [3.9, 35, 2, 5, 1.1], [5, 47, 1, 1, 1], [4.2, 56, 0, 2.2, .95], [-9.6, 7, 0, 5, 1], [-10, 18, 2, 2.6, 1.15], [-9.4, 29, 1, .5, 1], [-11.5, 42, 0, 1, 1], [-10.5, 55, 2, 4, 1]];
const trees = giants.map((t) => [...t]);
for (let i = 0; i < 2600 && trees.length < 135; i++) { const x = R() < .5 ? U(7, 40) : U(-42, -12.5), z = U(0, P); if (trees.every(([a, b]) => { const dz = abs(b - z); return hypot(a - x, min(dz, P - dz)) > 3.7 + .05 * abs(x); })) trees.push([x, z, R() < .72 || abs(x) > 16 ? 3 + floor(R() * 3) : floor(R() * 3), U(0, 6.3), U(.8, 1.25)]); }
'ABCDEF'.split('').forEach((c, k) => { const L = trees.filter((t) => t[2] === k).map(([x, z, , yaw, s]) => [x, ground(x, z) - .06, z, s, yaw]); const hero = k < 3;
  scatter(parts[`tree${c}_bark`], barkMat, L, hero ? { slabs: 4, far: 16 } : { slabs: 2, far: 72 }); if (hero) scatter(parts[`tree${c}_far`], barkMat, L, { slabs: 4, near: 16, far: 72 }); scatter(parts[`tree${c}_leaf`], leafMat, L, { slabs: 2, shade: .15, far: 72 }); });

function geo(pos, nor, col, uv) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); if (col) g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); if (uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); return g; }
function tuft(sd, blades, h) { const r = rng(sd), pos = [], nor = [], col = [];
  for (let b = 0; b < blades; b++) { const a = r() * 6.3, d = [cos(a), sin(a)], e = [-d[1], d[0]], ox = (r() - .5) * .16, oz = (r() - .5) * .16, H = h * (.55 + r() * .6), le = H * (.15 + r() * .6), w = .0055 + r() * .004, t = .25 + r() * .6;
    const at = (k, s, u) => { const q = le * k ** 2.2; pos.push(ox + d[0] * q + e[0] * w * s * u, H * k * (1 - .25 * k * le / H), oz + d[1] * q + e[1] * w * s * u); nor.push(d[0] * .3 + e[0] * s * .3, 1, d[1] * .3 + e[1] * s * .3); const c = t * (.3 + .7 * k), l = .35 + .65 * k; col.push(mix(.035, .19, c) * l, mix(.095, .33, c) * l, mix(.010, .04, c) * l); };
    at(0, -1, 1); at(0, 1, 1); at(.55, 1, .8); at(0, -1, 1); at(.55, 1, .8); at(.55, -1, .8); at(.55, -1, .8); at(.55, 1, .8); at(1, 0, 0); }
  return geo(pos, nor, col); }
const put = (n, fx, s0, s1, sink = 0) => { const L = []; for (let i = 0; i < n; i++) { const x = fx(), z = U(0, P); if (dry(x, z)) L.push([x, ground(x, z) - sink, z, U(s0, s1), U(0, 6.3), N() * .08, N() * .08]); } return L; };
const edge = (c, w) => () => (R() < .5 ? -1 : 1) * (c + abs(N()) * w), zone = (a, b, p = 1) => () => a + (b - a) * R() ** p, D = low ? .5 : 1;
[[1, 15, .17], [2, 17, .22], [3, 13, .30]].forEach(([s, b, h], i) => scatter(tuft(s, b, h), grassMat, [...put(1500 * D, edge(.98, .5), .7, 1.5), ...put(1500 * D, zone(1.3, 8.5, 1.5), .9, 1.8), ...put(1100 * D, zone(-3.4, -1.1), .8, 1.6), ...put(420 * D, zone(-8, -14), 1, 2), ...(i ? [] : put(60, zone(-.9, .9), .35, .6))].sort(() => R() - .5), { slabs: 5, thin: 1, receive: true }));
function fern(sd) { const r = rng(sd), pos = [], nor = [], uv = [], n = 9;
  for (let f = 0; f < n; f++) { const a = f * 6.283 / n + r() * .5, d = [cos(a), sin(a)], e = [-d[1], d[0]], L = .42 + r() * .3, w = .075 + r() * .02, up = .75 + r() * .5, c = floor(r() * 4) / 4, seg = 4, pt = (k) => [L * k * (1 - .1 * k), L * (up * k - .95 * k * k)];
    const at = (k, s) => { const [o, y] = pt(k); pos.push(d[0] * o + e[0] * w * s, y + abs(s) * .012, d[1] * o + e[1] * w * s); nor.push(d[0] * .35, 1, d[1] * .35); uv.push(c + .125 + s * .122, .01 + k * .98); };
    for (let i = 0; i < seg; i++) { const p = i / seg, q = (i + 1) / seg; at(p, -1); at(p, 1); at(q, 1); at(p, -1); at(q, 1); at(q, -1); } }
  return geo(pos, nor, null, uv); }
const nearTrees = (n) => { const L = []; for (let i = 0; i < n; i++) { const t = giants[floor(R() * giants.length)], a = U(0, 6.3), r = U(.9, 2.2), x = t[0] + r * cos(a), z = wrap(t[1] + r * sin(a)); if (abs(x) > 1.8 && dry(x, z)) L.push([x, ground(x, z), z, U(1.1, 1.9), U(0, 6.3)]); } return L; };
[1, 2].forEach((s) => scatter(fern(s), fernMat, [...nearTrees(75 * D), ...put(330 * D, zone(1.75, 10, 1.4), 1, 2.1), ...put(60 * D, zone(-3.1, -1.8), .7, 1.2), ...put(200 * D, zone(-8.4, -20, 1.2), 1.1, 2)].sort(() => R() - .5), { slabs: 4, thin: .7 }));
[[.9, .32, .52], [.86, .86, .95], [.34, .42, .92], [.62, .34, .88], [.98, .72, .12]].forEach((c) => { const pos = [], nor = [], col = [], tri = (a, b, d, k) => { pos.push(...a, ...b, ...d); for (let i = 0; i < 3; i++) { nor.push(0, 1, 0); col.push(...k); } };
  tri([-.003, 0, 0], [.003, 0, 0], [0, .17, 0], [.06, .17, .03]);
  for (let k = 0; k < 5; k++) { const a = k * 1.2566, q = (da, r, y) => [r * cos(a + da), .17 + y, r * sin(a + da)], o = [0, .17, 0]; tri(o, q(-.45, .024, .006), q(0, .030, .003), c); tri(o, q(0, .030, .003), q(.45, .024, .006), c); }
  tri([-.007, .176, -.005], [.007, .176, -.005], [0, .176, .008], [.85, .55, .04]); scatter(geo(pos, nor, col), petalMat, put(300 * D, edge(1.2, .8), 1.2, 2.1), { slabs: 3, thin: 1 }); });
{ const g = geo([0, 0, 0, .05, .02, .02, .1, 0, 0, 0, 0, 0, .1, 0, 0, .05, .02, -.02], Array(6).fill([0, 1, 0]).flat(), Array(6).fill([.30, .15, .05]).flat()); g.setAttribute('color', new THREE.Float32BufferAttribute(Array(6).fill([.30, .15, .05]).flat(), 3)); scatter(g, litterMat, put(900 * D, zone(-3, 4), .5, 1.1, -.012), { slabs: 3, thin: 1, shade: .4 }); }
const stones = stream.placed.map((p) => [p.x, p.y + WATER - .03, p.z, p.radius * .78, p.yaw, p.tilt, p.tilt2]);
for (let i = 0; i < 120; i++) { const z = U(0, P), s = R() < .5 ? -1 : 1, x = centre(z) + s * (stream.halfW(z) + abs(N()) * .45), k = U(.10, .42); if (x < -1.5 - k * 1.5) stones.push([x, max(ground(x, z), level(z)) - .22 * k, z, k, U(0, 6.3), U(-.2, .2), U(-.2, .2)]); }
for (let k = 0; k < 4; k++) scatter(parts[`rock${k}`], rockMat, stones.filter((_, i) => i % 4 === k), { slabs: 2, far: 60, receive: true });
scatter(parts.log0, logMat, [[-5.6, level(10.5) + .30, 10.5, 1.5, .35, 0, .08], [-6.6, level(39) + .32, 39, 1.4, 2.2, 0, -.06], [6.2, ground(6.2, 21) + .22, 21, 1.2, 1.2, 0, .05]]);
avoid(right,.9,29.9,.4); // the rabbit waiting by the path
const HURDLES = [26, 53]; // where fallen logs lie across the path, metres into the piece
scatter(parts.log0, logMat, HURDLES.map((z, i) => [.1, ground(0, z) + .10, z, .86, i ? .12 : 3.2, 0, 0]), { receive: true });
scatter(parts.stump0, stumpMat, [[2.75, ground(2.75, 8.5) - .05, 8.5, .9, 1], [2.9, ground(2.9, 29) - .05, 29, .9, 2]]);

// soft sunbeams: long cards that lean along the sun and always turn to the eye
{ const g = new THREE.PlaneGeometry(1, 1, 1, 1), m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: { uTime: time, uBend: bend, uTrail: trail },
    vertexShader: `${BEND} varying vec2 q; varying float f, id; void main(){ vec3 s = ${`vec3(${SUN.toArray().map((x) => x.toFixed(4)).join()})`}; vec4 c = modelMatrix * instanceMatrix * vec4(0., 0., 0., 1.); vec2 z = vec2(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz)); vec3 r = normalize(cross(s, cameraPosition - c.xyz)); vec3 p = c.xyz + s * position.y * z.y + r * position.x * z.x;
      q = uv; id = c.x * 7.3; vec4 e = viewMatrix * vec4(p, 1.); f = smoothstep(3., 11., -e.z) * (1. - smoothstep(26., 52., -e.z)); vec4 mvPosition = viewMatrix * vec4(curved(p), 1.); gl_Position = projectionMatrix * mvPosition; }`,
    fragmentShader: `uniform float uTime; varying vec2 q; varying float f, id; void main(){ float x = abs(q.x - .5) * 2.; float a = pow(1. - x, 1.8) * smoothstep(0., .35, q.y) * smoothstep(1., .55, q.y) * f * (.75 + .25 * sin(uTime * .35 + id)); gl_FragColor = vec4(vec3(1., .84, .52), a * .17); }` });
  const L = []; for (let i = 0; i < 26; i++) { const x = R() < .55 ? U(-9, -1.5) : U(1.5, 9), z = U(0, P); L.push([x, z]); }
  const b = new THREE.InstancedMesh(g, m, L.length); L.forEach(([x, z], i) => b.setMatrixAt(i, M4.compose(V1.set(x, pathY(z) + 4.2, z), QT.identity(), V2.set(U(.5, 1.7), U(10, 14), 1)))); b.frustumCulled = false; b.renderOrder = 5; piece.add(b); }
stream.group.position.y = WATER; piece.add(stream.group);
const pieces = [-1, 0, 1, 2].map((k) => { const g = k ? piece.clone() : piece; g.position.set(0, k * RISE, k * P); scene.add(g); return g; });
pieces.forEach((g, k) => g.traverse((o) => { if (o.userData.all) layers.push([o, o.userData, (k - 1) * P + o.userData.mid]); }));
scene.updateMatrixWorld(); pieces.forEach((g) => g.traverse((o) => { o.matrixAutoUpdate = false; }));

// ---------- the unicorn
const uni = new THREE.Group(), body = gU.scene; uni.add(body); scene.add(uni);
body.traverse((o) => { if (!o.isMesh) return; o.castShadow = true; o.receiveShadow = true; o.frustumCulled = false; const girl = /rider/.test(o.name), tack = girl || /tack/.test(o.name), locks = /locks/.test(o.name), h = locks || /hair/.test(o.name);
  o.material = new THREE.MeshStandardMaterial(tack ? { map: girl ? T.rider : T.tack, roughness: girl ? .72 : .55, side: girl ? THREE.FrontSide : THREE.DoubleSide } : locks ? { map: T.strands, vertexColors: true, roughness: .6, alphaTest: .3, alphaToCoverage: true, side: THREE.DoubleSide } : { map: h ? T.hair : T.body, roughness: h ? .62 : .95, normalMap: h ? T.hair_n : null });
  o.material.shadowSide = THREE.FrontSide; o.castShadow = !locks; o.material.customProgramCacheKey = () => o.name; const m = o.material; m.onBeforeCompile = (s) => { s.uniforms.uLight = lightMap; s.uniforms.uTime = time; s.uniforms.uFur = { value: T.fur }; s.uniforms.uDrop = o.userData.drop ??= { value: 0 };
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uDrop; varying vec3 vW, vRest, vRestN, vNow;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvRest = position; vRestN = normal;').replace('#include <project_vertex>', 'transformed.y += uDrop;\n#include <project_vertex>\nvNow = transformed; vW = (modelMatrix * vec4(transformed, 1.)).xyz; vW.y -= vW.z * .01;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D uLight, uFur; varying vec3 vW, vRest, vRestN, vNow; vec3 fur;')
      .replace('#include <color_fragment>', `#include <color_fragment>\n${girl ? 'diffuseColor.rgb = pow(diffuseColor.rgb, vec3(.84)) * vec3(1.02, 1.10, 1.22) + .006;' : tack ? '' : locks ? 'if (vNow.x > -.27 && vNow.z > -.40 && vNow.z < .20) discard; float strand = texture2D(map, vMapUv).r; diffuseColor.rgb = vColor.rgb * (.34 + 1.2 * strand); diffuseColor.a *= smoothstep(0., .03, vMapUv.y - strand * .13);' : h ? 'diffuseColor.rgb = pow(diffuseColor.rgb, vec3(1.15)) * vec3(1.12, .98, 1.02);' : `diffuseColor.rgb *= vec3(1., .93, .83);
        { // short coat hairs lying back and down along the resting body: seen from the side, from above, from the front
          vec3 p = vRest * 4.6, a = pow(abs(vRestN), vec3(4.)); a /= a.x + a.y + a.z; float lay = smoothstep(.75, 1.25, vRest.y); vec2 g = normalize(vec2(-.95 * lay, -.55));
          vec2 sideUv = vec2(p.z * g.y - p.y * g.x, p.z * g.x + p.y * g.y);
          fur = texture2D(uFur, sideUv).rgb * a.x + texture2D(uFur, p.xz).rgb * a.y + texture2D(uFur, p.xy).rgb * a.z;
          float patchy = texture2D(uFur, vRest.zy * .35).r; diffuseColor.rgb *= .80 + .36 * fur.r + .10 * (patchy - .5); }`}`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n${h || tack ? '' : 'normal = normalize(normal + vec3(fur.g - .5, (fur.g - .5) * .4, 0.) * .55);'}`)
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
        { float k = mix(texture2D(uLight, (vW.xz - vW.y * vec2(${(SUN.x / SUN.y).toFixed(4)}, ${(SUN.z / SUN.y).toFixed(4)})) * .05).r, 1., .30 + .60*fogNear); reflectedLight.directDiffuse *= k; reflectedLight.directSpecular *= k;
          vec3 sv = (viewMatrix * vec4(${SUN.toArray().map((x) => x.toFixed(4)).join()}, 0.)).xyz; float fr = pow(1. - max(dot(normal, normalize(vViewPosition)), 0.), 3.);
          reflectedLight.directDiffuse += vec3(1., .80, .50) * fr * (.35 + max(dot(normal, sv), 0.)) * ${girl ? 'diffuseColor.rgb * .5' : tack || locks ? 'diffuseColor.rgb * .8' : h ? '.9' : '.75'};
          ${h || (tack && !girl) ? '' : 'float soft = smoothstep(-.45, .55, dot(normal, sv)) - max(dot(normal, sv), 0.); reflectedLight.directDiffuse += diffuseColor.rgb * vec3(1., .80, .62) * max(soft, 0.) * .55 * k;'}
          float under = max(-(vec4(normal, 0.) * viewMatrix).y, 0.); reflectedLight.indirectDiffuse *= vec3(1.16, .93, .98); reflectedLight.indirectDiffuse += diffuseColor.rgb * vec3(.10, .12, .05) * under; }`); }; });
let blob;
{ const c = document.createElement('canvas'); c.width = c.height = 64; const x2 = c.getContext('2d'), gr = x2.createRadialGradient(32, 32, 2, 32, 32, 31); gr.addColorStop(0, 'rgba(8,10,4,.62)'); gr.addColorStop(.55, 'rgba(8,10,4,.30)'); gr.addColorStop(1, 'rgba(8,10,4,0)'); x2.fillStyle = gr; x2.fillRect(0, 0, 64, 64);
  const b = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 2.9).rotateX(-PI / 2), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false, fog: false, polygonOffset: true, polygonOffsetFactor: -2 })); blob = b; scene.add(b); }
const mixer = new THREE.AnimationMixer(body), clip = gU.animations[0], t0 = 1 / 30;
clip.tracks = clip.tracks.filter((k) => { const n = k.getValueSize(), v = k.values; return !v.every((a, i) => abs(a - v[i % n]) < 1e-4); }); // joints that never move need no work
mixer.clipAction(clip).play();

// ---------- the jump: the gallop melts into a leap built on her resting pose, legs folded over the log and reaching for the ground
const bones = {}, rest = {}; body.traverse((o) => { if (o.isBone && !/^(mane|tail|r_)/.test(o.name)) { // hair keeps streaming
  bones[o.name] = o; rest[o.name] = [o.quaternion.clone(), o.position.clone()]; } });
// turn of each joint (radians, minus = forward) at take-off, at the top and at landing
const LEAP = { neck1: [-.10, .22, .02], neck2: [0, .10, .04], head: [.05, -.18, .05], fhum: [-.55, -.95, -.62], frad: [-.55, -.35, -.10], fcan: [1.25, 1.75, .12], fpas: [.5, .8, 0], hfem: [.62, .35, -.62], htib: [.12, .62, .10], hcan: [-.10, -.55, .05], hpas: [.45, .55, 0] };
const LIMBS = Object.entries(LEAP).flatMap(([n, k]) => (/^[fh][a-z]{3}$/.test(n) ? [[n + 'L', k, 0], [n + 'R', k, .07]] : [[n, k, 0]])).filter(([n]) => bones[n]);
const qA = new THREE.Quaternion(), qB = new THREE.Quaternion(), qC = new THREE.Quaternion(), sideways = new THREE.Vector3(1, 0, 0);
// ---------- the rider: sits deep in the gallop, looks into the turns, folds forward over the logs, plait flying
const seat = {}, joint = {}, qD = new THREE.Quaternion(), qS = new THREE.Quaternion(), eul = new THREE.Euler(); body.traverse((o) => { if (!o.isBone) return; const g = new THREE.Quaternion(); for (let q = o.parent; q && q !== body; q = q.parent) g.premultiply(q.quaternion); (/^r_/.test(o.name) ? seat : joint)[o.name.replace(/^r_/, '')] = { b: o, q: o.quaternion.clone(), p: o.position.clone(), g, i: g.clone().invert(), at: body.worldToLocal(o.getWorldPosition(new THREE.Vector3())) }; });
const sides = [['L', 1], ['R', -1]];
const spine0 = seat.pelvis.g.clone().invert();
function pose(n, rx, ry = 0, rz = 0, first) { const s = seat[n]; qD.setFromEuler(eul.set(rx, ry, rz)); if (first) qD.multiply(first); s.b.quaternion.copy(s.i).multiply(qD).multiply(s.g).multiply(s.q); } // turns are in the unicorn's own directions: x + = forward
function ride(f, t, lean) { // f: place in the stride 0-1, t: jump 0-1
  const a = f * 2 * PI, w = t ? sst(t, 0, .2) * (1 - sst(t, .80, 1)) : 0, still = (1 - w * .8) * (1 - calm), s = Math.sin(a), c = cos(a), P0 = seat.pelvis;
  qS.identity(); for (let q = P0.b.parent; q && q !== body; q = q.parent) qS.premultiply(q.quaternion); qS.multiply(spine0).invert(); qA.identity().slerp(qS, .55 * still); // her back evens out the rocking
  P0.b.position.copy(P0.p); V1.set(0, (.018 - .018 * c) * still + .075 * w, .03 * w).applyQuaternion(P0.i); P0.b.position.add(V1);
  pose('pelvis', .03 * s * still + .10 * w); pose('waist', (.05 - .05 * c) * still + .20 * w - .22*walk, 0, -lean * .05, qA); pose('chest', .035 * s * still + .16 * w - .10*walk, lean * .06, -lean * .06); pose('head', -.06 * s * still - .34 * w + .18*walk, lean * .26, lean * .05);
  for (const [k, m] of sides) { pose('thigh' + k, -.03 * s * still - .02 * w); pose('shin' + k, .04 * c * still + .10 * w); pose('foot' + k, -.03 * c * still - .10 * w); pose('arm' + k, .05 * s * still - .42 * w + .32*walk, 0, m * .02); pose('fore' + k, -.07 * s * still + .10 * w); }
  for (let i = 0; i < 5; i++) pose('plait' + i, (i ? .085 : .05) * Math.sin(a - .9 * i - .6) * still + (i ? -.03 : .06) - calm * (i ? .16 : .85) + (t ? .16 * cos(PI * t) * w : 0), -lean * .10 + .045 * Math.sin(a - 1.1 * i) * still);
}
// standing still: every joint settles to her resting pose; she breathes, nods, flicks her tail and looks about
let calm = 0; function nudge(n, rx, ry = 0, rz = 0) { const s = joint[n]; if (s) s.b.quaternion.premultiply(qD.setFromEuler(eul.set(rx, ry, rz)).premultiply(s.i).multiply(s.g)); }
function settle(w, now) { if (w <= 0) return; for (const n in joint) { const s = joint[n]; s.b.quaternion.slerp(s.q, w); s.b.position.lerp(s.p, w); }
  const br = sin(now * 1.7), look = sin(now * .43) * sin(now * .19 + 1), flick = max(0, sin(now * .9)) ** 6; nudge('chest', .008 * br * w); nudge('neck1', (.02 * br + .05 * sin(now * .31)) * w, .10 * look * w); nudge('head', (.03 * sin(now * .8) + .04 * br) * w, .14 * look * w);
  for (let i = 0; i < 5; i++) nudge('tail' + i, 0, 0, (.05 * sin(now * 1.3 - i * .5) + .10 * flick * sin(now * 7 - i * .7)) * w); }
// Lateral sequence walk. During stance the foot travels backwards exactly
// the distance ridden. Bend the knee for the return, keeping the sole level.
const WALK = 1.36, legs = ['L','R'].flatMap((side,i) => ['h','f'].map((end,j) => {
  const top = end + (j ? 'hum' : 'fem') + side, knee = end+'can'+side, pas = end+'pas'+side;
  return { top, knee, pas, offset: .5*i+.25*j, upper: joint[knee].at.clone().sub(joint[top].at),
    lower: joint[pas].at.clone().sub(joint[knee].at) };
}));
function walking(phase,w) {
  nudge('neck1',.047*w*sin(phase*4*PI)); nudge('head',.035*w*sin(phase*4*PI-.6));
  for (let i=0;i<4;i++) {
    const leg=legs[i], a=leg.upper, b=leg.lower, u=(phase+1-leg.offset)%1;
    const v=max(0,(u-.58)/.42), lift=sin(PI*v)**2, dz=WALK*(.29-u+v*v*(3-2*v));
    const flex=(i%2 ? .68 : -.42)*lift, y=a.y+b.y*cos(flex)-b.z*sin(flex), z=a.z+b.z*cos(flex)+b.y*sin(flex);
    const ty=a.y+b.y+.145*lift, tz=a.z+b.z+dz, turn=Math.atan2(z,-y)-Math.atan2(tz,-ty);
    nudge(leg.top,w*turn); nudge(leg.knee,w*flex); nudge(leg.pas,-w*(turn+flex));
    // Let the shoulder and hip absorb the difference in reach.
    const s=joint[leg.top];
    s.b.position.add(V1.set(0,ty-y*cos(turn)+z*sin(turn),tz-z*cos(turn)-y*sin(turn)).applyQuaternion(s.i).multiplyScalar(w));
  }
}
function leap(t) { // t: 0 take-off, 1 landing
  const w = sst(t, 0, .20) * (1 - sst(t, .84, 1)); if (w <= 0) return;
  for (const n in bones) { bones[n].quaternion.slerp(rest[n][0], w); bones[n].position.lerp(rest[n][1], w); }
  for (const [n, k, late] of LIMBS) { const u = clamp(t - late, 0, 1), a = (u < .5 ? mix(k[0], k[1], sst(u, .05, .5)) : mix(k[1], k[2], sst(u, .5, .92))) * w, b = bones[n];
    qA.identity(); for (let q = b.parent; q && q !== body; q = q.parent) qA.premultiply(q.quaternion);
    b.quaternion.premultiply(qB.copy(qA).invert().multiply(qC.setFromAxisAngle(sideways, a)).multiply(qA)); }
}

// ---------- extras made by Grok (fireflies and magic trail)
const magic = createMagic(THREE, { seed: 4, area: 20, quality: low ? 'low' : 'high' }), turn = new THREE.Group(); // its area must divide 60 m
turn.rotation.y = PI; turn.add(magic.group); scene.add(turn); const spark = magic.group.children[0].material.uniforms, dots = spark.uPixelRatio; let glow = 1;

// ---------- a puff of stars wherever something nice happens
const BN = 240, bAt = new Float32Array(BN * 4).fill(-99), bGo = new Float32Array(BN * 4), bG = new THREE.BufferGeometry(), bU = { uT: { value: 0 }, uR: dots }; let bI = 0;
bG.setAttribute('position', new THREE.BufferAttribute(new Float32Array(BN * 3), 3)); bG.setAttribute('from', new THREE.BufferAttribute(bAt, 4)); bG.setAttribute('go', new THREE.BufferAttribute(bGo, 4));
const stars = new THREE.Points(bG, new THREE.ShaderMaterial({ uniforms: bU, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: 'attribute vec4 from, go; uniform float uT, uR; varying float a, h; void main(){ float t = uT - from.w, k = t / 1.3; a = t < 0. || k > 1. ? 0. : 1. - k; h = go.w; vec4 e = viewMatrix * vec4(from.xyz + go.xyz * (1. - exp(-t * 2.2)) - vec3(0., .35 * t * t, 0.), 1.); gl_Position = a > 0. ? projectionMatrix * e : vec4(2., 2., 2., 1.); gl_PointSize = uR * (60. + 70. * h) * (.4 + .6 * a) / max(1., -e.z); }',
  fragmentShader: 'varying float a, h; void main(){ vec2 p = abs(gl_PointCoord - .5) * 2.; float s = max(0., 1. - length(p)); s = s * s * .7 + smoothstep(.16, 0., min(p.x, p.y)) * s; gl_FragColor = vec4(mix(vec3(1., .85, .5), mix(vec3(.85, .7, 1.), vec3(.6, .95, 1.), step(.66, h)), step(.33, h)), s * a); }' })); stars.frustumCulled = false; stars.renderOrder = 6; scene.add(stars);
function burst(p, k) { for (let i = 0; i < 40 * k; i++, bI = (bI + 1) % BN) { const a = Math.random() * 6.3, u = Math.random() * 1.6 - .6, r = .5 + Math.random() * .9; bAt.set([p.x, p.y, p.z, bU.uT.value], bI * 4); bGo.set([cos(a) * r, u * r + .5, sin(a) * r, Math.random()], bI * 4); } bG.attributes.from.needsUpdate = bG.attributes.go.needsUpdate = true; }

// ---------- sounds, made by Grok: hooves, stream, birds
const sound = createSound(), hear = { gait: 0, pace: 0, air: false, stream: 0, river: 0, fall: 0, inView: true }; let quiet = false; try { quiet = localStorage.getItem('unicon1.quiet') === '1'; } catch { /* private mode */ }
for (const n of ['pointerup', 'touchend', 'click']) addEventListener(n, sound.unlock, true);
const hush = (q) => { quiet = q; sound.setMuted(q); $('snd').textContent = q ? '🔇' : '🔊'; $('snd').setAttribute('aria-pressed', !q); try { localStorage.setItem('unicon1.quiet', q ? '1' : '0'); } catch { /* private mode */ } }; hush(quiet); $('snd').onclick = () => hush(!quiet);

// ---------- the story
const tack = {}; body.traverse((o) => { if (/^tack_/.test(o.name)) { tack[o.name.slice(5)] = o; o.userData.drop = { value: 0 }; } });
const meeting = new THREE.Group(); scene.add(meeting);
const fawn = createFawn(THREE, gF.scene, T.fawn); meeting.add(fawn.root);
const rabbit = createFawn(THREE, gR.scene, T.rabbit, .72); meeting.add(rabbit.root);
const story = createStory({ THREE, $, sst, clamp, mix, tack, seat, hips: seat.pelvis.at, pose, fawn, rabbit, only: Q.get('meet'), level, ground, centre, halfW: stream.halfW, scene: meeting, uni, burst, play: sound.play, names: window.names, rocks: [0, 1, 2, 3].map((k) => parts['rock' + k]), rockMat, logMat, camera, P, RISE, soon: Q.has('meet') });
const speeds = [0, 1.7, SPEED, 9.5];
let step = 2, pace = 1, gait = 0, face = 0, walk = 0, walkPhase = 0, toss = 0, strike = false;
function change(k) {
  if (story.busy() || !$('name').hidden || document.hidden) return;
  step = clamp(step+k,0,3); strike = false;
  if (step < 2) ready = armed = false;
}
for (const id of ['slower','faster']) {
  const button = $(id), k = id === 'slower' ? -1 : 1;
  button.onpointerdown = e => { e.preventDefault(); change(k); };
  button.onclick = e => { if (!e.detail) change(k); };
}

// ---------- cameras, steering, frame loop
const views = [ // [eye, target, horizontal angle]
  [[1.85, 1.75, -5.0], [-.7, 1.22, 4.5], 60], [[-4.6, 1.15, 2.4], [.2, 1.12, .35], 58], [[-2.3, 1.05, 4.7], [.05, 1.2, .5], 48]];
if (Q.has('eye')) views[0] = [Q.get('eye').split(',').map(Number), Q.get('aim').split(',').map(Number), num('fov', 50)];
const valley = createValley({ scene, parts, rng, ground, terrain, stream, rockMat, barkMat, leafMat, grassMat, tuft, geo, breeze, T, sst, D, dots });
const hooves = [bones.fhoofL, bones.fhoofR, bones.hhoofL, bones.hhoofR];
const contacts = new Uint8Array(hooves.length), toe = new THREE.Vector3();
let wading = 0;
const preview = Q.get('valley'), rivers = { jumped: 0, splashed: 0 };
// Four extra stretches before the first meeting, then one woods tile and
// fourteen valley tiles per circuit. Keep the approach separate from the loop.
const intro = 5*P, round = 15*P, startAt = preview === '1' ? -3*SPEED : (preview === 'fall' ? fall : edges[+preview?.slice(-1)-1]) - 5*SPEED;
let road = 0, world, gap, width, wet = false, ready = false, told = false, hint = false;
function route() {
  road = (laps*P+z-intro) % round;
  world = road < 0 || road >= 840 ? 'woods' : road < 13 || road >= 827 ? 'gate' : 'valley';
  gap = null;
  if (road < 0 || road > 640) return;
  for (let river=0;river<3;river++) {
    if (road > 159+240*river) continue;
    width = 2*riverHalf(x,widths[river],sst);
    const d = 120+240*river+riverCenter(x,2+4*river,sst)-width/2-road;
    if (d >= -width) { gap = d; break; }
  }
}
// She always clears a log by herself with a small hop. A tap makes a big, sparkling leap.
const HOP = [.72, .74], BIG = [1.05, .96]; // height in metres, seconds in the air
const flight = { t: 0, h: 0, T: 0, big: false, crossing: false, takeoff: 0, landing: 0 };
let air = null, armed = false;
function nextLog() {
  if (world !== 'woods') return Infinity;
  const u = wrap(z), d = (u < HURDLES[0]-.1 ? HURDLES[0] : u < HURDLES[1]-.1 ? HURDLES[1] : P+HURDLES[0])-u;
  return (road >= 840 ? road-round : road)+d < 0 ? d : Infinity;
}
function start(h, T, big, crossing = false) {
  air = flight; air.t = 0; air.h = h; air.T = T; air.big = big; air.crossing = crossing; armed = false;
  if (big) { sound.play('whoosh'); sound.play('sparkle'); }
}
function tap() {
  if (story.busy() || air || !$('name').hidden || document.hidden) return;
  if (!step) {
    if (toss <= 0) { toss = .95; burst(V1.copy(uni.position).add(V2.set(0,2.1,1.2)),1); sound.play('sparkle'); }
    return;
  }
  if (step === 1 || pace < 1) { step = 2; strike = true; return; }
  if (gap !== null && gap <= SPEED*pace*1.2+.001) { if (gap >= 1.44) ready = true; return; }
  if (nextLog() < SPEED*pace*BIG[1]+2.7) armed = true; else start(BIG[0],BIG[1],true);
}
let view = num('view', 0), eye = views[view][0].slice(), aim = views[view][1].slice(), fov = views[view][2], x = 0, want = 0, z = num('z', 14), laps = num('lap', 0), ratio = min(devicePixelRatio, num('dpr', 1.75)), W0 = 0, H0 = 0, drag = null;
if (Number.isFinite(startAt)) { laps = floor((startAt+intro-12)/P); z = startAt+intro-laps*P; }
$('view').onclick = () => { view = (view + 1) % views.length; };
gl.domElement.addEventListener('pointerdown', (e) => { if (drag || story.busy() || !$('name').hidden) return; drag = [e.pointerId, e.clientX, want, e.timeStamp, 0]; gl.domElement.setPointerCapture(e.pointerId); });
gl.domElement.addEventListener('pointermove', (e) => { if (drag?.[0] !== e.pointerId) return; drag[4] = max(drag[4], abs(e.clientX - drag[1])); if (drag[4] > 12) want = clamp(drag[2] - (e.clientX - drag[1]) / innerWidth * 6 * (view === 2 ? -1 : 1), -1, 1); });
gl.domElement.addEventListener('pointerup', (e) => { if (drag?.[0] !== e.pointerId) return; if (drag[4] <= 12 && e.timeStamp - drag[3] < 500) tap(); drag = null; });
for (const n of ['pointercancel', 'lostpointercapture']) gl.domElement.addEventListener(n, (e) => { if (drag?.[0] === e.pointerId) drag = null; });
for (const n of ['contextmenu', 'gesturestart', 'dblclick']) addEventListener(n, (e) => e.preventDefault());
for (const event of ['resize','visibilitychange','blur']) addEventListener(event, () => { drag = null; });
$('name').addEventListener('focusin', () => { drag = null; });
function size() { const w = innerWidth, h = innerHeight; if (w === W0 && h === H0 && gl.getPixelRatio() === ratio) return; W0 = w; H0 = h; dots.value = ratio; gl.setPixelRatio(ratio); gl.setSize(w, h, false); camera.aspect = w / h; }
const eyeV = new THREE.Vector3(), aimV = new THREE.Vector3(); let narrow = 1, calls = 0, tris = 0, lean = 0, high = 0, detail = num('detail', 1);
let yaw, pitch, reach, offset, bank = 0, strength = 0, followX = 0, steer = 0;
const closeUp = ['puzzle', 'hops', 'seek', 'try', 'back'];
function follow(dt, y, open, heading) {
  const E = story.cam ? eye : views[view][0], A = story.cam ? aim : views[view][1];
  const front = sst(-E[2],0,5)*open, dx = E[0]-4.15*front, dz = E[2]-.6*front;
  const ax = A[0]+.9*front, az = A[2], h = eye[1]+1.05*sst(-eye[2],0,5)*open + high*.64;
  const fallGap=fall-road, showFall=front*sst(fallGap,-8,9)*(1-sst(fallGap,48,65));
  const portrait=1-sst(camera.aspect,.69,1.04);
  const target = Math.atan2(ax-dx,az-dz), angle = target+heading-(.42+.12*portrait)*showFall;
  const tilt = Math.atan2(aim[1]+high*.84-h,hypot(ax-dx,az-dz))+.054*showFall;
  const dist = -dx*sin(target)-dz*cos(target), side = dx*cos(target)-dz*sin(target);
  if (story.cam || yaw === undefined) {
    yaw = angle; pitch = tilt; reach = dist; offset = side;
  } else {
    const a = Math.atan2(sin(angle-yaw),cos(angle-yaw)), b = tilt-pitch, ease = 1-Math.exp(-5*dt);
    const k = min(ease, .429*dt/max(.0001,hypot(a,b)));
    yaw += a*k; pitch += b*k; reach += (dist-reach)*ease; offset += (side-offset)*ease;
  }
  const nearRiver = min(abs(road-150),abs(road-390),abs(road-630));
  const room = 1-sst(nearRiver,6,22), frontView = sst(eye[2],2.4,4.7);
  const extra = room*(1.51-.39*sst(-eye[2],0,5)*open+1.49*frontView);
  const rise = air?.crossing ? air.h*sin(PI*air.t)**2 : 0;
  const d = reach+extra+showFall*1.05;
  followX += (x-followX)*(1-Math.exp(-7*dt));
  eyeV.set(x+clamp(followX-x,-.45,.45)+offset*cos(yaw)-d*sin(yaw),y+h+.10*room+.65*rise-.35*wading+.27*showFall,z-d*cos(yaw)-offset*sin(yaw));
  aimV.set(eyeV.x+sin(yaw),eyeV.y+Math.tan(pitch),eyeV.z+cos(yaw));
  return showFall*(3+10*portrait)+2.5*room*frontView;
}
function advance(dt) {
  const stop = story.stopAt, busy = story.busy();
  if (busy) { want = 0; drag = null; strike = false; }
  if (!air) {
    const target = busy ? 1 : speeds[step]/SPEED, delta = target-pace;
    pace += Math.sign(delta)*min(abs(delta),dt*(.48+2.9*abs(delta)));
    if (stop !== null && z > stop-9) pace = z > stop-.03 ? 0 : min(pace,Math.sqrt((stop-z)/9));
  }
  const distance = SPEED*pace*dt;
  z += distance;
  if (stop !== null && z > stop-.03 && z < stop+1) z = stop;
  if (z >= P+12) { z -= P; camera.position.z -= P; laps++; story.newLap(); }
  face += (story.face-face)*(1-Math.exp(-dt*2.2));
  const slow = 1-sst(pace,1.7/SPEED,.76);
  walk = slow*sst(pace,0,1.7/SPEED);
  calm = slow-min(.45,abs(story.face-face)*.6)*slow;
  gait += distance/SPEED;
  walkPhase += distance/WALK;
  toss = max(0,toss-dt);
}
function draw(now, dt) {
  size(); time.value = now;
  if (frozen === null) advance(dt);
  lap.value = stream.uLap.value = (laps % 400) * P; stream.update(now);
  const ease = 1 - Math.exp(-dt * 3), old = x;
  route();
  const r = road >= 870 ? road-round : road, border = min(r,840-r);
  const open = sst(border,-18,13), woods = world === 'woods';
  // The gates funnel back into the woods. Give the waterfall pool a wide berth.
  const u=wrap(z), i=floor(u*10), j=(i+1)%left.length, m=u*10-i;
  const meadow=sst(border,10,27), pool=sst(abs(r-fall-2),9,22);
  const gate=sst(border,-9,-2);
  const loX=-mix(mix(left[i],left[j],m),mix(1.55,mix(.15,5.15,pool),meadow),gate);
  const hiX=mix(mix(right[i],right[j],m),mix(.92,5.15,meadow),gate);
  const limit = mix(2.2,5.15,meadow);
  const dest=clamp(want*limit,loX,hiX), rate=story.busy() ? 4.5 : min(5.8,pace*SPEED*.8);
  const dx=dest-x;
  x=clamp(x+Math.sign(dx)*min(rate*dt,abs(dx)*(1-Math.exp(-5*dt))),loX,hiX);
  const turn=dt && pace ? Math.atan2(x-old,dt*pace*SPEED) : 0;
  steer += (turn-steer)*(1-Math.exp(-9*dt)); lean += (steer*1.7-lean)*(1-Math.exp(-6*dt));
  if (x !== old) route();
  const mesh = woods ? floorMesh : valley.tiles[floor(road/P)].floor;
  const groundY = floorHeight(mesh,x,u)+pathY(z-u);
  const riverIndex = clamp(Math.round((r-150)/240),0,2), riverZ = 150+240*riverIndex;
  const ford = r-riverZ+30;
  const y = mix(pathY(z),groundY,sst(abs(r-riverZ),4,8));
  scene.fog.near = shadeSky.material.uniforms.fogNear.value = open;
  meeting.visible = woods && (border <= -13 || story.busy());
  const due = road >= 840 || road >= -P && road < 0;
  const free = !story.busy() && !(story.auto && (road >= 815 || road < -38 && road > -85));
  strength = free ? min(1,strength+dt*.6) : max(0,strength-dt*.6);
  const weight = story.busy() ? 0 : strength, field = sst(border,-24,13)*weight;
  // Leave 30% of the tangent in the scene for the rider and camera to follow.
  const a = r*.06041524, b = r*.09666439, slope = -.34437*cos(a)+.15466*cos(b);
  const curve = (.72*sin(a)-.51*sin(b))*field, wood = (.0048*sin(road*14*PI/round)+.0025*sin(road*24*PI/round))*(1-open)*weight;
  bend.value.set(z,wood,field,r); trail.value.set(-5.7*sin(a)+1.6*sin(b),-1.5*sin(r*.05235988),.70*slope,0);
  const heading = .30*slope*field + 6*wood;
  bank += (curve+wood*66-bank)*ease; if (story.busy()) bank = 0;
  const [E, A, F] = story.cam || views[view]; for (let i = 0; i < 3; i++) { eye[i] += (E[i] - eye[i]) * ease; aim[i] += (A[i] - aim[i]) * ease; } fov += (F - fov) * ease;
  if (Q.has('leap')) { air = flight; air.h = BIG[0]; air.t = num('leap',.5); air.big = true; high = 4*air.h*air.t*(1-air.t); }
  else if (air) {
    if (air.crossing) {
      // A slide in midair may put the far bank farther away.
      const far = riverCenter(x,2+4*riverIndex,sst)+riverHalf(x,widths[riverIndex],sst)+2.15;
      if (far > air.landing) { air.T += (far-air.landing)/(SPEED*pace); air.landing = far; }
      air.t = 1-(air.landing-u)/(SPEED*pace*air.T);
    } else air.t += dt / air.T;
    if (air.t >= 1) { if (air.crossing) rivers.jumped++; air = null; sound.play('land'); }
  }
  if (strike && pace >= 1) { strike = false; tap(); }
  if (gap !== null && gap < 28 && !told) { hint = told = true; $('hint').textContent = 'A river! Tap to jump'; $('hint').classList.add('river-hint'); $('hint').style.opacity = 1; }
  if (hint && gap < 8) { $('hint').style.opacity = 0; hint = false; }
  if (told && !hint && gap > 28) $('hint').classList.remove('river-hint');
  if (!air && frozen === null) {
    const d = nextLog(), k = armed ? BIG : HOP, runUp = max(2.5,SPEED*pace*k[1]/2);
    if (ready && gap !== null && gap <= 2.16 && pace > 0) {
      const span = width+gap+2.15;
      start(.86+width*.14,span/(SPEED*pace),true,true); ready = false;
      air.takeoff = groundY; air.landing = u+span;
    }
    else if (d < runUp && pace>0) {
      pace=max(.55,pace); start(k[0],(d+runUp)/(SPEED*pace),armed);
    }
  }
  const inWater = gap !== null && gap <= 0 && !air;
  if (inWater && !wet) { rivers.splashed++; sound.play('splash'); }
  wet = inWater;
  const baseY = air?.crossing ? mix(air.takeoff,floorHeight(mesh,x,air.landing)+pathY(z-u),air.t) : groundY;
  wading = y-baseY;
  const t = air ? air.t : 0, up = air ? 4 * air.h * t * (1 - t) : 0; high += (up - high) * (1 - Math.exp(-dt * 8));
  uni.position.set(x, baseY + up, z); uni.rotation.set(-RISE / P + .07854*cos(r*.05235988)*field + (air ? (-.30 * cos(PI * t)) * sin(PI * min(1, t * 1.1 + .04)) ** .6 * air.h : 0), steer + face + heading, -lean * .10 - bank*.115*(1-calm));
  blob.position.set(x, groundY + .035, z); blob.rotation.y = steer + face + heading; blob.visible = !wet; blob.scale.setScalar(1 - up * .22); blob.material.opacity = 1 - up * .45;
  mixer.setTime(t0 + (((frozen === null ? gait : frozen) % LOOP) + LOOP) % LOOP); settle(calm, now);
  if (walk) walking(walkPhase,walk);
  if (toss) { const lift=sin(PI*toss/.95)**2; nudge('neck1',-.21*lift); nudge('head',-.16*lift); }
  if (air) leap(t);
  ride(((((frozen === null ? gait : frozen) % LOOP) + LOOP) % LOOP) / LOOP, t, lean + bank); bU.uT.value = now; story.update(dt, now, z, due); story.stand(now);
  const hide = story.busy() || !$('name').hidden;
  if ($('speeds').hidden !== hide) $('speeds').hidden = hide;
  if (!air && abs(r-riverZ)<5) {
    uni.updateMatrixWorld(true);
    for(let i=0;i<hooves.length;i++) {
      toe.setFromMatrixPosition(hooves[i].matrixWorld);
      const dz=toe.z-z, plane=waterY(toe.z);
      const surface=plane-1.5*field*(sin((r+dz)*.05235988)-sin(r*.05235988));
      const contact=toe.y-.08<surface && bankDistance(toe.x,ford+dz,riverIndex,sst)<-.015;
      if (contact && !contacts[i]) valley.splash(toe.x,plane,toe.z,now);
      contacts[i]=contact;
    }
  } else contacts.fill(0);
  valley.spray(now);
  const wider=follow(dt,y,open,heading);
  narrow += ((closeUp.includes(story.phase) ? .48 : 1) - narrow) * ease; // the crossing keeps all its stones in view on a tall screen
  camera.position.copy(eyeV); camera.fov = 2 * Math.atan(Math.tan((fov+wider) * PI / 360) / clamp(camera.aspect, narrow, 1.6)) * 180 / PI; camera.lookAt(aimV); camera.updateProjectionMatrix(); camera.updateMatrixWorld(); story.labels(); shadeSky.position.copy(eyeV);
  sun.target.position.set(x, y + .9, z); sun.position.copy(sun.target.position).addScaledVector(SUN, 8);
  const cz = camera.position.z, looking = cos(yaw), lo = cz - (looking > .72 ? 8 : 72), hi = cz + (looking < -.72 ? 8 : 72);
  for (let i=0;i<pieces.length;i++) {
    const g = pieces[i], at = g.position.z, tile = laps+i-1;
    g.visible = (tile < 5 || tile%15 === 4) && at < hi && at+P > lo;
  }
  const base = Math.round((z-r)/P)*P;
  for (let i=0;i<valley.tiles.length;i++) {
    const g = valley.tiles[i];
    let at = base+i*P;
    if (laps*P+z >= intro) at -= round*Math.round((at+P/2-cz)/round);
    g.visible = at < hi && at+P > lo;
    if (g.grove) {
      g.grove.visible = at < (looking<-.72 ? hi : cz+167) && at+P > (looking>.72 ? lo : cz-167);
      if (g.grove.visible) g.grove.position.set(0,pathY(at),at);
    }
    if (g.visible) { g.position.set(0,pathY(at),at); g.detail(max(0,abs(at+P/2-cz)-P/2),detail); }
  }
  for (const [m, u, mid] of layers) { const d = max(0, abs(mid - camera.position.z) - u.half); if (u.thin) m.count = floor(u.all * detail * clamp(1.1 - d / (u.thin === 1 ? 26 : 40), .1, 1)); m.visible = d >= u.near && d < (u.thin ? 44 : u.far); }
  glow += ((air?.big ? 2.4 : 1) - glow) * min(1, dt * 5); spark.uGlow.value = glow; spark.uSize.value = .6 + .4 * glow; V1.set(-x, y + high * .6, -z); magic.update(now, V1, SPEED * pace);
  // Map four equally spaced contacts onto the sound engine's three beat markers.
  const beat = floor(walkPhase*4), mark = beat%3, part = walkPhase*4-beat;
  hear.gait = walk > .5 ? LOOP*(floor(beat/3)+(mark===0 ? .03+.13*part : mark===1 ? .16+.15*part : .31+.72*part)) : gait;
  hear.pace = min(1,pace*1.65); hear.air = !!air; hear.fall = 1-sst(abs(r-fall),4,50); hear.river = 1-sst(min(abs(r-150),abs(r-390),abs(r-630)),3,36); hear.stream = (1-open)*clamp(1.25 - hypot(camera.position.x - centre(z), camera.position.y - y) / 12, .15, 1); sound.update(dt, hear);
  gl.info.reset(); gl.render(scene, camera); calls = gl.info.render.calls; tris = gl.info.render.triangles;
}
story.auto = !preview && (!location.search || Q.has('story') || Q.has('meet'));
if (story.auto && !Q.has('meet')) { z = 19.5; pace = 0; calm = 1; const go = () => { story.saddleUp(); eye = story.cam[0].slice(); aim = story.cam[1].slice(); fov = story.cam[2]; }; if (window.names.get('name')) go(); else window.names.ready.then(go); story.stopAt = 19.5; }
strength = story.auto ? 0 : 1;
draw(frozen ?? 0, 0);
{
  // A draw on the canvas exercises the same programs, shadow pass and uploads as riding.
  const state=[];
  scene.traverse(o=>{
    state.push([o,o.visible,o.frustumCulled,o.count]);
    o.visible=true; o.frustumCulled=false;
    if(o.isInstancedMesh) o.count=1;
  });
  gl.setViewport(0,0,1,1);
  gl.render(scene,camera);
  gl.getContext().finish();
  for(const [o,visible,culled,count] of state) {
    o.visible=visible; o.frustumCulled=culled;
    if(o.isInstancedMesh) o.count=count;
  }
  gl.setViewport(0,0,W0,H0);
  gl.info.reset(); gl.render(scene,camera);
}
$('wait').style.opacity = 0; if (!story.auto) { if (preview) $('hint').style.opacity = 0; else setTimeout(() => { $('hint').style.opacity = 0; }, 9000); $('view').hidden = false; } else $('hint').style.opacity = 0;
window.__story = story; window.__info = () => ({ world, gap, wet, rivers, x, road, step, speed: pace*SPEED, phase: story.phase, z: +z.toFixed(2), pace: +pace.toFixed(2), detail, jump: air && +air.t.toFixed(2), big: !!air?.big, log: +nextLog().toFixed(1), high: +high.toFixed(2),  calls, triangles: tris, ratio, tex: gl.info.memory.textures });
if (frozen === null) {
  let last = 0, clock = 0, n = 0, sum = 0, slow = 0;
  requestAnimationFrame(function tick(t) {
    requestAnimationFrame(tick); if (!last) { last = t; return; }
    const ms = t - last; last = t; const dt = !document.hidden && $('name').hidden ? min(ms / 1000, .05) : 0; // the ride waits while she types a name
     clock += dt; draw(clock, dt);
    if (ms < 200) { sum += ms; n++; } // once a second: show the speed, and lower the sharpness a step if the device cannot keep up
    if (sum > 1000) { const f = n * 1000 / sum; $('info').textContent = `${Math.round(f)} pictures a second · sharpness ${ratio.toFixed(2)} · plants ${Math.round(detail * 100)}%`; slow = f < 57 ? slow + 1 : 0; if (slow > 1 && !Q.has('dpr')) { if (ratio > 1.25) ratio -= .25; else if (detail > .5) detail -= .25; else ratio = 1; slow = 0; } sum = n = 0; }
  });
}
