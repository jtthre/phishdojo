/* Porte de sortie V1 : zero fuite sur 100 messages fictifs.
 * Lancer : node --test tests/
 *
 * Bloquant (doit etre a zero) : numeros, montants, references, codes, e-mails, noms connus,
 * noms precedes d'un marqueur (« de », « M. », « Madame »...).
 * Mesure seulement : noms inconnus sans marqueur. C'est la limite assumee du masquage
 * automatique, couverte par le masquage manuel dans la page et la relecture avant publication.
 */
"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");
const M = require(path.join(__dirname, "..", "web", "masquage.js"));
const fs = require("node:fs");
const { creerCorpus } = require("./corpus_fictif.js");
const FORMES = require("./formes_numeros.js");

const corpus = creerCorpus(100);
const resultats = corpus.map((m) => ({ ...m, sortie: M.masquer(m.texte).texte }));
const seulementChiffres = (s) => s.replace(/\D/g, "");

function fuites(categorie, verifier) {
  const liste = [];
  for (const r of resultats) {
    for (const valeur of r.pii[categorie] || []) {
      if (verifier(valeur, r.sortie)) liste.push({ valeur, sortie: r.sortie });
    }
  }
  return liste;
}
const contientMot = (mot, texte) => new RegExp(`(^|[^\\p{L}])${mot}([^\\p{L}]|$)`, "iu").test(texte);

test("le corpus contient 100 messages", () => assert.equal(corpus.length, 100));

test("aucun numero de telephone ne fuit", () => {
  const f = fuites("tel", (t, s) => seulementChiffres(s).includes(t.chiffres.slice(-7)));
  assert.deepEqual(f, []);
});

test("aucun montant ne fuit", () => {
  const f = fuites("montant", (m, s) => s.includes(m.brut) || seulementChiffres(s).includes(m.chiffres));
  assert.deepEqual(f, []);
});

test("aucune reference de transaction ne fuit", () => {
  const f = fuites("ref", (ref, s) => s.includes(ref) || s.includes(ref.replace(/[^A-Z0-9]/g, "")));
  assert.deepEqual(f, []);
});

test("aucun code ne fuit", () => {
  const f = fuites("code", (c, s) => contientMot(c, s));
  assert.deepEqual(f, []);
});

test("aucune adresse e-mail ne fuit", () => {
  const f = fuites("email", (e, s) => s.includes(e) || s.includes("@"));
  assert.deepEqual(f, []);
});

test("aucun nom connu ne fuit", () => {
  const f = fuites("nom", (n, s) => contientMot(n, s));
  assert.deepEqual(f, []);
});

test("aucun nom precede d'un marqueur ne fuit", () => {
  const f = fuites("nom_marqueur", (n, s) => contientMot(n, s));
  assert.deepEqual(f, []);
});

test("mesure : noms inconnus sans marqueur (non bloquant)", (t) => {
  const total = resultats.reduce((a, r) => a + (r.pii.nom_libre || []).length, 0);
  const f = fuites("nom_libre", (n, s) => contientMot(n, s));
  t.diagnostic(`noms libres non masques automatiquement : ${f.length}/${total}`);
});

test("le masquage est idempotent", () => {
  for (const r of resultats) assert.equal(M.masquer(r.sortie).texte, r.sortie);
});

test("les domaines des liens sont conserves pour l'analyse", () => {
  const r = M.masquer("Suivez https://suivi-colis.top/c/AB12CD34?tel=771234567 ou www.exemple.sn");
  assert.deepEqual(r.domaines.sort(), ["exemple.sn", "suivi-colis.top"]);
  assert.ok(!/771234567/.test(r.texte));
});

test("les dates et les annees restent lisibles", () => {
  const r = M.masquer("Recu le 05/10/2026 a 14:32, campagne de 2026.");
  assert.match(r.texte, /05\/10\/2026/);
  assert.match(r.texte, /2026\./);
});

test("normalisation du numero d'expediteur", () => {
  assert.equal(M.normaliserNumero("77 123 45 67"), "221771234567");
  assert.equal(M.normaliserNumero("+221 77-123-45-67"), "221771234567");
  assert.equal(M.normaliserNumero("00221771234567"), "221771234567");
  assert.equal(M.normaliserNumero("123"), "");
});

test("contournements : chiffres pleine chasse et caracteres invisibles", () => {
  const pleineChasse = M.masquer("Appelez le ７７ １２３ ４５ ６７ vite").texte;
  assert.ok(!/[0-9０-９]{2}/.test(pleineChasse.replace("[NUMÉRO]", "")), pleineChasse);
  const invisible = M.masquer("Numero 77\u200b123\u200c45\u206067 et code 4\u00ad8\u200d2913").texte;
  assert.ok(!/\d{3}/.test(invisible), invisible);
  const tiret = M.masquer("Mon numero : 77-123-45-67.").texte;
  assert.match(tiret, /\[NUMÉRO\]/);
});

// Tout chiffre, latin ou arabe, encore lisible dans la sortie (les %20 d'une adresse ne comptent pas).
const chiffresRestants = (s) => s.replace(/%20/g, "").match(/[0-9\u0660-\u0669\u06f0-\u06f9]/g) || [];

