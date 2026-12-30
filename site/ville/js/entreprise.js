// Chercher une entreprise et dessiner sa vie : chaque annonce légale est une secousse.
// Rien n'est stocké ici : les données viennent en direct de l'annuaire de l'État et du BODACC.

import { $, annees, couleur, crayon, creer, dateCourte, dateLongue, decimal, lire, mois, nomDeVille, nombre, suivreLargeur, titre, versDate } from "./outils.js";

const ANNUAIRE = "https://recherche-entreprises.api.gouv.fr/search";
const BODACC = "https://bodacc-datadila.opendatasoft.com/api/explore/v2.1/catalog/datasets/annonces-commerciales";

/** La nappe de lignes où se raconte la vie d'une société. Sans elle, un tracé simple prend le relais. */
let scene = null;
export const prendreScene = (vie) => { scene = vie; };

// ---------- les deux sources publiques

export async function chercher(texte, combien = 6) {
  const p = new URLSearchParams({ q: texte, per_page: combien, est_entrepreneur_individuel: "false", minimal: "true", include: "siege,finances,complements" });
  const r = await fetch(`${ANNUAIRE}?${p}`);
  if (r.status === 429) throw new Error("trop de demandes");
  if (!r.ok) return [];
  return (await r.json()).results.filter((e) => !e.complements?.est_entrepreneur_individuel);
}

export async function annonces(siren) {
  const demander = async (forme, limite) => {
    const p = new URLSearchParams({
      where: `registre="${siren}"`, order_by: "dateparution desc", limit: limite,
      select: "id,dateparution,parution,familleavis,typeavis,jugement,modificationsgenerales,depot,acte,url_complete",
    });
    const r = await fetch(`${BODACC}/${forme}?${p}`);
    if (!r.ok) throw new Error(`BODACC : ${r.status}`);
    return r.json();
  };
  // une page suffit presque toujours ; une grande enseigne a des milliers d'annonces, on demande alors le fichier entier
  const page = await demander("records", 100);
  const brutes = page.total_count > 100 ? await demander("exports/json", -1) : page.results;
  return brutes.map(traduire).filter(Boolean).sort((a, b) => a.date - b.date);
}

/** Le jour et le mois sont inversés dans une partie des vieilles annonces : le numéro du journal permet de corriger. */
export function remettreALEndroit(texte, parution) {
  const d = versDate(texte);
  const lu = /^(20\d\d)0([0-2]\d\d)$/.exec(parution ?? "");
  const [m, j] = [d.getUTCMonth() + 1, d.getUTCDate()];
  if (!lu || j > 12) return d;
  const attendue = Date.UTC(Number(lu[1]), 0, 1 + Math.round((Number(lu[2]) * 365) / 250));
  const inverse = new Date(Date.UTC(d.getUTCFullYear(), j - 1, m));
  const ecart = (x) => Math.abs(x - attendue) / 86_400_000;
  return ecart(inverse) + 10 < ecart(d) ? inverse : d;
}

/**
 * Beaucoup d'annonces sont rangées sous « Autre jugement » : c'est le début du texte qui dit ce qui s'est passé.
 * Mêmes règles, dans le même ordre, que collecte/sql/collective.sql.
 */
