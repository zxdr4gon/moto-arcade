import * as THREE from 'three';
import { damp } from './utils.js';

const q = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0);
const bp = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3();

/** Spring-damped chase camera, never parented to the vehicle (spec 4.4). */
export function updateChaseCamera(cam, S, V, dt, snap = false) {
  q.setFromAxisAngle(UP, S.psi);
  bp.set(S.x, S.y, S.z);
  const ratio = Math.min(Math.abs(S.vf) / V.maxSpeed, 1.2);
  cam.fov = snap ? 60 : damp(cam.fov, 60 + ratio * 18 + (S.boosting ? 4 : 0), 5, dt);
  cam.updateProjectionMatrix();
  a.set(0, V.cam[0], -V.cam[1]).applyQuaternion(q).add(bp);
  cam.position.lerp(a, snap ? 1 : 1 - Math.exp(-8 * dt));
  if (S.boosting) cam.position.x += (Math.random() - 0.5) * 0.04;
  cam.position.y = Math.max(cam.position.y, 0.6);
  b.set(0, 1.2, 2.5).applyQuaternion(q).add(bp);
  cam.lookAt(b);
}

/** Slow showroom orbit used behind the menu. */
export function updateOrbitCamera(cam, S, t) {
  cam.fov = 45; cam.updateProjectionMatrix();
  cam.position.set(S.x + Math.sin(t) * 6.8, S.y + 2.0, S.z + Math.cos(t) * 6.8);
  cam.lookAt(S.x, S.y + 0.6, S.z);
}
