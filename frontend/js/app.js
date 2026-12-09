/* SpellCaster AI - core: api, router, toasts, dashboard, history, settings */
const ICONS = {
  home:'<path d="M3 11l9-8 9 8"/><path d="M5 10v10h14V10"/>', wand:'<path d="M3 21l12-12"/><path d="M15 9l-1.5-3.5L17 4l-1 3.5L19.5 9 16 10z"/>',
  wifi:'<path d="M5 12.5a10 10 0 0114 0"/><path d="M8.5 16a5 5 0 017 0"/><circle cx="12" cy="19" r="1"/><path d="M2 9a15 15 0 0120 0"/>',
  book:'<path d="M4 4h12a4 4 0 014 4v12H8a4 4 0 01-4-4z"/><path d="M4 16a4 4 0 014-4h12"/>', plus:'<path d="M12 5v14M5 12h14"/>',
  clock:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>', gear:'<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M19 5l-2 2M7 17l-2 2"/>',
  play:'<path d="M6 4l14 8-14 8z"/>', stop:'<rect x="5" y="5" width="14" height="14" rx="2"/>', pause:'<path d="M8 5v14M16 5v14"/>', trash:'<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>',
  rec:'<circle cx="12" cy="12" r="6"/>', test:'<path d="M9 3h6M10 3v6L5 20h14L14 9V3"/>', sparkle:'<path d="M12 3l2 6 6 2-6 2-2 6-2-6-6-2 6-2z"/>'
};
const icon = n => `<svg class="ic" viewBox="0 0 24 24">${ICONS[n] || ''}</svg>`;
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fmtTime = ts => ts ? new Date(ts * 1000).toLocaleString() : '—';

