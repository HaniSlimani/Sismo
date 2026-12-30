// Vérifier une vraie entreprise : elle prend une vitrine sur le quai, et son rideau dit où elle en est.

import { $, creer, dateCourte, ecrire, nombre, nomDeVille, titre } from "./outils.js";
import { annonces, chercher, comparables, faits, signes, verdict } from "./entreprise.js";
import { batir, des, melangerListe } from "./ville.js";

const EXEMPLE = { siren: "389389545", nom: "Habitat France" };

export function verifier({ scene, ville, decors, metiers, peindreNom, conducteur }) {
  const champ = $("#champ"), propositions = $("#propositions"), dit = $("#verdict"), liste = $("#ses-faits"), semblables = $('[data-pas="semblables"]'), papier = $("#annonces");
  let garde = null, ouverte = null, demande = 0, minuterie, groupe = null;

  // ---------- la vitrine

  function pose() {
    const i = garde.places[0], [x, y, z] = scene.arrivee(ville, i), l = ville.g.corps[i * 4] * decors.ville.hasard.jeux[i], rapport = scene.L / scene.H, angle = 0.6, etroit = scene.etroit;
    const distance = etroit ? Math.max(7, (l * 1.16) / 2 / (Math.tan(angle / 2) * rapport)) : 8.4;
    return { cible: [x, y + 0.85, z], distance, lacet: ville.g.placeB[i * 4 + 3] + (etroit ? 0 : 0.10), pente: 0.09, angle, glisse: etroit ? [0, -0.56] : [0.40, -0.16], libre: 2.4 };
  }
  function habiller() {
    const i = garde.places[0], e = ouverte, [, famille] = metiers[e?.fiche?.activite_principale] ?? [null, "boutique"];
    batir(ville.g, i, { f: famille }, peindreNom(e?.nom ?? EXEMPLE.nom), 23.7, { bas: true }); ville.g.corps[i * 4] = garde.largeurs[0]; ville.g.sale.add("corps").add("genre");
    ville.voile[i] = 0; ville.rouge[i] = 1; ville.choisi[i] = 0.2; ville.eteint[i] = e?.rideau === "eteint" ? 1 : 0;
    const but = { tombe: "l", moitie: "r" }[e?.rideau]; ville.chute[i] = 0; ville.g.etat[i * 4] = 0; if (but) scene.apres(1.1, () => { if (ouverte === e && garde) scene.tomber(ville, i, but); });
  }

  // ---------- la fiche

  async function ouvrir(fiche, adresse = true) {
    const moi = ++demande, nom = fiche.nom_complet.replace(/\s*\(.*$/, ""); champ.value = nom; propositions.replaceChildren(); if (adresse) history.replaceState(null, "", `#${fiche.siren}`);
    ouverte = { fiche, nom, rideau: null }; if (garde) habiller(); ecrire(dit, "Lecture des annonces légales…"); dit.className = "verdict"; liste.replaceChildren();
    let lues; try { lues = await annonces(fiche.siren); } catch { if (moi === demande) ecrire(dit, "Le journal officiel des entreprises ne répond pas pour le moment. Réessayez dans une minute."); return; }
    const s = signes(lues, fiche), v = verdict(s, fiche); groupe = await comparables(fiche, s); if (moi !== demande) return;
    ouverte = { ...ouverte, rideau: v.rideau, annonces: lues }; if (garde) habiller();
    ecrire(dit, v.phrase); dit.classList.toggle("grave", v.grave);
    const ou = fiche.siege?.libelle_commune, metier = metiers[fiche.activite_principale]?.[0];
    liste.replaceChildren(...[[metier, ou && nomDeVille(ou), fiche.date_creation && `créée en ${fiche.date_creation.slice(0, 4)}`].filter(Boolean).join(", "), ...faits(s, lues, fiche)].map((f) => creer("li", {}, titre(f))));
    // un groupe n'a de sens que pour une entreprise encore debout
    const montrer = groupe && !s.procedure && fiche.etat_administratif !== "C"; semblables.hidden = !montrer; $("#verifier").style.setProperty("--pas", montrer ? 2 : 1);
    if (montrer) {
      const n = Math.round(groupe.taux * 1000);
      ecrire($("#titre-semblables"), `Sur 1 000 comme elle, ${n} ${n > 1 ? "tombent" : "tombe"}.`);
      ecrire($("#dit-semblables"), `En un an, contre ${Math.round(groupe.moyenne * 1000)} en moyenne. Son groupe : ${groupe.nom.charAt(0).toLowerCase()}${groupe.nom.slice(1)}. Ce chiffre parle du groupe, pas d'elle.`);
    }
    journal(nom, lues);
  }

  /** Toutes ses annonces, de la plus récente à la plus ancienne. */
  function journal(nom, lues) {
    papier.hidden = !lues.length; if (!lues.length) return;
    const lignes = [...lues].reverse().map((a) => creer("li", { class: a.grave ? "grave" : null }, creer("time", {}, a.lien ? creer("a", { href: a.lien, rel: "noopener" }, dateCourte(a.date)) : dateCourte(a.date)), creer("span", {}, titre(a.texte))));
    const suite = lignes.splice(12), ol = creer("ol", {}, ...lignes);
    papier.replaceChildren(creer("h2", {}, `${lues.length === 1 ? "Sa seule annonce légale" : `Ses ${nombre(lues.length)} annonces légales`}`), creer("p", {}, `Tout ce que le journal officiel a publié sur ${nom} depuis 2008.`), ol, suite.length ? creer("button", { type: "button", class: "plus", onclick: (e) => { ol.append(...suite); e.target.remove(); } }, `Voir les ${nombre(suite.length)} autres`) : "");
  }

  // ---------- la recherche

  async function proposer(texte, seul, adresse = true) {
    const moi = ++demande; if (texte.trim().length < 3) { propositions.replaceChildren(); return; }
    let trouvees = null; try { trouvees = await chercher(texte.trim(), 5); } catch { /* dit plus bas */ }
    if (moi !== demande) return;
    if (!trouvees) return propositions.replaceChildren(creer("li", {}, "L'annuaire des entreprises ne répond pas. Réessayez dans quelques secondes."));
    if (!trouvees.length) return propositions.replaceChildren(creer("li", {}, "Aucune société trouvée. Essayez avec le SIREN, les 9 premiers chiffres du SIRET."));
    if (seul && trouvees.length === 1) return ouvrir(trouvees[0], adresse);
    propositions.replaceChildren(...trouvees.map((e) => creer("li", {}, creer("button", { type: "button", onclick: () => ouvrir(e) }, creer("strong", {}, e.nom_complet), creer("span", {}, [e.siege?.libelle_commune && nomDeVille(e.siege.libelle_commune), metiers[e.activite_principale]?.[0], e.etat_administratif === "C" && "activité cessée"].filter(Boolean).join(", "))))));
  }
  champ.addEventListener("input", () => { clearTimeout(minuterie); minuterie = setTimeout(() => proposer(champ.value, false), 260); });
  champ.addEventListener("focus", () => champ.select());
  $("#recherche").addEventListener("submit", (e) => { e.preventDefault(); clearTimeout(minuterie); champ.blur(); proposer(champ.value || EXEMPLE.siren, true); });
  document.addEventListener("click", (e) => { const b = e.target.closest("[data-siren]"); if (b) { champ.value = b.textContent; proposer(b.dataset.siren, true); } else if (!e.target.closest("#recherche")) propositions.replaceChildren(); });
  // l'adresse de la page peut mener droit à une société
  const suivreAdresse = () => { const siren = /^#(\d{9})$/.exec(location.hash)?.[1]; if (siren && siren !== ouverte?.fiche.siren) { $("#verifier").scrollIntoView(); proposer(siren, true); } };
  addEventListener("hashchange", suivreAdresse);

  return {
    suivreAdresse,
    pas: {
      verifier: {
        entrer({ premier }) {
          const { ordre, colonnes } = decors.ville; decors.recit.etat(); decors.recit.poser(); garde = scene.emprunter(ville, [ordre[Math.floor(colonnes / 2)]]);
          for (let i = 0; i < ville.n; i++) ville.voile[i] = 0.8;
          scene.nuit.bassin = [420, 330, 1.3, -2.2]; scene.ombreVoulue = 0.95; scene.basVoulu = scene.etroit ? 0.36 : 0.5; scene.coteVoulu = scene.etroit ? 0 : 0.86; scene.aller(pose(), premier ? 0 : 2.6); habiller();
          if (!ouverte && !/^#\d{9}$/.test(location.hash)) proposer(EXEMPLE.siren, true, false);
        },
        sortir() { garde?.rendre(); garde = null; scene.nuit.bassin = decors.ville.reglages.bassin; },
      },
      semblables: {
        entrer() {
          decors.recit.etat(); decors.recit.poser(); if (!groupe) return;
          const n = Math.round(groupe.taux * 1000), t = des(2027), tombent = melangerListe([...Array(ville.n).keys()], t).slice(0, n);
          tombent.forEach((i, k) => scene.apres(1.5 + (k / n) * 3.2, () => { if (conducteur.nom === "semblables") scene.tomber(ville, i, "l"); }));
          scene.apres(5.2, () => { if (conducteur.nom === "semblables") for (let i = 0; i < ville.n; i++) { ville.voile[i] = ville.chute[i] ? 0 : 1; ville.rouge[i] = 2; } });
        },
        sortir() { for (let i = 0; i < ville.n; i++) if (ville.chute[i]) scene.relever(ville, i, Math.random() * 0.4); },
      },
    },
  };
}
