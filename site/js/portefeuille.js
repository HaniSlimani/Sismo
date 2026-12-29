// Vérifier une liste de SIREN : qui regarder en premier ? Tout se passe dans le navigateur.

import { $, creer, dateCourte, nombre } from "./outils.js";
import { annonces, chercher, comparables, signes } from "./entreprise.js";

const PAUSE = 160; // l'annuaire de l'État accepte 7 demandes par seconde
const attendre = (ms) => new Promise((r) => setTimeout(r, ms));

/** Vérifie la clé de contrôle d'un SIREN : un chiffre mal recopié est repéré tout de suite. */
export function sirenValide(s) {
  if (!/^\d{9}$/.test(s) || s === "000000000") return false;
  const total = [...s].reverse().reduce((t, c, i) => { const n = Number(c) * (i % 2 ? 2 : 1); return t + (n > 9 ? n - 9 : n); }, 0);
  return total % 10 === 0;
}

/** Un numéro par ligne, ou séparés par autre chose que des chiffres. Les espaces à l'intérieur d'un numéro sont acceptés. */
export function lireNumeros(texte) {
  const bruts = texte.replace(/(\d)[ .\u00a0\u202f](?=\d)/g, "$1").match(/\d{9,14}/g) ?? [];
  const numeros = [...new Set(bruts.map((n) => n.slice(0, 9)))];
  return { bons: numeros.filter(sirenValide), faux: numeros.filter((n) => !sirenValide(n)) };
}

export function brancherListe() {
  const bouton = $("#liste button");
  $("#liste").addEventListener("submit", async (e) => {
    e.preventDefault();
    const { bons, faux } = lireNumeros($("#numeros").value);
    const numeros = bons.slice(0, 60);
    const suivi = $("#avancement");
    const ecartes = faux.length ? ` ${faux.length === 1 ? "Un numéro mal recopié a été écarté" : `${faux.length} numéros mal recopiés ont été écartés`} : ${faux.join(", ")}.` : "";
    if (!numeros.length) { suivi.textContent = `Aucun numéro valide. Un SIREN a 9 chiffres.${ecartes}`; return; }
    bouton.disabled = true;
    const lignes = [];
    for (const [i, siren] of numeros.entries()) {
      suivi.textContent = `${i + 1} sur ${numeros.length}`;
      try {
        const [[societe], liste] = await Promise.all([chercher(siren, 1), annonces(siren)]);
        if (societe) lignes.push(await resumer(societe, liste));
        else lignes.push({ siren, nom: "Introuvable", ordre: -1, texte: "Ce numéro n'est pas dans l'annuaire public." });
      } catch { lignes.push({ siren, nom: "Pas de réponse", ordre: -1, texte: "Le service public n'a pas répondu, réessayez plus tard." }); }
      await attendre(PAUSE);
    }
    lignes.sort((a, b) => b.ordre - a.ordre);
    afficher(lignes);
    suivi.textContent = `${nombre(lignes.length)} ${lignes.length > 1 ? "sociétés vérifiées" : "société vérifiée"}.${ecartes}`;
    bouton.disabled = false;
  });
}

async function resumer(societe, liste) {
  const s = signes(liste, societe);
  const groupe = await comparables(societe, s);
  const faits = [];
  if (s.procedure) faits.push(`${s.procedure.texte}`);
  if (societe.etat_administratif === "C") faits.push("a cessé son activité");
  if (s.sansComptes) faits.push(s.dernier ? `derniers comptes connus : ${dateCourte(s.dernier.cloture)}` : "jamais déposé de comptes");
  if (s.direction) faits.push("changement de direction dans l'année");
  if (s.siege) faits.push("siège déménagé depuis deux ans");
  const ordre = (s.procedure ? 1000 : 0) + (societe.etat_administratif === "C" ? 500 : 0) + (groupe?.taux ?? 0) * 1000 + faits.length;
  return { siren: societe.siren, nom: societe.nom_complet, ordre, grave: Boolean(s.procedure), groupe, texte: faits.join(" ; ") || "rien à signaler dans les annonces" };
}

function afficher(lignes) {
  const tete = creer("tr", {}, creer("th", {}, "Société"), creer("th", {}, "Ce que disent les annonces"), creer("th", { class: "n" }, "Sociétés comparables tombées en un an"));
  const corps = lignes.map((l) => creer("tr", {},
    creer("td", {}, creer("strong", {}, l.nom), creer("br"), l.siren),
    creer("td", { class: l.grave ? "rouge-texte" : null }, l.texte),
    creer("td", { class: "n" }, l.groupe && !l.grave ? `${Math.round(l.groupe.taux * 1000)} sur 1 000` : "")));
  $("#resultat-liste").replaceChildren(creer("div", { class: "defile" },
    creer("table", {}, creer("thead", {}, tete), creer("tbody", {}, ...corps))));
}
