// La première scène : la France en relief, qui tremble à chaque faillite, de 2009 à aujourd'hui.

import { N } from "./ondes.js";
import { Sol, n } from "./sol.js";
import { Temps, moisDe, semaineDe } from "./temps.js";
import { Son } from "./son.js";
import { borner, rejoindre } from "./calcul.js";
import { $, calme, creer, nombre } from "./outils.js";

const DEBUT = semaineDe(2009, 6);        // avant, il manque l'année d'avant pour dire si ça monte ou si ça baisse
const RYTME = 15.5;                      // semaines par seconde pendant le film
const RAYON = 25;                        // en km, autour du doigt
const RAD = Math.PI / 180;

/** Ce qui se passait, dit au moment où le sol le montre. */
const REPERES = [
  [semaineDe(2009, 0), semaineDe(2010, 7), "La crise financière arrive au tribunal."],
  [semaineDe(2013, 0), semaineDe(2014, 3), "Quatre ans plus tard, le sol ne s'est pas calmé."],
  [semaineDe(2015, 0), semaineDe(2015, 11), "Toujours 60 000 par an."],
  [semaineDe(2018, 5), semaineDe(2020, 1, 15), "Enfin, ça se calme."],
  [semaineDe(2020, 2, 10), semaineDe(2020, 11), "Confinement. Les tribunaux ferment, puis l'État aide les entreprises."],
  [semaineDe(2020, 11), semaineDe(2021, 11), "Le grand silence, le plus bas depuis 2008."],
  [semaineDe(2022, 3), semaineDe(2024, 6), "Les aides s'arrêtent, le sol se réveille."],
  [semaineDe(2025, 5), Infinity, "Jamais autant depuis 2008."],
];

const VILLES = ["Paris", "Lyon", "Marseille", "Toulouse", "Bordeaux", "Lille", "Nantes", "Strasbourg", "Nice", "Brest", "Ajaccio"];
const OUTRE_MER = ["Guadeloupe", "Martinique", "Guyane", "La Réunion", "Mayotte"].map((nom, i) => [nom, (240 + i * 150) / 1200, 0.99]);

export class Pays {
  constructor(donnees, villes) {
    this.cadre = $("#cadre");
    this.repos = -7;
    this.sol = new Sol(donnees);
    this.temps = new Temps($("#trace"), donnees.totaux, DEBUT);
    this.son = new Son();
    this.villes = villes;
    this.H = new Float32Array(N * N);
    this.t = calme() ? donnees.semaines : DEBUT;
    this.enMarche = !calme();
    this.echo = 0; this.vise = null; this.force = 0;
    this.sol.aller(this.t);
    this.nommer(); this.brancher(); this.dire(); this.direBouton();
  }

  camera({ l, h, etroit }) {
    this.terrain ??= this.monde.ondes.lister(this.sol.terre);
    const b = this.cadre.getBoundingClientRect(), angle = etroit ? 21 : 30;
    // un cadre large et bas : on regarde le pays de plus bas ; un cadre haut : de plus haut
    const pente = Math.asin(borner(((b.height / b.width) * 2.04 - (etroit ? 0.2 : 0.12)) / 1.98, Math.sin((etroit ? 32 : 35) * RAD), Math.sin(50 * RAD))) / RAD;
    // assez loin pour que tout le pays tienne dans son cadre
    const champ = 2 * Math.tan((angle * RAD) / 2), pris = Math.sin(pente * RAD) * 1.98 + (etroit ? 0.2 : 0.12);
    const distance = Math.max(((etroit ? 2.04 : 1.98) * h) / b.width / champ, (pris * h) / b.height / champ) + (etroit ? 0.45 : 0.62);
    // des lignes assez écartées pour qu'on les voie une par une
    const haut = (Math.sin(pente * RAD) * 1.89 * h) / (distance * champ);
    return {
      angle, pente, distance, centre: [etroit ? 0.035 : 0, 0.05, 0], bande: [0.052, 0.995], etendue: [0, 1], fuseau: 40, brume: [-0.1, 2.2], vague: 0.012,
      rangees: Math.round(borner(haut / (etroit ? 2.5 : 3.1), 90, 210)), colonnes: etroit ? 300 : 420,
      epaisseur: etroit ? 1.05 : borner(haut / 420, 1, 1.5) * 1.2,
    };
  }

  // ---------- le relief

  poser(lignes) {
    const { H } = this, { relief } = this.sol;
    for (let i = 0; i < N * N; i++) H[i] = relief[i] > 0 ? Math.sqrt(relief[i]) * 0.043 : 0;
    lignes.poser("relief", H, [N, N]);
    lignes.poser("chaleur", this.sol.chaleur, [n, n]);
  }

