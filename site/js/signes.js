// Les signes avant la chute : de combien le taux de chute augmente quand le signe est là.

import { $, creer, decimal, lire, nombre, pourcent } from "./outils.js";

export async function dessinerSignes() {
  const d = await lire("donnees/signes.json");
  const max = Math.max(...d.signes.map((s) => s.taux));
  const moyenne = d.moyenne;
  $("#phrase-signes").textContent = `En moyenne, ${decimal(moyenne * 1000)} sociétés sur 1 000 tombent dans l'année. Quand un de ces signes est présent un 31 décembre, voici combien tombent l'année d'après.`;
  $("#liste-signes").replaceChildren(...d.signes.map((s) => creer("li", {},
    creer("span", {}, s.texte),
    creer("span", { class: "barre" },
      creer("i", { class: s.taux < moyenne ? "moins" : null, style: `width:${(s.taux / max) * 62}%` }),
      creer("span", {}, creer("b", {}, decimal(s.taux * 1000)), ` sur 1 000`)))));
  const premiere = Number(d.photos[0].slice(0, 4)) + 1;
  const derniere = Number(d.photos.at(-1).slice(0, 4)) + 1;
  $("#note-signes").textContent = `Taux observés de ${premiere} à ${derniere}, sur ${nombre(d.societes)} observations (une société compte une fois par année). Un signe n'est pas une cause : une société qui déménage tombe plus souvent, mais déménager ne fait pas tomber. Chaque taux est calculé sur les sociétés pour lesquelles l'information existe ; la moyenne de toutes est de ${pourcent(moyenne)}.`;
}
