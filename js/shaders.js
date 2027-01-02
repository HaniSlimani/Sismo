// Les programmes de la carte graphique : les bâtiments, les faisceaux, l'eau, le ciel et le halo des lumières.

const TETE = `#version 300 es
precision highp float;
precision highp int;
`;

/** Les façades se dessinent à la même échelle partout : une unité, c'est à peu près trois mètres. */
const COMMUN = `
uniform mat4 vue; uniform vec3 oeil; uniform float temps; uniform vec3 brume; uniform vec2 loin;
const float RUE = 1.45, FOND = 1.3, REZ = 1.24;
float hasard(float n) { return fract(sin(n * 91.3458) * 47453.5453); }
float hasard2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
`;

export const BLOC_SOMMET = `${TETE}${COMMUN}
layout(location=0) in vec3 c; layout(location=1) in vec3 n; layout(location=2) in float piece;
layout(location=3) in vec4 placeA; layout(location=4) in vec4 placeB;
layout(location=5) in vec4 corps;   // largeur, hauteur, hauteur du toit, grain
layout(location=6) in vec4 genre;   // famille, enseigne, sorte de bâtiment, store
layout(location=7) in vec4 etat;    // rideau, rouge, phare, voile
layout(location=8) in vec4 etat2;   // éteint, choisi, envol, libre
uniform float marche; uniform float terrasse;
out vec3 local; out vec3 monde; out vec3 normale; flat out float v_piece; flat out vec4 v_corps; flat out vec4 v_genre; flat out vec4 v_etat; flat out vec4 v_etat2; flat out float v_tour;
void main() {
  float l = corps.x * etat2.w, h = corps.y, t = corps.z, g = corps.w; int q = int(piece + 0.5);
  float hangar = step(0.5, genre.z) * step(genre.z, 1.5), tour3 = step(2.5, genre.z);
  vec3 p = vec3((c.x - 0.5) * l, 0.0, 0.0), m = n;
  float faite = hangar > 0.5 ? 0.5 : 0.34;      // un hangar a deux pentes, un immeuble un toit cassé
  if (q == 0) p.yz = vec2(c.y * h, 0.0);
  else if (q == 1) p.yz = vec2(c.y * h, (c.z - 1.0) * FOND);
  else if (q == 10) p.yz = c.y > 0.5 ? vec2(h + t, -FOND * faite) : vec2(h, (c.z - 1.0) * FOND);
  else if (q == 2) { p.x *= 1.0 + 0.05 / l; p.yz = mix(vec2(h - 0.02, 0.07), vec2(h + t, -FOND * faite), c.y); m = normalize(vec3(0.0, FOND * faite + 0.07, t)); }
  else if (q == 3) { p.yz = mix(vec2(h + t, -FOND * faite), vec2(h + t * (hangar > 0.5 ? 0.0 : 0.86), -FOND), c.y); m = hangar > 0.5 ? normalize(vec3(0.0, FOND * 0.5, -t)) : vec3(0.0, 1.0, 0.0); }
  else if (q == 4) { p.x *= 1.0 + 0.04 / l; p.yz = vec2(h - 0.075 + c.y * 0.075, -0.02 + c.z * 0.1); if (hangar > 0.5) p.yz = vec2(h - 0.03 + c.y * 0.03, c.z * 0.05); }
  else if (q == 5) { float bord = hangar > 0.5 ? 0.24 * l : 0.07; p.x = (c.x - 0.5) * (l - 2.0 * bord); p.yz = vec2(REZ - 0.25 + c.y * 0.21, -0.01 + c.z * 0.065); if (hangar > 0.5) p.yz = vec2(REZ - 0.02 + c.y * 0.22, c.z * 0.05); }
  else if (q == 6) { if (genre.w < 0.5) p = vec3(0.0, -90.0, 0.0); else { p.x = (c.x - 0.5) * (l - 0.2); p.yz = mix(vec2(REZ - 0.265, 0.03), vec2(REZ - 0.42, 0.42), c.y); p.y -= c.z * 0.075; if (n.z < 0.9) m = normalize(vec3(0.0, 0.39, 0.155)); } }
  else if (q == 7) { float x0 = (hasard(g + 3.1) - 0.5) * (l - 0.5); p.x = x0 + (c.x - 0.5) * 0.26; p.yz = vec2(h + t * 0.4 + c.y * (t * 0.6 + 0.2), -FOND * 0.62 + c.z * 0.17); if (hangar > 0.5 || hasard(g + 8.0) < 0.35) p.y = -90.0; }
  else if (q == 8) p.yz = vec2(0.0, c.z * RUE);
  else if (q == 9) p.yz = vec2((c.y - 1.0) * (terrasse + 1.2), RUE);
  else if (q == 11) {
    float rang = floor(c.x / 2.0 + 0.01), u = c.x - rang * 2.0; float cx = (rang < 0.5 ? -1.0 : 1.0) * l * 0.23;
    if (hangar > 0.5 || t < 0.4 || hasard(g + 5.0) < 0.3) p.y = -90.0;
    else { p.x = cx + (u - 0.5) * 0.3; p.yz = vec2(h + 0.05 + c.y * t * 0.66, mix(-FOND * faite, 0.0, c.z)); if (c.y > 0.5 && c.z < 0.5) p.y += 0.05; }
  }
  if (tour3 > 0.5 && (q == 5 || q == 6 || q == 7 || q == 11 || q == 10)) p.y = -90.0;
  // d'un plan à l'autre, les bâtiments se soulèvent chacun à son tour et se reposent
  float depart = hasard(g + 1.7) * 0.45, k = clamp((marche - depart) / 0.55, 0.0, 1.0); k = k * k * (3.0 - 2.0 * k);
  vec3 base = mix(placeA.xyz, placeB.xyz, k); float d = distance(placeA.xyz, placeB.xyz);
  base.y += sin(k * 3.14159) * (1.5 + d * 0.16) + etat2.z;
  float a = mix(placeA.w, placeB.w, k), co = cos(a), si = sin(a);
  mat3 tour = mat3(co, 0.0, -si, 0.0, 1.0, 0.0, si, 0.0, co);
  local = p; monde = base + tour * p; normale = tour * m; v_piece = piece; v_corps = vec4(l, corps.yzw); v_genre = genre; v_etat = etat; v_etat2 = etat2; v_tour = a;
  gl_Position = vue * vec4(monde, 1.0);
}`;

