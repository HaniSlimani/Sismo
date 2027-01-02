// La scène : elle fait vivre la ville. Les rideaux tombent, les faisceaux s'allument, la caméra se déplace.
// Le récit lui dit seulement où aller et ce qui doit être allumé ; elle s'occupe du chemin.

import { adoucir, borner, melanger, multiplier, perspective, projeter, regarder, rejoindre } from "./calcul.js";
import { alentours, batir, cadrer, des, gradins, melangerListe } from "./ville.js";
import { calme } from "./outils.js";

/** Un œil se décrit par ce qu'il regarde, à quelle distance et sous quel angle : c'est ce qui rend les voyages doux. */
const versOeil = ({ cible, distance, lacet, pente }) => [cible[0] + Math.sin(lacet) * Math.cos(pente) * distance, cible[1] + Math.sin(pente) * distance, cible[2] + Math.cos(lacet) * Math.cos(pente) * distance];

export class Scene {
  constructor(canevas, nuit) {
    Object.assign(this, { canevas, nuit, groupes: {}, temps: 0, voyage: null, pose: null, souris: [0, 0], penche: [0, 0], tire: [0, 0], ecoute: new Set(), plusTard: [], ombre: [1, 0.55, 0, 0.55], ombreVoulue: 0.35, basVoulu: 0.55, cote: [0.55, 0], coteVoulu: 0, fondu: 0, fonduVoulu: 1, vu: 1 });
  }

  // « vu » : sur un téléphone, les barres du navigateur cachent le bas de l'image, jusqu'à une part « vu » de sa hauteur
  get L() { return this.canevas.clientWidth; }
  get H() { return this.canevas.clientHeight; }
  /** Un téléphone couché : le texte se met à gauche, la ville à droite. */
  get couche() { return this.H < 480 && this.L > this.H * 1.5; }
  get etroit() { return !this.couche && (this.L < 700 || this.L / this.H < 0.8); }
  /** La part de la largeur que prend la ville, collée à droite. */
  get part() { return this.couche ? 0.55 : 1; }
  /** La hauteur, entre 0 et 1, où la place commence sous un texte. */
  sous(texte, marge) { return this.couche ? 0.15 : (texte.offsetTop + texte.offsetHeight + marge) / this.H; }
  /** Assombrit l'image derrière un texte, sur toute sa hauteur. */
  voiler(texte, force) { this.ombreVoulue = force; this.basVoulu = this.couche ? 0.5 : borner(0.86 - this.sous(texte, 0), 0.12, 0.62); }

  /** Un groupe de bâtiments et tout ce qui peut lui arriver. Les valeurs « voulues » sont rejointes en douceur. */
  creer(nom, maisons, enseigne, { graine = 42, bas = false, phares = false } = {}) {
    const n = maisons.length, g = this.nuit.groupe(n), t = des(graine);
    g.phares = phares; maisons.forEach((m, i) => batir(g, i, m, enseigne(m), m.g ?? (m.g = 1 + t() * 97), { bas: bas || this.etroit }));
    for (let i = 0; i < n; i++) g.etat2[i * 4 + 3] = 1;
    const v = { g, maisons, n, rideau: new Float32Array(n), chute: new Float32Array(n), rouge: new Float32Array(n), phare: new Float32Array(n), voile: new Float32Array(n), eteint: new Float32Array(n), choisi: new Float32Array(n), eclair: new Float32Array(n), retard: new Float32Array(n), vit: new Float32Array(n).fill(3), ordre: null };
    this.groupes[nom] = v; g.visible = false;
    return v;
  }

  /** Change de décor : quels groupes on voit, et les réglages de l'eau, du ciel et de la brume qui vont avec. */
  montrer(decor, ...noms) {
    if (this.decor && this.decor !== decor) this.trancher();
    this.coteVoulu = 0; this.decor = decor; Object.assign(this.nuit, decor.reglages, { terrasse: 2.7 });
    for (const [nom, v] of Object.entries(this.groupes)) v.g.visible = noms.includes(nom);
  }
  /** Où tomberait un point à l'écran, vu depuis une pose où l'on n'est pas encore ? Sert à poser le texte au bon endroit. */
  viser(pose, point) {
    const p = { lacet: 0, pente: 0.2, angle: 0.7, glisse: [0, 0], ...pose }, [x, y] = projeter(multiplier(perspective(p.angle, this.L / this.H, 0.15, 900, p.glisse), regarder(versOeil(p), p.cible)), point);
    return [x * this.L, y * this.H];
  }

