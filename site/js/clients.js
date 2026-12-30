// Vérifier toute une liste de clients : chacun ouvre sa boutique dans la rue, et les rideaux tombés se voient tout de suite.
// La liste ne quitte pas le navigateur : seuls les numéros partent, un par un, vers les deux services publics.

import { $, creer, dateCourte, ecrire, nombre, titre } from "./outils.js";
import { annonces, chercher, comparables, direSuite, signes, verdict } from "./entreprise.js";
import { L, surLangue } from "./langue.js";
import { panneau } from "./panneau.js";
import { entourer, gradinsPour } from "./scene.js";
import { batir } from "./ville.js";

// Pour montrer : douze enseignes que tout le monde connaît. Leur état est lu en direct, comme pour n'importe quelle liste.
const ENSEIGNES = [["389389545", "Habitat"], ["384560942", "Leroy Merlin"], ["321875205", "San Marina"], ["428560031", "Go Sport"], ["784939688", "Picard"], ["613650373", "Casa"], ["399292994", "Kookaï"], ["500569405", "Decathlon"], ["884276569", "Naf Naf"], ["808529184", "Yves Rocher"], ["413157306", "Minelli"], ["347384570", "Boulanger"]];
const PAUSE = 160; // l'annuaire de l'État accepte 7 demandes par seconde
const MAXIMUM = 60;
const attendre = (ms) => new Promise((r) => setTimeout(r, ms));

/** Vérifie la clé de contrôle d'un SIREN : un chiffre mal recopié est repéré tout de suite. */
export function sirenValide(s) {
  if (!/^\d{9}$/.test(s) || s === "000000000") return false;
  const total = [...s].reverse().reduce((t, c, i) => { const n = Number(c) * (i % 2 ? 2 : 1); return t + (n > 9 ? n - 9 : n); }, 0);
  return total % 10 === 0;
}

/** Accepte ce que les gens collent vraiment : un numéro par ligne, séparés par des virgules ou des espaces, écrits d'un bloc ou « 389 389 545 ». */
export function lireNumeros(texte) {
  const lus = [];
  for (const bout of texte.split(/[^\d .\u00a0\u202f]+/)) {
    let tas = ""; const groupes = bout.split(/[ .\u00a0\u202f]+/).filter(Boolean);
    groupes.forEach((g, i) => {
      tas += g; const suivant = groupes[i + 1];
      // neuf chiffres font un SIREN, sauf si les cinq qui suivent en font un SIRET
      if (tas.length >= 14 || (tas.length >= 9 && !(tas.length === 9 && suivant?.length === 5))) { lus.push(tas); tas = ""; }
    });
    if (tas.length >= 9) lus.push(tas);
  }
  const numeros = [...new Set(lus.map((n) => n.slice(0, 9)))];
  return { bons: numeros.filter(sirenValide), faux: numeros.filter((n) => !sirenValide(n)) };
}