export const BLOC_FRAGMENT = `${TETE}${COMMUN}
uniform sampler2D vitrines, enseignes; uniform vec4 planche; // colonnes et rangs des enseignes, largeur et hauteur d'une case
uniform float reflets, lointain;
in vec3 local; in vec3 monde; in vec3 normale; flat in float v_piece; flat in vec4 v_corps; flat in vec4 v_genre; flat in vec4 v_etat; flat in vec4 v_etat2; flat in float v_tour;
out vec4 sortie;

const vec3 LUMIERES[20] = vec3[20](vec3(1.0,.62,.27), vec3(1.0,.55,.22), vec3(1.0,.66,.30), vec3(1.0,.74,.44), vec3(1.0,.80,.70), vec3(.70,.86,1.0), vec3(1.0,.68,.34), vec3(1.0,.80,.56), vec3(1.0,.78,.50), vec3(1.0,.60,.28), vec3(.80,.90,1.0), vec3(.76,.88,1.0), vec3(.72,.86,1.0), vec3(1.0,.70,.40), vec3(.55,1.0,.72), vec3(.80,.70,1.0), vec3(1.0,.74,.42), vec3(1.0,.72,.46), vec3(.78,.93,1.0), vec3(1.0,.70,.40));
const vec3 BOIS[12] = vec3[12](vec3(.030,.115,.085), vec3(.045,.050,.165), vec3(.035,.06,.14), vec3(.035,.035,.04), vec3(.05,.13,.16), vec3(.30,.19,.045), vec3(.36,.33,.27), vec3(.075,.085,.10), vec3(.08,.12,.05), vec3(.20,.135,.06), vec3(.14,.16,.19), vec3(.03,.09,.13));
const vec3 MURS[8] = vec3[8](vec3(.62,.55,.45), vec3(.55,.53,.50), vec3(.60,.46,.29), vec3(.50,.29,.21), vec3(.46,.50,.45), vec3(.45,.49,.55), vec3(.68,.65,.60), vec3(.38,.36,.36));

/** Un trait de largeur l centré sur zéro, adouci par la taille du pixel. */
float trait(float x, float l, float f) { return 1.0 - smoothstep(l - f, l + f, abs(x)); }
/** 1 dans le rectangle, 0 dehors. */
float cadre(vec2 q, vec2 a, vec2 b, float f) { vec2 r = smoothstep(a - f, a + f, q) * (1.0 - smoothstep(b - f, b + f, q)); return r.x * r.y; }
/** Des bandes régulières qui se fondent en gris quand elles deviennent plus fines que le pixel. */
float bandes(float x, float pas, float plein, float f) { float u = abs(fract(x / pas) - 0.5) * 2.0, g = f / pas * 2.0; return mix(smoothstep(1.0 - plein - g, 1.0 - plein + g, u), plein, smoothstep(0.35, 1.1, g)); }

/** Ce qu'on voit derrière la vitre : une vraie pièce, avec ses murs, son plafond, ses lampes et deux rangées d'ombres. */
float ombres(vec2 q, vec2 a, vec2 b, float fam, float g, float f) {
  vec2 taille = b - a, u = clamp((q - a) / taille, 0.0, 1.0); float etire = taille.x / 1.30;
  u.x = etire > 1.0 ? fract(u.x * min(etire, 1.6) + g * 0.37) : u.x * 0.90 + 0.05;
  if (hasard(g + 21.0) > 0.5) u.x = 1.0 - u.x;
  float rang = floor(fam / 4.0), col = fam - rang * 4.0;
  vec2 tuile = vec2((col + clamp(u.x, 0.012, 0.988)) / 4.0, (rang + 1.0 - clamp(u.y, 0.012, 0.988)) / 5.0);
  return textureLod(vitrines, tuile, max(0.0, log2(max(f, 1e-4) * 205.0))).r;
}
vec3 dedans(vec2 q, vec3 d, vec2 a, vec2 b, float fam, float g, float f, bool hangar) {
  vec3 c = LUMIERES[int(fam)];
  float loinDe = smoothstep(0.014, 0.050, f);                        // de loin, une seule lueur suffit
  vec2 uv = (q - a) / (b - a); float creux = (uv.x - 0.5) * (uv.x - 0.5) * 2.2;
  vec3 plat = c * c * mix(0.62, 1.05, hasard(g + 2.0)) * (0.42 + 0.75 * smoothstep(0.05, 0.85, uv.y)) * (1.0 - creux) * vec3(1.0, 1.06, 1.1);
  if (loinDe > 0.995) return plat;
  float P = hangar ? 1.5 : 0.95, plaf = b.y + 0.05;
  vec3 v = vec3(abs(d.x) < 1e-3 ? 1e-3 : d.x, abs(d.y) < 1e-3 ? 1e-3 : d.y, min(d.z, -0.10));
  float tz = -P / v.z, tx = ((v.x > 0.0 ? b.x : a.x) - q.x) / v.x, ty = ((v.y > 0.0 ? plaf : 0.0) - q.y) / v.y, s = min(tz, min(tx, ty));
  vec3 p = vec3(q, 0.0) + v * s;
  // des lampes en ligne, au plafond
  float zl = -P * 0.5, yl = plaf - (hangar ? 0.05 : 0.15), pas = hangar ? 0.8 : 0.46;
  float dl = length(vec2(p.y - yl, p.z - zl)), eclaire = 0.20 / (0.10 + dl * dl) * 0.62;
  float choix = hasard(g + 22.0);
  vec3 mur = hangar ? vec3(0.55, 0.60, 0.66) : choix < 0.35 ? vec3(0.80, 0.68, 0.52) : choix < 0.55 ? vec3(0.62, 0.36, 0.24) : choix < 0.75 ? vec3(0.42, 0.52, 0.44) : vec3(0.85, 0.80, 0.72);
  vec3 r;
  if (s == tz) { r = mur * (0.80 + 0.2 * bandes(p.x, 0.31, 0.93, f * 3.0)); }
  else if (s == tx) r = mur * 0.72;
  else if (v.y > 0.0) { vec2 o = vec2((fract((p.x - a.x) / pas) - 0.5) * pas, p.z - zl); r = mur * 0.55 + 5.5 * exp(-dot(o, o) / 0.0065); }
  else r = vec3(0.46, 0.33, 0.22) * (0.75 + 0.25 * bandes(p.x, 0.12, 0.9, f * 3.0));
  r *= c * eclaire;
  // les abat-jour, vus à travers la vitre
  if (!hangar) { float tl = -zl / -v.z; vec2 l = q + v.xy * tl; vec2 o = vec2((fract((l.x - a.x) / pas) - 0.5) * pas, l.y - yl); if (l.x > a.x && l.x < b.x) r += c * 3.4 * exp(-dot(o, o) / 0.0016) + c * 0.40 * exp(-dot(o, o) / 0.022); }
  float o2 = ombres(q + v.xy * (0.62 / -v.z), a, b, fam, g + 5.5, f + 0.006), o1 = ombres(q + v.xy * (0.24 / -v.z), a, b, fam, g, f);
  r *= mix(0.42, 1.0, o2); r = mix(c * 0.030 + vec3(0.004, 0.004, 0.007), r, o1);
  return mix(r * 1.25 * (0.90 + 0.2 * hasard(g + 2.0)), plat, loinDe);
}

/** Toute la façade, vue de face ou dans un reflet. f est la taille du flou. */
vec3 facade(vec2 q, vec3 d, float f) {
  float l = v_corps.x, h = v_corps.y, g = v_corps.w, fam = v_genre.x, sorte = v_genre.z;
  float rideau = v_etat.x, rouge = v_etat.y, eteint = v_etat2.x, choisi = v_etat2.y;
  int ib = int(floor(hasard(g + 11.0) * 12.0)), im = int(floor(hasard(g + 12.0) * 8.0));
  vec3 bois = BOIS[ib], mur = MURS[im];
  bool hangar = sorte > 0.5 && sorte < 1.5, bureau = sorte > 1.5;
  float allume = (1.0 - eteint), force = (hangar ? 0.78 : 1.28) * (1.0 + 0.6 * choisi);
  vec3 c = LUMIERES[int(fam)];
  vec3 nuit = vec3(0.030, 0.043, 0.082);

  if (sorte > 2.5) {
    // une tour qui compte : deux ou quatre fenêtres par étage, on allume le nombre demandé
    float n = sorte > 3.5 ? 4.0 : 2.0; vec2 cel = vec2((q.x / l + 0.5) * n, q.y / v_genre.w), id = floor(cel), p = (fract(cel) - 0.5) * vec2(l / n, v_genre.w);
    float rangF = id.y * n + id.x, vitre = cadre(p, vec2(-l * 0.36 / n, -0.34 * v_genre.w), vec2(l * 0.36 / n, 0.34 * v_genre.w), f), lu = smoothstep(rangF, rangF + 1.0, v_genre.y * v_etat.y);
    vec3 beton = vec3(0.21, 0.225, 0.26) * (vec3(0.030, 0.043, 0.082) * 0.95 + mix(vec3(1.0, 0.05, 0.03), vec3(0.3, 0.5, 1.0), v_etat.z) * 0.05 * v_etat.y);
    vec3 lampeF = mix(vec3(0.012, 0.018, 0.036), mix(vec3(1.0, 0.075, 0.045), vec3(0.17, 0.40, 1.0), v_etat.z) * (0.85 + 0.35 * hasard2(id + g) + 0.7 * choisi), lu);
    return mix(beton, lampeF, vitre * step((id.y + 1.0) * v_genre.w, h + 0.02));
  }
  // le mur, éclairé par la nuit, par la vitrine d'en bas et, s'il y a lieu, par le rouge
  float ouvert = 1.0 - smoothstep(0.05, 0.95, rideau);
  float montee = exp(-max(q.y - REZ, 0.0) * 1.9);
  vec3 chaud = mix(c, vec3(1.0, 0.72, 0.42), 0.45) * (0.17 * montee * allume * mix(0.12, 1.0, ouvert));
  vec3 alerte = vec3(1.0, 0.045, 0.03) * rouge;
  vec3 lumiere = nuit * (0.72 + 0.35 * smoothstep(REZ, h, q.y)) + chaud + alerte * 0.55 * montee;
  vec3 peau = mur; 
  if (hangar) { peau = mix(vec3(0.33, 0.37, 0.42), vec3(0.46, 0.46, 0.45), hasard(g + 14.0)) * (0.78 + 0.3 * bandes(q.x, 0.085, 0.5, f)); }
  else { peau *= 0.93 + 0.12 * hasard2(floor(q * vec2(9.0, 17.0))) * (1.0 - smoothstep(0.02, 0.07, f)); if (im == 3) peau *= 0.8 + 0.25 * (1.0 - bandes(q.y, 0.06, 0.25, f)); }
  vec3 r = peau * lumiere;

  // les étages : des fenêtres sombres, quelques-unes encore éclairées
  if (!hangar && q.y > REZ) {
    float n = max(2.0, floor(l / 0.62)), etage = max(1.0, floor((h - REZ) / 0.70 + 0.2)), he = (h - REZ) / etage;
    vec2 cel = vec2((q.x / l + 0.5) * n, (q.y - REZ) / he), id = floor(cel), p = (fract(cel) - vec2(0.5, 0.5)) * vec2(l / n, he);
    float lf = bureau ? 0.23 : 0.125, hf = he * 0.33;
    float vitre = cadre(p, vec2(-lf, -hf), vec2(lf, hf), f), bord = cadre(p, vec2(-lf - 0.035, -hf - 0.035), vec2(lf + 0.035, hf + 0.045), f);
    if (lointain < 0.5) {
      float volets = bureau ? 0.0 : cadre(vec2(abs(p.x), p.y), vec2(lf + 0.03, -hf), vec2(lf + 0.135, hf), f) * step(0.35, hasard(g + 15.0));
      r = mix(r, bois * 1.6 * lumiere * (0.7 + 0.5 * bandes(p.y, 0.045, 0.6, f)), volets);
    }
    r = mix(r, vec3(0.7, 0.68, 0.62) * lumiere, bord * 0.75);
    float chez = hasard2(id + g * 7.3), veille = step(0.86, chez) * (0.10 + 0.22 * hasard(chez * 77.0));
    vec3 ciel = vec3(0.020, 0.031, 0.060) * (0.7 + 0.9 * smoothstep(-hf, hf, p.y)) + chaud * 0.10;
    vec3 lueur = mix(vec3(1.0, 0.62, 0.30), vec3(0.42, 0.60, 1.0), step(0.965, chez)) * veille * (0.75 + 0.25 * smoothstep(-hf, hf, p.y));
    if (lointain > 0.5) r = mix(r, ciel + lueur, vitre);
    else {
    float croisee = max(trait(p.x, 0.008, f), trait(p.y - hf * 0.35, 0.007, f)) * (1.0 - smoothstep(0.015, 0.05, f));
    r = mix(r, (ciel + lueur) * (1.0 - 0.75 * croisee), vitre);
    float balcon = (1.0 - step(0.55, hasard(g + 16.0))) * cadre(p, vec2(-lf - 0.09, -hf - 0.03), vec2(lf + 0.09, -hf + 0.12), f);
    r *= 1.0 - balcon * mix(bandes(p.x, 0.035, 0.45, f), 0.45, 0.2);
    }
  }

  // la devanture : un cadre de bois peint, une porte, une vitrine, un rideau de fer qui peut tomber devant
  float haut = REZ - 0.27;
  vec2 a = vec2(-l * 0.5 + 0.14, 0.04), b = vec2(l * 0.5 - 0.14, haut);
  if (hangar) { a = vec2(-l * 0.33, 0.0); b = vec2(l * 0.33, REZ - 0.12); }
  if (q.y < REZ && !hangar) {
    float vit = cadre(q, vec2(-l * 0.5 + 0.05, 0.0), vec2(l * 0.5 - 0.05, REZ - 0.03), f);
    vec3 panneau = bois * (nuit * 2.4 + c * 0.34 * allume * mix(0.15, 1.0, ouvert) + alerte * 0.8);
    r = mix(r, panneau, vit);
  }
  if (lointain > 0.5) {
    float bandeau = cadre(q, vec2(-l * 0.5 + (hangar ? 0.24 * l : 0.10), REZ - 0.22), vec2(l * 0.5 - (hangar ? 0.24 * l : 0.10), REZ - 0.07), f);
    r = mix(r, bois * (nuit * 2.4 + alerte * 0.8) + (c * 0.5 + 0.35) * 0.30 * allume * ouvert, bandeau);
  }
  float baie = cadre(q, a, b, f);
  if (baie > 0.001) {
    vec3 piece = dedans(q, d, a, b, fam, g, f, hangar) * force * allume;
    if (lointain < 0.5) {
      float porteG = step(0.5, hasard(g + 17.0)), xp = porteG > 0.5 ? a.x + 0.19 : b.x - 0.19;
      piece += vec3(0.010, 0.016, 0.030) * smoothstep(0.25, 1.0, q.y) * (1.0 - smoothstep(0.03, 0.1, f)); // un peu de ciel dans la vitre
      piece += (vec3(0.010, 0.015, 0.028) + nuit * 0.25 * smoothstep(0.0, 1.0, q.y)) * (1.0 - allume * 0.8);
      if (!hangar) {
        // l'allège, les montants, l'imposte, la porte
        float allege = 1.0 - smoothstep(0.21 - f, 0.21 + f, q.y), porte = cadre(q, vec2(xp - 0.17, 0.0), vec2(xp + 0.17, haut), f), m = mod(q.x - xp + 24.8, 0.62);
        float montant = max(trait(m, 0.013, f), trait(m - 0.62, 0.013, f)), imposte = trait(q.y - haut + 0.17, 0.011, f), huis = trait(abs(q.x - xp) - 0.155, 0.018, f) * porte;
        float plein = clamp(max(allege * (1.0 - porte), max(max(montant * (1.0 - porte), imposte), huis)), 0.0, 1.0) * mix(1.0, 0.22, smoothstep(0.014, 0.05, f));
        plein = max(plein, porte * (1.0 - smoothstep(0.10 - f, 0.10 + f, q.y)));
        piece = mix(piece, bois * (nuit * 2.0 + c * 0.22 * allume + alerte * 0.4), plein);
      }
    } else piece += vec3(0.012, 0.018, 0.034) * (1.0 - allume);
    // le rideau de fer
    float bas = mix(b.y + 0.02, a.y, rideau), tombe = smoothstep(bas - f, bas + f, q.y);
    float lame = bandes(q.y - bas, 0.062, 0.5, f), relief = 0.62 + 0.5 * lame;
    float lampe = exp(-dot((q - vec2(0.0, b.y + 0.05)) * vec2(0.85, 1.35), (q - vec2(0.0, b.y + 0.05)) * vec2(0.85, 1.35)) * 1.15);
    vec3 fer = vec3(0.42, 0.43, 0.46) * relief * (nuit * 2.0 + vec3(1.0, 0.055, 0.03) * rouge * mix(0.30 + 2.3 * lampe, 4.2, smoothstep(0.014, 0.05, f)));
    fer += vec3(1.0, 0.10, 0.06) * rouge * trait(q.y - bas - 0.02, 0.018, f) * 0.35;
    piece *= mix(1.0, mix(1.0, 0.45, smoothstep(0.2, 0.6, rideau)), step(0.01, rideau));
    piece = mix(piece, piece * vec3(1.0, 0.45, 0.35), rouge * step(0.01, rideau) * 0.7);
    r = mix(r, mix(piece, fer, tombe), baie);
  }
  return r;
}

/** Le nom du métier, sur son bandeau éclairé d'en haut. */
vec3 bandeau(vec2 u, float f) {
  float g = v_corps.w, rouge = v_etat.y, eteint = v_etat2.x, rideau = v_etat.x; bool hangar = v_genre.z > 0.5 && v_genre.z < 1.5;
  vec3 c = LUMIERES[int(v_genre.x)], bois = BOIS[int(floor(hasard(g + 11.0) * 12.0))];
  float allume = (1.0 - eteint) * (1.0 - smoothstep(0.1, 0.9, rideau));
  float rang = floor(v_genre.y / planche.x), col = v_genre.y - rang * planche.x;
  float lg = v_corps.x - (hangar ? 0.48 * v_corps.x : 0.14), rapport = lg / 0.21 / 8.0 / 0.96;   // une case fait 8 fois plus long que haut
  // le premier point de la case dit quelle part le nom en occupe : trop long pour son bandeau, il se serre puis rapetisse, mais on ne le coupe jamais
  float part = texelFetch(enseignes, ivec2(vec2(col, rang) * planche.zw), 0).r, trop = max(1.0, part * 1.07 / rapport), petit = max(1.0, trop / 1.25);
  vec2 t = vec2((u.x - 0.5) * rapport * trop + 0.5, (u.y - 0.5) * petit + 0.5); float dans = step(0.0, t.x) * step(t.x, 1.0) * step(0.0, t.y) * step(t.y, 1.0);
  t = clamp(t, vec2(0.004, 0.02), vec2(0.996, 0.98));
  float lettre = textureLod(enseignes, vec2((col + t.x) / planche.x, (rang + 1.0 - t.y) / planche.y), max(0.0, log2(max(f, 1e-4) * petit / 0.21 * 64.0))).r * dans;
  float spots = 0.55 + 0.6 * smoothstep(0.0, 1.0, u.y);
  vec3 fond = bois * (vec3(0.030, 0.043, 0.082) * 2.4 + mix(c, vec3(1.0, 0.86, 0.66), 0.5) * 0.62 * spots * allume );
  fond = mix(fond, vec3(0.085, 0.006, 0.006), min(rouge, 1.0));   // une enseigne éteinte, qu'on lit encore dans la lumière rouge
  vec3 lisible = mix(vec3(1.0, 0.90, 0.74), c, 0.25) * (0.05 + 1.35 * allume) + vec3(1.0, 0.36, 0.30) * min(rouge, 1.0) * 0.75;
  return mix(fond, lisible, lettre);
}

void main() {
  int q = int(v_piece + 0.5); float l = v_corps.x, h = v_corps.y, g = v_corps.w;
  vec3 regard = normalize(monde - oeil); float co = cos(v_tour), si = sin(v_tour);
  vec3 d = vec3(co * regard.x - si * regard.z, regard.y, si * regard.x + co * regard.z);
  vec3 nuit = vec3(0.030, 0.043, 0.082), n = normalize(normale), r;
  vec3 c = LUMIERES[int(v_genre.x)]; float rouge = v_etat.y, allume = (1.0 - v_etat2.x) * (1.0 - smoothstep(0.05, 0.95, v_etat.x));
  float f = length(fwidth(local.xy)) * 0.55 + 1e-4;
  if (q == 0) r = facade(local.xy, d, max(fwidth(local.x), fwidth(local.y)) * 0.6 + 1e-4);
  else if (q == 5) { float bord = v_genre.z > 0.5 && v_genre.z < 1.5 ? 0.24 * l : 0.07; vec2 u = vec2(local.x / (l - 2.0 * bord) + 0.5, (local.y - (v_genre.z > 0.5 && v_genre.z < 1.5 ? REZ - 0.02 : REZ - 0.25)) / 0.21); r = n.y > 0.7 ? vec3(0.02) * (1.0 + 4.0 * allume) * c : bandeau(u, max(fwidth(local.x), fwidth(local.y))); }
  else if (q == 6) {
    // la toile est éclairée par dessous : elle devient une lanterne
    vec3 toile = mix(BOIS[int(floor(hasard(g + 11.0) * 12.0))] * 2.2, vec3(0.62, 0.55, 0.44), bandes(local.x + 0.02, 0.27, 0.5, fwidth(local.x)) * step(0.4, hasard(g + 19.0)));
    r = toile * (nuit * 2.2 + c * 0.95 * allume + vec3(1.0, 0.05, 0.03) * rouge * 0.5);
  }
  else if (q == 8) {
    // le pavé mouillé : la flaque de lumière, puis le reflet exact de la façade, brouillé par les pavés
    vec2 p = vec2(local.x, local.z); float px = max(fwidth(p.x), fwidth(p.y));
    vec2 pave = vec2(p.x * 7.0 + 0.5 * mod(floor(p.y * 9.0), 2.0), p.y * 9.0), id = floor(pave), dansP = abs(fract(pave) - 0.5);
    float joint = (1.0 - smoothstep(0.40, 0.47, max(dansP.x, dansP.y))), net = 1.0 - smoothstep(0.02, 0.09, px);
    vec3 sol = vec3(0.085, 0.09, 0.105) * mix(1.0, 0.72 + 0.4 * hasard2(id + g), net) * mix(1.0, 0.45 + 0.55 * joint, net * 0.8);
    float bord = smoothstep(RUE - 0.13, RUE - 0.10, p.y);
    float flaque = exp(-p.y * 1.15) * (1.0 - 0.45 * smoothstep(0.55, 1.0, abs(p.x) * 2.0 / l));
    r = sol * (nuit * 1.8 + c * 1.9 * flaque * allume * (v_genre.z > 0.5 && v_genre.z < 1.5 ? 0.6 : 1.0) + (v_genre.z > 2.5 ? mix(vec3(1.0, 0.05, 0.03), vec3(0.3, 0.5, 1.0), v_etat.z) : vec3(1.0, 0.05, 0.03)) * rouge * 2.6 * exp(-p.y * 0.95));
    vec2 bosse = (vec2(hasard2(id), hasard2(id + 7.7)) - 0.5) * 0.17 * net + (dansP - 0.25) * 0.10 * net;
    vec3 rr = reflect(d, normalize(vec3(bosse.x, 1.0, bosse.y)));
    float t = p.y / max(-rr.z, 0.08); vec2 qf = vec2(p.x + rr.x * t, rr.y * t);
    float dansF = (1.0 - smoothstep(l * 0.5 - 0.1, l * 0.5 + 0.06, abs(qf.x))) * (1.0 - smoothstep(h - 0.1, h + 0.1, qf.y));
    float fr = 0.10 + 0.90 * pow(1.0 - clamp(-d.y, 0.0, 1.0), 3.0);
    if (reflets > 0.5) r += facade(clamp(qf, vec2(-l * 0.5, 0.0), vec2(l * 0.5, h)), rr, px * 1.5 + 0.018 + 0.05 * t) * dansF * fr * 0.85 * (0.6 + 0.4 * joint);
    r = mix(r, vec3(0.20, 0.20, 0.21) * (nuit * 2.2 + c * 0.7 * flaque * allume + vec3(1.0, 0.05, 0.03) * rouge * 0.4), bord);
  }
  else if (q == 9) { float pierre = hasard2(floor(vec2(local.x * 4.0 + 0.5 * mod(floor(local.y * 7.0), 2.0), local.y * 7.0)) + g); r = vec3(0.24, 0.23, 0.22) * (0.75 + 0.4 * pierre) * nuit * 1.1; }
  else if (q == 2 || q == 3) {
    bool hangar = v_genre.z > 0.5 && v_genre.z < 1.5; float matiere = hasard(g + 13.0);
    vec3 couvert = hangar ? vec3(0.20, 0.23, 0.27) : (matiere < 0.55 ? vec3(0.20, 0.225, 0.26) : vec3(0.33, 0.155, 0.10));
    float rayures = hangar || matiere < 0.55 ? bandes(local.x + 0.03, 0.21, 0.88, fwidth(local.x)) : 0.75 + 0.25 * bandes(local.x + 0.05 * mod(floor(local.z * 11.0), 2.0), 0.1, 0.8, fwidth(local.x)) * bandes(local.z, 0.09, 0.8, fwidth(local.z));
    float lune = 0.75 + 0.8 * max(dot(n, normalize(vec3(-0.35, 0.8, 0.25))), 0.0);
    r = couvert * rayures * nuit * lune * 1.55 + pow(max(dot(reflect(regard, n), normalize(vec3(-0.3, 0.55, -0.7))), 0.0), 14.0) * vec3(0.05, 0.075, 0.13);
    if (hangar && v_genre.x > 17.5 && v_genre.x < 18.5 && q == 2) r = mix(r, vec3(0.010, 0.022, 0.060) + vec3(0.02, 0.04, 0.09) * bandes(local.x, 0.2, 0.06, fwidth(local.x)), 0.9);
  }
  else if (q == 11) {
    float u = fract((local.x + 5.0 * l) / 1.0); vec2 p = vec2(abs(abs(local.x) - l * 0.23), local.y - h);
    float chez = hasard(g * 3.0 + sign(local.x) * 4.0), vitre = n.z > 0.7 ? cadre(p, vec2(-1.0, 0.10), vec2(0.095, 0.05 + v_corps.z * 0.56), f) : 0.0;
    r = mix(vec3(0.30, 0.31, 0.34) * nuit * 1.6, vec3(0.016, 0.025, 0.05) + vec3(1.0, 0.62, 0.30) * step(0.78, chez) * 0.30, vitre);
  }
  else {
    vec3 mat = q == 4 ? vec3(0.66, 0.62, 0.55) : q == 7 ? vec3(0.40, 0.25, 0.19) : MURS[int(floor(hasard(g + 12.0) * 8.0))] * 0.8;
    if (q == 1 && v_genre.z > 0.5 && v_genre.z < 1.5) mat = vec3(0.36, 0.40, 0.45);
    float lune = 0.8 + 0.6 * max(dot(n, normalize(vec3(-0.5, 0.7, 0.35))), 0.0);
    r = mat * nuit * lune * 1.5;
    if (q == 4) r += mat * (c * 0.10 * allume + vec3(1.0, 0.05, 0.03) * rouge * 0.18) * exp(-(h - REZ) * 1.5);
  }
  float dist = distance(monde, oeil), k = 1.0 - exp(-pow(max(dist - loin.x, 0.0) / loin.y, 1.35));
  r = mix(r, brume, k * 0.80);
  r *= 1.0 - (q == 9 ? 0.35 : 0.88) * v_etat.w;
  sortie = vec4(max(r, 0.0), 1.0);
}`;

