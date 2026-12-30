// Petites fonctions utilisées partout dans la page.

export const $ = (selecteur, dans = document) => dans.querySelector(selecteur);
export const $$ = (selecteur, dans = document) => [...dans.querySelectorAll(selecteur)];

const NOMBRE = new Intl.NumberFormat("fr-FR");
const DATE_LONGUE = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
const DATE_COURTE = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });

export const nombre = (n) => NOMBRE.format(n).replace(/\u202f/g, "\u00a0");
export const decimal = (n, chiffres = 1) => n.toLocaleString("fr-FR", { minimumFractionDigits: chiffres, maximumFractionDigits: chiffres });
export const pourcent = (part, chiffres = 1) => `${decimal(part * 100, chiffres)} %`;
export const dateLongue = (d) => DATE_LONGUE.format(versDate(d)).replace(/^1 /, "1er ");
export const dateCourte = (d) => DATE_COURTE.format(versDate(d));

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
const AVANT = /\/(essai|ville)\//.test(location.pathname) ? "../" : ""; // la page d'essai lit les données du site
export function lire(adresse) {
  if (!lus.has(adresse)) {
    lus.set(adresse, fetch(AVANT + adresse).then((r) => {
      if (!r.ok) throw new Error(`${adresse} : ${r.status}`);
      return r.json();
    }));
  }
  return lus.get(adresse);
}

/** Typographie française : « ces signes ? » restent collés à leur mot en fin de ligne. */
export const souder = (t) => t.replace(/'/g, "’").replace(/« /g, "«\u00a0").replace(/ (?=[»?!:;%])/g, "\u00a0").replace(/(\d) (?=\d{3}(?!\d))/g, "$1\u00a0");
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

const SVG = "http://www.w3.org/2000/svg";
export function svg(nom, attributs = {}, ...enfants) {
  const e = document.createElementNS(SVG, nom);
  for (const [cle, valeur] of Object.entries(attributs)) if (valeur != null) e.setAttribute(cle, valeur);
  e.append(...enfants);
  return e;
}

/** Prépare un canevas net sur tous les écrans et rend son crayon. */
export function crayon(canevas, largeur, hauteur) {
  const finesse = Math.min(window.devicePixelRatio || 1, 2.5);
  canevas.width = Math.round(largeur * finesse);
  canevas.height = Math.round(hauteur * finesse);
  canevas.style.height = `${hauteur}px`;
  const c = canevas.getContext("2d");
  c.setTransform(finesse, 0, 0, finesse, 0, 0);
  return c;
}

export const couleur = (nom) => getComputedStyle(document.documentElement).getPropertyValue(`--${nom}`).trim();
export const calme = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Relance un dessin quand la largeur change. */
export function suivreLargeur(element, dessiner) {
  let avant = 0;
  new ResizeObserver(([e]) => {
    const l = Math.round(e.contentRect.width);
    if (l && l !== avant) { avant = l; dessiner(l); }
  }).observe(element);
}
