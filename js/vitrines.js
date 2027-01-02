// Ce qu'on voit derrière les vitres, une image par genre d'entreprise, en ombres chinoises devant la lumière.
// Et les enseignes : le nom de chaque métier, peint une fois pour toutes.

export const FAMILLES = ["resto", "bar", "pain", "boutique", "salon", "garage", "chantier", "bureau", "immo", "hotel", "route", "entrepot", "usine", "atelier", "sante", "sport", "ferme", "holding", "energie", "vide"];
export const TUILE = [256, 160], COLONNES = 4, RANGS = 5;

const N = "#000";
const dessins = {
  resto(c) {
    for (const x of [58, 150, 226]) { c.fillRect(x - 1, 0, 2, 26); c.beginPath(); c.moveTo(x - 15, 40); c.lineTo(x + 15, 40); c.lineTo(x + 6, 26); c.lineTo(x - 6, 26); c.fill(); }
    for (const x of [58, 186]) { c.fillRect(x - 34, 104, 68, 5); c.fillRect(x - 3, 108, 6, 44); personne(c, x - 40, 104, 0.92); personne(c, x + 40, 104, 0.92); c.fillRect(x - 12, 92, 3, 12); c.fillRect(x + 10, 94, 3, 10); }
    c.fillRect(0, 152, 256, 8);
  },
  bar(c) {
    c.fillRect(0, 34, 256, 3); c.fillRect(0, 66, 256, 3);
    for (let i = 0; i < 22; i++) for (const [y, d] of [[34, 0], [66, 5]]) { const h = 13 + ((i * 7 + d) % 9); c.fillRect(8 + i * 11.4, y - h, 5, h); c.fillRect(9.4 + i * 11.4, y - h - 5, 2.2, 5); }
    c.fillRect(0, 100, 256, 60); for (const x of [44, 104, 206]) { c.clearRect(x - 9, 118, 18, 42); c.fillRect(x - 10, 116, 20, 4); c.fillRect(x - 1.5, 118, 3, 42); }
    personne(c, 104, 92, 1); personne(c, 206, 94, 0.95);
  },
  pain(c) {
    for (const y of [40, 78]) { c.fillRect(0, y, 256, 4); for (let i = 0; i < 17; i++) { c.save(); c.translate(10 + i * 15.2, y - 2); c.rotate(0.22); rond(c, -4, -30, 8, 32, 4); c.restore(); } }
    c.fillRect(0, 116, 256, 44); for (let i = 0; i < 9; i++) { c.beginPath(); c.ellipse(20 + i * 27, 112, 11, 8, 0, 0, 7); c.fill(); }
    personne(c, 208, 100, 0.95);
  },
  boutique(c) {
    c.fillRect(14, 34, 104, 3); for (let i = 0; i < 9; i++) { const x = 18 + i * 11.4; c.beginPath(); c.moveTo(x, 40); c.lineTo(x + 9, 40); c.lineTo(x + 10.5, 96 - (i % 3) * 8); c.lineTo(x - 1.5, 96 - (i % 3) * 8); c.fill(); }
    c.fillRect(14, 34, 3, 120); c.fillRect(115, 34, 3, 120);
    for (const [x, robe] of [[158, 1], [214, 0]]) { c.beginPath(); c.arc(x, 38, 8, 0, 7); c.fill(); c.beginPath(); c.moveTo(x - 13, 52); c.lineTo(x + 13, 52); c.lineTo(x + 8, 88); c.lineTo(x + (robe ? 22 : 11), 128); c.lineTo(x - (robe ? 22 : 11), 128); c.lineTo(x - 8, 88); c.fill(); c.fillRect(x - 2, 128, 4, 24); c.fillRect(x - 13, 150, 26, 4); }
    c.fillRect(0, 154, 256, 6);
  },
  salon(c) {
    for (const x of [62, 186]) {
      c.lineWidth = 5; c.beginPath(); c.arc(x, 56, 29, 0, 7); c.stroke(); c.fillRect(x - 44, 96, 88, 4);
      c.fillRect(x - 18, 112, 36, 20); c.fillRect(x - 3, 130, 6, 20); c.fillRect(x - 16, 148, 32, 5); c.beginPath(); c.arc(x, 78, 11, 0, 7); c.fill(); c.fillRect(x - 15, 90, 30, 26);
    }
    personne(c, 124, 98, 1.12); c.fillRect(0, 153, 256, 7);
  },
  garage(c) {
    voiture(c, 26, 122, 1.35); c.fillRect(0, 150, 256, 10); c.fillRect(214, 26, 6, 126); c.fillRect(232, 26, 6, 126); c.fillRect(206, 60, 40, 5);
    for (let i = 0; i < 5; i++) c.fillRect(18 + i * 15, 18, 4, 14 + (i % 3) * 8); c.fillRect(12, 16, 78, 3); personne(c, 192, 104, 1.05);
  },
  chantier(c) {
    c.save(); c.translate(56, 150); c.rotate(-0.13); for (const x of [0, 26]) c.fillRect(x, -140, 4, 140); for (let i = 0; i < 9; i++) c.fillRect(0, -132 + i * 15, 30, 3.4); c.restore();
    c.fillRect(108, 44, 138, 4); for (const [x, w, h] of [[114, 16, 20], [134, 16, 20], [160, 24, 16], [190, 14, 24], [210, 26, 18]]) c.fillRect(x, 44 - h, w, h);
    c.fillRect(120, 104, 118, 6); c.fillRect(126, 108, 6, 44); c.fillRect(226, 108, 6, 44); for (const x of [136, 162]) { c.beginPath(); c.moveTo(x, 84); c.lineTo(x + 20, 84); c.lineTo(x + 17, 104); c.lineTo(x + 3, 104); c.fill(); }
    c.beginPath(); c.arc(206, 104, 13, Math.PI, 0); c.fill(); c.fillRect(189, 101, 34, 4); personne(c, 92, 104, 1.05); c.fillRect(0, 152, 256, 8);
  },
  bureau(c) {
    for (const x of [64, 186]) { c.fillRect(x - 48, 104, 96, 5); c.fillRect(x - 44, 108, 4, 44); c.fillRect(x + 40, 108, 4, 44); rond(c, x - 6, 74, 38, 24, 2); c.fillRect(x + 11, 97, 4, 8); }
    personne(c, 36, 104, 1); personne(c, 160, 104, 1); c.fillRect(124, 0, 2, 18); c.beginPath(); c.moveTo(108, 32); c.lineTo(142, 32); c.lineTo(132, 18); c.lineTo(118, 18); c.fill();
    c.fillRect(216, 22, 30, 40); c.fillRect(0, 152, 256, 8);
  },
  immo(c) {
    for (let j = 0; j < 3; j++) for (let i = 0; i < 6; i++) { const x = 14 + i * 40, y = 14 + j * 44; c.fillRect(x, y, 30, 34); c.clearRect(x + 3, y + 3, 24, 15); c.clearRect(x + 3, y + 22, 24, 2); c.clearRect(x + 3, y + 27, 15, 2); }
    for (let i = 0; i < 6; i++) c.fillRect(28.5 + i * 40, 0, 1.4, 150); c.fillRect(0, 150, 256, 10);
  },
  hotel(c) {
    c.fillRect(20, 96, 130, 64); c.fillRect(14, 92, 142, 6); personne(c, 86, 86, 1.02); for (let j = 0; j < 3; j++) for (let i = 0; i < 7; i++) c.fillRect(24 + i * 18, 18 + j * 15, 7, 9);
    c.beginPath(); c.moveTo(196, 58); c.lineTo(236, 58); c.lineTo(227, 32); c.lineTo(205, 32); c.fill(); c.fillRect(214, 58, 4, 88); c.fillRect(202, 146, 28, 6); c.fillRect(124, 80, 4, 12); c.beginPath(); c.arc(126, 76, 9, 0, 7); c.fill();
  },
  route(c) {
    c.beginPath(); c.moveTo(18, 128); c.lineTo(18, 56); c.lineTo(136, 56); c.lineTo(136, 74); c.lineTo(166, 74); c.lineTo(188, 98); c.lineTo(192, 128); c.fill(); c.clearRect(144, 81, 18, 15);
    for (const x of [52, 156]) { c.beginPath(); c.arc(x, 130, 15, 0, 7); c.fill(); } c.fillRect(0, 146, 256, 14); c.fillRect(206, 112, 34, 34); c.fillRect(212, 82, 26, 28);
  },
  entrepot(c) {
    for (const y of [48, 96, 148]) c.fillRect(0, y, 256, 5); for (const x of [2, 84, 168, 250]) c.fillRect(x, 0, 4, 160);
    let g = 3; for (const y of [48, 96, 148]) for (let x = 10; x < 244;) { g = (g * 16807) % 2147483647; const w = 14 + (g % 18), h = 14 + (g % 23); c.fillRect(x, y - h, w, h); x += w + 3 + (g % 7); }
  },
  usine(c) {
    for (const [x, w, h] of [[14, 46, 96], [70, 36, 78]]) { rond(c, x, 150 - h, w, h, 12); c.fillRect(x + w / 2 - 3, 0, 6, 150 - h); } c.fillRect(104, 30, 152, 7); c.fillRect(150, 34, 7, 60); rond(c, 124, 92, 112, 58, 5); for (let i = 0; i < 3; i++) { c.clearRect(136 + i * 32, 104, 16, 10); }
    personne(c, 244, 104, 1); c.fillRect(0, 150, 256, 10);
  },
  atelier(c) {
    c.fillRect(20, 100, 180, 8); c.fillRect(28, 106, 8, 46); c.fillRect(184, 106, 8, 46); c.fillRect(20, 24, 150, 3); for (let i = 0; i < 9; i++) { const x = 28 + i * 16; c.fillRect(x, 26, 4, 14 + (i * 5) % 22); if (i % 2) c.fillRect(x - 4, 26 + 14 + (i * 5) % 22, 12, 7); }
    c.fillRect(60, 82, 34, 18); c.fillRect(74, 72, 40, 7); personne(c, 148, 96, 1.08); c.fillRect(222, 0, 2, 30); c.beginPath(); c.moveTo(206, 46); c.lineTo(240, 46); c.lineTo(230, 30); c.lineTo(216, 30); c.fill(); c.fillRect(0, 152, 256, 8);
  },
  sante(c) {
    c.fillRect(38, 40, 60, 18); c.fillRect(59, 19, 18, 60); for (const y of [44, 84]) { c.fillRect(126, y, 124, 4); for (let i = 0; i < 10; i++) c.fillRect(130 + i * 12, y - 12 - (i * 5) % 12, 8, 12 + (i * 5) % 12); }
    c.fillRect(110, 112, 146, 48); personne(c, 186, 102, 1.02); c.fillRect(0, 153, 256, 7);
  },
  sport(c) {
    for (const x of [16, 72]) { c.fillRect(x, 78, 6, 40); c.fillRect(x + 7, 70, 7, 56); c.fillRect(x + 14, 95, 20, 5); c.fillRect(x + 34, 70, 7, 56); c.fillRect(x + 42, 78, 6, 40); } c.fillRect(10, 126, 118, 5); c.fillRect(20, 130, 5, 24); c.fillRect(112, 130, 5, 24);
    c.fillRect(158, 138, 80, 8); c.fillRect(226, 74, 5, 68); c.fillRect(208, 74, 22, 5); personne(c, 186, 100, 1.18); c.fillRect(0, 154, 256, 6);
  },
  ferme(c) {
    for (const [x, h] of [[30, 66], [88, 90], [150, 58], [214, 84]]) { c.beginPath(); c.moveTo(x - 14, 122); c.lineTo(x + 14, 122); c.lineTo(x + 10, 150); c.lineTo(x - 10, 150); c.fill(); for (let i = -3; i <= 3; i++) { c.save(); c.translate(x, 122); c.rotate(i * 0.27); c.beginPath(); c.ellipse(0, -h / 2, 5.5, h / 2, 0, 0, 7); c.fill(); c.restore(); } }
    c.fillRect(0, 150, 256, 10); c.fillRect(0, 20, 256, 3); for (let i = 0; i < 6; i++) { c.beginPath(); c.arc(24 + i * 42, 30, 11, 0, 7); c.fill(); }
  },
  holding(c) {
    for (let y = 4; y < 128; y += 9) c.fillRect(0, y, 256, 5.4); c.fillRect(126, 0, 4, 160); c.fillRect(0, 138, 256, 22);
  },
  energie(c) {
    for (const x of [18, 138]) { c.save(); c.translate(x, 116); c.transform(1, 0, -0.22, 1, 18, 0); c.fillRect(0, -78, 96, 78); for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) c.clearRect(3 + i * 23.5, -75 + j * 25.5, 20, 22); c.restore(); c.fillRect(x + 48, 116, 5, 34); }
    c.fillRect(0, 150, 256, 10);
  },
  vide(c) { c.fillRect(0, 150, 256, 10); c.fillRect(150, 100, 60, 50); c.fillRect(60, 122, 40, 28); },
};

