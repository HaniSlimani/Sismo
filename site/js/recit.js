// Le récit : une année dans la ville, racontée en huit pas. Chaque pas dit ce qui est allumé et d'où l'on regarde.

import { $, $$, calme, ecrire, nombre } from "./outils.js";
import { DE_REGION, MOIS, ans, duree } from "./dire.js";
import { des } from "./ville.js";

export function recit({ scene, ville, decors, mots, donnees, modele, conducteur }) {
  const { maisons, annee } = donnees, tirer = des(5);
  const tombees = maisons.map((m, i) => ({ i, m })).filter(({ m }) => m.t).map((x) => ({ ...x, quand: x.m.t - 1 + 0.12 + tirer() * 0.76 })).sort((a, b) => a.quand - b.quand);
  // deux chutes trop proches se liraient mal : on les écarte un peu, dans le même ordre
  tombees.forEach((x, k) => { if (k) x.quand = Math.max(x.quand, tombees[k - 1].quand + 0.22); });
  const exemple = tombees.find(({ m }) => m.f === "resto" && m.c === "arretes" && m.q === "l")?.i ?? tombees[0].i;
  const zones = { annee: $(".annee"), mois: $(".mois"), rangee: $(".tombees"), total: $(".total"), rejouer: $(".rejouer") };
  let passe = null, qui = "sismo", combien = 100, graine = 4, trie = false, attente = null;

  { const m = maisons[exemple];
    ecrire($("#exemple"), `Ici, une entreprise de ${m.m.toLowerCase()} ${DE_REGION[m.r] ?? ""}, ouverte depuis ${ans(m.a)}. ${m.cm >= 24 ? `Elle ne publie plus ses comptes depuis ${duree(m.cm)}. ` : ""}En ${MOIS[m.t - 1]} ${annee}, le tribunal ouvre sa liquidation.`);
    $("[data-chiffre=chutes]").textContent = nombre(donnees.chutes); $("[data-chiffre=annee]").textContent = annee;
    // les titres suivent les données : l'étude est refaite chaque année
    ecrire($("#titre-seize"), `${tombees.length} sur ${nombre(maisons.length)}, en un an.`);
    ecrire($("#titre-sept"), `Il en avait vu venir ${tombees.filter(({ i }) => i < 100).length} sur ${tombees.length}.`);
    ecrire($("#dit-sept"), `En ne surveillant qu'une entreprise sur dix. Il a appris sur les faillites de 2017 à ${annee - 1}, jamais sur celles de ${annee}.`); }

  // ---------- ce que la ville sait faire

  /** Les 100 entreprises que chacun surveillerait. */
  function liste(choix) {
    if (choix === "sismo") return new Set(Array.from({ length: 100 }, (_, i) => i));
    if (choix === "banque") return new Set(maisons.map((m, i) => [m.b, i]).filter(([b]) => b <= 100).map(([, i]) => i));
    const t = des(7919 * graine), s = new Set(); t(); while (s.size < 100) s.add(Math.floor(t() * maisons.length)); return s;
  }
  function etat({ phares = null, chutes = "aucune" } = {}) {
    for (let i = 0; i < ville.n; i++) { ville.phare[i] = phares?.has(i) ? 1 : 0; ville.voile[i] = 0; ville.choisi[i] = 0; ville.eteint[i] = 0; ville.rouge[i] = 1; }
    if (chutes === "aucune") for (const { i, quand } of tombees) if (ville.chute[i]) scene.relever(ville, i, 0.15 + (12 - quand) * 0.07);
    if (chutes === "toutes") for (const { i, m } of tombees) if (!ville.chute[i]) scene.tomber(ville, i, m.q);
  }
  /** Baisse les lumières qui n'ont rien à dire, pour qu'on voie les autres. */
  const baisser = (phares = null) => { for (let i = 0; i < ville.n; i++) { ville.voile[i] = ville.chute[i] ? 0 : phares?.has(i) ? 0.62 : 1; ville.rouge[i] = 2; } };

  /** Fait passer l'année, en neuf secondes. */
  function passer({ phares = null, dure = 9, retard = 0 } = {}) {
    passe = { t: (-retard / dure) * 12, dure, phares, faites: 0, vues: 0 }; ville.rouge.fill(1.8);
    zones.rangee.replaceChildren(); zones.total.textContent = "\u00a0"; zones.mois.textContent = `${MOIS[0]} ${annee}`; zones.annee.classList.add("la"); zones.rejouer.hidden = true;
  }
  function finir() { passe = null; mots.vider(); scene.oublier(attente); zones.annee.classList.remove("la"); zones.rejouer.hidden = true; }

  function avancer(dt) {
    const a = passe; if (!a) return;
    a.t += (dt / a.dure) * 12;
    if (a.t >= 0 && a.t < 12) {
      zones.mois.textContent = `${MOIS[Math.floor(a.t)]} ${annee}`;
      // la ville s'assombrit au fil de l'année : à la fin, on ne voit plus que les rideaux tombés
      const nuit = (a.t / 12) * 0.8; for (let i = 0; i < ville.n; i++) ville.voile[i] = ville.chute[i] ? 0 : a.phares?.has(i) ? nuit * 0.5 : nuit;
    }
    while (a.faites < tombees.length && tombees[a.faites].quand <= a.t) {
      const { i, m } = tombees[a.faites++], vue = a.phares?.has(i); a.vues += vue ? 1 : 0;
      scene.tomber(ville, i, m.q);
      mots.mettre(ville, i, m.m, `${ans(m.a)}, ${m.q === "l" ? "liquidation" : "redressement"}`, { sorte: "rouge", duree: scene.etroit ? 1.5 : 2.4 });
      const e = document.createElement("i"); if (a.phares) e.className = vue ? "vue" : "ratee"; zones.rangee.append(e);
      zones.total.textContent = a.phares ? `${a.vues} vue${a.vues > 1 ? "s" : ""} venir${scene.etroit ? "" : ` sur ${a.faites}`}` : `${a.faites} faillite${a.faites > 1 ? "s" : ""}`;
    }
    if (a.t >= 12.4 && !a.finie) { a.finie = true; baisser(a.phares); zones.rejouer.hidden = false; }
  }

  /** Le décor de la ville, vu en entier, avec les entreprises au hasard ou rangées par fragilité. */
  function poser({ rangees = false, vole = 1.8 } = {}) {
    const d = decors.ville, premiere = scene.decor !== d;
    scene.montrer(d, "ville", "autourVille"); scene.ombreVoulue = 0.4; scene.basVoulu = 0.7;
    if (rangees !== trie || premiere) { trie = rangees; scene.placer(ville, rangees ? d.tri : d.hasard, premiere ? 0 : 2.6); }
    scene.aller(d.large, vole);
  }

  // ---------- les choix de celui qui regarde

  function choisir(choix) {
    qui = choix; const l = liste(choix), n = tombees.filter(({ i }) => l.has(i)).length;
    for (let i = 0; i < ville.n; i++) ville.phare[i] = l.has(i) ? 1 : 0;
    baisser(l); $$(".choix button").forEach((b) => b.setAttribute("aria-pressed", b.dataset.qui === choix));
    const part = (nom) => Math.round(modele.rivaux.find((r) => r.nom.includes(nom)).dix * modele.chutes), nous = part("Sismo"), banques = part("banques"), total = tombees.length;
    ecrire($("#dit-qui"), {
      hasard: `${n === 0 ? "Aucune trouvée" : n === 1 ? "1 trouvée" : `${n} trouvées`} sur ${total} avec ce tirage. Touchez encore pour en tirer 100 autres.`,
      banque: `Avec la grille de score classique : ${n} trouvées sur ${total}. Une formule simple, et déjà forte.`,
      sismo: `${n} trouvées sur ${total}. Sur toute la France : ${nombre(nous)} faillites vues venir, ${nombre(nous - banques)} de plus que les banques.`,
    }[choix]);
  }
  function surveiller(n) {
    combien = n; const vues = tombees.filter(({ i }) => i < n).length;
    for (let i = 0; i < ville.n; i++) { ville.phare[i] = 0; ville.voile[i] = ville.chute[i] ? 0 : i < n ? 0.3 : 1; ville.rouge[i] = i < n ? 2 : 1; }
    const c = $("#combien"); c.value = n; c.style.setProperty("--plein", `${((n - 10) / 490) * 100}%`);
    ecrire($("#dit-tri"), `En bas, les plus fragiles : le rouge s'y entasse. En surveillant les ${n} premières, on trouve ${vues} des ${tombees.length} faillites.`);
  }
  $$(".choix button").forEach((b) => b.addEventListener("click", () => { if (b.dataset.qui === "hasard" && qui === "hasard") graine++; choisir(b.dataset.qui); }));
  $("#combien").addEventListener("input", (e) => surveiller(Number(e.target.value)));
  zones.rejouer.addEventListener("click", () => conducteur.refaire());

  // les textes sont écrits dès le départ : la page mesure leur hauteur pour placer la ville juste dessous
  choisir("sismo"); surveiller(combien); etat();

  // ---------- les pas

  const pas = {
    depart: { entrer({ encore, premier }) { etat(); poser({ vole: premier ? 0 : 1.8 }); passer({ retard: premier ? 3.4 : encore ? 0.8 : 1.4 }); } },
    rideau: {
      entrer({ premier }) {
        etat(); poser(); scene.ombreVoulue = 0.97; scene.basVoulu = 0.5;
        // seule la rue du quai reste allumée : les enseignes de derrière passeraient sous le texte
        decors.ville.ordre.slice(decors.ville.colonnes).forEach((i) => { ville.voile[i] = 0.8; });
        const [x, y, z] = scene.arrivee(ville, exemple), a = ville.g.placeB[exemple * 4 + 3];
        scene.aller({ cible: [x, y + 0.75, z], distance: scene.etroit ? 7.6 : 7.2, lacet: a + 0.12, pente: 0.10, angle: 0.62, glisse: scene.couche ? [0.52, -0.1] : scene.etroit ? [0, -0.36] : [0.12, -0.42], libre: 3 }, premier ? 0 : 3);
        attente = scene.apres(calme() ? 0.6 : 4.4, () => scene.tomber(ville, exemple, "l"));
      },
    },
    seize: { entrer() { etat({ chutes: "toutes" }); baisser(); poser({ vole: 2.4 }); } },
    janvier: { entrer() { etat(); poser(); attente = scene.apres(1.5, () => [...liste("sismo")].forEach((i, k) => scene.apres(k * 0.017, () => { if (conducteur.nom === "janvier") ville.phare[i] = 1; }))); } },
    sept: { entrer({ encore }) { const l = liste("sismo"); etat({ phares: l }); poser(); passer({ phares: l, retard: encore ? 0.8 : 1.3 }); } },
    qui: { entrer() { etat({ chutes: "toutes" }); poser(); choisir(qui); } },
    tri: { entrer() { etat({ chutes: "toutes" }); poser({ rangees: true }); surveiller(combien); } },
  };
  for (const p of Object.values(pas)) { p.sortir = finir; p.avancer = avancer; }
  return { pas, exemple, poser, etat, revoir() { trie = !trie; } };
}
