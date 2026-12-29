// Les ondes : une nappe de 256 x 256 cases où chaque choc se propage de proche en proche.

export const N = 256;

export class Ondes {
  constructor() {
    const T = N * N;
    this.u = new Float32Array(T); this.v = new Float32Array(T);
    this.partout = this.lister(new Float32Array(T).fill(1));
    this.energie = 0;
    this.sur(this.partout);
  }

  /** Les cases où l'onde peut passer, et avec quelle force. */
  lister(terre) {
    const cases = [];
    for (let y = 1; y < N - 1; y++) for (let x = 1; x < N - 1; x++) if (terre[y * N + x] > 0) cases.push(y * N + x);
    return { cases: Int32Array.from(cases), terre };
  }

  sur(terrain) { this.terrain = terrain; }

  /** Un choc, étalé sur neuf cases. Un coup vers le haut, un coup vers le bas : le sol tremble, il ne gonfle pas. */
  frapper(c, f) {
    const { v } = this;
    v[c] += f * 0.5;
    v[c - 1] += f * 0.25; v[c + 1] += f * 0.25; v[c - N] += f * 0.25; v[c + N] += f * 0.25;
    v[c - N - 1] += f * 0.125; v[c - N + 1] += f * 0.125; v[c + N - 1] += f * 0.125; v[c + N + 1] += f * 0.125;
  }

  frapperEn(x, y, f) { this.frapper(Math.max(1, Math.min(N - 2, Math.floor(y * N))) * N + Math.max(1, Math.min(N - 2, Math.floor(x * N))), f); }

  avancer(pas = 1, celerite = 0.3, perte = 0.975, rappel = 0.004) {
    const { u, v, terrain: { cases, terre } } = this, k = cases.length;
    let energie = 0;
    for (let p = 0; p < pas; p++) {
      for (let j = 0; j < k; j++) { const i = cases[j], ici = u[i]; v[i] = (v[i] + celerite * (u[i - 1] + u[i + 1] + u[i - N] + u[i + N] - 4 * ici) - rappel * ici) * perte; }
      energie = 0;
      for (let j = 0; j < k; j++) { const i = cases[j], x = (u[i] + v[i]) * terre[i]; u[i] = x; energie += x * x; }
    }
    if (pas) this.energie = Math.sqrt(energie / (N * N));
  }

  calmer() { this.u.fill(0); this.v.fill(0); this.energie = 0; }
}
