/* Facons d'ecrire un numero de telephone qui doivent toutes disparaitre au masquage.
 * Numeros FICTIFS. La meme liste est rejouee sur la base dans tests/sql/30_masquage_numeros.sql :
 * tests/fuite.test.js verifie que les deux listes restent identiques.
 */
"use strict";

// numeros senegalais, mobiles et fixes
const SENEGAL = [
  "77 123 45 67", "771234567", "77.123.45.67", "77-123-45-67",
  "(77) 123 45 67", "(77)123-45-67", "[77] 123 45 67", "(77 123 45 67)",
  "77/123/45/67", "77 / 123 / 45 / 67", "77_123_45_67", "77,123,45,67", "77, 123, 45, 67",
  "77  123  45  67", "77    123    45    67", "77....123....45....67", "77 🇸🇳 123 45 67", "77👉👉👉123👉👉👉45 67", "77 - 123 - 45 - 67", "77*123*45*67", "77|123|45|67", "77:123:45:67",
  "77;123;45;67", "77=123=45=67", "77•123•45•67", "77–123–45–67", "77—123—45—67", "77~123~45~67",
  "7 7 1 2 3 4 5 6 7", "7-7-1-2-3-4-5-6-7", "77/12/34/567", "77/1234567", "(77) 12 34 567",
  "33/823/45/67", "(33) 823 45 67", "30/123/45/67", "30/10/2026/7",
  "+221 77 123 45 67", "(+221) 77 123 45 67", "+221 (77) 123 45 67", "(221)77/123/45/67",
  "00221/77/123/45/67", "+221/77/123/45/67", "221_77_123_45_67", "(00221) 77 123 45 67", "+221, 77, 123, 45, 67"
];
// autres pays : avec indicatif, ou 8 chiffres et plus
const AILLEURS = [
  "+33/6/12/34/56/78", "+33 (0)6 12 34 56 78", "(+33) 6/12/34/56/78", "+223_76_12_34_56", "00 223 76 12 34 56",
  "+1 (770) 123-4567", "(06) 12 34 56 78", "06/12/34/56/78", "06,12,34,56,78", "76/12/34/56",
  // des morceaux qui ressemblent a une date ne doivent pas proteger le numero
  "06/12/10/26/78", "01/06/12/10/26", "06/12/25 56 78",
  // deux numeros a la suite : le second ne doit pas rester a moitie
  "+33 6 12 34 56 78 06.12.34.56.78", "06.93.42.71.05 76553", "06 12 00 34 56 78", "06.12.00.34.56.78", "19-70808, 06.17.99.08.11", "4829+33 6 12 34 56 78"
];
// chiffres deguises : emoji, chiffres arabes, texte souligne, caracteres invisibles
const DEGUISES = [
  "7️⃣7️⃣1️⃣2️⃣3️⃣4️⃣5️⃣6️⃣7️⃣", "7️⃣7️⃣ 1️⃣2️⃣3️⃣ 4️⃣5️⃣ 6️⃣7️⃣", "٧٧ ١٢٣ ٤٥ ٦٧", "۷۷/۱۲۳/۴۵/۶۷", "７７／１２３／４５／６７",
  "7\u03327\u0332 1\u03322\u03323\u0332 4\u03325\u0332 6\u03327\u0332", "77\u2066123\u206945\u202e67",
  "77\u0001123\u000245\u000367"
];
// dans une adresse ou colle a un mot
const COLLES = [
  "wa.me/77-123-45-67", "wa.me/+221-77-123-45-67", "wa.me/221%2077%20123%2045%2067",
  "https://exemple.com/77/123/45/67", "https://exemple.com/p/(77)123.45.67", "https://exemple.com/06-12-34-56-78/",
  "wa.me/77 123 45 67", "https://wa.me/77 12 34 567", "wa.me/+221 77 123 45 67", "wa.me/(77) 123 45 67", "wa.me/76 12 34 56",
  "https://exemple.com/p?tel=77 123 45 67", "https://exemple.com/p?a=1&tel=77-123 45 67", "https://exemple.com/p?t=76 12 34 56",
  "Wave77 123 45 67", "numero77/123/45/67", "numero77 12 34 567", "Moov76 12 34 56", "Moov06# 148 09 60", "Mali/76 12 34 56", "Tel77,123,45,67", "Tel:77/123/45/67", "num_77_123_45_67", "n°77/123/45/67"
];

// Ce qui doit rester lisible : dates, heures, petits nombres.
const INTACTS = [
  "Reçu le 05/10/2026 à 14:32.", "Reçu le 05/10/2026 14:32", "Le 5/1/2027, 3 colis", "Le 30/10/2026, 5 colis livrés",
  "05/10/26 14:32", "Le 05/10/26 à 14h32", "14:32 05/10/26", "14h32, 05/10/26", "Du 05/10/2026 au 12/10/2026", "05/10/2026 - 12/10/2026",
  "Ouvert 7j/7", "Ouvert de 08:00 - 18:00", "En 2025 et 2026", "Étape 1/3, puis 2/3", "Gagné 3-2 puis 1-0"
];

module.exports = { INTACTS, NUMEROS: [].concat(SENEGAL, AILLEURS, DEGUISES, COLLES) };

// `node tests/formes_numeros.js` affiche les deux listes a recopier dans le test SQL.
if (require.main === module) {
  const enJson = (liste) => "[\n" + liste.map((v) => "  " + JSON.stringify(v).replace(/[\u0300-\u036f\u2060-\u206f\u202a-\u202e\u20e3\ufe0f]/g,
    (c) => "\\u" + c.charCodeAt(0).toString(16).padStart(4, "0"))).join(",\n") + "\n]";
  console.log(`$numeros$${enJson(module.exports.NUMEROS)}$numeros$\n\n$intacts$${enJson(module.exports.INTACTS)}$intacts$`);
}
