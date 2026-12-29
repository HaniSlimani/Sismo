// La vie d'une société, sur la même nappe de lignes : chaque annonce légale tombe comme une goutte,
// un jugement comme une pierre. À gauche sa naissance, à droite aujourd'hui.

import { adoucir, borner, rejoindre } from "./calcul.js";
import { calme, creer } from "./outils.js";

const [L, H] = [1024, 192];              // la grille du relief : le temps en long, l'écho en large
const [G, D] = [0.035, 0.965];           // la première et la dernière date, dans la largeur de la nappe
const RAD = Math.PI / 180;

export class Vie {
  constructor() {
    this.cadre = creer("div", { class: "cadre-vie", role: "img" });
    this.reperes = creer("div", { class: "dates", "aria-hidden": "true" });
    this.cadre.append(this.reperes);
    this.repos = 0;
    this.relief = new Float32Array(L * H); this.chaleur = new Float32Array(256);
    this.gouttes = []; this.large = 2; this.cx = 0;
    this.brancher();
  }

  camera({ l, h, etroit }) {
    const b = this.cadre.getBoundingClientRect(), angle = 24, pente = etroit ? 33 : 29, champ = 2 * Math.tan((angle * RAD) / 2);
    // sur un téléphone, une vie ne tient pas dans l'écran : on la longe
    this.large = etroit ? 0.92 : 2;
    const px = (b.width || l) / this.large, distance = h / px / champ, demi = 0.23;
    this.px = px;
    return {
      angle, pente, distance, centre: [this.cx ?? 0, 0.06, 0], bande: [0.5 - demi, 0.5 + demi], etendue: [-0.35, 1.35], fuseau: etroit ? 0.1 : 0.115, brume: [0.6, 2], vague: 0.02,
      rangees: Math.round(borner((demi * 4 * px * Math.sin(pente * RAD)) / (etroit ? 3.6 : 4.4), 30, 150)), colonnes: etroit ? 700 : 1300,
      epaisseur: etroit ? 1.15 : 1.4,
    };
  }

  /** Jusqu'où la caméra peut glisser. */
  glisser(x) { const m = Math.max(0, (2 * (D - G) - this.large) / 2 + 0.06); this.cx = borner(x, -m, m); if (this.cam) this.cam.centre[0] = this.cx; }

  x(date) { return G + borner((date - this.debut) / (this.fin - this.debut)) * (D - G); }

  /** Prend les annonces d'une société, dans l'ordre. */
  raconter(annonces, debut, fin) {
    Object.assign(this, { debut, fin });
    this.gouttes = annonces.map((a) => ({ a, x: this.x(a.date), force: a.force, grave: a.grave, chute: 0 }));
    // une grande enseigne publie sans arrêt : on ramène le tout à une hauteur qui tient dans l'écran, les jugements à part
    for (const grave of [false, true]) {
      const lot = this.gouttes.filter((g) => Boolean(g.grave) === grave), crete = new Float32Array(L);
      for (const g of lot) { const [large, haut] = this.mesure(g), c = g.x * L, r = ((large * 2.4) / 2) * L; for (let x = Math.max(0, Math.floor(c - r)); x <= Math.min(L - 1, c + r); x++) crete[x] += haut * Math.exp(-0.9 * ((((x + 0.5 - c) / L) * 2) / large) ** 2); }
      const k = Math.min(1, (grave ? 0.27 : 0.125) / (Math.max(...crete) || 1));
      for (const g of lot) g.part = k;
    }
    // après le jugement, la braise refroidit ; après la clôture ou la radiation, la ligne est éteinte
    const rupture = this.gouttes.find((g) => g.grave)?.x ?? 9;
    const mort = [...annonces].reverse().find((a) => a.suite === "cloture" || a.sorte === "radiation");
    const silence = mort ? this.x(mort.date) + 0.012 : 9;
    // un plan arrêté par le tribunal : la société continue, la ligne redevient blanche
    const plan = annonces.filter((a) => a.suite === "plan").at(-1), paix = plan && !mort ? this.x(plan.date) + 0.01 : 9;
    for (let i = 0; i < 256; i++) {
      const u = (i + 0.5) / 256, apres = u - rupture;
      const feu = adoucir((apres + 0.026) / 0.024) * (0.4 + 0.5 * Math.exp(-Math.max(0, apres) / 0.05)), eteint = adoucir((u - silence) / 0.02);
      this.chaleur[i] = feu * (1 - eteint) * (1 - adoucir((u - paix) / 0.05)) - eteint;
    }
    this.rejouer();
    this.dater();
    if (this.monde.pose === this) this.poser(this.monde.lignes);
    this.monde.mesurer();
  }

  rejouer() {
    this.relief.fill(0);
    for (const g of this.gouttes) g.chute = 0;
    this.plume = calme() ? 1.1 : -0.02; this.tenue = false;
    if (calme()) this.gouttes.forEach((g) => this.tomber(g, 1));
    this.glisser(calme() ? 9 : -9);
  }

