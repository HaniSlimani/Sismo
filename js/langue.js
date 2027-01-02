// La langue de la page : le français, ou l'anglais d'un clic. Chaque texte est écrit dans les deux langues, côte à côte dans le code.
// L'adresse avec « ?en » ouvre la page directement en anglais.

import { METIERS_EN, SECTEURS_EN } from "./mots_en.js";

const adresse = globalThis.location, page = globalThis.document;
const demandee = () => { const p = new URLSearchParams(adresse?.search ?? ""); return p.has("en") ? "en" : p.has("fr") ? "fr" : null; };
const gardee = () => { try { return localStorage.getItem("langue"); } catch { return null; } };
let langue = demandee() ?? (adresse ? gardee() : null) ?? "fr";

export const enAnglais = () => langue === "en";
/** Le texte dans la langue choisie. */
export const L = (fr, en) => (langue === "en" ? en : fr);
/** Le nom d'un métier, d'un secteur : les données sont en français. */
export const metier = (nom) => (langue === "en" ? METIERS_EN[nom] ?? nom : nom);
export const secteur = (nom) => (langue === "en" ? SECTEURS_EN[nom] ?? nom : nom);

const suiveurs = [];
/** Écrit un texte maintenant, et le récrit à chaque changement de langue. */
export function surLangue(ecrire) { suiveurs.push(ecrire); ecrire(); }

export function changerLangue(vers = enAnglais() ? "fr" : "en") {
  langue = vers; try { localStorage.setItem("langue", vers); } catch { /* navigation privée */ }
  const autres = adresse.search.slice(1).split("&").filter((x) => x && !/^(en|fr)\b/.test(x)), suite = [...(vers === "en" ? ["en"] : []), ...autres].join("&");
  history.replaceState(null, "", `${adresse.pathname}${suite ? `?${suite}` : ""}${adresse.hash}`);
  for (const f of suiveurs) f();
}

/** Les textes écrits dans la page portent leur version anglaise dans « data-en », leurs attributs dans « data-en-… ». */
export function traduirePage(ensuite) {
  const textes = [...page.querySelectorAll("[data-en]")].map((e) => [e, e.innerHTML, e.dataset.en]);
  const attributs = ["aria-label", "placeholder"].flatMap((nom) => [...page.querySelectorAll(`[data-en-${nom}]`)].map((e) => [e, nom, e.getAttribute(nom), e.getAttribute(`data-en-${nom}`)]));
  const titre = [page.title, page.documentElement.dataset.titreEn];
  surLangue(() => {
    page.documentElement.lang = langue; page.title = L(...titre);
    for (const [e, fr, en] of textes) e.innerHTML = L(fr, en);
    for (const [e, nom, fr, en] of attributs) e.setAttribute(nom, L(fr, en));
    ensuite();
  });
}