  /** Pose les bâtiments d'un groupe, tout de suite ou en les faisant voler jusqu'à leur nouvelle place. */
  placer(v, { places, jeux }, duree = 0) {
    const { g } = v;
    if (!duree || calme()) { g.placeA.set(places); g.placeB.set(places); g.marche = 0; v.vol = null; jeux?.forEach((j, i) => { g.etat2[i * 4 + 3] = j; }); }
    else {
      if (g.marche > 0) g.placeA.set(g.placeB);
      g.placeB.set(places); g.marche = 0.0001; v.vol = { t: 0, duree, jeux, avant: Float32Array.from({ length: v.n }, (_, i) => g.etat2[i * 4 + 3]) };
    }
    g.sale.add("placeA").add("placeB").add("etat2").add("corps").add("genre");
  }

  /** Le rideau tombe : d'un coup, avec un petit rebond, et la lumière passe au rouge. */
  tomber(v, i, sorte = "l") { if (v.chute[i]) return; v.chute[i] = sorte === "l" ? 1 : 0.52; v.vit[i] = 0; v.eclair[i] = 1; }
  relever(v, i, retard = 0) { v.chute[i] = 0; v.retard[i] = retard; }

  /** Emprunte des vitrines de la ville pour y mettre d'autres entreprises. Rend une fonction qui remet tout comme avant. */
  emprunter(v, places) {
    const { g } = v, copie = (t) => places.map((i) => t.slice(i * 4, i * 4 + 4)), corps = copie(g.corps), genre = copie(g.genre);
    return { places, largeurs: corps.map((c) => c[0]), rendre: () => { places.forEach((i, n) => { g.corps.set(corps[n], i * 4); g.genre.set(genre[n], i * 4); v.chute[i] = 0; v.eteint[i] = 0; v.choisi[i] = 0; g.etat[i * 4] = 0; }); g.sale.add("corps").add("genre"); } };
  }

  /** Va regarder ailleurs. La distance change par multiplication : un zoom paraît alors régulier. */
  aller(pose, duree = 1.8) {
    const vers = { lacet: 0, pente: 0.2, angle: 0.7, glisse: [0, 0], ...pose };
    if (!this.pose || !duree || calme() || this.ailleurs !== this.decor) {
      this.ailleurs = this.decor; this.voyage = null; if (this.pose && calme() && duree) this.fondu = 0.15; this.pose = structuredClone(vers); return; }
    this.voyage = { de: structuredClone(this.pose), vers, t: 0, duree };
  }

  /** Change de plan d'un coup, comme au cinéma : on est déjà sur place, un peu en retrait, et l'on avance doucement. */
  couper(pose, duree = 1.6) { this.trancher(); this.aller({ ...pose, distance: pose.distance * (calme() ? 1 : 1.14) }, 0); this.aller(pose, duree); }
  /** L'image s'éteint un instant. Quand elle revient, rideaux et lumières sont déjà comme ils doivent être : rien ne bouge en retard. */
  trancher(noir = 0.04) { this.fondu = Math.min(this.fondu, noir); this.net = true; }
  figer() {
    this.net = false; this.ombre[3] = this.couche ? 0.25 : this.ombreVoulue; this.ombre[1] = this.basVoulu; this.cote[1] = this.couche ? 0.9 : this.coteVoulu;
    for (const v of Object.values(this.groupes)) if (v.g.visible) for (let i = 0, k = 0; i < v.n; i++, k += 4) { v.retard[i] = v.eclair[i] = v.vit[i] = 0; v.g.etat.set([v.chute[i], v.chute[i] > 0 ? v.rouge[i] : 0, v.phare[i], v.voile[i]], k); v.g.etat2[k] = v.eteint[i]; v.g.etat2[k + 1] = v.choisi[i]; }
  }