test("aucune ecriture d'un numero de telephone ne fuit, quel que soit le separateur", () => {
  const cadres = [(n) => `Appelez le ${n} vite`, (n) => n, (n) => `Contact (${n}).`, (n) => `Le numero:${n}, merci`,
                  (n) => `${n} / ${n}`, (n) => `Le 05/10/2026 ${n}`];
  const fuites = [];
  for (const numero of FORMES.NUMEROS) {
    for (const cadre of cadres) {
      const sortie = M.masquer(cadre(numero)).texte;
      if (chiffresRestants(sortie.replace("05/10/2026", "")).length) fuites.push({ numero, sortie });
    }
  }
  assert.deepEqual(fuites, []);
});

test("les dates, les heures et les petits nombres ne sont pas pris pour des numeros", () => {
  for (const texte of FORMES.INTACTS) assert.equal(M.masquer(texte).texte, texte);
});

test("une reference ou un nom colle a une date reste masque", () => {
  const colles = ["12/05/26TX123456", "01/01/2027MP240101AB", "12/05/26h4512345", "05/10/2026_TX123456", "05/10/2026-AB1234", "TX12/05/2026"];
  for (const texte of colles) {
    const sortie = M.masquer("Recu " + texte + " ok").texte;
    assert.ok(!/\d/.test(sortie.replace(/\d\d\/\d\d\/(?:20)?\d\d/, "")), `${texte} -> ${sortie}`);
  }
  for (const texte of ["Le 05/10/2026Awa Diop", "Awa Diop-77 123 45 67", "Awa-Diop-06.12.34.56.78", "Diop/77/123/45/67"])
    assert.ok(!/Awa|Diop/.test(M.masquer(texte).texte), `${texte} -> ${M.masquer(texte).texte}`);
  assert.equal(M.masquer("Saint-Louis, Free-Money").texte, "Saint-Louis, Free-Money");
});

test("un code ou une reference en italique WhatsApp (_..._) ne fuit pas", () => {
  assert.equal(M.masquer("Votre code : _482913_").texte, "Votre code : _[CODE]_");
  assert.equal(M.masquer("_Ref TX123456_ et _TX123456_").texte, "_Ref [RÉFÉRENCE]_ et _[RÉFÉRENCE]_");
  assert.equal(M.masquer("_Promo 2026_").texte, "_Promo 2026_");
});

test("une reference qui contient un numero est masquee en entier", () => {
  for (const ref of ["CI771234567", "SN82J782811754", "SG62249929 335245800"]) assert.ok(!/\d|CI|SN|SG/.test(M.masquer("Ref " + ref).texte), ref);
});

test("deux numeros cote a cote donnent deux jetons", () => {
  assert.equal(M.masquer("77 123 45 67 / 78 234 56 78").texte, "[NUMÉRO] / [NUMÉRO]");
  assert.equal(M.masquer("(77) 123 45 67, (33) 823 45 67").texte, "[NUMÉRO], [NUMÉRO]");
});

test("un numero suivi d'un F ou annonce comme un solde ne fuit pas a moitie", () => {
  assert.equal(M.masquer("Envoyez au 77 123 45 67F").texte, "Envoyez au [NUMÉRO]F");
  assert.equal(M.masquer("Solde : 77 123 45 67").texte, "Solde : [NUMÉRO]");
  assert.equal(M.masquer("Envoie au 77 123 45 67.500F").texte, "Envoie au [NUMÉRO].[MONTANT]");
  assert.equal(M.masquer("Envoie au 77 123 45 67.5 000 FCFA").texte.replace(/\D/g, ""), "");
  assert.equal(M.masquer("Recu 75 000 F, frais 1 250 F").texte, "Recu [MONTANT], frais [MONTANT]");
});

test("le masquage des numeros est idempotent", () => {
  for (const numero of FORMES.NUMEROS) {
    const une = M.masquer(`Appelez le ${numero} vite`).texte;
    assert.equal(M.masquer(une).texte, une);
  }
});

test("le masquage reste rapide sur un texte fait pour le ralentir", () => {
  for (const motif of ["7 ", "77-", "+2", "(7", "%20", "05/10/", "7/", "00", "1,,,", "(+221"]) {
    const debut = process.hrtime.bigint();
    M.masquer(motif.repeat(Math.ceil(5000 / motif.length)));
    const ms = Number(process.hrtime.bigint() - debut) / 1e6;
    assert.ok(ms < 500, `${motif} : ${ms} ms`);
  }
});

test("le README annonce le bon nombre d'ecritures testees", () => {
  const readme = fs.readFileSync(path.join(__dirname, "..", "README.md"), "utf8");
  assert.ok(readme.includes(`(${FORMES.NUMEROS.length} écritures,`), `attendu : ${FORMES.NUMEROS.length} écritures`);
});

test("la base rejoue les memes ecritures (tests/sql/30_masquage_numeros.sql)", () => {
  const sql = fs.readFileSync(path.join(__dirname, "sql", "30_masquage_numeros.sql"), "utf8");
  const liste = (nom) => JSON.parse(new RegExp(`\\$${nom}\\$([^$]*)\\$${nom}\\$`).exec(sql)[1]);
  assert.deepEqual(liste("numeros"), FORMES.NUMEROS);
  assert.deepEqual(liste("intacts"), FORMES.INTACTS);
});
