/**
 * Arcade driving model + visuals.
 * Physical state lives in `S` (point mass + heading). The visible mesh is a child rig:
 *   root(yaw/position) -> pivot(pitch) -> lean(roll) -> model.body
 * so lean/roll is purely cosmetic and never tips the physics (spec 4.2).
 */
import * as THREE from 'three';
import { damp } from './utils.js';
import { suspension, restHeight, createState } from './physics.js';

export class VehicleController {
  constructor(V, model, gravity) {
    this.V = V; this.m = model; this.g = gravity; this.S = createState();
    this.root = new THREE.Group(); this.pv = new THREE.Group(); this.ln = new THREE.Group();
    this.pv.position.y = 0.5; this.ln.position.y = -0.5;
    this.root.add(this.pv); this.pv.add(this.ln); this.ln.add(model.body);
    this.rideH = restHeight(V, gravity);
  }

  land(tp, emit) {
    const S = this.S, TP = Math.PI * 2;
    const rp = S.pitch - TP * Math.round(S.pitch / TP), rr = S.roll - TP * Math.round(S.roll / TP);
    const clean = Math.abs(rp - tp) < 0.35 && Math.abs(rr) < 0.35; // within ~20 degrees of ground normal
    const flips = Math.floor((S.rot + 0.9) / TP), pts = Math.round(S.airT * 30 + flips * 300);
    S.pitch = rp; S.roll = rr;
    if (emit) emit('landing', { clean, flips, pts });
    return clean;
  }

  /** Fixed-timestep simulation tick. I = {thr,brk,steer,drift,boost}. */
  step(dt, I, T, emit) {
    const S = this.S, V = this.V, { gnd, tp } = suspension(S, V, T, this.g, dt);
    S.steerV += (I.steer - S.steerV) * Math.min(1, 10 * dt); // smooth digital steering
    const fx = Math.sin(S.psi), fz = Math.cos(S.psi);
    let vf = S.vx * fx + S.vz * fz, vl = S.vx * fz - S.vz * fx;

    if (!gnd) {
      if (S.airT === 0) S.rot = 0;
      S.airT += dt;
      const pin = I.thr - I.brk, dp = pin * 3.2 * dt, dr = -I.steer * 3.5 * dt;
      S.pitch += dp; S.roll += dr; S.rot += Math.abs(dp) + Math.abs(dr);
      if (!pin) S.pitch -= (S.pitch - Math.PI * 2 * Math.round(S.pitch / (Math.PI * 2))) * 0.9 * dt; // gentle auto-level
      S.boosting = false; S.drifting = false;
    } else {
      if (S.airT > 0.3 && !this.land(tp, emit)) vf *= 0.4;
      S.airT = 0;
      S.pitch += (tp - S.pitch) * Math.min(1, 10 * dt);
      S.roll *= Math.max(0, 1 - 10 * dt);

      const sp = Math.abs(vf);
      const boosting = !!(I.boost && S.charge > 0);
      const drifting = !!(I.drift && Math.abs(I.steer) > 0.1 && sp > 0.5 * V.maxSpeed);
      const vm = V.maxSpeed * S.speedMul * (S.onRoad ? 1 : V.off) * (boosting ? 1.35 : 1);

      if (I.thr > 0) vf += I.thr * (V.acc + (boosting ? 34 : 0)) * Math.max(0, 1 - Math.pow(Math.max(vf, 0) / vm, 3)) * dt;
      if (I.brk > 0) {
        if (vf > 0.5) vf -= V.brake * I.brk * dt;
        else vf = Math.max(vf - V.acc * 0.5 * dt, -12);
      }
      vf *= Math.exp(-(0.12 + (S.onRoad ? 0 : (1 - V.off) * 1.2)) * dt);
      if (vf > vm) vf -= (vf - vm) * Math.min(1, 2.5 * dt);

      const sf = (Math.min(sp / 6, 1) / (1 + sp / 40)) * (vf < 0 ? -1 : 1);
      S.psi += S.steerV * V.turn * sf * (drifting ? 1.25 : 1) * dt;
      vl *= Math.exp(-V.grip * T.fr * (S.onRoad ? 1 : 0.75) * (drifting ? 0.55 : 1) * dt); // drift = -45% lateral grip
      S.slip = Math.atan2(Math.abs(vl), Math.abs(vf) + 0.01);
      if (drifting && S.slip > 0.15) S.charge = Math.min(100, S.charge + 25 * dt);
      if (boosting) S.charge = Math.max(0, S.charge - 40 * dt);

      S.padT -= dt;
      if (T.pads && S.padT <= 0) {
        for (const p of T.pads) if (Math.hypot(S.x - p.x, S.z - p.z) < 5) {
          vf += 18; S.charge = Math.min(100, S.charge + 35); S.padT = 1; if (emit) emit('pad');
        }
      }
      const f2 = Math.sin(S.psi), c2 = Math.cos(S.psi);
      S.vx = f2 * vf + c2 * vl; S.vz = c2 * vf - f2 * vl;
      S.boosting = boosting; S.drifting = drifting && S.slip > 0.1;
    }
    S.vf = vf;
    S.x += S.vx * dt; S.z += S.vz * dt;

    if (T.kind === 'highway') { // guard rails
      const lim = T.w / 2 - 0.8;
      if (Math.abs(S.x) > lim) { S.x = Math.max(-lim, Math.min(lim, S.x)); S.vx *= 0.5; S.vf *= 0.99; }
    }
  }

  /** Per-frame visuals (lean, wheel spin, steering, flames, brake lights). */
  update(dt, I) {
    const S = this.S, V = this.V, m = this.m;
    this.root.position.set(S.x, S.y - this.rideH, S.z);
    this.root.rotation.y = S.psi;
    this.pv.rotation.x = S.pitch;
    const sr = Math.min(Math.abs(S.vf) / V.maxSpeed, 1);
    this.ln.rotation.z = damp(this.ln.rotation.z, -S.steerV * sr * V.lean + S.roll, 12, dt);
    for (const w of m.spinners) w.rotation.x += (S.vf / V.wheelR) * dt;
    for (const g of m.steerers) g.rotation.y = damp(g.rotation.y, S.steerV * m.steerMax, 12, dt);
    m.flame.visible = S.boosting;
    if (S.boosting) m.flame.scale.set(1, 1, 0.7 + Math.random() * 0.8);
    for (const t of m.tails) t.emissiveIntensity = I.brk > 0 ? 3.5 : 1.0;
  }
}
