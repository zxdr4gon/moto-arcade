/** Unified keyboard + gamepad + on-screen touch input. Read `input.state` after `poll()`. */
export class Input {
  constructor() {
    this.state = { thr: 0, brk: 0, steer: 0, drift: 0, boost: 0 };
    this.keys = {}; this.touch = {}; this.cb = {}; this.prev = {};
    addEventListener('keydown', (e) => {
      this.keys[e.code] = 1;
      if (/^(Space|Arrow)/.test(e.code)) e.preventDefault();
      if (e.repeat) return;
      if (e.code === 'KeyR') this.cb.respawn?.();
      if (e.code === 'Escape') this.cb.menu?.();
      if (e.code === 'KeyM') this.cb.mute?.();
    });
    addEventListener('keyup', (e) => { this.keys[e.code] = 0; });
    addEventListener('blur', () => { this.keys = {}; });
    document.addEventListener('touchmove', (e) => e.preventDefault(), { passive: false });
    document.querySelectorAll('#touch button').forEach((b) => {
      const k = b.dataset.k;
      const on = (e) => { e.preventDefault(); this.touch[k] = 1; b.classList.add('on'); if (k === 'respawn') this.cb.respawn?.(); };
      const off = (e) => { e.preventDefault(); this.touch[k] = 0; b.classList.remove('on'); };
      b.addEventListener('pointerdown', on);
      ['pointerup', 'pointercancel', 'pointerleave'].forEach((n) => b.addEventListener(n, off));
    });
  }
  edge(name, down) { const r = down && !this.prev[name]; this.prev[name] = down; return r; }
  poll() {
    const k = this.keys, t = this.touch, s = this.state;
    let gx = 0, gt = 0, gb = 0, gd = 0, gbo = 0;
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    const p = [...pads].find((x) => x && x.connected);
    if (p) {
      const ax = p.axes[0] || 0;
      gx = Math.abs(ax) > 0.15 ? -ax : 0;
      gt = p.buttons[7]?.value || 0; gb = p.buttons[6]?.value || 0;
      gd = p.buttons[4]?.pressed || p.buttons[5]?.pressed ? 1 : 0; gbo = p.buttons[0]?.pressed ? 1 : 0;
      if (this.edge('pad3', !!p.buttons[3]?.pressed)) this.cb.respawn?.();
      if (this.edge('pad9', !!p.buttons[9]?.pressed)) this.cb.menu?.();
    }
    s.thr = k.KeyW || k.ArrowUp || t.gas ? 1 : gt;
    s.brk = k.KeyS || k.ArrowDown || t.brk ? 1 : gb;
    const kx = ((k.KeyA || k.ArrowLeft || t.left) ? 1 : 0) - ((k.KeyD || k.ArrowRight || t.right) ? 1 : 0);
    s.steer = kx || gx;
    s.drift = k.Space || t.drift || gd ? 1 : 0;
    s.boost = k.ShiftLeft || k.ShiftRight || k.KeyE || t.boost || gbo ? 1 : 0;
  }
}
