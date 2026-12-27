// Rules of the rare-answer games (Long Shot, Full Lap, Sky High): finding an answer, scoring it and picking the day's prompts. No page code.
(function (w) {
  const POINTS = [5, 15, 30, 55, 80, 100], CUTS = [0.2, 0.45, 0.7, 0.88, 1.01];
  const CLOCK = [15, 14, 13, 12, 11, 10, 9], STRIKES = 3, PENALTY = 3, PROMPTS = 7;
  const LAUNCH = Date.UTC(2026, 11, 27);
  const day = (now = Date.now()) => Math.max(1, Math.floor((now - LAUNCH) / 86400000) + 1);

  // ---------- Names ----------
  const ODD = { ø: 'o', ł: 'l', ß: 'ss', đ: 'd', ð: 'd', þ: 'th', ı: 'i', æ: 'ae', œ: 'oe', ə: 'e' };
  const words = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[øłßđðþıæœə]/g, (c) => ODD[c])
    .replace(/['’`.‘]/g, '').replace(/[^a-z0-9]+/g, ' ').trim().split(' ').filter(Boolean);
  const TAIL = new Set(['jr', 'sr', 'jnr', 'snr', 'junior', 'filho', 'neto']);
  const DULL = new Set([...TAIL, 'racing', 'circuit', 'park', 'raceway', 'street', 'international', 'team', 'grand', 'prix', 'ring', 'the', 'autodromo', 'autodrome', 'de', 'da', 'do', 'dos', 'van', 'der', 'den', 'la', 'le', 'el', 'al', 'ul', 'bin', 'ur', 'haq']);
  const trim = (t) => { while (t.length > 1 && TAIL.has(t[t.length - 1])) t = t.slice(0, -1); return t; };

  function index(data) {
    const count = new Map();
    const people = data.people.map((names) => {
      const lists = names.map(words).filter((t) => t.length), all = new Set(lists.flat()), full = new Set(), last = new Set();
      for (const t of lists) for (const u of [t, trim(t)]) {
        full.add(u.join(''));
        for (let i = 1; i < u.length; i++) { const k = u.slice(i).join(''); if (!DULL.has(k) && k.length > 1) last.add(k); }
      }
      for (const x of all) count.set(x, (count.get(x) || 0) + 1);
      return { full, last, all, order: lists[0] };
    });
    const known = new Set();
    for (const p of people) {
      p.solo = new Set([...p.all].filter((x) => x.length > 2 && !DULL.has(x) && count.get(x) <= 2));
      for (const s of [p.full, p.last, p.solo]) for (const k of s) known.add(k);
    }
    return { people, known };
  }
  // one wrong, missing, extra or swapped letter
  function near(a, b) {
    if (a === b) return true;
    if (Math.abs(a.length - b.length) > 1) return false;
    let i = 0; while (i < a.length && a[i] === b[i]) i++;
    if (a.length === b.length) return a.slice(i + 1) === b.slice(i + 1) || (a[i] === b[i + 1] && a[i + 1] === b[i] && a.slice(i + 2) === b.slice(i + 2));
    return a.length > b.length ? a.slice(i + 1) === b.slice(i) : a.slice(i) === b.slice(i + 1);
  }
  // Answers are listed best known first, so a shared surname counts as the best known player with it.
  function find(ix, answers, text) {
    const typed = words(text), raw = typed.join(''), t = trim(typed), k = t.join('');
    if (k.length < 2) return -1;
    const by = (f) => { const i = answers.findIndex((p) => f(ix.people[p])); return i < 0 ? -1 : answers[i]; };
    const rest = t.slice(1).join('');
    const tests = [(p) => p.full.has(raw), (p) => p.full.has(k), (p) => p.last.has(k), (p) => t.length > 1 && p.last.has(rest) && [...p.all].some((x) => x[0] === t[0][0] && x !== t[t.length - 1]), (p) => p.solo.has(k)];
    for (const f of tests) { const r = by(f); if (r >= 0) return r; }
    if (k.length < 6 || ix.known.has(k)) return -1;
    return by((p) => [p.full, p.last].some((s) => [...s].some((x) => x.length > 5 && x[0] === k[0] && near(x, k))));
  }

  // ---------- Chance that is the same for everyone ----------
  function hash(s) { let h = 2166136261; for (const c of String(s)) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; }
  function rng(seed) { let a = hash(seed); return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  const shuffled = (list, r) => { const a = list.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

  // ---------- Scoring ----------
  function gem(prompt) {
    const [, text, a] = prompt, from = Math.floor(a.length * 0.6);
    return a[from + Math.floor(rng('gem' + text)() * (a.length - from))];
  }
  function tier(prompt, person) {
    if (person === gem(prompt)) return 5;
    const a = prompt[2], at = a.indexOf(person) / Math.max(1, a.length - 1);
    return CUTS.findIndex((c) => at < c);
  }

  // Seven prompts of seven different kinds. The ones with fewest answers come last, when the clock is shortest.
  function pick(data, seed, turn) {
    const groups = new Map();
    data.prompts.forEach((p, i) => { if (!groups.has(p[0])) groups.set(p[0], []); groups.get(p[0]).push(i); });
    const r = rng('set' + seed);
    const chosen = [...groups].map(([g, list]) => [Math.pow(r(), 1 / Math.sqrt(list.length)), g, list]).sort((a, b) => b[0] - a[0]).slice(0, PROMPTS);
    return chosen.map(([, g, list]) => (turn === undefined ? list[Math.floor(r() * list.length)] : shuffled(list, rng('order' + g))[turn % list.length]))
      .sort((a, b) => data.prompts[b][2].length - data.prompts[a][2].length || a - b);
  }
  const daily = (data, d) => pick(data, 'day' + d, d);

  const api = { POINTS, CLOCK, STRIKES, PENALTY, PROMPTS, day, words, index, find, gem, tier, pick, daily, near };
  w.Rare = api; if (typeof module !== 'undefined') module.exports = api;
})(typeof window === 'undefined' ? {} : window);