/** Les faisceaux : ce que Sismo désigne se voit de loin, au-dessus des toits. */
export const PHARE_SOMMET = `${TETE}${COMMUN}
layout(location=3) in vec4 placeA; layout(location=4) in vec4 placeB; layout(location=5) in vec4 corps; layout(location=7) in vec4 etat;
uniform float marche; uniform float hauteur; uniform vec3 droite;
out vec2 u; flat out vec4 v_etat; out float dist;
void main() {
  vec2 s = vec2(gl_VertexID & 1, (gl_VertexID >> 1) & 1); u = vec2(s.x * 2.0 - 1.0, s.y); v_etat = etat;
  float depart = hasard(corps.w + 1.7) * 0.45, k = clamp((marche - depart) / 0.55, 0.0, 1.0); k = k * k * (3.0 - 2.0 * k);
  vec3 base = mix(placeA.xyz, placeB.xyz, k); base.y += sin(k * 3.14159) * (1.5 + distance(placeA.xyz, placeB.xyz) * 0.16);
  float a = mix(placeA.w, placeB.w, k); base += vec3(sin(a), 0.0, cos(a)) * -0.5;
  float haut = hauteur * etat.z;
  vec3 p = base + vec3(0.0, corps.y * 0.55 + s.y * haut, 0.0) + droite * u.x * (0.34 + 0.42 * s.y);
  dist = distance(p, oeil); gl_Position = etat.z < 0.004 ? vec4(2.0, 2.0, 2.0, 1.0) : vue * vec4(p, 1.0);
}`;
export const PHARE_FRAGMENT = `${TETE}${COMMUN}
in vec2 u; flat in vec4 v_etat; in float dist; out vec4 sortie; uniform float eclat;
void main() {
  float coeur = exp(-u.x * u.x * 9.0) * (1.0 - smoothstep(0.75, 1.0, abs(u.x))), monte = pow(1.0 - u.y, 1.7) * smoothstep(0.0, 0.05, u.y);
  vec3 c = mix(vec3(0.50, 0.74, 1.0), vec3(1.0, 0.10, 0.06), clamp(v_etat.y, 0.0, 1.0));
  sortie = vec4(c * coeur * monte * v_etat.z * eclat * (1.0 + 1.6 * v_etat.y) * (1.0 - v_etat.w * 0.8), 0.0);
}`;

