// Lire une vraie entreprise : la trouver dans l'annuaire de l'État, puis comprendre ses annonces légales au BODACC.
// Rien n'est stocké ici : les deux services publics répondent en direct.

import { annees, dateLongue, euros, lire, mois, versDate } from "./outils.js";
import { L, secteur as nomDeSecteur } from "./langue.js";

const ANNUAIRE = "https://recherche-entreprises.api.gouv.fr/search";
const BODACC = "https://bodacc-datadila.opendatasoft.com/api/explore/v2.1/catalog/datasets/annonces-commerciales";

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

// Le journal officiel n'écrit qu'en français : en anglais, on dit l'essentiel de chaque annonce.
const NATURES_EN = [
  [/extension/i, "Proceedings extended to another company"], [/créances/i, "List of claims filed"], [/rétablissement professionnel/i, "Debt relief procedure"], [/conversion.*liquidation/i, "Converted to liquidation"],
  [/résolution du plan.*liquidation/i, "Plan cancelled, liquidation opened"], [/résolution du plan.*redressement/i, "Plan cancelled, receivership opened"], [/résolution/i, "Plan cancelled"],
  [/ouverture.*liquidation/i, "Liquidation opened"], [/ouverture.*redressement/i, "Receivership opened"], [/ouverture.*sauvegarde/i, "Court protection opened"],
  [/clôture.*insuffisance/i, "Proceedings closed, not enough assets"], [/clôture.*extinction/i, "Proceedings closed, debts paid"], [/clôture/i, "Proceedings closed"],
  [/modifi.*plan/i, "Plan amended"], [/plan de (redressement|continuation)/i, "Recovery plan approved"], [/plan de sauvegarde/i, "Protection plan approved"], [/plan de cession/i, "Sale plan approved"], [/plan/i, "Plan approved by the court"],
  [/interdiction|faillite personnelle/i, "Sanction ruling"], [/cessation des paiements/i, "Insolvency date changed"], [/liquidation/i, "Liquidation ruling"], [/redressement/i, "Receivership ruling"], [/sauvegarde/i, "Court protection ruling"],
];
const MODIFICATIONS_EN = [[/administration|représentant|dirigeant|gérant|président/i, "management"], [/siège/i, "head office"], [/capital/i, "capital"], [/dénomination|désignation|sigle|nom commercial/i, "name"], [/activité|objet social/i, "activity"], [/forme juridique/i, "legal form"], [/adresse/i, "address"], [/établissement/i, "sites"], [/exercice/i, "financial year"], [/fusion|scission|apport/i, "merger"], [/dissolution/i, "dissolution"]];
const jugementEn = (t) => NATURES_EN.find(([r]) => r.test(t))?.[1] ?? "Court ruling";
const modificationEn = (t) => { const quoi = MODIFICATIONS_EN.filter(([r]) => r.test(t)).map(([, m]) => m); return quoi.length ? `Change: ${quoi.join(", ")}` : "Change in the register"; };

