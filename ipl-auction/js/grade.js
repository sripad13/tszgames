/*
 * Auction grades. Every team starts at 100 and loses points for specific,
 * explainable reasons, so each grade comes with why it was not full marks.
 * Pure functions (no DOM) so it can be checked in Node.
 */
(function (root) {
  const MIN_ROLE = { WK: 2, SPIN: 2, PACE: 5, AR: 3, BAT: 5 };
  const ROLE_WORD = { WK: 'wicketkeepers', SPIN: 'spinners', PACE: 'pace bowlers', AR: 'all-rounders', BAT: 'batters' };

  function fmt(l) {
    if (l >= 100) return '₹' + (l / 100).toFixed(2).replace(/\.?0+$/, '') + ' Cr';
    return '₹' + Math.round(l) + ' L';
  }

  function letter(score) {
    if (score >= 96) return 'A+';
    if (score >= 90) return 'A';
    if (score >= 84) return 'B+';
    if (score >= 77) return 'B';
    if (score >= 70) return 'C+';
    if (score >= 62) return 'C';
    return 'D';
  }

  function gradeTeam(game, E, teamMeta) {
    const id = teamMeta.id;
    const t = game.teams[id];
    const byId = E.byId;
    const reasons = [];
    const add = (pts, text, key) => { if (pts >= 1) reasons.push({ pts: Math.round(pts), text, key }); };
    const spent = t.startPurse - t.purse;
    const size = E.count(game, id);
    const buys = t.bought.map(b => ({ ...b, p: byId[b.pid], fair: E.fairValue(byId[b.pid]) }));

    // 1. Squad below the minimum is the biggest failure.
    if (size < 18) add(35, `Squad short of the 18-player minimum (${size})`, 'short');

    // 2. Overpaying: anything above ~20% over the player's value.
    let over = 0, worst = null;
    for (const b of buys) {
      const extra = b.price - b.fair * 1.1;
      if (extra > 0) { over += extra; if (!worst || extra > worst.extra) worst = { ...b, extra }; }
    }
    if (worst) {
      const pts = Math.min(25, 3 + (over / Math.max(400, t.startPurse)) * 120);
      add(pts, `Overpaid for ${worst.p.name}: ${fmt(worst.price)} against a value of about ${fmt(Math.round(worst.fair / 25) * 25)}`, 'overpaid');
    }

    // 3. Money left on the table.
    const leftShare = t.purse / t.startPurse;
    if (t.startPurse >= 500 && leftShare > 0.15) {
      add(Math.min(18, (leftShare - 0.15) * 40), `Left ${fmt(t.purse)} unspent (${Math.round(leftShare * 100)}% of the purse)`, 'unspent');
    }

    // 4. Gaps in the squad by role.
    const roles = E.roleCounts(game, id);
    const gaps = Object.keys(MIN_ROLE).map(r => [r, MIN_ROLE[r] - roles[r]]).filter(([, g]) => g > 0).sort((a, b) => b[1] - a[1]);
    if (gaps.length) {
      const pts = Math.min(18, gaps.reduce((a, [, g]) => a + g * 5, 0));
      const [r] = gaps[0];
      const more = gaps.length > 1 ? `, also short of ${gaps.slice(1).map(([x]) => ROLE_WORD[x]).join(' and ')}` : '';
      add(pts, `Thin on ${ROLE_WORD[r]}: only ${roles[r]} in the squad${more}`, 'roles');
    }

    // 5. A big purse and no marquee signing.
    const best = buys.reduce((m, b) => Math.max(m, b.p.rating), 0);
    if (t.startPurse >= 2500 && best < 78) {
      add(best ? 8 : 12, best ? `No marquee signing despite a ${fmt(t.startPurse)} purse` : `Bought nobody with a ${fmt(t.startPurse)} purse`, 'marquee');
    } else if (!buys.length && t.startPurse >= 500) {
      add(12, 'Bought nobody at the auction', 'none');
    }

    // 6. Open slots left unfilled while money remained.
    const unfilledOS = 8 - E.overseasCount(game, id);
    if (unfilledOS >= 2 && t.purse >= 300) add(Math.min(6, unfilledOS * 2), `${unfilledOS} overseas slots left empty with ${fmt(t.purse)} still in hand`, 'os');

    // 7. Open squad slots left empty while the purse could have filled them.
    const open = teamMeta.slots, missing = open - t.bought.length;
    if (missing >= 2 && t.purse >= 30 * missing) add(Math.min(10, missing * 2), `Filled only ${t.bought.length} of ${open} open slots`, 'slots');

    // Credit: good-value buys win a few points back.
    const steals = buys.filter(b => b.p.rating >= 62 && b.price <= b.fair * 0.6);
    const bonus = Math.min(5, steals.length * 2);

    reasons.sort((a, b) => b.pts - a.pts);
    const lost = reasons.reduce((a, r) => a + r.pts, 0);
    const score = Math.max(0, Math.min(100, Math.round(100 - lost + bonus)));
    return {
      id, score, grade: letter(score), reasons, bonus,
      steal: steals[0] ? `${steals[0].p.name} for ${fmt(steals[0].price)}` : null,
      spent, buys: t.bought.length, size, purse: t.purse, os: E.overseasCount(game, id),
    };
  }

  function gradeAll(game, E, teams) {
    return teams.map(t => gradeTeam(game, E, t))
      .sort((a, b) => b.score - a.score || a.spent - b.spent)
      .map((r, i) => ({ ...r, rank: i + 1 }));
  }

  root.AuctionGrades = { gradeAll, gradeTeam, letter };
  if (typeof module !== 'undefined') module.exports = root.AuctionGrades;
})(typeof window !== 'undefined' ? window : globalThis);
