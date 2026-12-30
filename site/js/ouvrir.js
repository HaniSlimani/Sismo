// « Et si vous vous lanciez ? » : cent entreprises du même métier, et dix ans qui passent. Puis cent entreprises en redressement.

import { $, creer, decimal, ecrire, nombre } from "./outils.js";
import { L, metier, surLangue } from "./langue.js";
import { des, melangerListe, batir } from "./ville.js";

export function ouvrir({ scene, decors, cent, enseigne, survie }) {
  const choix = $("#metier"), dit = $("#dit-ouvrir"), an = $("#an"), bilan = $("#bilan"), { metiers, redressements } = survie, parNom = new Map(metiers.map((m) => [m.nom, m]));
  const apresAns = (k) => L(`${k} an${k > 1 ? "s" : ""} après`, `${k} year${k > 1 ? "s" : ""} later`);
  let film = null;
  surLangue(() => {
    const garde = choix.value || (parNom.has("Restaurant") ? "Restaurant" : metiers[0].nom);
    choix.replaceChildren(...[...metiers].sort((a, b) => metier(a.nom).localeCompare(metier(b.nom), L("fr", "en"))).map((m) => creer("option", { value: m.nom }, metier(m.nom)))); choix.value = garde;
  });

  /** Tire au sort qui ferme, et quand, en respectant la vraie courbe année par année. */
  function destins(courbes, tirer) {
    const ordre = melangerListe([...Array(100).keys()], tirer), sorts = []; let n = 0;
    for (const { sorte, parts } of courbes) { let avant = 0; parts.forEach((p, k) => { const jusque = Math.round(p); for (; avant < jusque; avant++) sorts.push({ i: ordre[n++], quand: k + 0.05 + tirer() * 0.9, sorte }); }); }
    return sorts.sort((a, b) => a.quand - b.quand);
  }

  function preparer(nom, famille) {
    const g = cent.g, t = des(97 + nom.length * 13);
    for (let i = 0; i < 100; i++) { const l = g.corps[i * 4]; batir(g, i, { f: famille }, enseigne({ m: nom }), 1 + t() * 96, { bas: true }); g.corps[i * 4] = l; cent.chute[i] = 0; cent.eteint[i] = 0; cent.voile[i] = 0; cent.choisi[i] = 0; cent.rouge[i] = 1; }
    g.sale.add("corps").add("genre");
  }

  /** Le film des années : `dire` écrit où l'on en est, `finir` fait un dernier geste. */
  function jouer(sorts, { annees, parAn, retard = 1.4, dire, finir = () => {} }) {
    const f = film = { sorts, annees, parAn, finir, t: -retard / parAn, an: 0, fait: 0, comptes: { chute: 0, arret: 0 }, fini: false, dire: () => dire(f.an, f.comptes, f.fini) }; f.dire();
  }
  surLangue(() => film?.dire());
  function avancer(dt) {
    const f = film; if (!f || f.fini) return; const avant = f.an; let change = false; f.t += dt / f.parAn;
    while (f.fait < f.sorts.length && f.sorts[f.fait].quand <= f.t) {
      const { i, sorte } = f.sorts[f.fait++]; f.comptes[sorte]++; change = true;
      if (sorte === "arret") cent.eteint[i] = 1; else { cent.chute[i] = 0; cent.rouge[i] = 1; scene.tomber(cent, i, "l"); }
    }
    f.an = Math.min(f.annees, Math.floor(Math.max(0, f.t))); if (f.t > f.annees + 0.3) { f.fini = true; f.finir(); }
    if (change || f.fini || f.an !== avant) f.dire();
  }

  function direAnnees(k, c, fini) {
    const m = parNom.get(choix.value), [de, a] = survie.creees.map((x) => x.slice(0, 4)), tous = Math.round(survie.ensemble.chutes[9]);
    ecrire(an, k === 0 ? L("Le jour de l'ouverture", "Opening day") : apresAns(k));
    bilan.replaceChildren(creer("span", { class: "ouverte" }, `${100 - c.chute - c.arret} ${L("ouvertes", "open")}`), creer("span", { class: "tombee" }, `${c.chute} ${L("en faillite", "bankrupt")}`), creer("span", { class: "eteinte" }, `${c.arret} ${L("fermées sans faillite", "closed, not bankrupt")}`));
    ecrire(dit, !fini ? L("100 entreprises du même métier, créées il y a dix ans. Regardez ce qu'elles deviennent.", "100 companies in the same trade, created ten years ago. Watch what becomes of them.")
      : L(`Suivies pour de vrai : ${nombre(m.n)} entreprises créées de ${de} à ${a}. Tous métiers confondus, ${tous} sur 100 finissent en faillite.`, `Followed for real: ${nombre(m.n)} companies created from ${de} to ${a}. Across all trades, ${tous} in 100 end up bankrupt.`));
  }
  function lancer(retard) {
    const m = parNom.get(choix.value); preparer(m.nom, m.famille);
    jouer(destins([{ sorte: "chute", parts: m.chutes }, { sorte: "arret", parts: m.arrets }], des(31)), { annees: 10, parAn: 0.85, retard, dire: direAnnees });
  }
  choix.addEventListener("change", () => lancer(0.6));
  $("#metiers-connus").addEventListener("click", (e) => { const b = e.target.closest("button"); if (b) { choix.value = b.dataset.metier; lancer(0.6); } });

  function direSursis(k, c) {
    ecrire($("#an-redressement"), k === 0 ? L("Le jour du jugement", "The day of the ruling") : apresAns(k));
    $("#bilan-redressement").replaceChildren(creer("span", { class: "tombee" }, `${c.chute} ${L("liquidées", "liquidated")}`), creer("span", { class: "ouverte" }, `${100 - c.chute} ${L("encore debout", "still standing")}`));
  }
  // les textes sont là dès le départ, au plus long : la page les mesure pour placer les boutiques dessous
  surLangue(() => { if (!film) { direAnnees(10, { chute: 29, arret: 31 }, true); direSursis(5, { chute: 85 }); } });
  function lancerRedressement() {
    preparer("Conseil aux entreprises", "bureau"); const g = cent.g, t = des(5), familles = ["Restaurant", "Maçon", "Garage", "Boulangerie", "Bar", "Boutique de vêtements", "Électricien", "Coiffeur", "Livraison", "Menuisier"];
    for (let i = 0; i < 100; i++) { const m = parNom.get(familles[Math.floor(t() * familles.length)]) ?? metiers[0], l = g.corps[i * 4]; batir(g, i, { f: m.famille }, enseigne({ m: m.nom }), 1 + t() * 96, { bas: true }); g.corps[i * 4] = l; cent.chute[i] = 0.52; cent.rouge[i] = 0.4; g.etat[i * 4] = 0.52; }
    jouer(destins([{ sorte: "chute", parts: redressements.liquidees }], des(17)), { annees: 5, parAn: 1.5, retard: 1.8, dire: direSursis,
      // celles qui s'en sont sorties rouvrent
      finir() { for (let i = 0; i < 100; i++) if (cent.chute[i] < 1) scene.relever(cent, i, t() * 0.8); },
    });
  }
  surLangue(() => {
    const { suivies, annees: [de, a], liquidees } = redressements, part = decimal(liquidees[4], 0);
    ecrire($("#dit-redressement"), L(
      `En redressement, le tribunal laisse à l'entreprise une chance de s'en sortir. Sur ${nombre(suivies)} redressements ouverts de ${de} à ${a}, ${part} % ont fini en liquidation dans les cinq ans.`,
      `In receivership, the court gives the company a chance to recover. Of ${nombre(suivies)} receiverships opened from ${de} to ${a}, ${part}% ended in liquidation within five years.`));
  });

  const entrer = (nom, lancement) => ({ premier }) => { const d = decors[nom]; scene.montrer(d, "cent", `autour-${nom}`); scene.ombreVoulue = 0.4; scene.basVoulu = 0.7; scene.placer(cent, d.hasard); scene.aller(d.large, premier ? 0 : 0.01); lancement(); };
  const sortir = () => { film = null; };
  return { ouvrir: { entrer: entrer("ouvrir", () => lancer(1.4)), sortir, avancer }, redressement: { entrer: entrer("redressement", lancerRedressement), sortir, avancer } };
}
