"""Quels textes se cachent derrière les « autres jugements » ? On compte les formules, sans les noms ni les numéros."""
import re, sys
from collections import Counter
from pathlib import Path
from collecte.bodacc import collecter
from collecte.outils import mois_de, ouvrir, dire
con = ouvrir()
for annee in (2015, 2019, 2023, 2025, 2026):
    c, n = Counter(), Counter()
    for debut, fin in mois_de(annee):
        if annee < 2025 and debut.month not in (3, 10): continue
        f = Path(f"/tmp/brut/s_{debut}.parquet"); collecter("collective", debut, fin, f)
        for nature, texte, k in con.execute(f"""
            SELECT json_extract_string(jugement, '$.nature') AS nature,
                   regexp_replace(regexp_replace(lower(strip_accents(coalesce(json_extract_string(jugement, '$.complementJugement'), ''))), '[0-9]+', '#', 'g'), '\\s+', ' ', 'g') AS texte, count(*) k
            FROM '{f}' WHERE nature ILIKE 'Autre%jugement%' GROUP BY ALL""").fetchall():
            c[(nature, texte[:95])] += k; n[nature] += k
        f.unlink()
    print("=====", annee, dict(n), flush=True)
    for (nature, texte), k in c.most_common(75):
        if k >= 4: print(f"{k:6d} | {nature} | {texte}")
