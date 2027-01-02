// Le conducteur : un geste, un écran. Les textes ne défilent pas avec la page, ils se relaient : on n'est jamais entre deux.
// Au doigt, c'est le navigateur qui cale la page sur un écran. À la molette et au clavier, c'est ici.

import { $, $$, calme } from "./outils.js";
import { borner } from "./calcul.js";
import { Gestes } from "./gestes.js";

const CHAMPS = "input, textarea, select";

export class Conducteur {
  constructor() {
    Object.assign(this, { pas: {}, nom: null, ecoute: new Set(), tous: $$(".ecran"), fin: $("#methode"), p: null, bouge: false, gestes: new Gestes(), attend: 0 });
    addEventListener("wheel", (e) => this.molette(e), { passive: false }); addEventListener("keydown", (e) => this.clavier(e));
    // en passant d'un champ à l'autre au clavier, on arrive sur l'écran où il est
    for (const s of this.tous) s.addEventListener("focusin", () => { if (s !== this.ecrans[this.ici]) this.defiler(s.id); });
    document.addEventListener("click", (e) => { const id = e.target.closest?.('a[href^="#"]')?.hash.slice(1); if (id && this.rang(id) >= 0) { e.preventDefault(); this.defiler(id); } });
    // filet de sécurité : si la page s'arrête entre deux écrans, elle se cale toute seule
    let minuterie; const caler = () => { const s = this.place; if (!this.touche && s < this.ecrans.length && Math.abs(s - Math.round(s)) > 0.004) this.defiler(this.ici); };
    addEventListener("scroll", () => { clearTimeout(minuterie); minuterie = setTimeout(caler, 220); }, { passive: true });
    for (const [nom, la] of [["touchstart", true], ["touchend", false], ["touchcancel", false]]) addEventListener(nom, () => { this.touche = la; }, { passive: true });
  }

  get ecrans() { return this.tous.filter((e) => !e.hidden); }
  get hauteur() { return this.tous[0].getBoundingClientRect().height || innerHeight; }
  /** Où l'on en est, en écrans : un nombre rond quand la page est calée. */
  get place() { return scrollY / this.hauteur; }
  /** Le rang de l'écran où l'on est ; après le dernier, on est dans la partie qui se lit. */
  get ici() { return borner(Math.round(this.place), 0, this.ecrans.length); }
  rang(id) { return id === this.fin.id ? this.ecrans.length : this.ecrans.findIndex((e) => e.id === id); }

  /** Va à un écran, par son nom ou son rang. */
  defiler(ou) {
    const ecrans = this.ecrans, k = Math.min(typeof ou === "string" ? this.rang(ou) : ou, ecrans.length); if (k < 0) return;
    scrollTo({ top: (ecrans[k] ?? this.fin).getBoundingClientRect().top + scrollY, behavior: "instant" });
  }

  /** Un écran vient d'apparaître ou de disparaître : on reste sur celui où l'on est, même s'il a changé de rang. */
  recompter() { const { nom } = this; if (nom && nom !== "fin") this.defiler(this.rang(nom) < 0 ? this.ici : nom); this.p = null; this.surCompte?.(); }

  /** Dans la partie qui se lit, la page défile comme partout ailleurs. */
  lecture(sens) { const y = scrollY - this.ecrans.length * this.hauteur; return y > 2 || (y > -2 && sens > 0); }
  molette(e) {
    if (e.ctrlKey || e.defaultPrevented || Math.abs(e.deltaX) > Math.abs(e.deltaY) || $("dialog[open]") || this.lecture(e.deltaY)) return;
    const zone = e.target.closest?.("textarea, .defile"); if (zone && (e.deltaY > 0 ? zone.scrollTop + zone.clientHeight < zone.scrollHeight - 1 : zone.scrollTop > 0)) return;
    e.preventDefault(); const pixels = e.deltaY * [1, 34, innerHeight][e.deltaMode], cran = Math.abs(pixels) >= 40 && Math.abs(e.wheelDeltaY ?? 0) % 120 === 0;
    const sens = this.gestes.lire(pixels, e.timeStamp, cran); if (sens) this.defiler(this.ici + sens);
  }
  clavier(e) {
    if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || $("dialog[open]") || e.target.closest?.(CHAMPS)) return;
    const sens = { ArrowDown: 1, ArrowRight: 1, PageDown: 1, ArrowUp: -1, ArrowLeft: -1, PageUp: -1, " ": e.target.closest?.("button, a") ? 0 : e.shiftKey ? -1 : 1 }[e.key];
    if (e.key === "Home" || (e.key === "End" && !this.lecture(1))) { e.preventDefault(); return this.defiler(e.key === "Home" ? 0 : this.ecrans.length); }
    if (!sens || this.lecture(sens)) return;
    e.preventDefault(); const t = performance.now(); if (e.repeat && t < this.attend) return; this.attend = t + 420; this.defiler(this.ici + sens);
  }

  /** À chaque image : quel écran, et où en est le relais des textes. */
  suivre(dt = 0) {
    const s = this.place, ecrans = this.ecrans, ici = ecrans[this.ici] ?? null, nom = ici?.id ?? "fin";
    if (nom !== this.nom) this.aller(nom);
    // les textes suivent la page avec un peu de douceur ; de loin, ils arrivent du bon côté
    if (this.p === null || calme()) this.p = s;
    let e = s - this.p; if (Math.abs(e) > 1.3) { this.p = s - Math.sign(e) * 0.7; e = s - this.p; }
    const v = dt * 3.4 * Math.min(1, Math.abs(e) * 5 + 0.1); this.p = Math.abs(e) <= v ? s : this.p + Math.sign(e) * v; this.bouge = this.p !== s;
    ecrans.forEach((x, k) => {
      const d = this.p - k, o = Math.round(borner(1 - (Math.abs(d) - 0.05) / 0.36) * 100) / 100; if (x.vu === o && !o) return;
      x.vu = o; const pas = x.firstElementChild; pas.style.setProperty("--o", o); pas.style.setProperty("--d", Math.round(d * 1000) / 1000);
    });
  }

  /** Entre dans un pas : la scène change, le texte devient actif. */
  aller(nom, encore = false) {
    const premier = this.nom === null; this.pas[this.nom]?.sortir?.(); this.nom = nom;
    for (const x of this.tous) x.firstElementChild.classList.toggle("ici", x.id === nom);
    this.pas[nom]?.entrer({ encore, premier }); for (const f of this.ecoute) f(nom);
  }
  refaire() { this.aller(this.nom, true); }
  /** `vrai` : le temps qui a vraiment passé. Sur un appareil lent, la scène ralentit, mais les textes arrivent à l'heure. */
  avancer(dt, vrai = dt) { this.suivre(vrai); this.pas[this.nom]?.avancer?.(dt); }
}
