// Une seule nappe de lignes pour toute la page. Quand on passe d'une scène à l'autre, elle s'aplatit, la côte s'efface
// ou revient, la caméra se déplace, et les mêmes lignes se relèvent en autre chose.

import { N, Ondes } from "./ondes.js";
import { Lignes } from "./lignes.js";
import { LignesSimples } from "./lignes2d.js";
import { adoucir, borner, melanger, multiplier, perspective, projeter, regarder, rejoindre } from "./calcul.js";
import { calme } from "./outils.js";

const RAD = Math.PI / 180, LARGE = 340;         // LARGE : assez pour que la terre recouvre toute la mer
// La toile dépasse un peu de l'écran, en haut et en bas, et suit la page : quand on défile vite, le relief reste collé au texte.
const MARGE = 130;
const ETROIT = matchMedia("(max-width: 759px), (max-width: 1100px) and (orientation: portrait)");   // la même condition que dans style.css

export class Monde {
  constructor(toile, rivage) {
    this.toile = toile;
    let lignes;
    try { if (/[?&]simple/.test(location.search)) throw new Error("dessin simple demandé"); lignes = new Lignes(toile, rivage); }
    catch { const neuve = toile.cloneNode(); toile.replaceWith(neuve); this.toile = toile = neuve; lignes = new LignesSimples(toile, rivage); }
    this.lignes = lignes;
    this.ondes = new Ondes();
    this.poses = [];
    this.pose = null; this.k = 1; this.lever = calme() ? 1 : 0; this.presence = 0;
    this.lacet = 0; this.site = 0; this.lacetVoulu = 0; this.siteVoulu = 0;
    // changer la taille efface l'image : on la redessine aussitôt, sans attendre
    new ResizeObserver(() => { this.mesurer(); if (this.vue) lignes.dessiner(this.vue); }).observe(toile);
    document.addEventListener("visibilitychange", () => this.reveiller());
    addEventListener("scroll", () => this.reveiller(), { passive: true });
  }

  ajouter(pose) { pose.monde = this; this.poses.push(pose); this.mesurer(); return pose; }

  mesurer() {
    this.toile.style.height = `calc(100lvh + ${2 * MARGE}px)`;
    this.l = this.toile.clientWidth; this.h = this.toile.clientHeight;
    this.ecran = this.h - 2 * MARGE;
    if (!this.l) return;
    this.etroit = ETROIT.matches;
    this.lignes.mesurer(this.l, this.h, Math.min(devicePixelRatio || 1, this.etroit ? 2 : 1.75) * (this.finesse ?? 1));
    for (const p of this.poses) p.cam = p.camera(this);
    this.reveiller();
  }

  /** Où est le cadre d'une scène dans l'écran, et quelle part de l'écran il occupe. */
  cadrer(p) {
    const b = p.cadre.getBoundingClientRect();
    if (!b.width || !b.height) return { part: 0, decalage: [0, 0] };
    const haut = Math.max(0, b.top), bas = Math.min(innerHeight, b.bottom);
    return { part: Math.max(0, bas - haut) / Math.min(innerHeight, b.height), decalage: [((b.left + b.width / 2) / this.l - 0.5) * 2, (0.5 - (b.top + MARGE + b.height / 2) / this.h) * 2] };
  }

  reveiller() {
    if (this.tourne || this.arret || document.hidden || !this.poses.length) return;
    this.tourne = true; this.avant = performance.now();
    const image = (t) => {
      if (document.hidden || this.arret || !this.image(t)) { this.tourne = false; for (const p of this.poses) p.taire?.(); return; }
      requestAnimationFrame(image);
    };
    requestAnimationFrame(image);
  }