/** Une annonce brute devient : quand, quoi, et si c'est grave. Son `texte` se lit dans la langue de la page. */
export function traduire(a) {
  if (!a.dateparution || a.typeavis === "annulation") return null;
  const date = remettreALEndroit(a.dateparution, a.parution);
  const base = { date, id: a.id, sorte: a.familleavis, lien: a.url_complete };
  if (a.familleavis === "dpc") {
    const d = lireBloc(a.depot);
    const cachee = /confidentialit/i.test(d.descriptif ?? "");
    return { ...base, cloture: d.dateCloture, cachee, get texte() {
      if (!d.dateCloture) return L("Dépôt des comptes", "Accounts filed"); const le = dateLongue(d.dateCloture);
      return L(`Comptes de l'exercice clos le ${le}${cachee ? ", déposés mais confidentiels" : ""}`, `Accounts for the year ended ${le}${cachee ? ", filed but confidential" : ""}`);
    } };
  }
  if (a.familleavis === "modification") {
    const t = lireBloc(a.modificationsgenerales).descriptif ?? "Modification";
    return { ...base, direction: /administration|représentant|dirigeant|gérant|président/i.test(t), siege: /siège/i.test(t), get texte() { return L(t.replace(/\s*\.$/, ""), modificationEn(t)); } };
  }
  if (a.familleavis === "collective") {
    const j = lireBloc(a.jugement);
    const jugement = /^\d{4}-\d\d-\d\d$/.test(j.date ?? "") ? j.date : null;
    const etape = /^autre.*jugement/i.test(j.nature ?? "") ? etapeLue(j.complementJugement) : null;
    const nature = DIRE_ETAPE[etape] ?? j.nature ?? "Procédure collective";
    const ouverture = /ouverture|conversion|résolution du plan.*(liquidation|redressement)/i.test(nature) && !/extension|réouverture|créances/i.test(nature);
    const suite = /^plan arrêté|plan de (redressement|sauvegarde|continuation)/i.test(nature) && !/résolution|modifi|rejet/i.test(nature) ? "plan" : /clôture/i.test(nature) ? "cloture" : null;
    return { ...base, grave: true, ouverture, suite, jugement, nature, get texte() { return `${L(nature, jugementEn(nature))}${jugement ? `, ${L("le ", "")}${dateLongue(jugement)}` : ""}`; } };
  }
  if (a.familleavis === "creation" || a.familleavis === "immatriculation") return { ...base, get texte() { return L("Immatriculation au registre du commerce", "Entered in the trade register"); } };
  if (a.familleavis === "vente") { const quoi = lireBloc(a.acte).vente?.categorieVente ?? "Vente ou cession de fonds"; return { ...base, get texte() { return L(quoi, "Sale or purchase of a business"); } }; }
  if (a.familleavis === "radiation") return { ...base, get texte() { return L("Radiation du registre du commerce", "Removed from the trade register"); } };
  return { ...base, get texte() { return L("Autre annonce", "Other notice"); } };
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
  jeune: ["trop jeunes pour avoir déposé des comptes", "too young to have filed accounts"],
  absents: ["sans comptes publiés depuis deux ans", "no accounts published for two years"],
  caches: ["avec des comptes déposés mais confidentiels", "accounts filed but confidential"],
  publics: ["avec des comptes publics et à jour", "accounts public and up to date"],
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
  const nom = france.secteurs.find((x) => x.code === secteur)?.nom ?? "Tous secteurs", [de, a] = [bornes[rang], bornes[rang + 1]];
  return { taux: case_[1], observees: case_[0], moyenne: d.moyenne, get nom() {
    const age = rang === bornes.length - 1 ? L(`de plus de ${de} ans`, `over ${de} years old`) : rang === 0 ? L("de moins d'un an", "under a year old") : L(`de ${de} à ${a} ans`, `${de} to ${a} years old`);
    return `${nomDeSecteur(nom)}, ${age}, ${L(...DIRE_COMPTES[comptes])}`;
  } };
}

// ---------- le dire simplement

/** La suite d'une procédure, pour ne pas laisser croire qu'une société sauvée par un plan est encore devant le tribunal. */
export function direSuite(s, avant = "") {
  if (!s.suite) return "";
  const quand = dateLongue(s.suite.jugement ?? s.suite.date);
  return avant + (s.suite.suite === "plan" ? L(`Le tribunal a ensuite arrêté un plan, le ${quand} : l'activité continue.`, `The court then approved a plan on ${quand}: the business goes on.`) : L(`Procédure clôturée le ${quand}.`, `Proceedings closed on ${quand}.`));
}