  entrer() { this.monde.lignes.reglages.vise[3] = 0; this.rejouer(); }

  poser(lignes) { lignes.poser("relief", this.relief, [L, H]); lignes.poser("chaleur", this.chaleur, [256, 1]); }

  /** La largeur et la hauteur d'une goutte, dans la nappe. */
  mesure(g) { return [0.011 + 0.013 * g.force, (g.grave ? 0.2 : 0.17) * g.force * (g.part ?? 1)]; }

  /** Ajoute au relief la part de la goutte qui vient de tomber : un pic, et ses rides autour. */
  tomber(g, part) {
    const plus = part - g.chute;
    if (plus <= 0) return;
    g.chute = part;
    const [large, h] = this.mesure(g), haut = h * plus, portee = large * 5.2;
    const [cx, cy] = [g.x * L, 0.5 * H], [rx, ry] = [(portee / 2) * L, (portee / 2) * H];
    for (let y = Math.max(0, Math.floor(cy - ry)); y <= Math.min(H - 1, cy + ry); y++) {
      for (let x = Math.max(0, Math.floor(cx - rx)); x <= Math.min(L - 1, cx + rx); x++) {
        const r = Math.hypot(((x + 0.5 - cx) / L) * 2, ((y + 0.5 - cy) / H) * 2) / large;
        if (r > 5.2) continue;
        this.relief[y * L + x] += haut * (Math.exp(-r * r * 0.9) + 0.26 * Math.exp(-r * 0.75) * Math.cos(r * 2.9) * (1 - r / 5.2));
      }
    }
  }

  image(dt) {
    // la plume passe de gauche à droite, chaque annonce tombe à son passage
    if (this.plume < 1.1 && this.monde.k > 0.55) {
      this.plume += dt / (this.large < 2 ? 3.4 : 2.4);
      if (this.large < 2 && !this.tenue) this.glisser(rejoindre(this.cx, (this.plume - 0.5) * 2, 7, dt));
      let change = false;
      for (const g of this.gouttes) {
        if (g.chute >= 1 || g.x > this.plume) continue;
        if (!g.chute) this.monde.ondes.frapperEn(g.x, 0.5, -(g.grave ? 26 : 9) * g.force * Math.sqrt(g.part));
        this.tomber(g, Math.max(0.01, adoucir((this.plume - g.x) / 0.07))); change = true;
      }
      if (change) this.poser(this.monde.lignes);
    }
  }

  /** Les années, posées sur le bord de la nappe. */
  dater() {
    const [a0, a1] = [this.debut.getUTCFullYear(), this.fin.getUTCFullYear()];
    this.annees = [];
    for (let a = a0 + 1; a <= a1; a++) this.annees.push({ a, x: this.x(Date.UTC(a, 0, 1)), e: creer("span", {}, String(a)) });
    this.reperes.replaceChildren(...this.annees.map((d) => d.e));
  }

  suivre(maintenant, dt, part) {
    if (!this.annees) return;
    const b = this.cadre.getBoundingClientRect(), bord = this.monde.etroit ? 0.61 : 0.585;
    let dernier = 1e9;
    for (const d of [...this.annees].reverse()) {
      const [X, Y] = this.monde.projeter(d.x, bord);
      const libre = dernier - X > 46 && X - b.left > 4 && X - b.left < b.width - 40;
      d.e.style.opacity = libre ? part : 0;
      d.e.style.transform = `translate(${(X - b.left).toFixed(1)}px, ${(Y - b.top).toFixed(1)}px)`;
      if (libre) dernier = X;
    }
  }

  /** Au doigt, on longe la vie ; à la souris, on lit les pics. */
  brancher() {
    let prise = null;
    const c = this.cadre;
    c.addEventListener("pointerdown", (e) => { prise = { x: e.clientX, cx: this.cx }; });
    c.addEventListener("pointermove", (e) => { if (!prise || this.large >= 2 || Math.abs(e.clientX - prise.x) < 5) return; this.tenue = true; this.glisser(prise.cx - (e.clientX - prise.x) / this.px); });
    for (const fin of ["pointerup", "pointercancel", "pointerleave"]) c.addEventListener(fin, () => { prise = null; });
  }

  /** L'annonce la plus proche du doigt. */
  viser(e) {
    const r = this.monde.lignes.reglages;
    if (!e || this.monde.pose !== this || !this.gouttes.length) { r.vise[3] = 0; return null; }
    const px = e.clientX;
    let mieux = null, dm = 1e9;
    for (const g of this.gouttes) { const d = Math.abs(this.monde.projeter(g.x, 0.5)[0] - px); if (d < dm) { dm = d; mieux = g; } }
    if (dm > 30) { r.vise[3] = 0; return null; }
    r.vise = [mieux.x, 0.5, 0.016, 0.5];
    if (mieux !== this.dernier) { this.dernier = mieux; this.monde.ondes.frapperEn(mieux.x, 0.5, -7); }
    return mieux.a;
  }
}
