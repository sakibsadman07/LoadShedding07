import * as T from 'three';

const mat = c => new T.MeshLambertMaterial({ color: c });
function mesh(parent, geo, color, x, y, z) {
  const m = new T.Mesh(geo, mat(color));
  m.position.set(x, y, z); m.castShadow = m.receiveShadow = true;
  parent.add(m); return m;
}
const box = (p, w, h, d, c, x, y, z) => mesh(p, new T.BoxGeometry(w, h, d), c, x, y, z);
const ball = (p, r, c, x, y, z) => mesh(p, new T.SphereGeometry(r, 10, 8), c, x, y, z);

function avatar(female, color, name) {
  const g = new T.Group(), shirt = [0x0f766e, 0xbe123c, 0xeab308, 0x4338ca][color];
  const limb = (x, y, h, c) => { const p = new T.Group(); p.position.set(x, y, 0); box(p, .18, h, .2, c, 0, -h / 2, 0); g.add(p); return p; };
  g.legs = [limb(-.13, .8, .8, 0x26334a), limb(.13, .8, .8, 0x26334a)];
  g.arms = [limb(-.37, 1.45, .65, 0xa86f4c), limb(.37, 1.45, .65, 0xa86f4c)];
  box(g, .52, .7, .28, shirt, 0, 1.15, 0);
  if (female) mesh(g, new T.CylinderGeometry(.26, .42, .6, 10), shirt, 0, .75, 0);
  ball(g, .23, 0xa86f4c, 0, 1.75, 0);
  ball(g, .25, 0x17100d, 0, 1.83, -.05);
  if (female) ball(g, .15, 0x17100d, 0, 1.7, -.27);
  if (name) {
    const c = document.createElement('canvas'); c.width = 512; c.height = 64;
    const x = c.getContext('2d'); x.font = '32px sans-serif'; x.textAlign = 'center';
    x.lineWidth = 6; x.strokeText(name, 256, 42); x.fillStyle = '#fff'; x.fillText(name, 256, 42);
    const s = new T.Sprite(new T.SpriteMaterial({ map: new T.CanvasTexture(c) }));
    s.scale.set(3, .375, 1); s.position.y = 2.35; g.add(s);
  }
  return g;
}

function pose(a, anim, t) {
  const s = anim === 'run' ? Math.sin(t * 12) : anim === 'walk' ? Math.sin(t * 7) * .6 : 0;
  a.legs.forEach((l, i) => l.rotation.x = anim === 'sit' ? -1.5 : i ? -s : s);
  a.arms.forEach((l, i) => { l.rotation.x = i ? s : -s; l.rotation.z = 0; });
  if (anim === 'wave') a.arms[1].rotation.z = 2.5 + Math.sin(t * 9) * .4;
}

