/*
 * Auction engine. No DOM here, so it can be simulated in Node.
 * Money is in ₹ lakh throughout (100 lakh = 1 crore).
 */
(function (root) {
  const SQUAD_MIN = 18;
  const SQUAD_MAX = 25;
  const OS_MAX = 8;
  const RESERVE_PER_SLOT = 30;
  const OS_SALARY_CAP = 1800; // mini-auction: overseas salary capped at ₹18 Cr
  const TARGET = { BAT: 6, WK: 3, AR: 6, PACE: 7, SPIN: 3 };

  function increment(bid) {
    if (bid < 100) return 5;
    if (bid < 200) return 10;
    if (bid < 500) return 20;
    return 25;
  }

  function mulberry(seed) {
    let a = seed >>> 0;
    return function () {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function create(data) {
    const byId = Object.fromEntries(data.players.map(p => [p.id, p]));
    const hash = data.hash;

    function newGame(opts = {}) {
      const seed = opts.seed ?? Math.floor(Math.random() * 1e9);
      const rand = mulberry(seed);
      let queue = data.players.map(p => p.id);
      if (opts.shuffle !== false) {
        // Shuffle players inside each set (as the real auction draws them), keep the set order.
        const groups = {};
        queue.forEach(id => (groups[byId[id].set] ||= []).push(id));
        queue = data.sets.flatMap(s => {
          const g = groups[s].slice();
          for (let i = g.length - 1; i > 0; i--) {
            const j = Math.floor(rand() * (i + 1));
            [g[i], g[j]] = [g[j], g[i]];
          }
          return g;
        });
      }
      const teams = {};
      for (const t of data.teams) {
        teams[t.id] = {
          id: t.id,
          purse: t.purse,
          startPurse: t.purse,
          retained: data.retained[t.id].map(r => ({ ...r })),
          bought: [],
          aggression: 0.85 + rand() * 0.3,
        };
      }
      return {
        v: 1,
        seed,
        humans: opts.humans || [],
        proxyTeam: opts.proxyTeam || (opts.humans || [])[0] || null, // whose max bids the game places
        phase: 'live', // live | accelerated | done
        queue,
        idx: 0,
        teams,
        results: {},
        log: [],
        starred: {}, // pid -> max bid in lakh (0 = just starred)
        sitOutSet: null,
        lot: null,
        createdAt: Date.now(),
      };
    }

    // ---------- squad helpers ----------
    function count(state, teamId) {
      const t = state.teams[teamId];
      return t.retained.length + t.bought.length;
    }
    function overseasCount(state, teamId) {
      const t = state.teams[teamId];
      return t.retained.filter(r => r.overseas).length + t.bought.filter(b => byId[b.pid].overseas).length;
    }
    function roleCounts(state, teamId) {
      const t = state.teams[teamId];
      const c = { BAT: 0, WK: 0, AR: 0, PACE: 0, SPIN: 0 };
      t.retained.forEach(r => c[r.role]++);
      t.bought.forEach(b => c[byId[b.pid].role]++);
      return c;
    }
    // The most a team can bid on the current player and still afford ₹30 L for every slot up to 18.
    function maxBid(state, teamId) {
      const after = count(state, teamId) + 1;
      return state.teams[teamId].purse - RESERVE_PER_SLOT * Math.max(0, SQUAD_MIN - after);
    }
    function eligible(state, teamId, player) {
      if (count(state, teamId) >= SQUAD_MAX) return 'Squad full (25)';
      if (player.overseas && overseasCount(state, teamId) >= OS_MAX) return 'Overseas limit (8)';
      return null;
    }
    function canBid(state, teamId, amount) {
      const p = byId[state.lot.pid];
      return !eligible(state, teamId, p) && maxBid(state, teamId) >= amount;
    }

    // ---------- computer valuation ----------
    function fairValue(p) {
      const r = p.rating;
      if (r <= 48) return p.base;
      return Math.round(p.base + 2300 * Math.pow((r - 48) / 47, 2.3));
    }

    function aiValuation(state, teamId, p) {
      if (eligible(state, teamId, p)) return 0;
      const t = state.teams[teamId];
      const size = count(state, teamId);
      const open = SQUAD_MAX - size;
      const progress = state.idx / Math.max(1, state.queue.length);
      const accel = state.phase === 'accelerated';
      const roles = roleCounts(state, teamId);
      const need = TARGET[p.role] - roles[p.role];
      const needBonus = need > 0 ? Math.min(need, 3) * 3 : -6;
      const urgent = size < SQUAD_MIN;

      // Is this player good enough for one of the team's few open slots?
      const noise = hash(state.seed + teamId + p.id);
      const threshold = (urgent ? 50 : 80) - 1.6 * open - 22 * progress - (accel ? 10 : 0);
      if (p.rating + needBonus + noise * 14 < threshold) return 0;

      // Keep money for the rest of the shopping list.
      const share = open <= 1 ? 1 : Math.min(0.92, Math.max(0.12, 0.2 + (p.rating - 55) / 45));
      const budget = Math.min(maxBid(state, teamId), t.purse * share);

      const wobble = 0.7 + hash(teamId + p.id + state.seed) * 0.65;
      const needMult = need > 0 ? 1 + 0.08 * Math.min(need, 3) : 0.8;
      let v = fairValue(p) * wobble * needMult * t.aggression;
      if (accel) v *= 0.75;
      v = Math.min(v, budget);
      return v >= p.base ? Math.floor(v) : 0;
    }

    // ---------- lot flow ----------
    function startLot(state) {
      if (state.phase === 'recall') return { type: 'recall' };
      if (state.idx >= state.queue.length) return endPhase(state);
      const pid = state.queue[state.idx];
      const p = byId[pid];
      const vals = {};
      for (const t of data.teams) {
        if (!state.humans.includes(t.id)) vals[t.id] = aiValuation(state, t.id, p);
      }
      const passed = state.humans.filter(h => state.sitOutSet === p.set || !!eligible(state, h, p));
      state.lot = { pid, bid: 0, leader: null, history: [], passed, idle: 0, vals };
      return { type: 'lot', pid };
    }

    // Final round: teams name the unsold players they want called again.
    function aiNominations(state) {
      const unsold = state.queue.filter(id => state.results[id]?.status === 'unsold');
      const picks = {};
      for (const t of data.teams) {
        if (state.humans.includes(t.id)) continue;
        const open = SQUAD_MAX - count(state, t.id);
        if (open <= 0 || state.teams[t.id].purse < 30) continue;
        const roles = roleCounts(state, t.id);
        const ranked = unsold.map(id => byId[id])
          .filter(p => !eligible(state, t.id, p) && p.base <= maxBid(state, t.id))
          .map(p => ({ p, s: p.rating + (TARGET[p.role] - roles[p.role] > 0 ? 6 : -4) + hash(state.seed + t.id + p.id + 'n') * 8 }))
          .sort((a, b) => b.s - a.s)
          .slice(0, Math.min(3, open));
        ranked.forEach(({ p }) => { (picks[p.id] ||= []).push(t.id); });
      }
      return picks; // pid -> [teams that asked]
    }

    function startAccelerated(state, extra = []) {
      const unsold = state.queue.filter(id => state.results[id]?.status === 'unsold');
      const want = new Set(Object.keys(state.recall?.ai || {}).concat(extra));
      const queue = unsold.filter(id => want.has(id));
      state.recall = null;
      state.accQueue = queue.slice();
      if (!queue.length) { state.phase = 'done'; state.lot = null; return { type: 'done' }; }
      state.phase = 'accelerated';
      state.queue = queue;
      state.idx = 0;
      state.sitOutSet = null;
      return startLot(state);
    }

    function endPhase(state) {
      if (state.phase === 'live') {
        const unsold = state.queue.filter(id => state.results[id]?.status === 'unsold');
        const anyRoom = data.teams.some(t => count(state, t.id) < SQUAD_MAX);
        if (unsold.length && anyRoom) {
          state.recall = { ai: aiNominations(state) };
          state.lot = null;
          if (state.humans.length) { state.phase = 'recall'; return { type: 'recall' }; }
          return startAccelerated(state, []);
        }
      }
      state.phase = 'done';
      state.lot = null;
      return { type: 'done' };
    }

    function nextAmount(state) {
      const lot = state.lot;
      return lot.leader ? lot.bid + increment(lot.bid) : byId[lot.pid].base;
    }

    function placeBid(state, teamId, auto) {
      const lot = state.lot;
      const amt = nextAmount(state);
      lot.bid = amt;
      lot.leader = teamId;
      lot.idle = 0;
      lot.history.push({ team: teamId, amt, auto: !!auto });
      return { type: 'bid', team: teamId, amt, auto: !!auto };
    }

    // Humans who could still bid right now.
    function activeHumans(state) {
      const lot = state.lot;
      const amt = nextAmount(state);
      return state.humans.filter(h => h !== lot.leader && !lot.passed.includes(h) && canBid(state, h, amt));
    }

    /*
     * One tick of the auctioneer.
     * mode 'timed': humans get a short clock (going once, twice, sold).
     * mode 'turn': when only humans could still bid, wait for them without a clock.
     */
    function step(state, rand = Math.random, mode = 'timed') {
      const lot = state.lot;
      if (!lot) return startLot(state);
      const amt = nextAmount(state);
      const p = byId[lot.pid];

      // Proxy bids: humans with a max bid set on a starred player.
      const proxy = state.humans.filter(h => {
        if (h !== (state.proxyTeam || state.humans[0])) return false;
        const max = state.starred[p.id];
        return max && max >= amt && h !== lot.leader && !lot.passed.includes(h) && canBid(state, h, amt);
      });

      const ai = Object.keys(lot.vals).filter(t => t !== lot.leader && lot.vals[t] >= amt && canBid(state, t, amt));
      const bidders = ai.concat(proxy);

      if (bidders.length && (mode === 'turn' || rand() < 0.85)) {
        // Teams with more headroom are keener.
        const weights = bidders.map(t => proxy.includes(t) ? 1 : 0.15 + (lot.vals[t] - amt) / lot.vals[t]);
        let r = rand() * weights.reduce((a, b) => a + b, 0);
        let pick = bidders[0];
        for (let i = 0; i < bidders.length; i++) { r -= weights[i]; if (r <= 0) { pick = bidders[i]; break; } }
        return placeBid(state, pick, proxy.includes(pick));
      }
      if (bidders.length) return { type: 'think' };

      if (mode === 'turn' && activeHumans(state).length) return { type: 'wait' };

      lot.idle++;
      if (lot.idle < 3 && (lot.leader || activeHumans(state).length)) {
        return { type: 'going', n: lot.idle };
      }
      return hammer(state);
    }

    function hammer(state) {
      const lot = state.lot;
      const p = byId[lot.pid];
      let ev;
      if (lot.leader) {
        const t = state.teams[lot.leader];
        t.purse -= lot.bid;
        t.bought.push({ pid: p.id, price: lot.bid, round: state.phase });
        state.results[p.id] = { status: 'sold', team: lot.leader, price: lot.bid, bids: lot.history.length };
        ev = { type: 'sold', pid: p.id, team: lot.leader, price: lot.bid };
      } else {
        state.results[p.id] = { status: 'unsold' };
        ev = { type: 'unsold', pid: p.id };
      }
      state.log.unshift({ pid: p.id, ...state.results[p.id], phase: state.phase });
      state.lot = null;
      state.idx++;
      if (state.sitOutSet && state.queue[state.idx] && byId[state.queue[state.idx]].set !== state.sitOutSet) {
        state.sitOutSet = null;
      }
      return ev;
    }

    function humanBid(state, teamId) {
      const lot = state.lot;
      if (!lot) return { error: 'No player on the block' };
      if (lot.leader === teamId) return { error: 'You already hold the highest bid' };
      const amt = nextAmount(state);
      const why = eligible(state, teamId, byId[lot.pid]);
      if (why) return { error: why };
      if (maxBid(state, teamId) < amt) return { error: 'Not enough purse (₹30 L kept per slot up to 18)' };
      lot.passed = lot.passed.filter(h => h !== teamId);
      return placeBid(state, teamId, false);
    }

    function humanPass(state, teamId) {
      const lot = state.lot;
      if (lot && !lot.passed.includes(teamId)) lot.passed.push(teamId);
    }

    // Resolve lots with no clock until `stop` says so (or the auction ends). Humans pass unless proxied.
    function fastForward(state, stop, limit = 100000) {
      const rand = Math.random;
      let n = 0;
      while (state.phase !== 'done' && n++ < limit) {
        if (!state.lot) {
          let ev = startLot(state);
          if (ev.type === 'recall') {
            if (stop && stop(state)) return;
            ev = startAccelerated(state, Object.keys(state.starred).filter(id => state.results[id]?.status === 'unsold'));
          }
          if (ev.type === 'done') break;
          if (stop && stop(state)) return;
          // Humans sit out, except where they set a max bid for this player.
          const pt = state.proxyTeam || state.humans[0];
          state.lot.passed = state.humans.filter(h => h !== pt || !state.starred[state.lot.pid]);
        }
        step(state, rand, 'turn');
      }
    }

    return {
      newGame, startLot, startAccelerated, aiNominations, step, humanBid, humanPass, hammer, fastForward,
      nextAmount, maxBid, mulberry, count, overseasCount, roleCounts, eligible, activeHumans, fairValue,
      byId, constants: { SQUAD_MIN, SQUAD_MAX, OS_MAX, RESERVE_PER_SLOT, OS_SALARY_CAP, TARGET },
    };
  }

  root.AuctionEngine = { create, increment };
  if (typeof module !== 'undefined') module.exports = root.AuctionEngine;
})(typeof window !== 'undefined' ? window : globalThis);
