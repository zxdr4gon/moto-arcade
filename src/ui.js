import { GAME_CONFIG as C } from './config.js';

const $ = (id) => document.getElementById(id);
const bar = (l, v) => `<div class="st"><span>${l}</span><div class="bar"><i style="width:${Math.min(100, v * 100)}%"></i></div></div>`;
const trackInfo = (t) => (t.kind === 'circuit' ? `${t.diff} · ${t.laps} laps · Time Trial` : t.kind === 'free' ? 'Stunt Sandbox' : 'Endless · Outrun');

export class UI {
  constructor(cb) {
    this.cb = cb; this.units = 'kmh'; this.filter = 'all'; this.sel = null; this.tt = 0;
    $('play').onclick = () => cb.onPlay();
    $('unit').onclick = () => { this.units = this.units === 'kmh' ? 'mph' : 'kmh'; };
    document.querySelectorAll('.tab').forEach((t) => (t.onclick = () => { this.filter = t.dataset.f; this.build(this.sel); }));
  }

  /** Stat bars are generated straight from GAME_CONFIG. */
  build(sel) {
    this.sel = sel;
    document.querySelectorAll('.tab').forEach((t) => t.classList.toggle('on', t.dataset.f === this.filter));
    const vs = Object.values(C.vehicles).filter((v) => this.filter === 'all' || (this.filter === 'car' ? v.kind === 'car' : v.kind !== 'car'));
    $('vehicles').innerHTML = vs.map((v) => `<div class="card glass${v.id === sel.vehicle ? ' sel' : ''}" data-v="${v.id}"><h3>${v.name}</h3><small>${v.category}</small>${bar('Top speed', v.maxSpeed / 65)}${bar('Accel', v.acc / 32)}${bar('Handling', v.turn / 4)}</div>`).join('');
    $('tracks').innerHTML = Object.values(C.tracks).map((t) => `<div class="card glass${t.id === sel.track ? ' sel' : ''}" data-t="${t.id}"><h3>${t.name}</h3><small>${trackInfo(t)}</small></div>`).join('');
    document.querySelectorAll('[data-v]').forEach((e) => (e.onclick = () => this.cb.onVehicle(e.dataset.v)));
    document.querySelectorAll('[data-t]').forEach((e) => (e.onclick = () => this.cb.onTrack(e.dataset.t)));
  }

  showMenu() { $('menu').style.display = 'flex'; $('hud').style.display = 'none'; $('touch').style.display = 'none'; $('hint').style.display = 'none'; }
  showHud() {
    $('menu').style.display = 'none'; $('hud').style.display = 'block';
    const touch = 'ontouchstart' in window || navigator.maxTouchPoints > 0;
    $('touch').style.display = touch ? 'block' : 'none'; $('hint').style.display = touch ? 'none' : 'block';
  }
  toast(msg, color = '#fff') {
    const e = $('toast'); e.textContent = msg; e.style.color = color; e.style.opacity = 1;
    clearTimeout(this.tt); this.tt = setTimeout(() => (e.style.opacity = 0), 1600);
  }
  setMode(d) {
    $('mode').textContent = d.mode; $('lapl').textContent = d.sub; $('time').textContent = d.time;
    $('scorebox').style.display = d.showScore ? 'block' : 'none'; $('scorel').textContent = d.scoreLabel || 'Score';
  }
  hud(d) {
    const mps = Math.abs(d.speed);
    $('spd').textContent = Math.round(this.units === 'kmh' ? mps * 3.6 : mps * 2.237);
    $('unit').textContent = this.units === 'kmh' ? 'km/h' : 'mph';
    $('rpm').style.width = Math.min(100, d.ratio * 100) + '%';
    $('bi').style.width = d.charge + '%';
    $('boost').classList.toggle('full', d.charge >= 99);
    if (d.time) $('time').textContent = d.time;
    if (d.sub) $('lapl').textContent = d.sub;
    $('score').textContent = d.score;
  }
}
