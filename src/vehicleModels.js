/**
 * Procedural vehicle models. No asset files: bodywork is lofted from side-profile
 * splines (smooth, beveled panels), tires/rims are lathe-turned with real spokes and
 * brake discs, frames are tube assemblies, and bikes get a posed rider.
 *
 * Every builder returns:
 *   { body, spinners[], steerers[], steerMax, tails[], flame, light }
 * `body` has its origin on the ground between the wheels, +Z = forward.
 */
import * as THREE from 'three';

const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
const P = (a) => V3(a[0], a[1], a[2]);
const UP = V3(0, 1, 0);

/* ---------- materials ---------- */
const paintM = (c) => new THREE.MeshPhysicalMaterial({ color: c, metalness: 0.5, roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.06, side: THREE.DoubleSide });
const metalM = (c = 0xaab2bd, r = 0.3) => new THREE.MeshStandardMaterial({ color: c, metalness: 0.95, roughness: r, side: THREE.DoubleSide });
const darkM = (c = 0x14161a, r = 0.55) => new THREE.MeshStandardMaterial({ color: c, metalness: 0.35, roughness: r });
const glassM = () => new THREE.MeshPhysicalMaterial({ color: 0x0b141b, metalness: 0.2, roughness: 0.04, clearcoat: 1, transparent: true, opacity: 0.88 });
const glowM = (c, i = 2.5) => new THREE.MeshStandardMaterial({ color: 0x000000, emissive: c, emissiveIntensity: i });

/* ---------- geometry helpers ---------- */
function mesh(parent, geo, mat, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.castShadow = true;
  parent.add(m);
  return m;
}

/** Capsule tube between two points (frames, forks, limbs, exhaust...). */
function tube(parent, a, b, r, mat) {
  const d = b.clone().sub(a), l = d.length();
  const m = new THREE.Mesh(new THREE.CapsuleGeometry(r, Math.max(l - 2 * r, 0.001), 4, 10), mat);
  m.position.copy(a).addScaledVector(d, 0.5);
  m.quaternion.setFromUnitVectors(UP, d.normalize());
  m.castShadow = true;
  parent.add(m);
  return m;
}

/** Smooth beveled panel: closed spline through side-view points [z,y], extruded across X. */
function sideBody(pts, width, bevel = 0.08) {
  const curve = new THREE.CatmullRomCurve3(pts.map((p) => V3(p[0], p[1], 0)), true, 'centripetal');
  const shape = new THREE.Shape(curve.getPoints(90).slice(0, 90).map((p) => new THREE.Vector2(p.x, p.y)));
  const depth = Math.max(width - 2 * bevel, 0.01);
  const g = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 5, curveSegments: 1, steps: 1 });
  g.translate(0, 0, -depth / 2);
  g.rotateY(-Math.PI / 2);
  return g;
}

/** Fender / wheel-arch band: a lathe sector hugging a wheel (axis = X). */
function arch(r, w, p0, pl, mat) {
  const prof = [[r, -w / 2], [r + 0.025, -w / 4], [r + 0.03, 0], [r + 0.025, w / 4], [r, w / 2]].map((p) => new THREE.Vector2(p[0], p[1]));
  const g = new THREE.LatheGeometry(prof, 16, p0, pl);
  g.rotateZ(Math.PI / 2);
  const m = new THREE.Mesh(g, mat);
  m.castShadow = true;
  return m;
}

