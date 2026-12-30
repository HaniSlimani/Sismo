// Le pari de l'année suivante : une liste chiffrée avant le premier jugement, et un compte chaque matin.

import { $, dateLongue, ecrire, nombre, pourcent } from "./outils.js";

export function pari({ scene, ville, decors, scelle, modele }) {
  const r = scelle.releves?.at(-1), note = modele.annees.at(-1);
  ecrire($("#titre-pari"), r?.chutes >= 100 ? `${scelle.annee} : ${pourcent(r.trouvees / r.chutes, 0)} vues venir.` : `Et en ${scelle.annee} ? Le pari est déjà fait.`);
  const depart = `Le ${dateLongue(scelle.scelle_le)}, Sismo a classé ${nombre(scelle.societes)} sociétés et la liste a été chiffrée : plus personne ne peut la retoucher.`;
  ecrire($("#dit-pari"), r?.chutes >= 100
    ? `${depart} Au ${dateLongue(r.jour)}, ${nombre(r.chutes)} sont tombées, dont ${nombre(r.trouvees)} dans ses 10 % les plus fragiles. À battre : ${pourcent(note.dix, 0)}.`
    : `${depart} Chaque matin de ${scelle.annee}, il comptera ici les faillites qu'il avait vues venir. À battre : ${pourcent(note.dix, 0)}.`);
  $("#empreinte").textContent = scelle.empreinte ?? "";
  return { pari: { entrer() { decors.recit.etat(); decors.recit.poser(); for (let i = 0; i < ville.n; i++) ville.voile[i] = 0.25; } } };
}
