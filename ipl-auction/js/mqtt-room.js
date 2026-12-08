/*
 * Private rooms on any static host (GitHub Pages, a custom domain).
 *
 * Gives the game the same small interface as claude.ai's `room` capability
 * (presence, peers, onPeers, onConnection, connected, leave), carried over a
 * public MQTT broker on WebSockets. Each player publishes ONE retained message
 * on their own topic (their presence); everyone subscribes to the room's topics.
 * A last-will message clears a player who drops off, and a heartbeat hides
 * anyone silent for over a minute.
 *
 * Brokers are tried in order. To use your own (recommended for heavy use),
 * set window.IPL_ROOM_BROKERS = ['wss://your-broker/mqtt'] before this file,
 * or add ?broker=wss://... to the page address for testing.
 */
(function (root) {
  const DEFAULT_BROKERS = [
    'wss://broker.hivemq.com:8884/mqtt',
    'wss://broker.emqx.io:8084/mqtt',
    'wss://test.mosquitto.org:8081/mqtt',
  ];
  const PREFIX = 'thesportzine/ipl27-mock/v1/';
  const HEARTBEAT_MS = 20000;
  const STALE_MS = 65000;
  const MAX_BYTES = 8192;

  let libPromise = null;
  function loadLib() {
    if (root.mqtt) return Promise.resolve(root.mqtt);
    if (libPromise) return libPromise;
    libPromise = new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = 'js/vendor/mqtt.min.js';
      s.async = true;
      s.onload = () => (root.mqtt ? resolve(root.mqtt) : reject(new Error('mqtt library missing')));
      s.onerror = () => { libPromise = null; reject(new Error('could not load mqtt library')); };
      document.head.appendChild(s);
    });
    return libPromise;
  }

  function brokers() {
    try {
      const q = new URLSearchParams(location.search).get('broker');
      if (q && /^wss?:\/\//.test(q)) return [q];
    } catch {}
    return Array.isArray(root.IPL_ROOM_BROKERS) && root.IPL_ROOM_BROKERS.length ? root.IPL_ROOM_BROKERS : DEFAULT_BROKERS;
  }

  const rid = n => Array.from(crypto.getRandomValues(new Uint8Array(n)), b => 'abcdefghijkmnpqrstuvwxyz23456789'[b % 32]).join('');

  function connectOne(mqtt, url, opts) {
    return new Promise((resolve, reject) => {
      const client = mqtt.connect(url, opts);
      const t = setTimeout(() => { client.end(true); reject(new Error('timeout')); }, 7000);
      client.once('connect', () => { clearTimeout(t); resolve(client); });
      client.once('error', e => { clearTimeout(t); client.end(true); reject(e); });
    });
  }

  async function join(name) {
    const mqtt = await loadLib();
    const me = rid(12);
    const base = PREFIX + String(name).toLowerCase().replace(/[^a-z0-9_.-]/g, '') + '/';
    const myTopic = base + 'p/' + me;
    const opts = {
      clientId: 'ipl27_' + me,
      clean: true,
      keepalive: 30,
      reconnectPeriod: 2000,
      connectTimeout: 7000,
      will: { topic: myTopic, payload: '', retain: true, qos: 1 },
    };
    let client = null, lastErr = null, usedUrl = '';
    for (const url of brokers()) {
      try { client = await connectOne(mqtt, url, opts); usedUrl = url; break; }
      catch (e) { lastErr = e; }
    }
    if (!client) { const e = new Error('no room server reachable'); e.code = 'upstream_error'; e.cause = lastErr; throw e; }

    let mine = {};
    let mineStamp = Date.now();
    const others = new Map(); // peer -> { presence, updatedAt, seen }
    const peerSubs = new Set();
    const connSubs = new Set();
    let snapshot = Object.freeze([]);
    let pending = { joined: [], left: [], updated: [] };
    let raf = 0;
    let lastPub = 0, pubTimer = 0;
    let closed = false;

    const asPeer = (peer, presence, updatedAt, isMe) => Object.freeze({
      peer, by: null, isMe, sameTab: isMe, kind: 'viewer', guest: false, presence, updatedAt,
    });
    function rebuild() {
      const now = Date.now();
      const list = [asPeer(me, Object.freeze({ ...mine }), mineStamp, true)];
      for (const [peer, o] of others) if (now - o.seen < STALE_MS) list.push(asPeer(peer, o.presence, o.updatedAt, false));
      snapshot = Object.freeze(list);
    }
    function deliver() {
      raf = 0;
      rebuild();
      const change = { peers: snapshot, joined: pending.joined, left: pending.left, updated: pending.updated };
      pending = { joined: [], left: [], updated: [] };
      peerSubs.forEach(fn => { try { fn(change); } catch (e) { console.error(e); } });
    }
    const queue = () => { if (!raf) raf = setTimeout(deliver, 16); };

    function publishNow() {
      lastPub = Date.now();
      pubTimer = 0;
      if (closed) return;
      const body = JSON.stringify({ ...mine, _hb: Date.now() });
      client.publish(myTopic, body, { retain: true, qos: 0 });
    }
    function schedulePublish() {
      const wait = Math.max(0, 120 - (Date.now() - lastPub)); // at most ~8 a second
      if (!pubTimer) pubTimer = setTimeout(publishNow, wait);
    }

    client.on('message', (topic, buf) => {
      if (!topic.startsWith(base + 'p/')) return;
      const peer = topic.slice(base.length + 2);
      if (!peer || peer === me) return;
      if (!buf || !buf.length) {
        if (others.delete(peer)) { pending.left.push({ peer }); queue(); }
        return;
      }
      if (buf.length > MAX_BYTES) return;
      let data;
      try { data = JSON.parse(new TextDecoder().decode(buf)); } catch { return; }
      if (!data || typeof data !== 'object' || Array.isArray(data)) return;
      const hb = typeof data._hb === 'number' ? data._hb : Date.now();
      delete data._hb;
      // A retained message from a player long gone (no heartbeat since) is ignored.
      if (Date.now() - hb > STALE_MS * 2) return;
      const known = others.has(peer);
      others.set(peer, { presence: Object.freeze(data), updatedAt: Date.now(), seen: Date.now() });
      (known ? pending.updated : pending.joined).push({ peer });
      queue();
    });
    client.on('connect', () => { connSubs.forEach(fn => fn(true)); publishNow(); });
    client.on('close', () => connSubs.forEach(fn => fn(false)));
    client.on('offline', () => connSubs.forEach(fn => fn(false)));

    await new Promise((resolve, reject) => client.subscribe(base + 'p/+', { qos: 0 }, e => (e ? reject(e) : resolve())));

    // Heartbeat: keep my presence fresh, and drop anyone who went quiet.
    const hb = setInterval(() => {
      if (closed) return;
      publishNow();
      const now = Date.now();
      for (const [peer, o] of others) if (now - o.seen > STALE_MS) { others.delete(peer); pending.left.push({ peer }); }
      queue();
    }, HEARTBEAT_MS);
    // Others' heartbeats refresh `seen` through the message handler above.

    const api = {
      name, transport: 'mqtt', server: usedUrl.replace(/^wss?:\/\//, '').replace(/[:/].*$/, ''),
      presence(patch) {
        if (closed) return Promise.reject({ code: 'invalid_argument', message: 'room left' });
        for (const [k, v] of Object.entries(patch || {})) { if (v === null) delete mine[k]; else mine[k] = v; }
        if (JSON.stringify(mine).length > MAX_BYTES - 64) return Promise.reject({ code: 'invalid_argument', message: 'presence too large' });
        mineStamp = Date.now();
        schedulePublish();
        queue();
        return Promise.resolve();
      },
      peers() { return snapshot; },
      onPeers(fn) {
        peerSubs.add(fn);
        setTimeout(() => { rebuild(); fn({ peers: snapshot, joined: snapshot, left: [], updated: [] }); }, 0);
        return () => peerSubs.delete(fn);
      },
      connected() { return !!client.connected; },
      onConnection(fn) { connSubs.add(fn); setTimeout(() => fn(!!client.connected), 0); return () => connSubs.delete(fn); },
      emit() { return Promise.reject({ code: 'not_permitted', message: 'events are not used here' }); },
      on() { return () => {}; },
      async leave() {
        if (closed) return;
        closed = true;
        clearInterval(hb); clearTimeout(pubTimer);
        await new Promise(res => client.publish(myTopic, '', { retain: true, qos: 1 }, () => res()));
        client.end(false);
        peerSubs.clear(); connSubs.clear();
      },
    };
    // Phones drop sockets while locked. On waking or regaining the network,
    // reconnect at once instead of waiting for the keep-alive to notice.
    let lastWake = 0;
    const wake = () => {
      if (closed || document.hidden || Date.now() - lastWake < 3000) return;
      lastWake = Date.now();
      if (!client.connected) { try { client.reconnect(); } catch {} }
      else {
        // The socket may look open but be dead: a quick publish; if no answer comes, force a new connection.
        let answered = false;
        client.publish(myTopic, JSON.stringify({ ...mine, _hb: Date.now() }), { retain: true, qos: 1 }, () => { answered = true; });
        setTimeout(() => { if (!answered && !closed) { try { client.end(true, {}, () => client.reconnect()); } catch {} } }, 4000);
      }
    };
    document.addEventListener('visibilitychange', wake);
    window.addEventListener('online', wake);
    window.addEventListener('focus', wake);
    window.addEventListener('pagehide', () => { if (!closed) { try { client.publish(myTopic, '', { retain: true, qos: 0 }); } catch {} } });
    rebuild();
    return api;
  }

  root.MqttRoom = { join, brokers, load: loadLib };
})(window);
