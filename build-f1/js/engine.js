/* Season simulation. DOM-free so it can run in Node too. */
window.F1Engine = (() => {
  const D = window.F1DATA;
  const RACE_PTS = [25, 18, 15, 12, 10, 8, 6, 4, 2, 1];
  const SPRINT_PTS = [8, 7, 6, 5, 4, 3, 2, 1];
  const byDriver = Object.fromEntries(D.drivers.map(d => [d.id, d]));
  const partById = {};
  for (const k in D.parts) for (const o of D.parts[k].options) partById[o.id] = o;

  function rng(seed) {
    let a = seed >>> 0;
    return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  }
  const gauss = r => { let u = 0, v = 0; while (!u) u = r(); while (!v) v = r(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); };

  const cost = build => ['pu', 'chassis', 'aero', 'crew'].reduce((s, k) => s + (build[k] ? partById[build[k]].price : 0), 0)
    + (build.drivers || []).reduce((s, id) => s + (id ? byDriver[id].price : 0), 0);

  function aeroFor(a, type) {
    return type === 'power' ? 0.3 * a.df + 0.7 * a.drag : type === 'downforce' ? 0.8 * a.df + 0.2 * a.drag : 0.5 * a.df + 0.5 * a.drag;
  }
  // Car strength of the player's build on one type of track (same scale as the real teams).
  function carRating(build, type = 'balanced') {
    const pu = partById[build.pu], ch = partById[build.chassis], ae = partById[build.aero];
    if (!pu || !ch || !ae) return 0;
    const w = type === 'power' ? 0.4 : type === 'downforce' ? 0.25 : 0.33;
    return w * (pu.power + pu.eff) / 2 + 0.3 * ch.grip + (0.7 - w) * aeroFor(ae, type);
  }
  const reliability = build => { const pu = partById[build.pu], ch = partById[build.chassis]; return pu && ch ? pu.rel * 0.55 + ch.rel * 0.45 : 0; };
  // Unspent budget becomes in-season development: each $1M is worth about 0.07 of car rating by the last race.
  const devGain = build => Math.max(0, D.budget - cost(build)) * 0.07;

  // Build the 12-team grid for a season. Drivers the player signs leave their team for a reserve.
  function grid(build, seed) {
    const r = rng(seed ^ 0x51f15e);
    const taken = new Set(build.drivers);
    const teams = D.teams.map(t => ({
      ...t, ai: true,
      bias: { power: gauss(r) * 1.2, downforce: gauss(r) * 1.2, balanced: gauss(r) * 0.6 },
      dev: -1 + r() * 3.2,
      crew: 84 + r() * 10,
      cars: t.drivers.map(id => taken.has(id)
        ? { id: t.id + '-R', name: t.name + ' reserve', nat: '', pace: 80, craft: 78, cons: 80, wet: 78, reserve: true }
        : byDriver[id]),
    }));
    teams.push({
      id: 'YOU', name: build.name || 'Your team', color: build.color || '#e10600', ai: false, build,
      rel: reliability(build), dev: devGain(build), crew: partById[build.crew]?.crew || 80,
      cars: build.drivers.map(id => byDriver[id]),
    });
    return teams;
  }

  function carOn(team, race) {
    const ramp = (race.round - 1) / (D.races.length - 1);
    if (!team.ai) return carRating(team.build, race.type) + team.dev * ramp;
    return team.car + team.bias[race.type] + team.dev * ramp;
  }

  // Race-day strategy for the player's cars: push harder for pace, or save the car.
  const STRATS = {
    push: { pace: 0.7, mech: 1.5, crash: 1.4 },
    balanced: { pace: 0, mech: 1, crash: 1 },
    save: { pace: -0.6, mech: 0.55, crash: 0.7 },
  };
  function runSession(teams, race, r, sprint, strat = 'balanced') {
    const wet = !sprint && r() < race.wet;
    const out = [];
    for (const t of teams) {
      const car = carOn(t, race);
      const st = t.ai ? STRATS.balanced : STRATS[strat] || STRATS.balanced;
      for (const d of t.cars) {
        const skill = wet ? d.wet : d.pace;
        const base = car * 0.6 + skill * 0.4 + (d.craft - 85) * 0.05;
        // Qualifying: one clean lap, a little less luck than the race.
        const quali = car * 0.62 + skill * 0.38 + gauss(r) * (1.2 + (100 - d.cons) * 0.04) * (wet ? 1.5 : 1);
        let s = base + st.pace + (sprint ? 0 : (t.crew - 85) * 0.04);
        s += gauss(r) * (2.1 + (100 - d.cons) * 0.07) * (wet ? 1.6 : 1) * (sprint ? 0.8 : 1);
        let dnf = null, note = null;
        const mech = (100 - t.rel) / 100 * (sprint ? 0.12 : 0.3) * st.mech;
        const crash = (100 - d.cons) / 100 * (sprint ? 0.05 : 0.12) * (wet ? 2 : 1) * st.crash;
        const x = r();
        if (x < mech) dnf = r() < 0.5 ? 'Power unit' : r() < 0.5 ? 'Gearbox' : 'Hydraulics';
        else if (x < mech + crash) dnf = r() < 0.6 ? 'Crash' : 'Collision';
        if (!sprint && !dnf && r() < (100 - t.crew) / 100 * 0.12) { s -= 2.5; note = 'Slow pit stop'; }
        out.push({ driver: d.id, name: d.name, team: t.id, score: s, quali, dnf, note, dnfAt: dnf ? 0.05 + r() * 0.9 : null, pitAt: 0.3 + r() * 0.35, start: wet ? 'I' : r() < 0.55 ? 'M' : 'S' });
      }
    }
    const grid = out.slice().sort((a, b) => b.quali - a.quali).map(e => e.driver);
    out.forEach(e => { e.gridPos = grid.indexOf(e.driver) + 1; e.end = wet ? 'I' : e.start === 'S' ? (r() < 0.6 ? 'H' : 'M') : 'H'; });
    out.sort((a, b) => (!!a.dnf - !!b.dnf) || (a.dnf ? b.dnfAt - a.dnfAt : b.score - a.score));
    const pts = sprint ? SPRINT_PTS : RACE_PTS;
    out.forEach((e, i) => { e.pos = e.dnf ? null : i + 1; e.pts = e.dnf ? 0 : pts[i] || 0; });
    const finishers = out.filter(e => !e.dnf);
    const fl = finishers[Math.min(finishers.length - 1, Math.floor(r() * r() * 8))];
    return { wet, order: out, grid, sc: !sprint && r() < (wet ? 0.6 : 0.3) ? 0.15 + r() * 0.6 : null, fastest: fl ? fl.driver : null };
  }

  // A season you play round by round.
  function newSeason(build, seed) {
    const teams = grid(build, seed);
    const S = { build, seed, r: rng(seed), teams, rounds: [], dPts: {}, tPts: {}, dStats: {}, tStats: {} };
    teams.forEach(t => { S.tPts[t.id] = 0; S.tStats[t.id] = { wins: 0, podiums: 0, dnfs: 0, poles: 0 }; t.cars.forEach(d => { S.dPts[d.id] = 0; S.dStats[d.id] = { wins: 0, podiums: 0, poles: 0, team: t.id, name: d.name, best: 99 }; }); });
    return S;
  }
  function runRound(S, strat = 'balanced') {
    const race = D.races[S.rounds.length];
    if (!race) return null;
    const sprint = race.sprint ? runSession(S.teams, race, S.r, true, strat) : null;
    const main = runSession(S.teams, race, S.r, false, strat);
    for (const s of [sprint, main]) if (s) for (const e of s.order) { S.dPts[e.driver] += e.pts; S.tPts[e.team] += e.pts; }
    const pole = main.order.find(e => e.driver === main.grid[0]);
    S.dStats[pole.driver].poles++; S.tStats[pole.team].poles++;
    for (const e of main.order) {
      const ds = S.dStats[e.driver], ts = S.tStats[e.team];
      if (e.pos === 1) { ds.wins++; ts.wins++; }
      if (e.pos && e.pos <= 3) { ds.podiums++; ts.podiums++; }
      if (e.dnf) ts.dnfs++;
      if (e.pos) ds.best = Math.min(ds.best, e.pos);
    }
    const R = { race, strat, sprint, main, drivers: standings(S.dPts), teams: standings(S.tPts) };
    S.rounds.push(R);
    S.final = R;
    return R;
  }
  function season(build, seed) {
    const S = newSeason(build, seed);
    while (runRound(S)) {}
    return S;
  }
  const standings = pts => Object.entries(pts).map(([id, p]) => ({ id, pts: p })).sort((a, b) => b.pts - a.pts);

  // Quick projection over many seasons: spread of the player's constructors' finish and title chance.
  function project(build, n = 40) {
    const pos = [];
    let titles = 0, dTitles = 0;
    for (let i = 0; i < n; i++) {
      const s = season(build, 1000 + i * 7919);
      const p = s.final.teams.findIndex(x => x.id === 'YOU') + 1;
      pos.push(p);
      if (p === 1) titles++;
      const champ = s.final.drivers[0].id;
      if (build.drivers.includes(champ)) dTitles++;
    }
    pos.sort((a, b) => a - b);
    return { low: pos[Math.floor(n * 0.25)], high: pos[Math.floor(n * 0.75)], median: pos[Math.floor(n / 2)], title: titles / n, dTitle: dTitles / n };
  }

  return { rng, cost, carRating, reliability, devGain, season, newSeason, runRound, project, STRATS, byDriver, partById, RACE_PTS, SPRINT_PTS };
})();
