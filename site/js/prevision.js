// Ce que vaut le modèle : on choisit combien de sociétés on surveille, il dit combien de chutes on aurait vues venir.

import { $, couleur, crayon, creer, decimal, lire, nombre, pourcent, suivreLargeur } from "./outils.js";

/** Le curseur va de 0,1 % à 100 %, plus finement au début : c'est là que tout se joue. */
const versPart = (v) => (v >= 100 ? 1 : 0.001 * 1000 ** (v / 100));

function lireCourbe(points, part) {
  const i = points.findIndex(([p]) => p >= part);
  if (i <= 0) return points[0][1];
  const [[p0, a0], [p1, a1]] = [points[i - 1], points[i]];
  return a0 + ((part - p0) / (p1 - p0)) * (a1 - a0);
}

const direPart = (p) => (p < 0.01 ? pourcent(p, 1) : p < 0.1 ? pourcent(p, 1).replace(",0 ", " ") : `${Math.round(p * 100)} %`);

export async function dessinerPrevision() {
  const m = await lire("donnees/modele.json");
  const dix = lireCourbe(m.gain, 0.1);
  $("#titre-prevision").textContent = `En surveillant 10 % des sociétés, on voit venir ${Math.round(dix * 100)} % des chutes.`;
  $("#phrase-prevision").textContent = `Le modèle a appris sur les photos de fin d'année de ${m.appris[0]} à ${m.appris[1]}. Puis il a classé les ${nombre(m.societes)} sociétés vivantes au 31 décembre ${m.annee - 1}, sans rien savoir de ${m.annee}. Voici ce qui s'est vraiment passé.`;

  const curseur = $("#part");
  const canevas = $("#gain");
  let c, l;
  const h = 340;

  function repondre() {
    const part = versPart(Number(curseur.value));
    const trouvees = lireCourbe(m.gain, part);
    const surveillees = Math.round(part * m.societes);
    const chutes = Math.round(trouvees * m.chutes);
    $("#part-dite").textContent = direPart(part);
    curseur.setAttribute("aria-valuetext", direPart(part));
    $("#reponse").textContent = `${nombre(surveillees)} sociétés surveillées, ${nombre(chutes)} chutes trouvées sur ${nombre(m.chutes)}. Une société surveillée sur ${nombre(Math.max(1, Math.round(surveillees / chutes)))} est vraiment tombée.`;
    tracer(part, trouvees);
  }

  function tracer(part, trouvees) {
    if (!c) return;
    const [g, d, haut, bas] = [44, l - 12, 14, h - 34];
    const x = (p) => g + p * (d - g);
    const y = (p) => bas - p * (bas - haut);
    c.clearRect(0, 0, l, h);
    c.font = "12px B612, sans-serif";
    c.lineWidth = 1;
    for (const p of [0, 0.25, 0.5, 0.75, 1]) {
      c.strokeStyle = couleur("trame");
      c.beginPath(); c.moveTo(g, Math.round(y(p)) + 0.5); c.lineTo(d, Math.round(y(p)) + 0.5); c.stroke();
      c.fillStyle = couleur("encre-2");
      c.textAlign = "right"; c.textBaseline = "middle"; c.fillText(`${p * 100} %`, g - 8, y(p));
      c.textAlign = p === 0 ? "left" : p === 1 ? "right" : "center"; c.textBaseline = "alphabetic"; c.fillText(`${p * 100} %`, x(p), h - 14);
    }
    // au hasard
    c.strokeStyle = couleur("encre-2"); c.setLineDash([3, 4]);
    c.beginPath(); c.moveTo(x(0), y(0)); c.lineTo(x(1), y(1)); c.stroke(); c.setLineDash([]);
    // le modèle
    c.strokeStyle = couleur("encre"); c.lineWidth = 2; c.lineJoin = "round";
    c.beginPath(); m.gain.forEach(([p, a], i) => (i ? c.lineTo(x(p), y(a)) : c.moveTo(x(p), y(a)))); c.stroke();
    // là où on en est
    c.strokeStyle = couleur("plume"); c.lineWidth = 1.5;
    c.beginPath(); c.moveTo(x(part), y(0)); c.lineTo(x(part), y(trouvees)); c.lineTo(x(0), y(trouvees)); c.stroke();
    c.fillStyle = couleur("plume"); c.beginPath(); c.arc(x(part), y(trouvees), 5, 0, 7); c.fill();
    c.fillStyle = couleur("encre-2"); c.textAlign = "left"; c.fillText("au hasard", x(0.62), y(0.62) + 22);
    c.fillStyle = couleur("encre"); c.fillText("le modèle", x(0.5), y(lireCourbe(m.gain, 0.5)) + 24);
  }

  curseur.addEventListener("input", repondre);
  suivreLargeur(canevas.parentElement, (largeur) => { l = largeur; c = crayon(canevas, l, h); repondre(); });
  repondre();
  juger(m);
}

/** Les vérifications : la même note, regardée sous plusieurs angles. */
function juger(m) {
  const ligne = (balise, ...cases) => creer("tr", {}, ...cases.map((t, i) => creer(balise, { class: i ? "n" : null }, t)));
  const tableau = (tete, lignes) => creer("div", { class: "defile" }, creer("table", { class: "notes" }, creer("thead", {}, ligne("th", ...tete)), creer("tbody", {}, ...lignes.map((l) => ligne("td", ...l)))));
  const parAnnee = (dire) => m.annees.map(dire);
  const annees = tableau(["Année prévue", ...parAnnee((a) => String(a.annee))], [
    ["Trouvées dans les 10 % les plus à risque", ...parAnnee((a) => pourcent(a.dix, 0))],
    ["Tombées parmi les 10 000 premières", ...parAnnee((a) => pourcent(a.premieres, 0))],
    ["Bien classées", ...parAnnee((a) => decimal(a.auc, 2))],
    ["Chutes attendues", ...parAnnee((a) => nombre(Math.round(a.attendu / 100) * 100))],
    ["Chutes réelles", ...parAnnee((a) => nombre(a.chutes))],
  ]);
  const comparaison = tableau(["Façon de classer", "Trouvées dans les 10 %", "Bien classées"], m.rivaux.map((r) => [r.nom, pourcent(r.dix, 0), decimal(r.auc, 2)]));
  $("#juges").replaceChildren(
    creer("h3", {}, "Il tient d'une année sur l'autre"),
    creer("p", {}, "Pour chaque année, le modèle réapprend seulement avec ce qui était connu avant. « Bien classées » se lit ainsi : si on tire au hasard une société qui va tomber et une qui va tenir, c'est la chance que le modèle mette la bonne devant. 0,5 serait le hasard, 1 la perfection."),
    annees,
    creer("h3", {}, "Il fait mieux que les règles simples"),
    comparaison,
  );
}
