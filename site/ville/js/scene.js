// La scène : elle fait vivre la ville. Les rideaux tombent, les faisceaux s'allument, la caméra se déplace.
// Le récit lui dit seulement où aller et ce qui doit être allumé ; elle s'occupe du chemin.

import { adoucir, borner, melanger, multiplier, perspective, projeter, regarder, rejoindre } from "./calcul.js";
import { alentours, batir, cadrer, des, gradins, melangerListe } from "./ville.js";
import { calme } from "./outils.js";

/** Un œil se décrit par ce qu'il regarde, à quelle distance et sous quel angle : c'est ce qui rend les voyages doux. */
const versOeil = ({ cible, distance, lacet, pente }) => [cible[0] + Math.sin(lacet) * Math.cos(pente) * distance, cible[1] + Math.sin(pente) * distance, cible[2] + Math.cos(lacet) * Math.cos(pente) * distance];

export class Scene {
  constructor(canevas, nuit) {
    Object.assign(this, { canevas, nuit, groupes: {}, temps: 0, voyage: null, pose: null, souris: [0, 0], penche: [0, 0], tire: [0, 0], ecoute: new Set(), plusTard: [], ombre: [1, 0.55, 0, 0.55], ombreVoulue: 0.35, basVoulu: 0.55, fondu: 0, fonduVoulu: 1 });
  }

  get L() { return this.canevas.clientWidth; }
  get H() { return this.canevas.clientHeight; }
  get etroit() { return this.L < 700 || this.L / this.H < 0.8; }

  /** Un groupe de bâtiments et tout ce qui peut lui arriver. Les valeurs « voulues » sont rejointes en douceur. */
  creer(nom, maisons, enseigne, { graine = 42, bas = false, phares = false } = {}) {
    const n = maisons.length, g = this.nuit.groupe(n), t = des(graine);
    g.phares = phares; maisons.forEach((m, i) => batir(g, i, m, enseigne(m), m.g ?? (m.g = 1 + t() * 97), { bas: bas || this.etroit }));
    for (let i = 0; i < n; i++) g.etat2[i * 4 + 3] = 1;
    const v = { g, maisons, n, rideau: new Float32Array(n), chute: new Float32Array(n), rouge: new Float32Array(n), phare: new Float32Array(n), voile: new Float32Array(n), eteint: new Float32Array(n), choisi: new Float32Array(n), eclair: new Float32Array(n), retard: new Float32Array(n), vit: new Float32Array(n).fill(3), ordre: null };
    this.groupes[nom] = v; g.visible = false;
    return v;
  }

  montrer(...noms) { for (const [nom, v] of Object.entries(this.groupes)) v.g.visible = noms.includes(nom); }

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

  /** Va regarder ailleurs. La distance change par multiplication : un zoom paraît alors régulier. */
  aller(pose, duree = 1.8) {
    const vers = { lacet: 0, pente: 0.2, angle: 0.7, glisse: [0, 0], ...pose };
    if (!this.pose || !duree || calme()) { this.voyage = null; if (this.pose && calme() && duree) this.fondu = 0.15; this.pose = structuredClone(vers); return; }
    this.voyage = { de: structuredClone(this.pose), vers, t: 0, duree };
  }

  /** Fait quelque chose dans quelques secondes, à l'heure de la scène : si elle s'arrête, l'attente aussi. */
  apres(delai, faire) { const x = { quand: this.temps + delai, faire }; this.plusTard.push(x); return x; }
  oublier(x) { this.plusTard = this.plusTard.filter((y) => y !== x); }

