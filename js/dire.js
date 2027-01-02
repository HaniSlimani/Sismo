// Dire une entreprise en mots simples : son âge, ses comptes, ce qui a changé chez elle.

import { euros } from "./outils.js";
import { L, metier } from "./langue.js";

const MOIS = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"], MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
export const leMois = (i) => L(MOIS, MONTHS)[i];
export const ans = (a) => (a < 1 ? L("moins d'un an", "under a year old") : a === 1 ? L("1 an", "1 year old") : L(`${a} ans`, `${a} years old`));
const EN_LETTRES = ["zéro", "un", "deux", "trois", "quatre", "cinq", "six", "sept", "huit", "neuf", "dix"], IN_WORDS = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten"];
export const enLettres = (n) => L(EN_LETTRES, IN_WORDS)[n] ?? String(n);
export const duree = (mois) => (mois < 24 ? L(`${mois} mois`, `${mois} months`) : `${enLettres(Math.floor(mois / 12))} ${L("ans", "years")}`);

/** « d'Île-de-France », « de Bretagne »… */
export const DE_REGION = {
  "Île-de-France": "d'Île-de-France", "Hauts-de-France": "des Hauts-de-France", "Occitanie": "d'Occitanie", "Nouvelle-Aquitaine": "de Nouvelle-Aquitaine", "Auvergne-Rhône-Alpes": "d'Auvergne-Rhône-Alpes", "Provence-Alpes-Côte d'Azur": "de Provence-Alpes-Côte d'Azur", "Grand Est": "du Grand Est", "Bretagne": "de Bretagne", "Normandie": "de Normandie", "Pays de la Loire": "des Pays de la Loire", "Centre-Val de Loire": "du Centre-Val de Loire", "Bourgogne-Franche-Comté": "de Bourgogne-Franche-Comté", "Corse": "de Corse", "Outre-mer": "d'outre-mer",
};
/** Une région telle qu'on l'écrit dans la langue de la page. */
export const region = (r) => (r === "Outre-mer" ? L(r, "Overseas France") : r === "Corse" ? L(r, "Corsica") : r === "Bretagne" ? L(r, "Brittany") : r === "Normandie" ? L(r, "Normandy") : r);

const COMPTES = {
  publics: () => L("Montre ses comptes", "Publishes its accounts"),
  caches: () => L("Dépose ses comptes, mais les cache", "Files its accounts, but hides them"),
  arretes: (m) => L(`Plus de comptes depuis ${duree(m.cm)}`, `No accounts for ${duree(m.cm)}`),
  jeune: () => L("Trop jeune pour avoir des comptes", "Too young to have accounts"),
  jamais: () => L("N'a jamais déposé de comptes", "Has never filed accounts"),
};

/** Tout ce qu'on pouvait savoir d'elle avant l'année, du plus parlant au plus banal. */
export function faits(m, combien = 6) {
  const f = [];
  if (m.v) f.push(L("Une voisine est tombée, à la même adresse", "A neighbour at the same address fell"));
  if (m.fp === 1) f.push(L("Doit plus que ce qu'elle possède", "Owes more than it owns"));
  if (m.pe >= 2) f.push(L(`En perte ${enLettres(m.pe)} ans sur trois`, `Lost money ${enLettres(m.pe)} years out of three`));
  f.push(COMPTES[m.c](m));
  if (m.re) f.push(L("Derniers comptes très en retard", "Last accounts filed very late"));
  if (m.fe) f.push(L("A fermé un établissement", "Closed one of its sites"));
  if (m.s) f.push(L("A déménagé son siège", "Moved its head office"));
  if (m.d) f.push(L("A changé de dirigeants", "Changed directors"));
  if (m.pe === 1) f.push(L("Une année de perte sur trois", "One loss-making year out of three"));
  if (m.ou) f.push(L("A ouvert un établissement", "Opened a new site"));
  if (m.fp === 0 && m.c === "publics") f.push(L("Possède plus que ce qu'elle doit", "Owns more than it owes"));
  if (m.k != null) f.push(L(`${euros(m.k)} de capital au départ`, `Started with ${euros(m.k)} of capital`));
  // le risque de son métier vient toujours en dernier : c'est ce que tout le monde peut deviner
  return [...f.slice(0, combien - 1), ...(m.x ? [L(`${m.x} sur 1 000 tombent par an dans ce métier`, `${m.x} in 1,000 go under each year in this trade`)] : [])];
}

const RAISONS = { metier: ["son métier", "its trade"], lieu: ["son coin", "its area"], age: ["son âge", "its age"], depart: ["son capital de départ", "its starting capital"], comptes: ["ses comptes", "its accounts"], bilan: ["son bilan", "its balance sheet"], direction: ["ses changements de dirigeants", "its changes of directors"], adresse: ["son adresse", "its address"], etablissements: ["ses établissements", "its sites"], changements: ["ses changements récents", "its recent changes"] };
/** Les deux ou trois choses qui ont le plus fait monter sa note. */
export const raisons = (m, combien = 2) => Object.entries(m.w ?? {}).filter(([, p]) => p > 0.12).sort((a, b) => b[1] - a[1]).slice(0, combien).map(([r]) => L(...RAISONS[r]));
export const lister = (l) => (l.length < 2 ? l.join("") : `${l.slice(0, -1).join(", ")} ${L("et", "and")} ${l.at(-1)}`);

export const procedure = (q) => (q === "l" ? "liquidation" : L("redressement", "receivership"));
/** Une entreprise de la ville en deux lignes : ce qu'elle est, et ce qu'elle est devenue. */
export const presenter = (m) => [metier(m.m), `${ans(m.a)}${m.r ? `, ${region(m.r)}` : ""}${m.t ? `, ${procedure(m.q)} ${L("en", "in")} ${leMois(m.t - 1)}` : L(", toujours debout", ", still standing")}`];
