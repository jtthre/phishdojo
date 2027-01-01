/* PhishDojo - page du Dojo : affiche les parcours, deroule un module, montre le bilan.
 * La correction et les ceintures sont dans dojo-moteur.js, le contenu dans dojo-contenu.js et
 * situations.js. Tout reste dans le navigateur : seule la progression (un nombre par module) est
 * gardee, sur l'appareil. Affichage construit element par element, sans innerHTML. */
(function () {
  "use strict";
  var P = window.PDS, M = window.PDS_DOJO_MOTEUR;
  var T = P.T;
  var CLE = "pds.dojo";
  var $ = function (s) { return document.querySelector(s); };

  var contenu = window.PDS_DOJO[P.langue()];
  var modules = {};   // id -> { def, parcours, total, exercices }
  var S = null;       // module en cours : { id, ordre, i, reussis, corrige, coches }

  function el(balise, classe, enfants) {
    var e = document.createElement(balise), i;
    if (classe) e.className = classe;
    for (i = 0; enfants && i < enfants.length; i++) {
      if (enfants[i] === null || enfants[i] === undefined || enfants[i] === "") continue;
      e.appendChild(typeof enfants[i] === "string" ? document.createTextNode(enfants[i]) : enfants[i]);
    }
    return e;
  }
  function decoratif(balise, classe) { var e = el(balise, classe); e.setAttribute("aria-hidden", "true"); return e; }
  function bouton(classe, texte, clic) {
    var b = el("button", classe, [texte]);
    b.type = "button";
    b.addEventListener("click", clic);
    return b;
  }
  function vider(e) { while (e.firstChild) e.removeChild(e.firstChild); }
  function fmt(s, v) { return s.replace(/\{(\w+)\}/g, function (_, k) { return v[k]; }); }

  // ------------------------------------------------------------------ contenu et progression
  function preparer() {
    contenu.parcours.forEach(function (p) {
      p.modules.forEach(function (m) {
        // « situations » : les situations gardent leur fichier et leur format, un texte par langue
        var ex = m.source === "situations" ? window.PDS_SITUATIONS : contenu[m.source];
        modules[m.id] = { def: m, parcours: p, total: ex.length, exercices: ex };
      });
    });
  }
  function resume(liste) { return liste.map(function (m) { return { id: m.id, total: modules[m.id].total }; }); }
  function lireProgres() {
    var brut = null;
    try { brut = JSON.parse(localStorage.getItem(CLE)); } catch (e) { /* stockage absent ou illisible */ }
    return M.assainir(brut, resume(Object.keys(modules).map(function (id) { return modules[id].def; })));
  }
  function garderProgres(p) { try { localStorage.setItem(CLE, JSON.stringify(p)); } catch (e) { /* stockage indisponible */ } }

  // ------------------------------------------------------------------ accueil du Dojo
  function ceinture(parcours) {
    var t = T(), c = M.ceinture(resume(parcours.modules), lireProgres());
    var jauge = decoratif("div", "dj-jauge"), i;
    for (i = 0; i <= M.SEUILS.length; i++) jauge.appendChild(el("span", i <= c.niveau ? "plein" : ""));
    return el("div", "dj-ceinture", [
      el("strong", "", [t.djCeintures[c.niveau]]),
      jauge,
      el("p", "hint", [fmt(t.djCeintureDetail, { n: c.reussis, total: c.total })])
    ]);
  }

  function rendreAccueil() {
    var t = T(), zone = $("#accueil"), progres = lireProgres();
    vider(zone);
    contenu.parcours.forEach(function (p) {
      var carte = el("section", "card"), titre = el("h2", "", [p.titre]);
      titre.id = "parcours-" + p.id;
      carte.setAttribute("aria-labelledby", titre.id);
      carte.appendChild(titre);
      carte.appendChild(el("p", "lead", [p.texte]));
      if (!p.modules.length) {
        carte.appendChild(el("div", "", [el("span", "dj-etiquette mono", [t.djBientot])]));
        zone.appendChild(carte);
        return;
      }
      carte.appendChild(ceinture(p));
      var liste = el("ul", "dj-modules");
      p.modules.forEach(function (m) {
        var fait = Object.prototype.hasOwnProperty.call(progres, m.id);
        var detail = fmt(t.djNombre, { n: modules[m.id].total }) +
          (fait ? " · " + fmt(t.djMeilleur, { n: progres[m.id], total: modules[m.id].total }) : "");
        var b = bouton("btn primary", fait ? t.djRejouer : t.djCommencer, function () { demarrer(m.id); });
        b.setAttribute("data-module", m.id);
        b.setAttribute("aria-label", b.textContent + " : " + m.titre);
        liste.appendChild(el("li", "", [el("div", "", [el("h3", "", [m.titre]), el("p", "", [m.texte]), el("span", "mono", [detail])]), b]));
      });
      carte.appendChild(liste);
      carte.appendChild(el("p", "hint", [t.djRegle]));
      zone.appendChild(carte);
    });
    $("#effacer").hidden = Object.keys(progres).length === 0;
  }

  function montrer(vue) {
    $("#accueil").hidden = vue !== "accueil";
    $("#jeu").hidden = vue !== "jeu";
    $("#fin").hidden = vue !== "fin";
    $("#local").hidden = vue === "jeu";
  }
  function revenir() {
    var id = S && S.id;
    S = null;
    rendreAccueil();
    montrer("accueil");
    var b = id && document.querySelector('[data-module="' + id + '"]');
    if (b) b.focus();
  }

  // ------------------------------------------------------------------ exercices
  function demarrer(id) {
    S = { id: id, ordre: M.melanger(modules[id].total), i: 0, reussis: 0, corrige: null, coches: [] };
    $("#jeu-titre").textContent = modules[id].def.titre;
    montrer("jeu");
    rendreExercice();
    $("#jeu-titre").focus();
    $("#jeu").scrollIntoView({ block: "start" });
  }
  function courant() { return modules[S.id].exercices[S.ordre[S.i]]; }

  function rendreExercice() {
    var t = T(), total = modules[S.id].total, zone = $("#exercice");
    $("#prog-txt").textContent = fmt(t.apProgress, { n: S.i + 1, total: total });
    $("#prog-bar").style.width = Math.round((S.i / total) * 100) + "%";
    vider(zone);
    var qcm = modules[S.id].def.type === "qcm";
    if (qcm) rendreQcm(zone, courant());
    else rendreIndices(zone, courant());
    // message annote : le verdict se lit d'abord, les explications passage par passage ensuite
    $("#jeu").insertBefore($("#verdict"), qcm ? zone.nextSibling : zone);
    $("#verdict").hidden = S.corrige === null;
    $("#next").hidden = S.corrige === null;
    $("#next").textContent = S.i + 1 < total ? t.apNext : t.apEnd;
  }

  function terminer(resultat) {
    S.corrige = resultat;
    if (resultat.ok) S.reussis++;
    rendreExercice();
    $("#verdict").focus();
  }
  function rendreVerdict(ok, titre, lignes) {
    var v = $("#verdict");
    vider(v);
    v.className = "verdict " + (ok ? "good" : "bad");
    v.appendChild(el("strong", "", [titre]));
    lignes.forEach(function (l) { if (l) v.appendChild(l); });
  }

  function rendreQcm(zone, ex) {
    var t = T(), L = P.langue(), choix = el("div", "choices");
    zone.appendChild(el("p", "scene", [ex.scene[L]]));
    ex.choix.forEach(function (c, k) {
      var classe = "choice";
      if (S.corrige) classe += k === ex.bonne ? " good" : (k === S.corrige.choisi ? " bad" : "");
      var b = bouton(classe, c[L], function () {
        var r = M.corrigerQcm(ex, k);
        r.choisi = k;
        terminer(r);
      });
      b.disabled = S.corrige !== null;
      choix.appendChild(b);
    });
    zone.appendChild(choix);
    if (S.corrige) rendreVerdict(S.corrige.ok, S.corrige.ok ? t.apGood : t.apBad, [
      el("span", "", [ex.pourquoi[L]]),
      el("span", "method", [t.apMethod + " : " + ex.methode[L]])
    ]);
  }

  // etat d'un passage apres correction : trouve, manque, fausse, ou rien a dire
  function etat(passage, coche) { return passage.indice ? (coche ? "trouve" : "manque") : (coche ? "fausse" : ""); }

  function rendreIndices(zone, ex) {
    var t = T(), liste = el("ul", "dj-passages");
    zone.appendChild(el("p", "scene", [ex.contexte]));
    if (!S.corrige) zone.appendChild(el("p", "hint", [t.djConsigne]));
    ex.passages.forEach(function (p, k) {
      var coche = !!S.coches[k], ligne = el("li"), e;
      if (!S.corrige) {
        e = bouton("dj-passage", p.t, function () {
          S.coches[k] = !S.coches[k];
          this.setAttribute("aria-pressed", String(S.coches[k]));
        });
        e.insertBefore(decoratif("span", "dj-case"), e.firstChild);
        e.setAttribute("aria-pressed", String(coche));
        ligne.appendChild(e);
      } else {
        var nom = etat(p, coche);
        ligne.className = nom ? "dj-" + nom : "";
        ligne.appendChild(el("div", "dj-passage", [p.t]));
        if (nom) ligne.appendChild(el("div", "dj-note", [el("span", "mono", [t.djMarques[nom]]), el("span", "", [p.pourquoi])]));
      }
      liste.appendChild(ligne);
    });
    zone.appendChild(el("div", "dj-message", [
      el("div", "dj-message-tete mono", [el("span", "", [t.djExercice + " · " + ex.canal]), el("span", "", [t.djDe + " : " + ex.de])]),
      liste
    ]));
    if (!S.corrige) {
      zone.appendChild(el("div", "choices", [
        bouton("choice", t.djArnaque, function () { terminer(M.corrigerIndices(ex, S.coches, true)); }),
        bouton("choice", t.djSain, function () { terminer(M.corrigerIndices(ex, S.coches, false)); })
      ]));
      return;
    }
    var r = S.corrige;
    var titre = ex.arnaque ? (r.verdictOk ? t.djEtaitArnaque : t.djRateArnaque) : (r.verdictOk ? t.djEtaitSain : t.djRateSain);
    var compte = (r.total ? fmt(r.trouves > 1 ? t.djTrouves : t.djTrouve, { n: r.trouves, total: r.total }) + ", " : "") +
      (r.fausses ? fmt(r.fausses > 1 ? t.djFausses : t.djFausse, { n: r.fausses }) : t.djAucuneFausse) + ".";
    rendreVerdict(r.ok, titre, [
      el("span", "", [compte.charAt(0).toUpperCase() + compte.slice(1)]),
      el("span", "", [ex.bilan]),
      r.ok ? null : el("span", "method", [t.djReussite])
    ]);
  }

  // ------------------------------------------------------------------ bilan
  function finir() {
    var t = T(), m = modules[S.id], ratio = S.reussis / m.total;
    garderProgres(M.enregistrer(lireProgres(), S.id, S.reussis));
    $("#score").textContent = S.reussis + " / " + m.total;
    $("#grade").textContent = fmt(t.apScore, { n: S.reussis, total: m.total }) + ". " + t.apGrade[ratio >= 0.85 ? 2 : ratio >= 0.6 ? 1 : 0];
    vider($("#fin-ceinture"));
    $("#fin-ceinture").appendChild(ceinture(m.parcours));
    $("#effacer").hidden = false;
    montrer("fin");
    $("#fin-titre").focus();
  }

  $("#next").addEventListener("click", function () {
    if (S.i + 1 >= modules[S.id].total) { finir(); return; }
    S.i++;
    S.corrige = null;
    S.coches = [];
    rendreExercice();
    $("#jeu-titre").focus();
    $("#jeu").scrollIntoView({ block: "start" });
  });
  $("#quitter").addEventListener("click", revenir);
  $("#retour").addEventListener("click", revenir);
  $("#restart").addEventListener("click", function () { demarrer(S.id); });
  $("#effacer").addEventListener("click", function () {
    if (!window.confirm(T().djEffacerSur)) return;
    try { localStorage.removeItem(CLE); } catch (e) { /* stockage indisponible */ }
    S = null;
    rendreAccueil();
    montrer("accueil");
  });

  preparer();
  P.demarrer();
  rendreAccueil();
})();