  image(dt, maintenant) {
    const { sol, son } = this, { ondes, lever, lignes } = this.monde;
    if (this.enMarche && lever > 0.6) {
      const t1 = Math.min(sol.semaines, this.t + RYTME * dt);
      sol.frapper(ondes, this.t, t1, 1);
      this.battre(this.t, t1);
      this.t = t1;
      sol.aller(t1);
      this.poser(lignes);
      this.dire();
      if (t1 >= sol.semaines) { this.enMarche = false; this.direBouton(); }
    } else if (!this.enMarche && !calme()) {
      // à l'arrêt, la dernière semaine lue se rejoue au ralenti : une onde, une faillite
      const s = Math.min(sol.semaines, Math.ceil(this.t)) - 1, pas = 0.016 * dt;
      const [a, b] = [s + (this.echo % 1), s + ((this.echo + pas) % 1)];
      if (b > a) { sol.frapper(ondes, a, b, 9); this.battre(a, b); }
      this.echo += pas;
    }
    // plus le sol tremble, plus l'année s'élargit
    const large = Math.round(borner(ondes.energie * 1.5) * 25);
    if (large !== this.large) { this.large = large; $("#an").style.fontStretch = `${100 + large}%`; }
    this.temps.dessiner(this.t, this.enMarche ? 0 : Math.sin(maintenant / 60) * ondes.energie * 0.25);
    // au carré : on doit entendre le silence de 2020 et 2021
    const f = this.temps.niveau(this.t) ** 2;
    son.suivre(this.enMarche ? f : 0.12, this.enMarche ? f * Math.abs(this.temps.aiguille(this.t)) : 0.02);
  }

  /** Quelques coups de cette tranche deviennent des sons, placés d'ouest en est. */
  battre(t0, t1) {
    if (!this.son.allume) return;
    const [a, b] = [this.sol.rang(t0), this.sol.rang(t1)];
    if (b <= a) return;
    const e = a + Math.floor(Math.random() * (b - a));
    this.son.frapper(((this.sol.cases[e] & 255) / N - 0.5) * 2.2, this.enMarche ? this.temps.niveau(t0) ** 2 * 0.8 : 0.8);
  }

  taire() { this.son.suivre(0, 0); }
  quitter() { this.taire(); this.vise = null; }
  entrer() { this.monde.lignes.reglages.vise[3] = 0; }

  // ---------- les noms posés sur la carte

  nommer() {
    this.noms = VILLES.map((nom, i) => {
      const [, x, y] = this.villes.find((v) => v[0] === nom) ?? [];
      return x == null ? null : { nom, u: x / 10000, v: y / 10000, rang: i, e: creer("span", {}, nom) };
    }).filter(Boolean);
    this.noms.push(...OUTRE_MER.map(([nom, u, v]) => ({ nom, u, v, rang: 20, bas: true, e: creer("span", { class: "ile" }, nom) })));
    $("#noms").replaceChildren(...this.noms.map((x) => x.e));
    this.bulle = $("#bulle");
  }

  hauteurEn(u, v) {
    const x = borner(u * N - 0.5, 0, N - 2), y = borner(v * N - 0.5, 0, N - 2), i = Math.floor(x), j = Math.floor(y), { H } = this;
    return Math.max(H[j * N + i], H[j * N + i + 1], H[(j + 1) * N + i], H[(j + 1) * N + i + 1]) * this.monde.lignes.reglages.pince;
  }

  /** Appelé à chaque image, même quand la scène s'en va : la part visible va de 0 à 1. */
  suivre(maintenant, dt, part) {
    const { monde } = this, garde = monde.etroit ? 5 : 16, pose = [];
    if (!part && !this.nomsVus) return;
    this.nomsVus = part > 0;
    const haut = $("#noms").getBoundingClientRect().top;
    // un nom ne passe jamais sur le titre ni sur la phrase dessous
    const textes = [$("#titre"), $(".chapeau"), $("#repere")].map((e) => e.getBoundingClientRect());
    for (const x of this.noms) {
      const [X, ecranY] = monde.projeter(x.u, x.v, x.bas ? 0 : this.hauteurEn(x.u, x.v) * 0.94), Y = ecranY - haut, large = x.nom.length * 7.5;
      const libre = part > 0 && (x.bas ? !monde.etroit && monde.ecran > 760 : x.rang < garde) && X > 8 && X < monde.l - 30 && !textes.some((b) => X - large / 2 < b.right && ecranY - 28 < b.bottom && ecranY + (x.bas ? 24 : 0) > b.top) && !pose.some(([a, b, c]) => Math.abs(a - X) < (c + large) / 2 + 6 && Math.abs(b - Y) < 17);
      x.e.style.opacity = libre ? part : 0;
      x.e.style.transform = `translate(${X.toFixed(1)}px, ${Y.toFixed(1)}px) translate(-50%, ${x.bas ? "-15%" : "-105%"})`;
      if (libre) pose.push([X, Y, large]);
    }
    this.montrer(maintenant, dt, part);
  }

  // ---------- la main du visiteur

