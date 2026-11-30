import '../style.css';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { GAME_CONFIG as C } from './config.js';
import { buildVehicleModel } from './vehicleModels.js';
import { VehicleController } from './vehicleController.js';
import { createState, terrainHeight } from './physics.js';
import { buildTrack } from './trackBuilder.js';
import { Highway } from './highway.js';
import { updateChaseCamera, updateOrbitCamera } from './cameraController.js';
import { AudioManager } from './audioManager.js';
import { Input } from './input.js';
import { UI } from './ui.js';
import { disposeHierarchy, fmtTime } from './utils.js';

/* ---------- renderer / scene ---------- */
const canvas = document.getElementById('c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
const scene = new THREE.Scene();
scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture; // procedural reflections, no assets
const camera = new THREE.PerspectiveCamera(60, 1, 0.1, 1800);
const hemi = new THREE.HemisphereLight(0xffffff, 0x445566, 0.5); scene.add(hemi);
const sun = new THREE.DirectionalLight(0xffffff, 2.2);
sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024);
Object.assign(sun.shadow.camera, { left: -18, right: 18, top: 18, bottom: -18, near: 1, far: 140 });
sun.shadow.bias = -0.0004;
scene.add(sun, sun.target);
const resize = () => { renderer.setSize(innerWidth, innerHeight, false); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); };
addEventListener('resize', resize); resize();

/* ---------- game state ---------- */
const HS = C.physics.fixedTimeStep, IDLE = { thr: 0, brk: 0, steer: 0, drift: 0, boost: 0 };
const sel = { vehicle: 'street_sport', track: 'neon_city' };
const run = { next: 0, lap: 1, lapStart: null, t0: null, done: false, bonus: 0, time: 0, level: 0 };
let T, V, track, trackG, ctl, hw, state = 'menu', acc = 0, orb = 0, snap = false;

const audio = new AudioManager(), input = new Input();
const ui = new UI({
  onVehicle: (id) => { sel.vehicle = id; loadVehicle(); ui.build(sel); },
  onTrack: (id) => { sel.track = id; loadTrack(); ui.build(sel); },
  onPlay: () => { audio.init(); audio.ctx?.resume(); reset(); state = 'play'; ui.showHud(); }
});
input.cb = { respawn: () => state === 'play' && place(), menu: () => state === 'play' && toMenu(), mute: () => audio.toggleMute() };

const applyEnv = (g, i) => g.traverse((o) => { if (o.material) [].concat(o.material).forEach((m) => { if (m.isMeshStandardMaterial) m.envMapIntensity = i; }); });
const bkey = () => `wma:${sel.vehicle}:${sel.track}`;
const best = () => { try { return parseFloat(localStorage.getItem(bkey())) || 0; } catch (e) { return 0; } };
const saveBest = (v) => { try { localStorage.setItem(bkey(), v); } catch (e) { /* storage blocked */ } };

/* ---------- loading ---------- */
function loadTrack() {
  if (trackG) { scene.remove(trackG); disposeHierarchy(trackG); }
  T = C.tracks[sel.track];
  scene.background = new THREE.Color(T.sky);
  scene.fog = new THREE.FogExp2(T.fog, T.fd);
  trackG = new THREE.Group(); scene.add(trackG);
  track = buildTrack(T, trackG);
  hw = T.kind === 'highway' ? new Highway(trackG, T, track.ground, buildVehicleModel) : null;
  hemi.intensity = T.night ? 0.2 : 0.55;
  sun.intensity = T.night ? 0.4 : 2.2;
  sun.color.set(T.sunColor || 0xffffff);
  applyEnv(trackG, T.night ? 0.3 : 1);
  if (ctl) { ctl.m.light.intensity = T.night ? 1500 : 0; applyEnv(ctl.root, T.night ? 0.3 : 1); reset(); }
}
function loadVehicle() {
  if (ctl) { scene.remove(ctl.root); disposeHierarchy(ctl.root); }
  V = C.vehicles[sel.vehicle];
  ctl = new VehicleController(V, buildVehicleModel(V.model, { lights: true }), C.physics.gravity);
  scene.add(ctl.root);
  ctl.m.light.intensity = T.night ? 1500 : 0;
  applyEnv(ctl.root, T.night ? 0.3 : 1);
  audio.setKind(V.kind);
  reset();
}

