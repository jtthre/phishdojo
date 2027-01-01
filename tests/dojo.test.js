/* Dojo : correction des exercices, progression, ceintures, et regle 5 de CLAUDE.md
 * (« realiste mais desamorce ») verifiee sur chaque texte du contenu. */
"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const WEB = path.join(__dirname, "..", "web");
const D = require(path.join(WEB, "dojo-moteur.js"));
const Masquage = require(path.join(WEB, "masquage.js"));

const ctx = { window: {} };
vm.createContext(ctx);
for (const f of ["situations.js", "dojo-contenu.js"]) vm.runInContext(fs.readFileSync(path.join(WEB, f), "utf8"), ctx);
const SITUATIONS = ctx.window.PDS_SITUATIONS;
const DOJO = ctx.window.PDS_DOJO;

// ------------------------------------------------------------------ moteur
const scam = { arnaque: true, passages: [{ indice: true }, { indice: true }, { indice: true }, { indice: true }, {}] };
const sain = { arnaque: false, passages: [{}, {}, {}] };

test("qcm : seule la bonne reponse compte", () => {
  assert.equal(D.corrigerQcm({ bonne: 1 }, 1).ok, true);
  assert.equal(D.corrigerQcm({ bonne: 1 }, 0).ok, false);
});

test("indices : trouves, manques et fausses alertes sont comptes", () => {
  const r = D.corrigerIndices(scam, [true, true, true, false, true], true);
  assert.deepEqual({ ...r }, { trouves: 3, manques: 1, fausses: 1, total: 4, verdictOk: true, ok: false }, "le seul passage sain est coche");
  assert.equal(D.corrigerIndices(scam, [true, true, true], true).ok, true);
});

test("indices : il faut le bon verdict, la moitie des indices et pas trop de fausses alertes", () => {
  assert.equal(D.corrigerIndices(scam, [true, true], true).ok, true, "la moitie suffit");
  assert.equal(D.corrigerIndices(scam, [true], true).ok, false, "un indice sur quatre ne suffit pas");
  assert.equal(D.corrigerIndices(scam, [true, true, true, true], false).ok, false, "mauvais verdict");
  assert.equal(D.corrigerIndices(scam, [], true).ok, false, "verdict juste mais rien de coche");
  const deuxSains = { arnaque: true, passages: [{ indice: true }, { indice: true }, {}, {}] };
  assert.equal(D.corrigerIndices(deuxSains, [true, true, true], true).ok, true, "une fausse alerte sur deux passages sains");
  assert.equal(D.corrigerIndices(deuxSains, [true, true, true, true], true).ok, false, "tout cocher");
});

test("indices : un message sain se reussit sans rien cocher", () => {
  assert.equal(D.corrigerIndices(sain, [], false).ok, true);
  assert.equal(D.corrigerIndices(sain, [true], false).ok, false, "une fausse alerte");
  assert.equal(D.corrigerIndices(sain, [], true).ok, false, "crier au loup");
});

test("progression : un stockage falsifie ou abime ne donne que des nombres bornes", () => {
  const modules = [{ id: "a", total: 10 }, { id: "b", total: 5 }];
  assert.deepEqual(D.assainir({ a: 999, b: 3.7, inconnu: 4 }, modules), { a: 10, b: 3 });
  assert.deepEqual(D.assainir({ a: "<img src=x>", b: -2 }, modules), { a: 0, b: 0 });
  assert.deepEqual(D.assainir({ a: NaN, b: Infinity }, modules), { a: 0, b: 0 });
  for (const abime of [null, undefined, 3, "x", []]) assert.deepEqual(D.assainir(abime, modules), {});
});

test("progression : on garde le meilleur resultat, zero compris", () => {
  const p = { a: 4 };
  assert.deepEqual(D.enregistrer(p, "a", 2), { a: 4 });
  assert.deepEqual(D.enregistrer(p, "a", 7), { a: 7 });
  assert.deepEqual(D.enregistrer(p, "b", 0), { a: 4, b: 0 });
  assert.deepEqual(p, { a: 4 }, "l'objet recu n'est pas modifie");
});

test("ceinture : elle porte sur tout le parcours, aux seuils annonces", () => {
  const modules = [{ id: "a", total: 10 }, { id: "b", total: 10 }];
  const niveau = (a, b) => D.ceinture(modules, { a, b }).niveau;
  assert.equal(D.ceinture(modules, {}).niveau, 0);
  assert.equal(niveau(10, 0), 1, "un seul module parfait ne suffit pas pour la verte");
  assert.deepEqual([niveau(4, 3), niveau(4, 4), niveau(6, 6), niveau(8, 7), niveau(9, 9)], [0, 1, 2, 3, 4]);
  assert.equal(D.ceinture([], {}).niveau, 0, "parcours vide");
  const t = ctx.window.PDS_I18N.fr;
  assert.equal(t.djCeintures.length, D.SEUILS.length + 1);
  assert.match(t.djRegle, new RegExp(`${Math.round(D.SEUILS[3] * 100)} %`), "la regle affichee suit le seuil du moteur");
});

