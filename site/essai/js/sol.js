// Le sol : un million de faillites, chacune à sa commune et à sa semaine.
// Tout se calcule ici, sans carte graphique : le relief, et ce qui s'aggrave ou se calme.

import { N } from "./ondes.js";   // le sol est un carré de N x N cases, de 4,7 km de côté
export const n = 64;             // la chaleur se lit sur une grille plus large
const AN = 52;

async function ouvrir(adresse) {
  const r = await fetch(adresse);
  if (!r.ok) throw new Error(`${adresse} : ${r.status}`);
  const brut = await r.arrayBuffer();
  const [a, b] = new Uint8Array(brut, 0, 2);
  if (a !== 0x1f || b !== 0x8b) return brut;                     // déjà décompressé par le serveur
  return new Response(new Blob([brut]).stream().pipeThrough(new DecompressionStream("gzip"))).arrayBuffer();
}

export async function lireSol(adresse) {
  const t = await ouvrir(adresse);
  const tete = new DataView(t);
  const [semaines, C, taille, cote] = [4, 8, 12, 16].map((i) => tete.getUint32(i, true));
  let p = 20;
  const lire = (Type, combien) => { const o = combien * Type.BYTES_PER_ELEMENT; const x = new Type(t.slice(p, p + o)); p += o; return x; };
  const totaux = lire(Uint16Array, semaines), placees = lire(Uint16Array, semaines);
  const X = lire(Uint16Array, C), Y = lire(Uint16Array, C), R = lire(Uint8Array, C), stock = lire(Uint32Array, C);
  const ecarts = lire(Uint8Array, taille), rivage = lire(Uint8Array, cote * cote);

  // de quelle ligne à quelle ligne va chaque semaine
  const debuts = new Uint32Array(semaines + 1);
  for (let s = 0; s < semaines; s++) debuts[s + 1] = debuts[s] + placees[s];
  const combien = debuts[semaines];

  // chaque faillite prend une place au hasard dans sa commune, toujours la même
  const commune = new Uint16Array(combien), cases = new Uint16Array(combien);
  let q = 0;
  for (let s = 0, e = 0; s < semaines; s++) {
    let c = 0;
    for (let k = 0; k < placees[s]; k++, e++) {
      let v;
      do { v = ecarts[q++]; c += v; } while (v === 255);
      commune[e] = c;
      let h = Math.imul(e + 1, 0x9e3779b1); h = Math.imul(h ^ (h >>> 15), 0x85ebca6b); h ^= h >>> 13;
      const angle = ((h & 0xffff) / 65536) * 6.2832, loin = Math.sqrt((h >>> 16) / 65536) * Math.min(R[c] * 0.1, 7) * (N / 1200);
      const x = Math.min(N - 2, Math.max(1, (X[c] / 65535) * N + Math.cos(angle) * loin)) | 0;
      const y = Math.min(N - 2, Math.max(1, (Y[c] / 65535) * N + Math.sin(angle) * loin)) | 0;
      cases[e] = y * N + x;
    }
  }
  return { semaines, totaux, debuts, combien, commune, cases, X, Y, R, stock, rivage, cote };
}

/** Un flou rapide : trois moyennes glissantes de suite valent presque une cloche de Gauss. */
export function flouter(source, sortie, tampon, cote, rayon) {
  const l = 2 * rayon + 1;
  let a = source, b = tampon;
  for (let passe = 0; passe < 6; passe++) {
    const [pas, saut] = passe % 2 ? [cote, 1] : [1, cote];
    for (let j = 0; j < cote; j++) {
      let somme = 0;
      const d = j * saut;
      for (let i = 0; i < rayon; i++) somme += a[d + i * pas];
      for (let i = 0; i < cote; i++) {
        if (i + rayon < cote) somme += a[d + (i + rayon) * pas];
        b[d + i * pas] = somme / l;
        if (i >= rayon) somme -= a[d + (i - rayon) * pas];
      }
    }
    if (passe === 0) { a = tampon; b = sortie; } else [a, b] = [b, a];
  }
  return sortie;
}

