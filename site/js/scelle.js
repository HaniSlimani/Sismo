// La prévision 2027 : une liste chiffrée, une empreinte publiée avant le premier jugement, un relevé chaque jour.

import { $, couleur, crayon, creer, dateLongue, lire, nombre, pourcent, suivreLargeur } from "./outils.js";

export async function dessinerScelle() {
  const d = await lire("donnees/scelle.json");
  const zone = $("#corps-scelle");
  const relevee = d.releves?.at(-1);
  if (!d.empreinte) $("#titre-scelle").textContent = "La prévision 2027 sera scellée avant le premier jugement de l'année.";
  zone.replaceChildren(
    ...(d.empreinte ? scelle(d) : [creer("p", {}, "Le modèle classera toutes les sociétés de la plus fragile à la plus solide. Le classement sera chiffré et son empreinte publiée ici. Puis, chaque matin de 2027, Sismo comptera combien de sociétés jugées étaient bien classées fragiles.")]),
    ...(relevee ? tenir(d, relevee) : []),
    ...(d.repetition ? repetition(d.repetition) : []),
  );
}

function scelle(d) {
  return [
    creer("p", {}, `Le ${dateLongue(d.scelle_le)}, le modèle a classé ${nombre(d.societes)} sociétés de la plus fragile à la plus solide. Le classement est chiffré, et voici son empreinte : si une seule ligne changeait, elle ne correspondrait plus.`),
    creer("p", { class: "empreinte" }, d.empreinte),
    creer("p", {}, `Il attend ${nombre(d.attendu)} chutes de sociétés en 2027, dont ${pourcent(d.attendu_dix, 0)} parmi les 10 % classées les plus fragiles. Chaque matin, Sismo lit les nouveaux jugements, ouvre le classement et compte. Seuls les totaux sont publiés : aucune société n'est désignée comme fragile.`),
    ...(d.releves?.length ? [] : [creer("p", { class: "verdict" }, "Le premier relevé tombera avec les premiers jugements de janvier 2027.")]),
  ];
}

function tenir(d, r) {
  const dix = r.trouvees / Math.max(1, r.chutes);
  return [
    creer("p", { class: "verdict" }, `Au ${dateLongue(r.jour)} : ${nombre(r.chutes)} chutes jugées en 2027, dont ${nombre(r.trouvees)} (${pourcent(dix, 0)}) étaient dans les 10 % les plus fragiles.`),
    courbe(d.releves, d.attendu_dix),
  ];
}

function repetition(r) {
  return [
    creer("h3", {}, "La répétition générale, sur 2026"),
    creer("p", {}, `La même chose, rejouée sur l'année passée avec un modèle qui s'arrête au 31 décembre 2025 : sur ${nombre(r.releves.at(-1).chutes)} chutes, ${pourcent(r.releves.at(-1).trouvees / r.releves.at(-1).chutes, 0)} étaient dans les 10 % les plus fragiles. La part reste stable toute l'année, elle baisse un peu quand la photo vieillit.`),
    courbe(r.releves, r.attendu_dix),
  ];
}

/** La part des chutes qui étaient dans les 10 %, jour après jour. */
function courbe(releves, attendu) {
  const canevas = creer("canvas", { role: "img", "aria-label": "Part des chutes trouvées parmi les 10 % les plus fragiles, au fil de l'année" });
  const figure = creer("figure", {}, canevas);
  const h = 240;
  suivreLargeur(figure, (l) => {
    const c = crayon(canevas, l, h);
    const [g, d, haut, bas] = [44, l - 8, 12, h - 30];
    const an = Number(String(releves[0].jour).slice(0, 4));
    const [t0, t1] = [Date.UTC(an, 0, 1), Date.UTC(an + 1, 0, 1)];
    const x = (jour) => g + ((Date.parse(jour) - t0) / (t1 - t0)) * (d - g);
    const y = (p) => bas - (p / 0.8) * (bas - haut);
    c.font = "12px B612, sans-serif";
    for (const p of [0, 0.2, 0.4, 0.6, 0.8]) {
      c.strokeStyle = couleur("trame"); c.beginPath(); c.moveTo(g, Math.round(y(p)) + 0.5); c.lineTo(d, Math.round(y(p)) + 0.5); c.stroke();
      c.fillStyle = couleur("encre-2"); c.textAlign = "right"; c.textBaseline = "middle"; c.fillText(`${Math.round(p * 100)} %`, g - 8, y(p));
    }
    c.textAlign = "left"; c.textBaseline = "alphabetic";
    ["janvier", "avril", "juillet", "octobre"].forEach((m, i) => c.fillText(m, x(`${an}-${String(i * 3 + 1).padStart(2, "0")}-01`), h - 8));
    c.setLineDash([4, 4]); c.strokeStyle = couleur("encre-2");
    c.beginPath(); c.moveTo(g, y(attendu)); c.lineTo(d, y(attendu)); c.stroke(); c.setLineDash([]);
    const points = releves.filter((r) => r.chutes >= 100);
    const dessus = points.length > 0 && points[0].trouvees / points[0].chutes >= attendu;
    c.fillText(`attendu : ${pourcent(attendu, 0)}`, g + 6, y(attendu) + (dessus ? 18 : -8));
    c.strokeStyle = couleur("plume"); c.lineWidth = 2; c.lineJoin = "round"; c.beginPath();
    points.forEach((r, i) => { const [px, py] = [x(r.jour), y(r.trouvees / r.chutes)]; if (i) c.lineTo(px, py); else c.moveTo(px, py); });
    c.stroke();
  });
  return figure;
}