  brancher() {
    const regle = $("#regle");
    regle.min = Math.ceil(DEBUT); regle.max = this.sol.semaines; regle.step = 1; regle.value = this.t;
    const choisir = (t) => { this.enMarche = false; this.aller(t); regle.value = this.t; this.direBouton(); this.monde.reveiller(); };
    regle.addEventListener("input", () => choisir(Number(regle.value)));
    // au doigt ou à la souris, on attrape le tracé n'importe où, pas seulement l'aiguille
    const ruban = regle.parentElement, lireTemps = (e) => choisir(this.temps.t2(e.clientX - ruban.getBoundingClientRect().left));
    let tenu = false;
    ruban.addEventListener("pointerdown", (e) => { tenu = true; if (e.pointerType === "mouse") ruban.setPointerCapture(e.pointerId); lireTemps(e); });
    ruban.addEventListener("pointermove", (e) => { if (tenu) lireTemps(e); });
    for (const fin of ["pointerup", "pointercancel"]) ruban.addEventListener(fin, () => { tenu = false; });
    $("#lecture").addEventListener("click", () => this.basculer());
    $("#son").addEventListener("click", () => {
      if (this.son.allume) this.son.eteindre(); else { this.son.allumer(); if (!this.enMarche && this.t >= this.sol.semaines) this.basculer(); }
      $("#son").setAttribute("aria-pressed", this.son.allume);
      $("#son").textContent = this.son.allume ? "Couper le son" : "Écouter";
    });
  }

  viser(e) {
    if (!e || this.monde.pose !== this) { this.vise = null; return; }
    const [px, py] = [e.clientX, e.clientY], p = this.monde.auSol(px, py);
    if (!p || p[0] < 0 || p[0] >= 1 || p[1] < 0 || p[1] >= 1) { this.vise = null; return; }
    const c = this.sol.cote;
    if (this.sol.rivage[Math.floor(p[1] * c) * c + Math.floor(p[0] * c)] < 118) { this.vise = null; return; }
    // la grande commune la plus proche donne son nom au coin
    let mieux = null, dm = 1e9;
    for (const v of this.villes) { const d = Math.hypot(v[1] / 10000 - p[0], v[2] / 10000 - p[1]) / (1 + Math.log10(v[3] + 1) * 0.12); if (d < dm) { dm = d; mieux = v; } }
    this.vise = { u: p[0], v: p[1], nom: mieux[0], x: px, y: py, quand: 0 };
  }

  montrer(maintenant, dt, part) {
    const v = part > 0.5 ? this.vise : null, r = this.monde.lignes.reglages;
    this.force = rejoindre(this.force, v ? 1 : 0, 9, dt);
    if (v) {
      r.vise = [v.u, v.v, RAYON / 1200, 0];
      if (maintenant - v.quand > 120) {
        v.quand = maintenant;
        const k = this.sol.autour(v.u * N, v.v * N, (RAYON / 1200) * N);
        const de = /^[AEIOUYÉÈÊÎ]/i.test(v.nom) ? "d'" : /^Le /.test(v.nom) ? "du " : /^Les /.test(v.nom) ? "des " : "de ";
        this.bulle.replaceChildren(creer("b", {}, nombre(k)), ` faillite${k > 1 ? "s" : ""} en un an autour ${de}${v.nom.replace(/^Les? /, "")}`);
      }
      this.bulle.style.transform = `translate(${borner(v.x, 110, this.monde.l - 110)}px, ${v.y - 30 - $("#noms").getBoundingClientRect().top}px) translate(-50%, -100%)`;
    }
    r.vise[3] = this.force * 0.8;
    this.bulle.style.opacity = v ? 1 : 0;
  }

  basculer() {
    if (!this.enMarche && this.t >= this.sol.semaines) this.aller(DEBUT);
    this.enMarche = !this.enMarche;
    this.direBouton(); this.monde.reveiller();
  }

  aller(t) {
    const avant = this.t, { sol } = this;
    this.t = borner(t, DEBUT, sol.semaines);
    sol.aller(this.t);
    if (this.monde.pose === this) this.poser(this.monde.lignes);
    const [a, b] = [Math.min(avant, this.t), Math.max(avant, this.t)];
    if (b > a) sol.frapper(this.monde.ondes, Math.max(a, b - 3), b, 1);
    this.echo = 0;
    this.dire();
  }

  // ---------- ce qui est écrit

  direBouton() { $("#lecture").textContent = this.enMarche ? "Pause" : this.t >= this.sol.semaines ? "Rejouer" : "Lecture"; }

  dire() {
    const [mois, an] = moisDe(Math.min(this.t, this.sol.semaines - 0.01)), total = this.sol.total(), regle = $("#regle");
    if (`${mois}${an}` !== this.dit) {
      this.dit = `${mois}${an}`;
      $("#an").textContent = an; $("#mois").textContent = mois.charAt(0).toUpperCase() + mois.slice(1);
      if (this.enMarche) regle.value = this.t;
      regle.setAttribute("aria-valuetext", `${mois} ${an}, ${nombre(total)} faillites en douze mois`);
    }
    if (Math.abs(total - (this.totalDit ?? 0)) > 40 || !this.enMarche) { this.totalDit = total; $("#douze").textContent = nombre(total); }
    const repere = REPERES.find(([a, b]) => this.t >= a && this.t < b)?.[2] ?? "";
    if (repere !== this.repereDit) {
      this.repereDit = repere;
      const e = $("#repere");
      e.classList.remove("la");
      clearTimeout(this.minuterie);
      this.minuterie = setTimeout(() => { if (repere) { e.textContent = repere; e.classList.add("la"); } }, 260);
    }
  }
}
