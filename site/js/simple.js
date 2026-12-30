// La même ville sans carte graphique : des aplats posés au crayon, du fond vers le devant.
// Mêmes méthodes que nuit.js, pour que le reste de la page n'y voie aucune différence.

import { multiplier, perspective, projeter, regarder } from "./calcul.js";

const LUMIERES = ["#f2b867", "#f0a656", "#f4c272", "#f3cf92", "#f1d6c4", "#a9c4e0", "#eebd74", "#eed7ab", "#f0d3a0", "#f0b160", "#b5c8df", "#b0c6de", "#a8c2de", "#eec07e", "#93dcb0", "#c0aee6", "#eec686", "#eec68c", "#b6d2e2", "#e8bd80"];
const PLACES = ["placeA", "placeB", "corps", "genre", "etat", "etat2"];
const REZ = 1.24, FOND = 1.3, RUE = 1.45;
const melange = (a, b, t) => a.map((x, i) => Math.round(x + (b[i] - x) * t));
const hexa = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));

export class NuitSimple {
  constructor(canevas) { Object.assign(this, { canevas, c: canevas.getContext("2d", { alpha: false }), groupes: [], simple: true, temps: 0, fondu: 1, ombre: [1, 0.5, 0, 0], cote: [0.5, 0], horizon: 0, bassin: null, toiles: {} }); }
  texture(nom, toile) { this.toiles[nom] = toile; }
  groupe(n) { const g = { n, marche: 0, visible: true, sale: new Set() }; for (const p of PLACES) g[p] = new Float32Array(n * 4); this.groupes.push(g); return g; }
  tailler(l, h) { [this.l, this.h] = [Math.max(2, Math.round(l)), Math.max(2, Math.round(h))]; this.canevas.width = this.l; this.canevas.height = this.h; }
  poser({ oeil, cible, angle, glisse = [0, 0] }) { this.oeil = oeil; this.vue = multiplier(perspective(angle, this.l / this.h, 0.15, 900, glisse), regarder(oeil, cible)); }

  dessiner() {
    const { c, l, h } = this, ciel = c.createLinearGradient(0, 0, 0, h); ciel.addColorStop(0, "#05070f"); ciel.addColorStop(1, "#101426"); c.fillStyle = ciel; c.fillRect(0, 0, l, h);
    const tout = [];
    for (const g of this.groupes) if (g.visible) for (let i = 0; i < g.n; i++) {
      const k = i * 4, m = g.marche, p = m ? [0, 1, 2, 3].map((j) => g.placeA[k + j] + (g.placeB[k + j] - g.placeA[k + j]) * m) : g.placeA.subarray(k, k + 4);
      if (p[1] < -90) continue; tout.push({ g, k, p, d: Math.hypot(p[0] - this.oeil[0], p[1] - this.oeil[1], p[2] - this.oeil[2]) });
    }
    tout.sort((a, b) => b.d - a.d); for (const x of tout) this.batiment(x);
    // l'eau renvoie le quai, assombri
    const [, y] = this.point([0, this.bassin?.[3] ?? -1.3, 1.5]); if (this.bassin && y < h) { const haut = h - y; c.save(); c.beginPath(); c.rect(0, y, l, haut); c.clip(); c.fillStyle = "#060a14"; c.fillRect(0, y, l, haut); c.globalAlpha = 0.30; c.translate(0, 2 * y); c.scale(1, -1); c.drawImage(this.canevas, 0, 0); c.restore(); }
    const voile = (g, force) => { g.addColorStop(0, `rgb(4 6 13 / ${force})`); g.addColorStop(1, "rgb(4 6 13 / 0)"); c.fillStyle = g; c.fillRect(0, 0, l, h); };
    if (this.ombre[3] > 0.02) voile(c.createLinearGradient(0, 0, 0, h * (1 - this.ombre[1])), this.ombre[3]); if (this.cote[1] > 0.02) voile(c.createLinearGradient(l * 0.3, 0, l * this.cote[0], 0), this.cote[1]);
    if (this.fondu < 0.98) { c.fillStyle = `rgb(4 6 13 / ${1 - this.fondu})`; c.fillRect(0, 0, l, h); }
  }

  point([x, y, z]) { const [a, b, w] = projeter(this.vue, [x, y, z]); return [a * this.l, b * this.h, w]; }