function rond(c, x, y, l, h, r) { c.beginPath(); c.roundRect(x, y, l, h, r); c.fill(); }
/** Quelqu'un, vu de loin : une tête, des épaules. y est la hauteur de la taille. */
function personne(c, x, y, k = 1) {
  c.beginPath(); c.arc(x, y - 40 * k, 8.5 * k, 0, 7); c.fill();
  c.beginPath(); c.moveTo(x - 14 * k, y + 2); c.quadraticCurveTo(x - 15 * k, y - 29 * k, x, y - 30 * k); c.quadraticCurveTo(x + 15 * k, y - 29 * k, x + 14 * k, y + 2); c.fill();
  c.fillRect(x - 11 * k, y, 22 * k, 160 - y);
}
function voiture(c, x, y, k) {
  c.save(); c.translate(x, y); c.scale(k, k);
  c.beginPath(); c.moveTo(0, 14); c.lineTo(0, -6); c.quadraticCurveTo(12, -12, 28, -14); c.lineTo(44, -34); c.lineTo(88, -34); c.lineTo(106, -12); c.quadraticCurveTo(122, -8, 122, 2); c.lineTo(122, 14); c.fill();
  c.clearRect(47, -29, 17, 13); c.clearRect(68, -29, 17, 13); for (const r of [26, 98]) { c.beginPath(); c.arc(r, 14, 11, 0, 7); c.fill(); }
  c.restore();
}

