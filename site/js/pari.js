// Le pari de l'année suivante : une liste chiffrée avant le premier jugement, et un compte chaque matin.

import { $, dateLongue, ecrire, nombre, pourcent } from "./outils.js";
import { L, surLangue } from "./langue.js";

export function pari({ scene, ville, decors, scelle, modele }) {
  const r = scelle.releves?.at(-1), note = modele.annees.at(-1);
  surLangue(() => {
    const parti = r?.chutes >= 100, battre = pourcent(note.dix, 0), le = dateLongue(scelle.scelle_le);
    ecrire($("#titre-pari"), parti ? L(`${scelle.annee} : ${pourcent(r.trouvees / r.chutes, 0)} vues venir.`, `${scelle.annee}: ${pourcent(r.trouvees / r.chutes, 0)} seen coming.`) : L(`Et en ${scelle.annee} ? Le pari est déjà fait.`, `And in ${scelle.annee}? The bet is already placed.`));
    const depart = L(`Le ${le}, Sismo a classé ${nombre(scelle.societes)} sociétés et la liste a été chiffrée : plus personne ne peut la retoucher.`, `On ${le}, Sismo ranked ${nombre(scelle.societes)} companies and the list was locked away, encrypted: nobody can change it now.`);
    ecrire($("#dit-pari"), `${depart} ${parti
      ? L(`Au ${dateLongue(r.jour)}, ${nombre(r.chutes)} sont tombées, dont ${nombre(r.trouvees)} dans ses 10 % les plus fragiles. À battre : ${battre}.`, `By ${dateLongue(r.jour)}, ${nombre(r.chutes)} had gone under, ${nombre(r.trouvees)} of them among its 10% most fragile. Score to beat: ${battre}.`)
      : L(`Chaque matin de ${scelle.annee}, il comptera ici les faillites qu'il avait vues venir. À battre : ${battre}.`, `Every morning in ${scelle.annee}, this page will count the bankruptcies it saw coming. Score to beat: ${battre}.`)}`);
  });
  $("#empreinte").textContent = scelle.empreinte ?? "";
  return { pari: { entrer() { decors.recit.etat(); decors.recit.poser(); for (let i = 0; i < ville.n; i++) ville.voile[i] = 0.25; } } };
}
