/* Data for the 2027 season. Ratings and prices are the game's own estimates, not official figures. */
window.F1DATA = (() => {
  const MON = { Jan: 0, Feb: 1, Mar: 2, Apr: 3, May: 4, Jun: 5, Jul: 6, Aug: 7, Sep: 8, Oct: 9, Nov: 10, Dec: 11 };
  const isoDate = d => { const [m, day] = d.split(' '); return `2027-${String(MON[m] + 1).padStart(2, '0')}-${day.padStart(2, '0')}`; };
  // Drivers: pace, racecraft, consistency, wet (0-100); price in $M
  const drivers = [
    ['VER', 'Max Verstappen', 'NED', 97, 97, 92, 98, 58, 30],
    ['ANT', 'Kimi Antonelli', 'ITA', 93, 88, 86, 88, 48, 21],
    ['NOR', 'Lando Norris', 'GBR', 93, 90, 88, 90, 46, 27],
    ['LEC', 'Charles Leclerc', 'MON', 94, 88, 84, 89, 44, 30],
    ['RUS', 'George Russell', 'GBR', 92, 89, 90, 90, 44, 29],
    ['PIA', 'Oscar Piastri', 'AUS', 92, 89, 87, 85, 42, 26],
    ['HAM', 'Lewis Hamilton', 'GBR', 90, 93, 88, 95, 38, 42],
    ['ALO', 'Fernando Alonso', 'ESP', 87, 94, 90, 92, 26, 46],
    ['SAI', 'Carlos Sainz', 'ESP', 88, 89, 89, 88, 26, 33],
    ['HAD', 'Isack Hadjar', 'FRA', 88, 84, 83, 82, 24, 23],
    ['ALB', 'Alex Albon', 'THA', 86, 86, 87, 84, 18, 31],
    ['GAS', 'Pierre Gasly', 'FRA', 86, 86, 86, 85, 18, 31],
    ['LAW', 'Liam Lawson', 'NZL', 85, 83, 80, 80, 14, 25],
    ['BEA', 'Ollie Bearman', 'GBR', 85, 82, 80, 80, 14, 22],
    ['HUL', 'Nico Hülkenberg', 'GER', 85, 87, 88, 84, 12, 40],
    ['BOR', 'Gabriel Bortoleto', 'BRA', 84, 82, 82, 80, 12, 23],
    ['LIN', 'Arvid Lindblad', 'GBR', 84, 80, 78, 78, 12, 20],
    ['PER', 'Sergio Pérez', 'MEX', 85, 87, 82, 86, 11, 37],
    ['BOT', 'Valtteri Bottas', 'FIN', 84, 84, 88, 85, 10, 38],
    ['COL', 'Franco Colapinto', 'ARG', 82, 81, 76, 78, 9, 24],
    ['TSU', 'Yuki Tsunoda', 'JPN', 85, 82, 80, 82, 8, 27],
    ['OCO', 'Esteban Ocon', 'FRA', 84, 85, 85, 84, 8, 31],
    ['STR', 'Lance Stroll', 'CAN', 80, 79, 78, 82, 7, 29],
    ['CAM', 'Rafael Câmara', 'BRA', 80, 77, 76, 76, 6, 22],
  ].map(([id, name, nat, pace, craft, cons, wet, price, age]) => ({ id, name, nat, pace, craft, cons, wet, price, age }));

  // The 11 teams of 2027. car = overall car strength, rel = reliability.
  const teams = [
    { id: 'MER', name: 'Mercedes', color: '#00D7B6', car: 93, rel: 93, drivers: ['ANT', 'RUS'] },
    { id: 'FER', name: 'Ferrari', color: '#E8002D', car: 91, rel: 90, drivers: ['LEC', 'HAM'] },
    { id: 'RBR', name: 'Red Bull', color: '#3671C6', car: 89.5, rel: 88, drivers: ['VER', 'HAD'] },
    { id: 'MCL', name: 'McLaren', color: '#FF8000', car: 90, rel: 92, drivers: ['NOR', 'PIA'] },
    { id: 'RB', name: 'Racing Bulls', color: '#6692FF', car: 84, rel: 88, drivers: ['LAW', 'LIN'] },
    { id: 'ALP', name: 'Alpine', color: '#FF87BC', car: 83, rel: 89, drivers: ['GAS', 'COL'] },
    { id: 'HAA', name: 'Haas', color: '#B6BABD', car: 80, rel: 88, drivers: ['BEA', 'CAM'] },
    { id: 'AUD', name: 'Audi', color: '#F2471A', car: 80, rel: 86, drivers: ['HUL', 'BOR'] },
    { id: 'WIL', name: 'Williams', color: '#1868DB', car: 79, rel: 89, drivers: ['SAI', 'ALB'] },
    { id: 'AST', name: 'Aston Martin', color: '#229971', car: 77, rel: 82, drivers: ['ALO', 'STR'] },
    { id: 'CAD', name: 'Cadillac', color: '#8A8D93', car: 76, rel: 85, drivers: ['PER', 'BOT'] },
  ];

  // Car parts. Ratings 0-100, price $M.
  const parts = {
    pu: {
      label: 'Power unit', hint: 'Straight-line speed and energy deployment. Matters most at power tracks.',
      options: [
        { id: 'pu-mer', name: 'Mercedes', note: '2026 benchmark', power: 96, eff: 95, rel: 93, price: 58 },
        { id: 'pu-fer', name: 'Ferrari', note: 'Punchy, slightly fragile', power: 94, eff: 91, rel: 89, price: 48 },
        { id: 'pu-rbf', name: 'Red Bull Ford', note: 'Strong deployment', power: 91, eff: 92, rel: 86, price: 42 },
        { id: 'pu-aud', name: 'Audi', note: 'Improving fast', power: 86, eff: 86, rel: 87, price: 26 },
        { id: 'pu-hon', name: 'Honda', note: 'Cheap, still catching up', power: 82, eff: 83, rel: 80, price: 18 },
      ],
    },
    chassis: {
      label: 'Chassis', hint: 'Weight and mechanical grip. Good everywhere.',
      options: [
        { id: 'ch-a', name: 'Ultralight Mk V', note: 'Fastest, needs care', grip: 97, rel: 86, price: 52 },
        { id: 'ch-b', name: 'Balanced Mk IV', note: 'Quick and robust', grip: 93, rel: 93, price: 40 },
        { id: 'ch-c', name: 'Proven Mk III', note: 'Bulletproof', grip: 87, rel: 96, price: 26 },
        { id: 'ch-d', name: 'Budget Mk II', note: 'Heavy but cheap', grip: 80, rel: 91, price: 14 },
        { id: 'ch-e', name: 'Customer chassis', note: 'Bought off the shelf', grip: 73, rel: 92, price: 7 },
      ],
    },
    aero: {
      label: 'Aero package', hint: 'Downforce wins at twisty tracks, low drag wins at fast ones.',
      options: [
        { id: 'ae-hd', name: 'High downforce', note: 'Monaco, Singapore, Hungary', df: 98, drag: 83, price: 46 },
        { id: 'ae-ar', name: 'All-rounder', note: 'Fast everywhere', df: 93, drag: 93, price: 46 },
        { id: 'ae-ld', name: 'Low drag', note: 'Monza, Spa, Vegas, Baku', df: 83, drag: 98, price: 38 },
        { id: 'ae-md', name: 'Mid-spec', note: 'Solid baseline', df: 85, drag: 85, price: 22 },
        { id: 'ae-bs', name: 'Basic', note: 'Last year’s parts', df: 75, drag: 76, price: 9 },
      ],
    },
    crew: {
      label: 'Pit crew & strategy', hint: 'Faster stops, smarter calls, fewer mistakes.',
      options: [
        { id: 'cr-el', name: 'Elite crew', note: '1.9 s stops', crew: 97, price: 22 },
        { id: 'cr-st', name: 'Strong crew', note: '2.3 s stops', crew: 90, price: 14 },
        { id: 'cr-av', name: 'Average crew', note: '2.7 s stops', crew: 82, price: 8 },
        { id: 'cr-rk', name: 'Rookie crew', note: 'Expect drama', crew: 72, price: 3 },
      ],
    },
  };

  // 2027 calendar. type: power / downforce / balanced; wet = chance of rain; sprint weekends marked.
  const races = [
    ['Bahrain', 'Sakhir', '🇧🇭', 'Mar 14', 'balanced', 0.02, 1, 57, 1.25],
    ['Saudi Arabia', 'Jeddah', '🇸🇦', 'Mar 21', 'power', 0.02, 0, 50, 0.8],
    ['Australia', 'Melbourne', '🇦🇺', 'Apr 4', 'balanced', 0.15, 1, 58, 0.9],
    ['Japan', 'Suzuka', '🇯🇵', 'Apr 11', 'downforce', 0.25, 1, 53, 1.2],
    ['China', 'Shanghai', '🇨🇳', 'Apr 18', 'balanced', 0.15, 0, 56, 1.1],
    ['Miami', 'Miami', '🇺🇸', 'May 2', 'balanced', 0.15, 0, 57, 1.0],
    ['Canada', 'Montreal', '🇨🇦', 'May 23', 'power', 0.25, 1, 70, 0.9],
    ['Monaco', 'Monte Carlo', '🇲🇨', 'Jun 6', 'downforce', 0.1, 1, 78, 0.6],
    ['Portugal', 'Portimão', '🇵🇹', 'Jun 20', 'balanced', 0.08, 0, 66, 1.1],
    ['Britain', 'Silverstone', '🇬🇧', 'Jul 4', 'downforce', 0.3, 1, 52, 1.2],
    ['Austria', 'Spielberg', '🇦🇹', 'Jul 11', 'power', 0.2, 0, 71, 1.0],
    ['Belgium', 'Spa-Francorchamps', '🇧🇪', 'Jul 25', 'power', 0.35, 0, 44, 1.0],
    ['Hungary', 'Budapest', '🇭🇺', 'Aug 1', 'downforce', 0.1, 0, 70, 1.05],
    ['Italy', 'Monza', '🇮🇹', 'Sep 5', 'power', 0.08, 1, 53, 0.8],
    ['Spain', 'Madrid', '🇪🇸', 'Sep 12', 'balanced', 0.05, 0, 57, 1.0],
    ['Azerbaijan', 'Baku', '🇦🇿', 'Sep 26', 'power', 0.03, 0, 51, 0.8],
    ['Turkey', 'Istanbul', '🇹🇷', 'Oct 3', 'downforce', 0.15, 0, 58, 1.15],
    ['Singapore', 'Marina Bay', '🇸🇬', 'Oct 10', 'downforce', 0.2, 0, 62, 1.0],
    ['United States', 'Austin', '🇺🇸', 'Oct 24', 'balanced', 0.08, 0, 56, 1.1],
    ['Mexico', 'Mexico City', '🇲🇽', 'Oct 31', 'power', 0.05, 0, 71, 0.9],
    ['Brazil', 'São Paulo', '🇧🇷', 'Nov 7', 'balanced', 0.35, 1, 71, 1.0],
    ['Las Vegas', 'Las Vegas', '🇺🇸', 'Nov 20', 'power', 0.02, 0, 50, 0.75],
    ['Qatar', 'Lusail', '🇶🇦', 'Dec 5', 'downforce', 0.01, 1, 57, 1.35],
    ['Abu Dhabi', 'Yas Marina', '🇦🇪', 'Dec 12', 'balanced', 0.01, 1, 58, 0.9],
  ].map(([name, circuit, flag, date, type, wet, sprint, laps, deg], i) => ({ round: i + 1, name, circuit, flag, date, type, wet, sprint: !!sprint, laps, deg, iso: isoDate(date) }));

  return { drivers, teams, parts, races, budget: 225, season: 2027 };
})();