test("melanger rend une permutation", () => {
  for (const n of [0, 1, 9, 12]) assert.deepEqual(D.melanger(n).sort((a, b) => a - b), Array.from({ length: n }, (_, i) => i));
});

// ------------------------------------------------------------------ contenu : forme
test("situations : trois reflexes, une bonne reponse, une explication", () => {
  assert.ok(SITUATIONS.length >= 12);
  assert.equal(new Set(SITUATIONS.map((s) => s.id)).size, SITUATIONS.length, "identifiants uniques");
  for (const s of SITUATIONS) {
    assert.equal(s.choix.length, 3, s.id);
    assert.ok(s.bonne >= 0 && s.bonne < 3, s.id);
    for (const x of [s.scene, s.pourquoi, s.methode, ...s.choix]) assert.ok(x.fr && x.fr.length > 5, s.id);
  }
  // la bonne reponse ne doit pas se deviner a sa place
  assert.equal(new Set(SITUATIONS.map((s) => s.bonne)).size, 3);
});

for (const [langue, contenu] of Object.entries(DOJO)) {
  const messages = contenu.messages;

  test(`messages (${langue}) : chaque passage est explique, et le verdict suit les indices`, () => {
    assert.equal(new Set(messages.map((m) => m.id)).size, messages.length, "identifiants uniques");
    for (const m of messages) {
      const indices = m.passages.filter((p) => p.indice).length;
      assert.ok(m.canal && m.de && m.contexte && m.bilan, m.id);
      assert.ok(m.passages.length >= 3, m.id);
      for (const p of m.passages) assert.ok(p.t && p.pourquoi && p.pourquoi.length > 20, m.id + " : " + p.t);
      if (m.arnaque) assert.ok(indices >= 2 && m.passages.length - indices >= 2, m.id + " : au moins deux indices et deux passages sains");
      else assert.equal(indices, 0, m.id + " : un message sain n'a aucun indice");
    }
    // assez de messages sains pour que « tout est une arnaque » ne soit pas une bonne strategie
    const sains = messages.filter((m) => !m.arnaque).length;
    assert.ok(sains / messages.length >= 0.3, `${sains} messages sains sur ${messages.length}`);
  });

  test(`messages (${langue}) : aucune reponse toute faite ne reussit`, () => {
    const tout = (m) => m.passages.map(() => true);
    let sansLire = 0;
    for (const m of messages) {
      assert.equal(D.corrigerIndices(m, tout(m), true).ok, false, m.id + " : tout cocher, « arnaque »");
      assert.equal(D.corrigerIndices(m, tout(m), false).ok, false, m.id + " : tout cocher, « rien d'anormal »");
      assert.equal(D.corrigerIndices(m, [], true).ok, false, m.id + " : ne rien cocher, « arnaque »");
      if (D.corrigerIndices(m, [], false).ok) sansLire++;
    }
    assert.ok(sansLire / messages.length <= 0.4, "« rien d'anormal » partout ne reussit que les messages sains");
    // les crochets ne trahissent pas la reponse : on en trouve aussi sur des passages sains
    const resumes = messages.flatMap((m) => [...m.passages]).filter((p) => /^\[.+\]$/.test(p.t));
    assert.ok(resumes.filter((p) => !p.indice).length >= resumes.length / 3, "trop de crochets sur les seuls indices");
  });

  test(`parcours (${langue}) : identifiants uniques et sources existantes`, () => {
    const modules = contenu.parcours.flatMap((p) => [...p.modules]);
    assert.equal(new Set(modules.map((m) => m.id)).size, modules.length);
    for (const m of modules) {
      const source = m.source === "situations" ? SITUATIONS : contenu[m.source];
      assert.ok(source && source.length, m.id);
      assert.ok(["qcm", "indices"].includes(m.type), m.id);
    }
  });
}

// ------------------------------------------------------------------ contenu : regle 5
function textes(valeur, chemin, sortie) {
  if (typeof valeur === "string") sortie.push([chemin, valeur]);
  else if (valeur && typeof valeur === "object") for (const k of Object.keys(valeur)) textes(valeur[k], chemin + "." + k, sortie);
  return sortie;
}
vm.runInContext(fs.readFileSync(path.join(WEB, "i18n.js"), "utf8"), ctx);
const INTERFACE = Object.fromEntries(Object.entries(ctx.window.PDS_I18N.fr).filter(([k]) => /^(dj|ap|acDojo|acT\d)/.test(k)));
const TOUS = textes(SITUATIONS, "situations", []).concat(textes(DOJO, "dojo", []), textes(INTERFACE, "interface", []));