  avancer(dt) {
    this.temps += dt;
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
    this.ombre[3] = rejoindre(this.ombre[3], this.ombreVoulue, 4, dt); this.ombre[1] = rejoindre(this.ombre[1], this.basVoulu, 4, dt); this.fondu = rejoindre(this.fondu, this.fonduVoulu, 3.2, dt);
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
  ecran(p) { const [x, y, w] = projeter(this.nuit.vue, p); return [x * this.L, y * this.H, w]; }

  /** Quel bâtiment est sous le doigt ? Le plus proche à l'écran, s'il est assez près. */
  dessous(v, x, y, rayon = 26) {
    let [mieux, d2] = [-1, rayon * rayon];
    for (let i = 0; i < v.n; i++) { const [a, b, w] = this.ecran(this.lieu(v, i, 0.7)); if (w < 0) continue; const d = (a - x) ** 2 + (b - y) ** 2; if (d < d2) { d2 = d; mieux = i; } }
    return mieux;
  }

  dessiner() {
    const { nuit, pose } = this, p = { ...pose, lacet: pose.lacet + (this.penche[0] * 0.030 + this.tire[0]) * (pose.libre ?? 1), pente: borner(pose.pente + (this.penche[1] * 0.018 + this.tire[1]) * (pose.libre ?? 1), 0.03, 1.2) };
    nuit.temps = this.temps; nuit.ombre = this.ombre; nuit.fondu = this.fondu;
    nuit.poser({ oeil: versOeil(p), cible: p.cible, angle: p.angle, glisse: p.glisse, recul: p.distance });
    nuit.dessiner();
    for (const f of this.ecoute) f(this);
  }
}

/** Le plan de la ville pour cet écran : combien de colonnes, quelle pente, et d'où l'on voit tout. */
export function plan(scene, v, vedette = 0) {
  const rapport = scene.L / scene.H, colonnes = rapport < 0.72 ? 25 : rapport < 1.25 ? 40 : 50, rangs = 1000 / colonnes;
  const etroit = colonnes === 25; // en hauteur, la ville se serre un peu
  const P = { colonnes, rangs, pas: etroit ? 2.6 : 2.7, largeurRang: 2.2 * colonnes, rayon: 150 };
  const pente = etroit ? 0.5 : 0.42, angle = etroit ? 0.6 : 0.75, arrondi = etroit ? 1.25 : 1.7, zone = etroit ? [0.30, 0.945] : [0.29, 0.93];
  const hasard = melangerListe([...Array(v.n).keys()], des(11)), tri = [...Array(v.n).keys()];
  // l'entreprise qu'on ira voir de près a sa vitrine sur le quai, un peu à droite du milieu
  const place = Math.round(colonnes * 0.55), ou = hasard.indexOf(vedette); [hasard[place], hasard[ou]] = [hasard[ou], hasard[place]];
  let cam = { oeil: [0, 46, 92] }, pose;
  for (let k = 0; k < 14; k++) {
    P.rayon = Math.max(60, cam.oeil[2] * arrondi);
    pose = gradins(v.g, hasard, colonnes, { ...P, oeil: cam.oeil, vue: etroit ? 2.2 : 2.45, marcheMin: etroit ? 1.0 : 1.2 });
    const y = pose.hauteurs, bords = [];
    for (const r of [0, Math.floor(rangs / 2), rangs - 1]) for (const s of [-1, -0.5, 0, 0.5, 1]) { const a = (s * P.largeurRang) / 2 / P.rayon, R = P.rayon + r * P.pas; for (const dy of [0, 2.4]) bords.push([Math.sin(a) * R, y[r] + dy, P.rayon - Math.cos(a) * R + (dy ? 0 : 1.4)]); }
    cam = cadrer({ bords, milieu: [0, y[Math.floor(rangs / 2)], (-(rangs - 1) * P.pas) / 2] }, rapport, { angle, pente, zone });
  }
  const oeil = cam.oeil, large = { cible: cam.cible, distance: Math.hypot(oeil[1] - cam.cible[1], oeil[2] - cam.cible[2]), lacet: 0, pente, angle, glisse: cam.glisse };
  const h = pose.hauteurs, options = { ...P, oeil, vue: etroit ? 2.2 : 2.45, marcheMin: etroit ? 1.0 : 1.2 };
  scene.nuit.terrasse = 2.7; scene.nuit.colline = [0, h[4] / (4 * P.pas), 0, P.rayon]; scene.nuit.bassin = [420, 330, 1.3, -1.3];
  scene.nuit.horizon = (h[rangs - 1] + 2 - oeil[1]) / Math.hypot(oeil[1], oeil[2] + rangs * P.pas);
  scene.nuit.loin = [large.distance * 0.75, large.distance * 1.6];
  return { ...P, hauteurs: h, large, hasard: pose, tri: gradins(v.g, tri, colonnes, options), options };
}

export function entourer(scene, p) {
  const n = 1500, g = scene.groupes.autour?.g ?? scene.nuit.groupe(n);
  g.corps.fill(0); g.placeA.fill(0); for (let i = 0; i < n; i++) g.placeA[i * 4 + 1] = -500;
  alentours(g, p, p.hauteurs, p.rangs, scene.etroit ? 9 : 20);
  for (const nom of ["placeA", "placeB", "corps", "genre", "etat", "etat2"]) g.sale.add(nom);
  scene.groupes.autour = { g, n: 0, maisons: [] };
}
export { multiplier, perspective, regarder };
