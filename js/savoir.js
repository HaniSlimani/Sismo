// Quelques questions posées à toute la France, dessinées comme une ligne de tours la nuit : une fenêtre rouge, une faillite sur 1 000.

import { $, ecrire, nombre } from "./outils.js";
import { enLettres } from "./dire.js";
import { L, surLangue } from "./langue.js";
import { FAMILLES } from "./vitrines.js";

const ECART = 0.62, ANGLE = 0.62, T = Math.tan(ANGLE / 2);

export function savoir({ scene, questions, signes: observes, modele, mots }) {
  const N = 21, tours = scene.creer("tours", Array.from({ length: N + 1 }, () => ({ f: "bureau" })), () => 0), { g } = tours; // la dernière place est pour le quai
  const sur1000 = (t) => Math.round(t * 1000);
  // par âge : chaque année jusqu'à 20 ans, un âge sur deux ou sur cinq quand l'écran est étroit
  const ages = questions.age.map(([a, n, t]) => ({ a, n, v: sur1000(t) })), signes = questions.nombre_de_signes.map(([k, n, t]) => ({ k, n, v: sur1000(t) }));
  let montre = [], legende = null;

  /** Où tombe le pied des tours dans l'écran, et la part de la hauteur que le texte leur laisse. */
  const pied = () => (scene.etroit ? 0.83 : 0.84) * scene.vu, place = () => (scene.couche ? 0.66 : Math.min(0.50, pied() - scene.sous($(".pas.ici"), 14)));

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
  function entrer(liste, forme, texte) {
    return ({ premier }) => {
      const taille = dresser(liste(), forme()), p = cadre(taille), d = { reglages: { colline: [0, 0.6, 0, 400], bassin: [420, 330, 1.5, -1.0], horizon: -0.02, loin: [60, 200] } };
      scene.montrer(d, "tours", "autourTours"); scene.ombreVoulue = 0.3; scene.basVoulu = 0.6; scene.ailleurs = null; scene.aller(p, premier ? 0 : 0.01);
      allumer(); legende = texte; nommer();
    };
  }
  /** Un mot sous chaque tour. */
  function nommer() { if (!legende) return; mots.vider(); montre.forEach((x, i) => mots.mettre(tours, i, legende(x), null, { duree: 0, sorte: "pied", haut: -0.80, avant: 1.45 })); }
  const sortir = () => { mots.vider(); legende = null; };

  const choisirAges = () => { const l = scene.couche || scene.L / scene.H < 0.8 ? [0, 2, 4, 6, 8, 10, 15, 20] : ages.slice(0, 21).map((x) => x.a); return ages.filter((x) => l.includes(x.a)); };

  const pires = [...ages].sort((a, b) => b.v - a.v)[0], vieux = ages.find((x) => x.a === 20);
  // les comptes : ce que l'entreprise en montre, des plus ouvertes à celles qui ont arrêté. En français, en court, en anglais, en court
  const MONTRE = { publics: ["publiés", "publiés", "published", "published"], caches: ["cachés", "cachés", "hidden", "hidden"], jamais: ["jamais déposés", "jamais", "never filed", "never"], jeune: ["trop jeune", "jeune", "too young", "young"], arretes: ["arrêtés", "arrêtés", "stopped", "stopped"] };
  const comptes = questions.comptes.map(([c, n, t]) => ({ c, v: sur1000(t) })).sort((a, b) => a.v - b.v), deComptes = (c) => comptes.find((x) => x.c === c).v;

  // l'examen : une fenêtre pour chaque pour cent des faillites de l'année, trouvé en surveillant une entreprise sur dix
  const note = (nom) => Math.round(modele.rivaux.find((r) => r.nom.includes(nom)).dix * 100), avant = modele.annees.slice(0, -1);
  const rivaux = [{ nom: ["au hasard", "by chance"], v: note("hasard") }, { nom: ["par métier", "by trade"], v: note("métiers") }, { nom: ["les banques", "the banks"], v: note("banques") }, { nom: ["Sismo", "Sismo"], v: note("Sismo") }];

  // les signes un par un, du pire au plus anodin, avec la moyenne en bleu pour comparer
  const NOMS = { voisines: ["voisine tombée", "voisine", "fallen neighbour", "neighbour"], sans_comptes: ["plus de comptes", "comptes", "no more accounts", "filings"], fonds_propres_negatifs: ["dettes > biens", "dettes", "debts > assets", "debts"], en_retard: ["comptes en retard", "retard", "late accounts", "late"], fermeture: ["site fermé", "fermeture", "closed site", "closure"], siege: ["siège déménagé", "siège", "moved office", "moved"], direction: ["nouveau patron", "patron", "new director", "director"] };
  const unParUn = [...observes.signes.filter((s) => NOMS[s.cle]).map((s) => ({ cle: s.cle, taux: s.taux })), { cle: "moyenne", taux: observes.moyenne, bleu: 1 }].sort((a, b) => b.taux - a.taux).map((x) => ({ ...x, v: sur1000(x.taux) }));
  const leSigne = (cle) => unParUn.find((x) => x.cle === cle).v;

  surLangue(() => {
    const [n0, n1] = [signes[0].v, signes.at(-1).v], k = enLettres(signes.at(-1).k);
    ecrire($("#titre-examen"), L(`Sur toute la France : ${rivaux[3].v} % des faillites.`, `Across France: ${rivaux[3].v}% of bankruptcies.`));
    ecrire($("#dit-examen"), L(
      `Voilà ce que Sismo voit venir en surveillant une entreprise sur dix. Une fenêtre, c'est 1 % des ${nombre(modele.chutes)} faillites de ${modele.annee}. Aux examens d'avant : ${avant.map((a) => `${Math.round(a.dix * 100)} % en ${a.annee}`).join(", ")}.`,
      `That is what Sismo sees coming by watching one company in ten. One window is 1% of the ${nombre(modele.chutes)} bankruptcies of ${modele.annee}. On earlier tests: ${avant.map((a) => `${Math.round(a.dix * 100)}% in ${a.annee}`).join(", ")}.`));
    ecrire($("#titre-age"), L(`L'âge le plus dangereux : ${pires.a} ans.`, `The most dangerous age: ${pires.a}.`));
    ecrire($("#dit-age"), L(
      `Une fenêtre rouge, c'est une faillite pour 1 000 entreprises de cet âge, en un an. À ${pires.a} ans : ${pires.v}. À 20 ans : ${vieux.v}.`,
      `One red window is one bankruptcy per 1,000 companies of that age, in a year. At ${pires.a} years old: ${pires.v}. At 20: ${vieux.v}.`));
    ecrire($("#dit-comptes"), L(
      `Celles qui les publient : ${deComptes("publics")} faillites pour 1 000 dans l'année. Celles qui les déposent mais les cachent : ${deComptes("caches")}. Celles qui ont arrêté d'en déposer : ${deComptes("arretes")}.`,
      `Companies that publish them: ${deComptes("publics")} bankruptcies per 1,000 in a year. Those that file them but hide them: ${deComptes("caches")}. Those that stopped filing: ${deComptes("arretes")}.`));
    ecrire($("#titre-lesquels"), { voisines: L("Le pire signe : une voisine tombée.", "The worst sign: a fallen neighbour."), sans_comptes: L("Le pire signe : plus de comptes.", "The worst sign: no more accounts.") }[unParUn[0].cle] ?? L("Du pire signe au plus anodin.", "From the worst sign to the mildest."));
    ecrire($("#dit-lesquels"), L(
      `Quand une entreprise de la même adresse est tombée il y a moins de trois ans, ${leSigne("voisines")} sur 1 000 suivent dans l'année. Changer de patron, lui, n'annonce rien : ${leSigne("direction")}, contre ${leSigne("moyenne")} en moyenne.`,
      `When a company at the same address fell less than three years ago, ${leSigne("voisines")} in 1,000 follow within the year. A new director, though, means nothing: ${leSigne("direction")}, against ${leSigne("moyenne")} on average.`));
    ecrire($("#dit-signes"), L(
      `Comptes arrêtés, fonds propres négatifs, siège déménagé, voisine tombée… Sans aucun de ces signes, ${n0} entreprises sur 1 000 tombent dans l'année. Avec ${k} ou plus, ${n1}.`,
      `Accounts stopped, negative equity, a moved head office, a fallen neighbour… With none of these signs, ${n0} companies in 1,000 go under within the year. With ${k} or more, ${n1}.`));
    nommer();
  });

  const serre = () => scene.etroit || scene.couche;   // peu de largeur : moins de tours, des mots plus courts
  const court = (mots) => mots[(serre() || scene.L / montre.length < 145 ? 1 : 0) + L(0, 2)];
  return {
    lesquels: { entrer: entrer(() => unParUn.filter((x) => !serre() || !["fermeture", "siege"].includes(x.cle)), () => (scene.etroit ? { etage: 0.60, ecart: 0.5 } : { etage: 0.86, fenetres: 4, ecart: 1.1 }), (x) => (x.bleu ? L("moyenne", "average") : court(NOMS[x.cle]))), sortir },
    examen: { entrer: entrer(() => rivaux, () => ({ bleu: 1, fenetres: scene.etroit ? 2 : 4, ecart: scene.etroit ? 1.5 : 2.2, etage: scene.etroit ? 0.5 : 0.78 }), (x) => L(...x.nom)), sortir },
    age: { entrer: entrer(choisirAges, () => ({ etage: scene.etroit ? 0.66 : 0.74 }), (x) => (x.a === 20 ? L("20 ans", "20") : String(x.a))), sortir },
    comptes: { entrer: entrer(() => comptes, () => (scene.etroit ? { etage: 0.60, ecart: 0.7 } : { etage: 0.86, fenetres: 4, ecart: 1.9 }), (x) => court(MONTRE[x.c])), sortir },
    signes: { entrer: entrer(() => signes, () => (scene.etroit ? { etage: 0.44 } : { etage: 0.70, fenetres: 4, ecart: 1.5 }), (x) => (x.k === 0 ? L("0 signe", "0 signs") : x.k === 5 ? L("5 ou +", "5 or +") : String(x.k))), sortir },
  };
}
