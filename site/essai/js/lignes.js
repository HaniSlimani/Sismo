// Dessine le sol en lignes, comme une aiguille qui gratte du papier noirci à la fumée.
// Chaque ligne est un ruban plus un rideau noir dessous : le rideau cache ce qu'il y a derrière.

import { N } from "./ondes.js";

const COMMUN = `#version 300 es
precision highp float; precision highp sampler2D;
uniform mat4 vue; uniform vec2 ecran, bande, etendue, grille, grilleC; uniform float colonnes, rangees, pince, vague;
uniform sampler2D relief, ondes, chaleur;
// lecture douce : quatre lectures bien placées valent seize voisins
float lisse(sampler2D t, vec2 p, vec2 cote) {
  p = p * cote - .5; vec2 f = fract(p), e = floor(p);
  vec2 g0 = (1. - f) * (1. - f) * (1. - f) / 6., g1 = (4. - 6. * f * f + 3. * f * f * f) / 6., g3 = f * f * f / 6., g2 = 1. - g0 - g1 - g3;
  vec2 s0 = g0 + g1, s1 = g2 + g3, a = (e - .5 + g1 / s0 + .5) / cote, b = (e + 1.5 + g3 / s1 + .5) / cote;
  return (texture(t, a).r * s0.x + texture(t, vec2(b.x, a.y)).r * s1.x) * s0.y + (texture(t, vec2(a.x, b.y)).r * s0.x + texture(t, b).r * s1.x) * s1.y;
}
float onde(vec2 p) { p = p * ${N}. - .5; vec2 f = fract(p), e = floor(p); f = f * f * (3. - 2. * f); return texture(ondes, (e + f + .5) / ${N}.).r; }
vec3 lieu(vec2 p) { return vec3((p.x - .5) * 2., lisse(relief, p, grille) * pince + onde(p) * vague, (p.y - .5) * 2.); }
`;

// la distance au rivage, rangée en racine : positive à terre, négative en mer
const COTE = `float cote(float x) { x = (x * 255. - 128.) / 7.3; return x * abs(x); }`;

// le papier noirci, le même partout : les rideaux doivent se confondre avec lui
const SUIE = `
uniform vec3 fond, suie; uniform float echelle, hauteur, defile;
float alea(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float bruit(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(alea(i), alea(i + vec2(1, 0)), f.x), mix(alea(i + vec2(0, 1)), alea(i + vec2(1, 1)), f.x), f.y); }
vec3 papier() {
  vec2 p = vec2(gl_FragCoord.x, hauteur - gl_FragCoord.y) / echelle + vec2(0., defile);
  // la flamme a laissé des nuages de suie, étirés dans le sens où tourne le tambour
  float nuage = bruit(p * vec2(.0016, .0042)) * .6 + bruit(p * vec2(.005, .013) + 9.) * .3 + bruit(p * vec2(.02, .05) + 31.) * .1;
  return mix(fond, suie, smoothstep(.3, .9, nuage)) + (bruit(p * vec2(.35, 1.4)) - .5) * .007;
}`;

