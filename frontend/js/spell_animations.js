/* Cinematic spell effects - 15 distinct Canvas scenes (no shared "generic explosion"). */
const SpellFX = (() => {
  const D = 2.8, R = Math.random, TAU = Math.PI * 2;
  const Q = () => ({ low: .35, medium: .7, high: 1 }[App.state.settings.animation_quality] || 1);
  const env = t => Math.min(1, t / .25) * Math.min(1, (D - t) / .7);
  const hsl = (h, a = 1, l = 60) => `hsla(${h},90%,${l}%,${a})`;
  const rgba = (hex, a) => { const n = parseInt(hex.slice(1), 16); return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})`; };
  const glowDot = (c, x, y, r, col, a = 1) => { const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, rgba(col, a)); g.addColorStop(1, rgba(col, 0)); c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); };
  const parts = (n, f) => Array.from({ length: Math.round(n * Q()) }, (_, i) => f(i));

  const scenes = {
    lumos(w, h, col) { const P = parts(70, () => ({ x: w / 2 + (R() - .5) * 300, y: h / 2 + R() * 120, vy: -(15 + R() * 40), r: R() * 2.5 + 1, ph: R() * 6 }));
      return (c, dt, t) => { const e = env(t), r = 30 + Math.min(t, 1.6) * 150; glowDot(c, w / 2, h / 2, r * 2.4, col, .35 * e); glowDot(c, w / 2, h / 2, r, '#FFF6D6', .9 * e); glowDot(c, w / 2, h / 2, r * .45, '#ffffff', e);
        for (const p of P) { p.y += p.vy * dt; p.x += Math.sin(t * 2 + p.ph) * .4; c.fillStyle = rgba('#F5C76A', e * .9); c.beginPath(); c.arc(p.x, p.y, p.r, 0, TAU); c.fill(); } }; },
    nox(w, h, col) { const P = parts(90, () => { const a = R() * TAU, d = Math.max(w, h) * (.5 + R() * .3); return { a, d, s: .5 + R() * .5, r: R() * 3 + 1 }; });
      return (c, dt, t) => { const e = env(t), k = Math.min(t / 1.6, 1); const g = c.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, Math.max(w, h) * .75); g.addColorStop(0, `rgba(0,0,10,${.9 * e})`); g.addColorStop(Math.max(.01, k), `rgba(5,5,30,${.7 * e})`); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(0, 0, w, h);
        for (const p of P) { p.d = Math.max(0, p.d - p.s * dt * 520); c.fillStyle = rgba('#6366F1', e * Math.min(1, p.d / 120)); c.beginPath(); c.arc(w / 2 + Math.cos(p.a) * p.d, h / 2 + Math.sin(p.a) * p.d, p.r, 0, TAU); c.fill(); } }; },
    alohomora(w, h, col) { return (c, dt, t) => { const e = env(t), cx = w / 2, cy = h / 2, sx = Math.cos(t * 3);
        c.save(); c.translate(cx, cy); c.rotate(-.4 + Math.sin(t * 2) * .1); c.scale(sx, 1); c.shadowColor = '#F5C76A'; c.shadowBlur = 30 * e; c.strokeStyle = rgba('#F5C76A', e); c.fillStyle = rgba('#F5C76A', e * .25); c.lineWidth = 8;
        c.beginPath(); c.arc(-70, 0, 34, 0, TAU); c.fill(); c.stroke(); c.beginPath(); c.moveTo(-36, 0); c.lineTo(90, 0); c.moveTo(60, 0); c.lineTo(60, 26); c.moveTo(82, 0); c.lineTo(82, 18); c.stroke(); c.restore();
        if (t > 1.2) { const k = (t - 1.2) / 1.2; c.strokeStyle = rgba('#F5C76A', (1 - k) * e); c.lineWidth = 3; c.beginPath(); c.arc(cx, cy, 40 + k * 190, 0, TAU); c.stroke(); } }; },
    accio(w, h, col) { const P = parts(110, () => ({ a: R() * TAU, d: 350 + R() * 300, s: .6 + R() * .7 }));
      return (c, dt, t) => { const e = env(t); glowDot(c, w / 2, h / 2, 40 + 30 * Math.sin(t * 8), '#22D3EE', .5 * e); c.lineCap = 'round';
        for (const p of P) { p.d -= p.s * dt * (180 + t * 260); if (p.d < 8) p.d = 350 + R() * 250; const x = w / 2 + Math.cos(p.a) * p.d, y = h / 2 + Math.sin(p.a) * p.d, x2 = w / 2 + Math.cos(p.a) * (p.d + 40), y2 = h / 2 + Math.sin(p.a) * (p.d + 40);
          c.strokeStyle = rgba('#22D3EE', e * .8); c.lineWidth = 2; c.beginPath(); c.moveTo(x, y); c.lineTo(x2, y2); c.stroke(); } }; },
    expelliarmus(w, h, col) { return (c, dt, t) => { const e = env(t), x = -60 + t * (w + 120) / 1.4, y = h / 2;
        if (x < w + 40) { for (let i = 0; i < 14; i++) glowDot(c, x - i * 16, y + Math.sin(i + t * 20) * 4, 26 - i, '#EF4444', (1 - i / 14) * .8); glowDot(c, x, y, 30, '#fff', .9); }
        else { const k = (t - 1.4) / 1.3; for (let i = 0; i < 3; i++) { c.strokeStyle = rgba('#EF4444', Math.max(0, (1 - k - i * .15)) * e); c.lineWidth = 6 - i * 1.5; c.beginPath(); c.arc(w - 30, y, 20 + (k - i * .08) * 420, 0, TAU); c.stroke(); } } }; },
    leviosa(w, h, col) { const P = parts(60, () => ({ x: w / 2 + (R() - .5) * 360, y: h * .7 + R() * 80, v: 25 + R() * 50, r: R() * 3 + 1, ph: R() * 6 }));
      return (c, dt, t) => { const e = env(t), oy = h / 2 + 60 - Math.min(t, 2) * 90 + Math.sin(t * 3) * 8; glowDot(c, w / 2, oy, 80, '#A5B4FC', .5 * e); c.fillStyle = rgba('#E0E7FF', e); c.beginPath(); c.arc(w / 2, oy, 26, 0, TAU); c.fill();
        for (const p of P) { p.y -= p.v * dt; p.x += Math.sin(t * 2 + p.ph) * .6; c.fillStyle = rgba('#C7D2FE', e * .8); c.beginPath(); c.arc(p.x, p.y, p.r, 0, TAU); c.fill(); } }; },
    stupefy(w, h, col) { const sp = parts(40, () => ({ a: R() * TAU, s: 120 + R() * 400, x: 0, y: 0 }));
      return (c, dt, t) => { const e = env(t), y = h / 2, len = Math.min(t / .35, 1) * (w / 2); c.shadowColor = '#F87171'; c.shadowBlur = 40 * e;
        c.strokeStyle = rgba('#F87171', e); c.lineWidth = 14 + Math.sin(t * 40) * 3; c.lineCap = 'round'; c.beginPath(); c.moveTo(0, y); c.lineTo(len, y); c.stroke(); c.strokeStyle = rgba('#fff', e); c.lineWidth = 5; c.beginPath(); c.moveTo(0, y); c.lineTo(len, y); c.stroke(); c.shadowBlur = 0;
        if (t > .35) { const k = t - .35; glowDot(c, w / 2, y, 140 * Math.max(0, 1 - k * 1.5), '#fff', e); for (const s of sp) { s.x += Math.cos(s.a) * s.s * dt; s.y += Math.sin(s.a) * s.s * dt; c.fillStyle = rgba('#FCA5A5', Math.max(0, 1 - k / 1.3) * e); c.fillRect(w / 2 + s.x, y + s.y, 3, 3); } } }; },
    petrificus(w, h, col) { const S = parts(26, () => ({ a: R() * TAU, l: 80 + R() * 200, wd: 10 + R() * 22, d: R() * .6 }));
      return (c, dt, t) => { const e = env(t); c.fillStyle = rgba('#BFDBFE', .12 * e * Math.min(1, t)); c.fillRect(0, 0, w, h);
        for (const s of S) { const k = Math.max(0, Math.min(1, (t - s.d) / .7)); const L = s.l * k, x = w / 2, y = h / 2, ca = Math.cos(s.a), sa = Math.sin(s.a);
          c.fillStyle = rgba('#93C5FD', e * .75); c.strokeStyle = rgba('#EFF6FF', e); c.lineWidth = 1.5; c.beginPath(); c.moveTo(x, y); c.lineTo(x + ca * L - sa * s.wd, y + sa * L + ca * s.wd); c.lineTo(x + ca * L * 1.25, y + sa * L * 1.25); c.lineTo(x + ca * L + sa * s.wd, y + sa * L - ca * s.wd); c.closePath(); c.fill(); c.stroke(); }
        glowDot(c, w / 2, h / 2, 70, '#DBEAFE', .6 * e); }; },
    incendio(w, h, col) { const P = []; return (c, dt, t) => { const e = env(t); if (t < 2) for (let i = 0; i < 6 * Q(); i++) P.push({ x: w / 2 + (R() - .5) * 120, y: h * .8, vx: (R() - .5) * 40, vy: -(90 + R() * 160), l: 1, r: 8 + R() * 16, ember: R() < .25 });
        c.globalCompositeOperation = 'lighter'; for (const p of P) { p.x += p.vx * dt + Math.sin(t * 6 + p.y * .02) * .5; p.y += p.vy * dt; p.l -= dt * (p.ember ? .5 : .9); if (p.l <= 0) continue;
          if (p.ember) { c.fillStyle = rgba('#FDBA74', p.l * e); c.fillRect(p.x, p.y, 2.5, 2.5); } else glowDot(c, p.x, p.y, p.r * (1.3 - p.l * .5), p.l > .55 ? '#FB923C' : '#DC2626', p.l * .55 * e); }
        c.globalCompositeOperation = 'source-over'; while (P.length > 700) P.shift(); }; },
    aguamenti(w, h, col) { return (c, dt, t) => { const e = env(t); for (let k = 0; k < 5; k++) { c.beginPath(); for (let x = 0; x <= w; x += 8) { const y = h * .5 + k * 24 - 40 + Math.sin(x * .015 + t * 4 + k) * (22 - k * 2) * Math.min(1, t); x ? c.lineTo(x, y) : c.moveTo(x, y); }
          c.lineTo(w, h); c.lineTo(0, h); c.closePath(); c.fillStyle = rgba('#38BDF8', (.14 + k * .02) * e); c.fill(); c.strokeStyle = rgba('#BAE6FD', .7 * e); c.lineWidth = 2; c.stroke(); }
        for (let i = 0; i < 3; i++) { const k = ((t * .8 + i / 3) % 1); c.strokeStyle = rgba('#7DD3FC', (1 - k) * e); c.lineWidth = 2; c.beginPath(); c.ellipse(w / 2, h * .62, 20 + k * 220, 8 + k * 50, 0, 0, TAU); c.stroke(); } }; },
    patronus(w, h, col) { return (c, dt, t) => { const e = env(t), cx = w / 2, cy = h / 2; glowDot(c, cx, cy, 240 * Math.min(1, t), '#BAE6FD', .35 * e);
        for (let i = 0; i < 3; i++) { c.strokeStyle = rgba(i ? '#7DD3FC' : '#fff', e * (1 - i * .25)); c.lineWidth = 4 - i; c.shadowColor = '#BAE6FD'; c.shadowBlur = 25; c.beginPath(); c.arc(cx, cy, (70 + i * 45) * Math.min(1, t * 1.6) + Math.sin(t * 3 + i) * 5, 0, TAU); c.stroke(); } c.shadowBlur = 0;
        for (let i = 0; i < 24; i++) { const a = t * 1.4 + i * TAU / 24, r = 110 + Math.sin(t * 4 + i) * 12; glowDot(c, cx + Math.cos(a) * r, cy + Math.sin(a) * r, 11, '#E0F2FE', .9 * e); } }; },
    riddikulus(w, h, col) { const P = parts(140, () => ({ x: w / 2, y: h / 2, vx: (R() - .5) * 700, vy: -R() * 600, a: R() * 6, va: (R() - .5) * 14, hue: R() * 360, s: 5 + R() * 8 }));
      return (c, dt, t) => { const e = env(t); for (const p of P) { p.vy += 900 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.a += p.va * dt; c.save(); c.translate(p.x, p.y); c.rotate(p.a); c.fillStyle = hsl(p.hue, e); c.fillRect(-p.s / 2, -p.s / 4, p.s, p.s / 2); c.restore(); } }; },
    flipendo(w, h, col) { return (c, dt, t) => { const e = env(t), cx = w * .3, cy = h / 2; for (let i = 0; i < 5; i++) { const k = Math.max(0, t * 1.1 - i * .12); if (!k) continue; c.strokeStyle = rgba('#60A5FA', Math.max(0, 1 - k * .8) * e); c.lineWidth = 10 - i * 1.4; c.shadowColor = '#60A5FA'; c.shadowBlur = 24;
          c.beginPath(); c.arc(cx, cy, k * (w * .75), -.9, .9); c.stroke(); } c.shadowBlur = 0; glowDot(c, cx, cy, 60 * Math.max(0, 1 - t), '#fff', e); }; },
    impedimenta(w, h, col) { const hex = (c, x, y, r, rot) => { c.beginPath(); for (let i = 0; i < 6; i++) { const a = rot + i * TAU / 6; i ? c.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r) : c.moveTo(x + Math.cos(a) * r, y + Math.sin(a) * r); } c.closePath(); };
      return (c, dt, t) => { const e = env(t), r = Math.min(t / .7, 1) * Math.min(w, h) * .42, cx = w / 2, cy = h / 2; c.shadowColor = '#8B5CF6'; c.shadowBlur = 22; c.lineWidth = 3; c.strokeStyle = rgba('#A78BFA', e); hex(c, cx, cy, r, t * .3); c.stroke(); c.fillStyle = rgba('#8B5CF6', .12 * e); c.fill(); c.shadowBlur = 0;
        c.lineWidth = 1.2; c.strokeStyle = rgba('#C4B5FD', .6 * e); for (let ring = 1; ring < 3; ring++) for (let i = 0; i < 6 * ring; i++) { const a = i * TAU / (6 * ring); hex(c, cx + Math.cos(a) * r * .33 * ring, cy + Math.sin(a) * r * .33 * ring, r * .17, t * .3); c.stroke(); } }; },
    rictusempra(w, h, col) { return (c, dt, t) => { const e = env(t); c.lineJoin = 'round'; c.shadowColor = '#C084FC'; c.shadowBlur = 20;
        for (let k = 0; k < 4; k++) { c.strokeStyle = rgba(k ? '#C084FC' : '#F5D0FE', e * (R() * .5 + .5)); c.lineWidth = k ? 2.5 : 4; c.beginPath(); let x = w * .15, y = h / 2 + (k - 1.5) * 50; c.moveTo(x, y);
          while (x < w * .85) { x += 24 + R() * 14; y = h / 2 + (k - 1.5) * 50 + (Math.floor(x / 30) % 2 ? -1 : 1) * (28 + R() * 14); c.lineTo(x, y); } c.stroke(); } c.shadowBlur = 0; }; }
  };

  const api = {
    canvas: null, active: null, raf: 0,
    attach(canvas) { this.canvas = canvas; this.size(); },
    size() { const c = this.canvas, r = c.getBoundingClientRect(), d = devicePixelRatio || 1; c.width = r.width * d; c.height = r.height * d; this.w = r.width; this.h = r.height; c.getContext('2d').setTransform(d, 0, 0, d, 0, 0); },
    play(key, color = '#A855F7') {
      if (!this.canvas) return; this.size(); const make = scenes[key] || scenes.riddikulus; this.active = { frame: make(this.w, this.h, color), t: 0 };
      if (!this.raf) { let last = performance.now(); const loop = now => { const dt = Math.min((now - last) / 1000, .05); last = now; const c = this.canvas.getContext('2d'); c.clearRect(0, 0, this.w, this.h);
          if (this.active) { this.active.t += dt; this.active.frame(c, dt, this.active.t); if (this.active.t > D) this.active = null; } this.raf = this.active ? requestAnimationFrame(loop) : 0; if (!this.active) c.clearRect(0, 0, this.w, this.h); }; this.raf = requestAnimationFrame(loop); }
    },
    preview(key, color, name) {  // full-screen preview overlay (Spell Library) - an animation preview, NOT a recognition result
      const cv = document.createElement('canvas'); cv.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;z-index:80;background:rgba(7,7,17,.82);cursor:pointer'; document.body.appendChild(cv);
      const prev = this.canvas, prevActive = this.active; this.canvas = cv; this.play(key, color); const done = () => { cv.remove(); this.canvas = prev; this.active = prevActive; this.raf = 0; }; cv.onclick = done; setTimeout(done, D * 1000 + 300);
      const x = cv.getContext('2d'); void x; },
    keys: Object.keys(scenes)
  };
  return api;
})();
