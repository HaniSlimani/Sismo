// Assemble la page. Chaque partie est indépendante : si l'une échoue, les autres s'affichent quand même.

import { $, dateLongue, lire, nombre, souderTout } from "./outils.js";
import { Sismogramme } from "./sismogramme.js";
import { brancherRecherche } from "./entreprise.js";
import { brancherListe } from "./portefeuille.js";
import { dessinerFrance } from "./france.js";
import { dessinerSignes } from "./signes.js";
import { dessinerPrevision } from "./prevision.js";
import { dessinerScelle } from "./scelle.js";

const REPERES = [
  { date: "2008-01-04", texte: "début des données" },
  { date: "2009-06-15", texte: "crise financière" },
  { date: "2020-03-17", texte: "confinement, puis aides de l'État" },
];

async function ouvrirPage() {
  const [battements, france] = await Promise.all([lire("donnees/battements.json"), lire("donnees/france.json")]);
  const minutes = (365.25 * 24 * 60) / france.total;
  $("#titre").textContent = `En France, une entreprise tombe toutes les ${Math.floor(minutes)} minutes.`;
  $("#total-an").textContent = nombre(france.total);
  $("#maj").textContent = `Jugements lus jusqu'au journal du ${dateLongue(battements.fin)}.`;
  new Sismogramme($("#tambour"), $("#lecture"), { ...battements, reperes: REPERES });
}

souderTout(document.body);
brancherRecherche();
brancherListe();
document.fonts.load("12px B612").finally(() => {
  ouvrirPage().catch((e) => console.error(e));
  // une section n'apparaît que si ses chiffres sont arrivés
  for (const [id, dessiner] of Object.entries({ france: dessinerFrance, signes: dessinerSignes, prevision: dessinerPrevision, scelle: dessinerScelle })) {
    const section = document.getElementById(id);
    section.hidden = false;
    dessiner().then(() => souderTout(section)).catch((e) => { section.hidden = true; $(`nav a[href="#${id}"]`).hidden = true; console.error(id, e); });
  }
});