const RUBAN = `${COMMUN}
uniform float epaisseur, foyer, flou; uniform vec3 soleil;
out vec2 place; out float travers, demi, doux, agite, chaud, haut, loin, jour; flat out float rangee;
void main() {
  float c = float(gl_VertexID >> 1), bord = float(gl_VertexID & 1) * 2. - 1.;
  rangee = float(gl_InstanceID);
  float du = 1. / (colonnes - 1.);
  du *= etendue.y - etendue.x;
  vec2 p = vec2(etendue.x + c * du, mix(bande.x, bande.y, rangee / (rangees - 1.)));
  vec3 O = lieu(p - vec2(du, 0.)), P = lieu(p), E = lieu(p + vec2(du, 0.)), S = lieu(p + vec2(0., du));
  vec4 a = vue * vec4(O, 1.), m = vue * vec4(P, 1.), b = vue * vec4(E, 1.);
  vec2 d = (b.xy / b.w - a.xy / a.w) * ecran;
  d = length(d) > 1e-4 ? normalize(d) : vec2(1., 0.);
  // un soleil rasant, à l'ouest : comme sur une gravure, la lumière épaissit le trait
  vec3 normale = normalize(cross(S - P, E - O));
  jour = max(dot(normale, soleil), 0.) / max(soleil.y, .001);
  haut = P.y; agite = abs(onde(p)) * vague * 13.;
  float cercle = min(abs(m.w - foyer) * flou, 7.);
  demi = epaisseur * (.72 + .42 * clamp(jour - .55, 0., 1.6) + .3 * smoothstep(0., .3, haut)) * .5;
  doux = .55 + cercle;
  float large = demi + doux + .5;
  m.xy += vec2(-d.y, d.x) * bord * large * 2. / ecran * m.w;
  gl_Position = m;
  place = p; travers = bord * large; loin = m.w;
  chaud = lisse(chaleur, p, grilleC);
}`;

const ENCRE = `#version 300 es
precision highp float; precision highp sampler2D;
uniform sampler2D rivage; uniform vec3 repos, braise, tison, calme, blanc; uniform float lever, rangees, eclat, etale, fuseau; uniform vec2 brume; uniform vec4 vise;
in vec2 place; in float travers, demi, doux, agite, chaud, haut, loin, jour; flat in float rangee; out vec4 couleur;
float alea(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
${COTE}
float grain(float x, float r) { float i = floor(x), f = fract(x); f = f * f * (3. - 2. * f); return mix(alea(vec2(i, r)), alea(vec2(i + 1., r)), f); }
void main() {
  float terre = cote(texture(rivage, place).r) + etale;
  float a = (1. - smoothstep(demi - .15, demi + doux, abs(travers))) * smoothstep(-.25, .35, terre);
  // l'aiguille n'appuie pas partout pareil
  a *= (.74 + .26 * grain(place.x * 260., rangee)) * (.82 + .18 * grain(place.x * 24., rangee + 77.));
  // chaque ligne se trace d'ouest en est, l'une après l'autre
  a *= smoothstep(0., .015, lever * 1.4 - rangee / rangees * .4 - place.x);
  // gris quand ça se calme, blanc quand rien ne change, braise quand ça s'aggrave
  float froid = smoothstep(-.04, -.85, chaud), feu = smoothstep(.1, .72, chaud);
  float force = clamp(.1 + .42 * jour + .78 * smoothstep(0., .2, haut) + min(agite, 1.) * .8, 0., 2.);
  vec3 t = mix(repos, calme, froid) * force;
  vec3 incandescent = mix(mix(tison, braise, smoothstep(.2, .85, force)), blanc, smoothstep(.95, 1.9, force) * .75) * (.55 + .55 * force);
  t = mix(t, incandescent, feu);
  t = mix(t, blanc * force, smoothstep(.5, 1.4, agite) * .5);
  // l'endroit qu'on montre du doigt
  float rond = length((place - vise.xy) * vec2(1., 1.)) / max(vise.z, 1e-4);
  t += blanc * vise.w * (.5 * (1. - smoothstep(.0, 1., rond)) + .9 * exp(-pow((rond - 1.) * 9., 2.)));
  // autour d'une seule vie, la nappe s'enfonce dans le noir
  float pres = (place.y - .5) / fuseau;
  a *= eclat * mix(1., .45, smoothstep(brume.x, brume.y, loin)) * exp(-pres * pres);
  t = t / (1. + max(vec3(0.), t - .8) * .7);
  couleur = vec4(t, a * min(1., (demi * 2. + .7) / (demi * 2. + doux)));
}`;

