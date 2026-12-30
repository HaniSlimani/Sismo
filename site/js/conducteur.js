// Le conducteur : il regarde où l'on en est dans la page et prévient la scène quand on change de pas.

import { $$ } from "./outils.js";
import { borner } from "./calcul.js";

export class Conducteur {
  constructor() {
    this.pas = {}; this.nom = null; this.sections = $$(".recit").map((section) => ({ section, tous: $$(".pas", section), get pas() { return this.tous.filter((p) => !p.hidden); } }));
    // au clavier, entrer dans un pas caché l'amène à l'écran
    for (const s of this.sections) s.section.addEventListener("focusin", (e) => { const p = e.target.closest(".pas"); if (p && !p.classList.contains("ici")) scrollTo({ top: s.section.offsetTop + s.pas.indexOf(p) * innerHeight }); });
  }

  /** Le pas à l'écran : dans la section qui occupe le milieu, un pas par hauteur d'écran. */
  lire() {
    const h = innerHeight; let dernier = null;
    for (const { section, pas } of this.sections) {
      const r = section.getBoundingClientRect(); if (r.top > h * 0.5) break;
      dernier = r.bottom > h * 0.5 ? pas[borner(Math.floor(-r.top / h + 0.42), 0, pas.length - 1)] : null;
    }
    return dernier ?? (this.sections[0].section.getBoundingClientRect().top > 0 ? this.sections[0].pas[0] : null);
  }

  suivre() { const e = this.lire(), nom = e?.dataset.pas ?? "fin"; if (nom !== this.nom) this.aller(nom, e); }

  aller(nom, e = null, encore = false) {
    const premier = this.nom === null; this.pas[this.nom]?.sortir?.(); this.nom = nom;
    for (const { pas } of this.sections) for (const p of pas) p.classList.toggle("ici", p.dataset.pas === nom);
    this.pas[nom]?.entrer({ encore, premier });
  }
  refaire() { this.aller(this.nom, null, true); }
  avancer(dt) { this.suivre(); this.pas[this.nom]?.avancer?.(dt); }
}
