// La page : elle réunit la scène, le récit et les outils, puis fait tourner le tout.

import { $, $$, calme, lire, souderTout } from "./outils.js";
import { Nuit } from "./nuit.js";
import { NuitSimple } from "./simple.js";
import { Scene, entourer, gradinsPour } from "./scene.js";
import { Etiquettes } from "./etiquettes.js";
import { Conducteur } from "./conducteur.js";
import { guirlande } from "./guirlande.js";
import { metier, surLangue, traduirePage } from "./langue.js";
import { recit } from "./recit.js";
import { NOMS_CONNUS, connues } from "./connues.js";
import { duel } from "./duel.js";
import { savoir } from "./savoir.js";
import { ouvrir } from "./ouvrir.js";
import { verifier } from "./verifier.js";
import { clients } from "./clients.js";
import { pari } from "./pari.js";
import { survol } from "./survol.js";
import { presenter } from "./dire.js";
import { peindreEnseignes, peindreVitrines, repeindre } from "./vitrines.js";

let canevas = $("#ville");
const COLONNES = 8, CASE = [512, 64];

/** Combien de vrais pixels par pixel d'écran : le plus net possible, sans faire souffrir l'appareil. */
const finesse = { max: 2, k: 1, plafond: 1, temps: [], bonnes: 0 };
function ajuster(nuit, dt) {
  const f = finesse; f.temps.push(dt); if (f.temps.length < 45) return;
  const t = f.temps.sort((a, b) => a - b)[22], avant = f.k; f.temps = [];
  if (t > 0.0185) { f.plafond = Math.max(0.45, f.k * 0.97); f.k = Math.max(0.45, f.k * (t > 0.026 ? 0.82 : 0.92)); f.bonnes = 0; }
  else if (++f.bonnes >= 3 && f.k < f.plafond) { f.k = Math.min(f.plafond, f.k * 1.12); f.bonnes = 0; }   // tout va bien : on tente un peu plus net
  if (f.k !== avant) mesurer(nuit);
}
function mesurer(nuit) {
  const l = canevas.clientWidth, h = canevas.clientHeight, d = Math.min(devicePixelRatio || 1, nuit.simple ? 1.5 : finesse.max, Math.sqrt(4.2e6 / (l * h)));
  nuit.tailler(l * d * finesse.k, h * d * finesse.k);
}
/** Avant de commencer, on chronomètre quelques images : une petite carte graphique reçoit une image un peu moins fine, et reste fluide. */
function chronometrer(nuit, scene) {
  if (nuit.simple || new URLSearchParams(location.search).has("net")) return;
  const { gl } = nuit, un = new Uint8Array(4), temps = [];
  const debut = performance.now(), image = () => { const a = performance.now(); scene.dessiner(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, un); return performance.now() - a; };
  // une carte graphique au repos tourne au ralenti : on la réveille avant de mesurer
  do temps.push(image()); while (performance.now() - debut < 260 && temps.length < 40);
  const t = temps.slice(-5).sort((a, b) => a - b)[Math.floor(Math.min(5, temps.length) / 2)]; finesse.mesure = t;
  if (t > 12) { finesse.k = Math.max(0.55, Math.sqrt(12 / t)); mesurer(nuit); }
}

/** La ville en relief si la carte graphique le permet, sinon la même en aplats. */
function allumer() {
  if (!new URLSearchParams(location.search).has("simple")) try { return new Nuit(canevas); } catch (e) { console.info("ville dessinée sans carte graphique :", e.message); }
  // un canevas qui a refusé un dessin n'en accepte pas toujours un autre : on en prend un neuf
  const neuf = canevas.cloneNode(); canevas.replaceWith(neuf); canevas = neuf; document.documentElement.classList.add("simple");
  return new NuitSimple(canevas);
}

