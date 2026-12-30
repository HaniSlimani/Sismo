// « Et si vous ouvriez… » : cent entreprises du même métier, et dix ans qui passent. Puis cent entreprises en redressement.

import { $, creer, decimal, ecrire, nombre } from "./outils.js";
import { des, melangerListe, batir } from "./ville.js";

export function ouvrir({ scene, decors, cent, enseigne, survie, conducteur }) {
  const choix = $("#metier"), dit = $("#dit-ouvrir"), an = $("#an"), bilan = $("#bilan"), { metiers, redressements } = survie;
  const parNom = new Map(metiers.map((m) => [m.nom, m])), tries = [...metiers].sort((a, b) => a.nom.localeCompare(b.nom, "fr"));
  choix.replaceChildren(...tries.map((m) => creer("option", { value: m.nom }, m.nom))); choix.value = parNom.has("Restaurant") ? "Restaurant" : tries[0].nom;
  let film = null, attente = null;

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

  function jouer(sorts, annees, parAn, etape, retard = 1.4) { film = { sorts, t: -retard / parAn, annees, parAn, fait: 0, comptes: { chute: 0, arret: 0 }, etape }; etape(0, film.comptes); }
  function avancer(dt) {
    const f = film; if (!f) return; const avant = Math.floor(Math.max(0, f.t)); f.t += dt / f.parAn;
    while (f.fait < f.sorts.length && f.sorts[f.fait].quand <= f.t) {
      const { i, sorte } = f.sorts[f.fait++]; f.comptes[sorte]++;
      if (sorte === "arret") cent.eteint[i] = 1; else { cent.chute[i] = 0; cent.rouge[i] = 1; scene.tomber(cent, i, "l"); }
      f.etape(Math.min(f.annees, Math.ceil(f.t)), f.comptes);
    }
    const ici = Math.min(f.annees, Math.floor(Math.max(0, f.t))); if (ici !== avant) f.etape(ici, f.comptes);
    if (f.t > f.annees + 0.3 && !f.fini) { f.fini = true; f.etape(f.annees, f.comptes, true); }
  }

  function lancer(retard) {
    const m = parNom.get(choix.value); preparer(m.nom, m.famille);
    ecrire(dit, `100 entreprises du même métier, créées il y a dix ans. Regardez ce qu'elles deviennent.`);
    jouer(destins([{ sorte: "chute", parts: m.chutes }, { sorte: "arret", parts: m.arrets }], des(31)), 10, 0.85, (k, c, fini) => {
      ecrire(an, k === 0 ? "Le jour de l'ouverture" : `${k} an${k > 1 ? "s" : ""} après`);
      bilan.replaceChildren(creer("span", { class: "ouverte" }, `${100 - c.chute - c.arret} ouvertes`), creer("span", { class: "tombee" }, `${c.chute} en faillite`), creer("span", { class: "eteinte" }, `${c.arret} fermées sans faillite`));
      if (fini) ecrire(dit, `Suivies pour de vrai : ${nombre(m.n)} entreprises créées de ${survie.creees[0].slice(0, 4)} à ${survie.creees[1].slice(0, 4)}. Tous métiers confondus, ${Math.round(survie.ensemble.chutes[9])} sur 100 finissent en faillite.`);
    }, retard);
  }
  choix.addEventListener("change", () => lancer(0.6));
  $("#metiers-connus").addEventListener("click", (e) => { const b = e.target.closest("button"); if (b) { choix.value = b.dataset.metier; lancer(0.6); } });

  function lancerRedressement() {
    preparer("Conseil aux entreprises", "bureau"); const g = cent.g, t = des(5), familles = ["Restaurant", "Maçon", "Garage", "Boulangerie", "Bar", "Boutique de vêtements", "Électricien", "Coiffeur", "Livraison", "Menuisier"];
    for (let i = 0; i < 100; i++) { const m = parNom.get(familles[Math.floor(t() * familles.length)]) ?? metiers[0], l = g.corps[i * 4]; batir(g, i, { f: m.famille }, enseigne({ m: m.nom }), 1 + t() * 96, { bas: true }); g.corps[i * 4] = l; cent.chute[i] = 0.52; cent.rouge[i] = 0.4; g.etat[i * 4] = 0.52; }
    jouer(destins([{ sorte: "chute", parts: redressements.liquidees }], des(17)), 5, 1.5, (k, c, fini) => {
      if (fini) for (let i = 0; i < 100; i++) if (cent.chute[i] < 1) scene.relever(cent, i, t() * 0.8);
      ecrire($("#an-redressement"), k === 0 ? "Le jour du jugement" : `${k} an${k > 1 ? "s" : ""} après`); $("#bilan-redressement").replaceChildren(creer("span", { class: "tombee" }, `${c.chute} liquidées`), creer("span", { class: "ouverte" }, `${100 - c.chute} encore debout`));
    }, 1.8);
  }
  ecrire($("#dit-redressement"), `En redressement, le tribunal laisse à l'entreprise une chance de s'en sortir. Sur ${nombre(redressements.suivies)} redressements ouverts de ${redressements.annees[0]} à ${redressements.annees[1]}, ${decimal(redressements.liquidees[4], 0)} % ont fini en liquidation dans les cinq ans.`);

  const entrer = (lancement) => ({ premier }) => { const d = decors.cent; scene.montrer(d, "cent", "autourCent"); scene.ombreVoulue = 0.4; scene.basVoulu = 0.7; scene.placer(cent, d.hasard); scene.aller(d.large, premier ? 0 : 0.01); lancement(); };
  const sortir = () => { film = null; scene.oublier(attente); };
  return { ouvrir: { entrer: entrer(() => lancer(1.4)), sortir, avancer }, redressement: { entrer: entrer(lancerRedressement), sortir, avancer } };
}
