/**
 * Outrun Highway (endless): a recycled straight road chunk that follows the player,
 * lamp posts, guard rails and lane traffic that respawns ahead. Speed escalates by
 * level (see main.js: +6% top speed every 30 s).
 */
import * as THREE from 'three';

const PER = 12, LEN = 420;
const KEYS = ['gt', 'rally', 'pickup'], HALF = { gt: 2.2, rally: 2.0, pickup: 2.55 };
const COLORS = [0xe11d48, 0x16a34a, 0xf8fafc, 0x7c3aed, 0xf97316, 0x0ea5e9, 0xfacc15, 0x94a3b8];

export class Highway {
  constructor(parent, T, ground, buildModel) {
    this.T = T; this.ground = ground; this.cool = 0;
    const g = (this.g = new THREE.Group());
    parent.add(g);

    const c = document.createElement('canvas');
    c.width = 256; c.height = 512;
    const x = c.getContext('2d'), ppm = 256 / T.w;
    x.fillStyle = '#262831'; x.fillRect(0, 0, 256, 512);
    for (let i = 0; i < 4000; i++) { x.fillStyle = `rgba(255,255,255,${Math.random() * 0.05})`; x.fillRect(Math.random() * 256, Math.random() * 512, 2, 2); }
    x.fillStyle = '#e8e8e8'; x.fillRect(0.4 * ppm, 0, 0.22 * ppm, 512); x.fillRect(256 - 0.62 * ppm, 0, 0.22 * ppm, 512);
    x.fillStyle = '#f5d142';
    for (const lx of [T.w / 2 - T.w / 6, T.w / 2 + T.w / 6]) x.fillRect(lx * ppm - 0.1 * ppm, 0, 0.2 * ppm, 256);
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(1, LEN / PER); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
    this.road = new THREE.Mesh(new THREE.PlaneGeometry(T.w, LEN), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.85, metalness: 0 }));
    this.road.rotation.x = -Math.PI / 2; this.road.position.y = 0.03; this.road.receiveShadow = true;
    g.add(this.road);

    this.rails = new THREE.Group();
    for (const s of [-1, 1]) {
      const r = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.9, LEN), new THREE.MeshStandardMaterial({ color: 0x8a8f99, metalness: 0.6, roughness: 0.5 }));
      r.position.set(s * (T.w / 2 + 0.3), 0.45, 0); this.rails.add(r);
    }
    g.add(this.rails);

    this.lamps = [];
    const pm = new THREE.MeshStandardMaterial({ color: 0x3b3f4a, metalness: 0.5, roughness: 0.5 }), hm = new THREE.MeshBasicMaterial({ color: 0xffd9a0 });
    for (let i = 0; i < 18; i++) {
      const l = new THREE.Group(), s = i % 2 ? 1 : -1;
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.14, 9, 8), pm); pole.position.y = 4.5;
      const arm = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.12, 0.12), pm); arm.position.set(-s * 1.0, 9, 0);
      const head = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.12, 0.3), hm); head.position.set(-s * 2.0, 8.95, 0);
      l.add(pole, arm, head); l.userData.x = s * (T.w / 2 + 1.4); g.add(l); this.lamps.push(l);
    }

    this.cars = [];
    for (let i = 0; i < 8; i++) {
      const key = KEYS[i % 3], m = buildModel(key, { paint: COLORS[i], lights: false });
      const root = new THREE.Group(); root.add(m.body); g.add(root);
      this.cars.push({ g: root, half: HALF[key], x: 0, z: 0, speed: 20, hit: false, passed: false });
    }
    this.reset(0);
  }

  lanePlace(c, pz, minZ) {
    for (let t = 0; t < 8; t++) {
      const lane = Math.floor(Math.random() * 3), z = pz + minZ + Math.random() * 140;
      if (this.cars.every((o) => o === c || o.x !== (lane - 1) * (this.T.w / 3) || Math.abs(o.z - z) > 30)) {
        c.x = (lane - 1) * (this.T.w / 3); c.z = z; c.speed = [14, 19, 25][lane] * (0.97 + Math.random() * 0.06);
        break;
      }
    }
    c.g.position.set(c.x, 0, c.z); c.hit = false; c.passed = false;
  }

  reset(pz) { this.cool = 0; for (const c of this.cars) { c.z = -1e6; } for (const c of this.cars) this.lanePlace(c, pz, 50); }

  update(dt, S, run, emit) {
    const pz = S.z;
    this.road.position.z = Math.floor(pz / PER) * PER;
    this.rails.position.z = pz;
    this.ground.position.z = Math.floor(pz / 10) * 10;
    const base = Math.floor(pz / 30) * 30 - 60;
    this.lamps.forEach((l, i) => l.position.set(l.userData.x, 0, base + i * 30));
    this.cool -= dt;
    for (const c of this.cars) {
      c.z += c.speed * dt;
      if (c.z < pz - 60) this.lanePlace(c, pz, 240);
      c.g.position.z = c.z;
      c.g.visible = Math.abs(c.z - pz) < 230;
      const dx = Math.abs(S.x - c.x), dz = Math.abs(S.z - c.z);
      if (!c.hit && this.cool <= 0 && dx < 1.45 && dz < c.half + 1.0) {
        c.hit = true; this.cool = 1.2;
        S.vf *= 0.35; S.vx *= 0.35; S.vz *= 0.35; S.charge = 0; S.x += (S.x > c.x ? 1 : -1) * 0.6;
        emit('crash');
      }
      if (!c.passed && c.z < S.z - c.half) {
        c.passed = true;
        if (!c.hit && dx < 3.2) { run.bonus += 100; emit('near'); }
      }
    }
  }
}
