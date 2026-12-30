// La ville : 1 000 bâtiments, une vraie entreprise dans chacun. Ici on décide où ils sont, ce qu'ils font et d'où on les regarde.

import { adoucir, borner, melanger, multiplier, perspective, projeter, regarder, rejoindre } from "./calcul.js";
import { FAMILLES, peindreEnseignes, peindreVitrines } from "./vitrines.js";

/** Toujours le même hasard, pour que la ville soit la même à chaque visite. */
export const des = (graine) => () => { graine = (graine * 16807) % 2147483647; return (graine - 1) / 2147483646; };
export function melangerListe(liste, tirer) { for (let i = liste.length - 1; i > 0; i--) { const j = Math.floor(tirer() * (i + 1)); [liste[i], liste[j]] = [liste[j], liste[i]]; } return liste; }

const HANGARS = new Set(["garage", "entrepot", "usine", "route", "chantier", "energie", "atelier", "ferme"]);
const BUREAUX = new Set(["bureau", "holding", "immo", "hotel", "sante"]);
const STORES = { resto: 0.75, bar: 0.6, pain: 0.8, boutique: 0.5, salon: 0.3, hotel: 0.5 };

/** Le corps d'un bâtiment : sa largeur, sa hauteur, son toit. Tiré au sort, mais toujours pareil pour la même entreprise. */
export function batir(groupe, i, maison, enseigne, graine, { bas = false } = {}) {
  const t = des(1 + Math.floor(graine * 9973) + i * 37); t(); t();
  const hangar = HANGARS.has(maison.f) && !(maison.f === "chantier" && t() < 0.55) && !(maison.f === "atelier" && t() < 0.5), bureau = BUREAUX.has(maison.f) && t() < 0.6;
  const largeur = hangar ? 2.25 + t() * 0.5 : 1.75 + t() * 0.75;
  const hauteur = hangar ? 1.42 + t() * 0.12 : bas ? 1.98 + t() * 0.08 : t() < 0.22 ? 2.5 + t() * 0.22 : 1.92 + t() * 0.14;
  groupe.corps.set([largeur, hauteur, hangar ? 0.34 + t() * 0.14 : 0.34 + t() * 0.16, graine], i * 4);
  groupe.genre.set([Math.max(0, FAMILLES.indexOf(maison.f)), enseigne, hangar ? 1 : bureau ? 2 : 0, t() < (STORES[maison.f] ?? 0) && !hangar ? 1 : 0], i * 4);
}

/**
 * Range des bâtiments en gradins, une rue au-dessus de l'autre, courbées vers celui qui regarde.
 * Comme au théâtre, la pente se creuse vers le haut : chaque vitrine passe au-dessus du toit de devant.
 */
export function gradins(groupe, ordre, colonnes, { pas, rayon, largeurRang, oeil, vue = 2.5, marcheMin = 1.25 }) {
  const places = new Float32Array(groupe.n * 4), jeux = new Float32Array(groupe.n).fill(1), rangs = Math.ceil(ordre.length / colonnes), hauteurs = [0];
  for (let r = 1; r < rangs + 6; r++) {
    const y = hauteurs[r - 1], z = -(r - 1) * pas;
    hauteurs.push(y + borner(vue - (pas * (oeil[1] - y - 1)) / (oeil[2] - z), marcheMin, vue));
  }
  for (let r = 0; r < rangs; r++) {
    const rang = ordre.slice(r * colonnes, (r + 1) * colonnes), somme = rang.reduce((s, i) => s + groupe.corps[i * 4], 0), jeu = largeurRang / somme;
    let x = (-somme * jeu) / 2;
    for (const i of rang) {
      const l = groupe.corps[i * 4] * jeu, a = (x + l / 2) / rayon, R = rayon + r * pas; x += l;
      places.set([Math.sin(a) * R, hauteurs[r], rayon - Math.cos(a) * R, -a], i * 4); jeux[i] = jeu * (R / rayon) * 1.004;
    }
  }
  return { places, jeux, hauteurs, rangs };
}

/** Autour de la ville, des maisons éteintes : elles ne comptent pas, elles prolongent les rues dans le noir. */
export function alentours(groupe, { pas, rayon, largeurRang }, hauteurs, rangs, bord) {
  let i = 0; const tirer = des(77);
  for (let r = 0; r < hauteurs.length && i < groupe.n; r++) {
    const derriere = r >= rangs, debut = derriere ? -(largeurRang / 2 + bord * 2.2) : largeurRang / 2 + 0.3, fin = derriere ? -debut : largeurRang / 2 + bord * 2.2;
    for (const cote of derriere ? [1] : [-1, 1]) for (let x = debut; x < fin && i < groupe.n; i++) {
      const l = 1.8 + tirer() * 0.9, a = (cote * (x + l / 2)) / rayon, R = rayon + r * pas; x += l;
      groupe.corps.set([l, 1.9 + tirer() * 0.5, 0.35 + tirer() * 0.2, tirer() * 100], i * 4); groupe.genre.set([19, 0, 0, 0], i * 4);
      groupe.placeA.set([Math.sin(a) * R, hauteurs[r], rayon - Math.cos(a) * R, -a], i * 4);
      groupe.etat.set([0, 0, 0, 0.45 + 0.4 * borner(derriere ? (r - rangs + 1) / 5 : (x - debut) / (fin - debut))], i * 4); groupe.etat2.set([1, 0, 0, (R / rayon) * 1.004], i * 4);
    }
  }
  groupe.placeB.set(groupe.placeA);
}

/** Cherche d'où regarder, sous une pente donnée, pour que toute la ville tienne dans l'écran sans rien couper. */
export function cadrer(points, rapport, { angle, pente, zone: [haut, bas], large = 0.98 }) {
  const essayer = (d) => {
    const c = points.milieu, oeil = [c[0], c[1] + Math.sin(pente) * d, c[2] + Math.cos(pente) * d], m = multiplier(perspective(angle, rapport, 0.1, 900), regarder(oeil, c));
    let [x, y0, y1] = [0, 9, -9]; for (const q of points.bords) { const [u, v] = projeter(m, q); x = Math.max(x, Math.abs(u - 0.5) * 2); y0 = Math.min(y0, v); y1 = Math.max(y1, v); }
    return { x, y0, y1, oeil };
  };
  let [a, b] = [10, 700];
  for (let k = 0; k < 26; k++) { const d = (a + b) / 2, e = essayer(d); if (e.x > large || e.y1 - e.y0 > bas - haut) a = d; else b = d; }
  const e = essayer(b);
  return { oeil: e.oeil, cible: points.milieu, angle, glisse: [0, e.y0 + e.y1 - haut - bas], tient: e };
}

export { adoucir, borner, melanger, projeter, rejoindre, peindreEnseignes, peindreVitrines };