/** Tire (lathe profile) + rim barrel + spokes + hub + brake disc (+ knobby tread). Axle = X. */
function makeWheel({ r, w, rim = 0xc9ced6, spokes = 5, thin = false, knob = false }) {
  const g = new THREE.Group(), ri = r * 0.64;
  const prof = [[ri, -w / 2], [ri + (r - ri) * 0.5, -w / 2], [r - 0.025, -w * 0.44], [r, -w * 0.2], [r, w * 0.2], [r - 0.025, w * 0.44], [ri + (r - ri) * 0.5, w / 2], [ri, w / 2]].map((p) => new THREE.Vector2(p[0], p[1]));
  const tg = new THREE.LatheGeometry(prof, 36);
  tg.rotateZ(Math.PI / 2);
  mesh(g, tg, darkM(0x0c0c0e, 0.9));
  const bg = new THREE.CylinderGeometry(ri, ri, w * 0.92, 28, 1, true);
  bg.rotateZ(Math.PI / 2);
  mesh(g, bg, metalM(rim), 0, 0, 0);
  const rm = metalM(rim, 0.25);
  for (let i = 0; i < spokes; i++) {
    const a = new THREE.Group();
    a.rotation.x = (i / spokes) * Math.PI * 2;
    mesh(a, new THREE.BoxGeometry(thin ? 0.012 : 0.045, ri * 0.95, thin ? 0.012 : ri * 0.2), rm, 0, ri * 0.5, 0);
    g.add(a);
  }
  const hub = new THREE.CylinderGeometry(0.05, 0.05, w * 1.15, 14);
  hub.rotateZ(Math.PI / 2);
  mesh(g, hub, metalM(0x777d86, 0.35));
  const disc = new THREE.CylinderGeometry(ri * 0.74, ri * 0.74, 0.012, 32);
  disc.rotateZ(Math.PI / 2);
  mesh(g, disc, metalM(0x80858d, 0.4), w * 0.28, 0, 0);
  if (knob) {
    const inst = new THREE.InstancedMesh(new THREE.BoxGeometry(w * 0.85, 0.045, 0.06), darkM(0x0c0c0e, 0.95), 32);
    const d = new THREE.Object3D();
    for (let i = 0; i < 32; i++) {
      const a = (i / 32) * Math.PI * 2;
      d.position.set(0, Math.cos(a) * (r + 0.004), Math.sin(a) * (r + 0.004));
      d.rotation.set(a, 0, 0);
      d.updateMatrix();
      inst.setMatrixAt(i, d.matrix);
    }
    g.add(inst);
  }
  return g;
}

function mountWheel(parent, x, y, z, o) {
  const st = new THREE.Group();
  st.position.set(x, y, z);
  parent.add(st);
  const spin = makeWheel(o);
  st.add(spin);
  return { steer: st, spin };
}

function headlamp(body, x, y, z, on) {
  if (!on) return { intensity: 0 };
  const l = new THREE.SpotLight(0xfff1d6, 0, 90, 0.5, 0.6, 2);
  l.position.set(x, y, z);
  const t = new THREE.Object3D();
  t.position.set(x, y - 1.5, z + 30);
  body.add(l, t);
  l.target = t;
  return l;
}

function flames(body, pts) {
  const g = new THREE.Group();
  g.visible = false;
  for (const p of pts) {
    const geo = new THREE.ConeGeometry(0.12, 0.9, 10);
    geo.rotateX(-Math.PI / 2);
    g.add(new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: 0xff8a1f, transparent: true, opacity: 0.85 })));
    g.children[g.children.length - 1].position.set(p[0], p[1], p[2] - 0.45);
  }
  body.add(g);
  return g;
}

/* ---------- rider ---------- */
function makeRider(parent, r) {
  const suit = paintM(r.suit), dk = darkM(0x101114, 0.6), hip = P(r.hip), sh = P(r.sh);
  tube(parent, hip, sh, 0.16, suit);
  const hd = sh.clone().add(V3(0, 0.2, 0.08));
  mesh(parent, new THREE.SphereGeometry(0.14, 20, 14), paintM(r.helmet), hd.x, hd.y, hd.z).scale.set(1, 1.05, 1.22);
  mesh(parent, new THREE.SphereGeometry(0.12, 14, 10), glassM(), hd.x, hd.y + 0.015, hd.z + 0.085).scale.set(1.0, 0.5, 0.7);
  if (r.mx) mesh(parent, new THREE.BoxGeometry(0.2, 0.015, 0.16), paintM(r.helmet), hd.x, hd.y + 0.1, hd.z + 0.2);
  for (const s of [-1, 1]) {
    const sho = V3(s * 0.2, sh.y - 0.02, sh.z - 0.02), hand = V3(s * r.hand[0], r.hand[1], r.hand[2]);
    const el = sho.clone().lerp(hand, 0.5).add(V3(s * 0.07, -0.06, 0));
    tube(parent, sho, el, 0.05, suit); tube(parent, el, hand, 0.045, suit);
    mesh(parent, new THREE.SphereGeometry(0.05, 8, 8), dk, hand.x, hand.y, hand.z);
    const hp = V3(s * 0.12, hip.y, hip.z), kn = V3(s * r.knee[0], r.knee[1], r.knee[2]), ft = V3(s * r.foot[0], r.foot[1], r.foot[2]);
    tube(parent, hp, kn, 0.085, suit); tube(parent, kn, ft, 0.065, dk);
    mesh(parent, new THREE.BoxGeometry(0.1, 0.08, 0.26), dk, ft.x, ft.y - 0.02, ft.z + 0.06);
  }
}