const App = {
  state: { status: null, settings: {}, spells: [] }, views: {}, current: null, listeners: {},
  on(ev, fn) { (this.listeners[ev] ||= []).push(fn); return () => (this.listeners[ev] = this.listeners[ev].filter(f => f !== fn)); },
  emit(ev, d) { (this.listeners[ev] || []).forEach(f => { try { f(d); } catch (e) { console.error(e); } }); },

  async api(method, url, body, raw) {
    const opt = { method, headers: {} };
    if (body !== undefined) { opt.body = raw ? body : JSON.stringify(body); opt.headers['Content-Type'] = raw ? 'text/plain' : 'application/json'; }
    let r;
    try { r = await fetch('/api' + url, opt); } catch (e) { throw new Error('Cannot reach the SpellCaster server. Is it running?'); }
    const data = await r.json().catch(() => ({}));
    if (!r.ok) {
      const d = data.detail;
      throw new Error(Array.isArray(d) ? d.map(x => `${(x.loc || []).slice(1).join('.')}: ${x.msg}`).join('; ') : (d || r.statusText));
    }
    return data;
  },
  get: (u) => App.api('GET', u), post: (u, b) => App.api('POST', u, b ?? {}), put: (u, b) => App.api('PUT', u, b), del: (u) => App.api('DELETE', u),

  toast(msg, type = '') {
    const t = document.createElement('div'); t.className = 'toast ' + type; t.textContent = msg;
    document.getElementById('toasts').appendChild(t); setTimeout(() => t.remove(), 4500);
  },
  async run(fn, okMsg) { try { const r = await fn(); if (okMsg) this.toast(okMsg, 'ok'); return r; } catch (e) { this.toast(e.message, 'bad'); return null; } },

  sound(kind) {
    const s = this.state.settings; if (!s.sound_enabled) return;
    try {
      const ctx = (this.ac ||= new (window.AudioContext || window.webkitAudioContext)());
      const o = ctx.createOscillator(), g = ctx.createGain(); const t = ctx.currentTime;
      o.type = kind === 'fail' ? 'sawtooth' : 'sine';
      o.frequency.setValueAtTime(kind === 'fail' ? 140 : 380, t); o.frequency.exponentialRampToValueAtTime(kind === 'fail' ? 90 : 1100, t + .5);
      g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(Math.max(.001, (s.volume || .4) * .3), t + .05); g.gain.exponentialRampToValueAtTime(.0001, t + .7);
      o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + .75);
    } catch (e) { /* audio blocked until user gesture */ }
  },

  stateBadge(st) {
    const map = { receiving: 'ok', connected: 'info', waiting: 'warn', no_data: 'warn', connection_lost: 'bad', reconnecting: 'info', server_offline: '' };
    return `<span class="badge ${map[st.state] ?? ''}"><span class="dot ${map[st.state] ?? ''}"></span>${esc(st.label)}</span>`;
  },

  NAV: [['dashboard', 'Dashboard', 'home'], ['studio', 'Magic Studio', 'wand'], ['device', 'Device Center', 'wifi'], ['library', 'Spell Library', 'book'], ['create', 'Create / Calibrate', 'plus'], ['history', 'History', 'clock'], ['settings', 'Settings', 'gear']],

  async start() {
    document.getElementById('nav').innerHTML = this.NAV.map(([k, l, i]) => `<a href="#/${k}" data-k="${k}">${icon(i)}${l}</a>`).join('');
    try { this.state.settings = await this.get('/settings'); } catch (e) { this.toast(e.message, 'bad'); }
    this.on('status', st => { this.state.status = st; if (st.settings) this.state.settings = st.settings; this.sidefoot(); });
    this.on('spell', m => { if (this.current !== 'studio') { this.toast(`✨ ${m.spell.name} (${Math.round(m.confidence * 100)}%)${m.test ? ' — test' : ''}`, 'ok'); this.sound('cast'); } });
    WS.connect();
    addEventListener('hashchange', () => this.route()); this.route();
  },

  sidefoot() {
    const d = this.state.status?.device; if (!d) return;
    document.getElementById('sidefoot').innerHTML = `<div class="small muted" style="margin-bottom:6px">HyperIMU</div>${this.stateBadge(d)}<div class="small muted" style="margin-top:8px">${d.rate_hz ?? 0} samples/s</div>`;
  },

  async route() {
    const k = (location.hash.replace('#/', '') || 'dashboard').split('?')[0];
    const key = this.views[k] ? k : 'dashboard';
    if (this.view?.unmount) this.view.unmount();
    this.current = key; this.view = this.views[key];
    document.querySelectorAll('#nav a').forEach(a => a.classList.toggle('active', a.dataset.k === key));
    const el = document.getElementById('view'); el.innerHTML = '';
    await this.view.mount(el, new URLSearchParams(location.hash.split('?')[1] || ''));
  },
  go(k) { location.hash = '#/' + k; }
};