// Ce qui ressemble a un nom de domaine : deux etiquettes ou plus separees par un point sans espace.
const DOMAINE = /[a-z0-9\u00c0-\uffff](?:[a-z0-9\u00c0-\uffff-]*[a-z0-9\u00c0-\uffff])?(?:\.[a-z0-9\u00c0-\uffff-]+)*\.[a-z\u00c0-\uffff][a-z0-9\u00c0-\uffff-]+/giu;
const RESERVE = /\.(example|test|invalid)$/i;

function infractions(brut) {
  const res = [];
  // formes exotiques ramenees aux formes simples : pleine chasse, points ideographiques, caracteres invisibles
  const texte = brut.normalize("NFKC").replace(/\p{Cf}/gu, "").replace(/\u3002/g, ".");
  if (/https?:|ftp:|javascript:|data:/i.test(texte)) res.push("adresse active (ecrire hxxps)");
  if (/<\/?[a-z]|&#?\w+;/i.test(texte)) res.push("HTML");
  // adresse e-mail : seul ce qui suit l'arobase est un domaine, si la partie gauche n'en imite pas un
  const sansLocal = texte.replace(/(?<![\w.+-])[\w+-]+@(?=[a-z0-9-]+[.[])/gi, "");
  for (const d of sansLocal.match(DOMAINE) || []) if (!RESERVE.test(d)) res.push("domaine ni reserve ni neutralise : " + d);
  if (/\b\d{1,3}(?:\.\d{1,3}){3}\b/.test(texte)) res.push("adresse IP");
  // deux detecteurs de numeros : le masquage du site, et un controle qui n'en depend pas
  if (/\[NUM/i.test(Masquage.masquer(texte).texte) || /\d(?:[ .\p{Pd}/_,()·|]*\d){6,}/u.test(texte)) res.push("numero de telephone");
  if (/[*#]\d{2,}[*#]/.test(texte)) res.push("code USSD");
  return res;
}

test("le detecteur de la regle 5 voit bien les infractions", () => {
  for (const mauvais of ["allez sur faceb00k.com", "https://exemple.test/x", "voir www.wave-sn.co/login", "p\u0430ypal.com",
    "wave.sn/paiement@", "Allez sur wave-sn.co/x?m=@", "wave-sn.co@", "wave-sn.co@messagerie.example", "ecrire a agent@banque.sn",
    "wave-sn\u3002com", "wave-sn\u2024com", "wave-sn\uff0ecom", "wave-sn\u200b.com", "41.82.10.5/login", "192.168.1.10",
    "Appelez le 77 123 45 67", "Appelez le +221771234567", "(77) 123 45 67", "77/123/45/67", "77_123_45_67", "77,123,45,67",
    "77\u00a0123\u00a045\u00a067", "77\u2013123\u201345\u201367", "77\u00b7123\u00b745\u00b767", "77|123|45|67", "Tel771234567", "771234567F", "tapez #144*391#", "tapez *144#", "<a href=x>ici</a>"]) {
    assert.notDeepEqual(infractions(mauvais), [], mauvais);
  }
  for (const bon of ["allez sur faceb00k[.]com", "recrutement-entreprise@messagerie.example", "Num\u00e9ro (77 XXX XX XX)", "Fin. Suite",
    "hxxps://exemple[.]com/x", "30 000 F deviennent 90 000 F", "[demande de payer des frais]"]) {
    assert.deepEqual(infractions(bon), [], bon);
  }
});

test("regle 5 : aucun lien actif, aucun domaine reel, aucun vrai numero dans le contenu du Dojo", () => {
  assert.ok(TOUS.length > 150, String(TOUS.length));
  for (const [chemin, texte] of TOUS) assert.deepEqual(infractions(texte), [], chemin + " : " + texte);
});

test("regle 5 : la demande de l'escroc est resumee, jamais redigee", () => {
  for (const contenu of Object.values(DOJO)) {
    for (const m of contenu.messages.filter((x) => x.arnaque)) {
      assert.ok(m.passages.some((p) => p.indice && /^\[.+\]$/.test(p.t)), m.id + " : resumer la demande entre crochets");
    }
  }
});

test("regle 5 : la page marque chaque message comme un exercice et ne cree aucun lien", () => {
  const js = fs.readFileSync(path.join(WEB, "apprendre.js"), "utf8");
  assert.match(js, /t\.djExercice \+ " · " \+ ex\.canal/);
  assert.doesNotMatch(js, /\.(inner|outer)HTML|insertAdjacentHTML\(|el\("a"|createElement\("a"|\.href\s*=/);
});