/* ---------- motorcycle ---------- */
function makeBike(o, lights) {
  const body = new THREE.Group(), paint = paintM(o.paint), tankP = paintM(o.tankPaint ?? o.paint);
  const dark = darkM(), alu = metalM(0x9ba3ad, 0.35), gold = metalM(0xd4a017, 0.3), eng = darkM(0x23262c, 0.45);
  const spinners = [], tails = [], fz = o.wb / 2, rz = -fz, pz = rz + 0.46;
  const wopt = (r, w) => ({ r, w, rim: o.rim, spokes: o.spokes, thin: o.thin, knob: o.knob });

  spinners.push(mountWheel(body, 0, o.rr, rz, wopt(o.rr, o.rw)).spin);
  for (const s of [-1, 1]) {
    tube(body, V3(s * 0.1, o.pivotY, pz), V3(s * 0.11, o.rr, rz), 0.032, alu); // swingarm
    tube(body, V3(s * 0.11, o.headY - 0.04, fz - 0.28), V3(s * 0.12, o.pivotY + 0.04, pz + 0.02), 0.035, o.frame === 'steel' ? darkM(0x2a2c30, 0.4) : alu); // frame spar
  }
  tube(body, V3(0, o.pivotY + 0.32, pz - 0.12), V3(0, o.pivotY - 0.06, pz - 0.28), 0.03, gold); // shock
  mesh(body, new THREE.BoxGeometry(0.3, 0.34, 0.46), eng, 0, o.engY, 0.06);
  mesh(body, new THREE.BoxGeometry(0.24, 0.12, 0.34), eng, 0, o.engY + 0.22, 0.14);
  const cc = new THREE.CylinderGeometry(0.1, 0.1, 0.34, 14); cc.rotateZ(Math.PI / 2);
  mesh(body, cc, alu, 0, o.engY - 0.1, -0.12);

  // exhaust: header -> muffler
  const e = o.exh;
  for (let i = 0; i < e.length - 1; i++) tube(body, P(e[i]), P(e[i + 1]), i === e.length - 2 ? o.exhR * 1.3 : o.exhR * 0.8, alu);
  const last = e[e.length - 1];
  mesh(body, new THREE.CircleGeometry(o.exhR * 1.1, 14), dark, last[0], last[1], last[2] - 0.001).rotation.y = Math.PI;

  // bodywork
  mesh(body, sideBody(o.fairing, o.fairW, 0.07), paint);
  mesh(body, sideBody(o.tank, o.tankW, 0.07), tankP);
  mesh(body, sideBody(o.tail, o.tailW, 0.05), paint);
  mesh(body, sideBody(o.seat, o.seatW, 0.03), dark);
  if (o.screen) mesh(body, sideBody(o.screen, 0.2, 0.01), glassM());

  // steering assembly pivots about the headstock
  const wrap = new THREE.Group(), fa = new THREE.Group(), hp = V3(0, o.headY, fz - 0.26);
  wrap.position.copy(hp); fa.position.copy(hp).negate(); wrap.add(fa); body.add(wrap);
  spinners.push(mountWheel(fa, 0, o.fr, fz, wopt(o.fr, o.fw)).spin);
  for (const s of [-1, 1]) {
    const lo = V3(s * 0.105, o.fr, fz), top = V3(s * 0.095, o.headY + 0.1, fz - 0.3), mid = lo.clone().lerp(top, 0.5);
    tube(fa, lo, mid, 0.026, alu);
    tube(fa, mid, top, 0.034, o.fork === 'gold' ? gold : darkM(0x1d2026, 0.3));
    const bar = V3(s * o.rider.hand[0], o.rider.hand[1], o.rider.hand[2]);
    tube(fa, V3(s * 0.09, o.headY + 0.1, fz - 0.3), bar, 0.018, dark);
    if (o.guards) tube(fa, bar.clone().add(V3(s * 0.02, 0.0, 0.02)), bar.clone().add(V3(s * 0.08, 0.05, 0.12)), 0.012, dark);
  }
  tube(fa, V3(-0.1, o.headY + 0.1, fz - 0.3), V3(0.1, o.headY + 0.1, fz - 0.3), 0.03, alu);
  const fender = arch(o.fr + 0.035, o.fw + 0.07, 0.2, 2.0, tankP);
  fender.position.set(0, o.fr + (o.fenderY || 0), fz);
  fa.add(fender);

  // lights
  for (const s of o.hlTwin ? [-1, 1] : [0]) mesh(body, new THREE.BoxGeometry(o.hlTwin ? 0.12 : 0.2, 0.07, 0.05), glowM(0xfff4d6, 3), s * 0.11, o.hl[0], o.hl[1]);
  const tm = glowM(0xff2020, 1.2); tails.push(tm);
  mesh(body, new THREE.BoxGeometry(0.16, 0.05, 0.04), tm, o.tailLight[0], o.tailLight[1], o.tailLight[2]);

  makeRider(body, o.rider);
  return { body, spinners, steerers: [wrap], steerMax: 0.3, tails, flame: flames(body, [[last[0], last[1], last[2] - 0.05]]), light: headlamp(body, 0, o.hl[0], o.hl[1] + 0.05, lights) };
}

