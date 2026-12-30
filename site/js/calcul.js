// Un peu de géométrie : matrices 4 x 4, rangées par colonnes comme les attend la carte graphique.

export const borner = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
export const melanger = (a, b, t) => a + (b - a) * t;
export const adoucir = (x) => { const t = borner(x); return t * t * (3 - 2 * t); };
/** Rapproche une valeur de son but, à la même vitesse quel que soit le nombre d'images par seconde. */
export const rejoindre = (a, b, vitesse, dt) => melanger(b, a, Math.exp(-vitesse * dt));

export function multiplier(a, b) {
  const r = new Float32Array(16);
  for (let c = 0; c < 4; c++) for (let l = 0; l < 4; l++) r[c * 4 + l] = a[l] * b[c * 4] + a[4 + l] * b[c * 4 + 1] + a[8 + l] * b[c * 4 + 2] + a[12 + l] * b[c * 4 + 3];
  return r;
}

export function perspective(angle, rapport, pres, loin, decalage = [0, 0]) {
  const f = 1 / Math.tan(angle / 2), r = new Float32Array(16);
  r[0] = f / rapport; r[5] = f; r[10] = (loin + pres) / (pres - loin); r[11] = -1; r[14] = (2 * loin * pres) / (pres - loin);
  // glisse l'image dans l'écran sans changer la perspective
  r[8] = -decalage[0]; r[9] = -decalage[1];
  return r;
}

const moins = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const croix = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const point = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const unite = (a) => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };

export function regarder(oeil, cible, haut = [0, 1, 0]) {
  const z = unite(moins(oeil, cible)), x = unite(croix(haut, z)), y = croix(z, x);
  return new Float32Array([x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -point(x, oeil), -point(y, oeil), -point(z, oeil), 1]);
}

/** Où tombe un point du monde dans l'écran ? [x, y de 0 à 1, distance] */
export function projeter(m, [x, y, z]) {
  const w = m[3] * x + m[7] * y + m[11] * z + m[15];
  return [((m[0] * x + m[4] * y + m[8] * z + m[12]) / w) * 0.5 + 0.5, 0.5 - ((m[1] * x + m[5] * y + m[9] * z + m[13]) / w) * 0.5, w];
}
