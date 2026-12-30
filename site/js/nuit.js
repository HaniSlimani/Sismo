// Le moteur : il tient la carte graphique, dessine la nuit et rend l'image. Il ne sait rien des entreprises.

import { multiplier, perspective, regarder } from "./calcul.js";
import { maillage } from "./bloc.js";
import * as S from "./shaders.js";

const PLACES = ["placeA", "placeB", "corps", "genre", "etat", "etat2"];

export class Nuit {
  constructor(canevas, { reflets = true } = {}) {
    const gl = canevas.getContext("webgl2", { antialias: false, alpha: false, powerPreference: "high-performance", preserveDrawingBuffer: false });
    if (!gl) throw new Error("pas de carte graphique");
    Object.assign(this, { gl, canevas, reflets, temps: 0, expose: 1.05, fondu: 1, eclat: 1, forceHalo: 0.17, hauteurPhare: 7, ombre: [1, 0.5, 0, 0], cote: [0.5, 0], brume: [0.0075, 0.011, 0.026], loin: [60, 130], horizon: -0.12, terrasse: 1.5, bassin: null, colline: [0, 0.5, 0, 0] });
    this.leger = !!gl.getExtension("EXT_color_buffer_float"); this.flottant = this.leger || !!gl.getExtension("EXT_color_buffer_half_float");
    gl.getExtension("OES_texture_float_linear");
    const p = (a, b) => this.programme(a, b);
    this.p = { bloc: p(S.BLOC_SOMMET, S.BLOC_FRAGMENT), ombre: p(S.OMBRE_SOMMET, S.OMBRE_FRAGMENT), phare: p(S.PHARE_SOMMET, S.PHARE_FRAGMENT), ciel: p(S.PLEIN_SOMMET, S.CIEL_FRAGMENT), eau: p(S.EAU_SOMMET, S.EAU_FRAGMENT), reduire: p(S.PLEIN_SOMMET, S.REDUIRE), agrandir: p(S.PLEIN_SOMMET, S.AGRANDIR), finir: p(S.PLEIN_SOMMET, S.FINIR) };
    // deux maillages dans le même tampon : le bâtiment complet, puis sa version vue de loin
    const [pres, loin] = [maillage(), maillage({ loin: true })], m = new Float32Array(pres.length + loin.length); m.set(pres); m.set(loin, pres.length);
    this.pres = [0, pres.length / 7]; this.vusDeLoin = [pres.length / 7, loin.length / 7];
    this.mailles = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, this.mailles); gl.bufferData(gl.ARRAY_BUFFER, m, gl.STATIC_DRAW);
    this.vide = gl.createVertexArray(); this.groupes = []; this.cibles = null; this.textures = {};
  }

  programme(sommet, fragment) {
    const { gl } = this, p = gl.createProgram();
    for (const [sorte, texte] of [[gl.VERTEX_SHADER, sommet], [gl.FRAGMENT_SHADER, fragment]]) {
      const s = gl.createShader(sorte); gl.shaderSource(s, texte); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(`${gl.getShaderInfoLog(s)}\n${texte.split("\n").slice(0, 3).join("\n")}`);
      gl.attachShader(p, s);
    }
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
    const u = {}; for (let i = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS) - 1; i >= 0; i--) { const { name } = gl.getActiveUniform(p, i); u[name] = gl.getUniformLocation(p, name); }
    return { p, u };
  }

  /** Une image peinte dans un canevas devient une texture, avec ses versions réduites pour le lointain. */
  texture(nom, toile) {
    const { gl } = this, t = this.textures[nom] ?? gl.createTexture(); this.textures[nom] = t;
    gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, gl.RED, gl.UNSIGNED_BYTE, toile); gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return t;
  }

  /** Un groupe de n bâtiments : leurs places, leurs corps, et leur état qui change à chaque image. */
  groupe(n) {
    const { gl } = this, g = { n, marche: 0, visible: true, sale: new Set(PLACES), tampons: {}, vao: gl.createVertexArray(), rayons: gl.createVertexArray() };
    for (const nom of PLACES) { g[nom] = new Float32Array(n * 4); g.tampons[nom] = gl.createBuffer(); }
    const brancher = (vao, mailles) => {
      gl.bindVertexArray(vao);
      if (mailles) { gl.bindBuffer(gl.ARRAY_BUFFER, this.mailles); [[0, 3, 0], [1, 3, 12], [2, 1, 24]].forEach(([i, k, o]) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, k, gl.FLOAT, false, 28, o); }); }
      PLACES.forEach((nom, i) => {
        gl.bindBuffer(gl.ARRAY_BUFFER, g.tampons[nom]); gl.bufferData(gl.ARRAY_BUFFER, g[nom].byteLength, gl.DYNAMIC_DRAW);
        gl.enableVertexAttribArray(i + 3); gl.vertexAttribPointer(i + 3, 4, gl.FLOAT, false, 0, 0); gl.vertexAttribDivisor(i + 3, 1);
      });
    };
    brancher(g.vao, true); brancher(g.rayons, false); gl.bindVertexArray(null); this.groupes.push(g);
    return g;
  }

  tailler(l, h) {
    const { gl } = this; [l, h] = [Math.max(2, Math.round(l)), Math.max(2, Math.round(h))];
    if (this.cibles && this.l === l && this.h === h) return;
    Object.assign(this, { l, h }); this.canevas.width = l; this.canevas.height = h;
    if (this.cibles) for (const c of [this.cibles.net, ...this.cibles.flous]) { gl.deleteTexture(c.t); gl.deleteFramebuffer(c.f); }
    const cible = (a, b) => {
      const t = gl.createTexture(), f = gl.createFramebuffer(); gl.bindTexture(gl.TEXTURE_2D, t);
      if (this.leger) gl.texImage2D(gl.TEXTURE_2D, 0, gl.R11F_G11F_B10F, a, b, 0, gl.RGB, gl.HALF_FLOAT, null); else if (this.flottant) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, a, b, 0, gl.RGBA, gl.HALF_FLOAT, null); else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, a, b, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
      gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
      return { t, f, l: a, h: b };
    };
    const flous = []; for (let i = 1; i <= 6; i++) { const [a, b] = [l >> i, h >> i]; if (Math.min(a, b) < 4) break; flous.push(cible(a, b)); }
    this.cibles = { net: cible(l, h), flous };
    // la scène se dessine avec quatre points par pixel, pour des bords propres
    this.lisse ??= { f: gl.createFramebuffer(), c: gl.createRenderbuffer(), d: gl.createRenderbuffer() };
    const format = this.leger ? gl.R11F_G11F_B10F : this.flottant ? gl.RGBA16F : gl.RGBA8, points = this.points ?? Math.min(4, Math.max(0, ...(gl.getInternalformatParameter(gl.RENDERBUFFER, format, gl.SAMPLES) ?? [0])));
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.lisse.f);
    for (const [r, quoi, ou] of [[this.lisse.c, format, gl.COLOR_ATTACHMENT0], [this.lisse.d, gl.DEPTH_COMPONENT24, gl.DEPTH_ATTACHMENT]]) {
      gl.bindRenderbuffer(gl.RENDERBUFFER, r); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, points, quoi, l, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, ou, gl.RENDERBUFFER, r);
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }

  /** Pose l'œil : d'où il regarde, vers quoi, avec quel angle, et de combien l'image glisse dans l'écran. */
  poser({ oeil, cible, angle, glisse = [0, 0], recul = 99 }) {
    this.recul = recul;
    this.oeil = oeil; const v = regarder(oeil, cible);
    this.vue = multiplier(perspective(angle, this.l / this.h, 0.15, 900, glisse), v); this.droite = [v[0], v[4], v[8]];
  }

  dessiner() {
    const { gl, p, cibles, vue } = this;
    const poser = (pr, valeurs) => {
      gl.useProgram(pr.p);
      const tous = { vue, oeil: this.oeil, temps: this.temps, brume: this.brume, loin: this.loin, ...valeurs };
      for (const [nom, v] of Object.entries(tous)) {
        const o = pr.u[nom]; if (o == null) continue;
        if (typeof v === "number") gl.uniform1f(o, v); else if (v instanceof Float32Array && v.length === 16) gl.uniformMatrix4fv(o, false, v); else gl[`uniform${v.length}fv`](o, v);
      }
    };
    const lire = (pr, nom, texture, rang) => { gl.activeTexture(gl.TEXTURE0 + rang); gl.bindTexture(gl.TEXTURE_2D, texture); gl.uniform1i(pr.u[nom], rang); };
    const plein = () => { gl.bindVertexArray(this.vide); gl.drawArrays(gl.TRIANGLES, 0, 3); };

    for (const g of this.groupes) { for (const nom of g.sale) { gl.bindBuffer(gl.ARRAY_BUFFER, g.tampons[nom]); gl.bufferSubData(gl.ARRAY_BUFFER, 0, g[nom]); } g.sale.clear(); }

    gl.bindFramebuffer(gl.FRAMEBUFFER, this.lisse.f); gl.viewport(0, 0, this.l, this.h);
    gl.disable(gl.BLEND); gl.depthMask(true); gl.enable(gl.DEPTH_TEST); gl.clear(gl.DEPTH_BUFFER_BIT);
    gl.depthFunc(gl.LEQUAL);
    poser(p.bloc, { planche: this.planche, reflets: this.reflets ? 1 : 0, terrasse: this.terrasse });
    lire(p.bloc, "vitrines", this.textures.vitrines, 0); lire(p.bloc, "enseignes", this.textures.enseignes, 1);
    for (const g of this.groupes) if (g.visible && !g.ombres) {
      const [debut, combien] = this.recul > 34 && g.n > 200 ? this.vusDeLoin : this.pres;
      gl.uniform1f(p.bloc.u.lointain, debut ? 1 : 0); gl.uniform1f(p.bloc.u.marche, g.marche); gl.bindVertexArray(g.vao); gl.drawArraysInstanced(gl.TRIANGLES, debut, combien, g.n);
    }
    poser(p.ombre, {}); for (const g of this.groupes) if (g.visible && g.ombres) { gl.bindVertexArray(g.rayons); gl.drawArraysInstanced(gl.TRIANGLES, 0, 24, g.n); }
    if (this.bassin) { poser(p.eau, { bassin: this.bassin, colline: this.colline }); lire(p.eau, "image", cibles.flous[0].t, 0); gl.bindVertexArray(this.vide); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); }
    gl.depthMask(false); poser(p.ciel, { inverse: inverser(vue), horizon: this.horizon }); plein();
    gl.depthMask(false); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
    poser(p.phare, { hauteur: this.hauteurPhare, droite: this.droite, eclat: this.eclat });
    for (const g of this.groupes) if (g.visible && g.phares) { gl.uniform1f(p.phare.u.marche, g.marche); gl.bindVertexArray(g.rayons); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, g.n); }
    gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST);

    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, this.lisse.f); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, cibles.net.f);
    gl.blitFramebuffer(0, 0, this.l, this.h, 0, 0, this.l, this.h, gl.COLOR_BUFFER_BIT, gl.NEAREST);

    let avant = cibles.net;
    cibles.flous.forEach((c, i) => { gl.bindFramebuffer(gl.FRAMEBUFFER, c.f); gl.viewport(0, 0, c.l, c.h); poser(p.reduire, { pas: [0.5 / c.l, 0.5 / c.h], seuil: i === 1 ? 0.62 : 0 }); lire(p.reduire, "image", avant.t, 0); plein(); avant = c; });
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
    for (let i = cibles.flous.length - 1; i > 1; i--) { const [de, vers] = [cibles.flous[i], cibles.flous[i - 1]]; gl.bindFramebuffer(gl.FRAMEBUFFER, vers.f); gl.viewport(0, 0, vers.l, vers.h); poser(p.agrandir, { pas: [0.5 / de.l, 0.5 / de.h], force: 0.92 }); lire(p.agrandir, "image", de.t, 0); plein(); }
    gl.disable(gl.BLEND);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, this.l, this.h);
    poser(p.finir, { expose: this.expose, fondu: this.fondu, taille: [this.l, this.h], ombre: this.ombre, cote: this.cote, forceHalo: this.forceHalo }); lire(p.finir, "image", cibles.net.t, 0); lire(p.finir, "halo", cibles.flous[1].t, 1); plein();
    gl.bindVertexArray(null);
  }
}