const SPORT = {
  wb: 1.42, fr: 0.33, rr: 0.34, fw: 0.13, rw: 0.2, rim: 0xc9ced6, spokes: 5, headY: 0.86, pivotY: 0.5, engY: 0.5,
  paint: 0xdc143c, tankPaint: 0x16181d, fork: 'gold', bars: 'clip', hlTwin: true, hl: [0.82, 0.6], tailLight: [0, 0.93, -1.03],
  fairing: [[0.62, 0.7], [0.56, 0.98], [0.36, 1.16], [0.08, 1.1], [-0.02, 0.86], [0.02, 0.55], [0.25, 0.45], [0.5, 0.52]], fairW: 0.38,
  tank: [[0.3, 1.0], [0.1, 1.1], [-0.18, 1.06], [-0.3, 0.92], [-0.12, 0.82], [0.14, 0.86]], tankW: 0.3,
  tail: [[-0.22, 0.94], [-0.5, 1.02], [-0.92, 1.06], [-1.02, 0.96], [-0.85, 0.8], [-0.4, 0.76]], tailW: 0.24,
  seat: [[-0.1, 0.86], [-0.4, 0.93], [-0.75, 0.96], [-0.78, 0.88], [-0.4, 0.8]], seatW: 0.2,
  screen: [[0.4, 1.14], [0.22, 1.36], [0.12, 1.3], [0.2, 1.1]],
  exh: [[0.13, 0.28, 0.3], [0.17, 0.36, -0.15], [0.2, 0.5, -0.78]], exhR: 0.05,
  rider: { hip: [0, 0.9, -0.28], sh: [0, 1.27, 0.1], hand: [0.34, 1.0, 0.33], knee: [0.2, 0.72, 0.12], foot: [0.2, 0.42, -0.14], suit: 0x1b1f2a, helmet: 0xf5f5f5 }
};
const ENDURO = {
  wb: 1.5, fr: 0.4, rr: 0.38, fw: 0.1, rw: 0.14, rim: 0xe5e7eb, spokes: 16, thin: true, knob: true, headY: 1.0, pivotY: 0.62, engY: 0.55,
  paint: 0xf97316, tankPaint: 0xf97316, fork: 'gold', bars: 'wide', guards: true, frame: 'steel', fenderY: 0.1, hl: [1.08, 0.64], tailLight: [0, 1.0, -1.12],
  fairing: [[0.55, 0.95], [0.52, 1.22], [0.4, 1.27], [0.38, 0.9]], fairW: 0.2,
  tank: [[0.32, 1.0], [0.1, 1.12], [-0.3, 1.1], [-0.4, 0.95], [-0.1, 0.78], [0.2, 0.82]], tankW: 0.34,
  tail: [[-0.3, 1.02], [-0.7, 1.08], [-1.1, 1.06], [-1.08, 0.95], [-0.7, 0.9], [-0.35, 0.9]], tailW: 0.18,
  seat: [[-0.1, 0.98], [-0.5, 1.03], [-0.85, 1.02], [-0.85, 0.96], [-0.4, 0.9]], seatW: 0.2,
  exh: [[0.12, 0.35, 0.25], [0.2, 0.62, 0.2], [0.21, 0.98, -0.35], [0.2, 1.04, -0.72]], exhR: 0.045,
  rider: { hip: [0, 0.98, -0.35], sh: [0, 1.4, -0.05], hand: [0.42, 1.2, 0.3], knee: [0.22, 0.8, 0.1], foot: [0.22, 0.5, -0.1], suit: 0x111111, helmet: 0xf97316, mx: true }
};

