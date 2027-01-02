// Le panneau : ce qui se lit en liste s'ouvre par-dessus la ville, et se ferme d'un geste.

import { $, ecrire } from "./outils.js";

export function panneau(titre, ...contenu) {
  const d = $("#panneau"); ecrire($("#titre-panneau"), titre); $("#dans-panneau").replaceChildren(...contenu.filter(Boolean));
  if (!d.open) d.showModal(); $(".defile", d).scrollTop = 0;
}