/* ---------------- Dashboard ---------------- */
App.views.dashboard = {
  async mount(el) {
    el.innerHTML = `<div class="page-h"><div><h1>Dashboard</h1><div class="muted">Everything below comes from the live backend.</div></div><a class="btn primary" href="#/studio">${icon('wand')} Open Magic Studio</a></div>
      <div class="grid g4" id="stats">${'<div class="glass stat"><div class="skeleton" style="height:56px"></div></div>'.repeat(4)}</div>
      <div class="grid g2" style="margin-top:16px"><div class="glass card"><h3>Recent activity</h3><div id="recent"><div class="skeleton" style="height:120px"></div></div></div>
      <div class="grid" style="align-content:start"><div class="glass card"><h3>Favorite spells</h3><div id="fav"></div></div>
      <div class="glass card"><h3>Quick start</h3><ol class="small muted" style="padding-left:18px;line-height:1.9">
        <li>Open <a href="#/device">Device Center</a> and start the server.</li><li>In HyperIMU enter the shown IP + port and start streaming.</li>
        <li>Wait for “Receiving Sensor Data”, then calibrate (lay phone still).</li><li>In <a href="#/library">Spell Library</a> record samples for a spell.</li><li>Open Studio, press Start Tracking, cast!</li></ol></div></div></div>`;
    try {
      const s = await App.get('/stats'); const d = s.device;
      const card = (v, l) => `<div class="glass gborder stat"><span>${l}</span><b>${v}</b></div>`;
      el.querySelector('#stats').innerHTML = card(s.total_spells, 'Available spells') + card(s.custom_spells, 'Custom spells') + card(s.calibrated_spells, 'Spells with trained gestures') + card(s.recognized, 'Recognized gestures') +
        card(s.sessions, 'Recognition sessions') + card(s.avg_confidence == null ? '—' : Math.round(s.avg_confidence * 100) + '%', 'Avg. confidence') + `<div class="glass gborder stat"><span>Sensor status</span><div style="margin-top:8px">${App.stateBadge(d)}</div></div>` + card(d.rate_hz ?? 0, 'Samples / second');
      el.querySelector('#recent').innerHTML = s.recent.length ? `<table><tr><th>Spell</th><th>Conf.</th><th>When</th></tr>${s.recent.map(r => `<tr><td>${esc(r.spell_name)}</td><td>${Math.round(r.confidence * 100)}%</td><td class="muted small">${fmtTime(r.ts)}</td></tr>`).join('')}</table>` : '<div class="empty">No spells cast yet.</div>';
      el.querySelector('#fav').innerHTML = s.favorites.length ? s.favorites.map(f => `<div class="kv"><span>${esc(f.spell_name)}</span><b>${f.n}×</b></div>`).join('') : '<div class="empty small">Cast some spells first.</div>';
    } catch (e) { el.querySelector('#stats').innerHTML = `<div class="errbox" style="grid-column:1/-1">${esc(e.message)}</div>`; }
  }
};

/* ---------------- History ---------------- */
App.views.history = {
  async mount(el) {
    el.innerHTML = `<div class="page-h"><div><h1>Spell History</h1><div class="muted">Only recognised spells are stored — raw sensor data is not saved.</div></div>
      <div class="row"><a class="btn" href="/api/imu/export" download>Export recent sensor data (CSV)</a><button class="btn danger" id="clr">${icon('trash')} Clear history</button></div></div><div class="glass card" id="tbl"><div class="skeleton" style="height:160px"></div></div>`;
    const load = async () => {
      const h = await App.get('/history?limit=200');
      el.querySelector('#tbl').innerHTML = h.length ? `<table><tr><th>Spell</th><th>Gesture</th><th>Confidence</th><th>Duration</th><th>Recognizer</th><th>Session</th><th>Time</th></tr>${h.map(r =>
        `<tr><td><b>${esc(r.spell_name)}</b></td><td>${esc(r.gesture_name)}</td><td>${Math.round(r.confidence * 100)}%</td><td>${r.duration.toFixed(2)}s</td><td>${esc(r.recognizer)}</td><td class="mono small muted">${esc(r.session_id)}</td><td class="small muted">${fmtTime(r.ts)}</td></tr>`).join('')}</table>` : '<div class="empty">No recognised spells yet.</div>';
    };
    el.querySelector('#clr').onclick = async () => { if (confirm('Clear all spell history?')) { await App.run(() => App.del('/history'), 'History cleared'); load(); } };
    load().catch(e => el.querySelector('#tbl').innerHTML = `<div class="errbox">${esc(e.message)}</div>`);
  }
};