const RIDEAU = `${COMMUN}
out float bas; out vec2 place; out float haut, agite, chaud;
void main() {
  float c = float(gl_VertexID >> 1), pied = float(gl_VertexID & 1);
  vec2 p = vec2(mix(etendue.x, etendue.y, c / (colonnes - 1.)), mix(bande.x, bande.y, float(gl_InstanceID) / (rangees - 1.)));
  vec3 l = lieu(p); haut = l.y; agite = abs(onde(p)) * vague * 13.; chaud = lisse(chaleur, p, grilleC);
  l.y = mix(l.y, min(l.y, 0.) - .03, pied);
  bas = haut - l.y; place = p;
  gl_Position = vue * vec4(l, 1.);
}`;

const NOIR = `#version 300 es
precision highp float; precision highp sampler2D;
uniform sampler2D rivage; uniform vec3 repos, braise; uniform float voile, lever, eclat, etale, fuseau;
in float bas, haut, agite, chaud; in vec2 place; out vec4 couleur;
${COTE}
${SUIE}
void main() {
  float terre = cote(texture(rivage, place).r) + etale;
  if (terre < -.2) discard;
  // sous la ligne, un voile clair qui s'éteint vite : le relief prend du volume
  float pres = (place.y - .5) / fuseau;
  float v = exp(-bas * 22. - pres * pres) * voile * eclat * (.12 + smoothstep(.02, .32, haut) + agite * .5) * smoothstep(0., .1, lever * 1.4 - place.x - place.y * .4) * smoothstep(-.2, 1.5, terre);
  couleur = vec4(papier() + mix(repos, braise, smoothstep(.1, .7, chaud)) * v, 1.);
}`;

const PAPIER_S = `#version 300 es
void main() { vec2 p = vec2(gl_VertexID == 1 ? 3. : -1., gl_VertexID == 2 ? 3. : -1.); gl_Position = vec4(p, 0.9999, 1.); }`;
const PAPIER = `#version 300 es
precision highp float; out vec4 couleur;
${SUIE}
void main() { couleur = vec4(papier(), 1.); }`;

const hexa = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);

export class Lignes {
  constructor(toile, { rivage, cote }) {
    this.toile = toile;
    const g = this.g = toile.getContext("webgl2", { antialias: false, alpha: false, powerPreference: "high-performance" });
    if (!g) throw new Error("WebGL2 absent");
    this.programmes = { papier: this.compiler(PAPIER_S, PAPIER), rideau: this.compiler(RIDEAU, NOIR), ruban: this.compiler(RUBAN, ENCRE) };
    this.vide = g.createVertexArray();
    this.textures = { relief: this.texture(), ondes: this.texture(), chaleur: this.texture(), rivage: this.texture() };
    g.pixelStorei(g.UNPACK_ALIGNMENT, 1);
    g.bindTexture(g.TEXTURE_2D, this.textures.rivage);
    g.texImage2D(g.TEXTURE_2D, 0, g.R8, cote, cote, 0, g.RED, g.UNSIGNED_BYTE, rivage);
    this.reglages = { colonnes: 420, rangees: 190, bande: [0.052, 0.995], etendue: [0, 1], fuseau: 40, defile: 0, grille: [N, N], grilleC: [64, 64], pince: 1, vague: 0.012, etale: 0, epaisseur: 1.25, foyer: 3, flou: 0, voile: 0.16, lever: 1, eclat: 1, brume: [2.4, 4.6], soleil: [-0.72, 0.5, 0.48], vise: [0, 0, 0.02, 0] };
    this.couleurs = { fond: "#0b0908", suie: "#191411", repos: "#ece4d8", braise: "#ff6b35", tison: "#a32a14", calme: "#6d6965", blanc: "#fff8ec" };
  }

  compiler(sommets, points) {
    const g = this.g, p = g.createProgram();
    for (const [type, source] of [[g.VERTEX_SHADER, sommets], [g.FRAGMENT_SHADER, points]]) {
      const s = g.createShader(type);
      g.shaderSource(s, source); g.compileShader(s);
      if (!g.getShaderParameter(s, g.COMPILE_STATUS)) throw new Error(g.getShaderInfoLog(s));
      g.attachShader(p, s);
    }
    g.linkProgram(p);
    if (!g.getProgramParameter(p, g.LINK_STATUS)) throw new Error(g.getProgramInfoLog(p));
    const u = {};
    for (let i = 0; i < g.getProgramParameter(p, g.ACTIVE_UNIFORMS); i++) { const { name } = g.getActiveUniform(p, i); u[name] = g.getUniformLocation(p, name); }
    return { p, u };
  }