/** Ce qu'il faut retenir, en une phrase, et l'état de son rideau : ouvert, à moitié, tombé ou éteint. */
export function verdict(s, entreprise) {
  if (s.procedure) {
    const t = s.procedure.nature.toLowerCase(), sauvee = s.suite?.suite === "plan";
    const [fr, en, rideau] = /liquidation/.test(t) ? ["liquidation judiciaire", "in liquidation", "tombe"] : /redressement/.test(t) ? ["redressement judiciaire", "in receivership", "moitie"] : /sauvegarde/.test(t) ? ["sauvegarde", "under court protection", "moitie"] : [null, null, "moitie"];
    return { rideau: sauvee ? "ouvert" : rideau, grave: !sauvee, get phrase() {
      const quand = dateLongue(s.procedure.jugement ?? s.procedure.date);
      if (!fr) return `${L(`Procédure collective ouverte le ${quand}.`, `Insolvency proceedings opened on ${quand}.`)}${direSuite(s, " ")}`;
      // sauvée par un plan ou procédure finie : on parle au passé
      return s.suite ? `${L(`Placée en ${fr} le ${quand}.`, `Placed ${en} on ${quand}.`)}${direSuite(s, " ")}` : L(`En ${fr} depuis le ${quand}.`, `${en[0].toUpperCase()}${en.slice(1)} since ${quand}.`);
    } };
  }
  if (entreprise.etat_administratif === "C") return { rideau: "eteint", grave: false, get phrase() { const le = entreprise.date_fermeture && dateLongue(entreprise.date_fermeture); return L(`Elle a cessé son activité${le ? ` le ${le}` : ""}, sans jugement de faillite publié.`, `It stopped trading${le ? ` on ${le}` : ""}, with no bankruptcy ruling published.`); } };
  return { rideau: "ouvert", grave: false, get phrase() { return L("Aucun redressement et aucune liquidation publiés depuis 2008.", "No receivership and no liquidation published since 2008."); } };
}

export function faits(s, liste, entreprise) {
  const f = [];
  if (s.dernier) { const [clos, le] = [dateLongue(s.dernier.cloture), dateLongue(s.dernier.date)]; f.push(L(`Derniers comptes connus : exercice clos le ${clos}, publiés le ${le}${s.comptesCaches ? ", confidentiels" : ""}.`, `Last known accounts: year ended ${clos}, published on ${le}${s.comptesCaches ? ", confidential" : ""}.`)); }
  else f.push(s.age < 2.5 ? L("Pas encore de comptes déposés, c'est normal à cet âge.", "No accounts filed yet, which is normal at this age.") : L("Aucun dépôt de comptes trouvé. La loi l'impose chaque année à presque toutes les sociétés commerciales.", "No accounts found. French law requires nearly every commercial company to file them each year."));
  if (s.dernier && s.procedure) {
    const silence = Math.floor(mois(s.dernier.cloture, s.procedure.jugement ?? s.procedure.date));
    if (silence >= 18) f.push(L(`Le jour du jugement, ces comptes avaient déjà ${silence < 36 ? `${silence} mois` : `${Math.floor(silence / 12)} ans`}.`, `On the day of the ruling, those accounts were already ${silence < 36 ? `${silence} months` : `${Math.floor(silence / 12)} years`} old.`));
  }
  if (s.dernier && s.sansComptes && !s.procedure) { const n = Math.floor(mois(s.dernier.cloture, new Date()) / 12); f.push(L(`Plus aucun exercice publié depuis ${n} ans.`, `No accounts published for ${n} years.`)); }
  if (s.direction) f.push(L(`${s.direction === 1 ? "Un changement" : `${s.direction} changements`} de direction dans les douze derniers mois.`, `${s.direction === 1 ? "One change" : `${s.direction} changes`} of management in the last twelve months.`));
  if (s.siege) f.push(L(`Siège déménagé ${s.siege === 1 ? "une fois" : `${s.siege} fois`} depuis deux ans.`, `Head office moved ${s.siege === 1 ? "once" : `${s.siege} times`} in the last two years.`));
  const exercices = Object.entries(entreprise.finances ?? {}).sort().at(-1);
  if (exercices?.[1]?.ca) { const [an, { ca, resultat_net: net }] = exercices; f.push(L(`Chiffre d'affaires public ${an} : ${euros(ca)}${net == null ? "" : `, résultat ${euros(net)}`}.`, `Public ${an} turnover: ${euros(ca)}${net == null ? "" : `, net result ${euros(net)}`}.`)); }
  if (!liste.length) f.push(L("Aucune annonce au BODACC depuis 2008.", "No legal notice since 2008."));
  return f;
}
