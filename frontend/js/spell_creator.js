/* Create custom spell / calibrate existing spell: 4-step wizard (Spell -> Record -> Compare -> Test). */
App.views.create = {
  subs: [],
  async mount(el, q) {
    this.el = el; this.step = 1; this.spell = null; this.attempts = 0; this.hits = 0; this.samples = [];
    try { App.state.spells = await App.get('/spells'); } catch (e) { el.innerHTML = `<div class="errbox">${esc(e.message)}</div>`; return; }
    const id = q.get('spell') || q.get('edit'); if (id) this.spell = App.state.spells.find(s => s.id === id) || null; this.editMode = !!q.get('edit');
    if (q.get('spell')) this.step = 2;
    this.subs = [App.on('sample_captured', m => this.onSample(m)), App.on('recognition', m => this.onTest(m)), App.on('status', () => this.refreshState())];
    this.render();
  },
  unmount() { this.subs.forEach(u => u()); if (this.spell) { App.post('/gestures/test', { enabled: false }).catch(() => {}); App.post('/gestures/stop-recording').catch(() => {}); } },
  render() {
    const names = ['1 · Spell', '2 · Record samples', '3 · Compare', '4 · Test'];
    this.el.innerHTML = `<div class="page-h"><div><h1>${this.editMode ? 'Edit spell' : this.spell ? 'Calibrate: ' + esc(this.spell.name) : 'Create a custom spell'}</h1><div class="muted">Teach SpellCaster a movement using your phone's real sensor data.</div></div></div>
      <div class="steps">${names.map((n, i) => `<div class="${this.step === i + 1 ? 'on' : this.step > i + 1 ? 'done' : ''}">${n}</div>`).join('')}</div><div id="body"></div>`;
    [null, this.s1, this.s2, this.s3, this.s4][this.step].call(this, this.el.querySelector('#body'));
  },
  s1(b) {
    const s = this.spell && !this.spell.is_default ? this.spell : { name: '', description: '', category: 'custom', instructions: '', animation: 'riddikulus', color: '#A855F7', threshold: .5 };
    const opt = (arr, v) => arr.map(x => `<option ${x === v ? 'selected' : ''}>${x}</option>`).join('');
    b.innerHTML = `<div class="glass card" style="max-width:720px"><div class="grid g2"><div class="field"><label class="f">Spell name</label><input id="n" maxlength="60" value="${esc(s.name)}"></div>
      <div class="field"><label class="f">Category</label><select id="c">${opt(['charm', 'curse', 'defence', 'utility', 'elemental', 'custom'], s.category)}</select></div></div>
      <div class="field"><label class="f">Description</label><input id="d" maxlength="300" value="${esc(s.description)}"></div><div class="field"><label class="f">Gesture instructions (how you will move the phone)</label><textarea id="i" rows="2" maxlength="400">${esc(s.instructions)}</textarea></div>
      <div class="grid g3"><div class="field"><label class="f">Animation</label><select id="a">${opt(SpellFX.keys, s.animation)}</select></div><div class="field"><label class="f">Trail / effect color</label><input type="color" id="col" value="${s.color}"></div>
      <div class="field"><label class="f">Required confidence</label><input type="range" id="t" min=".2" max=".95" step=".05" value="${s.threshold}"></div></div>
      <div class="row"><button class="btn" id="pv">${icon('sparkle')} Preview animation</button><button class="btn primary" id="go">${this.editMode ? 'Save changes' : 'Create & continue'}</button></div></div>`;
    b.querySelector('#pv').onclick = () => SpellFX.preview(b.querySelector('#a').value, b.querySelector('#col').value);
    b.querySelector('#go').onclick = async () => {
      const body = { name: b.querySelector('#n').value, description: b.querySelector('#d').value, category: b.querySelector('#c').value, instructions: b.querySelector('#i').value, animation: b.querySelector('#a').value, color: b.querySelector('#col').value, threshold: +b.querySelector('#t').value };
      const r = await App.run(() => this.spell && !this.spell.is_default ? App.put('/spells/custom/' + this.spell.id, body) : App.post('/spells/custom', body), this.editMode ? 'Spell updated' : 'Spell created');
      if (!r) return; this.spell = r; if (this.editMode) return App.go('library'); this.step = 2; this.render();
    };
  },
  s2(b) {
    if (!this.spell) { b.innerHTML = '<div class="errbox">Pick a spell in the library first.</div>'; return; }
    b.innerHTML = `<div class="grid g2"><div class="glass card"><h3>${esc(this.spell.name)}</h3><p class="small">${esc(this.spell.instructions || 'Perform your gesture.')}</p>
      <ol class="small muted" style="padding-left:18px;line-height:1.8;margin:10px 0"><li>Hold the phone as you would while casting.</li><li>Press <b>Start recording</b>.</li><li>Perform the gesture, then pause ~½ s — each detected movement becomes one sample.</li><li>Collect at least ${App.state.settings.min_samples} samples (5+ recommended).</li></ol>
      <div id="rstate" style="margin-bottom:12px"></div><div class="row"><button class="btn primary" id="rec">${icon('rec')} Start recording</button><button class="btn" id="stop" disabled>Stop recording</button><button class="btn gold" id="next" disabled>Compare samples →</button></div></div>
      <div class="glass card"><h3>Captured samples <span id="cnt" class="muted"></span></h3><div class="samples" id="smp"><div class="empty small" style="width:100%">None yet.</div></div><div id="note" class="small muted"></div></div></div>`;
    b.querySelector('#rec').onclick = async () => { const r = await App.run(() => App.post('/gestures/start-recording', { spell_id: this.spell.id })); if (r) { this.samples = r.samples; this.recOn = true; this.drawSamples(); this.refreshState(); } };
    b.querySelector('#stop').onclick = async () => { await App.run(() => App.post('/gestures/stop-recording')); this.recOn = false; this.refreshState(); };
    b.querySelector('#next').onclick = () => { this.step = 3; this.render(); };
    this.refreshState();
  },
  refreshState() {
    const b = this.el?.querySelector('#rstate'); if (!b) return; const d = App.state.status?.device, n = this.samples.length, min = App.state.settings.min_samples;
    b.innerHTML = d ? App.stateBadge(d) + (d.state !== 'receiving' ? ' <span class="small muted">connect HyperIMU first (Device Center)</span>' : '') : '';
    const e = App.state.status?.engine, rec = e?.recording; this.recOn = rec; const $ = s => this.el.querySelector(s);
    if ($('#rec')) { $('#rec').disabled = rec || d?.state !== 'receiving'; $('#stop').disabled = !rec; $('#next').disabled = n < min; $('#cnt').textContent = `${n} / ${min}+ needed`; }
  },
  onSample(m) {
    if (this.step !== 2) return; if (m.ok) this.samples.push({ duration: m.duration, quality: m.quality, path: m.path }); this.drawSamples();
    const note = this.el.querySelector('#note'); if (note) note.innerHTML = m.ok ? '' : `<span style="color:var(--warn)">Sample rejected: ${esc(m.problems.join('; '))}</span>`; this.refreshState(); App.sound(m.ok ? 'cast' : 'fail');
  },
  drawSamples() {
    const w = this.el.querySelector('#smp'); if (!w) return; w.innerHTML = this.samples.length ? this.samples.map((s, i) => `<div class="sample"><canvas width="90" height="60" data-i="${i}"></canvas>#${i + 1} · ${s.duration.toFixed(2)}s<br>quality ${Math.round(s.quality * 100)}%<br><a href="#" data-x="${i}">remove</a></div>`).join('') : '<div class="empty small" style="width:100%">None yet.</div>';
    w.querySelectorAll('canvas').forEach(c => { const p = this.samples[+c.dataset.i].path, x = c.getContext('2d'); if (!p || p.length < 2) return; x.strokeStyle = '#A855F7'; x.lineWidth = 2; x.beginPath(); p.forEach(([a, b], i) => { const X = 45 + a * 38, Y = 30 - b * 26; i ? x.lineTo(X, Y) : x.moveTo(X, Y); }); x.stroke(); });
    w.onclick = async e => { const i = e.target.dataset.x; if (i == null) return; e.preventDefault(); await App.run(() => App.del('/gestures/sample/' + i)); this.samples.splice(+i, 1); this.drawSamples(); this.refreshState(); };
  },
  async s3(b) {
    b.innerHTML = '<div class="glass card"><div class="skeleton" style="height:140px"></div></div>';
    await App.post('/gestures/stop-recording').catch(() => {});
    const r = await App.run(() => App.post('/gestures/train', { spell_id: this.spell.id, commit: false })); if (!r) { b.innerHTML = `<div class="errbox">Could not analyse samples. Go back and record more.</div><button class="btn" id="back" style="margin-top:12px">← Back</button>`; b.querySelector('#back').onclick = () => { this.step = 2; this.render(); }; return; }
    const a = r.analysis, pct = v => Math.round(v * 100) + '%';
    b.innerHTML = `<div class="glass card" style="max-width:720px"><h3>Sample comparison (measured from your recordings)</h3>
      <div class="kv"><span class="muted">Samples</span><b>${a.samples}</b></div><div class="kv"><span class="muted">Mean DTW distance between samples</span><b>${a.mean_dtw}</b></div>
      <div class="kv"><span class="muted">Motion consistency (0–100%)</span><b>${pct(a.motion_consistency)}</b></div><div class="kv"><span class="muted">Mean duration / variation</span><b>${a.duration_mean}s / ${pct(a.duration_cv)}</b></div>
      ${a.outliers.length ? `<div class="errbox small" style="margin:12px 0">Sample(s) #${a.outliers.map(i => i + 1).join(', #')} differ strongly from the others and will be dropped when saving (if enough samples remain).</div>` : '<div class="okbox small" style="margin:12px 0">No outlier samples detected.</div>'}
      ${r.recommended_met ? '' : '<div class="small muted">5+ samples are recommended for reliable recognition.</div>'}
      <div class="row" style="margin-top:14px"><button class="btn" id="back">← Record more</button><button class="btn primary" id="save">Save gesture</button></div></div>`;
    b.querySelector('#back').onclick = () => { this.step = 2; this.render(); };
    b.querySelector('#save').onclick = async () => { const s = await App.run(() => App.post('/gestures/train', { spell_id: this.spell.id, commit: true, replace: true }), 'Gesture saved'); if (!s) return;
      this.saved = s; this.step = 4; this.render(); };
  },
  async s4(b) {
    const s = this.saved || {}, l = s.loo_accuracy;
    b.innerHTML = `<div class="grid g2"><div class="glass card"><h3>Saved</h3><div class="kv"><span class="muted">Templates stored</span><b>${s.stored ?? '—'}</b></div>
      <div class="kv"><span class="muted">Leave-one-out accuracy</span><b>${l ? `${Math.round(l.accuracy * 100)}% (${l.correct}/${l.total})` : 'n/a'}</b></div>
      <div class="small muted" style="margin-top:8px">${l ? 'Measured on your stored samples across all trained spells.' : 'Train at least 2 spells to measure how well they are told apart.'}</div>
      <p style="margin:14px 0 8px">Now repeat the movement to test it. Results here are <b>not</b> saved to history.</p><div class="row"><button class="btn gold" id="tst">${icon('test')} Start test</button><button class="btn" id="done">Finish</button></div></div>
      <div class="glass card"><h3>Test results</h3><div id="tres" class="empty small">Waiting for a gesture…</div><div class="kv" style="margin-top:12px"><span class="muted">Correct / attempts (this session)</span><b id="tally">0 / 0</b></div></div></div>`;
    b.querySelector('#tst').onclick = async () => { await App.run(() => App.post('/gestures/test', { enabled: true }), 'Test mode on — perform the gesture'); };
    b.querySelector('#done').onclick = async () => { await App.post('/gestures/test', { enabled: false }).catch(() => {}); App.go('library'); };
  },
  onTest(m) {
    if (this.step !== 4) return; const ok = m.status === 'matched' && m.spell.id === this.spell.id; this.attempts++; if (ok) this.hits++;
    this.el.querySelector('#tres').className = ''; this.el.querySelector('#tres').innerHTML = `<span class="badge ${ok ? 'ok' : 'bad'}">${ok ? 'Success' : 'Failure'}</span><div style="font:600 18px var(--display);margin:10px 0">${m.spell ? esc(m.spell.name) : 'No spell'}</div>
      <div class="small muted">Predicted gesture: ${esc(m.gesture_name || '—')}</div><div class="small muted">Confidence ${Math.round(m.confidence * 100)}% · status: ${esc(m.status)}</div><div class="meter" style="margin-top:6px"><i style="width:${m.confidence * 100}%"></i></div>${m.message ? `<div class="small muted">${esc(m.message)}</div>` : ''}`;
    this.el.querySelector('#tally').textContent = `${this.hits} / ${this.attempts}`; App.sound(ok ? 'cast' : 'fail');
  }
};