/* ---------- hover bike ---------- */
function makeHover(o, lights) {
  const body = new THREE.Group(), paint = paintM(o.paint), dark = darkM(0x101216, 0.4), glow = glowM(o.glow, 3), alu = metalM(0xaab2bd, 0.3), tails = [];
  mesh(body, sideBody([[1.45, 0.55], [1.1, 0.78], [0.3, 0.92], [-0.6, 0.9], [-1.2, 0.78], [-1.3, 0.6], [-0.5, 0.4], [0.8, 0.42]], 0.5, 0.1), paint);
  mesh(body, sideBody([[0.5, 0.88], [0.2, 1.1], [-0.3, 1.08], [-0.6, 0.88]], 0.34, 0.05), glassM());
  for (const s of [-1, 1]) {
    const pod = new THREE.CylinderGeometry(0.2, 0.17, 1.1, 20); pod.rotateX(Math.PI / 2);
    mesh(body, pod, dark, s * 0.55, 0.52, -0.7);
    const ring = new THREE.TorusGeometry(0.17, 0.03, 8, 24);
    mesh(body, ring, glow, s * 0.55, 0.52, -1.26);
    mesh(body, new THREE.TorusGeometry(0.19, 0.025, 8, 24), alu, s * 0.55, 0.52, -0.15);
    mesh(body, new THREE.BoxGeometry(0.06, 0.35, 0.55), paint, s * 0.66, 0.78, -1.05).rotation.z = s * 0.15;
    tube(body, V3(s * 0.28, 0.6, -0.2), V3(s * 0.5, 0.52, -0.35), 0.04, alu);
    mesh(body, new THREE.BoxGeometry(0.5, 0.03, 0.3), paint, s * 0.4, 0.6, 0.95).rotation.z = s * -0.1;
  }
  const ug = new THREE.TorusGeometry(0.55, 0.025, 8, 36); ug.rotateX(Math.PI / 2);
  mesh(body, ug, glow, 0, 0.15, 0);
  mesh(body, new THREE.BoxGeometry(0.34, 0.05, 0.05), glowM(0xffffff, 3), 0, 0.64, 1.36);
  const tm = glowM(0xff2060, 1.5); tails.push(tm);
  mesh(body, new THREE.BoxGeometry(0.3, 0.05, 0.04), tm, 0, 0.74, -1.32);
  makeRider(body, { hip: [0, 0.86, -0.45], sh: [0, 1.17, -0.05], hand: [0.26, 0.9, 0.38], knee: [0.24, 0.72, -0.02], foot: [0.22, 0.52, -0.5], suit: 0x0f172a, helmet: o.paint });
  if (lights) { const pl = new THREE.PointLight(o.glow, 12, 7, 2); pl.position.set(0, 0.2, 0); body.add(pl); }
  return { body, spinners: [], steerers: [], steerMax: 0, tails, flame: flames(body, [[0.55, 0.52, -1.3], [-0.55, 0.52, -1.3]]), light: headlamp(body, 0, 0.62, 1.4, lights) };
}
const HOVER = { paint: 0x38bdf8, glow: 0x22d3ee };

