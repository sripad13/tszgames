/*
 * Private rooms on any static host (GitHub Pages, a custom domain).
 *
 * Gives the game the same small interface as claude.ai's `room` capability
 * (presence, peers, onPeers, onConnection, connected, leave), carried over a
 * public MQTT broker on secure WebSockets.
 *
 * Deliberately uses only the plainest MQTT: ONE topic per room (no wildcards,
 * no retained messages, which public brokers often restrict). Everyone
 * publishes their whole state on that topic when it changes and every 3 s;
 * newcomers are answered at once; anyone silent for 12 s counts as gone.
 *
 * A broker only counts as working once our own test message comes back
 * through it. The host's working broker is written into the room code's first
 * character, so everyone in a room uses the same broker.
 *
 * Use your own broker by setting window.BATTLESHIPS_ROOM_BROKERS = ['wss://.../mqtt']
 * before this file, or ?broker=wss://a,wss://b in the page address for testing.
 */
(function (root) {
  const DEFAULT_BROKERS = [
    'wss://broker.hivemq.com:8884/mqtt',
    'wss://broker.emqx.io:8084/mqtt',
    'wss://test.mosquitto.org:8081/mqtt',
  ];
  const PREFIX = 'thesportzine/battleships/v1/';
  const BEAT_MS = 3000;
  const GONE_MS = 12000;
  const MAX_BYTES = 8192;

  let libPromise = null;
  function loadLib() {
    if (root.mqtt) return Promise.resolve(root.mqtt);
    if (libPromise) return libPromise;
    libPromise = new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = '/shared/vendor/mqtt.min.js';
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
      if (q) { const list = q.split(',').filter(u => /^wss?:\/\//.test(u)); if (list.length) return list; }
    } catch {}
    return Array.isArray(root.BATTLESHIPS_ROOM_BROKERS) && root.BATTLESHIPS_ROOM_BROKERS.length ? root.BATTLESHIPS_ROOM_BROKERS : DEFAULT_BROKERS;
  }

  const rid = n => Array.from(crypto.getRandomValues(new Uint8Array(n)), b => 'abcdefghijkmnpqrstuvwxyz23456789'[b % 32]).join('');
  const enc = new TextEncoder(), dec = new TextDecoder();

  // Connect, subscribe to a private probe topic, and wait for our own message to come back.
  function tryBroker(mqtt, url, me) {
    return new Promise((resolve, reject) => {
      const client = mqtt.connect(url, {
        clientId: 'battleships_' + me + '_' + rid(4), clean: true, keepalive: 30,
        reconnectPeriod: 2000, connectTimeout: 7000,
      });
      const probe = PREFIX + 'probe/' + me;
      const nonce = rid(10);
      let done = false;
      const onMsg = (topic, buf) => {
        if (topic === probe && dec.decode(buf) === nonce && !done) {
          done = true; clearTimeout(t);
          client.removeListener('message', onMsg);
          client.unsubscribe(probe);
          resolve(client);
        }
      };
      const fail = e => { if (done) return; done = true; clearTimeout(t); client.removeListener('message', onMsg); client.end(true); reject(e); };
      const t = setTimeout(() => fail(new Error('no echo from ' + url)), 9000);
      client.once('error', fail);
      client.once('connect', () => {
        client.subscribe(probe, { qos: 0 }, (err, granted) => {
          if (err || !granted || !granted.length || granted[0].qos > 2) return fail(err || new Error('subscribe refused'));
          client.publish(probe, nonce, { qos: 0 });
        });
      });
      client.on('message', onMsg);
    });
  }

  // Open a working connection. With `index`, use only that broker (the room's).
  async function open(opts = {}) {
    const mqtt = await loadLib();
    const list = brokers();
    const me = rid(12);
    const order = typeof opts.index === 'number' ? [opts.index % list.length] : list.map((_, i) => i);
    let lastErr = null;
    for (const i of order) {
      for (let attempt = 0; attempt < (order.length === 1 ? 3 : 1); attempt++) {
        try {
          const client = await tryBroker(mqtt, list[i], me);
          return {
            index: i, count: list.length,
            server: list[i].replace(/^wss?:\/\//, '').replace(/[:/].*$/, ''),
            room: name => makeRoom(client, me, name, list[i]),
            close: () => client.end(true),
          };
        } catch (e) { lastErr = e; }
      }
    }
    const e = new Error('no room server reachable'); e.code = 'upstream_error'; e.cause = lastErr;
    throw e;
  }

  function makeRoom(client, me, name, url) {
    const topic = PREFIX + String(name).toLowerCase().replace(/[^a-z0-9_.-]/g, '') + '/bus';
    let mine = {}, mineJson = '{}', mineStamp = Date.now();
    const others = new Map(); // peer -> { presence, json, updatedAt, seen }
    const peerSubs = new Set(), connSubs = new Set();
    let snapshot = Object.freeze([]);
    let pending = { joined: [], left: [], updated: [] };
    let flushTimer = 0, pubTimer = 0, lastPub = 0, closed = false;

    const asPeer = (peer, presence, updatedAt, isMe) => Object.freeze({ peer, by: null, isMe, sameTab: isMe, kind: 'viewer', guest: false, presence, updatedAt });
    function rebuild() {
      const list = [asPeer(me, Object.freeze({ ...mine }), mineStamp, true)];
      for (const [peer, o] of others) list.push(asPeer(peer, o.presence, o.updatedAt, false));
      snapshot = Object.freeze(list);
    }
    function flush() {
      flushTimer = 0;
      rebuild();
      const change = { peers: snapshot, joined: pending.joined, left: pending.left, updated: pending.updated };
      pending = { joined: [], left: [], updated: [] };
      peerSubs.forEach(fn => { try { fn(change); } catch (e) { console.error(e); } });
    }
    const queue = () => { if (!flushTimer) flushTimer = setTimeout(flush, 16); };

    function send(kind) {
      if (closed && kind !== 'bye') return;
      lastPub = Date.now(); clearTimeout(pubTimer); pubTimer = 0;
      const body = kind === 'bye' ? { p: me, k: 'bye' } : { p: me, k: 'state', d: mine };
      try { client.publish(topic, JSON.stringify(body), { qos: 0 }); } catch {}
    }
    function soon() { // at most ~8 messages a second
      if (pubTimer) return;
      pubTimer = setTimeout(() => send('state'), Math.max(0, 120 - (Date.now() - lastPub)));
    }

    function onMessage(t, buf) {
      if (t !== topic || !buf || buf.length > MAX_BYTES) return;
      let m;
      try { m = JSON.parse(dec.decode(buf)); } catch { return; }
      if (!m || typeof m.p !== 'string' || m.p === me || m.p.length > 40) return;
      if (m.k === 'bye') {
        if (others.delete(m.p)) { pending.left.push({ peer: m.p }); queue(); }
        return;
      }
      if (m.k !== 'state' || !m.d || typeof m.d !== 'object' || Array.isArray(m.d)) return;
      const json = JSON.stringify(m.d);
      const prev = others.get(m.p);
      if (!prev) {
        others.set(m.p, { presence: Object.freeze(m.d), json, updatedAt: Date.now(), seen: Date.now() });
        pending.joined.push({ peer: m.p }); queue();
        soon(); // say hello back so the newcomer sees us straight away
      } else {
        prev.seen = Date.now();
        if (prev.json !== json) {
          others.set(m.p, { presence: Object.freeze(m.d), json, updatedAt: Date.now(), seen: Date.now() });
          pending.updated.push({ peer: m.p }); queue();
        }
      }
    }
    client.on('message', onMessage);
    const onConnect = () => { connSubs.forEach(fn => fn(true)); client.subscribe(topic, { qos: 0 }); send('state'); };
    const onDown = () => connSubs.forEach(fn => fn(false));
    client.on('connect', onConnect);
    client.on('close', onDown);
    client.on('offline', onDown);
    client.subscribe(topic, { qos: 0 });

    // Heartbeat, and drop anyone who has gone quiet.
    const beat = setInterval(() => {
      if (closed) return;
      send('state');
      const now = Date.now();
      for (const [peer, o] of others) if (now - o.seen > GONE_MS) { others.delete(peer); pending.left.push({ peer }); }
      if (pending.left.length) queue();
    }, BEAT_MS);

    // Phones drop sockets while locked: on waking or regaining the network, reconnect at once.
    let lastWake = 0;
    const wake = () => {
      if (closed || document.hidden || Date.now() - lastWake < 3000) return;
      lastWake = Date.now();
      if (!client.connected) { try { client.reconnect(); } catch {} return; }
      let answered = false;
      client.publish(topic, JSON.stringify({ p: me, k: 'state', d: mine }), { qos: 1 }, () => { answered = true; });
      setTimeout(() => { if (!answered && !closed) { try { client.end(true, {}, () => client.reconnect()); } catch {} } }, 4000);
    };
    document.addEventListener('visibilitychange', wake);
    window.addEventListener('online', wake);
    window.addEventListener('focus', wake);
    const bye = () => { if (!closed) send('bye'); };
    window.addEventListener('pagehide', bye);

    rebuild();
    return {
      name, transport: 'mqtt', server: url.replace(/^wss?:\/\//, '').replace(/[:/].*$/, ''),
      presence(patch) {
        if (closed) return Promise.reject({ code: 'invalid_argument', message: 'room left' });
        const next = { ...mine };
        for (const [k, v] of Object.entries(patch || {})) { if (v === null) delete next[k]; else next[k] = v; }
        const json = JSON.stringify(next);
        if (enc.encode(json).length > MAX_BYTES - 200) return Promise.reject({ code: 'invalid_argument', message: 'presence too large' });
        mine = next; mineStamp = Date.now();
        if (json !== mineJson) { mineJson = json; soon(); }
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
        send('bye');
        closed = true;
        clearInterval(beat); clearTimeout(pubTimer); clearTimeout(flushTimer);
        client.removeListener('message', onMessage);
        client.removeListener('connect', onConnect);
        document.removeEventListener('visibilitychange', wake);
        window.removeEventListener('online', wake);
        window.removeEventListener('focus', wake);
        window.removeEventListener('pagehide', bye);
        await new Promise(res => setTimeout(res, 150));
        client.end(false);
        peerSubs.clear(); connSubs.clear();
      },
    };
  }

  root.MqttRoom = { open, brokers, load: loadLib };
})(window);
