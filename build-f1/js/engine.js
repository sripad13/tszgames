/* Season simulation. DOM-free so it can run in Node too. Deterministic for a given seed, builds, plans and calls. */
window.F1Engine = (() => {
  const D = window.F1DATA;
  const RACE_PTS = [25, 18, 15, 12, 10, 8, 6, 4, 2, 1];
  const SPRINT_PTS = [8, 7, 6, 5, 4, 3, 2, 1];
  const BREAK_AFTER = 13; // summer break after round 13 (Hungary)
  let byDriver = {};
  const partById = {};
  for (const k in D.parts) for (const o of D.parts[k].options) partById[o.id] = o;
  const reindex = () => { byDriver = Object.fromEntries(D.drivers.map(d => [d.id, d])); api.byDriver = byDriver; };

  function rng(seed) {
    let a = seed >>> 0;
    return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  }
  const hash = (...parts) => parts.join('|').split('').reduce((h, c) => (Math.imul(h, 31) + c.charCodeAt(0)) >>> 0, 2166136261);
  const gauss = r => { let u = 0, v = 0; while (!u) u = r(); while (!v) v = r(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); };

  const budgetOf = build => build.budget || D.budget;
  const cost = build => ['pu', 'chassis', 'aero', 'crew'].reduce((s, k) => s + (build[k] ? partById[build[k]].price : 0), 0)
    + (build.drivers || []).reduce((s, id) => s + (id && byDriver[id] ? byDriver[id].price : 0), 0);
  const fund = build => Math.max(0, budgetOf(build) - cost(build));

  function aeroFor(a, type) {
    return type === 'power' ? 0.3 * a.df + 0.7 * a.drag : type === 'downforce' ? 0.8 * a.df + 0.2 * a.drag : 0.5 * a.df + 0.5 * a.drag;
  }
  function carRating(build, type = 'balanced', upg) {
    const pu = partById[build.pu], ch = partById[build.chassis], ae = partById[build.aero];
    if (!pu || !ch || !ae) return 0;
    const w = type === 'power' ? 0.4 : type === 'downforce' ? 0.25 : 0.33;
    let r = w * (pu.power + pu.eff) / 2 + 0.3 * ch.grip + (0.7 - w) * aeroFor(ae, type);
    if (upg) r += (upg.power || 0) * 0.12 * (type === 'power' ? 1.3 : type === 'downforce' ? 0.7 : 1) + (upg.aero || 0) * 0.12 * (type === 'downforce' ? 1.3 : type === 'power' ? 0.8 : 1);
    return r;
  }
  const reliability = (build, upg) => { const pu = partById[build.pu], ch = partById[build.chassis]; return pu && ch ? Math.min(99, pu.rel * 0.55 + ch.rel * 0.45 + (upg?.rel || 0) * 0.5) : 0; };
  // Default summer upgrade: the whole fund split between aero and power.
  const autoUpgrade = build => { const f = fund(build); return { aero: f / 2, power: f / 2, rel: 0, crew: 0 }; };

  // ---------- tyres and race plans ----------
  const TYRES = { S: { pace: 1.0, life: 0.27 }, M: { pace: 0.6, life: 0.45 }, H: { pace: 0.25, life: 0.72 } };
  const STOP_COST = 0.55;
  // Value of a plan in score units. plan = { start: 'M', stops: [{ at: 0.45, tyre: 'H' }] } with 'at' as race fraction.
  function planValue(plan, race) {
    const st = [{ from: 0, tyre: plan.start }, ...plan.stops.map(s => ({ from: s.at, tyre: s.tyre }))];
    let v = 0;
    st.forEach((s, i) => {
      const len = (st[i + 1]?.from ?? 1) - s.from, T = TYRES[s.tyre], life = T.life / race.deg;
      v += T.pace * len - Math.max(0, len - life) * 7;
    });
    v -= plan.stops.length * STOP_COST;
    if (new Set(st.map(s => s.tyre)).size < 2) v -= 8; // must use two dry compounds
    return v;
  }
  const STANDARD = { start: 'M', stops: [{ at: 0.46, tyre: 'H' }] };
  // Plans can come from another player's browser: keep only values the game can produce.
  function cleanPlan(p) {
    const T = ['S', 'M', 'H'], ok = p && typeof p === 'object';
    const stops = (ok && Array.isArray(p.stops) ? p.stops : []).slice(0, 2)
      .map(x => ({ at: Math.min(0.95, Math.max(0.05, Number(x && x.at) || 0.46)), tyre: T.includes(x && x.tyre) ? x.tyre : 'H' }))
      .sort((a, b) => a.at - b.at);
    return { mode: ok && MODES_OK.includes(p.mode) ? p.mode : 'balanced', start: ok && T.includes(p.start) ? p.start : 'M', stops: stops.length ? stops : [{ at: 0.46, tyre: 'H' }] };
  }
  const MODES_OK = ['push', 'balanced', 'save'];
  const CHOICES = { pit: ['A', 'B', 'C'], sc: ['box', 'stay'], ovt: ['go', 'hold'] };
  function bestPlan(race) {
    let best = null;
    const C = ['S', 'M', 'H'];
    for (const a of C) for (const b of C) for (let x = 0.15; x <= 0.85; x += 0.01) {
      const p = { start: a, stops: [{ at: +x.toFixed(2), tyre: b }] }, v = planValue(p, race);
      if (!best || v > best.v) best = { p, v };
      for (const c of C) for (let y = x + 0.15; y <= 0.9; y += 0.03) {
        const q = { start: a, stops: [{ at: +x.toFixed(2), tyre: b }, { at: +y.toFixed(2), tyre: c }] }, w = planValue(q, race);
        if (w > best.v) best = { p: q, v: w };
      }
    }
    return best.p;
  }
  const planCache = {};
  const bestFor = race => planCache[race.round] || (planCache[race.round] = bestPlan(race));
  // How much better (or worse) a plan is than the field's standard one-stop.
  const planDelta = (plan, race) => Math.max(-4, Math.min(1.6, 1.8 * (planValue(plan, race) - planValue(STANDARD, race))));

  // ---------- grid ----------
  // humans: [{ id: 'YOU', build }] (one for solo, two for head-to-head)
  function grid(humans, seed) {
    const r = rng(seed ^ 0x51f15e);
    const taken = new Set(humans.flatMap(h => h.build.drivers));
    const teams = (D.teamsOverride || D.teams).map(t => ({
      ...t, ai: true,
      bias: { power: gauss(r) * 1.2, downforce: gauss(r) * 1.2, balanced: gauss(r) * 0.6 },
      dev: -1 + r() * 3.2,
      crew: 84 + r() * 10,
      cars: t.drivers.map(id => taken.has(id) || !byDriver[id] ? reserve(t) : byDriver[id]),
    }));
    for (const h of humans) teams.push({ id: h.id, name: h.build.name || 'Your team', color: h.build.color || '#e10600', ai: false, build: h.build, cars: h.build.drivers.map(id => byDriver[id]) });
    return teams;
  }
  const reserve = t => ({ id: t.id + '-R', name: t.name + ' reserve', nat: '', pace: 80, craft: 78, cons: 80, wet: 78, age: 24, reserve: true });

  function carOn(S, team, race) {
    const ramp = (race.round - 1) / (D.races.length - 1);
    if (!team.ai) return carRating(team.build, race.type, race.round > BREAK_AFTER ? S.upg[team.id] : null);
    return team.car + team.bias[race.type] + team.dev * ramp;
  }
  const relOf = (S, team, race) => team.ai ? team.rel : reliability(team.build, race.round > BREAK_AFTER ? S.upg[team.id] : null);
  const crewOf = (S, team, race) => team.ai ? team.crew : (partById[team.build.crew]?.crew || 80) + (race.round > BREAK_AFTER ? (S.upg[team.id]?.crew || 0) * 0.6 : 0);

  const MODES = { push: { pace: 0.7, mech: 1.5, crash: 1.4 }, balanced: { pace: 0, mech: 1, crash: 1 }, save: { pace: -0.6, mech: 0.55, crash: 0.7 } };

  function runSession(S, race, r, sprint, plans) {
    const wet = !sprint && r() < race.wet;
    const out = [];
    for (const t of S.teams) {
      const car = carOn(S, t, race), rel = relOf(S, t, race), crew = crewOf(S, t, race);
      const plan = !t.ai && plans?.[t.id];
      const md = MODES[plan?.mode] || MODES.balanced;
      const pd = !sprint && !wet && plan ? planDelta(plan, race) : 0;
      for (const d of t.cars) {
        const skill = wet ? d.wet : d.pace;
        const quali = car * 0.62 + skill * 0.38 + gauss(r) * (1.2 + (100 - d.cons) * 0.04) * (wet ? 1.5 : 1);
        let s = car * 0.6 + skill * 0.4 + (d.craft - 85) * 0.05 + md.pace + pd + (sprint ? 0 : (crew - 85) * 0.04);
        s += gauss(r) * (2.1 + (100 - d.cons) * 0.07) * (wet ? 1.6 : 1) * (sprint ? 0.8 : 1);
        let dnf = null, note = null;
        const mech = (100 - rel) / 100 * (sprint ? 0.12 : 0.3) * md.mech;
        const crash = (100 - d.cons) / 100 * (sprint ? 0.05 : 0.12) * (wet ? 2 : 1) * md.crash;
        const x = r();
        if (x < mech) dnf = r() < 0.5 ? 'Power unit' : r() < 0.5 ? 'Gearbox' : 'Hydraulics';
        else if (x < mech + crash) dnf = r() < 0.6 ? 'Crash' : 'Collision';
        if (!sprint && !dnf && r() < (100 - crew) / 100 * 0.12) { s -= 2.5; note = 'Slow pit stop'; }
        const aiStop = 0.38 + r() * 0.2;
        const tyres = wet ? { start: 'I', stops: [{ at: 0.3 + r() * 0.3, tyre: 'I' }] }
          : plan ? { start: plan.start, stops: plan.stops.map(x => ({ ...x })) }
          : { start: r() < 0.6 ? 'M' : 'S', stops: [{ at: aiStop, tyre: 'H' }] };
        out.push({ driver: d.id, name: d.name, team: t.id, base: s, score: s, quali, dnf, note, dnfAt: dnf ? 0.05 + r() * 0.9 : null, tyres });
      }
    }
    const grid = out.slice().sort((a, b) => b.quali - a.quali).map(e => e.driver);
    out.forEach(e => { e.gridPos = grid.indexOf(e.driver) + 1; });
    const sess = { sprint, wet, order: out, grid, sc: !sprint && r() < (wet ? 0.6 : 0.3) ? 0.15 + r() * 0.6 : null, flr: r(), calls: [] };
    rank(sess);
    return sess;
  }
  function rank(sess) {
    const out = sess.order;
    out.sort((a, b) => (!!a.dnf - !!b.dnf) || (a.dnf ? b.dnfAt - a.dnfAt : b.score - a.score));
    const pts = sess.sprint ? SPRINT_PTS : RACE_PTS;
    out.forEach((e, i) => { e.pos = e.dnf ? null : i + 1; e.pts = e.dnf ? 0 : pts[i] || 0; });
    const fin = out.filter(e => !e.dnf);
    sess.fastest = fin.length ? fin[Math.min(fin.length - 1, Math.floor(sess.flr * sess.flr * 8))].driver : null;
  }

  // ---------- race-day calls ----------
  // Calls each human team gets during a Grand Prix, worked out from the plan before the race starts.
  function callsFor(sess, teamId, plan, race) {
    if (sess.wet || !plan) return [];
    const c = [];
    const s1 = plan.stops[0]?.at;
    if (s1 != null) c.push({ team: teamId, kind: 'pit', at: Math.max(0.08, s1 - 0.07) });
    if (sess.sc != null && sess.sc > 0.12 && sess.sc < 0.92) c.push({ team: teamId, kind: 'sc', at: sess.sc + 0.01 });
    c.push({ team: teamId, kind: 'ovt', at: 0.86 });
    return c.sort((a, b) => a.at - b.at);
  }
  // Effect of a call. Depends only on the seed, the race and the choice, so every player gets the same answer.
  function callEffect(S, race, sess, call, choice, plan) {
    const r = rng(hash(S.seed, race.round, call.team, call.kind, choice));
    const deg = race.deg;
    if (call.kind === 'pit') {
      if (choice === 'A') return { delta: 0, text: 'Sticks to the plan' };
      if (choice === 'B') { const p = 0.3 + 0.4 * (deg - 0.6) / 0.75; return r() < p ? { delta: 1.3, text: 'The undercut works!' } : { delta: -0.7, text: 'Undercut fails: stuck in traffic' }; }
      const p = 0.62 - 0.35 * (deg - 0.6) / 0.75; return r() < p ? { delta: 1.1, text: 'The overcut works!' } : { delta: -0.8, text: 'Overcut fails: tyres fade' };
    }
    if (call.kind === 'sc') {
      const stopsLeft = (plan?.stops || []).filter(s => s.at > call.at).length;
      if (choice === 'box') return stopsLeft ? { delta: 1.4, text: 'Cheap stop under the safety car!' } : (r() < 0.55 ? { delta: 0.8, text: 'Fresh tyres pay off' } : { delta: -0.6, text: 'Lost track position' });
      return stopsLeft ? { delta: -0.5, text: 'Stayed out, still has to stop' } : { delta: 0.4, text: 'Kept track position' };
    }
    if (call.kind === 'ovt') {
      if (choice === 'hold') return { delta: 0, text: 'Holds position' };
      const x = r(); return x < 0.55 ? { delta: 1.0, text: 'Overtake Mode: makes the move!' } : x < 0.75 ? { delta: -0.5, text: 'Overtake Mode: battery empty, loses time' } : { delta: 0, text: 'Overtake Mode: no way through' };
    }
    return { delta: 0, text: '' };
  }
  function decide(S, R, call, choice) {
    if (!CHOICES[call.kind].includes(choice)) choice = DEFAULT_CHOICE[call.kind];
    const plan = R.plans?.[call.team];
    const eff = callEffect(S, R.race, R.main, call, choice, plan);
    call.choice = choice; call.result = eff;
    for (const e of R.main.order) if (e.team === call.team && !e.dnf) e.score += eff.delta;
    if (call.kind === 'pit' && plan) { // undercut / overcut move the first stop
      const shift = choice === 'B' ? -0.05 : choice === 'C' ? 0.05 : 0;
      R.main.order.filter(e => e.team === call.team && e.tyres.stops[0]).forEach(e => { e.tyres.stops[0].at = Math.max(0.05, Math.min(0.95, e.tyres.stops[0].at + shift)); });
    }
    if (call.kind === 'sc' && choice === 'box') R.main.order.filter(e => e.team === call.team && e.tyres.stops.length).forEach(e => {
      const next = e.tyres.stops.find(s => s.at > call.at - 0.01); if (next) next.at = call.at + 0.005;
    });
    rank(R.main);
    return eff;
  }
  const DEFAULT_CHOICE = { pit: 'A', sc: 'box', ovt: 'hold' };

  // ---------- seasons ----------
  // opts: { humans: [{ id, build }], seed, rounds }
  function newSeason(opts) {
    const humans = opts.humans;
    const teams = grid(humans, opts.seed);
    const S = { seed: opts.seed, r: rng(opts.seed), teams, humans: humans.map(h => h.id), n: opts.rounds || D.races.length, rounds: [], dPts: {}, tPts: {}, dStats: {}, tStats: {}, upg: {}, events: [] };
    teams.forEach(t => { S.tPts[t.id] = 0; S.tStats[t.id] = { wins: 0, podiums: 0, dnfs: 0, poles: 0, onetwos: 0 }; t.cars.forEach(d => addDriver(S, d, t.id)); });
    for (const h of humans) S.upg[h.id] = null;
    return S;
  }
  function addDriver(S, d, teamId) {
    if (S.dPts[d.id] == null) S.dPts[d.id] = 0;
    S.dStats[d.id] = Object.assign(S.dStats[d.id] || { wins: 0, podiums: 0, poles: 0, best: 99 }, { team: teamId, name: d.name });
  }
  const raceAt = S => S.rounds.length < S.n ? D.races[S.rounds.length] : null;
  // Run sprint and qualifying+race; points are not added until commitRound.
  function prepareRound(S, plans = {}) {
    const race = raceAt(S); if (!race) return null;
    plans = Object.fromEntries(Object.entries(plans).map(([k, p]) => [k, cleanPlan(p)]));
    if (race.round > BREAK_AFTER) for (const id of S.humans) if (!S.upg[id]) S.upg[id] = autoUpgrade(S.teams.find(t => t.id === id).build);
    const sprint = race.sprint ? runSession(S, race, S.r, true, plans) : null;
    const main = runSession(S, race, S.r, false, plans);
    const R = { race, plans, sprint, main, committed: false };
    main.calls = S.humans.flatMap(id => callsFor(main, id, plans[id], race)).sort((a, b) => a.at - b.at);
    return R;
  }
  function commitRound(S, R) {
    if (R.committed) return R;
    R.committed = true;
    for (const c of R.main.calls) if (!c.choice) decide(S, R, c, DEFAULT_CHOICE[c.kind]);
    for (const s of [R.sprint, R.main]) if (s) for (const e of s.order) { S.dPts[e.driver] = (S.dPts[e.driver] || 0) + e.pts; S.tPts[e.team] += e.pts; }
    const pole = R.main.order.find(e => e.driver === R.main.grid[0]);
    S.dStats[pole.driver].poles++; S.tStats[pole.team].poles++;
    for (const e of R.main.order) {
      const ds = S.dStats[e.driver], ts = S.tStats[e.team];
      if (e.pos === 1) { ds.wins++; ts.wins++; }
      if (e.pos && e.pos <= 3) { ds.podiums++; ts.podiums++; }
      if (e.dnf) ts.dnfs++;
      if (e.pos) ds.best = Math.min(ds.best, e.pos);
    }
    const [a, b] = R.main.order; if (a?.pos === 1 && b?.pos === 2 && a.team === b.team) S.tStats[a.team].onetwos++;
    R.drivers = standings(S.dPts); R.teams = standings(S.tPts);
    S.rounds.push(R); S.final = R;
    return R;
  }
  const defaultPlan = race => ({ mode: 'balanced', ...JSON.parse(JSON.stringify(STANDARD)) });
  function runRound(S, plans) {
    const race = raceAt(S); if (!race) return null;
    const p = plans || Object.fromEntries(S.humans.map(id => [id, defaultPlan(race)]));
    return commitRound(S, prepareRound(S, p));
  }
  function season(opts) { const S = newSeason(opts); while (runRound(S)) {} return S; }
  const standings = pts => Object.entries(pts).map(([id, p]) => ({ id, pts: p })).sort((a, b) => b.pts - a.pts);

  // ---------- driver market ----------
  // Put driver inId into human team teamId in place of outId. If inId races for an AI team, that team uses a reserve.
  // If toTeam is given, outId joins that AI team in place of its weaker driver.
  function swapDriver(S, teamId, outId, inId, toTeam) {
    const me = S.teams.find(t => t.id === teamId);
    for (const t of S.teams) if (t.ai) { const i = t.cars.findIndex(c => c.id === inId); if (i >= 0) { t.cars[i] = reserve(t); addDriver(S, t.cars[i], t.id); } }
    const i = me.cars.findIndex(c => c.id === outId);
    me.cars[i] = byDriver[inId];
    me.build.drivers = me.cars.map(c => c.id);
    addDriver(S, byDriver[inId], teamId);
    if (toTeam) {
      const t = S.teams.find(x => x.id === toTeam);
      const j = t.cars[0].pace + t.cars[0].craft < t.cars[1].pace + t.cars[1].craft ? 0 : 1;
      t.cars[j] = byDriver[outId]; addDriver(S, byDriver[outId], t.id);
    }
  }
  // A rival bid for one of your drivers at the summer break (or null).
  function rivalOffer(S, teamId) {
    const r = rng(hash(S.seed, 'offer', teamId));
    const me = S.teams.find(t => t.id === teamId);
    const cands = me.cars.filter(d => !d.reserve).map(d => ({ d, pts: S.dPts[d.id] || 0 })).sort((a, b) => b.pts - a.pts);
    if (!cands.length || r() < 0.25) return null;
    const pick = cands[0].d;
    const rivals = S.teams.filter(t => t.ai).sort((a, b) => (S.tPts[b.id] || 0) - (S.tPts[a.id] || 0)).slice(0, 5);
    const t = rivals[Math.floor(r() * rivals.length)];
    return { driver: pick.id, team: t.id, amount: Math.round(pick.price * (0.8 + r() * 0.6)) };
  }

  // ---------- projections ----------
  function project(build, n = 30) {
    const pos = []; let titles = 0;
    for (let i = 0; i < n; i++) {
      const s = season({ humans: [{ id: 'YOU', build }], seed: 1000 + i * 7919 });
      const p = s.final.teams.findIndex(x => x.id === 'YOU') + 1;
      pos.push(p); if (p === 1) titles++;
    }
    pos.sort((a, b) => a - b);
    return { low: pos[Math.floor(n * 0.25)], high: pos[Math.floor(n * 0.75)], median: pos[Math.floor(n / 2)], title: titles / n };
  }
  // Win and pole chances for the real grid at one race (prediction hints).
  function raceOdds(round, n = 300) {
    const race = D.races[round - 1], wins = {}, poles = {};
    const S = newSeason({ humans: [], seed: 4242 + round });
    for (let i = 0; i < n; i++) {
      S.r = rng(hash('odds', round, i));
      const m = runSession(S, race, S.r, false, {});
      wins[m.order[0].driver] = (wins[m.order[0].driver] || 0) + 1;
      poles[m.grid[0]] = (poles[m.grid[0]] || 0) + 1;
    }
    const top = o => Object.entries(o).map(([id, k]) => ({ id, p: k / n })).sort((a, b) => b.p - a.p);
    return { win: top(wins), pole: top(poles) };
  }

  const api = { cleanPlan, CHOICES, rng, hash, cost, fund, budgetOf, carRating, reliability, autoUpgrade, planValue, planDelta, bestFor, STANDARD, TYRES, season, newSeason, prepareRound, commitRound, runRound, decide, DEFAULT_CHOICE, raceAt, swapDriver, rivalOffer, addDriver, project, raceOdds, reindex, partById, RACE_PTS, SPRINT_PTS, BREAK_AFTER, MODES };
  reindex();
  return api;
})();