export const PLEIN_SOMMET = `${TETE}out vec2 u; void main() { vec2 s = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2); u = s; gl_Position = vec4(s * 2.0 - 1.0, 1.0, 1.0); }`;

/** Le ciel : la nuit, quelques étoiles, la lueur de la ville sur l'horizon. */
export const CIEL_FRAGMENT = `${TETE}
in vec2 u; out vec4 sortie; uniform mat4 inverse; uniform vec3 oeil; uniform float temps; uniform vec3 brume; uniform float horizon;
float h2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float bruit(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + vec2(1, 1)), f.x), f.y); }
float nuages(vec2 p) { float s = 0.0, a = 0.5; for (int i = 0; i < 4; i++) { s += a * bruit(p); p = p * 2.03 + 7.1; a *= 0.5; } return s; }
void main() {
  vec4 p = inverse * vec4(u * 2.0 - 1.0, 1.0, 1.0); vec3 d = normalize(p.xyz / p.w - oeil);
  float e = d.y - horizon;
  if (e < -0.06) { sortie = vec4(0.0016, 0.0026, 0.0062, 1.0); return; }
  vec3 haut = vec3(0.0022, 0.0042, 0.0125), bas = brume;
  vec3 c = mix(bas, haut, 1.0 - exp(-max(e, 0.0) * 9.0));
  c += vec3(0.026, 0.013, 0.008) * exp(-max(e, 0.0) * 26.0);
  float n = nuages(vec2(atan(d.x, -d.z) * 5.0 + temps * 0.004, e * 13.0));
  c *= 0.82 + 0.5 * n; c += vec3(0.0045, 0.0036, 0.0042) * smoothstep(0.45, 0.8, n) * exp(-max(e, 0.0) * 6.0);
  vec2 g = vec2(atan(d.x, -d.z), asin(d.y)) * 170.0, i = floor(g); float s = h2(i);
  if (s > 0.985) { vec2 o = vec2(h2(i + 3.1), h2(i + 9.7)) * 0.6 + 0.2; float r = length(fract(g) - o); c += vec3(0.75, 0.85, 1.0) * smoothstep(0.17, 0.0, r) * (s - 0.985) * 24.0 * smoothstep(0.04, 0.35, e) * (0.75 + 0.25 * sin(temps * (1.0 + s * 3.0) + s * 900.0)); }
  sortie = vec4(c, 1.0);
}`;

