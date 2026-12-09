/* Device Center: real connection state, configuration, diagnostics, live telemetry, CSV replay. */
const SENSOR_NAMES = ['accelerometer', 'gyroscope', 'linear_acceleration', 'gravity', 'magnetometer', 'orientation', 'rotation_vector', 'other'];
App.views.device = {
  subs: [],
  mount(el) {
    this.el = el; this.layout = [...(App.state.settings.sensor_layout || ['accelerometer', 'gyroscope'])];
    el.innerHTML = `<div class="page-h"><div><h1>Device Center</h1><div class="muted">Status below is derived from packets actually received — not from button clicks.</div></div><div id="badge"></div></div>
      <div class="grid g2"><div class="glass gborder card" id="st"></div><div class="glass card" id="cfg"></div></div>
      <div class="glass card" style="margin-top:16px"><h3>Live telemetry <span class="small muted">(units as reported by your phone)</span></h3><div id="tele"><div class="empty small">No data yet.</div></div></div>
      <div class="glass card" style="margin-top:16px"><h3>Offline backup: replay a HyperIMU CSV file</h3><div class="row"><input type="file" id="csv" accept=".csv,.txt" style="max-width:340px"><span class="small muted">Uses your current sensor layout; processed through the same pipeline.</span></div></div>`;
    this.renderCfg(); this.renderSt();
    this.subs = [App.on('status', () => this.renderSt()), App.on('telemetry', m => this.tele(m.samples[m.samples.length - 1]))];
    el.querySelector('#csv').onchange = async e => { const f = e.target.files[0]; if (!f) return; const r = await App.run(async () => App.api('POST', '/device/import-csv', await f.text(), true)); if (r) App.toast(`Replayed ${r.lines} lines (${r.parse_errors} unparsable)`, r.parse_errors ? 'warn' : 'ok'); e.target.value = ''; };
  },
  unmount() { this.subs.forEach(u => u()); },
  renderSt() {
    const st = App.state.status?.device, el = this.el.querySelector('#st'); if (!st) { el.innerHTML = '<div class="skeleton" style="height:200px"></div>'; return; }
    this.el.querySelector('#badge').innerHTML = App.stateBadge(st);
    const ip = st.local_ips || []; const keepDiag = el.querySelector('#diag')?.innerHTML || '';
    el.innerHTML = `<h3>Connection</h3>
      <div class="kv"><span class="muted">Laptop IPv4 (enter in HyperIMU)</span><b class="mono">${ip.map(esc).join(' / ')}</b></div><div class="kv"><span class="muted">Listening</span><span>${st.running ? `${st.protocol} port ${st.port}` : 'not listening'}</span></div>
      <div class="kv"><span class="muted">Phone address</span><span class="mono small">${esc(st.client || '—')}</span></div><div class="kv"><span class="muted">Packets received</span><b>${st.packets}</b></div>
      <div class="kv"><span class="muted">Valid samples / parse errors</span><span>${st.valid_samples} / ${st.parse_errors}</span></div><div class="kv"><span class="muted">Packet rate</span><b>${st.rate_hz} samples/s</b></div>
      <div class="kv"><span class="muted">Last valid data</span><span class="small">${fmtTime(st.last_valid_time)}</span></div>
      ${st.last_error ? `<div class="errbox small" style="margin:10px 0">${esc(st.last_error)}${st.error_hint ? `<br>${esc(st.error_hint)}` : ''}</div>` : ''}
      <div class="small muted" style="margin:10px 0 4px">Last raw packet (compare with your sensor layout)</div><pre class="raw">${esc(st.last_raw || '—')}</pre>
      <div class="row" style="margin-top:12px"><button class="btn primary" data-a="start" ${st.running ? 'disabled' : ''}>Start Server / Connect</button><button class="btn" data-a="stop" ${st.running ? '' : 'disabled'}>Stop / Disconnect</button>
      <button class="btn" data-a="restart">Reconnect</button><button class="btn gold" data-a="test">Test Connection</button><button class="btn" data-a="cal">Calibrate gyro</button></div><div id="diag" style="margin-top:12px">${keepDiag}</div>`;
    el.onclick = async e => { const a = e.target.closest('[data-a]')?.dataset.a; if (!a) return;
      if (a === 'start') await App.run(() => App.post('/device/server/start', {}), 'Server listening — now start streaming in HyperIMU');
      if (a === 'stop') await App.run(() => App.post('/device/server/stop'), 'Server stopped');
      if (a === 'restart') await App.run(() => App.post('/device/server/restart'), 'Server restarted');
      if (a === 'cal') { App.toast('Keep the phone perfectly still for 2 s…'); const r = await App.run(() => App.post('/imu/calibrate'), 'Gyroscope calibrated'); if (r) App.state.status && (App.state.status.engine.calibrated = true); }
      if (a === 'test') { const d = await App.run(() => App.post('/device/test')); if (d) this.el.querySelector('#diag').innerHTML = `<div class="${d.ok ? 'okbox' : 'errbox'}"><b>${esc(d.status.label)}</b><ul style="margin:6px 0 0 18px">${d.tips.map(t => `<li>${esc(t)}</li>`).join('')}</ul></div>`; } };
  },
  renderCfg() {
    const S = App.state.settings, el = this.el.querySelector('#cfg');
    el.innerHTML = `<h3>HyperIMU configuration</h3><p class="small muted" style="margin-bottom:12px">These must mirror the HyperIMU app. HyperIMU sends 3 values per sensor, in the order of its sensor list.</p>
      <div class="grid g2"><div class="field"><label class="f">Protocol</label><select id="c_proto"><option ${S.protocol === 'UDP' ? 'selected' : ''}>UDP</option><option ${S.protocol === 'TCP' ? 'selected' : ''}>TCP</option><option ${S.protocol === 'JSON' ? 'selected' : ''}>JSON</option></select></div>
      <div class="field"><label class="f">Port</label><input type="number" id="c_port" value="${S.port}"></div></div>
      <label class="f">Sensor order (same as HyperIMU)</label><div id="lay"></div><button class="btn sm" id="addS" style="margin:6px 0 12px">+ Add sensor</button>
      <div class="grid g2"><div class="field"><label class="f">Packet terminator</label><select id="c_sep"><option value="crlf" ${S.separator === 'crlf' ? 'selected' : ''}>CR+LF (default)</option><option value="hash" ${S.separator === 'hash' ? 'selected' : ''}># character</option></select></div>
      <div class="field"><label class="f">Gyroscope unit</label><select id="c_gu"><option ${S.gyro_unit === 'rad/s' ? 'selected' : ''}>rad/s</option><option ${S.gyro_unit === 'deg/s' ? 'selected' : ''}>deg/s</option></select></div></div>
      <div class="row" style="margin-bottom:12px"><label class="row small"><span class="switch"><input type="checkbox" id="c_ts" ${S.has_timestamp ? 'checked' : ''}><i></i></span>Timestamp enabled in HyperIMU</label>
      <label class="row small"><span class="switch"><input type="checkbox" id="c_mac" ${S.has_mac ? 'checked' : ''}><i></i></span>MAC address enabled</label>
      <label class="row small"><span class="switch"><input type="checkbox" id="c_bat" ${S.has_battery ? 'checked' : ''}><i></i></span>Battery info enabled</label></div><div class="small muted" style="margin-bottom:12px">Protocol JSON (HyperIMU’s JSON-over-TCP) is self-describing: sensor order, timestamp/MAC/battery options and terminator are ignored. Keep HyperIMU’s “Prequel Packet” off.</div>
      <button class="btn primary" id="saveCfg">Save &amp; restart server</button>`;
    const lay = el.querySelector('#lay'), draw = () => { lay.innerHTML = this.layout.map((n, i) => `<div class="row" style="margin-bottom:6px"><span class="muted small" style="width:20px">${i + 1}.</span><select data-i="${i}" style="flex:1">${SENSOR_NAMES.map(s => `<option ${s === n ? 'selected' : ''}>${s}</option>`).join('')}</select><button class="btn sm danger" data-d="${i}">✕</button></div>`).join(''); };
    draw(); lay.onchange = e => { if (e.target.dataset.i != null) this.layout[+e.target.dataset.i] = e.target.value; };
    lay.onclick = e => { const d = e.target.dataset.d; if (d != null && this.layout.length > 1) { this.layout.splice(+d, 1); draw(); } };
    el.querySelector('#addS').onclick = () => { if (this.layout.length < 8) { this.layout.push('other'); draw(); } };
    el.querySelector('#saveCfg').onclick = async () => {
      const patch = { protocol: el.querySelector('#c_proto').value, port: +el.querySelector('#c_port').value, sensor_layout: this.layout, separator: el.querySelector('#c_sep').value, gyro_unit: el.querySelector('#c_gu').value, has_timestamp: el.querySelector('#c_ts').checked, has_mac: el.querySelector('#c_mac').checked, has_battery: el.querySelector('#c_bat').checked };
      const r = await App.run(() => App.put('/settings', patch)); if (!r) return; App.state.settings = r; await App.run(() => App.post('/device/server/restart'), 'Saved — server restarted');
    };
  },
  tele(s) {
    const t = this.el.querySelector('#tele'); if (!s) return; const f = a => a ? a.map(v => v.toFixed(3)).join(' , ') : '—';
    t.innerHTML = `<table><tr><th>Quantity</th><th>x , y , z</th></tr><tr><td>Accelerometer (incl. gravity)</td><td class="mono">${f(s.acc)}</td></tr><tr><td>Gyroscope (calibrated, filtered, rad/s)</td><td class="mono">${f(s.gyro)}</td></tr>
      <tr><td>Linear acceleration</td><td class="mono">${f(s.lin)}</td></tr><tr><td>Estimated roll / pitch / yaw (°, relative)</td><td class="mono">${f(s.ori)}</td></tr>
      ${s.raw_ori ? `<tr><td>Orientation sensor (raw values)</td><td class="mono">${f(s.raw_ori)}</td></tr>` : ''}${s.mag ? `<tr><td>Magnetometer (raw)</td><td class="mono">${f(s.mag)}</td></tr>` : ''}<tr><td>Motion intensity</td><td class="mono">${s.e.toFixed(3)}</td></tr></table>`;
  }
};