  /** Fait quelque chose dans quelques secondes, à l'heure de la scène : si elle s'arrête, l'attente aussi. */
  apres(delai, faire) { const x = { quand: this.temps + delai, faire }; this.plusTard.push(x); return x; }
  oublier(x) { this.plusTard = this.plusTard.filter((y) => y !== x); }

  avancer(dt) {
    this.temps += dt; if (this.net) this.figer();
    for (const x of this.plusTard.filter((y) => y.quand <= this.temps)) { this.oublier(x); x.faire(); }
    const w = this.voyage;
    if (w) {
      w.t = Math.min(1, w.t + dt / w.duree); const x = w.t, s = x * x * x * (x * (x * 6 - 15) + 10), { de, vers } = w;
      const d = Math.exp(melanger(Math.log(de.distance), Math.log(vers.distance), s)), ecart = de.distance - vers.distance, k = Math.abs(ecart) < 0.5 ? 1 - s : borner((d - vers.distance) / ecart);
      const m = (a, b) => melanger(b, a, k);
      this.pose = { cible: de.cible.map((c, i) => m(c, vers.cible[i])), distance: d, lacet: melanger(de.lacet, vers.lacet, s), pente: melanger(de.pente, vers.pente, s), angle: melanger(de.angle, vers.angle, s), glisse: de.glisse.map((c, i) => melanger(c, vers.glisse[i], s)) };
      if (w.t >= 1) { this.voyage = null; }
    }
    const lent = calme() ? 0 : 1;
    this.penche[0] = rejoindre(this.penche[0], this.souris[0] * lent, 2.5, dt); this.penche[1] = rejoindre(this.penche[1], this.souris[1] * lent, 2.5, dt);
    if (!this.tenu) { this.tire[0] = rejoindre(this.tire[0], 0, 1.4, dt); this.tire[1] = rejoindre(this.tire[1], 0, 1.4, dt); }
    // en prenant du recul, des façades éclairées passent derrière le texte : l'ombre s'y fait plus épaisse, le temps du voyage
    const recul = w && w.t < 0.85 && w.de.distance < w.vers.distance * 0.7, cote = this.couche ? 0.9 : this.coteVoulu; this.ombre[3] = rejoindre(this.ombre[3], this.couche ? 0.25 : recul ? Math.max(this.ombreVoulue, 0.94) : this.ombreVoulue, recul ? 12 : 4, dt); this.ombre[1] = rejoindre(this.ombre[1], recul ? Math.min(this.basVoulu, 0.45) : this.basVoulu, recul ? 12 : 4, dt); this.cote[1] = rejoindre(this.cote[1], cote, 4, dt); this.fondu = rejoindre(this.fondu, this.fonduVoulu, 4.4, dt);
    this.bouge = !!this.voyage || !!this.tenu || Math.abs(this.penche[0] - this.souris[0]) + Math.abs(this.penche[1] - this.souris[1]) > 0.02 || Math.abs(this.fondu - this.fonduVoulu) > 0.01;
    for (const v of Object.values(this.groupes)) if (v.g.visible) this.vivre(v, dt);
  }

