// Le tracé du bas : dix-neuf ans de faillites, une oscillation par semaine. On le fait glisser pour voyager dans le temps.

import { crayon, couleur, suivreLargeur } from "./outils.js";

export const LUNDI = Date.UTC(2007, 11, 31);
const SEMAINE = 7 * 86_400_000;
export const dateDe = (t) => new Date(LUNDI + t * SEMAINE);
export const semaineDe = (a, m = 0, j = 1) => (Date.UTC(a, m, j) - LUNDI) / SEMAINE;
const MOIS = new Intl.DateTimeFormat("fr-FR", { month: "long", timeZone: "UTC" });
export const moisDe = (t) => { const d = dateDe(t); return [MOIS.format(d), d.getUTCFullYear()]; };

export class Temps {
  constructor(toile, totaux, debut) {
    Object.assign(this, { toile, totaux, debut, fin: totaux.length, t: debut });
    const tri = [...totaux].sort((a, b) => a - b);
    this.fort = tri[Math.floor(tri.length * 0.985)];
    suivreLargeur(toile.parentElement, (l) => { this.l = l; this.preparer(); this.dessiner(); });
  }

  preparer() {
    this.h = this.toile.clientHeight || 74;
    this.c = crayon(this.toile, this.l, this.h);
    this.toile.style.height = "";
    // le tracé est dessiné une fois en clair et une fois en sombre, puis on ne fait que recopier
    this.clair = this.tracer(couleur("trait"), 1); this.sombre = this.tracer(couleur("trait"), 0.26);
  }

  x(t) { return ((t - this.debut) / (this.fin - this.debut)) * this.l; }
  t2(x) { return this.debut + (x / this.l) * (this.fin - this.debut); }

  tracer(encre, force) {
    const toile = document.createElement("canvas");
    const c = crayon(toile, this.l, this.h);
    const milieu = this.h * 0.47, ampleur = this.h * 0.44;
    const groupe = Math.max(1, Math.round((1.5 * (this.fin - this.debut)) / this.l));
    c.strokeStyle = encre; c.globalAlpha = force; c.lineWidth = 1; c.lineJoin = "round";
    c.beginPath(); c.moveTo(0, milieu);
    for (let s = Math.floor(this.debut); s < this.fin; s += groupe) {
      let v = 0, k = 0;
      for (let i = s; i < Math.min(s + groupe, this.fin); i++, k++) v += this.totaux[i];
      const a = Math.min(1.12, v / k / this.fort) * ampleur;
      c.lineTo(this.x(s + groupe * 0.25), milieu - a);
      c.lineTo(this.x(s + groupe * 0.75), milieu + a * 0.92);
    }
    c.stroke();
    return toile;
  }

  /** La force de la semaine, lissée sur un mois : 1 pour les plus chargées. */
  niveau(t) { let v = 0; for (let i = -2; i < 2; i++) v += this.totaux[Math.max(0, Math.min(this.fin - 1, Math.floor(t) + i))]; return Math.min(1, v / 4 / this.fort * 1.15); }

  /** L'écart de l'aiguille à sa place, pour qu'elle bouge vraiment avec le tracé. */
  aiguille(t) {
    const s = Math.min(this.fin - 1, Math.max(0, Math.floor(t))), f = t - s;
    const a = this.totaux[s] / this.fort;
    return Math.sin(f * Math.PI * 2) * Math.min(1.12, a);
  }

  dessiner(t = this.t, tremble = 0) {
    this.t = t;
    const { c, l, h } = this;
    if (!c) return;
    const x = Math.max(0, Math.min(l, this.x(t)));
    const k = this.clair.width / l;
    c.clearRect(0, 0, l, h);
    if (x > 0) c.drawImage(this.clair, 0, 0, x * k, h * k, 0, 0, x, h);
    if (x < l) c.drawImage(this.sombre, x * k, 0, (l - x) * k, h * k, x, 0, l - x, h);
    // l'aiguille
    const y = h * 0.47 - (this.aiguille(t) + tremble) * h * 0.44;
    c.strokeStyle = couleur("braise"); c.lineWidth = 1.5;
    c.beginPath(); c.moveTo(x, 0); c.lineTo(x, h); c.stroke();
    c.fillStyle = couleur("braise"); c.beginPath(); c.arc(x, y, 3.5, 0, 7); c.fill();
  }
}
