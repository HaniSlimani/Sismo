// Passer la souris ou le doigt sur un bâtiment pour savoir qui c'est.

export function survol({ scene, mots, conducteur, dire }) {
  let ici = -1, groupe = null, mot = null, pas = null;
  function lacher() { if (ici >= 0) groupe.choisi[ici] = 0; mots.enlever(mot); ici = -1; mot = null; }
  function viser(e) {
    const quoi = dire[conducteur.nom]; if (!quoi || e.target.closest?.("a, button, input, select, textarea, summary, .papier")) return lacher();
    const [v, texte] = quoi, i = scene.dessous(v, e.clientX, e.clientY, scene.etroit ? 20 : 24); if (i === ici && pas === conducteur.nom) return;
    lacher(); const t = i >= 0 && texte(i); if (!t) return;
    [ici, groupe, pas] = [i, v, conducteur.nom]; v.choisi[i] = 1; mot = mots.mettre(v, i, t[0], t[1], { duree: 0, sorte: v.chute[i] ? "rouge" : "" });
  }
  addEventListener("pointermove", (e) => { if (e.pointerType === "mouse") viser(e); });
  addEventListener("click", viser);
  // en changeant de pas, le mot s'en va avec
  scene.ecoute.add(() => { if (mot && pas !== conducteur.nom) lacher(); });
}
