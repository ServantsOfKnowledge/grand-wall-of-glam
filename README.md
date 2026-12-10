# Grand Wall of GLAM

The world's galleries, libraries, archives and museums on one map and one timeline of founding years, with the days and events where you can meet them.

Live: https://servantsofknowledge.github.io/grand-wall-of-glam/

## How it stays up to date

It keeps no copy of the places. The page reads the four sister walls' own data from the same site when it opens:

- `../wall-of-galleries/data/` · `../wall-of-libraries/data/` · `../wall-of-archives/data/` · `../wall-of-museums/data/`
  (the hand-checked wall, the Wikidata world layer and IIMA's Archives on India rows)

Anything added to a wall shows up here on the next visit. The one thing this repo adds is `data/founded.json`, the founding year (Wikidata P571) of each place, built by `tools/founded.py` and refreshed weekly by `.github/workflows/founded.yml`, the day after the walls refresh.

Run locally: put this folder next to clones of the four walls and serve their parent folder, e.g. `python3 -m http.server`, then open `/grand-wall-of-glam/`.

## Licences

Code MIT. Founding years and world layers from Wikidata (CC0). Country outlines Natural Earth (public domain). Fonts SIL OFL.

A free, volunteer project of [Servants of Knowledge](https://servantsofknowledge.in/).
