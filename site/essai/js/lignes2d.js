// La même nappe, dessinée sans carte graphique : pour les vieux ordinateurs et les bureaux à distance des entreprises.
// Moins de lignes et moins de finesse, mais le même relief, la même lumière et les mêmes couleurs.

import { N } from "./ondes.js";
import { borner } from "./calcul.js";

const hexa = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const mix = (a, b, t) => a.map((x, i) => x + (b[i] - x) * t);
const lisser = (a, b, x) => { const t = borner((x - a) / (b - a)); return t * t * (3 - 2 * t); };

export class LignesSimples {
  constructor(toile, { rivage, cote }) {
    Object.assign(this, { toile, rivage, cote });
    this.c = toile.getContext("2d", { alpha: false });
    if (!this.c) throw new Error("aucun dessin possible");
    this.simple = true;
    this.grilles = {};
    this.reglages = { colonnes: 200, rangees: 100, bande: [0.052, 0.995], etendue: [0, 1], fuseau: 40, pince: 1, vague: 0.012, etale: 0, epaisseur: 1.25, lever: 1, eclat: 1, brume: [2.4, 4.6], vise: [0, 0, 0.02, 0] };
    this.palette();
  }

  /** Toutes les encres sont prêtes d'avance : 9 chaleurs, 9 lumières. */
  palette() {
    const [repos, braise, tison, calme, blanc] = ["#ece4d8", "#ff6b35", "#a32a14", "#6d6965", "#fff8ec"].map(hexa);
    this.encres = [];
    for (let k = 0; k < 9; k++) {
      const chaud = -1 + k / 4, froid = lisser(0.04, 0.85, -chaud), feu = lisser(0.1, 0.72, chaud);
      for (let l = 0; l < 9; l++) {
        const force = l / 5;
        let t = mix(repos, calme, froid).map((x) => x * force);
        const vif = mix(mix(tison, braise, lisser(0.2, 0.85, force)), blanc, lisser(0.95, 1.9, force) * 0.75).map((x) => x * (0.55 + 0.55 * force));
        t = mix(t, vif, feu).map((x) => { const y = x / 255; return Math.round(borner(y / (1 + Math.max(0, y - 0.8) * 0.7)) * 255); });
        this.encres.push(`rgb(${t.join(",")})`);
      }
    }
  }

  mesurer(l, h, dpr) {
    this.dpr = Math.min(dpr, 1.5);
    const [L, H] = [Math.round(l * this.dpr), Math.round(h * this.dpr)];
    if (this.toile.width !== L || this.toile.height !== H) { this.toile.width = L; this.toile.height = H; }
  }

  poser(nom, grille, [l, h]) { this.grilles[nom] = { g: grille, l, h }; }

  /** Lecture douce d'une grille, en ligne droite entre les quatre cases voisines. */
  lire({ g, l, h }, u, v) {
    const x = borner(u * l - 0.5, 0, l - 1.001), y = borner(v * h - 0.5, 0, Math.max(0, h - 1.001)), i = x | 0, j = y | 0, a = x - i, b = y - j, o = j * l + i, p = h > 1 ? o + l : o;
    return (g[o] * (1 - a) + g[o + 1] * a) * (1 - b) + (g[p] * (1 - a) + g[p + 1] * a) * b;
  }

  dessiner(vue) {
    const { c, toile, reglages: r, grilles: { relief, ondes, chaleur }, cote } = this, [L, H] = [toile.width, toile.height];
    c.globalAlpha = 1; c.fillStyle = "#0b0908"; c.fillRect(0, 0, L, H);
    if (!relief || !ondes || !chaleur) return;
    const R = Math.min(r.rangees, 105), C = Math.min(r.colonnes, r.etendue[1] > 1 ? 420 : 210), du = (r.etendue[1] - r.etendue[0]) / (C - 1);
    const haut = (u, v) => this.lire(relief, u, v) * r.pince + this.lire(ondes, u, v) * r.vague;
    const [X, Y, h, terre] = [new Float32Array(C), new Float32Array(C), new Float32Array(C), new Uint8Array(C)];
    let nord = null;
    c.lineJoin = "round"; c.lineWidth = Math.max(1, r.epaisseur * this.dpr * 0.95);
    for (let j = 0; j < R; j++) {
      const v = r.bande[0] + ((r.bande[1] - r.bande[0]) * j) / (R - 1), z = (v - 0.5) * 2;
      let loin = 0;
      for (let i = 0; i < C; i++) {
        const u = r.etendue[0] + i * du, x = (u - 0.5) * 2, y = h[i] = haut(u, v);
        const w = vue[3] * x + vue[7] * y + vue[11] * z + vue[15];
        X[i] = ((vue[0] * x + vue[4] * y + vue[8] * z + vue[12]) / w * 0.5 + 0.5) * L; Y[i] = (0.5 - (vue[1] * x + vue[5] * y + vue[9] * z + vue[13]) / w * 0.5) * H;
        loin = w;
        const d = (this.rivage[borner((v * cote) | 0, 0, cote - 1) * cote + borner((u * cote) | 0, 0, cote - 1)] - 128) / 7.3;
        terre[i] = d * Math.abs(d) + r.etale > 0 && u < r.lever * 1.4 - (j / R) * 0.4 ? 1 : 0;
      }
      const pres = (v - 0.5) / r.fuseau, voile = r.eclat * (1 - 0.55 * lisser(r.brume[0], r.brume[1], loin)) * Math.exp(-pres * pres);
      for (let i = 0; i < C; i++) {
        if (!terre[i]) continue;
        let k = i; while (k + 1 < C && terre[k + 1]) k++;
        if (k > i) {
          // le noir sous la ligne cache ce qu'il y a derrière
          c.globalAlpha = 1; c.fillStyle = "#0b0908"; c.beginPath(); c.moveTo(X[i], Y[i]);
          for (let q = i + 1; q <= k; q++) c.lineTo(X[q], Y[q]);
          for (let q = k; q >= i; q--) c.lineTo(X[q], Y[q] + Math.max(2, h[q] * H * 0.55));
          c.fill();
          c.globalAlpha = voile;
          for (let q = i; q < k;) {
            const cle = this.cle(q, h, nord, chaleur, r, du, v);
            c.strokeStyle = this.encres[cle]; c.beginPath(); c.moveTo(X[q], Y[q]);
            let fin = q + 1; c.lineTo(X[fin], Y[fin]);
            while (fin < k && this.cle(fin, h, nord, chaleur, r, du, v) === cle) { fin++; c.lineTo(X[fin], Y[fin]); }
            c.stroke(); q = fin;
          }
        }
        i = k;
      }
      nord = Float32Array.from(h);
    }
    c.globalAlpha = 1;
  }

  /** L'encre d'un bout de ligne : sa chaleur, et la lumière rasante venue de l'ouest. */
  cle(i, h, nord, chaleur, r, du, v) {
    const u = r.etendue[0] + i * du, pente = ((h[i + 1] ?? h[i]) - h[i]) / (du * 2);
    const chaud = this.lire(chaleur, u, v), jour = borner(0.62 + pente * 0.9 + (nord ? (h[i] - nord[i]) * -6 : 0), 0.05, 1.9);
    let force = 0.1 + 0.42 * jour + 0.78 * lisser(0, 0.2, h[i]);
    if (r.vise[3] > 0.05 && Math.hypot(u - r.vise[0], v - r.vise[1]) < r.vise[2]) force += r.vise[3];
    return Math.round(borner((chaud + 1) * 4, 0, 8)) * 9 + Math.round(borner(force * 5, 0, 8));
  }
}