  /** Une image. Rend faux quand il n'y a plus rien à montrer : la carte graphique se repose. */
  image(maintenant) {
    const brut = maintenant - this.avant, dt = Math.min(brut, 50) / 1000;
    this.avant = maintenant;
    this.surveiller(brut);
    const { lignes, ondes } = this, r = lignes.reglages;
    this.toile.style.transform = `translate3d(0, ${Math.round(scrollY) - MARGE}px, 0)`;
    r.defile = scrollY - MARGE;

    // la scène la plus visible prend la nappe
    let mieux = null;
    for (const p of this.poses) { p.vu = this.cadrer(p); if (p.vu.part > (mieux?.vu.part ?? 0.04) + (mieux === this.pose && mieux ? 0.12 : 0)) mieux = p; }
    // pendant qu'on lit les annonces d'une société, la scène reste devant les yeux, puis se transforme sur place
    if (!mieux && this.tenir && this.pose && this.garde) { mieux = this.pose; mieux.vu = { part: 0.2, decalage: this.garde }; }
    if (mieux && mieux !== this.pose) {
      this.tenir = false;
      // la scène qu'on quitte se transforme là où on l'a vue pour la dernière fois, même si la page a déjà défilé
      this.depart = this.garde ?? mieux.vu.decalage;
      this.quittee = this.pose; this.pose = mieux; this.k = this.quittee ? 0 : 1; this.echange = !this.quittee;
      this.quittee?.quitter?.();
      if (!this.quittee) { mieux.entrer?.(); mieux.poser(lignes); ondes.sur(mieux.terrain ?? ondes.partout); }
      this.lacetVoulu = mieux.repos ?? 0; this.siteVoulu = 0;
    }
    if (!this.pose) return false;
    this.presence = rejoindre(this.presence, mieux ? 1 : 0, 7, dt);
    if (!mieux && this.presence < 0.01) return false;

    const { pose, quittee } = this;
    if (this.k >= 1 && pose.vu.part > 0.25) this.garde = pose.vu.decalage;
    this.lever = Math.min(1, this.lever + dt / 2.1);
    if (this.k < 1) {
      this.k = calme() ? 1 : Math.min(1, this.k + dt / 1.9);
      if (this.k >= 0.45 && !this.echange) { this.echange = true; ondes.calmer(); ondes.sur(pose.terrain ?? ondes.partout); pose.entrer?.(); pose.poser(lignes); }
      if (this.k >= 1) this.quittee = null;
    }
    const k = this.k, ici = this.echange ? pose : quittee;

    ici.image(dt, maintenant);
    // les ondes avancent toujours au même rythme, même si l'image saccade
    this.reste = Math.min((this.reste ?? 0) + dt * 120, 5);
    const pas = Math.floor(this.reste); this.reste -= pas;
    ondes.avancer(pas);
    lignes.poser("ondes", ondes.u, [N, N]);

    // la caméra
    const [a, b] = [quittee ?? pose, pose], t = adoucir((k - 0.12) / 0.8), m = (x, y) => melanger(x, y, t);
    const [A, B] = [a.cam, b.cam];
    this.lacet = rejoindre(this.lacet, this.lacetVoulu, 5, dt); this.site = rejoindre(this.site, this.siteVoulu, 5, dt);
    const c = this.cam = {
      angle: m(A.angle, B.angle), pente: m(A.pente, B.pente) + this.site, distance: m(A.distance, B.distance),
      centre: [0, 1, 2].map((i) => m(A.centre[i], B.centre[i])), decalage: [0, 1].map((i) => m(quittee ? this.depart[i] : b.vu.decalage[i], b.vu.decalage[i])),
    };
    const [la, si] = [this.lacet * RAD, c.pente * RAD], o = c.centre, d = c.distance;
    this.oeil = [o[0] + Math.sin(la) * Math.cos(si) * d, o[1] + Math.sin(si) * d, o[2] + Math.cos(la) * Math.cos(si) * d];
    this.vue = multiplier(perspective(c.angle * RAD, this.l / this.h, 0.05, 40, c.decalage), regarder(this.oeil, o));

    // la nappe
    const s = this.echange ? B : A;
    r.rangees = s.rangees; r.colonnes = s.colonnes; r.epaisseur = m(A.epaisseur, B.epaisseur);
    r.bande = [0, 1].map((i) => m(A.bande[i], B.bande[i])); r.etendue = [0, 1].map((i) => m(A.etendue[i], B.etendue[i]));
    r.fuseau = 1 / m(1 / A.fuseau, 1 / B.fuseau);
    r.brume = [0, 1].map((i) => m(A.brume[i], B.brume[i]) + d);
    r.lever = adoucir(this.lever);
    const pousse = this.lever < 1 ? adoucir((this.lever - 0.3) / 0.7) : 1;
    r.pince = (this.echange ? (quittee ? adoucir((k - 0.5) / 0.5) : 1) : 1 - adoucir(k / 0.42)) * pousse;
    const mer = (p) => (p.terrain ? 0 : 1);
    r.etale = LARGE * (mer(a) === mer(b) ? mer(b) : mer(b) ? adoucir(k / 0.62) ** 2 : (1 - adoucir((k - 0.3) / 0.62)) ** 2);
    r.vague = s.vague;
    r.eclat = this.presence;
    pose.suivre?.(maintenant, dt, borner((k - 0.72) / 0.28) * (this.lever > 0.75 ? 1 : 0) * this.presence);
    quittee?.suivre?.(maintenant, dt, 0);
    lignes.dessiner(this.vue);
    return true;
  }

