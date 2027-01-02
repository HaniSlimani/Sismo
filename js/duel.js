// Le duel : deux vraies entreprises, une seule est tombée. À celui qui regarde de trouver laquelle, contre le modèle.

import { $, $$, creer, ecrire, pourcent, titre } from "./outils.js";
import { ans, faits, lister, procedure, raisons, region } from "./dire.js";
import { L, metier, surLangue } from "./langue.js";
import { batir, des, melangerListe } from "./ville.js";

const MANCHES = 5;

export function duel({ scene, ville, decors, enseigne, duels }) {
  const zone = $("#duel"), dit = $(".dit", zone), score = $(".score", zone), cotes = $$(".cote", zone), suivant = $(".suivant", zone);
  const file = melangerListe([...duels.duels.keys()], des(1 + Math.floor(Math.random() * 1e6)));
  let k = -1, paire = null, points = { vous: 0, sismo: 0, joues: 0 }, places = [], garde = null;

  function pose() {
    const [a, b] = places.map((i) => scene.arrivee(ville, i)), l = places.reduce((s, i) => s + ville.g.corps[i * 4] * decors.ville.hasard.jeux[i], 0), rapport = scene.L / scene.H, angle = 0.6;
    const distance = Math.max(scene.couche ? 9.6 : 7.9, (l + 0.3) / 2 / (Math.tan(angle / 2) * rapport * scene.part));
    return { cible: [(a[0] + b[0]) / 2, a[1] + 0.8, (a[2] + b[2]) / 2], distance, lacet: 0, pente: 0.11, angle, glisse: scene.couche ? [1 - scene.part, 0.42] : [0, scene.etroit ? 0.02 : 0.05], libre: 2 };
  }

  function montrer() {
    k++; const d = duels.duels[file[k % file.length]], gauche = Math.random() < 0.5; paire = { d, fini: false, qui: gauche ? ["tombe", "tient"] : ["tient", "tombe"] };
    places.forEach((i, n) => {
      const m = d[paire.qui[n]], l = garde.largeurs[n]; batir(ville.g, i, m, enseigne(m), 3 + ((file[k % file.length] * 7 + n * 31) % 89), { bas: true });
      ville.g.corps[i * 4] = l; ville.chute[i] = 0; ville.g.etat[i * 4] = 0; ville.voile[i] = 0; ville.choisi[i] = 0.25; ville.eteint[i] = 0; ville.rouge[i] = 1;
      cotes[n].disabled = false; cotes[n].className = "cote";
    });
    ville.g.sale.add("corps").add("genre"); scene.trancher(0.15); dire();
  }

  function repondre(n) {
    if (paire.fini) return; const { d, qui } = paire, tombee = qui.indexOf("tombe"); Object.assign(paire, { fini: true, juste: n === tombee });
    points.joues++; points.vous += paire.juste ? 1 : 0; points.sismo += d.sismo;
    // ici le rideau tombe toujours jusqu'en bas : à moitié, on croirait qu'il s'est coincé. Le texte dit si c'est un redressement
    scene.tomber(ville, places[tombee], "l"); ville.choisi[places[1 - tombee]] = 0.5; cotes.forEach((c, x) => { c.disabled = true; c.classList.add(x === tombee ? "tombee" : "debout"); });
    dire();
  }

  /** Tout ce qui est écrit autour des deux boutiques, dans l'état où en est le duel. */
  function dire() {
    if (!paire) return; const { d, qui, fini, juste } = paire;
    const ecrireCotes = (combien) => qui.forEach((q, n) => {
      const m = d[q], c = cotes[n], sort = fini && q === "tombe" ? `${titre(procedure(m.q))} ${L("en", "in")} ${duels.annee}` : `${ans(m.a)}${m.r ? `, ${region(m.r)}` : ""}`;
      c.replaceChildren(creer("strong", {}, metier(m.m)), creer("span", {}, titre(sort)), creer("ul", {}, ...faits(m, combien).map((f) => creer("li", {}, f))));
      c.setAttribute("aria-label", `${metier(m.m)}, ${sort}. ${faits(m, 5).join(". ")}.${fini ? "" : L(" Parier qu'elle est tombée.", " Bet that it went under.")}`);
    });
    // autant d'indices qu'il en tient au-dessus du bas de l'écran
    let combien = 5; ecrireCotes(combien); while (combien > 2 && cotes.some((c) => { const ul = $("ul", c); return ul.offsetTop + ul.offsetHeight > c.offsetHeight - 42; })) ecrireCotes(--combien);
    const dernier = points.joues >= MANCHES, pourquoi = raisons(d.tombe);
    ecrire(dit, !fini ? (points.joues ? L("Et ces deux-là ?", "And these two?") : L(`L'une des deux a fait faillite en ${duels.annee}. Touchez celle qui, d'après vous, va tomber.`, `One of these two went bankrupt in ${duels.annee}. Tap the one you think it was.`))
      : dernier ? bilan()
      : `${juste ? L("Bien vu.", "Good call.") : L("Perdu, c'était l'autre.", "Missed, it was the other one.")} ${d.sismo
        ? L(`Sismo l'avait trouvée${pourquoi.length ? `, surtout pour ${lister(pourquoi)}` : ""}.`, `Sismo had found it${pourquoi.length ? `, mostly because of ${lister(pourquoi)}` : ""}.`)
        : juste ? L("Sismo, lui, s'est trompé.", "Sismo got it wrong.") : L("Sismo s'est trompé aussi.", "Sismo got it wrong too.")}`);
    suivant.textContent = dernier ? L("Rejouer", "Play again") : L("Deux autres", "Next pair"); suivant.hidden = !fini;
    score.replaceChildren(creer("span", {}, `${L("Vous", "You")} ${points.vous}`), creer("span", {}, `Sismo ${points.sismo}`), creer("span", {}, dernier ? L("Terminé", "Done") : L(`Duel ${points.joues + (fini ? 0 : 1)} sur ${MANCHES}`, `Duel ${points.joues + (fini ? 0 : 1)} of ${MANCHES}`)));
  }
  function bilan() {
    const { vous, sismo } = points, part = pourcent(duels.gagnes, 0);
    return L(`${vous > sismo ? "Vous l'avez battu" : vous === sismo ? "Égalité" : "Il gagne"}, ${Math.max(vous, sismo)} à ${Math.min(vous, sismo)}. Sur toutes les paires possibles en France, Sismo désigne la bonne dans ${part} des cas.`,
      `${vous > sismo ? "You beat it" : vous === sismo ? "A draw" : "It wins"}, ${Math.max(vous, sismo)} to ${Math.min(vous, sismo)}. Across every possible pair in France, Sismo picks the right one ${part} of the time.`);
  }
  surLangue(dire);

  cotes.forEach((c, n) => c.addEventListener("click", () => repondre(n)));
  suivant.addEventListener("click", () => { if (points.joues >= MANCHES) points = { vous: 0, sismo: 0, joues: 0 }; montrer(); });

  return {
    duel: {
      entrer() {
        const { recit } = decors, { ordre, colonnes } = decors.ville, m = Math.floor(colonnes / 2); places = [ordre[m - 1], ordre[m]];
        recit.etat(); recit.poser({ pres: pose, coupe: true }); garde = scene.emprunter(ville, places);
        // les voisines du quai restent dans l'ombre, et les rues de derrière presque éteintes : leurs enseignes passeraient sous le texte
        ordre.forEach((i, k) => { ville.voile[i] = k < colonnes ? 0.72 : 1; });
        const p = pose(); scene.ombreVoulue = 0.95; scene.basVoulu = 0.52; scene.nuit.bassin = [420, 330, 1.3, -3.9];
        // chaque bouton couvre sa boutique, là où elle sera à l'arrivée, et son texte ne sort jamais de la page
        const marge = $(".pas", zone).offsetLeft;
        places.forEach((i, n) => {
          const [x, y, z] = scene.arrivee(ville, i, 0, 1.45), a = ville.g.placeB[i * 4 + 3], l = (ville.g.corps[i * 4] * decors.ville.hasard.jeux[i]) / 2;
          const [[g, bas], [d]] = [-1, 1].map((s) => scene.viser(p, [x + s * l * Math.cos(a), y, z - s * l * Math.sin(a)]));
          Object.assign(cotes[n].style, { left: `${Math.round(g - marge)}px`, width: `${Math.round(d - g)}px`, paddingLeft: `${Math.round(Math.max(n ? 9 : 4, marge - g))}px`, paddingRight: `${Math.round(Math.max(7, d - scene.L + marge))}px` });
          if (!n) zone.style.setProperty("--sol", `${Math.round(bas + 14)}px`);
        });
        if (!paire || paire.fini) montrer(); else { k--; montrer(); }
      },
      sortir() { garde?.rendre(); garde = null; scene.nuit.bassin = decors.ville.reglages.bassin; },
    },
  };
}
