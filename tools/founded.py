"""Build data/founded.json: the founding year (Wikidata P571, "inception") of every place on the four walls.

    python3 tools/founded.py [out]

Reads each sister wall's own data from GitHub, so this portal never re-harvests the places themselves;
it only adds the one fact the sister walls don't keep. Runs weekly in .github/workflows/founded.yml.
Output: {"retrieved": date, "archives": {"Q123": 1891, ...}, ..., "md": {"archives": {"Q123": "03-11"}, ...}}
"md" holds the month and day of founding, only where Wikidata records the date to the day (for "On this day").
"""
import json, re, sys, time, urllib.parse, urllib.request
from datetime import date

WALLS = ['archives', 'galleries', 'museums', 'libraries', 'gardens', 'heritage', 'theatres', 'science-centres', 'manuscripts', 'bookshops', 'radio']
RAW = 'https://raw.githubusercontent.com/servantsofknowledge/wall-of-{0}/main/data/{1}.json'
UA = {'User-Agent': 'grand-wall-of-glam-data/1.0 (open data project)', 'Accept': 'application/sparql-results+json'}


def get(url):
    return json.loads(urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': UA['User-Agent']}), timeout=180).read())


def sparql(query, tries=6):
    for attempt in range(tries):
        try:
            body = urllib.request.urlopen(urllib.request.Request('https://query.wikidata.org/sparql', urllib.parse.urlencode({'query': query}).encode(), UA), timeout=120).read()
            return json.loads(body)['results']['bindings']
        except Exception as error:  # 429s and timeouts: back off
            print('retry', error, file=sys.stderr)
            time.sleep(10 * (attempt + 1))
    raise SystemExit('Wikidata did not answer')


def year(value):
    """'1891-01-01T00:00:00Z' -> 1891, '-0300-01-01T00:00:00Z' -> -300; None if it isn't a date."""
    m = re.match(r'(-?)0*(\d+)-', value)
    return m and int(m[1] + m[2])


def qids(wall):
    world = get(RAW.format(wall, 'world-' + wall))
    col = world['fields'].index('wikidata')
    ids = {row[col] for row in world.get(wall, []) if re.fullmatch(r'Q\d+', row[col] or '')}
    ids |= {a['wikidata'] for a in get(RAW.format(wall, wall))[wall] if re.fullmatch(r'Q\d+', a.get('wikidata') or '')}
    return sorted(ids)


def main(out):
    result, md = {'retrieved': date.today().isoformat()}, {}
    for wall in WALLS:
        ids, years, days = qids(wall), {}, {}
        for i in range(0, len(ids), 400):
            values = ' '.join('wd:' + q for q in ids[i:i + 400])
            for b in sparql(f'SELECT ?i ?d ?p WHERE {{ VALUES ?i {{ {values} }} ?i p:P571/psv:P571 [ wikibase:timeValue ?d ; wikibase:timePrecision ?p ] }}'):
                q, y = b['i']['value'].rsplit('/', 1)[1], year(b['d']['value'])
                if y is None or not -4000 < y <= date.today().year or y > years.get(q, y):
                    continue  # several inception dates: keep the earliest
                if y < years.get(q, y + 1):
                    days.pop(q, None)
                years[q] = y
                if int(b['p']['value']) >= 11:  # precision 11 = day
                    days[q] = b['d']['value'].lstrip('-').split('T')[0][-5:]
            time.sleep(0.2)
        print(wall, len(ids), 'places,', len(years), 'with a founding year,', len(days), 'with the day')
        assert len(ids) < 1000 or len(years) > 100, f'only {len(years)} years for {wall}: refusing to overwrite'
        result[wall], md[wall] = years, days
    result['md'] = md
    json.dump(result, open(out, 'w'), separators=(',', ':'), sort_keys=True)


if __name__ == '__main__':
    assert year('1891-01-01T00:00:00Z') == 1891 and year('-0300-01-01T00:00:00Z') == -300 and year('0012-05-01T00:00:00Z') == 12
    main(sys.argv[1] if len(sys.argv) > 1 else 'data/founded.json')
