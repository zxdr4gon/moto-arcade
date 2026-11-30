/** Procedural track construction: ground, road ribbon, checkpoint gates, decor, ramps, boost pads. */
import * as THREE from 'three';
import { rng } from './utils.js';
import { rampProfile } from './physics.js';

export function noiseTexture(hex, amp, size = 128) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d'), r = (hex >> 16) & 255, gg = (hex >> 8) & 255, b = hex & 255;
  g.fillStyle = `rgb(${r},${gg},${b})`;
  g.fillRect(0, 0, size, size);
  for (let i = 0; i < size * size * 0.5; i++) {
    const d = (Math.random() - 0.5) * amp * 2;
    g.fillStyle = `rgb(${Math.max(0, Math.min(255, r + d))},${Math.max(0, Math.min(255, gg + d))},${Math.max(0, Math.min(255, b + d))})`;
    g.fillRect(Math.random() * size, Math.random() * size, 2, 2);
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

function ribbon(pts, N, w, off, y, mat) {
  const p = [], uv = [], ix = [];
  let dist = 0;
  for (let i = 0; i <= N; i++) {
    const a = pts[i % N], b = pts[(i + 1) % N], q = pts[(i + N - 1) % N];
    const tx = b[0] - q[0], tz = b[1] - q[1], l = Math.hypot(tx, tz), nx = -tz / l, nz = tx / l;
    p.push(a[0] + nx * (off - w / 2), y, a[1] + nz * (off - w / 2), a[0] + nx * (off + w / 2), y, a[1] + nz * (off + w / 2));
    uv.push(0, dist / 8, 1, dist / 8);
    dist += Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (i < N) { const k = i * 2; ix.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(ix);
  g.computeVertexNormals();
  const m = new THREE.Mesh(g, mat);
  m.receiveShadow = true;
  return m;
}

export function buildTrack(T, parent) {
  const out = { pts: [], cps: [], gates: [], N: 240, ground: null, tang: null };
  const N = out.N, rnd = rng(7);

  const gt = noiseTexture(T.ground, 14);
  gt.repeat.set(400, 400);
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(4000, 4000), new THREE.MeshStandardMaterial({ map: gt, roughness: 1, metalness: 0 }));
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  parent.add(ground);
  out.ground = ground;

  if (T.kind === 'circuit') {
    const pts = out.pts;
    for (let i = 0; i < N; i++) pts.push(T.shape((i / N) * Math.PI * 2));
    out.tang = (i) => { const p = pts[i % N], q = pts[(i + 1) % N]; return Math.atan2(q[0] - p[0], q[1] - p[1]); };
    const rt = noiseTexture(T.road, 10);
    const road = ribbon(pts, N, T.w, 0, 0.04, new THREE.MeshStandardMaterial({ map: rt, roughness: 0.9, metalness: 0, side: THREE.DoubleSide }));
    parent.add(road);
    const em = new THREE.MeshBasicMaterial({ color: T.edge, side: THREE.DoubleSide });
    parent.add(ribbon(pts, N, 0.5, T.w / 2 - 0.4, 0.07, em), ribbon(pts, N, 0.5, -T.w / 2 + 0.4, 0.07, em),
      ribbon(pts, N, 0.3, 0, 0.06, new THREE.MeshBasicMaterial({ color: 0xcccccc, side: THREE.DoubleSide })));
    for (let k = 1; k <= 5; k++) out.cps.push(Math.floor((N * k) / 6));
    out.cps.push(0); // last checkpoint = start/finish line
    out.cps.forEach((ci) => {
      const p = pts[ci], g = new THREE.Group(), mt = new THREE.MeshBasicMaterial({ color: 0xffffff });
      for (const s of [-1, 1]) { const c = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 7, 8), mt); c.position.set(s * T.w / 2, 3.5, 0); g.add(c); }
      const b = new THREE.Mesh(new THREE.BoxGeometry(T.w, 0.6, 0.6), mt); b.position.y = 7; g.add(b);
      g.position.set(p[0], 0, p[1]); g.rotation.y = out.tang(ci); g.userData.mt = mt;
      parent.add(g); out.gates.push(g);
    });
  }

  const far = (x, z, d) => out.pts.every((p) => Math.hypot(p[0] - x, p[1] - z) > d);
  if (T.decor === 'city') {
    for (let i = 0; i < 110; i++) {
      const x = (rnd() - 0.5) * 700, z = (rnd() - 0.5) * 600;
      if (!far(x, z, T.w / 2 + 16)) continue;
      const h = 10 + rnd() * 60, c = [0x22d3ee, 0xf43f5e, 0xa78bfa][i % 3];
      const b = new THREE.Mesh(new THREE.BoxGeometry(10 + rnd() * 14, h, 10 + rnd() * 14), new THREE.MeshStandardMaterial({ color: 0x10121c, emissive: c, emissiveIntensity: 0.28, roughness: 0.6 }));
      b.position.set(x, h / 2, z); parent.add(b);
    }
  }
  if (T.decor === 'alpine') {
    for (let i = 0; i < 160; i++) {
      const x = (rnd() - 0.5) * 700, z = (rnd() - 0.5) * 700;
      if (!far(x, z, T.w / 2 + 8)) continue;
      const h = 8 + rnd() * 26, c = new THREE.Mesh(new THREE.ConeGeometry(3 + rnd() * 4, h, 7), new THREE.MeshStandardMaterial({ color: i % 4 ? 0x166534 : 0x64748b, roughness: 0.9 }));
      c.position.set(x, h / 2, z); parent.add(c);
    }
  }
  if (T.decor === 'arena') {
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2, p = new THREE.Mesh(new THREE.CylinderGeometry(2, 2, 24, 8), new THREE.MeshStandardMaterial({ color: 0x7c2d12, roughness: 0.8 }));
      p.position.set(Math.cos(a) * 220, 12, Math.sin(a) * 220); parent.add(p);
    }
    for (const r of T.ramps) {
      const pts = [new THREE.Vector2(-r.l / 2, 0)];
      for (let i = 0; i <= 12; i++) { const u = i / 12; pts.push(new THREE.Vector2(-r.l / 2 + u * r.l, rampProfile(r, u))); }
      pts.push(new THREE.Vector2(r.l / 2, 0));
      const g = new THREE.ExtrudeGeometry(new THREE.Shape(pts), { depth: r.w, bevelEnabled: false });
      g.translate(0, 0, -r.w / 2); g.rotateY(-Math.PI / 2);
      const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: r.curve ? 0x94a3b8 : 0xe5e7eb, roughness: 0.6, metalness: 0.2 }));
      m.position.set(r.x, 0, r.z); m.rotation.y = r.ry; m.castShadow = true; m.receiveShadow = true; parent.add(m);
    }
    for (const p of T.pads) {
      const d = new THREE.Mesh(new THREE.CylinderGeometry(5, 5, 0.1, 28), new THREE.MeshBasicMaterial({ color: 0xf43f5e }));
      d.position.set(p.x, 0.06, p.z); parent.add(d);
    }
  }
  return out;
}