  /** Où tombe un point de la nappe dans l'écran, en pixels ? */
  projeter(u, v, y = 0) { const [x, z] = projeter(this.vue, [(u - 0.5) * 2, y, (v - 0.5) * 2]); return [x * this.l, z * this.h - MARGE]; }

  /** Quel point de la nappe est sous le doigt ? */
  auSol(px, ecranY, niveau = 0.03) {
    if (!this.cam) return null;
    const py = ecranY + MARGE;
    const { cam: c, oeil } = this, [a, s] = [this.lacet * RAD, c.pente * RAD], f = Math.tan((c.angle * RAD) / 2);
    const nx = ((px / this.l) * 2 - 1 - c.decalage[0]) * f * (this.l / this.h), ny = (1 - (py / this.h) * 2 - c.decalage[1]) * f;
    const avant = [-Math.sin(a) * Math.cos(s), -Math.sin(s), -Math.cos(a) * Math.cos(s)], droite = [Math.cos(a), 0, -Math.sin(a)], haut = [-Math.sin(a) * Math.sin(s), Math.cos(s), -Math.cos(a) * Math.sin(s)];
    const d = [0, 1, 2].map((i) => avant[i] + droite[i] * nx + haut[i] * ny);
    if (d[1] >= -0.01) return null;
    const k = (niveau - oeil[1]) / d[1];
    return [(oeil[0] + d[0] * k) / 2 + 0.5, (oeil[2] + d[2] * k) / 2 + 0.5];
  }

  /** Tourner la nappe avec la main. Un geste vertical au doigt fait toujours défiler la page. */
  tourner(zone, viser) {
    let prise = null;
    zone.addEventListener("pointerdown", (e) => { prise = { x: e.clientX, y: e.clientY, lacet: this.lacetVoulu, site: this.siteVoulu, bouge: 0 }; if (e.pointerType === "mouse") zone.setPointerCapture(e.pointerId); viser?.(e, "pose"); });
    zone.addEventListener("pointermove", (e) => {
      if (prise) {
        const dx = e.clientX - prise.x;
        prise.bouge = Math.max(prise.bouge, Math.abs(dx));
        if (prise.bouge > 6) { this.main = true; viser?.(null); this.lacetVoulu = borner(prise.lacet - dx * 0.16, -62, 62); if (e.pointerType === "mouse") this.siteVoulu = borner(prise.site + (e.clientY - prise.y) * 0.12, -20, 30); return; }
      }
      viser?.(e, "survol");
    });
    const lacher = () => { prise = null; };
    zone.addEventListener("pointerup", lacher); zone.addEventListener("pointercancel", lacher);
    zone.addEventListener("pointerleave", (e) => { lacher(); if (e.pointerType === "mouse") viser?.(null); });
  }

  /** Si l'appareil peine, on baisse la finesse plutôt que la fluidité. */
  surveiller(ms) {
    if (ms > 400 || this.photo || this.lignes.simple) return;
    this.moyenne = melanger(this.moyenne ?? 16, ms, 0.04);
    this.images = (this.images ?? 0) + 1;
    if (this.images > 90 && this.moyenne > 26 && (this.finesse ?? 1) > 0.55) { this.finesse = (this.finesse ?? 1) * 0.82; this.images = 0; this.moyenne = 16; this.mesurer(); }
  }
}
