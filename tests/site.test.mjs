// Le site relit les annonces en direct : il doit les comprendre exactement comme l'entrepôt.
// node --test tests/site.test.mjs

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

import { lireNumeros, sirenValide } from "../site/js/clients.js";
import { faits } from "../site/js/dire.js";
import { direSuite, etapeLue, remettreALEndroit, reparer, signes, traduire, verdict } from "../site/js/entreprise.js";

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

test("un jugement est compris, même rangé sous « autre »", () => {
  const annonce = (jugement) => traduire({ id: "A1", dateparution: "2024-01-07", parution: "20240004", familleavis: "collective", typeavis: "annonce", jugement: JSON.stringify(jugement) });
  const clair = annonce({ famille: "Jugement prononçant", nature: "Jugement de conversion en liquidation judiciaire", date: "2023-12-28" });
  assert.deepEqual([clair.grave, clair.ouverture, clair.jugement], [true, true, "2023-12-28"]);
  const cache = annonce({ famille: "Extrait de jugement", nature: "Autre jugement et ordonnance", date: "2026-06-09", complementJugement: "Ouvre la procédure de redressement - N° RG : 26/00027" });
  assert.deepEqual([cache.ouverture, cache.texte], [true, "Ouverture d'un redressement judiciaire, le 9 juin 2026"]);
  assert.equal(annonce({ famille: "Jugement de clôture", nature: "Jugement de clôture pour insuffisance d'actif", date: "2026-06-09" }).ouverture, false);
  // une liste de créances cite « le jugement d'ouverture » sans en être un : sinon la liquidation changerait de date
  assert.equal(annonce({ nature: "Liste des créances nées après le jugement d'ouverture d'une procédure de liquidation judiciaire", date: "2025-03-21" }).ouverture, false);
});

test("les numéros collés dans la liste", () => {
  assert.ok(sirenValide("389389545") && !sirenValide("389389546") && !sirenValide("000000000"));
  assert.deepEqual(lireNumeros("389 389 545\n30613890001294 ; 123456789"), { bons: ["389389545", "306138900"], faux: ["123456789"] });
  // plusieurs numéros sur la même ligne, séparés par une simple espace, avec ou sans établissement
  assert.deepEqual(lireNumeros("389389545 306138900").bons, ["389389545", "306138900"]);
  assert.deepEqual(lireNumeros("389 389 545 00012 306 138 900").bons, ["389389545", "306138900"]);
});

test("le rideau de chaque entreprise dit où elle en est", () => {
  const annonce = (nature, date) => traduire({ id: "A1", dateparution: date, parution: "20240004", familleavis: "collective", typeavis: "annonce", jugement: JSON.stringify({ nature, date }) });
  const etat = (liste, fiche = {}) => verdict(signes(liste, { date_creation: "2001-05-02" }), fiche).rideau;
  assert.equal(etat([]), "ouvert");
  assert.equal(etat([], { etat_administratif: "C" }), "eteint");
  assert.equal(etat([annonce("Jugement d'ouverture de liquidation judiciaire", "2024-01-05")]), "tombe");
  assert.equal(etat([annonce("Jugement d'ouverture d'une procédure de redressement judiciaire", "2024-01-05")]), "moitie");
  assert.equal(etat([annonce("Jugement d'ouverture d'une procédure de redressement judiciaire", "2023-01-05"), annonce("Jugement arrêtant le plan de redressement", "2024-01-05")]), "ouvert");
});

test("les faits d'un duel sont en français simple, et le risque du métier vient en dernier", () => {
  const f = faits({ m: "Restaurant", a: 4, c: "arretes", cm: 26, fp: 1, pe: 2, k: 1000, x: 33 }, 5);
  assert.equal(f[0], "Doit plus que ce qu'elle possède");
  assert.ok(f.includes("Plus de comptes depuis deux ans"));
  assert.equal(f.at(-1), "33 sur 1 000 tombent par an dans ce métier");
  assert.equal(f.length, 5);
});

test("une société sauvée par un plan n'est pas montrée comme encore au tribunal", () => {
  const annonce = (id, dateparution, parution, jugement) => traduire({ id, dateparution, parution, familleavis: "collective", typeavis: "annonce", jugement: JSON.stringify(jugement) });
  const ouverte = annonce("A1", "2023-11-10", "20230217", { nature: "Jugement d'ouverture d'une procédure de sauvegarde", date: "2023-10-25" });
  const plan = annonce("A2", "2024-02-28", "20240041", { nature: "Autre jugement prononçant", date: "2024-02-26", complementJugement: "Jugement arrêtant le plan de sauvegarde accélérée" });
  const s = signes([ouverte, plan], { date_creation: "1999-12-08" }, new Date("2026-12-29"));
  assert.deepEqual([s.procedure.id, s.suite.suite], ["A1", "plan"]);
  assert.equal(direSuite(s).replaceAll("\u00a0", " "), "Le tribunal a ensuite arrêté un plan, le 26 février 2024 : l'activité continue.");
  assert.equal(direSuite(signes([ouverte], { date_creation: "1999-12-08" })), "");
  const rechute = annonce("A3", "2025-05-02", "20250085", { nature: "Jugement prononçant la résolution du plan de redressement et la liquidation judiciaire", date: "2025-04-20" });
  assert.deepEqual([rechute.ouverture, rechute.suite], [true, null]);
});

test("les annonces abîmées sont réparées avant d'être lues", () => {
  const abimer = (t) => [...new TextEncoder().encode(t)].map((o) => new TextDecoder("windows-1252").decode(new Uint8Array([o]))).join("");
  for (const t of ["Jugement prononçant la résolution du plan", "Clôture à l'été", "ÉTÉ À CÔTÉ", "déjà bon"]) {
    assert.equal(reparer(abimer(t)), t);
    assert.equal(reparer(t), t);
  }
  const lue = traduire({ id: "A1", dateparution: "2017-05-02", parution: "20170085", familleavis: "collective", typeavis: "annonce",
    jugement: JSON.stringify({ nature: abimer("Jugement prononçant la résolution du plan de redressement et la liquidation judiciaire"), date: "2017-04-20" }) });
  assert.deepEqual([lue.ouverture, lue.suite], [true, null]);
});