/* ---------- run control ---------- */
function hudStatic() {
  const b = best();
  if (T.kind === 'circuit') ui.setMode({ mode: 'Time Trial', sub: `Lap 1/${T.laps} · Best ${b ? fmtTime(b) : '--'}`, time: '00:00.00', showScore: false });
  else if (T.kind === 'free') ui.setMode({ mode: 'Stunt Sandbox', sub: 'Free roam', time: '--', showScore: true, scoreLabel: 'Stunt score' });
  else ui.setMode({ mode: 'Outrun Highway', sub: `Level 1 · Best ${Math.round(b)}`, time: '00:00.00', showScore: true, scoreLabel: 'Score' });
}
function place() {
  const S = ctl.S, keepZ = T.kind === 'highway' ? S.z : 0;
  Object.assign(S, createState());
  if (T.kind === 'circuit') { const c = run.next > 0 ? track.cps[run.next - 1] : 0, p = track.pts[c]; S.x = p[0]; S.z = p[1]; S.psi = track.tang(c); }
  else { S.x = 0; S.z = keepZ; }
  S.y = terrainHeight(T, S.x, S.z) + ctl.rideH + 0.05;
  ctl.update(0, IDLE); snap = true;
}
function reset() {
  Object.assign(run, { next: 0, lap: 1, lapStart: null, t0: null, done: false, bonus: 0, time: 0, level: 0 });
  if (ctl) { ctl.S.z = 0; place(); }
  if (hw) hw.reset(0);
  hudStatic();
}
function toMenu() {
  if (T.kind === 'highway' && run.score > best()) saveBest(run.score);
  state = 'menu'; ui.showMenu(); reset(); ui.build(sel);
}
function emit(type, d) {
  if (type === 'landing') {
    if (!d.clean) ui.toast('WIPEOUT', '#f43f5e');
    else if (T.kind === 'free') { run.bonus += d.pts; ui.toast(`+${d.pts}${d.flips ? `  ${d.flips}x FLIP` : '  CLEAN LANDING'}`, '#22d3ee'); }
  } else if (type === 'pad') ui.toast('BOOST PAD', '#f43f5e');
  else if (type === 'crash') ui.toast('CRASH', '#f43f5e');
  else if (type === 'near') ui.toast('NEAR MISS +100', '#22d3ee');
}
function updateRoad() {
  const S = ctl.S;
  if (T.kind === 'circuit') { let b = 1e9; for (const p of track.pts) { const d = (S.x - p[0]) ** 2 + (S.z - p[1]) ** 2; if (d < b) b = d; } S.onRoad = Math.sqrt(b) < T.w / 2 + 1; }
  else S.onRoad = true;
}

function logic(dt, I) {
  const S = ctl.S, now = performance.now();
  if (S.y < -25 || (T.kind !== 'highway' && (Math.abs(S.x) > 900 || Math.abs(S.z) > 900))) place();
  let time = null, sub = null, score = run.bonus;
  if (T.kind === 'circuit' && !run.done) {
    if (run.lapStart === null && I.thr > 0) run.lapStart = run.t0 = now;
    const p = track.pts[track.cps[run.next]];
    if (Math.hypot(S.x - p[0], S.z - p[1]) < T.w * 0.8) {
      if (++run.next >= track.cps.length) {
        run.next = 0;
        const t = (now - run.lapStart) / 1000, b = best();
        if (!b || t < b) { saveBest(t); ui.toast('NEW BEST ' + fmtTime(t), '#22d3ee'); } else ui.toast('LAP ' + fmtTime(t));
        run.lap++; run.lapStart = now;
        if (run.lap > T.laps) { run.done = true; ui.toast('FINISH  ' + fmtTime((now - run.t0) / 1000), '#22d3ee'); }
        sub = `Lap ${Math.min(run.lap, T.laps)}/${T.laps} · Best ${fmtTime(best())}`;
      } else ui.toast('CHECKPOINT');
    }
    track.gates.forEach((g, i) => g.userData.mt.color.set(i === run.next ? 0x22ff88 : 0x22d3ee));
    if (run.lapStart !== null && !run.done) time = fmtTime((now - run.lapStart) / 1000);
  }
  if (hw) {
    if (S.vf > 1) run.time += dt;
    const lvl = Math.floor(run.time / 30);
    if (lvl > run.level) { run.level = lvl; ui.toast('SPEED UP  LV ' + (lvl + 1), '#f59e0b'); }
    S.speedMul = Math.min(1.5, 1 + 0.06 * run.level);
    hw.update(dt, S, run, emit);
    run.score = Math.max(0, Math.floor(S.z / 3)) + run.bonus;
    score = run.score; time = fmtTime(run.time); sub = `Level ${run.level + 1} · Best ${Math.round(best())}`;
  }
  ctl.update(dt, I);
  updateChaseCamera(camera, S, V, dt, snap); snap = false;
  ui.hud({ speed: S.vf, ratio: Math.min(Math.abs(S.vf) / V.maxSpeed, 1), charge: S.charge, time, sub, score });
  audio.update({ ratio: Math.min(Math.abs(S.vf) / V.maxSpeed, 1), thr: I.thr, drifting: S.drifting, road: S.onRoad, active: true });
}

/* ---------- main loop (fixed-step physics, variable-rate render) ---------- */
const clock = new THREE.Clock();
function frame() {
  requestAnimationFrame(frame);
  const dt = Math.min(clock.getDelta(), 0.05), S = ctl.S;
  if (state === 'play') {
    input.poll();
    const I = input.state;
    updateRoad();
    acc += dt;
    while (acc >= HS) { ctl.step(HS, I, T, emit); acc -= HS; }
    logic(dt, I);
  } else {
    orb += dt * 0.35;
    ctl.update(dt, IDLE);
    updateOrbitCamera(camera, S, orb);
    audio.update({ ratio: 0, thr: 0, drifting: false, road: true, active: false });
  }
  sun.position.set(S.x + 30, S.y + 60, S.z + 20);
  sun.target.position.set(S.x, S.y, S.z);
  renderer.render(scene, camera);
}

document.addEventListener('visibilitychange', () => { if (document.hidden && state === 'play') toMenu(); });
T = C.tracks[sel.track];
loadTrack();
loadVehicle();
ui.build(sel);
frame();
