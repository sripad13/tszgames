// Passes each game's own analytics events on to Kliqbaits as three simple ones:
// game_start, game_end and game_share. The game is known from the page's address.
// Load it at the end of the head, after the Google tag. Games just call gtag('event', name).
(function (w) {
  const google = w.gtag;
  const KINDS = [[/(^|_)start$/, 'game_start'], [/_(end|complete|puzzle|daily)$/, 'game_end'], [/(^|_)share$/, 'game_share']];
  const mapped = (name) => (KINDS.find(([test]) => test.test(name)) || [])[1];
  w.gtag = function (type, name) {
    if (google) google.apply(w, arguments);
    const kind = type === 'event' && mapped(name);
    try { if (kind && w.klixbait) w.klixbait.track(kind); } catch (e) { /* the game goes on without statistics */ }
  };
  if (typeof module !== 'undefined') module.exports = { mapped };
})(typeof window === 'undefined' ? {} : window);
