// Vérifier toute une liste de clients : chacun ouvre sa boutique dans la rue, et les rideaux tombés se voient tout de suite.
// La liste ne quitte pas le navigateur : seuls les numéros partent, un par un, vers les deux services publics.

import { $, creer, dateCourte, ecrire, nombre, titre } from "./outils.js";
import { annonces, chercher, comparables, direSuite, signes, verdict } from "./entreprise.js";
import { batir } from "./ville.js";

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

export function clients({ scene, decors, cent, metiers, peindreNom }) {
  const champ = $("#numeros"), bouton = $("#liste button"), suivi = $("#avancement"), papier = $("#verifiees");
  let rue = [], demande = 0; const qui = [];

  /** Une boutique par client, du milieu du quai vers les bords, puis vers les rues du dessus. Le reste de la ville dort. */
  function planter() {
    const { g } = cent, { ordre, colonnes } = decors.cent, rang = (n) => { const r = Math.floor(n / colonnes), k = n % colonnes, m = Math.floor(colonnes / 2); return r * colonnes + (k % 2 ? m - (k + 1) / 2 : m + k / 2); };
    for (let n = 0; n < cent.n; n++) {
      const i = ordre[rang(n)], c = rue[n], l = g.corps[i * 4], but = { tombe: 1, moitie: 0.52 }[c?.rideau] ?? 0;
      batir(g, i, { f: metiers[c?.fiche?.activite_principale]?.[1] ?? "vide" }, peindreNom(c?.nom ?? "", c ? n + 1 : MAXIMUM), 5 + ((n * 17.3) % 90), { bas: true }); g.corps[i * 4] = l;
      cent.voile[i] = c ? 0 : 0.8; cent.choisi[i] = 0; cent.rouge[i] = 1; cent.phare[i] = c?.regarder ? 1 : 0; cent.eteint[i] = c?.rideau && c.rideau !== "eteint" ? 0 : 1; qui[i] = c;
      if (but && c.neuf) { cent.chute[i] = 0; g.etat[i * 4] = 0; scene.tomber(cent, i, but === 1 ? "l" : "r"); } else if (cent.chute[i] !== but) { cent.chute[i] = but; g.etat[i * 4] = but; }
      if (c) c.neuf = false;
    }
    for (const t of ["corps", "genre"]) g.sale.add(t);
  }

  async function resumer(fiche, liste) {
    const s = signes(liste, fiche), v = verdict(s, fiche), groupe = await comparables(fiche, s), faits = [];
    if (s.procedure) faits.push(`${s.procedure.texte}. ${direSuite(s)}`.trim().replace(/\.$/, ""));
    else if (fiche.etat_administratif === "C") faits.push("a cessé son activité");
    if (s.sansComptes) faits.push(s.dernier ? `derniers comptes connus : ${dateCourte(s.dernier.cloture)}` : "jamais déposé de comptes");
    if (s.direction) faits.push("changement de direction dans l'année");
    if (s.siege) faits.push("siège déménagé depuis deux ans");
    const debout = v.rideau === "ouvert", taux = debout ? groupe?.taux ?? 0 : 0;
    return { fiche, siren: fiche.siren, nom: fiche.nom_complet.replace(/\s*\(.*$/, ""), rideau: v.rideau, grave: v.grave, taux, ordre: { tombe: 3000, moitie: 2000, eteint: 1000, ouvert: 0 }[v.rideau] + taux * 1000 + faits.length, texte: faits.join(" ; ") || "rien à signaler dans ses annonces" };
  }

  $("#liste").addEventListener("submit", async (e) => {
    e.preventDefault(); const moi = ++demande, { bons, faux } = lireNumeros(champ.value), numeros = bons.slice(0, MAXIMUM);
    const ecartes = faux.length ? ` ${faux.length === 1 ? "Un numéro mal recopié a été écarté" : `${faux.length} numéros mal recopiés ont été écartés`} : ${faux.join(", ")}.` : "";
    if (!numeros.length) return ecrire(suivi, `Aucun numéro valide. Un SIREN a 9 chiffres.${ecartes}`);
    bouton.disabled = true; champ.blur(); papier.hidden = true; rue = numeros.map((siren) => ({ siren, nom: siren })); planter();
    for (const [n, siren] of numeros.entries()) {
      ecrire(suivi, `${n + 1} sur ${numeros.length}`);
      try {
        const [[fiche], liste] = await Promise.all([chercher(siren, 1), annonces(siren)]);
        rue[n] = fiche ? { ...(await resumer(fiche, liste)), neuf: true } : { siren, nom: "Introuvable", ordre: -1, texte: "Ce numéro n'est pas dans l'annuaire public." };
      } catch { rue[n] = { siren, nom: "Pas de réponse", ordre: -1, texte: "Le service public n'a pas répondu, réessayez plus tard." }; }
      if (moi !== demande) return; planter(); await attendre(PAUSE);
    }
    // parmi ceux qui sont debout, les trois que les chiffres invitent à regarder d'abord
    [...rue].filter((c) => c.taux > 0.0162).sort((a, b) => b.taux - a.taux).slice(0, 3).forEach((c) => { c.regarder = true; }); planter();
    const tombes = rue.filter((c) => c.grave).length;
    ecrire(suivi, `${nombre(rue.length)} ${rue.length > 1 ? "clients vérifiés" : "client vérifié"}, ${tombes ? `${tombes} au tribunal` : "aucun au tribunal"}.${rue.some((c) => c.regarder) ? " Sous un faisceau, ceux à regarder en premier." : ""}${ecartes}`);
    afficher([...rue].sort((a, b) => b.ordre - a.ordre)); bouton.disabled = false;
  });

  function afficher(lignes) {
    papier.hidden = false;
    papier.replaceChildren(creer("h2", {}, "Du plus pressé au plus tranquille"), creer("ol", { class: "lignes" }, ...lignes.map((l) => creer("li", { class: l.grave ? "grave" : null },
      creer("strong", {}, l.nom), creer("span", {}, titre(l.texte)), l.taux ? creer("small", {}, `Sur 1 000 entreprises comme elle, ${Math.round(l.taux * 1000)} tombent dans l'année`) : null))));
  }

  return { dire: (i) => (qui[i] ? [qui[i].nom, titre(qui[i].texte ?? "lecture en cours")] : null), clients: { entrer({ premier }) { const d = decors.cent; scene.montrer(d, "cent", "autourCent"); scene.ombreVoulue = 0.6; scene.basVoulu = 0.6; scene.placer(cent, d.hasard); planter(); scene.aller(d.large, premier ? 0 : 0.01); }, sortir() { for (let i = 0; i < cent.n; i++) { cent.phare[i] = 0; cent.eteint[i] = 0; } } } };
}
