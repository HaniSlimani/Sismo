// Les petits mots qui apparaissent au-dessus des bâtiments. Ils suivent leur toit quand la caméra bouge.

import { creer } from "./outils.js";

export class Etiquettes {
  constructor(zone, scene) { Object.assign(this, { zone, scene, liste: [] }); scene.ecoute.add(() => this.suivre()); }

  /** Montre un mot au-dessus du bâtiment i du groupe v, pour quelques secondes ou jusqu'à ce qu'on l'enlève. */
  mettre(v, i, titre, detail, { duree = 2.6, sorte = "", haut = null, avant = 0 } = {}) {
    const e = creer("div", { class: sorte }, titre, detail ? creer("small", {}, detail) : null);
    e.style.opacity = 0; this.zone.append(e);
    const m = { e, v, i, sorte, avant, haut: haut ?? v.g.corps[i * 4 + 1] + v.g.corps[i * 4 + 2], fin: duree ? this.scene.temps + duree : Infinity, large: 0 };
    this.liste.push(m); this.suivre(); return m;
  }
  enlever(m) { if (!m || m.fini) return; m.fini = true; m.e.classList.add("parti"); m.e.style.opacity = 0; setTimeout(() => m.e.remove(), 200); this.liste = this.liste.filter((x) => x !== m); }
  vider() { for (const m of [...this.liste]) this.enlever(m); }

  suivre() {
    const { scene } = this; if (!scene.nuit.vue) return;
    for (const m of [...this.liste]) {
      if (scene.temps > m.fin || !m.v.g.visible) { this.enlever(m); continue; }
      const [x, y, w] = scene.ecran(scene.lieu(m.v, m.i, m.haut, m.avant)); 
      // le mot va du côté où il y a de la place
      if (!m.large) { m.gauche = m.sorte !== "pied" && x > scene.L * (scene.etroit ? 0.5 : 0.72); m.e.style.maxWidth = `${Math.max(130, (m.gauche ? x : scene.L - x) - 8)}px`; m.large = m.e.offsetWidth; m.haute = m.e.offsetHeight;
        // tout en haut de la ville, il passerait sur le titre : il descend sous le bâtiment
        m.bas = !m.avant && y - m.haute < (scene.plafond ?? 0); m.e.classList.toggle("bas", m.bas); }
      const vu = w > 0 && x > -20 && x < scene.L + 20 && y > 40, pied = m.sorte === "pied", aGauche = m.gauche;   // près du bord droit, le mot passe de l'autre côté du trait
      m.e.style.transform = `translate(${(aGauche ? x - m.large : pied ? x - m.large / 2 : x).toFixed(1)}px, ${(m.bas ? y + 18 : y - m.haute).toFixed(1)}px)`;
      m.e.style.textAlign = aGauche ? "right" : "left"; m.e.classList.toggle("droite", aGauche); m.e.style.opacity = vu ? 1 : 0;
    }
  }
}
