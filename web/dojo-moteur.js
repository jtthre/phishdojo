/* PhishDojo - moteur du Dojo : correction des exercices, progression et ceintures.
 * Logique seule : ni affichage, ni reseau, ni stockage (la page s'en charge). Testee par
 * tests/dojo.test.js.
 *
 * Deux types d'exercice :
 *  - « qcm »     : { choix, bonne } ; une seule bonne reponse ;
 *  - « indices » : { passages: [{ t, indice, pourquoi }], arnaque } ; on coche les passages
 *    suspects, puis on rend un verdict. Un message sain n'a aucun indice : crier au loup compte
 *    comme une erreur, comme pour un analyste. */
(function () {
  "use strict";

  // part minimale des exercices reussis sur TOUT le parcours pour chaque ceinture apres la blanche
  var SEUILS = [0.4, 0.6, 0.75, 0.9];

  function corrigerQcm(ex, choisi) {
    return { ok: choisi === ex.bonne };
  }

  // coches : tableau de booleens, un par passage
  function corrigerIndices(ex, coches, ditArnaque) {
    var sains = 0, r = { trouves: 0, manques: 0, fausses: 0, total: 0, verdictOk: ditArnaque === ex.arnaque, ok: false };
    for (var i = 0; i < ex.passages.length; i++) {
      var indice = !!ex.passages[i].indice;
      if (indice) r.total++; else sains++;
      if (indice && coches[i]) r.trouves++;
      if (indice && !coches[i]) r.manques++;
      if (!indice && coches[i]) r.fausses++;
    }
    // reussi : bon verdict, au moins la moitie des indices, au plus la moitie des passages sains
    // coches a tort (message sain : aucun). Tout cocher sans lire ne reussit donc jamais.
    r.ok = r.verdictOk && r.trouves * 2 >= r.total && (ex.arnaque ? r.fausses * 2 <= sains : r.fausses === 0);
    return r;
  }

  function entier(x, max) {
    return typeof x === "number" && isFinite(x) && x >= 0 ? Math.min(Math.floor(x), max) : 0;
  }

  // Le stockage du navigateur peut contenir n'importe quoi : on ne garde que des nombres bornes,
  // pour des modules qui existent encore.
  function assainir(brut, modules) {
    var propre = {};
    if (!brut || typeof brut !== "object") return propre;
    for (var i = 0; i < modules.length; i++) {
      var id = modules[i].id;
      if (!Object.prototype.hasOwnProperty.call(brut, id)) continue;
      var n = entier(brut[id], modules[i].total);
      propre[id] = n;
    }
    return propre;
  }

  // garde le meilleur resultat, sans modifier l'objet recu
  function enregistrer(progres, id, reussis) {
    var suite = {};
    for (var k in progres) if (Object.prototype.hasOwnProperty.call(progres, k)) suite[k] = progres[k];
    if (!(suite[id] >= reussis)) suite[id] = reussis;
    return suite;
  }

  // La ceinture porte sur tout le parcours : un module pas encore fait compte pour zero.
  function ceinture(modules, progres) {
    var reussis = 0, total = 0, niveau = 0, i;
    for (i = 0; i < modules.length; i++) {
      total += modules[i].total;
      reussis += progres[modules[i].id] || 0;
    }
    for (i = 0; i < SEUILS.length; i++) if (total && reussis >= SEUILS[i] * total) niveau = i + 1;
    return { niveau: niveau, reussis: reussis, total: total };
  }

  // Ordre aleatoire (Fisher-Yates) ; alea est remplacable dans les tests.
  function melanger(n, alea) {
    var a = [], i, r, x;
    for (i = 0; i < n; i++) a.push(i);
    for (i = a.length - 1; i > 0; i--) {
      r = Math.floor((alea || Math.random)() * (i + 1));
      x = a[i]; a[i] = a[r]; a[r] = x;
    }
    return a;
  }

  var api = {
    SEUILS: SEUILS,
    corrigerQcm: corrigerQcm,
    corrigerIndices: corrigerIndices,
    assainir: assainir,
    enregistrer: enregistrer,
    ceinture: ceinture,
    melanger: melanger
  };
  if (typeof module === "object" && module.exports) module.exports = api;
  else window.PDS_DOJO_MOTEUR = api;
})();
