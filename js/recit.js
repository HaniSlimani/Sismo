// Le récit : une année dans la ville, racontée en huit pas. Chaque pas dit ce qui est allumé et d'où l'on regarde.

import { $, $$, calme, ecrire, nombre } from "./outils.js";
import { DE_REGION, ans, duree, leMois, procedure, region } from "./dire.js";
import { L, metier, surLangue } from "./langue.js";
import { borner } from "./calcul.js";
import { des } from "./ville.js";

export function recit({ scene, ville, decors, mots, donnees, modele, conducteur }) {
  const { maisons, annee } = donnees, tirer = des(5);
  const tombees = maisons.map((m, i) => ({ i, m })).filter(({ m }) => m.t).map((x) => ({ ...x, quand: x.m.t - 1 + 0.12 + tirer() * 0.76 })).sort((a, b) => a.quand - b.quand);
  // deux chutes trop proches se liraient mal : on les écarte un peu, dans le même ordre
  tombees.forEach((x, k) => { if (k) x.quand = Math.max(x.quand, tombees[k - 1].quand + 0.22); });
  const exemple = tombees.find(({ m }) => m.f === "resto" && m.c === "arretes" && m.q === "l")?.i ?? tombees[0].i;
  const zones = { annee: $(".annee"), mois: $(".mois"), rangee: $(".tombees"), total: $(".total"), rejouer: $(".rejouer") };
  let passe = null, qui = "sismo", combien = 100, graine = 4, trie = false, attente = null;

  // les titres suivent les données : l'étude est refaite chaque année
  surLangue(() => {
    const m = maisons[exemple], mois = `${leMois(m.t - 1)} ${annee}`, vues = tombees.filter(({ i }) => i < 100).length;
    ecrire($("#exemple"), L(
      `Ici, une entreprise de ${m.m.toLowerCase()} ${DE_REGION[m.r] ?? ""}, ouverte depuis ${ans(m.a)}. ${m.cm >= 24 ? `Elle ne publie plus ses comptes depuis ${duree(m.cm)}. ` : ""}En ${mois}, le tribunal ouvre sa liquidation.`,
      `Here, a ${metier(m.m).toLowerCase()} company in ${region(m.r)}, ${ans(m.a)}. ${m.cm >= 24 ? `It stopped publishing its accounts ${duree(m.cm)} ago. ` : ""}In ${mois}, the court puts it into liquidation.`));
    ecrire($("#titre-seize"), L(`${tombees.length} sur ${nombre(maisons.length)}, en un an.`, `${tombees.length} out of ${nombre(maisons.length)}, in one year.`));
    ecrire($("#dit-seize"), L(
      `À l'échelle du pays, ça fait ${nombre(donnees.chutes)} sociétés en ${annee}. Le tribunal a ouvert leur liquidation (rideau fermé) ou leur redressement (rideau à moitié).`,
      `Across France, that is ${nombre(donnees.chutes)} companies in ${annee}. The courts put them into liquidation (shutter down) or receivership (shutter half down).`));
    ecrire($("#titre-sept"), L(`Il en avait vu venir ${vues} sur ${tombees.length}.`, `It saw ${vues} of the ${tombees.length} coming.`));
    ecrire($("#dit-sept"), L(
      `En ne surveillant qu'une entreprise sur dix. Il a appris sur les faillites de 2017 à ${annee - 1}, jamais sur celles de ${annee}.`,
      `While watching only one company in ten. It learned from the bankruptcies of 2017 to ${annee - 1}, never from those of ${annee}.`));
  });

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
    zones.rangee.replaceChildren(); zones.annee.classList.add("la"); zones.rejouer.hidden = true; compter();
  }
  function finir() { passe = null; mots.vider(); scene.oublier(attente); zones.annee.classList.remove("la"); zones.rejouer.hidden = true; }

  /** Le mois, et combien de rideaux sont tombés. */
  function compter() {
    const a = passe; if (!a) return; const n = a.faites, v = a.vues;
    zones.mois.textContent = `${leMois(Math.floor(borner(a.t, 0, 11.9)))} ${annee}`;
    zones.total.textContent = !n ? "\u00a0" : a.phares ? (scene.etroit ? L(`${v} vue${v > 1 ? "s" : ""} venir`, `${v} seen coming`) : L(`${v} vue${v > 1 ? "s" : ""} venir sur ${n}`, `${v} of ${n} seen coming`)) : L(`${n} faillite${n > 1 ? "s" : ""}`, `${n} bankruptc${n > 1 ? "ies" : "y"}`);
  }
  surLangue(compter);

  function avancer(dt) {
    const a = passe; if (!a) return;
    a.t += (dt / a.dure) * 12;
    if (a.t >= 0 && a.t < 12) {
      if (Math.floor(a.t) !== a.mois) { a.mois = Math.floor(a.t); compter(); }
      // la ville s'assombrit au fil de l'année : à la fin, on ne voit plus que les rideaux tombés
      const nuit = (a.t / 12) * 0.8; for (let i = 0; i < ville.n; i++) ville.voile[i] = ville.chute[i] ? 0 : a.phares?.has(i) ? nuit * 0.5 : nuit;
    }
    while (a.faites < tombees.length && tombees[a.faites].quand <= a.t) {
      const { i, m } = tombees[a.faites++], vue = a.phares?.has(i); a.vues += vue ? 1 : 0;
      scene.tomber(ville, i, m.q);
      mots.mettre(ville, i, metier(m.m), `${ans(m.a)}, ${procedure(m.q)}`, { sorte: "rouge", duree: scene.etroit || scene.couche ? 1.5 : 2.4 });
      const e = document.createElement("i"); if (a.phares) e.className = vue ? "vue" : "ratee"; zones.rangee.append(e);
      compter();
    }
    if (a.t >= 12.4 && !a.finie) { a.finie = true; baisser(a.phares); zones.rejouer.hidden = false; }
  }

  /** Le décor de la ville, avec les entreprises au hasard ou rangées par fragilité, et l'endroit d'où on la voit : en entier, ou `pres` d'une boutique. */
  function poser({ rangees = false, vole = 1.8, pres = null, survol = false, coupe = false } = {}) {
    const d = decors.ville, ailleurs = scene.decor !== d, range = rangees !== trie, loin = scene.pose && Math.abs(scene.pose.distance / d.large.distance - 1) < 0.3;
    scene.montrer(d, "ville", "autourVille"); scene.ombreVoulue = 0.4; scene.basVoulu = 0.7;
    // les boutiques changent de place en volant, mais seulement vues de loin : de près, on ne verrait que des murs qui passent
    const vol = range && !ailleurs && loin && !pres; if (range || ailleurs) { trie = rangees; scene.placer(ville, rangees ? d.tri : d.hasard, vol ? 2.6 : 0); }
    const net = coupe || ailleurs || (range && !vol);
    if (!pres) return net && !ailleurs ? scene.couper(d.large) : scene.aller(d.large, vole);
    if (net && survol) { scene.trancher(); scene.aller(d.large, 0); }   // on part de la ville entière, et l'on descend jusqu'à la boutique
    if (net && !survol) scene.couper(pres()); else scene.aller(pres(), survol ? 2.5 : 2.2);
  }

  // ---------- les choix de celui qui regarde

  function choisir(choix) {
    qui = choix; const l = liste(choix);
    for (let i = 0; i < ville.n; i++) ville.phare[i] = l.has(i) ? 1 : 0;
    baisser(l); $$("[data-qui]").forEach((b) => b.setAttribute("aria-pressed", b.dataset.qui === choix)); direQui();
  }
  function direQui() {
    const l = liste(qui), n = tombees.filter(({ i }) => l.has(i)).length;
    const part = (nom) => Math.round(modele.rivaux.find((r) => r.nom.includes(nom)).dix * modele.chutes), nous = part("Sismo"), banques = part("banques"), total = tombees.length;
    ecrire($("#dit-qui"), {
      hasard: L(`${n === 0 ? "Aucune trouvée" : n === 1 ? "1 trouvée" : `${n} trouvées`} sur ${total} avec ce tirage. Touchez encore pour en tirer 100 autres.`, `${n || "None"} found out of ${total} with this draw. Tap again to draw another 100.`),
      banque: L(`Avec la grille de score classique : ${n} trouvées sur ${total}. Une formule simple, et déjà forte.`, `With the classic credit score: ${n} found out of ${total}. A simple formula, and already a strong one.`),
      sismo: L(`${n} trouvées sur ${total}. Sur toute la France : ${nombre(nous)} faillites vues venir, ${nombre(nous - banques)} de plus que les banques.`, `${n} found out of ${total}. Across France: ${nombre(nous)} bankruptcies seen coming, ${nombre(nous - banques)} more than the banks.`),
    }[qui]);
  }
  function surveiller(n) {
    combien = n;
    for (let i = 0; i < ville.n; i++) { ville.phare[i] = 0; ville.voile[i] = ville.chute[i] ? 0 : i < n ? 0.3 : 1; ville.rouge[i] = i < n ? 2 : 1; }
    const c = $("#combien"); c.value = n; c.style.setProperty("--plein", `${((n - 10) / 490) * 100}%`); direTri();
  }
  function direTri() {
    const vues = tombees.filter(({ i }) => i < combien).length;
    ecrire($("#dit-tri"), L(`En bas, les plus fragiles : le rouge s'y entasse. En surveillant les ${combien} premières, on trouve ${vues} des ${tombees.length} faillites.`, `At the bottom, the most fragile: that is where the red piles up. Watching the first ${combien} finds ${vues} of the ${tombees.length} bankruptcies.`));
  }
  surLangue(() => { direQui(); direTri(); });
  $$("[data-qui]").forEach((b) => b.addEventListener("click", () => { if (b.dataset.qui === "hasard" && qui === "hasard") graine++; choisir(b.dataset.qui); }));
  $("#combien").addEventListener("input", (e) => surveiller(Number(e.target.value)));
  zones.rejouer.addEventListener("click", () => conducteur.refaire());

  // les textes sont écrits dès le départ : la page mesure leur hauteur pour placer la ville juste dessous
  choisir("sismo"); surveiller(combien); etat();

  // ---------- les pas

  const pas = {
    depart: { entrer({ encore, premier }) { etat(); poser({ vole: premier ? 0 : 1.8 }); passer({ retard: premier ? 3.4 : encore ? 0.8 : 1.4 }); } },
    rideau: {
      entrer() {
        etat(); poser({ survol: true, pres() {
          const [x, y, z] = scene.arrivee(ville, exemple), a = ville.g.placeB[exemple * 4 + 3];
          return { cible: [x, y + 0.75, z], distance: scene.etroit ? 7.6 : 7.2, lacet: a + 0.12, pente: 0.10, angle: 0.62, glisse: scene.couche ? [0.52, -0.1] : scene.etroit ? [0, -0.36] : [0.12, -0.42], libre: 3 };
        } });
        scene.voiler($('[data-pas="rideau"]'), 0.97); if (!scene.etroit) scene.basVoulu = 0.5;
        // seule la rue du quai reste allumée : les enseignes de derrière passeraient sous le texte
        decors.ville.ordre.slice(decors.ville.colonnes).forEach((i) => { ville.voile[i] = 0.8; });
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
