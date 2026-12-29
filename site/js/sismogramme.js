// Le grand tracé : une ligne par année, une secousse par jour, comme sur le tambour d'un sismographe.
// La hauteur d'une secousse est le nombre d'entreprises jugées ce jour-là.

import { calme, couleur, crayon, nombre, suivreLargeur, versDate, JOUR } from "./outils.js";

const JOUR_ECRIT = new Intl.DateTimeFormat("fr-FR", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
const MOIS = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"];
const MOIS_COURTS = { 0: "janv.", 3: "avril", 6: "juil.", 9: "oct." };

export class Sismogramme {
  constructor(canevas, lecture, { debut, jours, reperes = [] }) {
    Object.assign(this, { canevas, lecture, jours, reperes, debut: versDate(debut) });
    this.fin = new Date(this.debut.getTime() + (jours.length - 1) * JOUR);
    this.a0 = this.debut.getUTCFullYear();
    this.annees = this.fin.getUTCFullYear() - this.a0 + 1;
    this.totaux = Array(this.annees).fill(0);
    jours.forEach((n, i) => { this.totaux[this.dateDe(i).getUTCFullYear() - this.a0] += n; });
    this.avance = calme() ? this.annees : 0;
    this.lecture0 = lecture.textContent;
    suivreLargeur(canevas.parentElement, (l) => this.mesurer(l));
    canevas.addEventListener("pointermove", (e) => this.viser(e));
    canevas.addEventListener("pointerdown", (e) => this.viser(e));
    canevas.addEventListener("pointerleave", () => { this.vise = null; this.lecture.textContent = this.lecture0; this.dessiner(); });
    // on ne trace que quand le tambour est à l'écran
    new IntersectionObserver(([e]) => { this.visible = e.isIntersecting; if (this.visible) this.lancer(); }, { threshold: 0.05 }).observe(canevas);
  }

  dateDe(i) { return new Date(this.debut.getTime() + i * JOUR); }

  mesurer(largeur) {
    this.l = largeur;
    this.etroit = largeur < 640;
    this.marge = this.etroit ? 38 : 64;
    this.droite = this.etroit ? 4 : 78;
    this.haut = 30;
    this.pas = this.etroit ? 25 : Math.max(29, Math.min(36, largeur / 40));
    this.h = this.haut + this.annees * this.pas + 14;
    this.c = crayon(this.canevas, largeur, this.h);
    // un jour ordinaire doit rester sur sa ligne, une grosse journée mord sur la voisine
    const tri = [...this.jours].filter(Boolean).sort((a, b) => a - b);
    this.fort = tri[Math.floor(tri.length * 0.97)];
    this.tracer();
    this.dessiner();
  }

  x(annee, jourAnnee) {
    const longueur = 366;
    return this.marge + (jourAnnee / longueur) * (this.l - this.marge - this.droite);
  }

  /** Calcule une fois pour toutes les points de chaque ligne. */
  tracer() {
    const groupe = this.etroit ? 5 : 1; // sur un téléphone, une oscillation pour cinq jours
    this.lignes = Array.from({ length: this.annees }, () => []);
    for (let i = 0; i < this.jours.length; i += groupe) {
      const d = this.dateDe(i);
      const ligne = d.getUTCFullYear() - this.a0;
      const rang = (d - Date.UTC(d.getUTCFullYear(), 0, 1)) / JOUR;
      const lot = this.jours.slice(i, i + groupe);
      const force = groupe === 1 ? lot[0] : (lot.reduce((a, b) => a + b, 0) / lot.length) * 1.5;
      const y = this.haut + (ligne + 0.5) * this.pas;
      const a = (force / this.fort) * this.pas * 0.72;
      const w = (this.x(0, groupe) - this.x(0, 0)) / 4;
      const x = this.x(ligne, rang);
      this.lignes[ligne].push([x + w, y - a], [x + 3 * w, y + a * 0.86]);
    }
  }

  lancer() {
    if (this.enMarche || !this.lignes) return;
    this.enMarche = true;
    let avant = performance.now();
    const image = (t) => {
      if (!this.visible) { this.enMarche = false; return; }
      const dt = Math.min(60, t - avant) / 1000;
      avant = t;
      if (this.avance < this.annees) {
        this.avance = Math.min(this.annees, this.avance + dt * 5.2);
        this.dessiner();
      } else if (calme()) { this.dessiner(); this.enMarche = false; return; }
      else { this.trembler(t); }
      requestAnimationFrame(image);
    };
    requestAnimationFrame(image);
  }

  /** Une fois le tracé fini, seule la plume bouge encore. */
  trembler(t) {
    if (this.dernierTremblement && t - this.dernierTremblement < 50) return;
    this.dernierTremblement = t;
    this.dessiner(Math.sin(t / 90) * 1.1 + Math.sin(t / 37) * 0.7);
  }

  dessiner(tremble = 0) {
    const { c, l, h } = this;
    if (!c) return;
    c.clearRect(0, 0, l, h);
    c.font = `${this.etroit ? 11 : 13}px B612, sans-serif`;
    c.textBaseline = "middle";

    // le papier : un trait par mois
    for (let m = 0; m <= 12; m++) {
      const rang = (Date.UTC(2024, m, 1) - Date.UTC(2024, 0, 1)) / JOUR;
      const x = Math.round(this.x(0, rang)) + 0.5;
      c.strokeStyle = couleur("trame");
      c.lineWidth = 1;
      c.beginPath(); c.moveTo(x, this.haut - 6); c.lineTo(x, h - 8); c.stroke();
      const nom = this.etroit ? MOIS_COURTS[m] : MOIS[m];
      if (nom) {
        c.fillStyle = couleur("encre-2");
        c.fillText(nom, x + 5, 12);
      }
    }

    for (let a = 0; a < this.annees; a++) {
      const y = this.haut + (a + 0.5) * this.pas;
      const courante = a === this.annees - 1;
      const part = Math.max(0, Math.min(1, this.avance - a));
      c.fillStyle = part > 0 ? couleur("encre") : couleur("encre-2");
      c.textAlign = "left";
      c.fillText(this.a0 + a, 0, y);
      if (part <= 0) continue;
      const points = this.lignes[a];
      const n = Math.max(1, Math.floor(points.length * part));
      c.strokeStyle = couleur(courante ? "plume" : "encre");
      c.lineWidth = this.etroit ? 0.9 : 1.05;
      c.lineJoin = "round";
      c.beginPath();
      c.moveTo(this.marge, y);
      for (let i = 0; i < n; i++) c.lineTo(points[i][0], points[i][1]);
      c.stroke();
      if (part === 1 && !this.etroit) {
        c.fillStyle = couleur(courante ? "plume" : "encre-2");
        c.textAlign = "right";
        c.fillText(nombre(this.totaux[a]), l, y);
        c.textAlign = "left";
      }
      if (part < 1 || courante) {
        const [px, py] = points[n - 1];
        c.fillStyle = couleur("plume");
        c.beginPath(); c.arc(px + 2, part < 1 ? py : y + tremble, this.etroit ? 2.6 : 3.6, 0, 7); c.fill();
      }
    }
    if (this.avance >= this.annees) this.annoter();
    if (this.vise != null) this.marquer();
  }

  annoter() {
    if (this.etroit) return;
    const { c } = this;
    for (const r of this.reperes) {
      const d = versDate(r.date);
      const ligne = d.getUTCFullYear() - this.a0;
      const x = this.x(ligne, (d - Date.UTC(d.getUTCFullYear(), 0, 1)) / JOUR);
      const y = this.haut + (ligne + 0.5) * this.pas;
      const largeur = c.measureText(r.texte).width;
      const tx = r.cote === "gauche" ? x - largeur - 8 : x + 8;
      c.fillStyle = couleur("papier");
      c.globalAlpha = 0.86;
      c.fillRect(tx - 4, y - 9, largeur + 8, 18);
      c.globalAlpha = 1;
      c.fillStyle = couleur("encre");
      c.fillText(r.texte, tx, y);
      c.strokeStyle = couleur("encre");
      c.beginPath(); c.moveTo(x, y - this.pas * 0.45); c.lineTo(x, y + this.pas * 0.45); c.stroke();
    }
  }

  viser(e) {
    const b = this.canevas.getBoundingClientRect();
    const ligne = Math.floor((e.clientY - b.top - this.haut) / this.pas);
    const part = (e.clientX - b.left - this.marge) / (this.l - this.marge - this.droite);
    if (ligne < 0 || ligne >= this.annees || part < 0 || part > 1) return;
    const d = Date.UTC(this.a0 + ligne, 0, 1) + Math.floor(part * 366) * JOUR;
    const i = Math.round((d - this.debut) / JOUR);
    if (i < 0 || i >= this.jours.length || this.avance < this.annees) return;
    this.vise = i;
    const n = this.jours[i];
    this.lecture.textContent = `${JOUR_ECRIT.format(new Date(d))} : ${n ? `${nombre(n)} entreprise${n > 1 ? "s" : ""}` : "aucun jugement"}`;
    if (calme() || !this.enMarche) this.dessiner();
  }

  marquer() {
    const d = this.dateDe(this.vise);
    const ligne = d.getUTCFullYear() - this.a0;
    const x = this.x(ligne, (d - Date.UTC(d.getUTCFullYear(), 0, 1)) / JOUR + 0.5);
    const y = this.haut + (ligne + 0.5) * this.pas;
    this.c.strokeStyle = couleur("plume");
    this.c.lineWidth = 1.5;
    this.c.beginPath(); this.c.moveTo(x, y - this.pas * 0.8); this.c.lineTo(x, y + this.pas * 0.8); this.c.stroke();
  }
}