/* ---------- cars ---------- */
function makeCar(o, lights) {
  const body = new THREE.Group(), paint = paintM(o.paint), dark = darkM(0x0e0f12, 0.5), met = metalM(), tails = [], spinners = [], steerers = [];
  const track = o.width + o.ww - 0.04, hw = track / 2, zf = o.wb / 2, zr = -zf, L2 = o.length / 2;
  for (const [sx, z, fr] of [[1, zf, 1], [-1, zf, 1], [1, zr, 0], [-1, zr, 0]]) {
    const w = mountWheel(body, sx * hw, o.wr, z, { r: o.wr, w: o.ww, rim: o.rim, spokes: o.spokes, knob: o.knob });
    spinners.push(w.spin);
    if (fr) steerers.push(w.steer);
    const a = arch(o.wr + 0.07, o.ww + 0.1, 0.35, 2.45, paint);
    a.position.set(sx * hw, o.wr, z);
    body.add(a);
  }
  mesh(body, sideBody(o.body, o.width, 0.14), paint);
  mesh(body, sideBody(o.cabin, o.cabW, 0.05), glassM());
  mesh(body, new THREE.BoxGeometry(o.cabW - 0.04, 0.05, o.roofL), o.roofAcc ? paintM(o.roofAcc) : paint, 0, o.roofY, o.roofZ);
  mesh(body, new THREE.BoxGeometry(o.width - 0.1, 0.14, o.length - 0.7), dark, 0, o.clear + 0.08, 0);
  for (const s of [-1, 1]) {
    mesh(body, new THREE.SphereGeometry(0.16, 14, 10), glowM(0xfff4d6, 3), s * (o.width / 2 - 0.24), o.hl[0], o.hl[1]).scale.set(1.5, 0.6, 0.9);
    mesh(body, new THREE.BoxGeometry(0.1, 0.1, 0.18), paint, s * (o.cabW / 2 + 0.08), o.roofY - 0.38, o.roofZ + o.roofL / 2 + 0.05); // mirror
  }
  mesh(body, new THREE.BoxGeometry(o.width - 0.7, 0.18, 0.05), dark, 0, o.hl[0] - 0.14, o.hl[1] + 0.04); // grille
  const tm = glowM(0xff1a1a, 1.2); tails.push(tm);
  mesh(body, new THREE.BoxGeometry(o.width - 0.5, 0.1, 0.06), tm, 0, o.tl[0], o.tl[1]);
  if (o.splitter) mesh(body, new THREE.BoxGeometry(o.width + 0.1, 0.04, 0.45), dark, 0, o.clear + 0.04, L2 - 0.05);
  if (o.sideSkirt) {
    for (const s of [-1, 1]) {
      mesh(body, new THREE.BoxGeometry(0.12, 0.09, o.sideSkirt.length), dark, s * (o.width / 2 - 0.015), o.sideSkirt.y, o.sideSkirt.z);
    }
  }
  if (o.diffuser) {
    for (let i = -2; i <= 2; i++) mesh(body, new THREE.BoxGeometry(0.035, 0.12, 0.38), dark, i * 0.25, o.clear + 0.12, -L2 + 0.12);
  }
  if (o.hoodVent) {
    for (const s of [-1, 1]) {
      mesh(body, new THREE.BoxGeometry(0.22, 0.025, 0.42), dark, s * 0.48, 0.86, L2 - 0.82);
      for (let i = 0; i < 3; i++) mesh(body, new THREE.BoxGeometry(0.018, 0.012, 0.32), met, s * 0.48 + (i - 1) * 0.055, 0.88, L2 - 0.82);
    }
  }
  if (o.roofRails) {
    for (const s of [-1, 1]) {
      tube(body, V3(s * (o.cabW / 2 - 0.12), o.roofY + 0.06, o.roofZ - o.roofL / 2 + 0.12), V3(s * (o.cabW / 2 - 0.12), o.roofY + 0.06, o.roofZ + o.roofL / 2 - 0.12), 0.035, met);
      for (const z of [-0.55, 0.45]) tube(body, V3(s * (o.cabW / 2 - 0.12), o.roofY + 0.02, o.roofZ + z), V3(s * (o.cabW / 2 - 0.12), o.roofY + 0.06, o.roofZ + z), 0.025, dark);
    }
  }
  if (o.wing) {
    for (const s of [-1, 1]) {
      mesh(body, new THREE.BoxGeometry(0.05, 0.32, 0.12), dark, s * 0.55, o.wing.y - 0.16, o.wing.z);
      mesh(body, new THREE.BoxGeometry(0.04, 0.2, 0.5), dark, s * (o.width / 2 - 0.02), o.wing.y, o.wing.z);
    }
    mesh(body, new THREE.BoxGeometry(o.width - 0.05, 0.05, 0.45), paint, 0, o.wing.y, o.wing.z);
  }
  if (o.lightbar) {
    mesh(body, new THREE.BoxGeometry(1.2, 0.1, 0.1), dark, 0, o.lightbar.y, o.lightbar.z);
    for (let i = -2; i <= 2; i++) mesh(body, new THREE.BoxGeometry(0.16, 0.08, 0.04), glowM(0xfff4d6, 3), i * 0.22, o.lightbar.y, o.lightbar.z + 0.06);
  }
  if (o.bullbar) {
    for (const s of [-1, 1]) tube(body, V3(s * 0.6, 0.45, L2 + 0.12), V3(s * 0.6, 1.0, L2 + 0.12), 0.035, met);
    tube(body, V3(-0.6, 0.95, L2 + 0.12), V3(0.6, 0.95, L2 + 0.12), 0.035, met);
    tube(body, V3(-0.6, 0.55, L2 + 0.12), V3(0.6, 0.55, L2 + 0.12), 0.035, met);
  }
  if (o.bed) {
    const bz = (o.bed[0] + o.bed[1]) / 2, bl = o.bed[0] - o.bed[1];
    mesh(body, new THREE.BoxGeometry(o.width - 0.2, 0.06, bl), darkM(0x1a1b1e, 0.8), 0, 0.82, bz);
    for (const s of [-1, 1]) mesh(body, new THREE.BoxGeometry(0.1, 0.5, bl), paint, s * (o.width / 2 - 0.05), 1.05, bz);
    mesh(body, new THREE.BoxGeometry(o.width - 0.05, 0.5, 0.1), paint, 0, 1.05, o.bed[1]);
    mesh(body, new THREE.BoxGeometry(o.width - 0.3, 0.45, 0.08), paint, 0, 1.03, o.bed[0]);
  }
  const ex = [[o.exh[0], o.exh[1], o.exh[2]], [-o.exh[0], o.exh[1], o.exh[2]]];
  for (const p of ex) { const c = new THREE.CylinderGeometry(0.05, 0.05, 0.22, 12); c.rotateX(Math.PI / 2); mesh(body, c, met, p[0], p[1], p[2]); }
  return { body, spinners, steerers, steerMax: 0.45, tails, flame: flames(body, ex), light: headlamp(body, 0, o.hl[0] - 0.05, L2, lights) };
}

