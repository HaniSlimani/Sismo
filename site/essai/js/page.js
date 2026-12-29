// Assemble la page.

import { $, lire, souderTout } from "./outils.js";
import { brancherRecherche, prendreScene } from "./entreprise.js";
import { lireSol } from "./sol.js";
import { Monde } from "./monde.js";
import { Pays } from "./pays.js";
import { Vie } from "./vie.js";

const racine = document.documentElement;

async function ouvrirNappe() {
  const [donnees, villes] = await Promise.all([lireSol("donnees/sol.gz"), lire("donnees/villes.json"), document.fonts.ready]);
  const monde = new Monde($("#nappe"), donnees);
  const pays = monde.ajouter(new Pays(donnees, villes)), vie = monde.ajouter(new Vie());
  monde.tourner($("#toucher"), (e, geste) => pays.viser(e, geste));
  prendreScene(vie);
  window.sismo = { monde, pays, vie };
  racine.dataset.pret = "1";
}

souderTout(document.body);
lire("donnees/france.json").then((f) => { $("#titre").textContent = `Toutes les ${Math.floor((365.25 * 24 * 60) / f.total)} minutes, une entreprise tombe.`; });
ouvrirNappe().catch((e) => { console.error(e); racine.classList.add("sans-nappe"); }).finally(brancherRecherche);
