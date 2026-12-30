// Le duel : deux vraies entreprises, une seule est tombée. À celui qui regarde de trouver laquelle, contre le modèle.

import { $, $$, creer, ecrire, pourcent } from "./outils.js";
import { ans, faits, lister, raisons } from "./dire.js";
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
      cotes[n].replaceChildren(creer("strong", {}, m.m), creer("span", {}, `${ans(m.a)}${m.r ? `, ${m.r}` : ""}`), creer("ul", {}, ...faits(m, scene.H < 700 ? 3 : scene.etroit ? 4 : 5).map((f) => creer("li", {}, f))));
      cotes[n].disabled = false; cotes[n].className = "cote"; cotes[n].setAttribute("aria-label", `${m.m}, ${ans(m.a)}. ${faits(m, 5).join(". ")}. Parier qu'elle est tombée.`);
    });
    ville.g.sale.add("corps").add("genre"); suivant.hidden = true;
    ecrire(dit, points.joues ? "Et ces deux-là ?" : `L'une des deux a fait faillite en ${duels.annee}. Touchez celle qui, d'après vous, va tomber.`); compter();
  }

  function repondre(n) {
    if (paire.fini) return; paire.fini = true; const { d, qui } = paire, tombee = qui.indexOf("tombe"), juste = n === tombee, m = d.tombe, pourquoi = raisons(m);
    points.joues++; points.vous += juste ? 1 : 0; points.sismo += d.sismo;
    scene.tomber(ville, places[tombee], m.q); ville.choisi[places[1 - tombee]] = 0.5; cotes.forEach((c, x) => { c.disabled = true; c.classList.add(x === tombee ? "tombee" : "debout"); if (x === n) c.classList.add("pari"); });
    const lui = d.sismo ? `Sismo l'avait trouvée${pourquoi.length ? `, surtout pour ${lister(pourquoi)}` : ""}.` : "Sismo s'est trompé aussi.";
    ecrire(dit, points.joues < MANCHES ? `${juste ? "Bien vu." : "Perdu, c'était l'autre."} ${d.sismo ? lui : juste ? "Sismo, lui, s'est trompé." : lui}` : fin());
    suivant.textContent = points.joues < MANCHES ? "Deux autres" : "Rejouer"; suivant.hidden = false; compter();
  }
  const fin = () => `${points.vous > points.sismo ? "Vous l'avez battu" : points.vous === points.sismo ? "Égalité" : "Il gagne"}, ${points.vous} à ${points.sismo}. Sur toutes les paires possibles en France, Sismo désigne la bonne dans ${pourcent(duels.gagnes, 0)} des cas.`;
  const compter = () => { score.replaceChildren(creer("span", {}, `Vous ${points.vous}`), creer("span", {}, `Sismo ${points.sismo}`), creer("span", {}, points.joues < MANCHES ? `Duel ${points.joues + (paire?.fini ? 0 : 1)} sur ${MANCHES}` : "Terminé")); };

  cotes.forEach((c, n) => c.addEventListener("click", () => repondre(n)));
  suivant.addEventListener("click", () => { if (points.joues >= MANCHES) points = { vous: 0, sismo: 0, joues: 0 }; montrer(); });

  return {
    duel: {
      entrer({ premier }) {
        const { recit } = decors; const { ordre, colonnes } = decors.ville, m = Math.floor(colonnes / 2);
        recit.etat(); recit.poser(); garde = scene.emprunter(ville, [ordre[m - 1], ordre[m]]); places = garde.places;
        // les voisines du quai restent dans l'ombre, et les rues de derrière presque éteintes : leurs enseignes passeraient sous le texte
        ordre.forEach((i, k) => { ville.voile[i] = k < colonnes ? 0.72 : 1; });
        const p = pose(); scene.ombreVoulue = 0.95; scene.basVoulu = 0.52; scene.nuit.bassin = [420, 330, 1.3, -3.9]; scene.aller(p, premier ? 0 : 2.6);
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