  vivre(v, dt) {
    const { g } = v, vite = 1 - Math.exp(-dt * 7), doux = 1 - Math.exp(-dt * 3.4);
    if (v.vol) {
      v.vol.t = Math.min(1, v.vol.t + dt / v.vol.duree); g.marche = v.vol.t;
      if (v.vol.jeux) for (let i = 0; i < v.n; i++) g.etat2[i * 4 + 3] = melanger(v.vol.avant[i], v.vol.jeux[i], adoucir(v.vol.t));
      if (v.vol.t >= 1) { g.placeA.set(g.placeB); g.marche = 0; g.sale.add("placeA"); v.vol = null; }
    }
    if (v.vol) this.bouge = true;
    for (let i = 0, k = 0; i < v.n; i++, k += 4) {
      if (v.eclair[i] > 0.01 || Math.abs(v.phare[i] - g.etat[k + 2]) > 0.01 || Math.abs(v.voile[i] - g.etat[k + 3]) > 0.01 || Math.abs(v.chute[i] - g.etat[k]) > 0.01 || Math.abs(v.eteint[i] - g.etat2[k]) > 0.02) this.bouge = true;
      const but = v.chute[i]; let r = g.etat[k];
      if (v.retard[i] > 0) { v.retard[i] -= dt; } else if (r < but) {
        v.vit[i] += 7.5 * dt; r += v.vit[i] * dt; if (r >= but) { r = but; v.vit[i] = v.vit[i] > 0.9 ? -v.vit[i] * 0.22 : 0; } else if (v.vit[i] === 0) r = but;
        if (r === but && v.vit[i] < 0) r = but - 0.004;
      } else if (r > but) { r = Math.max(but, r - dt * 1.5); v.vit[i] = 0; }
      g.etat[k] = r;
      v.eclair[i] *= Math.exp(-dt * 1.9);
      const rougeVoulu = but > 0 && v.retard[i] <= 0 ? borner(r / but) * v.rouge[i] : v.retard[i] > 0 ? g.etat[k + 1] : 0;
      g.etat[k + 1] += (rougeVoulu + v.eclair[i] * 2.2 * borner(r / Math.max(but, 0.01)) - g.etat[k + 1]) * vite * (rougeVoulu > g.etat[k + 1] ? 1.8 : 1);
      g.etat[k + 2] += (v.phare[i] - g.etat[k + 2]) * doux; g.etat[k + 3] += (v.voile[i] - g.etat[k + 3]) * doux;
      g.etat2[k] += (v.eteint[i] - g.etat2[k]) * doux; g.etat2[k + 1] += (v.choisi[i] - g.etat2[k + 1]) * vite;
    }
    g.sale.add("etat").add("etat2");
  }

  /** Où est un bâtiment, maintenant ? Le milieu de sa vitrine, ou plus haut. */
  lieu(v, i, haut = 0.6, avant = 0) {
    const { placeA: a, placeB: b, marche, corps } = v.g, k = i * 4;
    if (!marche) return [a[k] + Math.sin(a[k + 3]) * avant, a[k + 1] + haut, a[k + 2] + Math.cos(a[k + 3]) * avant];
    const s = adoucir(borner((marche - 0.22) / 0.55)); return [0, 1, 2].map((j) => melanger(a[k + j], b[k + j], s) + (j === 1 ? haut : 0));
  }
  /** Où sera un bâtiment une fois posé, même s'il est encore en l'air. C'est là que la caméra doit aller. */
  arrivee(v, i, haut = 0, avant = 0) { const b = v.g.placeB, k = i * 4; return [b[k] + Math.sin(b[k + 3]) * avant, b[k + 1] + haut, b[k + 2] + Math.cos(b[k + 3]) * avant]; }
  ecran(p) { const [x, y, w] = projeter(this.nuit.vue, p); return [x * this.L, y * this.H, w]; }

  /** Quel bâtiment est sous le doigt ? Le plus proche à l'écran, s'il est assez près. */
  dessous(v, x, y, rayon = 26) {
    let [mieux, d2] = [-1, rayon * rayon];
    for (let i = 0; i < v.n; i++) { const [a, b, w] = this.ecran(this.lieu(v, i, 0.7)); if (w < 0) continue; const d = (a - x) ** 2 + (b - y) ** 2; if (d < d2) { d2 = d; mieux = i; } }
    return mieux;
  }

  dessiner() {
    const { nuit, pose } = this, p = { ...pose, lacet: pose.lacet + (this.penche[0] * 0.030 + this.tire[0]) * (pose.libre ?? 1), pente: borner(pose.pente + (this.penche[1] * 0.018 + this.tire[1]) * (pose.libre ?? 1), 0.03, 1.2) };
    nuit.temps = this.temps; nuit.ombre = this.ombre; nuit.cote = this.cote; nuit.fondu = this.fondu;
    nuit.poser({ oeil: versOeil(p), cible: p.cible, angle: p.angle, glisse: p.glisse, recul: p.distance });
    nuit.dessiner();
    for (const f of this.ecoute) f(this);
  }
}

