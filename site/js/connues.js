// Douze enseignes que tout le monde connaît, pour comprendre d'un coup d'œil ce qu'est une faillite.
// Les dates sont celles des jugements publiés au BODACC pour la société qui portait l'enseigne.

import { $, calme } from "./outils.js";
import { MOIS } from "./dire.js";
import { entourer, gradinsPour } from "./scene.js";
import { batir } from "./ville.js";

const DOUZE = [
  { m: "Habitat", f: "boutique", siren: "389389545", liquidee: "2023-12-28" }, { m: "Leroy Merlin", f: "entrepot" }, { m: "San Marina", f: "boutique", siren: "321875205", liquidee: "2023-02-20" }, { m: "Go Sport", f: "boutique", siren: "428560031", liquidee: "2023-06-13" },
  { m: "Picard", f: "boutique" }, { m: "Casa", f: "boutique", siren: "613650373", liquidee: "2025-06-27" }, { m: "Kookaï", f: "boutique", siren: "399292994", liquidee: "2023-11-30" }, { m: "Decathlon", f: "sport" },
  { m: "Naf Naf", f: "boutique", siren: "884276569", liquidee: "2024-06-18" }, { m: "Yves Rocher", f: "salon" }, { m: "Sephora", f: "salon" }, { m: "Boulanger", f: "boutique" },
];
export const NOMS_CONNUS = DOUZE.map((x) => x.m);

export function connues({ scene, enseigne, mots, conducteur }) {
  const v = scene.creer("connues", DOUZE, enseigne, { graine: 31, bas: true }), tombees = DOUZE.map((x, i) => ({ ...x, i })).filter((x) => x.liquidee).sort((a, b) => (a.liquidee < b.liquidee ? -1 : 1));
  let decor = null;

  function planter() {
    const r = scene.L / scene.H, texte = $('[data-pas="connues"]'), haut = Math.min(0.55, (texte.offsetTop + texte.offsetHeight + (scene.etroit ? 34 : 46)) / scene.H), zone = [haut, 0.93];
    DOUZE.forEach((m, i) => batir(v.g, i, m, enseigne(m), 9 + i * 7.1, { bas: true }));
    decor = gradinsPour(scene, v, { colonnes: Math.min(6, Math.max(3, Math.round(Math.sqrt((12 * 1.013 * r) / (zone[1] - zone[0]))))), ordre: [...DOUZE.keys()], zone, pente: 0.2, angle: 0.6, arrondi: 2.6, large: 0.95 });
    entourer(scene, decor, "autourConnues", 26);
  }
  // au clic sur un rideau tombé, on va lire les vraies annonces de l'entreprise
  addEventListener("click", (e) => {
    if (conducteur.nom !== "connues" || e.target.closest?.("a, button")) return;
    const i = scene.dessous(v, e.clientX, e.clientY, 90); if (i >= 0 && DOUZE[i].siren) location.hash = DOUZE[i].siren;
  });

  return {
    planter,
    pas: {
      connues: {
        entrer({ premier }) {
          for (let i = 0; i < v.n; i++) { v.chute[i] = 0; v.rouge[i] = 1; v.eteint[i] = 0; v.g.etat[i * 4] = 0; v.g.etat[i * 4 + 1] = 0; }
          scene.montrer(decor, "connues", "autourConnues"); scene.ombreVoulue = 0.9; scene.basVoulu = 0.62; scene.placer(v, decor.hasard); scene.aller({ ...decor.large, distance: decor.large.distance * (calme() ? 1 : 1.16) }, 0.01); if (premier) scene.fondu = 0;
          scene.aller(decor.large, 5);
          tombees.forEach((x, k) => scene.apres(1.5 + k * 0.62, () => { if (conducteur.nom !== "connues") return; scene.tomber(v, x.i, "l"); const [an, mois] = x.liquidee.split("-"); mots.mettre(v, x.i, `${MOIS[mois - 1]} ${an}`, null, { sorte: "rouge", duree: 1.5 }); }));
        },
        sortir() { mots.vider(); },
      },
    },
  };
}