/** L'état du sol à un moment donné. On peut avancer, reculer, ou sauter où l'on veut. */
export class Sol {
  constructor(donnees, { fenetre = 26 } = {}) {
    Object.assign(this, donnees);
    this.fenetre = fenetre;
    const T = N * N;
    this.compte = new Float32Array(T); this.avant = new Float32Array(n * n); this.ici = new Float32Array(n * n);
    this.relief = new Float32Array(T); this.tampon = new Float32Array(T);
    this.lisse = new Float32Array(n * n); this.lisseAvant = new Float32Array(n * n); this.petit = new Float32Array(n * n);
    this.chaleur = new Float32Array(n * n);
    this.bornes = { a: 0, b: 0, a2: 0, b2: 0 };
    // la part de terre dans chaque case : les ondes s'arrêtent au rivage
    this.terre = new Float32Array(T);
    const k = this.cote / N;
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      let s = 0;
      for (let j = 0; j < k; j++) for (let i = 0; i < k; i++) s += this.rivage[(y * k + j) * this.cote + x * k + i] > 128 ? 1 : 0;
      this.terre[y * N + x] = s / (k * k);
    }
    this.temps = 0;
  }

  /** Le rang de la première faillite après un moment, compté en semaines (12,5 = au milieu de la semaine 12). */
  rang(t) {
    if (t <= 0) return 0;
    if (t >= this.semaines) return this.combien;
    const s = Math.floor(t);
    return this.debuts[s] + Math.floor((t - s) * (this.debuts[s + 1] - this.debuts[s]));
  }

  /** Fait glisser une fenêtre [a, b[ jusqu'à [a2, b2[ en n'ajoutant et n'enlevant que ce qui change. */
  glisser(grille, reduire, [a, b], [a2, b2]) {
    const { cases } = this;
    const poser = (de, jusque, signe) => {
      for (let e = de; e < jusque; e++) {
        const c = cases[e];
        grille[reduire ? ((c >> 10) << 6) | ((c & 255) >> 2) : c] += signe;
      }
    };
    if (a2 >= b || b2 <= a) { poser(a, b, -1); poser(a2, b2, 1); return; }
    if (a2 > a) poser(a, a2, -1); else poser(a2, a, 1);
    if (b2 > b) poser(b, b2, 1); else poser(b2, b, -1);
  }

  /** Place le sol à une date, sans faire trembler. */
  aller(t) {
    this.temps = Math.max(0, Math.min(this.semaines, t));
    const f = this.fenetre;
    const [a, b, a2, b2] = [this.rang(this.temps - f), this.rang(this.temps), this.rang(this.temps - AN - f), this.rang(this.temps - AN)];
    const o = this.bornes;
    this.glisser(this.compte, false, [o.a, o.b], [a, b]);
    this.glisser(this.ici, true, [o.a, o.b], [a, b]);
    this.glisser(this.avant, true, [o.a2, o.b2], [a2, b2]);
    this.bornes = { a, b, a2, b2 };
    flouter(this.compte, this.relief, this.tampon, N, 1);
    flouter(this.ici, this.lisse, this.petit, n, 2);
    flouter(this.avant, this.lisseAvant, this.petit, n, 2);
    // plus chaud ou plus froid que l'année d'avant, à la même saison
    for (let i = 0; i < n * n; i++) this.chaleur[i] = Math.log2((this.lisse[i] + 0.6) / (this.lisseAvant[i] + 0.6));
  }

  /** Chaque faillite tombée entre deux dates donne un coup dans le sol. */
  frapper(ondes, t0, t1, force) {
    const [a, b] = [this.rang(t0), this.rang(t1)];
    for (let e = a; e < b; e++) ondes.frapper(this.cases[e], e & 1 ? force : -force);
    return b - a;
  }

  /** Combien de faillites en un an autour d'un point (rayon en cases) ? */
  autour(x, y, rayon) {
    const [a, b] = [this.rang(this.temps - AN), this.rang(this.temps)];
    let s = 0;
    for (let e = a; e < b; e++) {
      const c = this.cases[e], dx = (c & 255) + 0.5 - x, dy = (c >> 8) + 0.5 - y;
      if (dx * dx + dy * dy <= rayon * rayon) s++;
    }
    return s;
  }

  /** Total de toute la France sur les douze mois qui précèdent. */
  total() {
    const fin = Math.min(this.semaines, Math.floor(this.temps));
    let s = 0;
    for (let i = Math.max(0, fin - AN); i < fin; i++) s += this.totaux[i];
    return s;
  }
}
