// La page : elle réunit la scène, le récit et les outils, puis fait tourner le tout.

import { $, calme, lire, souderTout } from "./outils.js";
import { Nuit } from "./nuit.js";
import { Scene, entourer, gradinsPour } from "./scene.js";
import { Etiquettes } from "./etiquettes.js";
import { Conducteur } from "./conducteur.js";
import { recit } from "./recit.js";
import { duel } from "./duel.js";
import { savoir } from "./savoir.js";
import { ouvrir } from "./ouvrir.js";
import { verifier } from "./verifier.js";
import { pari } from "./pari.js";
import { peindreEnseignes, peindreVitrines, repeindre } from "./vitrines.js";

const canevas = $("#ville"), COLONNES = 8, CASE = [512, 64];

/** Combien de vrais pixels par pixel d'écran : le plus net possible, sans faire souffrir l'appareil. */
const finesse = { max: 2, k: 1, temps: [], attente: 0 };
function ajuster(nuit, dt) {
  const f = finesse; f.temps.push(dt); if (f.temps.length < 45) return;
  const t = f.temps.sort((a, b) => a - b)[22]; f.temps = [];
  if (t > 0.026 && f.k > 0.45) f.k *= 0.82; else if (t > 0.0185 && t < 0.026 && f.k > 0.75) f.k *= 0.92; else return;
  mesurer(nuit);
}
function mesurer(nuit) {
  const l = canevas.clientWidth, h = canevas.clientHeight, d = Math.min(devicePixelRatio || 1, finesse.max, Math.sqrt(4.2e6 / (l * h)));
  nuit.tailler(l * d * finesse.k, h * d * finesse.k);
}
/** Avant de commencer, on chronomètre quelques images : une petite carte graphique reçoit une image un peu moins fine, et reste fluide. */
function chronometrer(nuit, scene) {
  const { gl } = nuit, un = new Uint8Array(4), temps = [];
  for (let i = 0; i < 5; i++) { const a = performance.now(); scene.dessiner(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, un); temps.push(performance.now() - a); }
  const t = temps.slice(2).sort((a, b) => a - b)[1]; finesse.mesure = t;
  if (t > 10) { finesse.k = Math.max(0.55, Math.sqrt(10 / t)); mesurer(nuit); }
}

async function demarrer() {
  souderTout(document.body);
  const [donnees, modele, duels, questions, survie, metiers, scelle] = await Promise.all(["ville", "modele", "duels", "questions", "survie", "metiers", "scelle"].map((f) => lire(`donnees/${f}.json`)).concat(document.fonts.load('600 40px "Mona Sans"')));
  const nuit = new Nuit(canevas), scene = new Scene(canevas, nuit);
  // une enseigne par métier rencontré dans la page, peinte une fois pour toutes
  const noms = [...new Set([...donnees.maisons, ...duels.duels.flatMap((d) => [d.tombe, d.tient])].map((m) => m.m).concat(survie.metiers.map((m) => m.nom)))], enseigne = (m) => Math.max(0, noms.indexOf(m.m));
  const libre = noms.length, planche = peindreEnseignes([...noms, "Sismo"], CASE, COLONNES); // la dernière case attend l'entreprise qu'on cherchera
  nuit.texture("vitrines", peindreVitrines()); nuit.texture("enseignes", planche); nuit.planche = [COLONNES, Math.ceil((libre + 1) / COLONNES), 0, 0];
  const peindreNom = (nom) => { repeindre(planche, nom, libre, CASE, COLONNES); nuit.texture("enseignes", planche); return libre; };
  mesurer(nuit);

  const ville = scene.creer("ville", donnees.maisons, enseigne, { phares: true }), cent = scene.creer("cent", Array.from({ length: 100 }, () => ({ m: "Restaurant", f: "resto" })), enseigne, { graine: 7, bas: true });
  const mots = new Etiquettes($("#etiquettes"), scene), conducteur = new Conducteur(), decors = {};
  const histoire = recit({ scene, ville, decors, mots, donnees, modele, conducteur }); decors.recit = histoire;

  /** Range chaque décor pour la taille de l'écran. */
  function planter() {
    const r = scene.L / scene.H, haute = r < 0.72;
    decors.ville = gradinsPour(scene, ville, { colonnes: haute ? 25 : r < 1.25 ? 40 : 50, zone: haute ? [0.30, 0.945] : [0.29, 0.93], pente: haute ? 0.5 : 0.42, angle: haute ? 0.6 : 0.75, arrondi: haute ? 1.25 : 1.7, serre: haute, vedette: histoire.exemple });
    decors.cent = gradinsPour(scene, cent, { colonnes: r < 0.8 ? 10 : 20, zone: haute ? [0.40, 0.90] : [0.40, 0.88], pente: 0.36, angle: 0.62, arrondi: 1.6 });
    entourer(scene, decors.ville, "autourVille", haute ? 9 : 20); entourer(scene, decors.cent, "autourCent", 14);
    entourer(scene, { pas: 2.7, rayon: 400, largeurRang: 0, rangs: 0, hauteurs: [-500, -500, 0.6, 2, 3.4, 4.9, 6.4, 8, 9.6] }, "autourTours", 60);
  }
  planter();
  Object.assign(conducteur.pas, histoire.pas, duel({ scene, ville, decors, enseigne, duels }), savoir({ scene, questions, modele, mots }), ouvrir({ scene, decors, cent, enseigne, survie, conducteur }));
  const recherche = verifier({ scene, ville, decors, metiers, peindreNom, conducteur }); Object.assign(conducteur.pas, recherche.pas, pari({ scene, ville, decors, scelle, modele }));

  // les lumières s'allument une à une, comme quand la nuit tombe
  if (!calme()) for (let i = 0; i < ville.n; i++) ville.g.etat2[i * 4] = 1 + Math.random() * 6;
  scene.montrer(decors.ville, "ville", "autourVille"); scene.placer(ville, decors.ville.hasard); scene.aller(decors.ville.large, 0); chronometrer(nuit, scene); scene.decor = null; scene.fondu = 0;

  let [large, haut] = [scene.L, scene.H];
  addEventListener("resize", () => {
    mesurer(nuit); if (scene.L === large && Math.abs(scene.H - haut) < 130) return; [large, haut] = [scene.L, scene.H];
    const ou = conducteur.nom; conducteur.pas[ou]?.sortir?.(); planter(); scene.decor = null; conducteur.nom = ""; conducteur.aller(ou);
  });
  addEventListener("pointermove", (e) => { if (e.pointerType === "mouse") scene.souris = [(e.clientX / scene.L) * 2 - 1, (e.clientY / scene.H) * 2 - 1]; });

  const sismo = { scene, conducteur, nuit, finesse, arret: false, un: (dt, voir = true) => { conducteur.avancer(dt); scene.avancer(dt); if (voir) scene.dessiner(); } };
  window.sismo = sismo; let avant = performance.now(), tour = false, reste = 0;
  const image = (t) => {
    requestAnimationFrame(image); const dt = (t - avant) / 1000; avant = t; if (sismo.arret || document.hidden) return;
    // quand rien ne bouge sauf l'eau, une image sur deux suffit
    if (!scene.bouge && (tour = !tour)) { reste += dt; return; }
    if (scene.bouge && dt < 0.2) ajuster(nuit, dt); sismo.un(Math.min(dt + reste, 0.07)); reste = 0;
  };
  recherche.suivreAdresse(); requestAnimationFrame((t) => { avant = t; image(t); });
  document.documentElement.dataset.pret = "oui";
}

demarrer().catch((e) => { console.error(e); document.documentElement.classList.add("sans-ville"); });