const GT = {
  paint: 0xf2b705, rim: 0x1a1a1d, spokes: 6, length: 4.4, width: 1.72, wb: 2.55, wr: 0.34, ww: 0.26, clear: 0.16,
  body: [[2.12, 0.34], [2.22, 0.56], [1.98, 0.74], [1.15, 0.82], [0.45, 0.86], [-0.25, 0.9], [-1.2, 0.93], [-2.0, 0.91], [-2.2, 0.74], [-2.16, 0.44], [-1.9, 0.3], [0, 0.27], [1.9, 0.3]],
  cabin: [[1.05, 0.82], [0.55, 1.2], [-0.2, 1.33], [-0.95, 1.24], [-1.5, 0.92], [-0.2, 0.8]], cabW: 1.44, roofY: 1.345, roofZ: -0.22, roofL: 0.9,
  hl: [0.66, 2.1], tl: [0.78, -2.2], splitter: true, wing: { y: 1.2, z: -1.98 }, exh: [0.45, 0.3, -2.22]
};
const RALLY = {
  paint: 0x1d4ed8, roofAcc: 0xf8fafc, rim: 0xd4a017, spokes: 8, length: 4.0, width: 1.74, wb: 2.55, wr: 0.37, ww: 0.25, clear: 0.26,
  body: [[2.0, 0.52], [2.06, 0.74], [1.8, 0.92], [1.0, 1.0], [0.3, 1.02], [-1.0, 1.06], [-1.85, 1.02], [-2.02, 0.86], [-2.0, 0.58], [-1.8, 0.46], [0, 0.42], [1.8, 0.46]],
  cabin: [[0.95, 0.98], [0.4, 1.5], [-0.9, 1.58], [-1.65, 1.46], [-1.9, 1.06], [-0.2, 0.95]], cabW: 1.5, roofY: 1.585, roofZ: -0.5, roofL: 1.2,
  hl: [0.72, 2.0], tl: [0.88, -2.02], splitter: true, wing: { y: 1.55, z: -1.95 }, exh: [0.5, 0.4, -2.04], lightbar: { y: 1.64, z: 0.35 }
};
const PICKUP = {
  paint: 0x3f6212, rim: 0x2a2a2e, spokes: 6, knob: true, length: 5.1, width: 1.95, wb: 3.1, wr: 0.44, ww: 0.32, clear: 0.34,
  body: [[2.5, 0.5], [2.6, 0.86], [2.45, 1.15], [1.5, 1.22], [0.9, 1.26], [-0.4, 1.26], [-0.5, 1.0], [-0.5, 0.62], [-0.3, 0.5], [1.5, 0.46]],
  cabin: [[0.95, 1.22], [0.55, 1.85], [-0.35, 1.9], [-0.52, 1.22], [0.2, 1.18]], cabW: 1.7, roofY: 1.915, roofZ: 0.1, roofL: 1.0,
  hl: [0.92, 2.55], tl: [0.95, -2.58], exh: [0.7, 0.45, -2.55], bullbar: true, bed: [-0.55, -2.55], lightbar: { y: 1.98, z: 0.3 }
};

