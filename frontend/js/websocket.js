/* WebSocket client with auto-reconnect. Re-emits server messages on App's event bus. */
const WS = {
  sock: null, retry: 1000,
  connect() {
    const url = (location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host + '/ws';
    const s = this.sock = new WebSocket(url);
    s.onopen = () => { this.retry = 1000; App.emit('ws', true); this.ping = setInterval(() => s.readyState === 1 && s.send('ping'), 15000); };
    s.onmessage = e => { try { const m = JSON.parse(e.data); App.emit(m.type, m); } catch (err) { console.error(err); } };
    s.onclose = () => { clearInterval(this.ping); App.emit('ws', false); setTimeout(() => this.connect(), this.retry); this.retry = Math.min(this.retry * 1.6, 8000); };
    s.onerror = () => s.close();
  }
};
