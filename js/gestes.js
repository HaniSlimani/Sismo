// La molette et le pavé tactile envoient des dizaines de petits mouvements par geste, et le pavé continue sur sa lancée.
// Ici, on les compte comme on les a faits : un geste, un pas.

export class Gestes {
  /** `seuil` : la distance qui fait un geste. `repos` : le silence qui en sépare deux. `pause` : le temps de voir l'écran où l'on arrive. */
  constructor({ seuil = 14, repos = 150, pause = 460 } = {}) { Object.assign(this, { seuil, repos, pause, vu: -1e9, sens: 0, total: 0, depart: null, libre: 0, creux: 0, relance: false, trace: [] }); }

  /** Un mouvement de `delta` pixels à l'instant `t` (en millisecondes) : -1, 0 ou 1 pas. `cran` : il vient d'une molette à crans, où chaque cran est voulu. */
  lire(delta, t, cran = false) {
    const force = Math.abs(delta), sens = Math.sign(delta); if (!force) return 0;
    if (t - this.vu > this.repos || sens !== this.sens) Object.assign(this, { sens, total: 0, depart: null, trace: [] });
    this.vu = t; this.total += force; this.trace = this.trace.filter(([u]) => u > t - 260); this.trace.push([t, force]);
    if (this.depart === null) return this.total < this.seuil || t < this.libre ? 0 : this.partir(t, force);
    // au début, les doigts prennent de la vitesse ; ensuite la lancée s'éteint, et si la force remonte d'un coup, c'est un autre geste
    if (t - this.depart > 120 && force > this.creux * 2 + 12) { this.relance = true; this.creux = force; }
    this.creux = t - this.depart > 120 ? Math.min(this.creux, force) : force;
    return t >= this.libre && (cran || this.relance || this.pousse(t)) ? this.partir(t, force) : 0;
  }
  /** Sur sa lancée, un pavé ralentit toujours. S'il garde sa force pendant un quart de seconde, c'est que les doigts poussent encore. */
  pousse(t) {
    const [avant, apres] = [this.trace.filter(([u]) => u <= t - 130), this.trace.filter(([u]) => u > t - 130)].map((l) => l.reduce((s, [, f]) => s + f, 0) / (l.length || 1));
    return this.total > 170 && (avant + apres) * this.trace.length > 200 && apres > avant * 0.94;
  }
  partir(t, force) { Object.assign(this, { depart: t, libre: t + this.pause, total: 0, creux: force, relance: false, trace: [] }); return this.sens; }
}
