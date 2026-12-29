// The lost fawn: looks about, flicks its ears, folds its legs in a hop.
export function createFawn(THREE, root, map, size = 1) { // also the rabbit: same joints, smaller shadow
  const J = {}, q = new THREE.Quaternion(), e = new THREE.Euler(), { sin, max, PI } = Math;
  root.traverse((o) => { o.frustumCulled = false; if (o.isMesh) o.material = new THREE.MeshStandardMaterial({ map, roughness: .85, color: 0xd8d2c4 });
    if (o.isBone) { const g = new THREE.Quaternion(); for (let p = o.parent; p && p !== root; p = p.parent) g.premultiply(p.quaternion); J[o.name.slice(2)] = { b: o, q: o.quaternion.clone(), g, i: g.clone().invert() }; } });
  const turn = (n, x, y = 0, z = 0) => { const s = J[n]; s.b.quaternion.copy(s.i).multiply(q.setFromEuler(e.set(x, y, z))).multiply(s.g).multiply(s.q); };
  const holder = new THREE.Group(); holder.add(root); root.scale.setScalar(size);
  const c = document.createElement('canvas'); c.width = c.height = 32; const x = c.getContext('2d'), g = x.createRadialGradient(16, 16, 1, 16, 16, 16); g.addColorStop(0, 'rgba(8,10,4,.6)'); g.addColorStop(1, 'rgba(8,10,4,0)'); x.fillStyle = g; x.fillRect(0, 0, 32, 32);
  const shade = new THREE.Mesh(new THREE.PlaneGeometry(.55, .95).rotateX(-PI / 2), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false, fog: false })); shade.position.y = .03; shade.scale.setScalar(size); holder.add(shade);
  return { root: holder, move(t, air, happy, lift = 0) { shade.position.y = .03 - lift; // air: 0 on the ground, else place in the hop 0-1
    const a = air ? sin(PI * air) : 0, k = 1 - 2 * air, look = sin(t * .5) * sin(t * .23 + 2), ear = max(0, sin(t * 1.3)) ** 8, br = sin(t * 2.4);
    turn('body', air ? -.28 * k * a : .006 * br); turn('neck', .10 * a * k + .03 * br + (happy ? .10 * sin(t * 6) : 0), .16 * look); turn('head', -.05 * br + .12 * a, .30 * look, happy ? .12 * sin(t * 5) : .05 * look);
    turn('earL', 0, 0, .25 * ear + .25 * a); turn('earR', 0, 0, -.25 * max(0, sin(t * 1.3 + 2)) ** 8 - .25 * a); turn('tail', .3 * a, .25 * sin(t * (happy ? 16 : 3)) * (happy ? 1 : ear + .1));
    for (const s of ['L', 'R']) { turn('fu' + s, -1.0 * a); turn('fl' + s, 1.5 * a); turn('hu' + s, air ? .75 * a : 0); turn('hl' + s, -.35 * a); }
  } };
}
