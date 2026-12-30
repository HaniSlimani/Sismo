// Petites fonctions utilisées partout dans la page.

import { L } from "./langue.js";

export const $ = (selecteur, dans = document) => dans.querySelector(selecteur);
export const $$ = (selecteur, dans = document) => [...dans.querySelectorAll(selecteur)];

// chaque langue a sa façon d'écrire les nombres et les dates
const [NOMBRE, DATE_LONGUE, DATE_COURTE] = [["fr-FR"], ["en-GB"]].map(([l]) => [new Intl.NumberFormat(l), ...["long", "short"].map((month) => new Intl.DateTimeFormat(l, { day: "numeric", month, year: "numeric", timeZone: "UTC" }))]).reduce((a, b) => a.map((fr, i) => ({ fr, en: b[i] })));
const selon = (formes) => L(formes.fr, formes.en);

export const nombre = (n) => selon(NOMBRE).format(n).replace(/\u202f/g, "\u00a0");
export const decimal = (n, chiffres = 1) => n.toLocaleString(L("fr-FR", "en-GB"), { minimumFractionDigits: chiffres, maximumFractionDigits: chiffres });
export const pourcent = (part, chiffres = 1) => `${decimal(part * 100, chiffres)}${L(" %", "%")}`;
export const euros = (n) => L(`${nombre(n)} €`, `€${nombre(n)}`);
export const dateLongue = (d) => L(DATE_LONGUE.fr.format(versDate(d)).replace(/^1 /, "1er "), DATE_LONGUE.en.format(versDate(d)));
export const dateCourte = (d) => selon(DATE_COURTE).format(versDate(d));

export const titre = (t) => t.charAt(0).toUpperCase() + t.slice(1);

/** VILLENEUVE-D'ASCQ -> Villeneuve-d'Ascq, VITRY-SUR-SEINE -> Vitry-sur-Seine */
const PETITS_MOTS = new Set(["sur", "sous", "les", "lès", "le", "la", "de", "du", "des", "en", "et", "aux", "au", "à", "d", "l"]);
export const nomDeVille = (t) => titre(t.toLowerCase().replace(/[^\s'’-]+/g, (mot) => (PETITS_MOTS.has(mot) ? mot : titre(mot))));

export function versDate(d) {
  return d instanceof Date ? d : new Date(`${String(d).slice(0, 10)}T00:00:00Z`);
}

export const JOUR = 86_400_000;
export const annees = (a, b) => (versDate(b) - versDate(a)) / JOUR / 365.25;
export const mois = (a, b) => annees(a, b) * 12;

/** Lit un fichier JSON, une seule fois même si plusieurs outils le demandent. */
const lus = new Map();
export function lire(adresse) {
  if (!lus.has(adresse)) {
    lus.set(adresse, fetch(adresse).then((r) => {
      if (!r.ok) throw new Error(`${adresse} : ${r.status}`);
      return r.json();
    }));
  }
  return lus.get(adresse);
}

/** Typographie : « ces signes ? » restent collés à leur mot en fin de ligne, et un nombre à ce qu'il compte. */
const COMPTE = /(\d(?:er)?) (?=(?:millions?|ans?|mois|years?|months?|janvier|février|mars|avril|mai|juin|juillet|août|septembre|octobre|novembre|décembre|January|February|March|April|May|June|July|August|September|October|November|December)\b)/g;
export const souder = (t) => t.replace(/'/g, "’").replace(/« /g, "«\u00a0").replace(/ (?=[»?!:;%])/g, "\u00a0").replace(/(\d) (?=\d{3}(?!\d))/g, "$1\u00a0").replace(COMPTE, "$1\u00a0");
/** Écrit un texte dans un élément, avec la bonne typographie. */
export const ecrire = (element, texte) => { element.textContent = souder(texte); };
export function souderTout(element) {
  const textes = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
  while (textes.nextNode()) {
    const soude = souder(textes.currentNode.data);
    if (soude !== textes.currentNode.data) textes.currentNode.data = soude;
  }
}

/** Crée un élément : creer("p", { class: "note" }, "texte", autreElement) */
export function creer(nom, attributs = {}, ...enfants) {
  const e = document.createElement(nom);
  for (const [cle, valeur] of Object.entries(attributs)) {
    if (valeur === false || valeur == null) continue;
    if (cle.startsWith("on")) e.addEventListener(cle.slice(2), valeur);
    else e.setAttribute(cle, valeur === true ? "" : valeur);
  }
  e.append(...enfants.filter((x) => x != null).map((x) => (typeof x === "string" ? souder(x) : x)));
  return e;
}

export const calme = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
