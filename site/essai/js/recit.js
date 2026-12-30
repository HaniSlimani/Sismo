// Le récit : une année dans la ville, racontée en sept pas. Chaque pas dit ce qui est allumé et d'où l'on regarde.

import { $, $$, calme, nombre } from "./outils.js";
import { borner } from "./calcul.js";
import { des } from "./ville.js";

const MOIS = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"];
export const ans = (a) => (a < 1 ? "moins d'un an" : a === 1 ? "1 an" : `${a} ans`);
const EN_LETTRES = ["zéro", "une", "deux", "trois", "quatre", "cinq", "six", "sept", "huit", "neuf", "dix"];

export class Recit {
  constructor({ scene, ville, plan, mots, donnees, modele }) {
    Object.assign(this, { scene, ville, plan, mots, donnees, modele, pas: -1, annee: null, qui: "sismo", combien: 100 });
    const { maisons } = donnees, tirer = des(5);
    this.tombees = maisons.map((m, i) => ({ i, m })).filter(({ m }) => m.t).map((x) => ({ ...x, quand: x.m.t - 1 + 0.12 + tirer() * 0.76 })).sort((a, b) => a.quand - b.quand);
    // deux chutes trop proches se liraient mal : on les écarte un peu, dans le même ordre
    this.tombees.forEach((x, k) => { if (k) x.quand = Math.max(x.quand, this.tombees[k - 1].quand + 0.22); });
    this.zones = { annee: $(".annee"), mois: $(".mois"), rangee: $(".tombees"), total: $(".total"), rejouer: $(".rejouer") };
    this.exemple = this.tombees.find(({ m }) => m.f === "resto" && m.c === "arretes" && m.q === "l")?.i ?? this.tombees[0].i;
    this.ecrire(); this.brancher();
  }

  ecrire() {
    const m = this.donnees.maisons[this.exemple], annees = Math.floor((m.cm ?? 0) / 12);
    $("#exemple").textContent = `Ici, une entreprise de ${m.m.toLowerCase()} ${DE_REGION[m.r] ?? ""}, ouverte depuis ${ans(m.a)}. ${annees >= 2 ? `Elle ne publie plus ses comptes depuis ${EN_LETTRES[annees]} ans. ` : ""}En ${MOIS[m.t - 1]} ${this.donnees.annee}, le tribunal ouvre sa liquidation.`;
    $("[data-chiffre=chutes]").textContent = nombre(this.donnees.chutes);
  }

  brancher() {
    const section = $("#recit"), pas = $$(".pas", section);
    this.compter = () => { const r = section.getBoundingClientRect(), h = innerHeight; return r.bottom < h * 0.35 ? null : borner(Math.floor(-r.top / h + 0.42), 0, pas.length - 1); };
    // au clavier, entrer dans un pas caché l'amène à l'écran
    section.addEventListener("focusin", (e) => { const p = e.target.closest(".pas"); if (p && !p.classList.contains("ici")) scrollTo({ top: section.offsetTop + Number(p.dataset.pas) * innerHeight }); });
    $$(".choix button").forEach((b) => b.addEventListener("click", () => { if (b.dataset.qui === "hasard") this.graine = (this.graine ?? 3) + 1; this.choisir(b.dataset.qui); }));
    $("#combien").addEventListener("input", (e) => this.surveiller(Number(e.target.value)));
    this.zones.rejouer.addEventListener("click", () => { const p = this.pas; this.pas = -1; this.entrer(p, true); });
  }

  /** Les 100 entreprises que chacun surveillerait. */
  liste(qui) {
    const n = this.donnees.maisons.length;
    if (qui === "sismo") return new Set(Array.from({ length: 100 }, (_, i) => i));
    if (qui === "banque") return new Set(this.donnees.maisons.map((m, i) => [m.b, i]).filter(([b]) => b <= 100).map(([, i]) => i));
    const t = des(7919 * (this.graine ?? 4)), s = new Set(); t(); while (s.size < 100) s.add(Math.floor(t() * n)); return s;
  }

