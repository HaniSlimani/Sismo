// Dire une entreprise en français simple : son âge, ses comptes, ce qui a changé chez elle.

import { nombre } from "./outils.js";

export const MOIS = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"];
export const ans = (a) => (a < 1 ? "moins d'un an" : a === 1 ? "1 an" : `${a} ans`);
const EN_LETTRES = ["zéro", "un", "deux", "trois", "quatre", "cinq", "six", "sept", "huit", "neuf", "dix"];
export const enLettres = (n) => EN_LETTRES[n] ?? String(n);
export const duree = (mois) => (mois < 24 ? `${mois} mois` : `${enLettres(Math.floor(mois / 12))} ans`);

/** « d'Île-de-France », « de Bretagne »… */
export const DE_REGION = {
  "Île-de-France": "d'Île-de-France", "Hauts-de-France": "des Hauts-de-France", "Occitanie": "d'Occitanie", "Nouvelle-Aquitaine": "de Nouvelle-Aquitaine", "Auvergne-Rhône-Alpes": "d'Auvergne-Rhône-Alpes", "Provence-Alpes-Côte d'Azur": "de Provence-Alpes-Côte d'Azur", "Grand Est": "du Grand Est", "Bretagne": "de Bretagne", "Normandie": "de Normandie", "Pays de la Loire": "des Pays de la Loire", "Centre-Val de Loire": "du Centre-Val de Loire", "Bourgogne-Franche-Comté": "de Bourgogne-Franche-Comté", "Corse": "de Corse", "Outre-mer": "d'outre-mer",
};

const COMPTES = {
  publics: () => "Montre ses comptes",
  caches: () => "Dépose ses comptes, mais les cache",
  arretes: (m) => `Plus de comptes depuis ${duree(m.cm)}`,
  jeune: () => "Trop jeune pour avoir des comptes",
  jamais: () => "N'a jamais déposé de comptes",
};

/** Tout ce qu'on pouvait savoir d'elle avant l'année, du plus parlant au plus banal. */
export function faits(m, combien = 6) {
  const f = [];
  if (m.v) f.push("Une voisine est tombée, à la même adresse");
  if (m.fp === 1) f.push("Doit plus que ce qu'elle possède");
  if (m.pe >= 2) f.push(`En perte ${enLettres(m.pe)} ans sur trois`);
  f.push(COMPTES[m.c](m));
  if (m.re) f.push("Derniers comptes très en retard");
  if (m.fe) f.push("A fermé un établissement");
  if (m.s) f.push("A déménagé son siège");
  if (m.d) f.push("A changé de dirigeants");
  if (m.pe === 1) f.push("Une année de perte sur trois");
  if (m.ou) f.push("A ouvert un établissement");
  if (m.fp === 0 && m.c === "publics") f.push("Possède plus que ce qu'elle doit");
  if (m.k != null) f.push(`${nombre(m.k)} € de capital au départ`);
  // le risque de son métier vient toujours en dernier : c'est ce que tout le monde peut deviner
  return [...f.slice(0, combien - 1), ...(m.x ? [`${m.x} sur 1 000 tombent par an dans ce métier`] : [])];
}

const RAISONS = { metier: "son métier", lieu: "son coin", age: "son âge", depart: "son capital de départ", comptes: "ses comptes", bilan: "son bilan", direction: "ses changements de dirigeants", adresse: "son adresse", etablissements: "ses établissements", changements: "ses changements récents" };
/** Les deux ou trois choses qui ont le plus fait monter sa note. */
export const raisons = (m, combien = 2) => Object.entries(m.w ?? {}).filter(([, p]) => p > 0.12).sort((a, b) => b[1] - a[1]).slice(0, combien).map(([r]) => RAISONS[r]);
export const lister = (l) => (l.length < 2 ? l.join("") : `${l.slice(0, -1).join(", ")} et ${l.at(-1)}`);

/** Une entreprise de la ville en deux lignes : ce qu'elle est, et ce qu'elle est devenue. */
export const presenter = (m) => [m.m, `${ans(m.a)}${m.r ? `, ${m.r}` : ""}${m.t ? `, ${m.q === "l" ? "liquidation" : "redressement"} en ${MOIS[m.t - 1]}` : ", toujours debout"}`];