/* ---------------- Settings ---------------- */
const SETTINGS_SCHEMA = [
  ['HyperIMU', [['protocol', 'Protocol', 'select', ['UDP', 'TCP', 'JSON']], ['port', 'Server port (1024–65535)', 'number'], ['connection_timeout', 'No-data timeout (s)', 'number', { step: .5 }], ['sample_rate_hint', 'Sampling rate set in HyperIMU (Hz, informational)', 'number'], ['gyro_unit', 'Gyroscope unit reported by phone', 'select', ['rad/s', 'deg/s']]]],
  ['Motion', [['sensitivity', 'Motion sensitivity', 'range', { min: .2, max: 3, step: .1 }], ['smoothing', 'Smoothing', 'range', { min: 0, max: 1, step: .05 }], ['min_motion_threshold', 'Minimum movement threshold', 'range', { min: .2, max: 6, step: .1 }], ['min_duration', 'Min gesture duration (s)', 'number', { step: .05 }], ['max_duration', 'Max gesture duration (s)', 'number', { step: .1 }], ['trail_duration', 'Trail duration (s)', 'range', { min: .5, max: 8, step: .5 }],
    ['trail_x_axis', 'Trail horizontal ← gyro axis', 'select', ['gx', 'gy', 'gz']], ['trail_y_axis', 'Trail vertical ← gyro axis', 'select', ['gx', 'gy', 'gz']], ['invert_x', 'Invert horizontal', 'check'], ['invert_y', 'Invert vertical', 'check']]],
  ['Recognition', [['recognizer', 'Recognizer', 'select', ['dtw', 'ml', 'ensemble']], ['confidence_threshold', 'Confidence threshold', 'range', { min: .2, max: .95, step: .01 }], ['dtw_sensitivity', 'DTW tolerance (higher = more permissive)', 'range', { min: .3, max: 3, step: .1 }], ['cooldown', 'Cooldown (s)', 'number', { step: .1 }], ['min_samples', 'Minimum samples per spell', 'number']]],
  ['Visual', [['trail_color', 'Trail color', 'color'], ['trail_width', 'Trail thickness', 'range', { min: 1, max: 16, step: 1 }], ['glow_intensity', 'Glow intensity', 'range', { min: 0, max: 1, step: .05 }], ['particle_quality', 'Particle quality', 'select', ['low', 'medium', 'high']], ['animation_quality', 'Animation quality', 'select', ['low', 'medium', 'high']]]],
  ['Audio', [['sound_enabled', 'Enable sound', 'check'], ['volume', 'Volume', 'range', { min: 0, max: 1, step: .05 }]]]
];
App.views.settings = {
  mount(el) {
    const S = App.state.settings;
    const fld = ([k, l, t, o]) => {
      const v = S[k]; let inp;
      if (t === 'select') inp = `<select data-k="${k}">${o.map(x => `<option ${x === v ? 'selected' : ''}>${x}</option>`).join('')}</select>`;
      else if (t === 'check') inp = `<label class="switch"><input type="checkbox" data-k="${k}" ${v ? 'checked' : ''}><i></i></label>`;
      else if (t === 'range') inp = `<input type="range" data-k="${k}" min="${o.min}" max="${o.max}" step="${o.step}" value="${v}"><span class="small muted" data-v="${k}">${v}</span>`;
      else inp = `<input type="${t}" data-k="${k}" value="${v}" ${o?.step ? `step="${o.step}"` : ''}>`;
      return `<div class="field"><label class="f">${l}</label>${inp}</div>`;
    };
    el.innerHTML = `<div class="page-h"><div><h1>Settings</h1><div class="muted">Saved to the local SQLite database.</div></div><button class="btn primary" id="save">Save settings</button></div>
      <div class="grid g2">${SETTINGS_SCHEMA.map(([g, f]) => `<div class="glass card"><h3>${g}</h3>${f.map(fld).join('')}${g === 'HyperIMU' ? '<div class="small muted">Sensor layout, timestamp/MAC and terminator options live in Device Center.</div>' : ''}</div>`).join('')}</div>`;
    el.querySelectorAll('input[type=range]').forEach(r => r.oninput = () => el.querySelector(`[data-v=${r.dataset.k}]`).textContent = r.value);
    el.querySelector('#save').onclick = async () => {
      const patch = {};
      el.querySelectorAll('[data-k]').forEach(i => { const k = i.dataset.k; const t = i.type;
        patch[k] = t === 'checkbox' ? i.checked : (t === 'number' || t === 'range') ? Number(i.value) : i.value; });
      const r = await App.run(() => App.put('/settings', patch), 'Settings saved'); if (r) App.state.settings = r;
    };
  }
};
