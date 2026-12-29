// Chercher une entreprise et dessiner sa vie : chaque annonce légale est une secousse.
// Rien n'est stocké ici : les données viennent en direct de l'annuaire de l'État et du BODACC.

import { $, annees, couleur, crayon, creer, dateCourte, dateLongue, decimal, lire, mois, nombre, pourcent, suivreLargeur, versDate } from "./outils.js";

const ANNUAIRE = "https://recherche-entreprises.api.gouv.fr/search";
const BODACC = "https://bodacc-datadila.opendatasoft.com/api/explore/v2.1/catalog/datasets/annonces-commerciales/records";

// ---------- les deux sources publiques

export async function chercher(texte, combien = 6) {
  const p = new URLSearchParams({ q: texte, per_page: combien, est_entrepreneur_individuel: "false", minimal: "true", include: "siege,finances,complements" });
  const r = await fetch(`${ANNUAIRE}?${p}`);
  if (r.status === 429) throw new Error("trop de demandes");
  if (!r.ok) return [];
  return (await r.json()).results.filter((e) => !e.complements?.est_entrepreneur_individuel);
}

export async function annonces(siren) {
  const p = new URLSearchParams({
    where: `registre="${siren}"`, order_by: "dateparution", limit: 100,
    select: "id,dateparution,parution,familleavis,typeavis,jugement,modificationsgenerales,depot,acte",
  });
  const r = await fetch(`${BODACC}?${p}`);
  if (!r.ok) throw new Error(`BODACC : ${r.status}`);
  return (await r.json()).results.map(traduire).filter(Boolean).sort((a, b) => a.date - b.date);
}

/** Le jour et le mois sont inversés dans une partie des vieilles annonces : le numéro du journal permet de corriger. */
export function remettreALEndroit(texte, parution) {
  const d = versDate(texte);
  const lu = /^(20\d\d)0([0-2]\d\d)$/.exec(parution ?? "");
  const [m, j] = [d.getUTCMonth() + 1, d.getUTCDate()];
  if (!lu || j > 12) return d;
  const attendue = Date.UTC(Number(lu[1]), 0, 1 + Math.round((Number(lu[2]) * 365) / 250));
  const inverse = new Date(Date.UTC(d.getUTCFullYear(), j - 1, m));
  const ecart = (x) => Math.abs(x - attendue) / 86_400_000;
  return ecart(inverse) + 10 < ecart(d) ? inverse : d;
}

const lireBloc = (t) => { try { return JSON.parse(t) ?? {}; } catch { return {}; } };

/** Une annonce brute devient : quand, quoi, et avec quelle force elle secoue le tracé. */
export function traduire(a) {
  if (!a.dateparution || a.typeavis === "annulation") return null;
  const date = remettreALEndroit(a.dateparution, a.parution);
  const base = { date, id: a.id, sorte: a.familleavis };
  if (a.familleavis === "dpc") {
    const d = lireBloc(a.depot);
    const cachee = /confidentialit/i.test(d.descriptif ?? "");
    return { ...base, force: 0.24, cloture: d.dateCloture, cachee,
      texte: d.dateCloture ? `Comptes de l'exercice clos le ${dateLongue(d.dateCloture)}${cachee ? ", déposés mais confidentiels" : ""}` : "Dépôt des comptes" };
  }
  if (a.familleavis === "modification") {
    const t = lireBloc(a.modificationsgenerales).descriptif ?? "Modification";
    return { ...base, force: /dissolution|cessation|sommeil/i.test(t) ? 0.7 : 0.45, direction: /administration|représentant|dirigeant|gérant|président/i.test(t), siege: /siège/i.test(t), texte: t.replace(/\s*\.$/, "") };
  }
  if (a.familleavis === "collective") {
    const j = lireBloc(a.jugement);
    const jugement = /^\d{4}-\d\d-\d\d$/.test(j.date ?? "") ? j.date : null;
    const ouverture = /ouverture|conversion|prononçant/i.test(`${j.famille} ${j.nature}`);
    return { ...base, force: ouverture ? 1 : 0.6, grave: true, ouverture, jugement, texte: `${j.nature ?? "Procédure collective"}${jugement ? `, le ${dateLongue(jugement)}` : ""}` };
  }
  if (a.familleavis === "creation" || a.familleavis === "immatriculation") return { ...base, force: 0.65, texte: "Immatriculation au registre du commerce" };
  if (a.familleavis === "vente") return { ...base, force: 0.55, texte: lireBloc(a.acte).vente?.categorieVente ?? "Vente ou cession de fonds" };
  if (a.familleavis === "radiation") return { ...base, force: 0.8, texte: "Radiation du registre du commerce" };
  return { ...base, force: 0.35, texte: "Autre annonce" };
}