export function clients({ scene, metiers, peindreNom, conducteur }) {
  const champ = $("#numeros"), bouton = $("#liste button"), suivi = $("#avancement"), voir = $("#voir-liste"), v = scene.creer("rue", Array.from({ length: MAXIMUM }, () => ({ f: "boutique" })), () => 0, { graine: 19, bas: true, phares: true }), { g } = v;
  let rue = ENSEIGNES.map(([siren, nom]) => ({ siren, nom, connue: true })), decor = null, demande = 0, lue = false, dire = null;
  /** Écrit où en est la lecture, et saura le redire dans l'autre langue. */
  const suivre = (phrase) => { dire = () => ecrire(suivi, phrase()); dire(); };
  surLangue(() => { dire?.(); voir.textContent = L("Voir la liste", "See the list"); });

  /** Dresse la rue pour ce nombre de clients : plus ils sont nombreux, plus on recule. */
  function dresser() {
    const n = rue.length, r = (scene.L / scene.H) * scene.part, haut = Math.min(0.56, scene.sous($('[data-pas="clients"]'), 16)), zone = [haut, 0.92 * scene.vu];
    const colonnes = Math.max(1, Math.min(n, Math.round(Math.sqrt((n * 1.013 * r) / (zone[1] - zone[0])))));
    decor = gradinsPour(scene, v, { colonnes, nombre: n, ordre: [...Array(n).keys()], zone, pente: 0.22, angle: 0.6, arrondi: 2.4, large: 0.94 }); entourer(scene, decor, "autourRue", 26);
    for (let i = 0; i < MAXIMUM; i++) { if (i >= n) decor.hasard.places[i * 4 + 1] = -500; habiller(i); }
    if (conducteur.nom === "clients") { scene.montrer(decor, "rue", "autourRue"); scene.placer(v, decor.hasard); scene.aller(decor.large, 0.01); }
  }

  /** La boutique d'un client dit où il en est : éteinte tant qu'on n'a rien lu, puis ouverte, à moitié baissée ou tombée. */
  function habiller(i) {
    const c = rue[i], k = i * 4, l = g.corps[k]; if (!c) return;
    batir(g, i, { f: metiers[c.fiche?.activite_principale]?.[1] ?? "boutique" }, peindreNom(c.nom, i + 1), 5 + ((i * 17.3) % 90), { bas: true }); g.corps[k] = l;
    v.voile[i] = 0; v.choisi[i] = 0; v.rouge[i] = 1; v.phare[i] = c.regarder ? 1 : 0; v.eteint[i] = c.rideau && c.rideau !== "eteint" ? 0 : 1; g.sale.add("corps").add("genre");
    const but = { tombe: 1, moitie: 0.52 }[c.rideau] ?? 0; if (v.chute[i] === but) return;
    if (but && c.neuf) scene.tomber(v, i, but === 1 ? "l" : "r"); else { v.chute[i] = but; g.etat[k] = but; }
    c.neuf = false;
  }

  async function resumer(fiche, liste) {
    const s = signes(liste, fiche), v = verdict(s, fiche), groupe = await comparables(fiche, s), dits = () => {
      const faits = [];
      if (s.procedure) faits.push(`${s.procedure.texte}. ${direSuite(s)}`.trim().replace(/\.$/, "")); else if (fiche.etat_administratif === "C") faits.push(L("a cessé son activité", "no longer trading"));
      if (s.sansComptes) faits.push(s.dernier ? L(`derniers comptes connus : ${dateCourte(s.dernier.cloture)}`, `last known accounts: ${dateCourte(s.dernier.cloture)}`) : L("jamais déposé de comptes", "never filed accounts"));
      if (s.direction) faits.push(L("changement de direction dans l'année", "change of management this year"));
      if (s.siege) faits.push(L("siège déménagé depuis deux ans", "head office moved in the last two years"));
      return faits;
    };
    const debout = v.rideau === "ouvert", taux = debout ? groupe?.taux ?? 0 : 0;
    return { fiche, siren: fiche.siren, nom: fiche.nom_complet.replace(/\s*\(.*$/, ""), rideau: v.rideau, grave: v.grave, taux, ordre: { tombe: 3000, moitie: 2000, eteint: 1000, ouvert: 0 }[v.rideau] + taux * 1000 + dits().length, get texte() { return dits().join(L(" ; ", "; ")) || L("rien à signaler dans ses annonces", "nothing to report in its notices"); } };
  }

  /** Lit les annonces de chacun, l'un après l'autre. */
  async function lire(apres = () => "") {
    const moi = ++demande; lue = true; bouton.disabled = true; voir.hidden = true;
    // une demande part toutes les 160 ms, sans attendre la réponse d'avant : les boutiques s'éclairent dès qu'on sait
    let lus = 0; suivre(() => L(`Lecture des annonces de ${rue.length} entreprises…`, `Reading the notices of ${rue.length} companies…`));
    await Promise.all(rue.map(async ({ siren, nom, connue }, n) => {
      await attendre(n * PAUSE); if (moi !== demande) return; let c;
      try {
        const [[fiche], liste] = await Promise.all([chercher(siren, 1), annonces(siren)]);
        c = fiche ? Object.assign(await resumer(fiche, liste), { neuf: true }) : { siren, nom: L("Introuvable", "Not found"), ordre: -1, get texte() { return L("Ce numéro n'est pas dans l'annuaire public.", "This number is not in the public register."); } };
      } catch { c = { siren, nom: L("Pas de réponse", "No answer"), ordre: -1, get texte() { return L("Le service public n'a pas répondu, réessayez plus tard.", "The public service did not answer, try again later."); } }; }
      if (moi !== demande) return; rue[n] = connue ? Object.assign(c, { nom, connue }) : c; habiller(n); lus++; suivre(() => L(`${lus} sur ${rue.length}`, `${lus} of ${rue.length}`));
    }));
    if (moi !== demande) return;
    // parmi ceux qui sont debout, les trois que les chiffres invitent à regarder d'abord ; jamais pour les enseignes de l'exemple
    [...rue].filter((c) => c.taux > 0.0162 && !c.connue).sort((a, b) => b.taux - a.taux).slice(0, 3).forEach((c) => { c.regarder = true; }); rue.forEach((_, i) => habiller(i));
    suivre(() => {
      const n = rue.length, t = rue.filter((c) => c.grave).length, { connue } = rue[0], phare = rue.some((c) => c.regarder);
      return L(`${nombre(n)} ${connue ? "enseignes connues" : n > 1 ? "clients vérifiés" : "client vérifié"}, ${t ? `${t} passé${connue ? "e" : ""}${t > 1 ? "s" : ""} au tribunal` : "rien au tribunal"}.${phare ? " Sous un faisceau, ceux à regarder en premier." : ""}`,
        `${nombre(n)} ${connue ? "well-known brands" : n > 1 ? "customers checked" : "customer checked"}, ${t ? `${t} ended up in bankruptcy court` : "none in bankruptcy court"}.${phare ? " Under a beam: the ones to look at first." : ""}`) + apres();
    });
    voir.hidden = false; bouton.disabled = false;
  }

  $("#liste").addEventListener("submit", (e) => {
    e.preventDefault(); const { bons, faux } = lireNumeros(champ.value), numeros = bons.slice(0, MAXIMUM);
    const ecartes = () => (faux.length ? L(` ${faux.length === 1 ? "Un numéro mal recopié a été écarté" : `${faux.length} numéros mal recopiés ont été écartés`} : ${faux.join(", ")}.`, ` ${faux.length === 1 ? "One mistyped number was left out" : `${faux.length} mistyped numbers were left out`}: ${faux.join(", ")}.`) : "");
    if (!numeros.length) return suivre(() => L("Aucun numéro valide. Un SIREN a 9 chiffres.", "No valid number. A SIREN has 9 digits.") + ecartes());
    champ.blur(); rue = numeros.map((siren) => ({ siren, nom: siren.replace(/(\d{3})(?=\d)/g, "$1 ") })); dresser(); lire(ecartes);
  });

  voir.addEventListener("click", () => panneau(L("Du plus pressé au plus tranquille", "Most urgent first"), creer("ol", { class: "lignes" }, ...[...rue].sort((a, b) => b.ordre - a.ordre).map((l) => { const n = Math.round(l.taux * 1000); return creer("li", { class: l.grave ? "grave" : null },
    creer("strong", {}, l.nom), creer("span", {}, titre(l.texte)), l.taux ? creer("small", {}, L(`Sur 1 000 entreprises comme elle, ${n} tombent dans l'année`, `Of 1,000 companies like it, ${n} go under within the year`)) : null); }))));

  return {
    dire: (i) => (rue[i] ? [rue[i].nom, titre(rue[i].texte ?? L("lecture en cours", "reading…"))] : null), groupe: v,
    pas: { clients: { entrer({ premier }) { dresser(); scene.ombreVoulue = 0.6; scene.basVoulu = 0.5; if (premier) scene.fondu = 0; if (!lue) lire(); } } },
  };
}