async function demarrer() {
  traduirePage(() => souderTout(document.body));
  const [donnees, modele, duels, questions, survie, metiers, scelle, signes] = await Promise.all(["ville", "modele", "duels", "questions", "survie", "metiers", "scelle", "signes"].map((f) => lire(`donnees/${f}.json`)).concat(document.fonts.load('600 40px "Mona Sans"')));
  const nuit = allumer(), scene = new Scene(canevas, nuit);
  // une enseigne par métier rencontré dans la page, peinte une fois pour toutes
  const noms = [...new Set([...donnees.maisons, ...duels.duels.flatMap((d) => [d.tombe, d.tient])].map((m) => m.m).concat(survie.metiers.map((m) => m.nom), NOMS_CONNUS))], enseigne = (m) => Math.max(0, noms.indexOf(m.m));
  // les dernières cases attendent l'entreprise qu'on cherchera, puis une liste de clients
  const LIBRES = 62, libre = noms.length, planche = peindreEnseignes([...noms.map(metier), ...Array(LIBRES).fill("")], CASE, COLONNES);
  nuit.texture("vitrines", peindreVitrines()); nuit.texture("enseignes", planche); nuit.planche = [COLONNES, Math.ceil((libre + LIBRES) / COLONNES), ...CASE];
  const peints = [], peindreNom = (nom, n = 0) => { if (peints[n] !== nom) { peints[n] = nom; repeindre(planche, nom, libre + n, CASE, COLONNES); nuit.texture("enseignes", planche); } return libre + n; };
  // les enseignes aussi changent de langue
  { let prete = false; surLangue(() => { if (prete) { noms.forEach((nom, i) => repeindre(planche, metier(nom), i, CASE, COLONNES)); nuit.texture("enseignes", planche); } prete = true; }); }
  mesurer(nuit);

  const ville = scene.creer("ville", donnees.maisons, enseigne, { phares: true }), cent = scene.creer("cent", Array.from({ length: 100 }, () => ({ m: "Restaurant", f: "resto" })), enseigne, { graine: 7, bas: true });
  const mots = new Etiquettes($("#etiquettes"), scene), conducteur = new Conducteur(), decors = {}, barre = guirlande({ conducteur });
  surLangue(() => mots.vider());
  const histoire = recit({ scene, ville, decors, mots, donnees, modele, conducteur }); decors.recit = histoire;

  /** Range chaque décor pour la taille de l'écran. */
  function planter() {
    const r = scene.L / scene.H, haute = r < 0.72, vu = scene.vu = Math.min(1, conducteur.hauteur / scene.H);
    // chaque décor commence juste sous le plus long des textes qui l'accompagnent
    const texte = (...noms) => Math.max(...noms.map((n) => { const e = $(`[data-pas="${n}"]`); return e.offsetTop + e.offsetHeight; })), sousTexte = texte("depart", "seize", "janvier", "sept", "qui", "tri"), haut = scene.couche ? scene.sous() : Math.min(0.46, Math.max(0.24, (sousTexte + 12) / scene.H));
    // autant de maisons par rue qu'il en faut pour remplir l'écran, de préférence un compte rond
    const libre = Math.sqrt(((haute ? 877 : 1013) * r * scene.part) / (0.94 - haut)), colonnes = [25, 40, 50].find((c) => Math.abs(c / libre - 1) < 0.09) ?? Math.round(Math.min(64, Math.max(22, libre)));
    decors.ville = gradinsPour(scene, ville, { colonnes, zone: [haut, (haute ? 0.945 : 0.93) * vu], pente: haute ? 0.5 : 0.42, angle: haute ? 0.6 : 0.75, arrondi: haute ? 1.25 : 1.7, serre: haute, vedette: histoire.exemple });
    scene.plafond = scene.couche ? 46 : sousTexte;
    entourer(scene, decors.ville, "autourVille", haute ? 9 : 20);
    // cent boutiques, sous chacun des deux textes qui s'en servent ; sur un téléphone, le premier a aussi un mot tout en bas
    for (const [nom, fin] of [["ouvrir", haute ? vu - 112 / scene.H : 0.88], ["redressement", haute ? 0.93 * vu : 0.88]]) {
      decors[nom] = gradinsPour(scene, cent, { colonnes: r < 0.8 ? 10 : scene.couche ? 13 : 20, zone: scene.couche ? [0.15, 0.88] : [Math.min(0.58, Math.max(haute ? 0.34 : 0.40, (texte(nom) + 16) / scene.H)), fin], pente: 0.36, angle: 0.62, arrondi: 1.6 }); entourer(scene, decors[nom], `autour-${nom}`, 14);
    }
    rideaux.planter();
    entourer(scene, { pas: 2.7, rayon: 400, largeurRang: 0, rangs: 0, hauteurs: [-500, -500, 0.6, 2, 3.4, 4.9, 6.4, 8, 9.6] }, "autourTours", 60);
  }
  const rideaux = connues({ scene, enseigne, mots, conducteur });
  Object.assign(conducteur.pas, histoire.pas, rideaux.pas, duel({ scene, ville, decors, enseigne, duels }), savoir({ scene, questions, signes, modele, mots }), ouvrir({ scene, decors, cent, enseigne, survie }));
  const recherche = verifier({ scene, ville, decors, metiers, peindreNom, conducteur }); const liste = clients({ scene, metiers, peindreNom, conducteur });
  Object.assign(conducteur.pas, recherche.pas, liste.pas, pari({ scene, ville, decors, scelle, modele }));
  planter();
  const deLaVille = [ville, (i) => presenter(donnees.maisons[i])];
  survol({ scene, mots, conducteur, dire: { seize: deLaVille, sept: deLaVille, qui: deLaVille, tri: deLaVille, clients: [liste.groupe, liste.dire] } });

  // les lumières s'allument une à une, comme quand la nuit tombe
  if (!calme()) for (let i = 0; i < ville.n; i++) ville.g.etat2[i * 4] = 1 + Math.random() * 6;
  scene.montrer(decors.ville, "ville", "autourVille"); scene.placer(ville, decors.ville.hasard); scene.aller(decors.ville.large, 0); chronometrer(nuit, scene); scene.decor = null; scene.fondu = 0;

  // d'une langue à l'autre, un texte peut prendre une ligne de plus : le décor se recale dessous
  const hauteurs = () => $$("[data-pas]").map((e) => e.offsetHeight); let mesures = null;
  surLangue(() => { const h = hauteurs(); if (mesures?.some((x, i) => Math.abs(x - h[i]) > 4)) replanter(); mesures = h; });

  let [large, haut] = [scene.L, scene.H];
  addEventListener("resize", () => {
    mesurer(nuit); if (scene.L === large && Math.abs(scene.H - haut) < 130) return; [large, haut] = [scene.L, scene.H];
    replanter();
  });
  function replanter() { const ou = conducteur.nom; conducteur.pas[ou]?.sortir?.(); planter(); mesures = hauteurs(); scene.trancher(); scene.decor = null; conducteur.nom = ""; conducteur.aller(ou); if (ou !== "fin") conducteur.defiler(ou); }
  addEventListener("pointermove", (e) => { if (e.pointerType === "mouse") scene.souris = [(e.clientX / scene.L) * 2 - 1, (e.clientY / scene.H) * 2 - 1]; });

  const suite = $("#suite"); suite.addEventListener("click", () => conducteur.defiler(conducteur.ici + 1)); conducteur.ecoute.add((nom) => { suite.hidden = nom === "fin"; document.documentElement.dataset.ecran = nom; });

  const sismo = { scene, conducteur, nuit, finesse, barre, arret: false, un: (dt, voir = true, vrai = dt) => { conducteur.avancer(dt, vrai); barre.avancer(dt); scene.avancer(dt); if (voir) scene.dessiner(); } };
  window.sismo = sismo; let avant = performance.now(), tour = false, reste = 0;
  const image = (t) => {
    requestAnimationFrame(image); const dt = (t - avant) / 1000; avant = t; if (sismo.arret || document.hidden) return;
    // quand rien ne bouge sauf l'eau, une image sur deux suffit
    if (!scene.bouge && !conducteur.bouge && (tour = !tour)) { reste += dt; return; }
    if (scene.bouge && dt < 0.2) ajuster(nuit, dt); sismo.un(Math.min(dt + reste, 0.07), true, Math.min(dt + reste, 0.4)); reste = 0;
  };
  recherche.suivreAdresse(); requestAnimationFrame((t) => { avant = t; image(t); });
  document.documentElement.dataset.pret = "oui";
}

demarrer().catch((e) => { console.error(e); document.documentElement.classList.add("sans-ville"); });
