"""Builds the prompts of Long Shot, Full Lap and Sky High from open match records.

    python3 shared/rare/tools/build.py DATA_DIR [football|f1|cricket ...]

DATA_DIR holds the downloads listed in shared/rare/README.md. Needs: pip install pandas pyyaml pyreadr
Each game gets <game>/data.js: people = [name, extra spellings...], prompts = [group, text, people best known first].
"""
import collections, csv, glob, json, os, pathlib, re, sys, unicodedata
import pandas as pd

DATA = pathlib.Path(sys.argv[1]).resolve()
ROOT = pathlib.Path(__file__).resolve().parents[3]
LO, HI = 6, 170                       # answers a prompt may have


def plain(s):
    s = str(s).translate(str.maketrans({'ø': 'o', 'Ø': 'O', 'ł': 'l', 'Ł': 'L', 'ß': 'ss', 'đ': 'd', 'Đ': 'D', 'ð': 'd', 'Ð': 'D', 'þ': 'th', 'Þ': 'Th', 'ı': 'i', 'æ': 'ae', 'Æ': 'Ae', 'œ': 'oe', 'ə': 'e'}))
    return ''.join(c for c in unicodedata.normalize('NFD', s) if not unicodedata.combining(c))


class Book:
    def __init__(self):
        self.name, self.alias, self.fame, self.prompts = {}, collections.defaultdict(set), collections.Counter(), []

    def add(self, group, text, keys, lo=LO, hi=HI):
        keys = {k for k in keys if k in self.name}
        if lo <= len(keys) <= hi:
            seen, out = set(), []
            for k in sorted(keys, key=lambda k: (-self.fame[k], str(k))):      # namesakes: only the best known can be reached
                n = plain(self.name[k]).lower()
                if n not in seen: seen.add(n); out.append(k)
            if len(out) >= lo: self.prompts.append((group, text, out))

    def write(self, folder, var='RARE'):
        used = sorted({k for p in self.prompts for k in p[2]}, key=str)
        idx = {k: i for i, k in enumerate(used)}
        people = [[self.name[k], *sorted(self.alias[k] - {self.name[k]})] for k in used]
        out = {'people': people, 'prompts': [[g, t, [idx[k] for k in ks]] for g, t, ks in self.prompts]}
        text = '/* Made by shared/rare/tools/build.py. Sources and licences: shared/rare/README.md */\nwindow.RARE=' + json.dumps(out, ensure_ascii=False, separators=(',', ':')) + ';\n'
        (ROOT / folder / 'data.js').write_text(text, encoding='utf-8')
        c = collections.Counter(p[0] for p in self.prompts)
        print(folder, len(people), 'people', len(self.prompts), 'prompts', len(text) // 1024, 'KB', dict(c))


# ---------------------------------------------------------------- football
def football():
    B = Book(); wc = lambda n: pd.read_csv(DATA / f'wc_{n}.csv', keep_default_na=False)
    men = lambda d: d[d.tournament_name.str.contains("Men's")].assign(y=lambda x: x.tournament_name.str[:4].astype(int))
    THE = {'Netherlands', 'United States', 'Republic of Ireland', 'Czech Republic', 'Soviet Union', 'Ivory Coast'}
    the = lambda t: ('the ' + t) if t in THE and t not in ('Ivory Coast',) and t != 'Republic of Ireland' else ('the ' + t if t == 'Republic of Ireland' else t)

    squads = men(wc('squads')); apps = men(wc('player_appearances'))
    def person(r):
        g, f = r.given_name, r.family_name
        k = r.player_id
        if k not in B.name:
            B.name[k] = f if g in ('not applicable', '') else f'{g} {f}'
            if '-' in g and r.team_name in ('South Korea', 'North Korea', 'China'): B.name[k] = f'{f} {g}'; B.alias[k] |= {f, f'{g} {f}'}
        return k
    byname, lone, fam = collections.defaultdict(set), collections.defaultdict(set), collections.defaultdict(set)
    TEAM = {'Germany': ['Germany', 'West Germany'], 'Russia': ['Russia', 'Soviet Union'], 'Serbia': ['Serbia', 'Yugoslavia', 'Serbia and Montenegro'], 'Czech Republic': ['Czech Republic', 'Czechoslovakia']}
    NOW = {o: t for t, v in TEAM.items() for o in v}
    for r in squads.itertuples():
        k = person(r); B.fame[k] += 1; t = NOW.get(r.team_name, r.team_name); last_ = plain(r.family_name).lower().split()[-1]
        byname[plain(B.name[k]).lower(), t].add(k); fam[last_, t].add((k, r.y, plain(B.name[k])[0].lower()))
        if r.given_name in ('not applicable', ''): lone[plain(r.family_name).lower(), t].add(k)
    for r in apps.itertuples(): person(r); B.fame[r.player_id] += 1 + (r.y >= 1994) + (r.y >= 2010) + 2 * (r.stage_name in ('final', 'semi-finals'))

    # goals at the big tournaments, 2026 included
    g = pd.read_csv(DATA / 'goalscorers.csv', keep_default_na=False); m = pd.read_csv(DATA / 'results.csv', keep_default_na=False)
    m = m[m.home_score.astype(str).str.fullmatch(r'\d+(\.0)?')]
    m['n'] = m.home_score.astype(float) + m.away_score.astype(float); m['y'] = m.date.str[:4].astype(int)
    g = g.merge(m[['date', 'home_team', 'away_team', 'tournament', 'y', 'n']], on=['date', 'home_team', 'away_team'])
    own = g.own_goal.astype(str).str.upper() == 'TRUE'
    # the two sources write some names differently ("Edinho" and "Edino Nazareth Filho"), so match them by team as well
    def scorer(n, t, y):
        w = plain(n).lower(); hits = byname.get((w, t)) or lone.get((w.split()[0], t)) or {k for k, z, c in fam.get((w.split()[-1], t), ()) if abs(z - y) <= 10 and c == w[0]}
        if hits and len(hits) == 1: return next(iter(hits))
        k = ('g', n, t)
        if k not in B.name:
            B.name[k] = n; q = n.split()
            if len(q) == 2 and t in ('South Korea', 'North Korea', 'China'): B.alias[k] |= {q[0], f'{q[1]} {q[0]}'}
        return k
    gg = g[~own & (g.scorer != '') & (g.scorer != 'NA')].copy()
    big = {'FIFA World Cup', 'UEFA Euro', 'Copa América', 'African Cup of Nations', 'UEFA Nations League', 'AFC Asian Cup'}
    gg['k'] = [scorer(a, b, y) if c in big else None for a, b, c, y in zip(gg.scorer, gg.team, gg.tournament, gg.y)]
    for r in gg.itertuples():
        if r.k: B.fame[r.k] += 2 + 2 * (r.y >= 2006) + 2 * (r.tournament in ('FIFA World Cup', 'UEFA Euro'))
    # a tournament counts only if every goal has a scorer on record
    full = {}
    for t in big:
        a = m[m.tournament == t].groupby('y').n.sum(); b = g[(g.tournament == t) & (g.scorer != '') & (g.scorer != 'NA')].groupby('y').size()
        for y in a.index: full[t, y] = b.get(y, 0) == a[y]
    have = lambda t: gg[(gg.tournament == t)]
    W, E, C, A = have('FIFA World Cup'), have('UEFA Euro'), have('Copa América'), have('African Cup of Nations')
    # World Cups up to 2022: the World Cup database has the names people know
    gl = men(wc('goals')); [person(r) for r in gl.itertuples()]; wg = gl[gl.own_goal.astype(int) == 0]
    W = pd.concat([pd.DataFrame({'k': wg.player_id, 'y': wg.y, 'date': wg.match_date, 'team': wg.team_name.replace('West Germany', 'Germany'), 'minute': wg.minute_regulation, 'penalty': wg.penalty.astype(int) == 1}),
                   W[W.y > 2022].assign(penalty=lambda d: d.penalty.astype(str).str.upper() == 'TRUE')[['k', 'y', 'date', 'team', 'minute', 'penalty']]])
    for k in wg.player_id: B.fame[k] += 3
    for y, d in W.groupby('y'):
        if y >= 1978 and full['FIFA World Cup', y]: B.add('tournament', f'Scored at the {y} World Cup', d.k)
    for y, d in E.groupby('y'):
        if y >= 1996 and full['UEFA Euro', y]: B.add('tournament', f'Scored at Euro {2020 if y == 2021 else y}', d.k)
    for y, d in C.groupby('y'):
        if y >= 1999 and full['Copa América', y]: B.add('tournament', f'Scored at the {y} Copa América', d.k)
    for y, d in A.groupby('y'):
        if 2004 <= y < 2025 and full['African Cup of Nations', y]: B.add('tournament', f'Scored at the {({2022: 2021, 2024: 2023}).get(y, y)} Africa Cup of Nations', d.k)
    for t, d in W.groupby('team'): B.add('nation', f'Scored for {the(t)} at a World Cup', d.k, 8)
    fullE = all(full['UEFA Euro', y] for y in E.y.unique())
    if fullE:
        for t, d in E.groupby('team'):
            if t not in ('Russia', 'Serbia', 'Czech Republic', 'Germany'): B.add('nation', f'Scored for {the(t)} at a Euros finals', d.k, 8)
    hat = W.groupby(['k', 'date']).size(); B.add('feat', 'Scored a World Cup hat-trick', {k for (k, _), n in hat.items() if n >= 3})
    hat = E.groupby(['k', 'date']).size(); B.add('feat', 'Scored a hat-trick at a Euros finals', {k for (k, _), n in hat.items() if n >= 3})
    n = W.groupby('k').size(); B.add('feat', 'Scored five or more World Cup goals', n[n >= 5].index)
    n = E.groupby('k').size(); B.add('feat', 'Scored three or more goals at Euros finals', n[n >= 3].index)
    B.add('feat', 'Scored in both a World Cup and a Copa América', set(W.k) & set(C[C.y >= 1993].k) if all(full['Copa América', y] for y in C.y.unique()) else [])
    ps = W[W.penalty]; B.add('feat', 'Scored a World Cup penalty, shoot-outs not included, since 1990', ps[ps.y >= 1990].k)
    late = W[pd.to_numeric(W.minute, errors='coerce') >= 105]; B.add('feat', 'Scored in the second half of extra time at a World Cup', late.k)
    early = W[pd.to_numeric(W.minute, errors='coerce') <= 3]; B.add('feat', 'Scored in the first three minutes of a World Cup match', early.k)
    fams = {r.player_id: r.family_name for r in squads.itertuples()}
    def ab(k):
        q = plain(fams.get(k, B.name[k])).split(); return (q[0] if k not in fams and k[2] in ('South Korea', 'North Korea', 'China') else q[-1])[:1].upper()
    for L in 'EFIJKNOQUVWXYZ': B.add('letter', f'World Cup goalscorers with a surname starting with {L}', {k for k in W.k if ab(k) == L}, 6)

    # squads and match events, 1930 to 2022
    keep = {'Argentina', 'Brazil', 'England', 'France', 'Germany', 'Italy', 'Spain', 'Netherlands', 'Portugal', 'Belgium', 'Croatia', 'Uruguay', 'Mexico', 'United States', 'Denmark', 'Sweden', 'Nigeria', 'Ghana', 'Cameroon', 'Senegal', 'Ivory Coast', 'Colombia', 'Chile', 'Republic of Ireland', 'Scotland', 'Czech Republic', 'Turkey', 'Poland', 'Japan', 'South Korea', 'Morocco', 'Australia', 'Switzerland', 'Romania', 'Bulgaria'}
    for (y, t), d in squads.groupby(['y', 'team_name']):
        if y >= 1994 and t in keep: B.add('squad', f'In the {t} squad at the {y} World Cup', d.player_id)
    for y, d in squads[squads.position_code == 'GK'].groupby('y'):
        if y >= 1990: B.add('keeper', f'Goalkeepers in a squad at the {y} World Cup', d.player_id)
    gk = apps[apps.position_code == 'GK']
    for y, d in gk.groupby('y'):
        if y >= 1986: B.add('keeper', f'Goalkeepers who played at the {y} World Cup', d.player_id)
    bk = men(wc('bookings')); [person(r) for r in bk.itertuples()]
    off = bk[bk.sending_off.astype(int) == 1]
    for y, d in off.groupby('y'): B.add('red', f'Sent off at the {y} World Cup', d.player_id)
    for a, b in ((1970, 1990), (1994, 2002), (2006, 2022)): B.add('red', f'Sent off at a World Cup from {a} to {b}', off[(off.y >= a) & (off.y <= b)].player_id)
    B.add('red', 'Booked in a World Cup final, 1970 to 2022', bk[bk.stage_name == 'final'].player_id)
    og = gl[gl.own_goal.astype(int) == 1]; B.add('own', 'Scored an own goal at a World Cup, 1930 to 2022', og.player_id)
    B.add('own', 'Scored an own goal at a World Cup from 1998 to 2022', og[og.y >= 1998].player_id)
    pk = men(wc('penalty_kicks')); [person(r) for r in pk.itertuples()]
    miss = pk[pk.converted.astype(int) == 0]
    B.add('pens', 'Missed in a World Cup shoot-out, 1982 to 2022', miss.player_id)
    for a, b in ((1982, 1998), (2002, 2010), (2014, 2022)): B.add('pens', f'Missed in a World Cup shoot-out from {a} to {b}', miss[(miss.y >= a) & (miss.y <= b)].player_id)
    for t in ('Argentina', 'Brazil', 'England', 'France', 'Germany', 'Italy', 'Spain', 'Netherlands', 'Croatia', 'Uruguay'):
        B.add('pens', f'Took a World Cup shoot-out penalty for {the(t)}, 1982 to 2022', pk[pk.team_name.isin(TEAM.get(t, [t]))].player_id)
    fin = apps[apps.stage_name == 'final']
    B.add('final', 'Came off the bench in a World Cup final, 1970 to 2022', fin[(fin.substitute.astype(int) == 1)].player_id)
    for t in ('Argentina', 'Brazil', 'Germany', 'Italy', 'France', 'Netherlands'):
        B.add('final', f'Played for {the(t)} in a World Cup final from 1970 to 2022', fin[fin.team_name.isin(TEAM.get(t, [t]))].player_id)
    B.add('final', 'Goalkeepers who played in a World Cup final, 1970 to 2022', fin[fin.position_code == 'GK'].player_id)
    n = squads.groupby('player_id').y.nunique(); B.add('feat', 'In four or more World Cup squads, 1930 to 2022', n[n >= 4].index)
    # managers
    ma = men(wc('manager_appointments'))
    for r in ma.itertuples():
        k = r.manager_id; B.name[k] = r.family_name if r.given_name in ('not applicable', '') else f'{r.given_name} {r.family_name}'
        B.fame[k] += 5 + 4 * (r.y >= 2002) + 4 * (r.team_name in ('Brazil', 'England', 'Germany', 'Italy', 'France', 'Argentina', 'Spain', 'Netherlands', 'Portugal'))
    for y, d in ma.groupby('y'):
        if y >= 1990: B.add('boss', f'Managed a team at the {y} World Cup', d.manager_id)
    for c in ('Brazil', 'Argentina', 'Germany', 'Italy', 'France', 'Netherlands', 'Serbia', 'Spain', 'England', 'Portugal'):
        B.add('boss', f'Managers from {the(c)} who led any country at a World Cup, 1930 to 2022', ma[ma.country_name == c].manager_id)
    for t in ('Mexico', 'Brazil', 'Argentina', 'England', 'Italy', 'Spain', 'France', 'Saudi Arabia', 'South Korea', 'Cameroon', 'Netherlands', 'Uruguay', 'Belgium', 'United States', 'Switzerland'):
        B.add('boss', f'Managed {the(t)} at a World Cup, 1930 to 2022', ma[ma.team_name == t].manager_id)

    # Premier League, 2016-17 on. Clubs come from each match, so January moves count for both clubs.
    codes = {}
    mt = pd.read_csv(DATA / 'fpl/data/master_team_list.csv')
    for r in mt.itertuples(): codes[r.season, r.team] = r.team_name
    for f in sorted(glob.glob(str(DATA / 'fpl/data/*/teams.csv'))):
        s = f.split('/')[-2]
        for r in pd.read_csv(f).itertuples(): codes[s, r.id] = r.name
    LONG = {'Ipswich Town': 'Ipswich', 'Hull City': 'Hull', 'Coventry City': 'Coventry', 'Man Utd': 'Manchester United', 'Man City': 'Manchester City', 'Spurs': 'Tottenham', "Nott'm Forest": 'Nottingham Forest', 'Sheffield Utd': 'Sheffield United', 'Wolves': 'Wolves'}
    web, code, spelt, single = collections.defaultdict(set), {}, {}, set()          # code: a player's number that stays the same every season
    for f in sorted(glob.glob(str(DATA / 'fpl/data/*/players_raw.csv'))):
        s = f.split('/')[-2]
        for r in pd.read_csv(f, encoding_errors='replace').itertuples():
            w, whole = re.sub(r'^([^\W\d_]{1,3}\.)+\s*', '', str(r.web_name)).strip(), f'{r.first_name} {r.second_name}'; code[s, r.id] = r.code
            if '\ufffd' in w + whole: continue
            q, v = whole.split(), plain(whole).lower().split(); web[r.code] |= {whole, w}
            if len(w.split()) == 1 and len(q) > 1 and v[0] != plain(w).lower() and plain(w).lower() in v: single.add((r.code, w))   # Pépé is not Pepe
            if len(q) > 2 and '.' not in w and len(w) > 2:       # "Jorge Luiz Frello Filho" is Jorginho to everyone
                x = plain(w).lower().split(); whole = w if x[0] == v[0] or x[0] not in v else f'{q[0]} {w}'
            spelt[r.code] = whole
    rows = []
    for f in sorted(glob.glob(str(DATA / 'fpl/data/*/gws/merged_gw.csv'))):
        s = f.split('/')[-3]
        with open(f, encoding='utf-8', errors='replace') as fh: raw = fh.read()
        if '\ufffd' in raw: raw = open(f, encoding='latin-1').read()
        rd = list(csv.reader(raw.splitlines())); head = rd[0]; ix = {h: i for i, h in enumerate(head)}
        sides = {}; tmp = []
        for r in rd[1:]:
            if len(r) < len(head) - 9: continue
            get = lambda c: r[ix[c]]
            try: fx, home, opp, mins, gs = get('fixture'), get('was_home') == 'True', int(get('opponent_team')), int(float(get('minutes'))), int(float(get('goals_scored')))
            except ValueError: continue
            if 'position' in ix and get('position') == 'AM': continue
            sides[fx, not home] = opp
            if mins > 0: tmp.append((code.get((s, int(get('element')))), fx, home, mins, gs, int(get('red_cards') or 0), int(get('penalties_missed') or 0), int(get('own_goals') or 0)))
        for n, fx, home, *v in tmp:
            t = codes.get((s, sides.get((fx, home))))
            if t and n in spelt: rows.append((s, n, LONG.get(t, t), *v))
    P = pd.DataFrame(rows, columns=['s', 'n', 'club', 'mins', 'goals', 'red', 'pm', 'og'])
    known = collections.defaultdict(set)
    for (nm, t), ks in byname.items(): known[nm] |= ks
    OTHER = {'Danilo dos Santos de Oliveira', 'Marcus Oliveira Alencar', 'Norberto Bercique Gomes Betuncal'}      # share a one-word name with a World Cup player
    def pl(c):
        s = set() if web[c] & OTHER else {k for w in web[c] if (c, w) not in single for k in known.get(plain(w).lower(), ()) if last.get(k, 0) >= 2010}
        k = next(iter(s)) if len(s) == 1 else ('p', str(c)); B.name.setdefault(k, spelt[c]); B.alias[k] |= {w for w in web[c] if len(w) > 2}; return k
    last = squads.groupby('player_id').y.max().to_dict()
    one = {c: pl(c) for c in P.n.unique()}
    if '-v' in sys.argv: print([(B.name[k], sorted(web[c])) for c, k in one.items() if len(B.name[k].split()) == 1 and not isinstance(k, tuple)])
    P['k'] = P.n.map(one)
    for k, d in P.groupby('k'): B.fame[k] += d.mins.sum() / 1500 + d.goals.sum() / 2 + (4 if d.s.max() >= '2024' else 0)
    end = P.s.max(); done = [s for s in sorted(P.s.unique()) if s != end]
    Q = P; span = f'{done[0][:4]} to {int(end[:4])}'
    for c, d in Q.groupby('club'):
        B.add('club', f'Played in the Premier League for {c}, {span}', d.k)
        B.add('clubgoal', f'Scored in the Premier League for {c}, {span}', d[d.goals > 0].k, 8)
    cl = Q.groupby('k').club.agg(set); clubs = sorted(Q.club.unique())
    for i, x in enumerate(clubs):
        for y in clubs[i + 1:]: B.add('both', f'Premier League players for both {x} and {y}, {span}', {k for k, v in cl.items() if x in v and y in v}, 5)
    B.add('journey', f'Played for four or more Premier League clubs, {span}', {k for k, v in cl.items() if len(v) >= 4})
    for s, d in P[P.s.isin(done)].groupby('s'):
        n = d.groupby('k').goals.sum(); B.add('season', f'Scored 10 or more Premier League goals in {s[:4]}-{s[-2:]}', n[n >= 10].index)
        B.add('season', f'Sent off in the Premier League in {s[:4]}-{s[-2:]}', d[d.red > 0].k)
        B.add('season', f'Scored an own goal in the Premier League in {s[:4]}-{s[-2:]}', d[d.og > 0].k)
        B.add('season', f'Missed a Premier League penalty in {s[:4]}-{s[-2:]}', d[d.pm > 0].k)
    print('incomplete tournaments left out:', [k for k, v in full.items() if not v and k[1] >= 1990 and k[0] != 'AFC Asian Cup'], 'PL', span, len(P.k.unique()))
    B.write('long-shot')


# ---------------------------------------------------------------- F1
def f1():
    import yaml
    L = getattr(yaml, 'CSafeLoader', yaml.SafeLoader); S = DATA / 'f1db/src/data'
    load = lambda p: yaml.load(open(p, encoding='utf-8'), L)
    # circuits under the names people use
    TRACK = {'interlagos': 'Interlagos', 'imola': 'Imola', 'catalunya': 'Barcelona-Catalunya', 'mexico-city': 'Mexico City', 'montreal': 'Montreal', 'buenos-aires': 'Buenos Aires', 'clermont-ferrand': 'Clermont-Ferrand', 'sirius': 'Sochi', 'east-london': 'East London', 'bugatti': 'Le Mans Bugatti', 'dallas': 'Dallas Fair Park', 'marina-bay': 'Singapore', 'jacarepagua': 'Jacarepaguá'}
    B = Book(); DR, CO, CI, NA = ({}, {}, {}, {})
    for d, box in (('drivers', DR), ('constructors', CO), ('circuits', CI), ('countries', NA)):
        for p in (S / d).glob('*.yml'): x = load(p); box[x['id']] = x
    GP = {p.stem: load(p) for p in (S / 'grands-prix').glob('*.yml')}
    res, races = [], []
    for rd in sorted(S.glob('seasons/*/races/*')):
        if not (rd / 'race-results.yml').exists(): continue
        y = int(rd.parts[-3]); r = load(rd / 'race.yml'); races.append((y, r['grandPrixId'], r['circuitId']))
        pole = {x['driverId'] for x in load(rd / 'starting-grid-positions.yml') or [] if x['position'] == 1} if (rd / 'starting-grid-positions.yml').exists() else set()
        fast = {x['driverId'] for x in load(rd / 'fastest-laps.yml') or [] if x['position'] == 1} if (rd / 'fastest-laps.yml').exists() else set()
        for x in load(rd / 'race-results.yml'):
            res.append((y, r['id'], r['grandPrixId'], r['circuitId'], x['driverId'], x['constructorId'], str(x['position']), float(x.get('points') or 0), x['driverId'] in pole, x['driverId'] in fast, x.get('engineManufacturerId')))
    R = pd.DataFrame(res, columns='y race gp ci d c pos pts pole fast eng'.split())
    scored = set(R[R.pts > 0].d); R = R[R.gp != 'indianapolis']; end = R.y.max()
    every = R; R = R[~R.pos.isin(['DNQ', 'DNPQ', 'DNS', 'DNP', 'EX'])]
    for k, x in DR.items(): B.name[k] = x['name']; B.alias[k] |= {x['fullName']} if len(x['fullName'].split()) <= 4 else set()
    win, pod = R[R.pos == '1'], R[R.pos.isin(['1', '2', '3'])]
    st, wi, po = R.groupby('d').size(), win.groupby('d').size(), pod.groupby('d').size(); la = R.groupby('d').y.max(); fi = R.groupby('d').y.min()
    for d in every.d.unique(): B.fame[d] = st.get(d, 0) / 12 + 3 * wi.get(d, 0) + po.get(d, 0) + max(0, (la.get(d, 1950) - 1975)) * .5
    CN = lambda c: CO[c]['name']; adj = lambda n: {'new-zealand': 'New Zealand'}.get(n) or NA[n].get('demonym') or NA[n]['name']
    for c, d in R.groupby('c'): B.add('team', f'Started a Grand Prix for {CN(c)}', d.d, 8, 120)
    for c, d in pod.groupby('c'): B.add('teampod', f'Finished on the podium for {CN(c)}', d.d, 7)
    for c, d in win.groupby('c'): B.add('teampod', f'Won a Grand Prix for {CN(c)}', d.d, 7)
    for y, d in R.groupby('y'):
        if y >= 1968: B.add('year', f'Started a Grand Prix in {y}', d.d)
    for y, d in pod.groupby('y'):
        if y >= 1970: B.add('yearpod', f'Finished on the podium in {y}', d.d, 9)
    for n in {DR[d]['nationalityCountryId'] for d in R.d}:
        s = {d for d in R.d if DR[d]['nationalityCountryId'] == n}
        B.add('nation', f'{adj(n)} drivers who started a Grand Prix', s, 7)
        B.add('nation', f'{adj(n)} drivers who finished on a podium', s & set(pod.d), 7)
        if n in ('united-kingdom', 'italy', 'france', 'germany', 'brazil', 'united-states-of-america', 'japan'):
            for a in (1970, 1980, 1990, 2000): B.add('nation', f'{adj(n)} drivers who started a Grand Prix in the {a}s', s & set(R[(R.y >= a) & (R.y < a + 10)].d), 7)
    never = set(R.d) - set(win.d); W = set(win.d); PO = set(pod.d); PL = set(R[R.pole].d)
    for a in range(1950, 2030, 10):
        E = R[(R.y >= a) & (R.y < a + 10)]
        B.add('nowin', f'Raced in the {a}s, reached a podium in their career, never won', set(E.d) & PO & never, 7)
        B.add('winner', f'Won a Grand Prix in the {a}s', win[(win.y >= a) & (win.y < a + 10)].d, 7)
        if a < 2020: B.add('nowin', f'Made their Grand Prix debut in the {a}s and never scored a point', {d for d in R.d if a <= fi[d] < a + 10} - scored, 8)
    B.add('nowin', 'Finished on the podium but never won a Grand Prix', PO & never)
    B.add('nowin', 'Finished second in a Grand Prix but never won one', set(R[R.pos == '2'].d) - W)
    B.add('nowin', 'Set a fastest lap but never won a Grand Prix', set(R[R.fast].d) - W)
    B.add('nowin', 'Started from pole but never won a Grand Prix', PL - W)
    B.add('winner', 'Won exactly one Grand Prix', {d for d in W if wi[d] == 1}); B.add('winner', 'Won exactly two Grands Prix', {d for d in W if wi[d] == 2})
    B.add('winner', 'Won a Grand Prix but never started from pole', W - PL)
    B.add('winner', 'Finished on the podium exactly once', {d for d in PO if po[d] == 1})
    B.add('one', 'Started exactly one Grand Prix, since 1980', {d for d in R.d if st[d] == 1 and fi[d] >= 1980})
    B.add('one', 'Started 100 or more Grands Prix without a win', {d for d in never if st[d] >= 100})
    B.add('one', 'Entered a Grand Prix since 1980 but never started one', set(every[every.y >= 1980].d) - set(R.d))
    B.add('one', 'Drove for six or more constructors in Grands Prix', {d for d, n in R.groupby('d').c.nunique().items() if n >= 6})
    B.add('one', 'Drove for Ferrari in a Grand Prix and never won with them', set(R[R.c == 'ferrari'].d) - set(win[win.c == 'ferrari'].d))
    for g, d in win.groupby('gp'): B.add('gp', f"Won the {GP[g]['fullName'].replace(' Grand Prix', '')} Grand Prix", d.d, 12)
    for g, d in pod[pod.y >= 1980].groupby('gp'): B.add('gp', f"Finished on the podium at the {GP[g]['fullName'].replace(' Grand Prix', '')} Grand Prix{' since 1980' if win[win.gp == g].y.min() < 1980 else ''}", d.d, 16)
    for c, d in pod.groupby('ci'):
        if c in ('monaco', 'spa-francorchamps', 'monza', 'silverstone', 'suzuka', 'interlagos', 'hockenheimring', 'imola', 'estoril', 'adelaide', 'kyalami', 'zandvoort', 'nurburgring', 'jerez', 'watkins-glen', 'brands-hatch', 'magny-cours', 'sepang'): B.add('track', f"Finished on the podium at {TRACK.get(c, CI[c]['name'])}", d.d, 12)
    pair = R[['race', 'c', 'd', 'y']].drop_duplicates(); mm = pair.merge(pair, on=['race', 'c']); mm = mm[mm.d_x != mm.d_y]; mm = mm[mm.y_x >= 1968]
    for d, s in mm.groupby('d_x').d_y.agg(set).items():
        if fi[d] >= 1968: B.add('mates', f"Started a Grand Prix as a team-mate of {B.name[d]}", s, 7)
    for L_ in 'ACDEFGHIJKLNOPQRSTUVWZ': B.add('letter', f'Grand Prix starters with a surname beginning with {L_}', {d for d in R.d if plain(DR[d]['lastName'])[0].upper() == L_}, 8)
    for e in ('honda', 'renault', 'bmw', 'peugeot', 'yamaha', 'judd', 'lamborghini', 'hart', 'toyota', 'mugen-honda', 'alfa-romeo'):
        d = R[(R.eng == e) & (R.y >= 1977)]; n = load(S / f'engine-manufacturers/{e}.yml')['name'] if (S / f'engine-manufacturers/{e}.yml').exists() else None
        if n: B.add('engine', f'Raced with {n} engines, 1977 onwards', d.d, 8)
    # cars and tracks: their own kind of answer
    cc = R.groupby('c').agg(n=('race', 'nunique'), last=('y', 'max')); cw = win.groupby('c').size()
    for c in cc.index:
        k = 'c:' + c; B.name[k] = CN(c); B.fame[k] = cc.n[c] / 12 + 3 * cw.get(c, 0) + max(0, cc['last'][c] - 1975) * .5
        B.alias[k] |= {w for w in [CO[c]['name'].split('-')[0] if '-' in CO[c]['name'] else ''] if len(w) > 3}
    for a in range(1960, 2030, 10): B.add('cars', f'Constructors that started a Grand Prix in the {a}s', {'c:' + c for c in R[(R.y >= a) & (R.y < a + 10)].c}, 8)
    B.add('cars', 'Constructors that won a Grand Prix', {'c:' + c for c in win.c}); B.add('cars', 'Constructors that reached a podium but never won', {'c:' + c for c in set(pod.c) - set(win.c)})
    B.add('cars', 'Constructors from Italy that started a Grand Prix', {'c:' + c for c in R.c if CO[c]['countryId'] == 'italy'})
    B.add('cars', 'Constructors since 1975 that never scored a point', {'c:' + c for c in set(R[R.y >= 1975].c) - set(R[R.pts > 0].c)})
    CALLED = {'catalunya': ['Barcelona'], 'spielberg': ['A1-Ring', 'Osterreichring', 'Red Bull Ring'], 'mexico-city': ['Mexico City'], 'yas-marina': ['Abu Dhabi'], 'bahrain': ['Sakhir'], 'melbourne': ['Melbourne'], 'marina-bay': ['Singapore'], 'buddh': ['India', 'Greater Noida'], 'yeongam': ['Korea', 'Yeongam'], 'interlagos': ['Interlagos'], 'austin': ['Austin', 'Circuit of the Americas'], 'sirius': ['Sochi'], 'dallas': ['Dallas'], 'montreal': ['Montreal'], 'hungaroring': ['Budapest'], 'madring': ['Madrid'], 'lusail': ['Losail', 'Qatar'], 'spa-francorchamps': ['Spa']}
    T = pd.DataFrame(races, columns=['y', 'gp', 'ci']); tn = T.groupby('ci').agg(n=('y', 'size'), last=('y', 'max'))
    for c in tn.index:
        k = 't:' + c; x = CI[c]; B.name[k] = TRACK.get(c, x['name']); B.alias[k].add(x['name']); B.fame[k] = tn.n[c] + max(0, tn['last'][c] - 1975) * .7
        B.alias[k] |= {x['fullName'], x['placeName']} | set(x.get('previousNames') or []) | set(CALLED.get(c, ()))
    for a in range(1950, 2030, 10): B.add('tracks', f'Circuits that held a World Championship race in the {a}s', {'t:' + c for c in T[(T.y >= a) & (T.y < a + 10)].ci}, 8)
    B.add('tracks', 'Circuits that held exactly one World Championship race', {'t:' + c for c in tn.index if tn.n[c] == 1}, 5)
    B.add('tracks', 'Circuits in the United States that held a World Championship race', {'t:' + c for c in tn.index if CI[c]['countryId'] == 'united-states-of-america'}, 6)
    B.add('tracks', 'Street circuits that held a World Championship race', {'t:' + c for c in tn.index if CI[c]['type'] == 'STREET'}, 8)
    B.add('tracks', 'Circuits last used before 2000', {'t:' + c for c in tn.index if tn['last'][c] < 2000}, 8)
    print('F1 to', end, len(set(R[R.y == end].race)), 'races')
    B.write('full-lap')


# ---------------------------------------------------------------- cricket
def cricket():
    import pyreadr
    B = Book(); X = DATA / 'cr'
    meta = pyreadr.read_r(str(X / 'robjhyndman_cricketdata/data/player_meta.rda'))['player_meta']
    M = {r.unique_name: r for r in meta.itertuples()}
    MORE = {'V Suryavanshi': 'Vaibhav Suryavanshi', 'A Mhatre': 'Ayush Mhatre', 'R Minz': 'Robin Minz', 'V Puthur': 'Vignesh Puthur', 'R Smaran': 'Ravichandran Smaran', 'M Tiwari': 'Madhav Tiwari', 'DS Rathi': 'Digvesh Rathi', 'DV Malewar': 'Danish Malewar', 'RS Ghosh': 'Ramakrishna Ghosh', 'MD Choudhary': 'Mukesh Choudhary', 'T Dahiya': 'Tejasvi Dahiya', 'PP Hinge': 'Praful Hinge',
            'M Muralidaran': 'Muttiah Muralidaran', 'KC Wessels': 'Kepler Wessels', 'DC Jurel': 'Dhruv Jurel', 'LJ Tucker': 'Lorcan Tucker', 'U Afzaal': 'Usman Afzaal', 'RD King': 'Reon King', 'JR Bracey': 'James Bracey', 'PW Hasaranga': 'Wanindu Hasaranga', 'Sir RJ Hadlee': 'Richard Hadlee', 'TP Kamungozi': 'Tafadzwa Kamungozi', 'Yousuf Youhana': 'Mohammad Yousuf', 'Asghar Afghan': 'Asghar Afghan'}
    SAME = {'Navdeep Saini': 'NA Saini', 'Arshad Khan': 'Mohd Arshad Khan', 'Yousuf Youhana': 'Mohammad Yousuf', 'M Muralidaran': 'M Muralitharan', 'PW Hasaranga': 'PWH de Silva', 'Shahadat Hossain (3)': 'Shahadat Hossain'}
    # the names people use, where the register has only initials and a formal full name
    CALL = dict(x.split('=') for x in """MS Dhoni=MS Dhoni|AB de Villiers=AB de Villiers|KL Rahul=KL Rahul|JP Duminy=JP Duminy|VVS Laxman=VVS Laxman|F du Plessis=Faf du Plessis|PWH de Silva=Wanindu Hasaranga|CV Varun=Varun Chakravarthy|DPMD Jayawardene=Mahela Jayawardene|KC Sangakkara=Kumar Sangakkara|SL Malinga=Lasith Malinga|M Muralitharan=Muttiah Muralitharan|M Theekshana=Maheesh Theekshana|BA Stokes=Ben Stokes|JE Root=Joe Root|JC Buttler=Jos Buttler|SM Curran=Sam Curran|TK Curran=Tom Curran|JM Bairstow=Jonny Bairstow|SCJ Broad=Stuart Broad|MM Ali=Moeen Ali|AU Rashid=Adil Rashid|SK Warne=Shane Warne|MEK Hussey=Mike Hussey|DJ Hussey=David Hussey|WPUJC Vaas=Chaminda Vaas|HMRKB Herath=Rangana Herath|MDKJ Perera=Kusal Perera|NLTC Perera=Thisara Perera|BKG Mendis=Kusal Mendis|BMAJ Mendis=Ajantha Mendis|AD Mathews=Angelo Mathews|LD Chandimal=Dinesh Chandimal|FDM Karunaratne=Dimuth Karunaratne|PA de Silva=Aravinda de Silva|DM de Silva=Dhananjaya de Silva|LPC Silva=Chamara Silva|CRD Fernando=Dilhara Fernando|KMDN Kulasekara=Nuwan Kulasekara|DNT Zoysa=Nuwan Zoysa|ST Jayasuriya=Sanath Jayasuriya|TM Dilshan=Tillakaratne Dilshan|MF Maharoof=Farveez Maharoof|HDRL Thirimanne=Lahiru Thirimanne|PVD Chameera=Dushmantha Chameera|M Pathirana=Matheesha Pathirana|TT Samaraweera=Thilan Samaraweera|MS Atapattu=Marvan Atapattu|HP Tillakaratne=Hashan Tillakaratne|HAPW Jayawardene=Prasanna Jayawardene|RS Kaluwitharana=Romesh Kaluwitharana|DJ Bravo=Dwayne Bravo|KA Pollard=Kieron Pollard|AD Russell=Andre Russell|SP Narine=Sunil Narine|CH Gayle=Chris Gayle|N Pooran=Nicholas Pooran|DJG Sammy=Daren Sammy|S Chanderpaul=Shivnarine Chanderpaul|CPS Chauhan=Chetan Chauhan|WP Saha=Wriddhiman Saha|SS Iyer=Shreyas Iyer|VR Iyer=Venkatesh Iyer|SV Samson=Sanju Samson|RV Uthappa=Robin Uthappa|RD Gaikwad=Ruturaj Gaikwad|UBT Chand=Unmukt Chand|IK Pathan=Irfan Pathan|YK Pathan=Yusuf Pathan|PP Chawla=Piyush Chawla|YS Chahal=Yuzvendra Chahal|B Sai Sudharsan=Sai Sudharsan|R Sai Kishore=Sai Kishore|M Prasidh Krishna=Prasidh Krishna|DB Ravi Teja=Ravi Teja|Y Venugopal Rao=Venugopal Rao|R Vinay Kumar=Vinay Kumar|KS Bharat=KS Bharat|LRPL Taylor=Ross Taylor|TWM Latham=Tom Latham|DL Vettori=Daniel Vettori|MJ Guptill=Martin Guptill|JDP Oram=Jacob Oram|SPD Smith=Steve Smith|PJ Cummins=Pat Cummins|GJ Maxwell=Glenn Maxwell|MR Marsh=Mitchell Marsh|SE Marsh=Shaun Marsh|TM Head=Travis Head|NM Coulter-Nile=Nathan Coulter-Nile|SM Katich=Simon Katich|BJ Hodge=Brad Hodge|GB Hogg=Brad Hogg|Q de Kock=Quinton de Kock|HH Gibbs=Herschelle Gibbs|JH Kallis=Jacques Kallis|SM Pollock=Shaun Pollock|M Ntini=Makhaya Ntini|HM Amla=Hashim Amla|AB Dinda=Ashok Dinda|KH Pandya=Krunal Pandya|HH Pandya=Hardik Pandya|M Jansen=Marco Jansen|AS Roy=Anukul Roy|J Syed Mohammad=Syed Mohammad|RE van der Merwe=Roelof van der Merwe|RN ten Doeschate=Ryan ten Doeschate|KJ O'Brien=Kevin O'Brien|NJ O'Brien=Niall O'Brien|EJG Morgan=Eoin Morgan|MJ McClenaghan=Mitchell McClenaghan|C de Grandhomme=Colin de Grandhomme|BB McCullum=Brendon McCullum|NL McCullum=Nathan McCullum|D Wiese=David Wiese|JJ Roy=Jason Roy|AD Hales=Alex Hales|CJ Jordan=Chris Jordan|SW Billings=Sam Billings|LE Plunkett=Liam Plunkett|DJ Willey=David Willey|TS Mills=Tymal Mills|SM Harwood=Shane Harwood|JR Hopes=James Hopes|BCJ Cutting=Ben Cutting|DT Christian=Dan Christian|TG Southee=Tim Southee|LH Ferguson=Lockie Ferguson|JDS Neesham=Jimmy Neesham|C Munro=Colin Munro|HMCM Bandara=Malinga Bandara|RP Arnold=Russel Arnold|WU Tharanga=Upul Tharanga|CK Kapugedera=Chamara Kapugedera|KMA Paul=Keemo Paul|OC McCoy=Obed McCoy|AS Joseph=Alzarri Joseph|KD Karthik=Dinesh Karthik|RA Jadeja=Ravindra Jadeja|UT Yadav=Umesh Yadav|RP Singh=RP Singh|RJ Shastri=Ravi Shastri|SR Waugh=Steve Waugh|A Flower=Andy Flower|GW Flower=Grant Flower|MD Shanaka=Dasun Shanaka|MD Gunathilaka=Danushka Gunathilaka|PADLR Sandakan=Lakshan Sandakan|CBRLS Kumara=Lahiru Kumara|N Dickwella=Niroshan Dickwella|S Samarawickrama=Sadeera Samarawickrama|BOP Fernando=Oshada Fernando|MVT Fernando=Vishwa Fernando|CAK Rajitha=Kasun Rajitha|A Dananjaya=Akila Dananjaya|ARS Silva=Roshen Silva|RIC Holder=Roland Holder|JEC Franklin=James Franklin|DAJ Bracewell=Doug Bracewell|BKJ=BKJ|TM Srivastava=Tanmay Srivastava|MJ Clarke=Michael Clarke|VVS=VVS|JC Archer=Jofra Archer|LS Livingstone=Liam Livingstone|HV Patel=Harshal Patel|AR Patel=Axar Patel|SK Raina=Suresh Raina|MK Pandey=Manish Pandey|AT Rayudu=Ambati Rayudu|SA Yadav=Suryakumar Yadav|RG Sharma=Rohit Sharma""".split('|'))
    def formal(n):
        r = M.get(n); return r.full_name if r is not None and isinstance(r.full_name, str) else ''
    def called(n):
        if n in CALL or n in MORE: return CALL.get(n) or MORE[n]
        q, f = n.split(), formal(n).split()
        if len(q) > 1 and q[0].isupper() and len(q[0]) <= 2 and f and f[0][0] == q[0][0] and len(f) > 1: return ' '.join([f[0], *q[1:]])
        return n
    def who(n):
        n = SAME.get(n.strip(), n.strip()); k = re.sub(r' \(\d\)$| snr$| jnr$', '', n) if n not in M else n
        if k not in B.name:
            tidy = lambda x: re.sub(r' \(\d\)$', '', x)
            B.name[k] = tidy(called(k)); B.alias[k] |= {x for x in (tidy(k), formal(k)) if x and x.split()[-1] == tidy(k).split()[-1]}
        return k
    def test_who(n, c):
        k = who(n); r = M.get(k)
        if r is None or r.country == c: return k
        k2 = f'{k}|{c}'; B.name[k2] = 'Stuart Williams' if k2 == 'SC Williams|West Indies' else B.name[k] if len(k.split()[0]) > 2 else k; B.alias[k2] |= {k}; return k2
    land = lambda k: getattr(M.get(k), 'country', None); style = lambda k: str(getattr(M.get(k), 'bowling_style', '')).lower()

    I = pd.read_csv(X / 'ritesh-ojha_IPL-DATASET/csv/Match_Info.csv', keep_default_na=False); D = pd.read_csv(X / 'ritesh-ojha_IPL-DATASET/csv/Ball_By_Ball_Match_Data.csv', keep_default_na=False)
    fr = {'Delhi Daredevils': 'Delhi Capitals', 'Kings XI Punjab': 'Punjab Kings', 'Royal Challengers Bangalore': 'Royal Challengers Bengaluru', 'Rising Pune Supergiants': 'Rising Pune Supergiant'}
    say = {'Delhi Capitals': 'Delhi', 'Punjab Kings': 'Punjab', 'Royal Challengers Bengaluru': 'RCB', 'Mumbai Indians': 'Mumbai', 'Chennai Super Kings': 'Chennai', 'Kolkata Knight Riders': 'KKR', 'Rajasthan Royals': 'Rajasthan', 'Lucknow Super Giants': 'Lucknow', 'Sunrisers Hyderabad': 'Sunrisers', 'Kochi Tuskers Kerala': 'Kochi'}
    N = lambda t: say.get(t, t); I['y'] = I.match_date.str[:4].astype(int); yr = dict(zip(I.match_number, I.y)); rows = []
    for r in I.itertuples():
        for t, ps in ((r.team1, r.team1_players), (r.team2, r.team2_players)):
            for p in ps.split(', '): rows.append((r.match_number, r.y, fr.get(t, t), who(p)))
    A = pd.DataFrame(rows, columns=['m', 'y', 't', 'k']); side = {(m, k): t for m, y, t, k in rows}; end = A.y.max()
    for c in ('Batter', 'Bowler', 'NonStriker'): D[c] = D[c].map(who)
    D['out'] = [who(x) if x not in ('NA', '') else '' for x in D.PlayerOut]; D['y'] = D.ID.map(yr); D['t'] = D.BattingTeam.map(lambda t: fr.get(t, t)); D = D[D.Innings <= 2]
    D['wk'] = D.Kind.isin(['caught', 'bowled', 'lbw', 'caught and bowled', 'stumped', 'hit wicket'])
    run = D.groupby(['ID', 'Batter', 't']).BatsmanRun.sum().reset_index(); wk = D[D.wk].groupby(['ID', 'Bowler']).size().reset_index(name='w')
    for k, v in A.groupby('k').size().items(): B.fame[k] += v / 4
    for k, v in run.groupby('Batter').BatsmanRun.sum().items(): B.fame[k] += v / 90
    for k, v in wk.groupby('Bowler').w.sum().items(): B.fame[k] += v / 3
    for k, v in A.groupby('k').y.max().items(): B.fame[k] += max(0, v - 2015)
    ABROAD = {'Australia', 'South Africa', 'England', 'New Zealand', 'West Indies', 'Sri Lanka', 'Bangladesh', 'Afghanistan', 'Pakistan', 'Zimbabwe', 'Ireland', 'Netherlands', 'Namibia', 'Singapore', 'Nepal'}
    for t, d in A.groupby('t'):
        B.add('ipl', f'Played for {N(t)} in the IPL', d.k, 10, 200)
        for a, b in ((2008, 2012), (2013, 2017), (2018, 2022), (2023, end)):
            if d.y.between(a, b).any(): B.add('iplera', f'Played for {N(t)} in the IPL between {a} and {b}', d[d.y.between(a, b)].k, 10)
        ov = {k for k in d.k if land(k) in ABROAD}; B.add('overseas', f'Overseas players who appeared for {N(t)} in the IPL', ov, 8)
    ts = A.groupby('k').t.agg(set); teams = sorted(A.t.unique())
    for i, x in enumerate(teams):
        for y in teams[i + 1:]: B.add('both', f'Played for both {N(x)} and {N(y)} in the IPL', {k for k, v in ts.items() if x in v and y in v}, 8)
    B.add('feat', 'Played for five or more IPL franchises', {k for k, v in ts.items() if len(v) >= 5})
    for c in ('Australia', 'South Africa', 'England', 'New Zealand', 'West Indies', 'Sri Lanka', 'Bangladesh', 'Afghanistan', 'Pakistan'): B.add('country', f'Players from {"the West Indies" if c == "West Indies" else c} who appeared in the IPL', {k for k in A.k if land(k) == c}, 6)
    run['y'] = run.ID.map(yr); hund = run[run.BatsmanRun >= 100]
    B.add('ton', 'Scored an IPL hundred', hund.Batter); B.add('ton', 'Overseas players with an IPL hundred', {k for k in hund.Batter if land(k) not in ('India', None)})
    for t, d in run[run.BatsmanRun >= 50].groupby('t'): B.add('fifty', f'Scored a fifty for {N(t)} in the IPL', d.Batter, 8)
    B.add('fer', 'Took five wickets in an IPL match', wk[wk.w >= 5].Bowler); wk['y'] = wk.ID.map(yr)
    for y, d in wk[wk.w >= 4].groupby('y'): B.add('fer', f'Took four or more wickets in an IPL match in {y}', d.Bowler, 7)
    hs = set()
    for (m_, inn, b), d in D.sort_values(['ID', 'Innings', 'Overs', 'BallNumber'], kind='stable').groupby(['ID', 'Innings', 'Bowler'], sort=False):
        w = d[~d.ExtraType.isin(['wides', 'noballs']) | d.wk].wk.tolist()
        if any(all(w[i:i + 3]) for i in range(len(w) - 2)): hs.add(b)
    B.add('feat', 'Took an IPL hat-trick', hs)
    fin = I.sort_values('match_date').groupby('y').tail(1); F = set(fin.match_number); Df = D[D.ID.isin(F)]
    B.add('final', 'Took a wicket in an IPL final', Df[Df.wk].Bowler); B.add('final', 'Hit a six in an IPL final', Df[(Df.BatsmanRun == 6)].Batter); B.add('final', 'Played in an IPL final', A[A.m.isin(F)].k, 6, 240)
    ff = run[run.ID.isin(F) & (run.BatsmanRun >= 50)]; B.add('final', 'Scored a fifty in an IPL final', ff.Batter)
    champs = {(r.match_number, fr.get(r.winner, r.winner)) for r in fin.itertuples()}; B.add('final', 'Played in a winning team in an IPL final', {k for m_, t, k in zip(A.m, A.t, A.k) if (m_, t) in champs})
    B.add('final', 'Out for a duck in an IPL final', {o for m_, o in zip(Df.ID, Df.out) if o and run[(run.ID == m_) & (run.Batter == o)].BatsmanRun.sum() == 0})
    first = D.sort_values(['ID', 'Innings', 'Overs', 'BallNumber'], kind='stable').groupby(['ID', 'Innings']).first().reset_index()
    for t, d in first.groupby('t'): B.add('open', f'Opened the batting for {N(t)} in the IPL', set(d.Batter) | set(d.NonStriker), 10)
    for s in ('V Kohli', 'MS Dhoni', 'RG Sharma', 'AB de Villiers', 'CH Gayle', 'SK Raina', 'DA Warner', 'S Dhawan', 'SR Tendulkar', 'KL Rahul', 'AD Russell', 'SV Samson', 'JC Buttler', 'SA Yadav', 'G Gambhir', 'KA Pollard', 'RR Pant', 'V Sehwag', 'HH Pandya', 'F du Plessis', 'YK Pathan', 'SR Watson', 'BB McCullum'):
        B.add('dismiss', f'Dismissed {B.name.get(s, s)} in the IPL', D[(D.out == s) & D.wk].Bowler, 10)
    for s in ('JJ Bumrah', 'SL Malinga', 'R Ashwin', 'Rashid Khan', 'SP Narine', 'B Kumar', 'YS Chahal', 'DW Steyn', 'Z Khan', 'A Mishra', 'RA Jadeja', 'TA Boult', 'Mohammed Shami', 'K Rabada', 'Harbhajan Singh'):
        B.add('dismiss', f'Dismissed by {B.name.get(s, s)} in the IPL', D[(D.Bowler == s) & D.wk].out, 10)
    st = D[D.Kind == 'stumped']; mom = I[~I.player_of_match.isin(['NA', ''])].copy(); mom['k'] = mom.player_of_match.map(who); mom['t'] = [side.get((a, b)) for a, b in zip(mom.match_number, mom.k)]; mom = mom[mom.t.notna()]
    for y, d in mom.groupby('y'): B.add('mom', f'Player of the match in an IPL game in {y}', d.k, 10)
    for t, d in mom.groupby('t'): B.add('mom', f'Player of the match for {N(t)} in the IPL', d.k, 9)
    for y in A.y.unique():
        n = D[D.y == y].groupby('Batter').BatsmanRun.sum(); B.add('season', f'Scored 400 or more runs in IPL {y}', n[n >= 400].index); w = D[(D.y == y) & D.wk].groupby('Bowler').size(); B.add('season', f'Took 15 or more wickets in IPL {y}', w[w >= 15].index)
    six = D[D.BatsmanRun == 6].groupby('Batter').size(); B.add('feat', 'Hit 100 or more IPL sixes', six[six >= 100].index); w = D[D.wk].groupby('Bowler').size(); B.add('feat', 'Took 100 or more IPL wickets', w[w >= 100].index)
    B.add('feat', 'Left-arm quicks who took an IPL wicket', {k for k in w.index if re.search(r'left.arm (fast|medium)', style(k))}); B.add('feat', 'Leg-spinners who took an IPL wicket', {k for k in w.index if 'legbreak' in style(k)})

    # Men's World Cup, one-day
    q = collections.defaultdict(set)
    for f in glob.glob(str(X / 'wc/**/*.json'), recursive=True):
        j = json.load(open(f)); y = int(j['info']['dates'][0][:4])
        for t, ps in j['info']['players'].items():
            for p in ps: k = who(p); q['p', y, t].add(k); B.fame[k] += .5
        for inn in j['innings']:
            if inn.get('super_over'): continue
            rn, ww = collections.Counter(), collections.Counter()
            for o in inn['overs']:
                for b in o['deliveries']:
                    rn[who(b['batter'])] += b['runs']['batter']
                    if b['runs']['batter'] == 6 and not b['runs'].get('non_boundary'): q['six', y].add(who(b['batter']))
                    for z in b.get('wickets', []):
                        if z['kind'] in ('caught', 'bowled', 'lbw', 'caught and bowled', 'stumped', 'hit wicket'): ww[who(b['bowler'])] += 1
            for k, v in rn.items():
                if v >= 50: q['50', y].add(k)
                if v >= 100: q['100', y].add(k); B.fame[k] += 2
            for k, v in ww.items():
                q['w', y].add(k)
                if v >= 4: q['4', y].add(k)
    # every match of these two is on record (2007 is one abandoned game short)
    for y in (2007, 2011):
        B.add('odi', f'Scored a fifty at the {y} World Cup', q['50', y]); B.add('odi', f'Scored a hundred at the {y} World Cup', q['100', y]); B.add('odi', f'Took four or more wickets in a match at the {y} World Cup', q['4', y]); B.add('odi', f'Hit a six at the {y} World Cup', q['six', y]); B.add('odi', f'Took a wicket at the {y} World Cup', q['w', y])
        for t in ('India', 'Australia', 'England', 'Pakistan', 'Sri Lanka', 'New Zealand', 'South Africa', 'West Indies', 'Bangladesh', 'Zimbabwe', 'Ireland', 'Kenya', 'Netherlands', 'Canada', 'Scotland', 'Bermuda'):
            B.add('odisquad', f'Played for {"the " + t if t in ("West Indies", "Netherlands") else t} at the {y} World Cup', q['p', y, t], 11)

    # Test cricket, 1990 to 2023
    T = pd.read_csv(glob.glob(str(X / 'Bhag*/Datasets/TEST*'))[0]); T['a'] = T.span.str[:4].astype(int); T['z'] = T.span.str[-4:].astype(int); T['hs'] = pd.to_numeric(T.highest_score.astype(str).str.strip('*'), errors='coerce').fillna(0)
    NM = dict(ENG='England', WI='the West Indies', PAK='Pakistan', IND='India', SL='Sri Lanka', AUS='Australia', NZ='New Zealand', SA='South Africa', ZIM='Zimbabwe', BAN='Bangladesh', AFG='Afghanistan', IRE='Ireland')
    T['k'] = [test_who(n, NM[c].replace('the ', '')) for n, c in zip(T.name, T.country)]
    tw = pd.read_csv(glob.glob(str(X / 'Bhag*/Datasets/Test wickets.csv'))[0]); wks = {who(n): w for n, w in zip(tw.Player, tw.Wickets)}
    for r in T.itertuples(): B.fame[r.k] += r.matches / 4 + r.runs / 250 + r.century * 1.5 + max(0, r.z - 2010) * .4
    for k, w in wks.items(): B.fame[k] += w / 12
    for c, d in T.groupby('country'):
        n = NM[c]; B.add('test', f'Scored a Test hundred for {n}, 1990 to 2023', d[d.century > 0].k)
        for a, b in ((1997, 2004), (2005, 2012), (2013, 2019)): B.add('cap', f'Made their Test debut for {n} from {a} to {b}', d[(d.a >= a) & (d.a <= b)].k)
        B.add('cap', f'Won exactly one Test cap, for {n}, from 1997 to 2015', d[(d.matches == 1) & (d.a >= 1997) & (d.z <= 2015)].k)
        B.add('test', f'Scored a Test double hundred for {n}, 1990 to 2023', d[d.hs >= 200].k)
        B.add('test', f'Test career best in the nineties, for {n}, careers from 1997 to 2020', d[(d.hs.between(90, 99)) & (d.a >= 1997) & (d.z <= 2020)].k)
    old = T[(T.a >= 1997) & (T.z <= 2020)]
    B.add('test', 'Scored a Test triple hundred, 1990 to 2023', T[T.hs >= 300].k); B.add('test', 'Finished with exactly one Test hundred, careers from 1997 to 2020', old[old.century == 1].k); B.add('test', 'Highest Test score between 100 and 105, careers from 1997 to 2020', old[old.hs.between(100, 105)].k)
    B.add('test', 'Averaged 50 or more in at least 20 Tests, 1990 to 2023', T[(T.matches >= 20) & (T.average >= 50)].k); B.add('test', 'Played 100 or more Tests between 1990 and 2023', T[T.matches >= 100].k); B.add('test', 'Made 20 or more Test ducks, 1990 to 2023', T[T.ducks >= 20].k)
    B.add('test', 'Played 50 or more Tests without a hundred, 1990 to 2023', T[(T.matches >= 50) & (T.century == 0)].k)
    allk = set(A.k) | set(T.k)
    for L_ in 'EFGIJLNOQTUVWYZ': B.add('letter', f'Played in the IPL, with a surname starting with {L_}', {k for k in A.k if plain(B.name[k]).split()[-1][0].upper() == L_}, 7)
    B.add('feat', 'Played both Test cricket for England and in the IPL', set(T[T.country == 'ENG'].k) & set(A.k)); B.add('feat', 'Played both Test cricket for New Zealand and in the IPL', set(T[T.country == 'NZ'].k) & set(A.k))
    print('IPL to', end, len(I), 'matches; hat-tricks', len(hs), 'unnamed', sorted(k for k in A.k.unique() if k not in M and k not in MORE)[:30])
    B.write('sky-high')


if __name__ == '__main__':
    for g in [a for a in sys.argv[2:] if a != '-v'] or ['football', 'f1', 'cricket']:
        globals()[g]()
