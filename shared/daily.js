// Shared helpers for the daily football games.
// The puzzle of the day is picked from a list by counting days since launch (UTC),
// so every visitor sees the same puzzle on the same day.
(function (w) {
  const LAUNCH = Date.UTC(2026, 11, 16); // 16 Dec 2026
  function dayNumber() {
    return Math.max(0, Math.floor((Date.now() - LAUNCH) / 86400000));
  }
  function pickDaily(list) {
    return list[dayNumber() % list.length];
  }
  // Compare player names ignoring case, accents and extra spaces.
  function norm(s) {
    return String(s || '')
      .normalize('NFD').replace(/[̀-ͯ]/g, '')
      .toLowerCase().replace(/[^a-z ]/g, '').replace(/\s+/g, ' ').trim();
  }
  // A guess matches a name if it equals the full name or the surname.
  function matches(guess, name) {
    const g = norm(guess);
    if (!g) return false;
    const full = norm(name);
    const surname = full.split(' ').slice(-1)[0];
    return g === full || g === surname;
  }
  function finishedKey(game) {
    return 'tsz-daily-' + game + '-' + dayNumber();
  }
  function loadDone(game) {
    try { return JSON.parse(localStorage.getItem(finishedKey(game)) || 'null'); } catch (e) { return null; }
  }
  const tell = (name) => { try { w.gtag && w.gtag('event', name, { game: location.pathname }); } catch (e) { /* no analytics */ } };
  // The first guess of the day starts the game, the last one ends it.
  function saveDone(game, state) {
    if (!loadDone(game)) tell('daily_start');
    if (state.over) tell('daily_complete');
    try { localStorage.setItem(finishedKey(game), JSON.stringify(state)); } catch (e) { /* private mode: play without saving */ }
  }
  w.Daily = { dayNumber, pickDaily, norm, matches, loadDone, saveDone };
})(window);
