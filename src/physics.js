/**
 * Physics core: terrain heightfield + spring/damper "raycast" suspension.
 * The chassis is a single point mass held up by two downward rays (front/rear wheel
 * mounts) using Hooke's law with damping:  F = k*x - c*v   (see spec section 4.1).
 * Everything is stepped with a fixed timestep (see main.js) so jump heights are
 * identical on 60 Hz and 144 Hz screens.
 */
export const REST = 0.5; // suspension rest length (m)

export const createState = () => ({
  x: 0, y: 1, z: 0, vx: 0, vz: 0, vy: 0, vf: 0, psi: 0, pitch: 0, roll: 0, steerV: 0,
  charge: 0, airT: 0, rot: 0, onRoad: true, slip: 0, boosting: false, drifting: false, padT: 0, speedMul: 1
});

export const rampProfile = (r, u) => r.h * Math.pow(u, r.curve ? 2.2 : 1);

export function terrainHeight(T, x, z) {
  let h = 0;
  if (!T.ramps) return 0;
  for (const r of T.ramps) {
    const c = Math.cos(r.ry), s = Math.sin(r.ry), dx = x - r.x, dz = z - r.z;
    const lx = dx * c - dz * s, lz = dx * s + dz * c;
    if (Math.abs(lx) < r.w / 2 && Math.abs(lz) < r.l / 2) {
      const e = Math.min(1, (r.w / 2 - Math.abs(lx)) / 1.5); // soften the side edges
      h = Math.max(h, rampProfile(r, (lz + r.l / 2) / r.l) * e);
    }
  }
  return h;
}

/** Ride height of the chassis point above flat ground when sitting still. */
export const restHeight = (V, g) => REST + (g * V.mass) / (2 * V.k);

export function suspension(S, V, T, g, dt) {
  const fx = Math.sin(S.psi), fz = Math.cos(S.psi), L = V.wheelBase / 2;
  const gf = terrainHeight(T, S.x + fx * L, S.z + fz * L);
  const gr = terrainHeight(T, S.x - fx * L, S.z - fz * L);
  const c = 0.67 * Math.sqrt(2 * V.k * V.mass); // damping coefficient (~0.67 of critical)
  let F = 0, n = 0;
  for (const gh of [gf, gr]) {
    const x = REST - (S.y - gh); // spring compression
    if (x > 0) { n++; F += Math.max(0, Math.min(x, 0.5) * V.k - c * S.vy); }
  }
  S.vy += (F / V.mass + g) * dt;
  S.y += S.vy * dt;
  const floor = Math.min(gf, gr) + 0.15;
  if (S.y < floor) { S.y = floor; if (S.vy < 0) S.vy = 0; }
  return { gnd: n > 0, gf, gr, tp: -Math.atan2(gf - gr, 2 * L) };
}