  texture() {
    const g = this.g, t = g.createTexture();
    g.bindTexture(g.TEXTURE_2D, t);
    for (const [k, v] of [[g.TEXTURE_MIN_FILTER, g.LINEAR], [g.TEXTURE_MAG_FILTER, g.LINEAR], [g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE], [g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE]]) g.texParameteri(g.TEXTURE_2D, k, v);
    return t;
  }

  /** Envoie une grille de nombres à la carte graphique. */
  poser(nom, grille, [l, h]) {
    const { g } = this;
    g.bindTexture(g.TEXTURE_2D, this.textures[nom]);
    g.texImage2D(g.TEXTURE_2D, 0, g.R16F, l, h, 0, g.RED, g.FLOAT, grille);
    if (nom === "relief") this.reglages.grille = [l, h]; if (nom === "chaleur") this.reglages.grilleC = [l, h];
  }

  mesurer(l, h, dpr) {
    this.dpr = dpr;
    const [L, H] = [Math.round(l * dpr), Math.round(h * dpr)];
    if (this.toile.width !== L || this.toile.height !== H) { this.toile.width = L; this.toile.height = H; }
  }

  dessiner(vue) {
    const { g, toile, reglages: r } = this, [L, H] = [toile.width, toile.height];
    g.viewport(0, 0, L, H);
    g.bindVertexArray(this.vide);
    g.clearDepth(1); g.clear(g.DEPTH_BUFFER_BIT);
    const c = Object.fromEntries(Object.entries(this.couleurs).map(([k, v]) => [k, hexa(v)]));
    const valeurs = { ...r, ...c, vue, ecran: [L, H], hauteur: H, echelle: this.dpr, epaisseur: r.epaisseur * this.dpr, flou: r.flou * this.dpr };
    const prendre = ({ p, u }) => {
      g.useProgram(p);
      ["relief", "ondes", "chaleur", "rivage"].forEach((nom, i) => { if (u[nom] == null) return; g.activeTexture(g.TEXTURE0 + i); g.bindTexture(g.TEXTURE_2D, this.textures[nom]); g.uniform1i(u[nom], i); });
      for (const [nom, v] of Object.entries(valeurs)) {
        if (u[nom] == null) continue;
        if (nom === "vue") g.uniformMatrix4fv(u[nom], false, v);
        else if (v.length === 4) g.uniform4fv(u[nom], v); else if (v.length === 3) g.uniform3fv(u[nom], v); else if (v.length === 2) g.uniform2fv(u[nom], v); else g.uniform1f(u[nom], v);
      }
    };
    g.disable(g.BLEND); g.depthMask(false); g.disable(g.DEPTH_TEST);
    prendre(this.programmes.papier); g.drawArrays(g.TRIANGLES, 0, 3);
    g.enable(g.DEPTH_TEST); g.depthFunc(g.LEQUAL); g.depthMask(true); g.enable(g.POLYGON_OFFSET_FILL); g.polygonOffset(2, 8);
    prendre(this.programmes.rideau); g.drawArraysInstanced(g.TRIANGLE_STRIP, 0, r.colonnes * 2, r.rangees);
    g.disable(g.POLYGON_OFFSET_FILL); g.depthMask(false); g.enable(g.BLEND); g.blendFuncSeparate(g.SRC_ALPHA, g.ONE_MINUS_SRC_ALPHA, g.ONE, g.ONE);
    prendre(this.programmes.ruban); g.drawArraysInstanced(g.TRIANGLE_STRIP, 0, r.colonnes * 2, r.rangees);
    g.depthMask(true);
  }
}