export function etapeLue(texte) {
  const t = (texte ?? "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  const [court, long] = [t.slice(0, 300), t.slice(0, 500)];
  if (/rectifi|reouverture|reprise de la procedure|infirm/.test(court)) return "autre";
  if (/^(jugement |ordonnance )?(de |prononcant (la )?|portant )?(la )?clotur/.test(t.slice(0, 120))) return "cloture";
  if (/conversion.{0,120}en liquidation|liquidation judiciaire[a-z ]{0,40}(sur|par|apres) (la )?(conversion|resolution)|resolution du plan.{0,160}liquidation/.test(long)) return "conversion";
  if (/arret(e|ant|er) (un|le) plan de (redressement|sauvegarde|continuation|traitement)/.test(court)) return "plan";
  if (/ouvre les operations de la liquidation|(prononc|ouvr|ouvert)[a-z]*[a-z0-9'’ .,/]{0,60}liquidation judiciaire/.test(long)) return "liquidation";
  if (/(prononc|ouvr|ouvert)[a-z]*[a-z0-9'’ .,/]{0,60}redressement/.test(long)) return "redressement";
  if (/(prononc|ouvr|ouvert)[a-z]*[a-z'’ ]{0,45}sauvegarde/.test(long)) return "sauvegarde";
  return null;
}

const DIRE_ETAPE = {
  liquidation: "Ouverture d'une liquidation judiciaire",
  redressement: "Ouverture d'un redressement judiciaire",
  sauvegarde: "Ouverture d'une sauvegarde",
  conversion: "Conversion en liquidation judiciaire",
  plan: "Plan arrêté par le tribunal",
  cloture: "Clôture de la procédure",
};

/** « procÃ©dure » redevient « procédure » : une partie des annonces de 2016 à 2018 est abîmée à la source. Même chose que entrepot/macros/reparer.sql. */
const ABIMEES = "€\u0081‚ƒ„…†‡ˆ‰Š‹Œ\u008dŽ\u008f\u0090‘’“”•–—˜™š›œ\u009džŸ";
export const reparer = (t) => t.replace(/([ÂÃ])(.)/gs, (tout, a, b) => {
  const rang = ABIMEES.indexOf(b);
  const octet = rang >= 0 ? 0x80 + rang : b === " " ? 0xa0 : b.charCodeAt(0);
  return octet >= 0x80 && octet <= 0xbf ? String.fromCharCode((a === "Ã" ? 0xc0 : 0x80) + (octet & 0x3f)) : tout;
});
const lireBloc = (t) => { try { return JSON.parse(t, (_, v) => (typeof v === "string" ? reparer(v) : v)) ?? {}; } catch { return {}; } };

/** Une annonce brute devient : quand, quoi, et avec quelle force elle secoue le tracé. */
export function traduire(a) {
  if (!a.dateparution || a.typeavis === "annulation") return null;
  const date = remettreALEndroit(a.dateparution, a.parution);
  const base = { date, id: a.id, sorte: a.familleavis, lien: a.url_complete };
  if (a.familleavis === "dpc") {
    const d = lireBloc(a.depot);
    const cachee = /confidentialit/i.test(d.descriptif ?? "");
    return { ...base, force: 0.24, cloture: d.dateCloture, cachee,
      texte: d.dateCloture ? `Comptes de l'exercice clos le ${dateLongue(d.dateCloture)}${cachee ? ", déposés mais confidentiels" : ""}` : "Dépôt des comptes" };
  }
  if (a.familleavis === "modification") {
    const t = lireBloc(a.modificationsgenerales).descriptif ?? "Modification";
    return { ...base, force: /dissolution|cessation|sommeil/i.test(t) ? 0.7 : 0.45, direction: /administration|représentant|dirigeant|gérant|président/i.test(t), siege: /siège/i.test(t), texte: t.replace(/\s*\.$/, "") };
  }
  if (a.familleavis === "collective") {
    const j = lireBloc(a.jugement);
    const jugement = /^\d{4}-\d\d-\d\d$/.test(j.date ?? "") ? j.date : null;
    const etape = /^autre.*jugement/i.test(j.nature ?? "") ? etapeLue(j.complementJugement) : null;
    const nature = DIRE_ETAPE[etape] ?? j.nature ?? "Procédure collective";
    const ouverture = /ouverture|conversion|résolution du plan.*(liquidation|redressement)/i.test(nature) && !/extension|réouverture/i.test(nature);
    const suite = /^plan arrêté|plan de (redressement|sauvegarde|continuation)/i.test(nature) && !/résolution|modifi|rejet/i.test(nature) ? "plan" : /clôture/i.test(nature) ? "cloture" : null;
    return { ...base, force: ouverture ? 1 : 0.6, grave: true, ouverture, suite, jugement, texte: `${nature}${jugement ? `, le ${dateLongue(jugement)}` : ""}` };
  }
  if (a.familleavis === "creation" || a.familleavis === "immatriculation") return { ...base, force: 0.65, texte: "Immatriculation au registre du commerce" };
  if (a.familleavis === "vente") return { ...base, force: 0.55, texte: lireBloc(a.acte).vente?.categorieVente ?? "Vente ou cession de fonds" };
  if (a.familleavis === "radiation") return { ...base, force: 0.8, texte: "Radiation du registre du commerce" };
  return { ...base, force: 0.35, texte: "Autre annonce" };
}

// ---------- le tracé d'une vie

/** Une secousse : une oscillation qui monte d'un coup puis s'amortit. */
const secousse = (dx, force) => (dx < 0 ? 0 : force * Math.exp(-dx / 7) * Math.sin(dx * 1.45 + 0.6));

export function dessinerVie(canevas, evenements, debut, fin, largeur, viser) {
  const hauteur = largeur < 600 ? 190 : 230;
  const c = crayon(canevas, largeur, hauteur);
  const [gauche, droite, milieu, ampleur] = [6, largeur - 14, hauteur / 2 - 8, hauteur / 2 - 26];
  const x = (d) => gauche + ((d - debut) / (fin - debut)) * (droite - gauche);

  // le papier : une ligne fine par année
  const [a0, a1] = [debut.getUTCFullYear(), fin.getUTCFullYear()];
  const pas = Math.ceil(((a1 - a0 + 1) * 44) / (droite - gauche));
  c.font = "12px 'Mona Sans', sans-serif";
  c.textBaseline = "alphabetic";
  for (let a = a0 + 1; a <= a1; a++) {
    const px = Math.round(x(Date.UTC(a, 0, 1))) + 0.5;
    c.strokeStyle = couleur("filet");
    c.beginPath(); c.moveTo(px, 8); c.lineTo(px, hauteur - 24); c.stroke();
    if ((a1 - a) % pas === 0 && px < droite - 30) { c.fillStyle = couleur("cendre"); c.fillText(a, px + 4, hauteur - 8); }
  }

  const places = evenements.map((e) => ({ e, px: x(e.date) }));
  // clair pour la vie ordinaire, braise à partir du premier jugement
  const rupture = places.find((p) => p.e.grave)?.px ?? Infinity;
  for (const [de, a, encre] of [[gauche, Math.min(rupture, droite), "trait"], [Math.min(rupture, droite), droite, "braise"]]) {
    if (a <= de) continue;
    c.strokeStyle = couleur(encre);
    c.lineWidth = 1.5;
    c.lineJoin = "round";
    c.beginPath();
    for (let px = de; px <= a; px += 0.5) {
      let [vie, crise, ensemble] = [0, 0, 0];
      for (const p of places) if (px >= p.px && px < p.px + 60) { if (p.e.grave) crise += secousse(px - p.px, p.e.force); else { vie += secousse(px - p.px, p.e.force); ensemble++; } }
      // une grande enseigne publie sans arrêt : au-delà de quatre annonces à la fois, on calme le tracé pour qu'il reste lisible
      vie = vie / Math.sqrt(Math.max(1, ensemble / 4)) + Math.sin(px * 0.9) * 0.012 + Math.sin(px * 0.37) * 0.01;
      // dix annonces ordinaires le même mois ne doivent jamais secouer plus fort qu'un jugement
      const y = 0.62 * Math.tanh(vie / 0.62) + 1.05 * Math.tanh(crise / 0.95);
      c.lineTo(px, milieu - y * ampleur);
    }
    c.stroke();
  }
  // la plume, au jour d'aujourd'hui
  c.fillStyle = couleur("braise");
  c.beginPath(); c.arc(droite, milieu, 4, 0, 7); c.fill();
  viser.places = places;
  viser.x = x;
}

// ---------- ce que disent les annonces

/** Les signes à regarder, calculés avec les mêmes règles que le modèle. */
export function signes(evenements, entreprise, jour = new Date()) {
  const comptes = evenements.filter((e) => e.cloture).sort((a, b) => versDate(a.cloture) - versDate(b.cloture));
  const dernier = comptes.at(-1);
  const recents = evenements.filter((e) => mois(e.date, jour) <= 24);
  const age = annees(entreprise.date_creation, jour);
  const procedure = evenements.filter((e) => e.grave && e.ouverture).at(-1);
  return {
    age,
    dernier,
    sansComptes: dernier ? mois(dernier.cloture, jour) >= 24 : age >= 2.5,
    comptesCaches: Boolean(dernier?.cachee),
    direction: recents.filter((e) => e.direction && mois(e.date, jour) <= 12).length,
    siege: recents.filter((e) => e.siege).length,
    procedure,
    // ce que le tribunal a décidé ensuite : un plan (la société continue) ou la clôture
    suite: procedure && evenements.filter((e) => e.suite && e.date >= procedure.date).at(-1),
  };
}

const DIRE_COMPTES = {
  jeune: "trop jeunes pour avoir déposé des comptes",
  absents: "sans comptes publiés depuis deux ans",
  caches: "avec des comptes déposés mais confidentiels",
  publics: "avec des comptes publics et à jour",
};

/** Les sociétés du même secteur, du même âge et dans le même état de comptes : combien sont tombées en un an ? */
export async function comparables(entreprise, s) {
  const [d, france] = await Promise.all([lire("donnees/comparables.json"), lire("donnees/france.json")]);
  const secteur = france.divisions[(entreprise.activite_principale ?? "").slice(0, 2)]?.[0] ?? "XX";
  const comptes = s.sansComptes ? "absents" : !s.dernier ? "jeune" : s.comptesCaches ? "caches" : "publics";
  const bornes = d.tranches_age;
  const rang = bornes.findLastIndex((b) => s.age >= b);
  const case_ = d.groupes[secteur]?.[comptes]?.[rang];
  if (!case_ || s.age < 0) return null;
  const age = rang === bornes.length - 1 ? `de plus de ${bornes[rang]} ans` : rang === 0 ? "de moins d'un an" : `de ${bornes[rang]} à ${bornes[rang + 1]} ans`;
  return {
    taux: case_[1], observees: case_[0], moyenne: d.moyenne,
    nom: `${france.secteurs.find((x) => x.code === secteur)?.nom ?? "Tous secteurs"}, ${age}, ${DIRE_COMPTES[comptes]}`,
  };
}

// ---------- la fiche

const AIDE = "Chaque pic est une annonce légale. Touchez-en un pour la lire.";

export async function montrer(entreprise) {
  const zone = $("#fiche");
  const nom = creer("h2", { tabindex: -1 }, entreprise.nom_complet);
  zone.replaceChildren(creer("article", { class: "fiche" }, nom, creer("p", { class: "etat" }, "Lecture des annonces légales…")));
  nom.focus({ preventScroll: true });
  if (scene) scene.monde.tenir = true;
  zone.scrollIntoView({ block: "start" });
  history.replaceState(null, "", `#${entreprise.siren}`); // l'adresse de la page mène droit à cette société

  let liste;
  try { liste = await annonces(entreprise.siren); } catch {
    if (scene) scene.monde.tenir = false;
    zone.firstChild.lastChild.textContent = "Le BODACC ne répond pas pour le moment. Réessayez dans une minute.";
    return;
  }
  const france = await lire("donnees/france.json");
  const s = signes(liste, entreprise);
  const groupe = await comparables(entreprise, s);
  const metier = france.divisions[(entreprise.activite_principale ?? "").slice(0, 2)]?.[1];
  const ville = entreprise.siege?.libelle_commune;
  const cessee = entreprise.etat_administratif === "C";
  const debut = new Date(Math.max(Date.UTC(2008, 0, 1), Math.min(versDate(entreprise.date_creation ?? "2008-01-01"), liste[0]?.date ?? Infinity)));
  const fin = new Date();
  const legende = creer("p", { class: "lue" }, AIDE);

  zone.replaceChildren(creer("article", { class: "fiche" },
    nom,
    creer("p", { class: "etat" }, [
      `SIREN ${entreprise.siren.replace(/(\d{3})(?=\d)/g, "$1 ")}`,
      metier?.toLowerCase(), ville && nomDeVille(ville),
      entreprise.date_creation && `créée le ${dateLongue(entreprise.date_creation)}`,
    ].filter(Boolean).join(", ")),
    verdict(s, cessee, entreprise),
    creer("figure", { class: "vie" }, legende),
    creer("div", { class: "deux" },
      creer("div", {}, creer("h3", {}, "Ce que disent les annonces"), creer("ul", { class: "faits" }, ...faits(s, liste, entreprise).map((f) => creer("li", {}, f)))),
      groupe && !s.procedure && !cessee ? comparer(groupe) : null),
    creer("details", { class: "annonces" }, creer("summary", {}, `Toutes les annonces (${nombre(liste.length)})`), tableau(liste)),
    creer("button", { type: "button", class: "autre", onclick: () => { scrollTo({ top: 0 }); $("#champ").value = ""; $("#champ").focus({ preventScroll: true }); } }, "Vérifier une autre société")));

  const dire = `Tracé des ${liste.length} annonces légales de ${entreprise.nom_complet}`;
  const lireAnnonce = (a) => { legende.textContent = a ? `${dateLongue(a.date)} : ${a.texte}` : AIDE; };
  if (scene) {
    legende.before(scene.cadre);
    scene.cadre.setAttribute("aria-label", dire);
    scene.raconter(liste, debut, fin);
    for (const sorte of ["pointermove", "pointerdown"]) scene.cadre[`on${sorte}`] = (e) => { const a = scene.viser(e); if (a) lireAnnonce(a); };
    scene.cadre.onpointerleave = () => scene.viser(null);
  } else {
    const canevas = creer("canvas", { role: "img", "aria-label": dire }), viser = {};
    legende.before(canevas);
    suivreLargeur(canevas.parentElement, (l) => dessinerVie(canevas, liste, debut, fin, l, viser));
    const lireSecousse = (e) => {
      const x = e.clientX - canevas.getBoundingClientRect().left;
      const proche = viser.places.reduce((a, p) => (Math.abs(p.px - x) < Math.abs((a?.px ?? 1e9) - x) ? p : a), null);
      if (proche && Math.abs(proche.px - x) < 24) lireAnnonce(proche.e);
    };
    canevas.addEventListener("pointermove", lireSecousse);
    canevas.addEventListener("pointerdown", lireSecousse);
  }
}

/** La suite d'une procédure, pour ne pas laisser croire qu'une société sauvée par un plan est encore devant le tribunal. */
export function direSuite(s, avant = "") {
  if (!s.suite) return "";
  const quand = dateLongue(s.suite.jugement ?? s.suite.date);
  return avant + (s.suite.suite === "plan" ? `Le tribunal a ensuite arrêté un plan, le ${quand} : l'activité continue.` : `Procédure clôturée le ${quand}.`);
}

function verdict(s, cessee, entreprise) {
  if (s.procedure) {
    const quand = dateLongue(s.procedure.jugement ?? s.procedure.date);
    const t = s.procedure.texte.toLowerCase();
    const quoi = /liquidation/.test(t) ? "Mise en liquidation judiciaire" : /redressement/.test(t) ? "Placée en redressement judiciaire" : /sauvegarde/.test(t) ? "Placée en sauvegarde" : "Procédure collective ouverte";
    return creer("p", { class: s.suite?.suite === "plan" ? "verdict" : "verdict grave" }, `${quoi} le ${quand}.${direSuite(s, " ")}`);
  }
  if (cessee) return creer("p", { class: "verdict" }, `Cette société a cessé son activité${entreprise.date_fermeture ? ` le ${dateLongue(entreprise.date_fermeture)}` : ""}, sans jugement de faillite publié.`);
  return creer("p", { class: "verdict" }, "Aucun redressement et aucune liquidation judiciaire publiés depuis 2008.");
}

function faits(s, liste, entreprise) {
  const f = [];
  if (s.dernier) f.push(`Derniers comptes connus : exercice clos le ${dateLongue(s.dernier.cloture)}, publiés le ${dateLongue(s.dernier.date)}${s.comptesCaches ? ", confidentiels" : ""}.`);
  else f.push(s.age < 2.5 ? "Pas encore de comptes déposés, c'est normal à cet âge." : "Aucun dépôt de comptes trouvé. La loi l'impose chaque année à presque toutes les sociétés commerciales.");
  if (s.dernier && s.procedure) {
    const silence = Math.floor(mois(s.dernier.cloture, s.procedure.jugement ?? s.procedure.date));
    if (silence >= 18) f.push(`Le jour du jugement, ces comptes avaient déjà ${silence < 36 ? `${silence} mois` : `${Math.floor(silence / 12)} ans`}.`);
  }
  if (s.dernier && s.sansComptes && !s.procedure) f.push(`Plus aucun exercice publié depuis ${Math.floor(mois(s.dernier.cloture, new Date()) / 12)} ans.`);
  if (s.direction) f.push(`${s.direction === 1 ? "Un changement" : `${s.direction} changements`} de direction dans les douze derniers mois.`);
  if (s.siege) f.push(`Siège déménagé ${s.siege === 1 ? "une fois" : `${s.siege} fois`} depuis deux ans.`);
  const exercices = Object.entries(entreprise.finances ?? {}).sort().at(-1);
  if (exercices?.[1]?.ca) f.push(`Chiffre d'affaires public ${exercices[0]} : ${nombre(exercices[1].ca)} €${exercices[1].resultat_net == null ? "" : `, résultat ${nombre(exercices[1].resultat_net)} €`}.`);
  if (!liste.length) f.push("Aucune annonce au BODACC depuis 2008.");
  return f;
}

/** Mille traits, un par société comparable : ceux qui tombent dans l'année sont en braise. */
function comparer(g) {
  const tombent = Math.round(g.taux * 1000), toutes = Math.round(g.moyenne * 1000);
  const peigne = creer("canvas", { class: "peigne", role: "img", "aria-label": `${tombent} traits sur 1 000 sont allumés` });
  const zone = creer("div", {},
    creer("h3", {}, `Sur 1 000 sociétés comme elle, ${tombent} tombent dans l'année.`),
    peigne,
    creer("p", {}, `${g.nom}. Observé sur ${nombre(g.observees)} cas. Toutes sociétés confondues, c'est ${toutes} sur 1 000.`),
    creer("p", { class: "note" }, "Ce chiffre décrit un groupe, pas cette société. Il ne dit pas si elle va bien ou mal."));
  // les mêmes traits à chaque visite, répartis au hasard
  const allumes = new Set();
  for (let h = 2027; allumes.size < tombent;) { h = (Math.imul(h, 1103515245) + 12345) >>> 0; allumes.add((h >>> 12) % 1000); }
  suivreLargeur(zone, (l) => {
    const rangs = l < 460 ? 8 : 5, parRang = 1000 / rangs, h = 24, c = crayon(peigne, l, rangs * (h + 7));
    for (let i = 0; i < 1000; i++) {
      const x = ((i % parRang) + 0.5) * (l / parRang), y = Math.floor(i / parRang) * (h + 7), feu = allumes.has(i), penche = Math.sin(i * 12.9) * 0.7;
      c.strokeStyle = couleur(feu ? "braise" : "trait"); c.globalAlpha = feu ? 1 : 0.3 + 0.14 * Math.sin(i * 7.3); c.lineWidth = feu ? 1.8 : 1;
      c.beginPath(); c.moveTo(x - penche, y + 1); c.lineTo(x + penche, y + h); c.stroke();
    }
  });
  return zone;
}

const tableau = (liste) => creer("div", { class: "defile" }, creer("table", {},
  creer("tbody", {}, ...[...liste].reverse().map((e) => creer("tr", {},
    creer("td", { class: "jour" }, e.lien ? creer("a", { href: e.lien, rel: "noopener" }, dateCourte(e.date)) : dateCourte(e.date)),
    creer("td", { class: e.grave ? "feu" : null }, titre(e.texte)))))));

// ---------- la recherche

export function brancherRecherche() {
  const [champ, propositions] = [$("#champ"), $("#propositions")];
  let demande = 0, minuterie;

  async function proposer(texte, ouvrirSeul) {
    const moi = ++demande;
    if (texte.trim().length < 3) { propositions.replaceChildren(); return; }
    let trouvees;
    try { trouvees = await chercher(texte.trim()); } catch { trouvees = null; }
    if (moi !== demande) return;
    if (!trouvees) { propositions.replaceChildren(creer("li", {}, "L'annuaire des entreprises ne répond pas. Réessayez dans quelques secondes.")); return; }
    if (!trouvees.length) { propositions.replaceChildren(creer("li", {}, "Aucune société trouvée. Essayez avec le SIREN, les 9 premiers chiffres du SIRET.")); return; }
    if (ouvrirSeul && trouvees.length === 1) { propositions.replaceChildren(); montrer(trouvees[0]); return; }
    propositions.replaceChildren(...trouvees.map((e) => creer("li", {}, creer("button", {
      type: "button", onclick: () => { propositions.replaceChildren(); champ.value = e.nom_complet; montrer(e); },
    }, creer("strong", {}, e.nom_complet), creer("span", {}, [e.siren, e.siege?.libelle_commune && nomDeVille(e.siege.libelle_commune), e.etat_administratif === "C" && "activité cessée"].filter(Boolean).join(", "))))));
  }

  champ.addEventListener("input", () => { clearTimeout(minuterie); minuterie = setTimeout(() => proposer(champ.value, false), 280); });
  $("#recherche").addEventListener("submit", (e) => {
    e.preventDefault(); clearTimeout(minuterie);
    if (champ.value.trim()) { proposer(champ.value, true); return; }
    champ.value = "Camaïeu"; proposer("345086177", true); // rien d'écrit : on montre un exemple
  });
  const suivreAdresse = () => { const siren = /^#(\d{9})$/.exec(location.hash)?.[1]; if (siren) { champ.value = siren; proposer(siren, true); } };
  suivreAdresse();
  addEventListener("hashchange", suivreAdresse);
  for (const b of document.querySelectorAll("[data-siren]")) b.addEventListener("click", () => { champ.value = b.textContent; clearTimeout(minuterie); proposer(b.dataset.siren, true); });
}