/** L'eau, au pied de la ville : elle renvoie l'image d'avant, étirée par les rides. */
/** Les maisons éteintes autour de la ville : quatre faces et presque pas de calcul. */
export const OMBRE_SOMMET = `${TETE}${COMMUN}
layout(location=3) in vec4 placeA; layout(location=5) in vec4 corps; layout(location=7) in vec4 etat;
out vec2 u; flat out vec4 v; flat out float face; out float dist;
void main() {
  int k = gl_VertexID / 6, s = gl_VertexID % 6; vec2 c = vec2(s == 1 || s == 2 || s == 4 ? 1.0 : 0.0, s == 2 || s == 4 || s == 5 ? 1.0 : 0.0);
  float l = corps.x, h = corps.y, t = corps.z; vec3 p = vec3((c.x - 0.5) * l, 0.0, 0.0);
  if (k == 0) p.yz = vec2(c.y * h, 0.0); else if (k == 1) p.yz = mix(vec2(h, 0.07), vec2(h + t, -0.45), c.y); else if (k == 2) p.yz = mix(vec2(h + t, -0.45), vec2(h + t * 0.8, -FOND), c.y); else p.yz = mix(vec2(-3.4, RUE), vec2(0.0, RUE * 0.2), c.y);
  float co = cos(placeA.w), si = sin(placeA.w); vec3 m = placeA.xyz + mat3(co, 0.0, -si, 0.0, 1.0, 0.0, si, 0.0, co) * p;
  u = vec2(c.x * l, k == 0 ? c.y * h : c.y); v = vec4(l, h, corps.w, etat.w); face = float(k); dist = distance(m, oeil); gl_Position = vue * vec4(m, 1.0);
}`;
export const OMBRE_FRAGMENT = `${TETE}${COMMUN}
in vec2 u; flat in vec4 v; flat in float face; in float dist; out vec4 sortie;
void main() {
  vec3 nuit = vec3(0.030, 0.043, 0.082), r;
  if (face < 0.5) {
    r = mix(vec3(0.30, 0.29, 0.28), vec3(0.42, 0.36, 0.28), hasard(v.z)) * nuit * 0.42;
    vec2 g = vec2(u.x / v.x * 3.0, (u.y - 0.25) / 0.72), id = floor(g), p = abs(fract(g) - 0.5); float s = hasard2(id + v.z * 3.7), f = max(fwidth(g.x), fwidth(g.y));
    float vitre = (1.0 - smoothstep(0.20 - f, 0.20 + f, p.x)) * (1.0 - smoothstep(0.32 - f, 0.32 + f, p.y));
    r = mix(r, vec3(0.006, 0.010, 0.022) + vec3(1.0, 0.60, 0.28) * step(0.955, s) * 0.10, vitre);
  } else r = (face < 2.5 ? vec3(0.21, 0.23, 0.27) * (face < 1.5 ? 1.1 : 1.3) : vec3(0.10)) * nuit * 0.62;
  r = mix(r, brume, (1.0 - exp(-pow(max(dist - loin.x, 0.0) / loin.y, 1.35))) * 0.8);
  sortie = vec4(r * (1.0 - 0.85 * v.w), 1.0);
}`;

