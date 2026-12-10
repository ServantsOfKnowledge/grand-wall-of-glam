"""Country name -> continent, from Natural Earth admin-0 (public domain). Run by hand: python3 tools/continents.py"""
import json, urllib.request

URL = 'https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_50m_admin_0_countries.geojson'
EXTRA = {'Wales': 'Europe', 'Soviet Union': 'Europe', 'Russian Empire': 'Europe', 'German Reich': 'Europe', 'Republic of Abkhazia': 'Asia',
         'Netherlands Antilles': 'North America', 'Bonaire': 'North America', 'East Germany': 'Europe', 'Gaza Strip': 'Asia', 'West Bank': 'Asia',
         'Korea': 'Asia', 'Saint Helena, Ascension and Tristan da Cunha': 'Africa', 'Navajo Nation': 'North America'}

def build(features):
    m = {}
    for f in features:
        p = f['properties']; c = p['CONTINENT']
        if c.startswith('Seven seas'):
            c = 'Oceania' if p['SUBREGION'] in ('Polynesia', 'Melanesia', 'Micronesia') else 'Africa' if 'Africa' in p['SUBREGION'] else 'Asia'
        for k in ('NAME', 'NAME_LONG', 'ADMIN', 'NAME_EN', 'BRK_NAME', 'FORMAL_EN', 'NAME_SORT', 'GEOUNIT', 'SOVEREIGNT'):
            if p.get(k): m.setdefault(p[k], c)
    m.update(EXTRA)
    return dict(sorted(m.items()))

if __name__ == '__main__':
    m = build(json.load(urllib.request.urlopen(URL))['features'])
    assert m['India'] == 'Asia' and m['France'] == 'Europe' and m['Fiji'] == 'Oceania'
    json.dump(m, open('data/continents.json', 'w'), ensure_ascii=False, separators=(',', ':'))
    print(len(m), 'names')