const HYPERCAR = {
  paint: 0x18a7a1, roofAcc: 0x101820, rim: 0x15191f, spokes: 10, length: 4.75, width: 1.98, wb: 2.72, wr: 0.35, ww: 0.31, clear: 0.17,
  body: [[2.28, 0.34], [2.36, 0.52], [2.18, 0.7], [1.55, 0.78], [0.72, 0.82], [-0.42, 0.84], [-1.45, 0.8], [-2.2, 0.72], [-2.38, 0.55], [-2.2, 0.38], [-1.5, 0.29], [0.4, 0.28], [1.8, 0.3]],
  cabin: [[1.15, 0.78], [0.72, 1.18], [0.05, 1.32], [-0.72, 1.24], [-1.35, 0.82], [-0.2, 0.76]], cabW: 1.62, roofY: 1.335, roofZ: -0.12, roofL: 0.92,
  hl: [0.63, 2.28], tl: [0.69, -2.34], splitter: true, wing: { y: 1.08, z: -2.12 }, exh: [0.48, 0.34, -2.38],
  sideSkirt: { y: 0.31, z: 0, length: 2.95, width: 0.16 }, diffuser: true, hoodVent: true
};
const LUX_SUV = {
  paint: 0x263b35, roofAcc: 0x171c20, rim: 0x252a2e, spokes: 10, length: 4.95, width: 2.02, wb: 2.95, wr: 0.46, ww: 0.32, clear: 0.34,
  body: [[2.38, 0.52], [2.48, 0.9], [2.32, 1.22], [1.72, 1.34], [0.92, 1.36], [-0.82, 1.34], [-1.72, 1.29], [-2.35, 1.12], [-2.46, 0.7], [-2.22, 0.49], [-0.9, 0.43], [1.7, 0.45]],
  cabin: [[1.58, 1.32], [1.12, 1.92], [0.62, 2.02], [-1.18, 2.0], [-1.78, 1.42], [-0.2, 1.3]], cabW: 1.78, roofY: 2.035, roofZ: -0.28, roofL: 2.0,
  hl: [0.98, 2.44], tl: [1.05, -2.42], exh: [0.64, 0.48, -2.43], bullbar: false,
  sideSkirt: { y: 0.43, z: 0, length: 2.5, width: 0.14 }, roofRails: true
};

const DATA = {
  superbike: { make: makeBike, o: SPORT }, enduro: { make: makeBike, o: ENDURO }, hover: { make: makeHover, o: HOVER },
  gt: { make: makeCar, o: GT }, rally: { make: makeCar, o: RALLY }, pickup: { make: makeCar, o: PICKUP },
  hypercar: { make: makeCar, o: HYPERCAR }, lux_suv: { make: makeCar, o: LUX_SUV }
};

/** opts: { paint?: hex override, lights?: bool (player vehicle only) } */
export function buildVehicleModel(key, opts = {}) {
  const d = DATA[key], lights = opts.lights !== false;
  const m = d.make(opts.paint != null ? { ...d.o, paint: opts.paint } : d.o, lights);
  m.body.traverse((c) => { if (c.isMesh && !lights) c.castShadow = false; });
  return m;
}
