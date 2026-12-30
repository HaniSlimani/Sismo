// La barre du haut : une guirlande accrochée au bord de l'écran, au-dessus de la ville.
// Une lampe par écran, allumée quand on l'a passé ; un feston par chapitre ; une lampe pour le point du « i » ; et la pancarte de la langue.

import { $, $$, calme, creer } from "./outils.js";
import { borner, rejoindre } from "./calcul.js";
import { L, changerLangue, enAnglais, surLangue } from "./langue.js";

const CHAUD = "255 196 107", CREME = "#ffe9c4", FIL = "rgb(206 214 236 / .42)";

/** Un balancier : on le pousse, il oscille, il se calme. */
const balancier = (raideur, frein) => ({ a: 0, v: 0, pousser(f) { this.v += f; }, avancer(dt) { this.v += (-raideur * this.a - frein * this.v) * dt; this.a += this.v * dt; return this.a; } });

export function guirlande({ conducteur }) {
  const barre = $("#barre"), toile = $("#guirlande"), c = toile.getContext("2d"), marque = $(".marque"), point = $("span", marque), liens = $$("#chapitres a"), sommaire = $("#sommaire"), pancarte = $("#langue"), menu = $("#menu");
  const chapitres = liens.map((a) => ({ a, ids: a.dataset.ecrans.split(" ") })), lampe = balancier(46, 2.2), sorte = balancier(58, 2.6);
  let festons = [], lampes = [], ici = null, avant = 0, i = [0, 0], crochet = [0, 0], large = 0, haute = 0, d = 1, temps = 0, survole = null, tour = null;

  // ---------- où tout s'accroche

  function mesurer() {
    d = Math.min(devicePixelRatio || 1, 3); large = barre.clientWidth; haute = toile.clientHeight; toile.width = Math.round(large * d); toile.height = Math.round(haute * d);
    const boite = (e) => e.getBoundingClientRect(), ecrans = [...conducteur.ecrans.map((e) => e.id), "methode"], serre = getComputedStyle($("#chapitres")).display === "none";
    { const b = boite(point), corps = parseFloat(getComputedStyle(marque).fontSize); i = [b.left + b.width / 2, b.top + b.height / 2 - corps * 0.53]; }
    { const b = boite(pancarte); crochet = [b.left + b.width / 2, pancarte.offsetTop]; }
    const anciennes = new Map(lampes.map((x) => [x.id, x]));
    const poser = (ids, k) => ids.filter((id) => ecrans.includes(id)).map((id, n, t) => ({ ...(anciennes.get(id) ?? { l: 0, choix: 0 }), id, k, u: (n + 0.5) / t.length }));
    if (serre) {
      // sur un téléphone, un seul feston entre le nom et la pancarte
      const b = boite(sommaire); festons = [{ x0: b.left, x1: b.right, creux: 15, b: balancier(40, 1.8) }]; lampes = poser(chapitres.flatMap((x) => x.ids), 0);
    } else {
      festons = chapitres.map(({ a }) => { const b = boite(a); return { x0: b.left, x1: b.right, creux: borner(11 + b.width * 0.028, 12, 20), b: balancier(40, 1.8) }; }); lampes = chapitres.flatMap((x, k) => poser(x.ids, k));
    }
    lampes.forEach((x, k) => { x.rang = k; });
  }

  // ---------- le dessin

  const sousLeFil = ({ x0, x1, creux, b }, u, vent) => { const a = b.a + vent, v = 1 - u, cx = (x0 + x1) / 2 + a * creux * 1.1; return [v * v * x0 + 2 * u * v * cx + u * u * x1, 2 * u * v * creux * 2 - 1, a]; };
  function ampoule(x, y, angle, taille, l, choix) {
    c.save(); c.translate(x, y); c.rotate(-angle); c.scale(taille, taille);
    c.fillStyle = "#39415c"; c.fillRect(-1.5, 0, 3, 3.4);
    c.beginPath(); c.moveTo(-1.3, 3.2); c.bezierCurveTo(-1.6, 5, -3.7, 5.6, -3.7, 8.1); c.arc(0, 8.1, 3.7, Math.PI, 0, true); c.bezierCurveTo(3.7, 5.6, 1.6, 5, 1.3, 3.2); c.closePath();
    c.fillStyle = "rgb(150 166 206 / .20)"; c.fill(); c.lineWidth = 0.8; c.strokeStyle = `rgb(196 208 238 / ${0.62 * (1 - l)})`; c.stroke();
    if (l > 0.01) {
      const r = 13 + choix * 9, h = c.createRadialGradient(0, 8, 0, 0, 8, r); h.addColorStop(0, `rgb(${CHAUD} / ${(0.5 + choix * 0.3) * l})`); h.addColorStop(0.35, `rgb(${CHAUD} / ${(0.17 + choix * 0.13) * l})`); h.addColorStop(1, `rgb(${CHAUD} / 0)`);
      c.fillStyle = h; c.fillRect(-r, 8 - r, r * 2, r * 2);
      c.globalAlpha = l; const v = c.createRadialGradient(0, 8.4, 0, 0, 8, 4.4); v.addColorStop(0, "#fffaf0"); v.addColorStop(0.5, CREME); v.addColorStop(1, "#ffb650"); c.fillStyle = v;
      c.beginPath(); c.moveTo(-1.3, 3.2); c.bezierCurveTo(-1.6, 5, -3.7, 5.6, -3.7, 8.1); c.arc(0, 8.1, 3.7, Math.PI, 0, true); c.bezierCurveTo(3.7, 5.6, 1.6, 5, 1.3, 3.2); c.closePath(); c.fill();
    }
    c.restore();
  }

  function avancer(dt) {
    if (!large) return; temps += dt; const fixe = calme(), vent = (k) => (fixe ? 0 : Math.sin(temps * 0.8 + k * 1.7) * 0.035 + Math.sin(temps * 0.31 + k) * 0.03);
    c.setTransform(d, 0, 0, d, 0, 0); c.clearRect(0, 0, large, haute);
    festons.forEach((f) => { if (!fixe) f.b.avancer(dt); });
    // le fil
    c.strokeStyle = FIL; c.lineWidth = 1.1; c.beginPath();
    festons.forEach((f, k) => { const a = f.b.a + vent(k); c.moveTo(f.x0, -1); c.quadraticCurveTo((f.x0 + f.x1) / 2 + a * f.creux * 1.1, f.creux * 2 - 1, f.x1, -1); }); c.stroke();
    const petite = festons.length === 1 ? 0.62 : 1;
    for (const x of lampes) {
      const but = x.rang <= ici ? 1 : survole === x.k && festons.length > 1 ? 0.55 : 0; if (x.retard > 0) x.retard -= dt; else x.l = fixe ? but : rejoindre(x.l, but, but > x.l ? 12 : 7, dt);
      x.choix = fixe ? Number(x.rang === ici) : rejoindre(x.choix, x.rang === ici && !(x.retard > 0) ? 1 : 0, 8, dt);
      const [px, py, a] = sousLeFil(festons[x.k], x.u, vent(x.k)); ampoule(px, py, a * 1.6, petite * (1 + x.choix * 0.42), x.l, x.choix);
    }
    // le point du i : une lampe au bout de son fil
    { const a = (fixe ? 0 : lampe.avancer(dt)) + vent(9) * 0.6, [x, y] = i, corps = parseFloat(marque.style.getPropertyValue("--corps")) || 1; c.save(); c.translate(x, -2); c.rotate(-a); c.beginPath(); c.moveTo(0, 0); c.lineTo(0, y - 6 * corps); c.stroke(); c.restore(); const l = y - 6 * corps + 2; ampoule(x + Math.sin(a) * l, -2 + Math.cos(a) * l, a, corps, 1, 0.55); }
    // la pancarte pend à deux fils, et se retourne quand on change de langue
    { if (!fixe) sorte.avancer(dt); const a = sorte.a + vent(4) * 0.5, [x, y] = crochet; let plat = 1;
      if (tour) { tour.t += dt / 0.52; const t = Math.min(1, tour.t); plat = Math.abs(Math.cos(Math.PI * t)); if (t >= 0.5 && !tour.fait) { tour.fait = true; changerLangue(); } if (t >= 1) tour = null; }
      const l = pancarte.offsetWidth * 0.33 * plat; c.save(); c.translate(x, 0); c.rotate(-a); c.beginPath(); c.moveTo(-l, y + 3); c.lineTo(0, -1); c.lineTo(l, y + 3); c.stroke(); c.restore();
      pancarte.style.transformOrigin = `50% ${-y}px`; pancarte.style.transform = `rotate(${(-a).toFixed(4)}rad) scaleX(${Math.max(0.02, plat).toFixed(3)})`; }
  }

  // ---------- où l'on en est

  function placer(nom) {
    const id = nom === "fin" ? "methode" : nom, rang = lampes.findIndex((x) => x.id === id); if (rang < 0) return;
    lampes.forEach((x) => { x.retard = Math.abs(x.rang - (ici ?? 0)) * 0.035; }); const sens = Math.sign(rang - (ici ?? rang)); ici = rang;
    const k = lampes[rang].k; festons.forEach((f, n) => f.b.pousser((n === k ? 2.1 : 0.7 / (1 + Math.abs(n - k))) * (sens || 1))); if (sens) { lampe.pousser(sens * 0.9); sorte.pousser(sens * 0.5); }
    const chapitre = chapitres.find((x) => x.ids.includes(id)); for (const x of chapitres) { if (x === chapitre) x.a.setAttribute("aria-current", "true"); else x.a.removeAttribute("aria-current"); }
    $("span", sommaire).textContent = chapitre.a.textContent; document.documentElement.classList.toggle("lisant", nom === "fin");
  }
  conducteur.ecoute.add(placer);

  liens.forEach((a, k) => { for (const [n, v] of [["pointerenter", k], ["focus", k], ["pointerleave", null], ["blur", null]]) a.addEventListener(n, () => { survole = v; if (v !== null && festons[k]) festons[k].b.pousser(0.7); }); });
  marque.addEventListener("pointerenter", () => lampe.pousser(1.3)); pancarte.addEventListener("pointerenter", () => sorte.pousser(1.1));
  pancarte.addEventListener("click", () => { if (tour) return; if (calme()) return changerLangue(); sorte.pousser(1.6); tour = { t: 0, fait: false }; });

  // ---------- le menu du téléphone

  sommaire.addEventListener("click", () => {
    $("nav", menu).replaceChildren(...chapitres.map(({ a, ids }) => { const x = creer("a", { href: a.hash, "aria-current": a.hasAttribute("aria-current") ? "true" : null }, a.textContent); x.addEventListener("click", () => menu.close()); return x; }));
    menu.showModal();
  });
  for (const e of $$("dialog")) { $(".fermer", e).addEventListener("click", () => e.close()); e.addEventListener("click", (x) => { if (x.target === e) e.close(); }); }

  const refaire = () => { mesurer(); if (conducteur.nom) placer(conducteur.nom); }; conducteur.surCompte = refaire;
  surLangue(() => {
    $("span", pancarte).textContent = L("English", "Français"); pancarte.lang = enAnglais() ? "fr" : "en"; pancarte.setAttribute("aria-label", L("Read this page in English", "Lire cette page en français")); refaire();
  });
  addEventListener("resize", mesurer); mesurer();
  return { avancer, mesurer };
}
