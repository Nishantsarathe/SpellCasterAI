/* Magic Studio: live trail, 3-D phone, waveform, recognition panel, spell effects. */
App.views.studio = {
  subs: [], raf: 0, buf: [], latest: null,
  mount(el) {
    el.innerHTML = `<div class="page-h"><div><h1>Magic Studio</h1><div class="muted">Move your phone — the trail comes straight from the gyroscope. No camera involved.</div></div><div id="modes" class="row"></div></div>
    <div class="studio">
      <div class="glass card" id="left"></div>
      <div><div class="glass gborder stage" id="stage"><canvas id="tc"></canvas><canvas id="phone" style="width:150px;height:200px;left:auto;right:10px;top:10px;height:200px"></canvas><canvas id="fx" style="pointer-events:none"></canvas>
        <div class="hud"><span id="hudState" class="badge">—</span><span id="hudMove" class="badge">Idle</span></div>
        <div class="cast-banner" id="banner"><h2 id="bn"></h2><div class="muted" id="bc"></div></div></div>
        <div class="glass card" style="margin-top:12px;padding:10px"><canvas id="wave" style="width:100%;height:110px"></canvas></div>
        <div class="controls" id="ctl"></div></div>
      <div class="glass card" id="right"></div></div>`;
    this.tr = new TrailRenderer(el.querySelector('#tc')); this.ph = el.querySelector('#phone'); this.wv = el.querySelector('#wave'); this.el = el;
    SpellFX.attach(el.querySelector('#fx')); this.buf = []; this.recent = []; this.last = null;
    const dpr = devicePixelRatio || 1; this.ph.width = 150 * dpr; this.ph.height = 200 * dpr; this.ph.getContext('2d').setTransform(dpr, 0, 0, dpr, 0, 0);
    this.wv.width = this.wv.clientWidth * dpr; this.wv.height = 110 * dpr; this.wv.getContext('2d').setTransform(dpr, 0, 0, dpr, 0, 0);
    this.ctl(); this.left(); this.right();
    this.subs = [App.on('telemetry', m => this.onTele(m)), App.on('status', () => { this.left(); this.ctl(); this.right(true); }), App.on('motion', m => this.onMotion(m)),
      App.on('recognition', m => this.onRecog(m)), App.on('spell', m => this.onSpell(m))];
    this.onResize = () => { this.tr.resize(); SpellFX.size(); }; addEventListener('resize', this.onResize);
    const loop = () => { this.frame(); this.raf = requestAnimationFrame(loop); }; loop();
  },
  unmount() { this.subs.forEach(u => u()); cancelAnimationFrame(this.raf); removeEventListener('resize', this.onResize); },
  eng() { return App.state.status?.engine || {}; },
  ctl() {
    const e = this.eng(), c = this.el.querySelector('#ctl'); if (!c) return;
    c.innerHTML = `<button class="btn primary" data-a="start" ${e.tracking ? 'disabled' : ''}>${icon('play')} Start Tracking</button><button class="btn" data-a="stop" ${e.tracking ? '' : 'disabled'}>${icon('stop')} Stop Tracking</button>
      <button class="btn" data-a="pause">${icon('pause')} ${e.paused ? 'Resume' : 'Pause'}</button><button class="btn" data-a="clear">${icon('trash')} Clear Trail</button>
      <button class="btn gold" data-a="test">${icon('test')} ${e.test_mode ? 'Stop Test' : 'Test Gesture'}</button><button class="btn" data-a="record">${icon('rec')} Record New Gesture</button>`;
    c.onclick = async ev => { const a = ev.target.closest('[data-a]')?.dataset.a; if (!a) return;
      if (a === 'record') return App.go('create');
      if (a === 'test') { const r = await App.run(() => App.post('/gestures/test', { enabled: !e.test_mode })); if (r) App.toast(r.test_mode ? 'Test mode: results shown but not saved to history' : 'Test mode off'); return; }
      if (a === 'pause') this.tr.paused = !e.paused;
      if (a === 'clear') this.tr.clear();
      await App.run(() => App.post('/tracking', { action: a === 'pause' ? (e.paused ? 'resume' : 'pause') : a })); };
    const m = this.el.querySelector('#modes'), flags = [[e.tracking, 'Tracking', 'ok'], [e.paused, 'Paused', 'warn'], [e.test_mode, 'Test mode', 'info'], [e.recording, 'Recording', 'bad']];
    m.innerHTML = flags.filter(f => f[0]).map(f => `<span class="badge ${f[2]}">${f[1]}</span>`).join('') || '<span class="badge">Tracking off</span>';
  },
  left() {
    const st = App.state.status; if (!st) return; const d = st.device, S = App.state.settings, q = d.state === 'receiving' ? d.rate_hz / (S.sample_rate_hint || 50) : null;
    const quality = q == null ? '—' : q >= .8 ? 'Good' : q >= .4 ? 'Fair' : 'Poor';
    this.el.querySelector('#left').innerHTML = `<h3>HyperIMU</h3>${App.stateBadge(d)}<div style="margin-top:12px">
      <div class="kv"><span class="muted">Protocol / port</span><span>${d.protocol} ${d.port || '—'}</span></div><div class="kv"><span class="muted">Phone</span><span class="small">${esc(d.client || '—')}</span></div>
      <div class="kv"><span class="muted">Packet rate</span><b>${d.rate_hz} /s</b></div><div class="kv"><span class="muted">Sampling (set)</span><span>${S.sample_rate_hint} Hz</span></div>
      <div class="kv"><span class="muted">Data quality</span><b>${quality}</b></div><div class="kv"><span class="muted">Sensors</span><span class="small">${esc((d.sensor_layout || []).join(', '))}</span></div>
      ${(st.engine.missing_sensors || []).length ? `<div class="errbox small" style="margin-top:10px">Layout lacks: ${st.engine.missing_sensors.join(', ')}. Add it in Device Center.</div>` : ''}</div>
      <h3 style="margin-top:18px">Live sensors</h3><div class="readout" id="ro"></div><div class="small muted" style="margin:10px 0 4px">Motion intensity</div><div class="meter"><i id="en" style="width:0"></i></div>`;
  },
  right(soft) {
    const R = this.el.querySelector('#right'); if (soft && R.dataset.built) return; R.dataset.built = 1;
    const l = this.last;
    R.innerHTML = `<h3>Recognition</h3><div id="rs">${l ? this.recogHtml(l) : '<div class="empty small">Press Start Tracking, then perform a gesture.</div>'}</div>
      <h3 style="margin-top:18px">Gesture path</h3><canvas id="path" width="240" height="140" style="width:100%;background:rgba(0,0,0,.25);border-radius:10px"></canvas>
      <h3 style="margin-top:18px">Recent</h3><div id="rc">${this.recent.map(r => `<div class="kv"><span>${esc(r.n)}</span><b>${r.c}%</b></div>`).join('') || '<div class="small muted">—</div>'}</div>`;
    if (l) this.drawPath(l.path);
  },
  recogHtml(m) {
    const col = { matched: 'ok', unknown: 'warn', ambiguous: 'warn', no_templates: 'bad' }[m.status] || '';
    const lab = { matched: 'Spell recognised', unknown: 'Unknown gesture — rejected', ambiguous: 'Ambiguous — rejected', no_templates: 'No trained gestures' }[m.status];
    return `<span class="badge ${col}">${lab}</span>${m.test ? ' <span class="badge info">test</span>' : ''}<div style="margin:12px 0 6px;font:600 20px var(--display)">${m.spell ? esc(m.spell.name) : '—'}</div>
      <div class="small muted">Gesture: ${esc(m.gesture_name || '—')}</div><div class="small muted" style="margin:8px 0 4px">Confidence ${Math.round(m.confidence * 100)}%</div><div class="meter"><i style="width:${m.confidence * 100}%"></i></div>
      ${m.message ? `<div class="small muted" style="margin-top:8px">${esc(m.message)}</div>` : ''}${m.spell ? `<div class="small" style="margin-top:10px">${esc(m.spell.instructions)}</div>` : ''}
      ${(m.candidates || []).length ? `<div class="small muted" style="margin-top:10px">Closest: ${m.candidates.map(c => `${esc(c.name)} ${Math.round(c.confidence * 100)}%`).join(' · ')}</div>` : ''}`;
  },
  onTele(m) {
    for (const s of m.samples) { this.latest = s; this.buf.push(s); this.tr.push(s.trail[0], s.trail[1], s.moving); }
    if (this.buf.length > 240) this.buf.splice(0, this.buf.length - 240);
  },
  onMotion(m) { const h = this.el.querySelector('#hudMove'); if (m.event === 'start') { h.className = 'badge info'; h.textContent = 'Motion…'; } else { h.className = 'badge'; h.textContent = m.note ? `Idle · ${m.note}` : 'Idle'; if (m.path) this.drawPath(m.path); } },
  onRecog(m) { this.last = m; this.el.querySelector('#rs').innerHTML = this.recogHtml(m); this.drawPath(m.path);
    if (m.status !== 'matched') { App.sound('fail'); App.toast(m.status === 'no_templates' ? m.message : `Gesture ${m.status === 'ambiguous' ? 'ambiguous' : 'not recognised'} (${Math.round(m.confidence * 100)}%)`, 'warn'); } },
  onSpell(m) {
    SpellFX.play(m.spell.animation, m.spell.color); App.sound('cast');
    const b = this.el.querySelector('#banner'); this.el.querySelector('#bn').textContent = m.spell.name; this.el.querySelector('#bn').style.color = m.spell.color;
    this.el.querySelector('#bc').textContent = `${Math.round(m.confidence * 100)}% confidence${m.test ? ' · test' : ''}`; b.classList.add('show'); setTimeout(() => b.classList.remove('show'), 2600);
    this.recent.unshift({ n: m.spell.name, c: Math.round(m.confidence * 100) }); this.recent = this.recent.slice(0, 6);
    this.el.querySelector('#rc').innerHTML = this.recent.map(r => `<div class="kv"><span>${esc(r.n)}</span><b>${r.c}%</b></div>`).join('');
  },
  drawPath(p) {
    const c = this.el.querySelector('#path'); if (!c) return; const x = c.getContext('2d'); x.clearRect(0, 0, c.width, c.height); if (!p || p.length < 2) return;
    x.strokeStyle = App.state.settings.trail_color; x.lineWidth = 3; x.lineJoin = 'round'; x.shadowColor = x.strokeStyle; x.shadowBlur = 10; x.beginPath();
    p.forEach(([a, b], i) => { const X = c.width / 2 + a * c.width * .4, Y = c.height / 2 - b * c.height * .4; i ? x.lineTo(X, Y) : x.moveTo(X, Y); }); x.stroke();
    x.shadowBlur = 0; x.fillStyle = '#F5C76A'; const e = p[p.length - 1]; x.beginPath(); x.arc(c.width / 2 + e[0] * c.width * .4, c.height / 2 - e[1] * c.height * .4, 5, 0, 7); x.fill();
  },
  frame() {
    this.tr.draw(); const s = this.latest, st = App.state.status?.device;
    const hs = this.el.querySelector('#hudState'); if (hs && st) { hs.className = 'badge ' + (st.state === 'receiving' ? 'ok' : 'warn'); hs.textContent = st.label; }
    this.drawPhone(s); this.drawWave();
    const ro = this.el.querySelector('#ro'); if (ro && s) {
      const f = (a, d = 2) => a ? a.map(v => `<span>${v.toFixed(d)}</span>`).join('') : '<span>—</span><span></span><span></span>';
      ro.innerHTML = `<b>acc</b>${f(s.acc)}<b>gyro</b>${f(s.gyro)}<b>lin</b>${f(s.lin)}<b>roll/pit/yaw</b>${f(s.ori, 0)}${s.raw_ori ? `<b>orient*</b>${f(s.raw_ori, 1)}` : ''}`;
      this.el.querySelector('#en').style.width = Math.min(100, s.e / (App.state.settings.min_motion_threshold * 4) * 100) + '%'; }
  },
  drawPhone(s) {
    const c = this.ph.getContext('2d'); c.clearRect(0, 0, 150, 200); const r = ((s?.ori?.[0]) || 0) * Math.PI / 180, p = ((s?.ori?.[1]) || 0) * Math.PI / 180, y = ((s?.ori?.[2]) || 0) * Math.PI / 180;
    const V = []; for (const sx of [-1, 1]) for (const sy of [-1, 1]) for (const sz of [-1, 1]) V.push([sx * .28, sy * .55, sz * .04]);
    const rot = ([a, b, d]) => { let [x, yy, z] = [a, b, d]; let t = yy * Math.cos(r) - z * Math.sin(r); z = yy * Math.sin(r) + z * Math.cos(r); yy = t; t = x * Math.cos(p) + z * Math.sin(p); z = -x * Math.sin(p) + z * Math.cos(p); x = t; t = x * Math.cos(y) - yy * Math.sin(y); yy = x * Math.sin(y) + yy * Math.cos(y); x = t; return [x, yy, z]; };
    const P = V.map(rot).map(([x, yy, z]) => { const k = 2.6 / (2.6 - z); return [75 + x * 130 * k, 100 - yy * 130 * k]; });
    c.strokeStyle = '#A855F7'; c.lineWidth = 2; c.shadowColor = '#A855F7'; c.shadowBlur = 12; c.fillStyle = 'rgba(139,92,246,.12)';
    for (const [a, b] of [[0, 1], [1, 3], [3, 2], [2, 0], [4, 5], [5, 7], [7, 6], [6, 4], [0, 4], [1, 5], [2, 6], [3, 7]]) { c.beginPath(); c.moveTo(...P[a]); c.lineTo(...P[b]); c.stroke(); }
    c.beginPath(); [4, 5, 7, 6].forEach((i, k) => k ? c.lineTo(...P[i]) : c.moveTo(...P[i])); c.closePath(); c.fill(); c.shadowBlur = 0;
    c.fillStyle = '#9CA3AF'; c.font = '10px sans-serif'; c.fillText(s ? 'orientation (relative)' : 'no data', 6, 194);
  },
  drawWave() {
    const c = this.wv.getContext('2d'), W = this.wv.clientWidth, H = 110; c.clearRect(0, 0, W, H); const B = this.buf; if (B.length < 2) { c.fillStyle = '#94A3B8'; c.font = '12px sans-serif'; c.fillText('Waiting for sensor data…', 12, 56); return; }
    const sc = 5, line = (fn, col, w = 1.4) => { c.strokeStyle = col; c.lineWidth = w; c.beginPath(); B.forEach((s, i) => { const X = i / 239 * W, Y = H / 2 - fn(s) / sc * (H / 2 - 6); i ? c.lineTo(X, Y) : c.moveTo(X, Y); }); c.stroke(); };
    line(s => s.gyro[0], '#22D3EE'); line(s => s.gyro[1], '#F5C76A'); line(s => s.gyro[2], '#F472B6'); line(s => s.e, '#A855F7', 2.2);
    const th = H / 2 - App.state.settings.min_motion_threshold / sc * (H / 2 - 6); c.setLineDash([4, 4]); c.strokeStyle = 'rgba(255,255,255,.3)'; c.beginPath(); c.moveTo(0, th); c.lineTo(W, th); c.stroke(); c.setLineDash([]);
    c.fillStyle = '#94A3B8'; c.font = '10.5px sans-serif'; c.fillText('gyro x (cyan) · y (gold) · z (pink) · intensity (purple) · dashed = motion threshold', 8, 12);
  }
};