function inverser(m) {
  const r = new Float32Array(16), [a, b, c, d, e, f, g, h, i, j, k, l, n, o, p, q] = m;
  const s0 = a * f - b * e, s1 = a * g - c * e, s2 = a * h - d * e, s3 = b * g - c * f, s4 = b * h - d * f, s5 = c * h - d * g;
  const c5 = k * q - l * p, c4 = j * q - l * o, c3 = j * p - k * o, c2 = i * q - l * n, c1 = i * p - k * n, c0 = i * o - j * n;
  const t = 1 / (s0 * c5 - s1 * c4 + s2 * c3 + s3 * c2 - s4 * c1 + s5 * c0);
  r.set([f * c5 - g * c4 + h * c3, -b * c5 + c * c4 - d * c3, o * s5 - p * s4 + q * s3, -j * s5 + k * s4 - l * s3, -e * c5 + g * c2 - h * c1, a * c5 - c * c2 + d * c1, -n * s5 + p * s2 - q * s1, i * s5 - k * s2 + l * s1, e * c4 - f * c2 + h * c0, -a * c4 + b * c2 - d * c0, n * s4 - o * s2 + q * s0, -i * s4 + j * s2 - l * s0, -e * c3 + f * c1 - g * c0, a * c3 - b * c1 + c * c0, -n * s3 + o * s1 - p * s0, i * s3 - j * s1 + k * s0]);
  return r.map((x) => x * t);
}
