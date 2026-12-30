// La page : elle réunit la scène, le récit et les outils, puis fait tourner le tout.

import { $, calme, lire, souderTout } from "./outils.js";
import { Nuit } from "./nuit.js";
import { Scene, entourer, plan } from "./scene.js";
import { Etiquettes } from "./etiquettes.js";
import { Recit } from "./recit.js";
import { peindreEnseignes, peindreVitrines } from "./vitrines.js";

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
  const [donnees, modele] = await Promise.all([lire("donnees/ville.json"), lire("donnees/modele.json"), document.fonts.load('600 40px "Mona Sans"')]);
  const nuit = new Nuit(canevas), scene = new Scene(canevas, nuit);
  const noms = [...new Set(donnees.maisons.map((m) => m.m))], enseigne = (m) => noms.indexOf(m.m);
  nuit.texture("vitrines", peindreVitrines()); nuit.texture("enseignes", peindreEnseignes(noms, CASE, COLONNES)); nuit.planche = [COLONNES, Math.ceil(noms.length / COLONNES), 0, 0];
  mesurer(nuit);
  const ville = scene.creer("ville", donnees.maisons, enseigne, { phares: true });
  const mots = new Etiquettes($("#etiquettes"), scene), recit = new Recit({ scene, ville, plan: null, mots, donnees, modele });
  let p = plan(scene, ville, recit.exemple); recit.plan = p; scene.placer(ville, p.hasard); entourer(scene, p);

  // les lumières s'allument une à une, comme quand la nuit tombe
  if (!calme()) for (let i = 0; i < ville.n; i++) { ville.g.etat2[i * 4] = 1 + Math.random() * 6; }
  scene.fondu = 0;

  scene.aller(p.large, 0); chronometrer(nuit, scene);

  let large = scene.L, haut = scene.H;
  addEventListener("resize", () => {
    mesurer(nuit); if (scene.L === large && Math.abs(scene.H - haut) < 130) return; [large, haut] = [scene.L, scene.H];
    p = plan(scene, ville, recit.exemple); recit.plan = p; scene.placer(ville, recit.trie ? p.tri : p.hasard); entourer(scene, p); const ou = recit.pas; recit.pas = -1; recit.entrer(ou);
  });
  addEventListener("pointermove", (e) => { if (e.pointerType === "mouse") scene.souris = [(e.clientX / scene.L) * 2 - 1, (e.clientY / scene.H) * 2 - 1]; });

  const suivre = () => recit.entrer(recit.compter());
  const sismo = { scene, recit, nuit, finesse, arret: false, un: (dt, voir = true) => { suivre(); recit.avancer(dt); scene.avancer(dt); if (voir) scene.dessiner(); } };
  window.sismo = sismo; let avant = performance.now(), tour = false, reste = 0;
  const image = (t) => { requestAnimationFrame(image); const dt = (t - avant) / 1000; avant = t; if (sismo.arret || document.hidden) return;
    // quand rien ne bouge sauf l'eau, une image sur deux suffit
    if (!scene.bouge && (tour = !tour)) { reste += dt; return; }
    if (scene.bouge && dt < 0.2) ajuster(nuit, dt); sismo.un(Math.min(dt + reste, 0.07)); reste = 0;
  };
  requestAnimationFrame((t) => { avant = t; image(t); });
  document.documentElement.dataset.pret = "oui";
}

demarrer().catch((e) => { console.error(e); document.documentElement.classList.add("sans-ville"); });
