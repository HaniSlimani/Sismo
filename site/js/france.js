// La carte et les secteurs : on clique d'un côté, l'autre se met à jour.

import { $, creer, dateLongue, decimal, lire, nombre, svg } from "./outils.js";

const ENCRES = ["#f3e3e1", "#e9bfbc", "#dc918f", "#cb5a5c", "#ab1f2c", "#6d0b1a"];
const somme = (t) => t.reduce((a, b) => a + b, 0);

export async function dessinerFrance() {
  const [d, carte] = await Promise.all([lire("donnees/france.json"), lire("donnees/carte.json")]);
  const etat = { secteur: null, departement: null };
  const codes = Object.keys(carte.departements);
  const taux = (dep, s) => {
    const x = d.departements[dep];
    const [chutes, societes] = s == null ? [somme(x.chutes), somme(x.societes)] : [x.chutes[s], x.societes[s]];
    return societes >= 150 ? (chutes / societes) * 1000 : null; // en dessous, le taux ne veut rien dire
  };

  // ---------- la carte
  const zone = $("#carte");
  zone.setAttribute("viewBox", `0 0 ${carte.largeur} ${carte.hauteur}`);
  const traits = new Map();
  const poser = (code, forme) => {
    const p = svg("path", { d: forme.d, tabindex: 0, role: "button" });
    p.append(svg("title"));
    const choisir = () => { etat.departement = etat.departement === code ? null : code; peindre(); };
    p.addEventListener("click", choisir);
    p.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); choisir(); } });
    zone.append(p);
    traits.set(code, [...(traits.get(code) ?? []), p]);
  };
  for (const code of codes) poser(code, carte.departements[code]);
  for (const code of Object.keys(carte.couronne)) poser(code, carte.couronne[code]);
  zone.append(svg("text", { x: 34, y: 28 }, "Paris et petite couronne"));

  function peindreCarte() {
    const valeurs = codes.map((c) => taux(c, etat.secteur)).filter((t) => t != null).sort((a, b) => a - b);
    const seuils = ENCRES.slice(1).map((_, i) => valeurs[Math.floor(((i + 1) / ENCRES.length) * valeurs.length)]);
    for (const code of codes) {
      const t = taux(code, etat.secteur);
      const rang = t == null ? -1 : seuils.filter((s) => t >= s).length;
      for (const p of traits.get(code)) {
        p.setAttribute("fill", rang < 0 ? "#e7eae9" : ENCRES[rang]);
        p.classList.toggle("choisi", etat.departement === code);
        p.setAttribute("aria-pressed", etat.departement === code);
        const texte = `${d.departements[code].nom} : ${t == null ? "trop peu de sociétés" : `${decimal(t)} chutes pour 1 000 sociétés`}`;
        p.firstChild.textContent = texte;
        p.setAttribute("aria-label", texte);
      }
    }
    // le département choisi passe devant ses voisins
    for (const p of traits.get(etat.departement) ?? []) p.parentNode.append(p);
    const bornes = [valeurs[0], ...seuils, valeurs.at(-1)];
    $("#legende").replaceChildren(...ENCRES.map((c, i) => creer("span", { style: `--c:${c}` }, `${decimal(bornes[i])} à ${decimal(bornes[i + 1])}`)), creer("span", { style: "--c:transparent" }, "chutes pour 1 000 sociétés, en un an"));
  }

  // ---------- les secteurs
  function peindreSecteurs() {
    const dep = etat.departement ? [etat.departement] : Object.keys(d.departements);
    const lignes = d.secteurs.map((s, i) => {
      const [chutes, avant, societes] = ["chutes", "avant", "societes"].map((k) => somme(dep.map((c) => d.departements[c][k][i])));
      return { ...s, i, chutes, avant, societes, taux: societes >= 100 ? (chutes / societes) * 1000 : 0 };
    }).filter((s) => s.code !== "XX" && s.societes >= 100).sort((a, b) => b.taux - a.taux);
    const max = Math.max(...lignes.map((s) => s.taux));
    $("#secteurs").replaceChildren(...lignes.map((s) => {
      const evolution = s.avant >= 20 ? (s.chutes / s.avant - 1) * 100 : null;
      return creer("li", {}, creer("button", {
        type: "button", "aria-pressed": String(etat.secteur === s.i),
        onclick: () => { etat.secteur = etat.secteur === s.i ? null : s.i; peindre(); },
      },
      creer("span", {}, s.court),
      creer("span", { class: "barre" }, creer("i", { style: `width:${(s.taux / max) * 56}%` }), creer("span", {}, decimal(s.taux), " ",
        creer("small", {}, evolution == null ? "" : `${evolution >= 0 ? "+" : "−"}${nombre(Math.abs(Math.round(evolution)))} %`)))));
    }));
    const ou = etat.departement ? d.departements[etat.departement].nom : "toute la France";
    $("#titre-secteurs").textContent = `Par secteur, ${ou}`;
    $("#lecture-secteurs").textContent = `Chutes de sociétés pour 1 000 sociétés, sur les douze mois qui finissent le ${dateLongue(d.fin)}. En petit, l'évolution sur un an. Touchez un secteur pour changer la carte, un département pour changer les barres.`;
  }

  function peindre() { peindreCarte(); peindreSecteurs(); }
  peindre();

  // ---------- les phrases, écrites à partir des chiffres
  // on compare les départements d'au moins 10 000 sociétés : dans les petits, une dizaine de chutes suffit à tout changer
  const rangs = codes.filter((c) => somme(d.departements[c].societes) >= 10_000).map((c) => [d.departements[c].nom, taux(c, null)]).sort((a, b) => b[1] - a[1]);
  const [haut, bas] = [rangs[0], rangs.at(-1)];
  $("#titre-france").textContent = `Le risque change de 1 à ${Math.floor(haut[1] / bas[1])} selon le département.`;
  $("#phrase-france").textContent = `Sur 1 000 sociétés, ${decimal(haut[1])} sont tombées en un an dans le département le plus touché (${haut[0]}), ${decimal(bas[1])} dans le moins touché (${bas[0]}). Le métier compte encore plus : touchez un secteur, la carte se redessine.`;
}
