// Vérifier une vraie entreprise : elle prend une vitrine sur le quai, et son rideau dit où elle en est.

import { $, creer, dateCourte, ecrire, nombre, nomDeVille, titre } from "./outils.js";
import { annonces, chercher, comparables, faits, signes, verdict } from "./entreprise.js";
import { L, metier, surLangue } from "./langue.js";
import { panneau } from "./panneau.js";
import { batir, des, melangerListe } from "./ville.js";

const EXEMPLE = { siren: "389389545", nom: "Habitat France" };

export function verifier({ scene, ville, decors, metiers, peindreNom, conducteur }) {
  const champ = $("#champ"), propositions = $("#propositions"), dit = $("#verdict"), liste = $("#ses-faits"), semblables = $("#semblables"), bouton = $("#ses-annonces");
  // l'entreprise affichée : sa fiche, puis ses annonces quand elles sont lues ; « muet » si le journal officiel ne répond pas
  let garde = null, ouverte = null, demande = 0, minuterie;

  // ---------- la vitrine

  function pose(i) {
    const [x, y, z] = scene.arrivee(ville, i), l = ville.g.corps[i * 4] * decors.ville.hasard.jeux[i], rapport = scene.L / scene.H, angle = 0.6, etroit = scene.etroit;
    const distance = etroit ? Math.max(7, (l * 1.16) / 2 / (Math.tan(angle / 2) * rapport)) : 8.4;
    return { cible: [x, y + 0.85, z], distance, lacet: ville.g.placeB[i * 4 + 3] + (etroit ? 0 : 0.10), pente: 0.09, angle, glisse: etroit ? [0, -0.56] : [0.40, -0.16], libre: 2.4 };
  }
  function habiller() {
    const i = garde.places[0], e = ouverte, rideau = e?.v?.rideau, [, famille] = metiers[e?.fiche?.activite_principale] ?? [null, "boutique"];
    batir(ville.g, i, { f: famille }, peindreNom(e?.nom ?? EXEMPLE.nom), 23.7, { bas: true }); ville.g.corps[i * 4] = garde.largeurs[0]; ville.g.sale.add("corps").add("genre");
    ville.voile[i] = 0; ville.rouge[i] = 1; ville.choisi[i] = 0.2; ville.eteint[i] = rideau === "eteint" ? 1 : 0;
    const but = { tombe: "l", moitie: "r" }[rideau]; ville.chute[i] = 0; ville.g.etat[i * 4] = 0; if (but) scene.apres(1.1, () => { if (ouverte === e && garde) scene.tomber(ville, i, but); });
  }

  // ---------- la fiche

  async function ouvrir(fiche, adresse = true) {
    const moi = ++demande, nom = fiche.nom_complet.replace(/\s*\(.*$/, ""); champ.value = nom; propositions.replaceChildren(); if (adresse) history.replaceState(null, "", `${location.search}#${fiche.siren}`);
    const poser = (e) => { ouverte = e; if (garde) habiller(); dire(); }; poser({ fiche, nom });
    let lues; try { lues = await annonces(fiche.siren); } catch { if (moi === demande) { ouverte = { fiche, nom, muet: true }; dire(); } return; }
    const s = signes(lues, fiche), groupe = await comparables(fiche, s); if (moi === demande) poser({ fiche, nom, lues, s, v: verdict(s, fiche), groupe });
  }

  /** Tout ce qui est écrit sur elle, dans l'état où en est la lecture. */
  function dire() {
    if (!ouverte) return; const { fiche, lues, s, v, groupe, muet } = ouverte; dit.className = v?.grave ? "verdict grave" : "verdict";
    ecrire(dit, muet ? L("Le journal officiel des entreprises ne répond pas pour le moment. Réessayez dans une minute.", "The official company gazette is not answering right now. Try again in a minute.") : v?.phrase ?? L("Lecture des annonces légales…", "Reading its legal notices…"));
    liste.replaceChildren(...(lues ? resumer().slice(0, scene.H < 700 ? 3 : scene.etroit ? 4 : 7) : []).map((f) => creer("li", {}, titre(f)))); bouton.hidden = !lues?.length; if (garde && scene.etroit) scene.voiler($('[data-pas="verifier"]'), 0.95);
    if (!lues) return;
    bouton.textContent = lues.length === 1 ? L("Sa seule annonce légale", "Its only legal notice") : L(`Ses ${nombre(lues.length)} annonces légales`, `Its ${nombre(lues.length)} legal notices`);
    // un groupe n'a de sens que pour une entreprise encore debout
    const cacher = !(groupe && !s.procedure && fiche.etat_administratif !== "C"); if (cacher !== semblables.hidden) { semblables.hidden = cacher; conducteur.recompter(); } if (cacher) return;
    const n = Math.round(groupe.taux * 1000), m = Math.round(groupe.moyenne * 1000);
    ecrire($("#titre-semblables"), L(`Sur 1 000 comme elle, ${n} ${n > 1 ? "tombent" : "tombe"}.`, `Of 1,000 like it, ${n} ${n === 1 ? "goes" : "go"} under.`));
    ecrire($("#dit-semblables"), L(`En un an, contre ${m} en moyenne. Son groupe : ${groupe.nom.charAt(0).toLowerCase()}${groupe.nom.slice(1)}. Ce chiffre parle du groupe, pas d'elle.`, `In one year, against ${m} on average. Its group: ${groupe.nom.charAt(0).toLowerCase()}${groupe.nom.slice(1)}. This figure is about the group, not about this company.`));
  }
  surLangue(dire);
  /** Ce qu'elle fait, où, depuis quand ; puis ce que disent ses annonces. */
  function resumer() {
    const { fiche, lues, s } = ouverte, ou = fiche.siege?.libelle_commune, quoi = metiers[fiche.activite_principale]?.[0], an = fiche.date_creation?.slice(0, 4);
    return [[quoi && metier(quoi), ou && nomDeVille(ou), an && L(`créée en ${an}`, `created in ${an}`)].filter(Boolean).join(", "), ...faits(s, lues, fiche)];
  }

  /** Toutes ses annonces, de la plus récente à la plus ancienne. */
  bouton.addEventListener("click", () => {
    if (!ouverte?.lues) return; const { nom, lues } = ouverte, lignes = [...lues].reverse().map((a) => creer("li", { class: a.grave ? "grave" : null }, creer("time", {}, a.lien ? creer("a", { href: a.lien, rel: "noopener", target: "_blank" }, dateCourte(a.date)) : dateCourte(a.date)), creer("span", {}, titre(a.texte))));
    const suite = lignes.splice(40), ol = creer("ol", { class: "annonces" }, ...lignes);
    panneau(nom, creer("ul", { class: "faits" }, ...resumer().map((f) => creer("li", {}, titre(f)))), creer("p", {}, L("Tout ce que le journal officiel des entreprises a publié sur elle depuis 2008.", "Everything the official company gazette has published about it since 2008.")), ol,
      suite.length && creer("button", { type: "button", class: "plus", onclick: (e) => { ol.append(...suite); e.target.remove(); } }, L(`Voir les ${nombre(suite.length)} autres`, `Show the other ${nombre(suite.length)}`)));
  });

  // ---------- la recherche

  async function proposer(texte, seul, adresse = true) {
    const moi = ++demande; if (texte.trim().length < 3) { propositions.replaceChildren(); return; }
    let trouvees = null; try { trouvees = await chercher(texte.trim(), 5); } catch { /* dit plus bas */ }
    if (moi !== demande) return;
    if (!trouvees) return propositions.replaceChildren(creer("li", {}, L("L'annuaire des entreprises ne répond pas. Réessayez dans quelques secondes.", "The company register is not answering. Try again in a few seconds.")));
    if (!trouvees.length) return propositions.replaceChildren(creer("li", {}, L("Aucune société trouvée. Essayez avec le SIREN, les 9 premiers chiffres du SIRET.", "No company found. Try with its SIREN, the first 9 digits of its SIRET.")));
    if (seul && trouvees.length === 1) return ouvrir(trouvees[0], adresse);
    propositions.replaceChildren(...trouvees.map((e) => { const quoi = metiers[e.activite_principale]?.[0]; return creer("li", {}, creer("button", { type: "button", onclick: () => ouvrir(e) }, creer("strong", {}, e.nom_complet), creer("span", {}, [e.siege?.libelle_commune && nomDeVille(e.siege.libelle_commune), quoi && metier(quoi), e.etat_administratif === "C" && L("activité cessée", "no longer trading")].filter(Boolean).join(", ")))); }));
  }
  champ.addEventListener("input", () => { clearTimeout(minuterie); minuterie = setTimeout(() => proposer(champ.value, false), 260); });
  champ.addEventListener("focus", () => champ.select());
  $("#recherche").addEventListener("submit", (e) => { e.preventDefault(); clearTimeout(minuterie); champ.blur(); proposer(champ.value || EXEMPLE.siren, true); });
  document.addEventListener("click", (e) => { if (!e.target.closest("#recherche")) propositions.replaceChildren(); });
  // l'adresse de la page peut mener droit à une société
  const suivreAdresse = () => { const siren = /^#(\d{9})$/.exec(location.hash)?.[1]; if (!siren) return false; conducteur.defiler("verifier"); if (siren !== ouverte?.fiche.siren) proposer(siren, true); return true; };
  addEventListener("hashchange", suivreAdresse);

  return {
    suivreAdresse,
    pas: {
      verifier: {
        entrer({ premier }) {
          const { ordre, colonnes } = decors.ville, i = ordre[Math.floor(colonnes / 2)]; decors.recit.etat(); decors.recit.poser({ pres: () => pose(i) }); garde = scene.emprunter(ville, [i]);
          for (let i = 0; i < ville.n; i++) ville.voile[i] = 0.8;
          scene.nuit.bassin = [420, 330, 1.3, -2.2]; scene.ombreVoulue = 0.95; scene.basVoulu = 0.5; scene.coteVoulu = scene.etroit ? 0 : 0.86; if (premier) scene.fondu = 0; habiller();
          if (!ouverte && !/^#\d{9}$/.test(location.hash)) proposer(EXEMPLE.siren, true, false);
        },
        sortir() { garde?.rendre(); garde = null; scene.nuit.bassin = decors.ville.reglages.bassin; },
      },
      semblables: {
        entrer() {
          decors.recit.etat(); decors.recit.poser(); const groupe = ouverte?.groupe; if (!groupe) return;
          const n = Math.round(groupe.taux * 1000), t = des(2027), tombent = melangerListe([...Array(ville.n).keys()], t).slice(0, n);
          tombent.forEach((i, k) => scene.apres(1.5 + (k / n) * 3.2, () => { if (conducteur.nom === "semblables") scene.tomber(ville, i, "l"); }));
          scene.apres(5.2, () => { if (conducteur.nom === "semblables") for (let i = 0; i < ville.n; i++) { ville.voile[i] = ville.chute[i] ? 0 : 1; ville.rouge[i] = 2; } });
        },
        sortir() { for (let i = 0; i < ville.n; i++) if (ville.chute[i]) scene.relever(ville, i, Math.random() * 0.4); },
      },
    },
  };
}