export function peindreVitrines() {
  const toile = Object.assign(document.createElement("canvas"), { width: TUILE[0] * COLONNES, height: TUILE[1] * RANGS });
  const c = toile.getContext("2d");
  const une = Object.assign(document.createElement("canvas"), { width: TUILE[0], height: TUILE[1] }), d = une.getContext("2d");
  c.fillStyle = "#fff"; c.fillRect(0, 0, toile.width, toile.height);
  FAMILLES.forEach((nom, i) => {
    d.clearRect(0, 0, ...TUILE); d.fillStyle = d.strokeStyle = N; dessins[nom](d);
    c.drawImage(une, (i % COLONNES) * TUILE[0], Math.floor(i / COLONNES) * TUILE[1]);
  });
  return toile;
}

/** Peint un nom dans sa case, en le serrant ou en l'élargissant pour remplir l'enseigne. */
export function repeindre(toile, nom, i, [l, h], colonnes) {
  const c = toile.getContext("2d"), x = (i % colonnes) * l, y = Math.floor(i / colonnes) * h, texte = nom.toUpperCase();
  c.fillStyle = "#000"; c.fillRect(x, y, l, h); c.fillStyle = "#fff"; c.textAlign = "center"; c.textBaseline = "middle";
  for (const [largeur, graisse] of [["expanded", 500], ["semi-expanded", 500], ["normal", 550], ["semi-condensed", 600], ["condensed", 600]]) {
    c.font = `${graisse} ${h * 0.66}px "Mona Sans"`; c.fontStretch = largeur;
    if (c.measureText(texte).width < l * 0.94) break;
  }
  const k = Math.min(1, (l * 0.95) / c.measureText(texte).width);
  // le premier point de la case dit, en gris, quelle part de la largeur le nom occupe
  const part = Math.ceil((c.measureText(texte).width * k / l) * 255);
  c.save(); c.translate(x + l / 2, y + h * 0.53); c.scale(k, Math.max(k, 0.82)); c.fillText(texte, 0, 0); c.restore();
  c.fillStyle = `rgb(${part} ${part} ${part})`; c.fillRect(x, y, 1, 1);
}

/** Toutes les enseignes de la page, une par case. */
export function peindreEnseignes(noms, [l, h], colonnes) {
  const toile = Object.assign(document.createElement("canvas"), { width: l * colonnes, height: h * Math.max(1, Math.ceil(noms.length / colonnes)) });
  const c = toile.getContext("2d", { willReadFrequently: true }); c.fillStyle = "#000"; c.fillRect(0, 0, toile.width, toile.height);
  noms.forEach((nom, i) => repeindre(toile, nom, i, [l, h], colonnes));
  return toile;
}
