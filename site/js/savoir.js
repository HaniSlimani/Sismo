// Quelques questions posées à toute la France, dessinées comme une ligne de tours la nuit : une fenêtre rouge, une faillite sur 1 000.

import { $, ecrire, nombre } from "./outils.js";
import { enLettres } from "./dire.js";
import { FAMILLES } from "./vitrines.js";

const ECART = 0.62, ANGLE = 0.62, T = Math.tan(ANGLE / 2);

export function savoir({ scene, questions, signes: observes, modele, mots }) {
  const N = 21, tours = scene.creer("tours", Array.from({ length: N + 1 }, () => ({ f: "bureau" })), () => 0), { g } = tours; // la dernière place est pour le quai
  const sur1000 = (t) => Math.round(t * 1000);
  // par âge : chaque année jusqu'à 20 ans, un âge sur deux ou sur cinq quand l'écran est étroit
  const ages = questions.age.map(([a, n, t]) => ({ a, n, v: sur1000(t) })), signes = questions.nombre_de_signes.map(([k, n, t]) => ({ k, n, v: sur1000(t) }));
  let montre = [], etiquettes = [], vu = null;

  /** Où tombe le pied des tours dans l'écran, et la part de la hauteur que le texte leur laisse. */
  const pied = () => (scene.etroit ? 0.83 : 0.84), place = () => (scene.couche ? 0.66 : Math.min(0.50, pied() - scene.sous($(".pas.ici"), 14)));

  /** Dresse les tours : autant de fenêtres rouges que de faillites pour 1 000 entreprises. */
  function dresser(liste, { etage, fenetres = 2, ecart = ECART, bleu = 0 }) {
    montre = liste; const LARGE = 0.65 * fenetres, haut = Math.ceil(Math.max(...liste.map((x) => x.v)) / fenetres) * etage + 1.2;
    // sur un petit écran, la hauteur oblige à reculer : on écarte les tours pour que les mots du dessous ne se touchent pas
    if (scene.etroit) { const libre = (scene.L / scene.H) * ((haut + 0.4) / place() - 2.8 * T) - 1.4; ecart = Math.max(ecart, Math.min(ecart * 2.6, (libre - liste.length * LARGE) / (liste.length - 1))); }
    const total = liste.length * LARGE + (liste.length - 1) * ecart;
    for (let i = 0; i < N; i++) {
      const x = liste[i], k = i * 4, etages = x ? Math.ceil(x.v / fenetres) + 1 + ((i * 5) % 3 === 0 ? 1 : 0) : 0;
      g.corps.set([LARGE, etages * etage + 0.10, 0.05, 11 + i * 3.7], k); g.genre.set([FAMILLES.indexOf("bureau"), x?.v ?? 0, fenetres === 4 ? 4 : 3, etage], k);
      g.placeA.set(x ? [-total / 2 + LARGE / 2 + i * (LARGE + ecart), 0, 0, 0] : [0, -500, 0, 0], k); g.etat[k + 1] = 0; tours.rouge[i] = 0; tours.chute[i] = 0; tours.phare[i] = g.etat[k + 2] = x?.bleu ?? bleu;
    }
    g.corps.set([240, 0, 0, 3], N * 4); g.genre.set([7, 0, 3, 1], N * 4); g.placeA.set([0, -0.02, 0, 0], N * 4);
    g.placeB.set(g.placeA); for (const t of ["corps", "genre", "placeA", "placeB"]) g.sale.add(t);
    return { large: total, haut };
  }

  /** L'endroit d'où toutes les tours tiennent sous le texte. */
  function cadre({ large, haut }) {
    const distance = Math.max((large / 2 + 0.7) / (T * (scene.L / scene.H) * scene.part) + 1.4, (haut + 0.4) / (2 * T * place()));
    return { cible: [0, 2 * T * distance * (pied() - 0.5), 0], distance, lacet: 0, pente: 0.05, angle: ANGLE, glisse: [1 - scene.part, 0], libre: 1.4 };
  }

  // les tours ne ferment pas : leur « rouge » monte, et les fenêtres s'allument une à une
  function allumer() {
    montre.forEach((x, i) => scene.apres(0.5 + i * 0.09, () => { tours.rouge[i] = 1; tours.chute[i] = 0.0001; }));
  }
  function entrer(liste, forme, legende) {
    return ({ premier }) => {
      const taille = dresser(liste(), forme()), p = cadre(taille), d = { reglages: { colline: [0, 0.6, 0, 400], bassin: [420, 330, 1.5, -1.0], horizon: -0.02, loin: [60, 200] } };
      scene.montrer(d, "tours", "autourTours"); scene.ombreVoulue = 0.3; scene.basVoulu = 0.6; scene.ailleurs = null; scene.aller(p, premier ? 0 : 0.01);
      allumer(); etiquettes = legende(montre);
    };
  }
  const sortir = () => { mots.vider(); etiquettes = []; vu = null; };

  const choisirAges = () => { const l = scene.couche || scene.L / scene.H < 0.8 ? [0, 2, 4, 6, 8, 10, 15, 20] : ages.slice(0, 21).map((x) => x.a); return ages.filter((x) => l.includes(x.a)); };
  const poser = (texte) => (liste) => liste.map((x, i) => mots.mettre(tours, i, texte(x), null, { duree: 0, sorte: "pied", haut: -0.80, avant: 1.45 }));

  const pires = [...ages].sort((a, b) => b.v - a.v)[0], vieux = ages.find((x) => x.a === 20);
  ecrire($("#dit-age"), `Une fenêtre rouge, c'est une faillite pour 1 000 entreprises de cet âge, en un an. À ${pires.a} ans : ${pires.v}. À 20 ans : ${vieux.v}.`);
  ecrire($("#titre-age"), `L'âge le plus dangereux : ${pires.a} ans.`);
  ecrire($("#dit-signes"), `Comptes arrêtés, fonds propres négatifs, siège déménagé, voisine tombée… Sans aucun de ces signes, ${signes[0].v} entreprises sur 1 000 tombent dans l'année. Avec ${enLettres(signes.at(-1).k)} ou plus, ${signes.at(-1).v}.`);

  // les comptes : ce que l'entreprise en montre, des plus ouvertes à celles qui ont arrêté
  const MONTRE = { publics: ["publiés", "publiés"], caches: ["cachés", "cachés"], jamais: ["jamais déposés", "jamais"], jeune: ["trop jeune", "jeune"], arretes: ["arrêtés", "arrêtés"] };
  const comptes = questions.comptes.map(([c, n, t]) => ({ c, v: sur1000(t) })).sort((a, b) => a.v - b.v), deComptes = (c) => comptes.find((x) => x.c === c).v;
  ecrire($("#dit-comptes"), `Celles qui les publient : ${deComptes("publics")} faillites pour 1 000 dans l'année. Celles qui les déposent mais les cachent : ${deComptes("caches")}. Celles qui ont arrêté d'en déposer : ${deComptes("arretes")}.`);

  // l'examen : une fenêtre pour chaque pour cent des faillites de l'année, trouvé en surveillant une entreprise sur dix
  const note = (nom) => Math.round(modele.rivaux.find((r) => r.nom.includes(nom)).dix * 100), avant = modele.annees.slice(0, -1);
  const rivaux = [{ nom: "au hasard", v: note("hasard") }, { nom: "par métier", v: note("métiers") }, { nom: "les banques", v: note("banques") }, { nom: "Sismo", v: note("Sismo") }];
  ecrire($("#titre-examen"), `Sur toute la France : ${rivaux[3].v} % des faillites.`);
  ecrire($("#dit-examen"), `Voilà ce que Sismo voit venir en surveillant une entreprise sur dix. Une fenêtre, c'est 1 % des ${nombre(modele.chutes)} faillites de ${modele.annee}. Aux examens d'avant : ${avant.map((a) => `${Math.round(a.dix * 100)} % en ${a.annee}`).join(", ")}.`);

  // les signes un par un, du pire au plus anodin, avec la moyenne en bleu pour comparer
  const NOMS = { voisines: ["voisine tombée", "voisine"], sans_comptes: ["plus de comptes", "comptes"], fonds_propres_negatifs: ["dettes > biens", "dettes"], en_retard: ["comptes en retard", "retard"], fermeture: ["site fermé", "fermeture"], siege: ["siège déménagé", "siège"], direction: ["nouveau patron", "patron"] };
  const unParUn = [...observes.signes.filter((s) => NOMS[s.cle]).map((s) => ({ cle: s.cle, taux: s.taux })), { cle: "moyenne", taux: observes.moyenne, bleu: 1 }].sort((a, b) => b.taux - a.taux).map((x) => ({ ...x, v: sur1000(x.taux) }));
  ecrire($("#titre-lesquels"), { voisines: "Le pire signe : une voisine tombée.", sans_comptes: "Le pire signe : plus de comptes." }[unParUn[0].cle] ?? "Du pire signe au plus anodin.");
  const leSigne = (cle) => unParUn.find((x) => x.cle === cle).v;
  ecrire($("#dit-lesquels"), `Quand une entreprise de la même adresse est tombée il y a moins de trois ans, ${leSigne("voisines")} sur 1 000 suivent dans l'année. Changer de patron, lui, n'annonce rien : ${leSigne("direction")} contre ${leSigne("moyenne")}.`);

  const serre = () => scene.etroit || scene.couche;   // peu de largeur : moins de tours, des mots plus courts
  return {
    lesquels: { entrer: entrer(() => unParUn.filter((x) => !serre() || !["fermeture", "siege"].includes(x.cle)), () => (scene.etroit ? { etage: 0.60, ecart: 0.5 } : { etage: 0.86, fenetres: 4, ecart: 1.1 }), poser((x) => (x.bleu ? "moyenne" : NOMS[x.cle][serre() ? 1 : 0]))), sortir },
    examen: { entrer: entrer(() => rivaux, () => ({ bleu: 1, fenetres: scene.etroit ? 2 : 4, ecart: scene.etroit ? 1.5 : 2.2, etage: scene.etroit ? 0.5 : 0.78 }), poser((x) => x.nom)), sortir },
    age: { entrer: entrer(choisirAges, () => ({ etage: scene.etroit ? 0.66 : 0.74 }), poser((x) => (x.a === 20 ? "20 ans" : String(x.a)))), sortir },
    comptes: { entrer: entrer(() => comptes, () => (scene.etroit ? { etage: 0.60, ecart: 0.7 } : { etage: 0.86, fenetres: 4, ecart: 1.9 }), poser((x) => MONTRE[x.c][serre() ? 1 : 0])), sortir },
    signes: { entrer: entrer(() => signes, () => (scene.etroit ? { etage: 0.44 } : { etage: 0.70, fenetres: 4, ecart: 1.5 }), poser((x) => (x.k === 0 ? "0 signe" : x.k === 5 ? "5 ou +" : String(x.k)))), sortir },
  };
}
