// Un bâtiment avec son bout de trottoir : toujours le même maillage, étiré par la carte graphique
// selon la largeur, la hauteur et le genre de l'entreprise. Mille copies tiennent en un seul dessin.

export const PIECES = { facade: 0, cote: 1, toit: 2, dessus: 3, corniche: 4, enseigne: 5, store: 6, cheminee: 7, trottoir: 8, mur: 9, pignon: 10, lucarne: 11, lampe: 12 };

/** Chaque sommet : une place de 0 à 1 dans sa pièce (x, y, z), sa normale, et le numéro de la pièce. */
export function maillage({ loin = false } = {}) {
  const s = [];
  const P = PIECES;
  const carre = (piece, n, a, b, c, d) => { for (const p of [a, b, c, a, c, d]) s.push(...p, ...n, piece); };
  const boite = (piece, { dessous = true } = {}) => {
    carre(piece, [0, 0, 1], [0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1]);
    carre(piece, [-1, 0, 0], [0, 0, 0], [0, 0, 1], [0, 1, 1], [0, 1, 0]);
    carre(piece, [1, 0, 0], [1, 0, 1], [1, 0, 0], [1, 1, 0], [1, 1, 1]);
    carre(piece, [0, 1, 0], [0, 1, 1], [1, 1, 1], [1, 1, 0], [0, 1, 0]);
    if (dessous) carre(piece, [0, -1, 0], [0, 0, 0], [1, 0, 0], [1, 0, 1], [0, 0, 1]);
  };
  carre(P.facade, [0, 0, 1], [0, 0, 0], [1, 0, 0], [1, 1, 0], [0, 1, 0]);
  if (loin) {
    // vu de loin, sept faces suffisent : le détail serait plus petit qu'un pixel
    carre(P.toit, [0, 0.8, 0.6], [0, 0, 0], [1, 0, 0], [1, 1, 0], [0, 1, 0]);
    carre(P.dessus, [0, 1, 0], [0, 0, 0], [1, 0, 0], [1, 1, 0], [0, 1, 0]);
    carre(P.store, [0, 0.9, 0.4], [0, 0, 0], [0, 1, 0], [1, 1, 0], [1, 0, 0]);
    carre(P.trottoir, [0, 1, 0], [0, 0, 1], [1, 0, 1], [1, 0, 0], [0, 0, 0]);
    carre(P.mur, [0, 0, 1], [0, 0, 0], [1, 0, 0], [1, 1, 0], [0, 1, 0]);
    for (const x of [0, 1]) carre(P.cote, [x ? 1 : -1, 0, 0], [x, 0, x], [x, 0, 1 - x], [x, 1, 1 - x], [x, 1, x]);
    return new Float32Array(s);
  }
  carre(P.cote, [-1, 0, 0], [0, 0, 1], [0, 0, 0], [0, 1, 0], [0, 1, 1]);
  carre(P.cote, [1, 0, 0], [1, 0, 0], [1, 0, 1], [1, 1, 1], [1, 1, 0]);
  for (const x of [0, 1]) for (const p of [[x, 0, 0], [x, 0, 1], [x, 1, 0.5]]) s.push(...p, x ? 1 : -1, 0, 0, P.pignon);
  carre(P.toit, [0, 0.8, 0.6], [0, 0, 0], [1, 0, 0], [1, 1, 0], [0, 1, 0]);
  carre(P.dessus, [0, 1, 0], [0, 0, 0], [1, 0, 0], [1, 1, 0], [0, 1, 0]);
  boite(P.corniche);
  boite(P.enseigne);
  // le store : la toile, sa retombée, ses deux joues
  carre(P.store, [0, 0.9, 0.4], [0, 0, 0], [0, 1, 0], [1, 1, 0], [1, 0, 0]);
  carre(P.store, [0, 0, 1], [0, 1, 1], [1, 1, 1], [1, 1, 0], [0, 1, 0]);
  boite(P.cheminee, { dessous: false });
  carre(P.trottoir, [0, 1, 0], [0, 0, 1], [1, 0, 1], [1, 0, 0], [0, 0, 0]);
  carre(P.mur, [0, 0, 1], [0, 0, 0], [1, 0, 0], [1, 1, 0], [0, 1, 0]);
  for (const k of [0, 1]) {
    // deux lucarnes : le devant et le petit toit
    const c = (x, y, z) => [x + k * 2, y, z];
    carre(P.lucarne, [0, 0, 1], c(0, 0, 1), c(1, 0, 1), c(1, 1, 1), c(0, 1, 1));
    carre(P.lucarne, [0, 1, 0.1], c(0, 1, 1), c(1, 1, 1), c(1, 1, 0), c(0, 1, 0));
    carre(P.lucarne, [-1, 0, 0], c(0, 0, 0), c(0, 0, 1), c(0, 1, 1), c(0, 1, 0));
    carre(P.lucarne, [1, 0, 0], c(1, 0, 1), c(1, 0, 0), c(1, 1, 0), c(1, 1, 1));
  }
  return new Float32Array(s);
}
