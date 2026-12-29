// Le site relit les annonces en direct : il doit les comprendre exactement comme l'entrepôt.
// node --test tests/site.test.mjs

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

import { etapeLue, remettreALEndroit, traduire } from "../site/js/entreprise.js";
import { lireNumeros, sirenValide } from "../site/js/portefeuille.js";

const jour = (d) => d.toISOString().slice(0, 10);

test("l'étape lue dans le texte, sur les mêmes formules que l'entrepôt", () => {
  for (const [texte, etape] of JSON.parse(readFileSync(new URL("formules.json", import.meta.url)))) assert.equal(etapeLue(texte), etape, texte);
});

test("le jour et le mois remis à l'endroit", () => {
  for (const [lue, parution, vraie] of [
    ["2012-05-10", "20120193", "2012-10-05"], ["2012-03-01", "20120001", "2012-01-03"], ["2012-12-02", "20120030", "2012-02-12"],
    ["2015-02-01", "20140251", "2015-01-02"], ["2012-10-16", "20120200", "2012-10-16"], ["2026-01-02", "20250252", "2026-01-02"], ["2026-12-11", "20260238", "2026-12-11"],
  ]) assert.equal(jour(remettreALEndroit(lue, parution)), vraie, `${lue} ${parution}`);
});

test("un jugement devient une secousse grave", () => {
  const annonce = (jugement) => traduire({ id: "A1", dateparution: "2024-01-07", parution: "20240004", familleavis: "collective", typeavis: "annonce", jugement: JSON.stringify(jugement) });
  const clair = annonce({ famille: "Jugement prononçant", nature: "Jugement de conversion en liquidation judiciaire", date: "2023-12-28" });
  assert.deepEqual([clair.grave, clair.ouverture, clair.jugement], [true, true, "2023-12-28"]);
  const cache = annonce({ famille: "Extrait de jugement", nature: "Autre jugement et ordonnance", date: "2026-06-09", complementJugement: "Ouvre la procédure de redressement - N° RG : 26/00027" });
  assert.deepEqual([cache.ouverture, cache.texte], [true, "Ouverture d'un redressement judiciaire, le 9 juin 2026"]);
  assert.equal(annonce({ famille: "Jugement de clôture", nature: "Jugement de clôture pour insuffisance d'actif", date: "2026-06-09" }).ouverture, false);
});

test("les numéros collés dans la liste", () => {
  assert.ok(sirenValide("389389545") && !sirenValide("389389546") && !sirenValide("000000000"));
  assert.deepEqual(lireNumeros("389 389 545\n30613890001294 ; 123456789"), { bons: ["389389545", "306138900"], faux: ["123456789"] });
});