  etat({ phares = null, chutes = "aucune", voile = null } = {}) {
    const { ville: v } = this;
    for (let i = 0; i < v.n; i++) { v.phare[i] = phares?.has(i) ? 1 : 0; v.voile[i] = voile ? voile(i) : 0; v.choisi[i] = 0; v.rouge[i] = 1; }
    if (chutes === "aucune") for (const { i, quand } of this.tombees) if (v.chute[i]) this.scene.relever(v, i, 0.15 + (12 - quand) * 0.07);
    if (chutes === "toutes") for (const { i, m } of this.tombees) if (!v.chute[i]) this.scene.tomber(v, i, m.q);
  }

  /** Fait passer l'année, en neuf secondes. À la fin, on appelle `apres`. */
  passer({ phares = null, duree = 9, retard = 0, apres = null } = {}) {
    this.annee = { t: -retard / duree * 12, duree, phares, faites: 0, vues: 0, apres };
    this.zones.rangee.replaceChildren(); this.zones.total.textContent = "\u00a0"; this.zones.mois.textContent = `${MOIS[0]} ${this.donnees.annee}`; this.zones.annee.classList.add("la"); this.zones.rejouer.hidden = true;
  }

  /** Baisse les lumières qui n'ont rien à dire, pour qu'on voie les autres. */
  baisser(phares = null) { const { ville: v } = this; for (let i = 0; i < v.n; i++) v.voile[i] = v.chute[i] ? 0 : phares?.has(i) ? 0.2 : 0.6; }

  finir() {
    const { phares } = this.annee ?? {}; this.annee = null; this.mots.vider();
    this.zones.annee.classList.remove("la"); return phares;
  }

  avancer(dt) {
    const a = this.annee; if (!a) return;
    a.t += (dt / a.duree) * 12;
    if (a.t >= 0 && a.t < 12) this.zones.mois.textContent = `${MOIS[Math.floor(a.t)]} ${this.donnees.annee}`;
    while (a.faites < this.tombees.length && this.tombees[a.faites].quand <= a.t) {
      const { i, m } = this.tombees[a.faites++], vue = a.phares?.has(i); a.vues += vue ? 1 : 0;
      this.scene.tomber(this.ville, i, m.q);
      this.mots.mettre(this.ville, i, m.m, `${ans(m.a)}, ${m.q === "l" ? "liquidation" : "redressement"}`, { sorte: "rouge", duree: this.scene.etroit ? 1.5 : 2.4 });
      const e = document.createElement("i"); if (a.phares) e.className = vue ? "vue" : "ratee"; this.zones.rangee.append(e);
      this.zones.total.textContent = a.phares ? `${a.vues} vue${a.vues > 1 ? "s" : ""} venir${this.scene.etroit ? "" : ` sur ${a.faites}`}` : `${a.faites} faillite${a.faites > 1 ? "s" : ""}`;
    }
    if (a.t >= 12.4 && !a.finie) { a.finie = true; this.baisser(a.phares); this.zones.rejouer.hidden = false; a.apres?.(); }
  }

  // ---------- les sept pas

  entrer(p, encore = false) {
    if (p === this.pas) return;
    const avant = this.pas, { scene, ville, plan } = this; this.pas = p; scene.oublier(this.minuterie); this.finir(); this.zones.rejouer.hidden = true;
    $$("#recit .pas").forEach((e) => e.classList.toggle("ici", Number(e.dataset.pas) === p));
    if (p === null) return;
    scene.montrer("ville", "autour"); scene.ombreVoulue = p === 1 ? 0.97 : 0.4; scene.basVoulu = p === 1 ? 0.5 : 0.7;
    const trie = p === 6; if (trie !== !!this.trie) { this.trie = trie; scene.placer(ville, trie ? plan.tri : plan.hasard, avant === -1 ? 0 : 2.6); }
    const large = { ...plan.large };
    if (p === 0) { this.etat(); scene.aller(large, avant === -1 ? 0 : 1.8); this.passer({ retard: encore ? 0.8 : avant === -1 ? 3.4 : 1.4 }); }
    if (p === 1) {
      this.etat({ chutes: "aucune" }); const i = this.exemple, [x, y, z] = scene.lieu(ville, i, 0), a = ville.g.placeB[i * 4 + 3];
      scene.aller({ cible: [x, y + 0.75, z], distance: scene.etroit ? 7.6 : 7.2, lacet: a + 0.12, pente: 0.10, angle: 0.62, glisse: scene.etroit ? [0, -0.36] : [0.12, -0.42], libre: 3 }, avant === -1 ? 0 : 3);
      this.minuterie = scene.apres(calme() ? 0.6 : 4.4, () => scene.tomber(ville, i, "l"));
    }
    if (p === 2) { this.etat({ chutes: "toutes" }); this.baisser(); scene.aller(large, 2.4); }
    if (p === 3) { this.etat({ chutes: "aucune" }); scene.aller(large, 1.8); this.minuterie = scene.apres(1.5, () => this.allumer(this.liste("sismo"))); }
    if (p === 4) { const l = this.liste("sismo"); this.etat({ phares: l }); scene.aller(large, 1.8); this.passer({ phares: l, retard: 1.3 }); }
    if (p === 5) { this.etat({ chutes: "toutes" }); scene.aller(large, 1.8); this.choisir(this.qui); }
    if (p === 6) { this.etat({ chutes: "toutes" }); scene.aller(large, 1.8); this.surveiller(this.combien); }
  }