export const EAU_SOMMET = `${TETE}${COMMUN}
uniform vec4 bassin; out vec3 monde; // demi-largeur, proche, loin, hauteur
void main() { vec2 s = vec2(gl_VertexID & 1, (gl_VertexID >> 1) & 1); monde = vec3((s.x * 2.0 - 1.0) * bassin.x, bassin.w, mix(bassin.y, bassin.z, s.y)); gl_Position = vue * vec4(monde, 1.0); }`;
export const EAU_FRAGMENT = `${TETE}${COMMUN}
in vec3 monde; out vec4 sortie; uniform sampler2D image; uniform vec4 colline; // z du premier rang, pente, hauteur du premier rang, libre
float h2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float bruit(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + vec2(1, 1)), f.x), f.y); }
void main() {
  vec3 d = normalize(monde - oeil); vec2 p = monde.xz; float px = length(fwidth(p));
  // deux trains de rides, gommés au loin pour ne pas scintiller
  vec2 v = (vec2(bruit(p * vec2(0.22, 1.15) + vec2(temps * 0.05, temps * 0.28)), bruit(p * vec2(0.30, 1.6) - vec2(temps * 0.07, temps * 0.22) + 40.0)) - 0.5) * (1.0 - smoothstep(0.25, 0.9, px))
         + 0.6 * (vec2(bruit(p * vec2(0.9, 4.2) + temps * 0.5), bruit(p * vec2(1.1, 5.0) - temps * 0.4)) - 0.5) * (1.0 - smoothstep(0.06, 0.24, px));
  // sur une eau qui bouge, chaque lumière du quai s'étire vers celui qui regarde : on relit les premières rues, de bas en haut
  float loinQuai = length(vec2(p.x, colline.w - p.y)) , dz = colline.w - 1.3 - loinQuai; float a = atan(p.x, colline.w - p.y);
  vec3 c = vec3(0.0); float poids = 0.0, grain = hasard2(gl_FragCoord.xy + fract(temps) * 61.0) - 0.5;
  for (int i = 0; i < 10; i++) {
    float k = (float(i) + 0.5 + grain) / 10.0, rang = k * k * 5.0, R = colline.w + rang * 2.7, ax = a + (v.x * 0.55 * smoothstep(0.0, 0.09, px) + v.x * 0.10 + grain * 0.10) * (0.25 + dz * 0.05) / colline.w;
    vec4 s = vue * vec4(sin(ax) * R, rang * colline.y * 2.7 + 0.55, colline.w - cos(ax) * R, 1.0); vec2 u = s.xy / s.w * 0.5 + 0.5; float w = exp(-k * 1.6);
    c += min(textureLod(image, clamp(u, 0.002, 0.998), 0.0).rgb, vec3(1.4)) * w; poids += w;
  }
  c /= poids; float rides = 0.55 + 1.5 * max(v.y + 0.12, 0.0) * (1.0 - smoothstep(0.25, 0.9, px));
  float force = 0.42 * exp(-max(dz, 0.0) * 0.060) + 0.05;
  sortie = vec4(c * force * rides * vec3(0.90, 0.96, 1.0) + vec3(0.0022, 0.0042, 0.0095), 1.0);
}`;