  batiment({ g, k, p }) {
    const { c } = this, [larg, haut, toit] = g.corps.subarray(k, k + 3), l = larg * (g.etat2[k + 3] || 1), sorte = g.genre[k + 2], [rideau, rouge, phare, voile] = g.etat.subarray(k, k + 4), eteint = Math.min(1, g.etat2[k]), co = Math.cos(p[3]), si = Math.sin(p[3]), jour = 1 - voile * 0.74;
    const ici = (x, y, z = 0) => this.point([p[0] + co * x + si * z, p[1] + y, p[2] - si * x + co * z]);
    const forme = (couleur, ...pts) => { const q = pts.map(([x, y, z]) => ici(x, y, z)); if (q.some((a) => a[2] < 0.2)) return; c.fillStyle = `rgb(${melange([4, 6, 13], couleur, jour).join(" ")})`; c.beginPath(); q.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.fill(); };
    const d = l / 2; if (haut < 0.05) return forme([26, 29, 40], [-d, -4, RUE], [d, -4, RUE], [d, 0, 0], [-d, 0, 0]);
    if (sorte < 2.5) forme([20, 23, 33], [-d, -3, RUE], [d, -3, RUE], [d, 0, RUE], [-d, 0, RUE]);
    const lueur = hexa(LUMIERES[g.genre[k]] ?? "#f2b867"), feu = [255, 84, 66], allume = (1 - eteint) * (1 - Math.min(1, rideau));
    if (sorte < 2.5) forme(melange(melange([30, 33, 44], lueur, 0.42 * allume), feu, 0.5 * Math.min(1, rouge)), [-d, 0, RUE], [d, 0, RUE], [d, 0, 0], [-d, 0, 0]);
    forme(melange([44, 46, 60], feu, 0.42 * Math.min(1, rouge) * (sorte < 2.5)), [-d, 0], [d, 0], [d, haut], [-d, haut]);
    forme([28, 34, 56], [-d, haut], [d, haut], [d, haut + toit, -FOND * 0.34], [-d, haut + toit, -FOND * 0.34]); forme([22, 27, 46], [-d, haut + toit, -FOND * 0.34], [d, haut + toit, -FOND * 0.34], [d, haut + toit * 0.8, -FOND], [-d, haut + toit * 0.8, -FOND]);
    if (sorte > 2.5) {
      // une tour qui compte : une fenêtre par unité
      const n = sorte > 3.5 ? 4 : 2, etage = g.genre[k + 3], combien = Math.round(g.genre[k + 1] * Math.min(1, rouge)), f = phare > 0.5 ? [120, 176, 255] : feu;
      for (let i = 0; i < combien; i++) { const x = -d + ((i % n) + 0.5) * (l / n), y = (Math.floor(i / n) + 0.5) * etage, a = (l * 0.36) / n, b = etage * 0.34; forme(f, [x - a, y - b], [x + a, y - b], [x + a, y + b], [x - a, y + b]); }
      return;
    }
    const a = -d + 0.16, b = d - 0.16, h1 = REZ - 0.28, bas = 0.08 + (h1 - 0.08) * (1 - Math.min(1, rideau));
    forme(melange([12, 16, 28], lueur, 1 - eteint), [a, 0.08], [b, 0.08], [b, h1], [a, h1]);
    if (rideau > 0.01) forme(melange([90, 92, 100], feu, Math.min(1, rouge)), [a, bas], [b, bas], [b, h1], [a, h1]);
    const pres = this.point([p[0], p[1], p[2]])[2] < 40, planche = this.toiles.enseignes;
    if (pres && planche && !g.ombres) {
      // l'enseigne vient de la même planche que la version en relief : lettres claires sur fond noir
      const [col, rang] = [g.genre[k + 1] % this.planche[0], Math.floor(g.genre[k + 1] / this.planche[0])], [x0, y0] = ici(a, REZ - 0.03, 0.06), [x1, y1] = ici(b, REZ - 0.24, 0.06), lx = Math.min(x1 - x0, (y1 - y0) * 8);
      c.save(); c.globalCompositeOperation = "screen"; c.globalAlpha = jour * (rouge > 0.5 || eteint > 0.5 ? 0.45 : 1); c.drawImage(planche, col * 512 + 2, rang * 64, 508, 64, (x0 + x1 - lx) / 2, y0, lx, y1 - y0); c.restore();
    }
    if (haut > 1.7 && pres) for (const x of [-0.28, 0, 0.28]) forme([14, 20, 40], [x * l - 0.13, 1.42], [x * l + 0.13, 1.42], [x * l + 0.13, 1.85], [x * l - 0.13, 1.85]);
    if (phare > 0.02) { const [x, y] = ici(0, haut), [, y2] = ici(0, haut + 4.5 * phare), large = Math.max(1, Math.abs(ici(0.3, haut)[0] - x)), q = c.createLinearGradient(0, y, 0, y2); q.addColorStop(0, rouge > 0.5 ? "rgb(255 84 66 / .95)" : "rgb(169 211 255 / .8)"); q.addColorStop(1, "rgb(169 211 255 / 0)"); c.fillStyle = q; c.fillRect(x - large / 2, y2, large, y - y2); }
  }
}