/**
 * Un décor : des bâtiments rangés en gradins au bord de l'eau, et l'endroit d'où on les voit tous.
 * `zone` dit entre quelles hauteurs de l'écran la ville doit tenir, pour laisser la place au texte.
 */
export function gradinsPour(scene, v, { colonnes, zone, nombre = v.n, pente = 0.42, angle = 0.75, arrondi = 1.7, serre = false, vedette = -1, ordre = null, large = 0.98 }) {
  large *= scene.part; const rapport = scene.L / scene.H, rangs = Math.ceil(nombre / colonnes), P = { colonnes, rangs, pas: serre ? 2.6 : 2.7, largeurRang: 2.2 * colonnes, rayon: 150 }, hauteurVue = { vue: serre ? 2.2 : 2.45, marcheMin: serre ? 1.0 : 1.2 };
  const tri = [...Array(nombre).keys()], hasard = ordre ?? melangerListe([...tri], des(11));
  // l'entreprise qu'on ira voir de près a sa vitrine sur le quai, un peu à droite du milieu
  if (vedette >= 0) { const place = Math.round(colonnes * 0.55), ou = hasard.indexOf(vedette); [hasard[place], hasard[ou]] = [hasard[ou], hasard[place]]; }
  let cam = { oeil: [0, 46, 92] }, pose;
  for (let k = 0; k < 14; k++) {
    P.rayon = Math.max(60, cam.oeil[2] * arrondi);
    pose = gradins(v.g, hasard, colonnes, { ...P, ...hauteurVue, oeil: cam.oeil });
    const y = pose.hauteurs, bords = [];
    for (const r of [0, Math.floor(rangs / 2), rangs - 1]) for (const s of [-1, -0.5, 0, 0.5, 1]) { const a = (s * P.largeurRang) / 2 / P.rayon, R = P.rayon + r * P.pas; for (const dy of [0, 2.4]) bords.push([Math.sin(a) * R, y[r] + dy, P.rayon - Math.cos(a) * R + (dy ? 0 : 1.4)]); }
    cam = cadrer({ bords, milieu: [0, y[Math.floor(rangs / 2)], (-(rangs - 1) * P.pas) / 2] }, rapport, { angle, pente, zone, large });
  }
  const oeil = cam.oeil, h = pose.hauteurs, vueLarge = { cible: cam.cible, distance: Math.hypot(oeil[1] - cam.cible[1], oeil[2] - cam.cible[2]), lacet: 0, pente, angle, glisse: [1 - scene.part, cam.glisse[1]] };
  return {
    ...P, hauteurs: h, large: vueLarge, ordre: hasard, hasard: pose, tri: gradins(v.g, tri, colonnes, { ...P, ...hauteurVue, oeil }),
    reglages: { colline: [0, h[Math.min(4, h.length - 1)] / (Math.min(4, h.length - 1) * P.pas), 0, P.rayon], bassin: [420, 330, 1.3, -1.3], horizon: (h[rangs - 1] + 2 - oeil[1]) / Math.hypot(oeil[1], oeil[2] + rangs * P.pas), loin: [vueLarge.distance * 0.75, vueLarge.distance * 1.6 + 20] },
  };
}

/** Prolonge les rues d'un décor par des maisons éteintes. Chaque décor a les siennes. */
export function entourer(scene, p, nom, bord) {
  const n = 1500, g = scene.groupes[nom]?.g ?? scene.nuit.groupe(n); g.ombres = true;
  g.corps.fill(0); g.placeA.fill(0); for (let i = 0; i < n; i++) g.placeA[i * 4 + 1] = -500;
  alentours(g, p, p.hauteurs, p.rangs, bord);
  for (const x of ["placeA", "placeB", "corps", "genre", "etat", "etat2"]) g.sale.add(x);
  scene.groupes[nom] ??= { g, n: 0, maisons: [] }; g.visible = false;
}