export function createWorld(el, socket, me, input, onHud) {
  const scene = new T.Scene(), cam = new T.PerspectiveCamera(60, 1, .1, 200);
  const r = new T.WebGLRenderer({ antialias: true });
  r.setPixelRatio(Math.min(devicePixelRatio, 1.5)); r.shadowMap.enabled = true; el.appendChild(r.domElement);
  const hemi = new T.HemisphereLight(0xffd9b0, 0x40533a, 1.6), sun = new T.DirectionalLight(0xffa45c, 2);
  sun.position.set(-30, 25, 20); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, { left: -45, right: 45, top: 45, bottom: -45 });
  scene.add(hemi, sun);

  const solids = [], seats = [], glow = [];
  const solid = (x, z, w, d) => solids.push([x - w / 2 - .3, x + w / 2 + .3, z - d / 2 - .3, z + d / 2 + .3]);
  box(scene, 100, 1, 70, 0x5d7f3f, 0, -.5, 5);       // land
  box(scene, 100, .04, 6, 0x34363b, 0, .02, 0);      // road
  box(scene, 100, .06, 2, 0xb59a72, 0, .03, -18);    // river walk
  const water = mesh(scene, new T.PlaneGeometry(100, 20, 60, 12).rotateX(-Math.PI / 2), 0x2f7f8f, 0, .02, -30);
  box(scene, 4, .2, 22, 0x8b5a3c, 20, .1, -30);      // bridge
  [-2, 2].forEach(dx => box(scene, .2, 1, 22, 0x6b3f2a, 20 + dx, .7, -30));

  // houses and shops
  [[-30,12,5],[-20,13,9],[-9,14,4],[9,14,7],[21,12,4],[33,13,8]].forEach(([x, z, h], i) => {
    box(scene, 7, h, 6, [0xd9b48f,0x8fb3a3,0xc97b63,0xe0cf9a,0x9aa9c4,0xd4a5a5][i], x, h / 2, z);
    box(scene, 7.4, .3, 6.4, 0x7c3f32, x, h + .15, z); solid(x, z, 7, 6);
    box(scene, 1.3, 2, .1, 0x4a2f22, x, 1, z - 3.05);
    for (let y = 2.8; y < h; y += 2.2) for (const dx of [-2, 2]) glow.push(box(scene, 1.2, 1, .1, 0x49606b, x + dx, y, z - 3.05));
  });
  // tong tea stalls with benches
  [-18, 0, 16].forEach(x => {
    box(scene, 3, 1.1, 1.2, 0x7a4f2b, x, .55, -9); solid(x, -9, 3, 1.2);
    [-1.6, 1.6].forEach(dx => box(scene, .12, 2.6, .12, 0x4a3020, x + dx, 1.3, -8.4));
    box(scene, 4, .15, 2.6, 0x9aa3a8, x, 2.7, -8.8);
    [-.8, 0, .8].forEach(dx => ball(scene, .18, 0xc0c4c8, x + dx, 1.28, -9));
    box(scene, 3, .15, .5, 0x8b5a2b, x, .5, -6.8); seats.push({ x, z: -6.8 });
  });
  // riverside and square benches
  [[-28,-16.5],[-6,-16.5],[8,-16.5],[30,-16.5],[-3,7],[3,7]].forEach(([x, z]) => { box(scene, 2.4, .15, .5, 0x8b5a2b, x, .5, z); seats.push({ x, z }); });
  for (let x = -44; x <= 44; x += 8) {
    mesh(scene, new T.CylinderGeometry(.2, .3, 2.4, 6), 0x5c4030, x + 3, 1.2, -13);
    ball(scene, 1.5, 0x3f6f35, x + 3, 3.2, -13); solid(x + 3, -13, .5, .5);
    box(scene, .14, 4, .14, 0x222831, x, 2, 3.5);
    glow.push(ball(scene, .25, 0x777060, x, 4.1, 3.5));
  }
  const lamps = [-20, 0, 20].map(x => { const l = new T.PointLight(0xffb347, 0, 22); l.position.set(x, 4, 3); scene.add(l); return l; });

  let night;
  const setNight = n => {
    night = n; scene.background = new T.Color(n ? 0x0b1530 : 0xf2a579); scene.fog = new T.Fog(scene.background, 35, 110);
    hemi.intensity = n ? .5 : 1.6; sun.intensity = n ? .3 : 2; lamps.forEach(l => l.intensity = n ? 60 : 0);
    glow.forEach(m => m.material.emissive.set(n ? 0xffb347 : 0));
  };
  setNight(false);

  const self = avatar(me.female, me.color), others = new Map();
  self.position.set(0, 0, 8); scene.add(self);
  socket.on('world', ({ players, online }) => {
    const seen = new Set();
    players.forEach(p => {
      seen.add(p.id);
      let a = others.get(p.id);
      if (!a) { a = avatar(p.female, p.color, p.name); a.position.set(p.x, p.y, p.z); others.set(p.id, a); scene.add(a); }
      a.data = p;
    });
    others.forEach((a, id) => { if (!seen.has(id)) { scene.remove(a); others.delete(id); } });
    const dist = a => Math.hypot(a.data.x - self.position.x, a.data.z - self.position.z);
    const list = [...others.values()].filter(a => dist(a) < 15).sort((a, b) => dist(a) - dist(b));
    onHud({ online, nearby: list.map(a => ({ id: a.data.id, name: a.data.name, close: dist(a) < 4 })) });
  });

  const keys = {}; let yaw = 0, pitch = .35, vy = 0, sitting = false, waveUntil = 0, sent = 0, drag;
  const typing = e => e.target.tagName === 'INPUT';
  const toggleSit = () => {
    if (sitting) return void (sitting = false);
    const s = seats.find(s => Math.hypot(s.x - self.position.x, s.z - self.position.z) < 2.2);
    if (s) { sitting = true; self.position.set(s.x, -.2, s.z); self.rotation.y = 0; }
  };
  const down = e => { if (typing(e)) return; keys[e.code] = true; if (e.code === 'KeyE') toggleSit(); };
  const up = e => keys[e.code] = false;
  addEventListener('keydown', down); addEventListener('keyup', up);
  r.domElement.onpointerdown = e => { drag = e.pointerId; r.domElement.setPointerCapture(drag); };
  r.domElement.onpointermove = e => { if (e.pointerId !== drag) return; yaw -= e.movementX * .006; pitch = T.MathUtils.clamp(pitch + e.movementY * .004, .05, 1.2); };
  r.domElement.onpointerup = () => drag = null;
  const resize = () => { r.setSize(el.clientWidth, el.clientHeight); cam.aspect = el.clientWidth / el.clientHeight; cam.updateProjectionMatrix(); };
  addEventListener('resize', resize); resize();

  const free = (x, z) => Math.abs(x) < 48 && z < 38 && z > -39 && (z > -20 || Math.abs(x - 20) < 1.7) && !solids.some(([a, b, c, d]) => x > a && x < b && z > c && z < d);
  const clock = new T.Clock();
  r.setAnimationLoop(() => {
    const dt = Math.min(clock.getDelta(), .05), t = clock.elapsedTime, p = self.position;
    let f = (keys.KeyW ? 1 : 0) - (keys.KeyS ? 1 : 0) - input.y, s = (keys.KeyD ? 1 : 0) - (keys.KeyA ? 1 : 0) + input.x;
    const len = Math.hypot(f, s), run = keys.ShiftLeft || Math.hypot(input.x, input.y) > .9;
    let anim = 'idle';
    if (len > .1) {
      sitting = false; waveUntil = 0;
      const k = (run ? 7 : 3.5) * dt / Math.max(len, 1);
      const dx = (-Math.sin(yaw) * f + Math.cos(yaw) * s) * k, dz = (-Math.cos(yaw) * f - Math.sin(yaw) * s) * k;
      if (free(p.x + dx, p.z)) p.x += dx;
      if (free(p.x, p.z + dz)) p.z += dz;
      self.rotation.y = Math.atan2(dx, dz); anim = run ? 'run' : 'walk';
    }
    if ((keys.Space || input.jump) && p.y === 0 && !sitting) vy = 5;
    input.jump = false;
    if (!sitting) { vy -= 14 * dt; p.y = Math.max(0, p.y + vy * dt); if (!p.y) vy = 0; }
    if (sitting) anim = 'sit'; else if (t < waveUntil) anim = 'wave';
    pose(self, anim, t);
    others.forEach(a => {
      const d = a.data; a.position.lerp(new T.Vector3(d.x, d.y, d.z), Math.min(1, dt * 12));
      a.rotation.y = d.ry; pose(a, d.anim, t);
    });
    const v = water.geometry.attributes.position;
    for (let i = 0; i < v.count; i++) v.setY(i, Math.sin(v.getX(i) * .5 + t * 1.5) * .08 + Math.cos(v.getZ(i) + t) * .06);
    v.needsUpdate = true;
    cam.position.set(p.x + Math.sin(yaw) * Math.cos(pitch) * 7, p.y + 1.5 + Math.sin(pitch) * 7, p.z + Math.cos(yaw) * Math.cos(pitch) * 7);
    cam.lookAt(p.x, p.y + 1.5, p.z); r.render(scene, cam);
    if (t - sent > .07) { sent = t; socket.emit('move', { x: p.x, y: p.y, z: p.z, ry: self.rotation.y, anim }); }
  });

  return {
    interact: toggleSit,
    wave: () => waveUntil = clock.elapsedTime + 2,
    night: () => setNight(!night),
    dispose: () => { r.setAnimationLoop(null); removeEventListener('keydown', down); removeEventListener('keyup', up); removeEventListener('resize', resize); socket.off('world'); r.dispose(); r.domElement.remove(); }
  };
}