/** Le halo : l'image réduite, floutée, puis rendue à elle-même. */
export const REDUIRE = `${TETE}in vec2 u; out vec4 sortie; uniform sampler2D image; uniform vec2 pas; uniform float seuil;
vec3 l(vec2 o) { return textureLod(image, u + o * pas, 0.0).rgb; }
void main() {
  vec3 c = l(vec2(0.0)) * 4.0 + l(vec2(-1.0)) + l(vec2(1.0)) + l(vec2(-1.0, 1.0)) + l(vec2(1.0, -1.0)); c /= 8.0;
  if (seuil > 0.0) { float m = max(c.r, max(c.g, c.b)); c *= smoothstep(seuil * 0.35, seuil * 1.6, m); c = min(c, vec3(7.0)); }
  sortie = vec4(c, 1.0);
}`;
export const AGRANDIR = `${TETE}in vec2 u; out vec4 sortie; uniform sampler2D image; uniform vec2 pas; uniform float force;
vec3 l(float x, float y) { return textureLod(image, u + vec2(x, y) * pas, 0.0).rgb; }
void main() { sortie = vec4((l(-2.0, 0.0) + l(2.0, 0.0) + l(0.0, -2.0) + l(0.0, 2.0) + 2.0 * (l(-1.0, 1.0) + l(1.0, 1.0) + l(-1.0, -1.0) + l(1.0, -1.0))) / 12.0 * force, 1.0); }`;
export const FINIR = `${TETE}in vec2 u; out vec4 sortie; uniform sampler2D image, halo; uniform float temps, expose, fondu, forceHalo; uniform vec2 taille, cote; uniform vec4 ombre;
vec3 film(vec3 x) { x *= expose; vec3 a = x * (2.51 * x + 0.03), b = x * (2.43 * x + 0.59) + 0.14; return clamp(a / b, 0.0, 1.0); }
void main() {
  vec3 c = textureLod(image, u, 0.0).rgb + textureLod(halo, u, 0.0).rgb * forceHalo;
  c = film(c); c = pow(c, vec3(1.0 / 2.2));
  // un peu d'ombre là où se pose le texte
  float o = ombre.w * (1.0 - pow(1.0 - smoothstep(ombre.y, ombre.x, u.y), 2.4)); c *= 1.0 - o; c *= 1.0 - cote.y * (1.0 - smoothstep(cote.x * 0.55, cote.x, u.x));
  float g = fract(sin(dot(gl_FragCoord.xy + mod(temps, 7.0) * 31.0, vec2(12.9898, 78.233))) * 43758.5453) - 0.5;
  sortie = vec4(c * fondu + g * 0.012, 1.0);
}`;