  /** Les faisceaux s'allument l'un après l'autre, du plus fragile au moins fragile. */
  allumer(liste) { const { ville } = this; [...liste].sort((a, b) => a - b).forEach((i, k) => this.scene.apres(k * 0.017, () => { if (this.pas === 3) ville.phare[i] = 1; })); }

  choisir(qui) {
    this.qui = qui; const l = this.liste(qui), { ville } = this, n = this.tombees.filter(({ i }) => l.has(i)).length;
    for (let i = 0; i < ville.n; i++) ville.phare[i] = l.has(i) ? 1 : 0;
    this.baisser(l);
    $$(".choix button").forEach((b) => b.setAttribute("aria-pressed", b.dataset.qui === qui));
    const g = this.modele.rivaux, part = (nom) => Math.round(g.find((r) => r.nom.includes(nom)).dix * this.modele.chutes), nous = part("Sismo"), banques = part("banques");
    $("#dit-qui").textContent = {
      hasard: `${n === 0 ? "Aucune trouvée" : n === 1 ? "1 trouvée" : `${n} trouvées`} sur 16 avec ce tirage. Touchez encore pour en tirer 100 autres.`,
      banque: `Avec la grille de score classique : ${n} trouvées sur 16. Une formule simple, et déjà forte.`,
      sismo: `${n} trouvées sur 16. Sur toute la France : ${nombre(nous)} faillites vues venir, ${nombre(nous - banques)} de plus que les banques.`,
    }[qui];
  }

  surveiller(n) {
    this.combien = n; const { ville } = this, vues = this.tombees.filter(({ i }) => i < n).length;
    for (let i = 0; i < ville.n; i++) { ville.phare[i] = 0; ville.voile[i] = i < n ? 0 : 0.62; }
    const c = $("#combien"); c.value = n; c.style.setProperty("--plein", `${((n - 10) / 490) * 100}%`);
    $("#dit-tri").textContent = `En bas, les plus fragiles : le rouge s'y entasse. En surveillant les ${n} premières, on trouve ${vues} des 16 faillites.`;
  }
}

/** « d'Île-de-France », « de Bretagne »… */
export const DE_REGION = {
  "Île-de-France": "d'Île-de-France", "Hauts-de-France": "des Hauts-de-France", "Occitanie": "d'Occitanie", "Nouvelle-Aquitaine": "de Nouvelle-Aquitaine", "Auvergne-Rhône-Alpes": "d'Auvergne-Rhône-Alpes", "Provence-Alpes-Côte d'Azur": "de Provence-Alpes-Côte d'Azur", "Grand Est": "du Grand Est", "Bretagne": "de Bretagne", "Normandie": "de Normandie", "Pays de la Loire": "des Pays de la Loire", "Centre-Val de Loire": "du Centre-Val de Loire", "Bourgogne-Franche-Comté": "de Bourgogne-Franche-Comté", "Corse": "de Corse", "Outre-mer": "d'outre-mer",
};
