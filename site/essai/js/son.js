// Le son du sol. Rien n'est enregistré : tout est fabriqué à partir des mêmes faillites que l'image.
// Un grondement qui suit la secousse, des coups sourds placés d'ouest en est, et l'aiguille qui gratte.

export class Son {
  constructor() { this.allume = false; this.dernier = 0; }

  allumer() {
    if (!this.c) this.construire();
    this.c.resume();
    this.allume = true;
    this.sortie.gain.setTargetAtTime(0.75, this.c.currentTime, 0.25);
  }

  eteindre() {
    this.allume = false;
    if (!this.c) return;
    this.sortie.gain.setTargetAtTime(0, this.c.currentTime, 0.12);
    setTimeout(() => { if (!this.allume) this.c.suspend(); }, 700);
  }

  construire() {
    const c = this.c = new (window.AudioContext || window.webkitAudioContext)();
    this.sortie = c.createGain(); this.sortie.gain.value = 0;
    const serre = c.createDynamicsCompressor();
    serre.threshold.value = -16; serre.ratio.value = 6; serre.attack.value = 0.004; serre.release.value = 0.2;
    this.sortie.connect(serre).connect(c.destination);

    // deux bruits en boucle : brun pour le grondement, blanc pour l'aiguille
    const bruit = (brun) => {
      const b = c.createBuffer(1, c.sampleRate * 4, c.sampleRate), d = b.getChannelData(0);
      let v = 0;
      for (let i = 0; i < d.length; i++) { const w = Math.random() * 2 - 1; if (brun) { v = (v + 0.02 * w) / 1.02; d[i] = v * 3.5; } else d[i] = w; }
      const s = c.createBufferSource(); s.buffer = b; s.loop = true; s.start();
      return s;
    };
    const filtre = (type, f, q = 0.7) => { const x = c.createBiquadFilter(); x.type = type; x.frequency.value = f; x.Q.value = q; return x; };
    this.grave = filtre("lowpass", 90); this.fond = c.createGain(); this.fond.gain.value = 0;
    const brun = bruit(true);
    brun.connect(this.grave).connect(this.fond);
    // un téléphone ne rend pas les graves : on ajoute le même grondement une octave et demie plus haut
    this.medium = filtre("bandpass", 380, 0.8); const part = c.createGain(); part.gain.value = 2.2;
    brun.connect(this.medium).connect(part).connect(this.fond);
    this.fond.connect(this.sortie);
    this.sec = c.createBuffer(1, c.sampleRate * 0.05, c.sampleRate);
    const d = this.sec.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.exp(-i / (c.sampleRate * 0.009));
    this.pointe = filtre("bandpass", 3200, 1.1); this.gratte = c.createGain(); this.gratte.gain.value = 0;
    bruit(false).connect(this.pointe).connect(this.gratte).connect(this.sortie);
  }

  /** Appelé à chaque image : la force de la secousse (0 à 1) et la vitesse de l'aiguille (0 à 1). */
  suivre(secousse, aiguille) {
    if (!this.allume) return;
    const t = this.c.currentTime;
    this.fond.gain.setTargetAtTime(Math.min(1.4, secousse * 1.5), t, 0.08);
    this.grave.frequency.setTargetAtTime(55 + 130 * Math.min(1, secousse), t, 0.1); this.medium.frequency.setTargetAtTime(260 + 260 * Math.min(1, secousse), t, 0.1);
    this.gratte.gain.setTargetAtTime(Math.min(0.09, aiguille * 0.09), t, 0.03);
    this.pointe.frequency.setTargetAtTime(2200 + 2600 * aiguille, t, 0.04);
  }

  /** Un coup sourd. ou : -1 à l'ouest, 1 à l'est. */
  frapper(ou, force) {
    if (!this.allume) return;
    const c = this.c, t = c.currentTime;
    if (t - this.dernier < 0.055) return;
    this.dernier = t;
    const o = c.createOscillator(), g = c.createGain(), p = c.createStereoPanner?.() ?? c.createGain();
    if (p.pan) p.pan.value = Math.max(-0.9, Math.min(0.9, ou));
    const haut = 78 + Math.random() * 40, fort = 0.05 + force * 0.5;
    o.frequency.setValueAtTime(haut, t); o.frequency.exponentialRampToValueAtTime(haut * 0.42, t + 0.22);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(fort, t + 0.006); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.34);
    o.connect(g).connect(p).connect(this.sortie);
    // le bruit sec du choc, celui qu'on entend même sur un petit haut-parleur
    const k = c.createBufferSource(), kf = c.createBiquadFilter(), kg = c.createGain();
    k.buffer = this.sec; kf.type = "bandpass"; kf.frequency.value = 500 + Math.random() * 700; kf.Q.value = 1.4; kg.gain.value = fort * 1.1;
    k.connect(kf).connect(kg).connect(p); k.start(t);
    o.start(t); o.stop(t + 0.36);
  }
}