// ---------- le tracé d'une vie

/** Une secousse : une oscillation qui monte d'un coup puis s'amortit. */
const secousse = (dx, force) => (dx < 0 ? 0 : force * Math.exp(-dx / 7) * Math.sin(dx * 1.45 + 0.6));

export function dessinerVie(canevas, evenements, debut, fin, largeur, viser) {
  const hauteur = largeur < 600 ? 190 : 230;
  const c = crayon(canevas, largeur, hauteur);
  const [gauche, droite, milieu, ampleur] = [6, largeur - 14, hauteur / 2 - 8, hauteur / 2 - 26];
  const x = (d) => gauche + ((d - debut) / (fin - debut)) * (droite - gauche);

  // le papier : une ligne fine par année
  const [a0, a1] = [debut.getUTCFullYear(), fin.getUTCFullYear()];
  const pas = Math.ceil(((a1 - a0 + 1) * 44) / (droite - gauche));
  c.font = "12px B612, sans-serif";
  c.textBaseline = "alphabetic";
  for (let a = a0 + 1; a <= a1; a++) {
    const px = Math.round(x(Date.UTC(a, 0, 1))) + 0.5;
    c.strokeStyle = couleur("trame");
    c.beginPath(); c.moveTo(px, 8); c.lineTo(px, hauteur - 24); c.stroke();
    if ((a1 - a) % pas === 0 && px < droite - 30) { c.fillStyle = couleur("encre-2"); c.fillText(a, px + 4, hauteur - 8); }
  }

  const places = evenements.map((e) => ({ e, px: x(e.date) }));
  // plume noire pour la vie ordinaire, rouge à partir du premier jugement
  const rupture = places.find((p) => p.e.grave)?.px ?? Infinity;
  for (const [de, a, encre] of [[gauche, Math.min(rupture, droite), "encre"], [Math.min(rupture, droite), droite, "plume"]]) {
    if (a <= de) continue;
    c.strokeStyle = couleur(encre);
    c.lineWidth = 1.5;
    c.lineJoin = "round";
    c.beginPath();
    for (let px = de; px <= a; px += 0.5) {
      let y = Math.sin(px * 0.9) * 0.012 + Math.sin(px * 0.37) * 0.01;
      for (const p of places) if (px >= p.px && px < p.px + 60) y += secousse(px - p.px, p.e.force);
      c.lineTo(px, milieu - Math.max(-1.05, Math.min(1.05, y)) * ampleur);
    }
    c.stroke();
  }
  // la plume, au jour d'aujourd'hui
  c.fillStyle = couleur("plume");
  c.beginPath(); c.arc(droite, milieu, 4, 0, 7); c.fill();
  viser.places = places;
  viser.x = x;
}

// ---------- ce que disent les annonces

/** Les signes à regarder, calculés avec les mêmes règles que le modèle. */
export function signes(evenements, entreprise, jour = new Date()) {
  const comptes = evenements.filter((e) => e.cloture).sort((a, b) => versDate(a.cloture) - versDate(b.cloture));
  const dernier = comptes.at(-1);
  const recents = evenements.filter((e) => mois(e.date, jour) <= 24);
  const age = annees(entreprise.date_creation, jour);
  return {
    age,
    dernier,
    sansComptes: dernier ? mois(dernier.cloture, jour) >= 24 : age >= 2.5,
    comptesCaches: Boolean(dernier?.cachee),
    direction: recents.filter((e) => e.direction && mois(e.date, jour) <= 12).length,
    siege: recents.filter((e) => e.siege).length,
    procedure: evenements.filter((e) => e.grave && e.ouverture).at(-1),
  };
}

export const TRANCHES_AGE = [[0, 1], [1, 2], [2, 3], [3, 5], [5, 7], [7, 10], [10, 15], [15, 25], [25, Infinity]];
export const trancheAge = (age) => TRANCHES_AGE.findIndex(([a, b]) => age >= a && age < b);
