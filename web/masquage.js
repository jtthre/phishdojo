/* PhishDojo Senegal - masquage des donnees personnelles, execute dans le navigateur.
 *
 * Principe : le message est masque AVANT tout envoi. Ce qui part vers le serveur ne contient
 * plus de numero, de montant, de reference, de code, d'e-mail ni de nom reconnu. Le serveur
 * reapplique les regles deterministes (numeros, e-mails, references, longues suites de
 * chiffres) en seconde ligne de defense : voir supabase/migrations/.
 *
 * Ce module ne depend de rien et s'utilise aussi sous Node (tests de fuite).
 */
(function (root) {
  "use strict";

  var VERSION = "m2";

  var J = {
    tel: "[NUMÉRO]",
    montant: "[MONTANT]",
    ref: "[RÉFÉRENCE]",
    code: "[CODE]",
    email: "[E-MAIL]",
    nom: "[NOM]",
    params: "[PARAMÈTRES]",
    manuel: "[MASQUÉ]"
  };

  // Prenoms et noms de famille courants au Senegal. Liste volontairement large : un faux
  // masquage coute peu, une fuite coute cher. Les marqueurs (« de », « M. »...) attrapent
  // aussi les noms absents de ces listes.
  var PRENOMS = ("Mamadou Moussa Awa Fatou Aminata Ibrahima Cheikh Abdoulaye Ousmane Modou Aliou Khady " +
    "Mariama Ndeye Ndèye Astou Coumba Seynabou Oumar Babacar Pape Papa Mame Adama Assane Lamine " +
    "Mouhamed Mohamed Mohammed Souleymane Daouda Ablaye Bineta Marème Mareme Rokhaya Dieynaba Aissatou " +
    "Aïssatou Yacine Sokhna Fama Bintou Penda Djibril Alassane Serigne Omar Malick Saliou Amadou Demba " +
    "Samba Khadija Fatoumata Absa Khoudia Ngoné Ngone Maimouna Maïmouna Racine Ismaila Ismaïla Elhadji " +
    "Mbaye Birame Boubacar Idrissa Mansour Moustapha Mustapha Ndiaga Ousseynou Pathé Sidy Tidiane " +
    "Youssou Yaya Arame Anta Diarra Dior Fanta Habibatou Kiné Kine Mbayang Nafissatou Oumy Ramatoulaye " +
    "Sala Soda Thioro Yandé Yande Codou Ndella Adja Aby Sophie Marie Jean Paul Pierre").split(" ");
  var NOMS = ("Diop Ndiaye Fall Sow Diallo Faye Gueye Guèye Mbaye Sarr Cisse Cissé Kane Seck Thiam Niang " +
    "Ndoye Dieng Diouf Sall Toure Touré Mbengue Diagne Wade Camara Sène Sene Thiaw Diatta Badji Sambou " +
    "Mendy Gomis Coly Tall Barry Ndour Samb Wane Thiore Thioune Mbodj Ndao Gaye Kebe Kébé Lam Lô Ly " +
    "Ba Bâ Sy Ka Dia Kandji Sagna Sané Sane Tamba Konaté Konate Traoré Traore Keita Keïta Sylla " +
    "Diedhiou Diédhiou Manga Senghor Dione Ngom Pouye Diakhate Diakhaté Dramé Drame Doucoure Doucouré " +
    "Fofana Mané Mane Niasse Bousso Mboup Lo Cissokho Diaw Dabo Dembélé Dembele Sakho Goudiaby").split(" ");

  // Mots en majuscule a ne jamais prendre pour un nom (marques, lieux, mots d'interface).
  var PAS_UN_NOM = ("Wave Orange Money Free Wizall Expresso Sonatel Yas Kash Ecobank CBAO SGBS BICIS BOA UBA " +
    "Banque Société Societe Générale Generale Senelec SenEau Woyofal Rapido DHL Poste La Le Les Un Une " +
    "Sénégal Senegal Dakar Thiès Thies Pikine Guédiawaye Guediawaye Rufisque Touba Mbour Kaolack Ziguinchor " +
    "Saint Louis Tambacounda Kolda Louga Diourbel Fatick Kaffrine Kédougou Matam Sédhiou Gambie Mali " +
    "France Paris Afrique Service Client Clients Support Agent Agence Compte Mon Ma Mes Votre Vos Cher Chère " +
    "Monsieur Madame Bonjour Bonsoir Salam Merci Jërëjëf Urgent Code Retrait Transfert Dépôt Depot " +
    "Facebook WhatsApp Telegram Instagram TikTok Google Apple Microsoft Gmail SMS OTP PIN ID NB OK " +
    "Ramadan Tabaski Korité Magal Lundi Mardi Mercredi Jeudi Vendredi Samedi Dimanche Janvier Février " +
    "Mars Avril Mai Juin Juillet Août Septembre Octobre Novembre Décembre").split(" ");

  function ensemble(liste) {
    var s = Object.create(null);
    liste.forEach(function (m) { s[m.toLowerCase()] = true; });
    return s;
  }
  var SET_PRENOMS = ensemble(PRENOMS), SET_NOMS = ensemble(NOMS), SET_EXCLUS = ensemble(PAS_UN_NOM);

  var MAJ = "A-ZÀÂÄÇÉÈÊËÎÏÔÖÙÛÜŸÑ";
  var MIN = "a-zàâäçéèêëîïôöùûüÿñœæ";
  var MOT_CAP = "[" + MAJ + "][" + MIN + MAJ + "'’-]*";

  // ---------------------------------------------------------------------------- utilitaires
  function proteger(texte, re, store, transform) {
    return texte.replace(re, function () {
      var m = arguments[0];
      var val = transform ? transform.apply(null, arguments) : m;
      store.push(val);
      return "\u0000" + (store.length - 1) + "\u0000";
    });
  }
  function restaurer(texte, store) {
    // deux passes : un element protege peut en contenir un autre
    for (var i = 0; i < 2; i++) {
      texte = texte.replace(/\u0000(\d+)\u0000/g, function (_, n) { return store[+n]; });
    }
    return texte;
  }

  // ---------------------------------------------------------------------------- regles
  var RE_EMAIL = /[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g;

  var TLD = "sn|com|net|org|info|xyz|top|online|site|app|me|io|co|ly|gl|cc|ru|cn|tk|ml|ga|cf|gq|link|club|shop|live|vip|pro|biz|fr|africa|store|click|icu|cyou|buzz|win|bid|loan|work|page|dev|ws|tv";
  var RE_URL = new RegExp(
    "\\b(?:https?:\\/\\/|www\\.)[^\\s<>\"'«»]+" +
    "|\\b[a-z0-9](?:[a-z0-9-]*[a-z0-9])?(?:\\.[a-z0-9](?:[a-z0-9-]*[a-z0-9])?)*\\.(?:" + TLD + ")\\b(?:\\/[^\\s<>\"'«»]*)?",
    "gi");

  // Entre deux chiffres d'un numero, tout ce qui n'est ni une lettre ni un chiffre compte comme
  // separateur, jusqu'a cinq caracteres (un emoji compte pour un) : « (77) 123 », « 77/123 »,
  // « 77 - 123 ». Enumerer les separateurs un par un laissait passer tous ceux auxquels on n'avait
  // pas pense. Le caractere nul est exclu : il entoure les elements proteges (voir proteger).
  var LETTRE = "A-Za-zÀ-ÖØ-öø-ÿŒœŸ";
  function sepSauf(exclus) {
    return "(?:%20|[\\uD800-\\uDBFF][\\uDC00-\\uDFFF]|[^0-9" + LETTRE + "\\u0000\\uD800-\\uDFFF" + exclus + "]){0,5}";
  }
  var SEP = sepSauf(""), SEP_INTL = sepSauf("+"), SEP_LONG = sepSauf(":");
  // Une lettre est admise devant un numero (« Wave77 123 45 67 »), sauf si tout tient en un seul
  // jeton (« CI771234567 ») : c'est alors une reference, masquee en entier par RE_REF.
  function pasUnJeton(n) { return "(?!\\d(?:[._\\/\\-]{0,5}\\d){" + (n - 1) + "})"; }

  // 1. Numeros senegalais (mobiles 70-78, fixes 30 et 33) en 2-3-2-2, avec ou sans indicatif,
  // sans s'arreter au milieu d'une suite (« 70808, 06.17.99.08.11 ») : la regle 3 la prend entiere.
  // Un point suivi de trois chiffres ou plus commence un montant (« 77 123 45 67.500F »).
  var OP_SN = "(?:7[0-8]|3[03])";
  var RE_TEL_SN = new RegExp(
    "(^|[^0-9" + LETTRE + "]|%20|[" + LETTRE + "]" + pasUnJeton(9) + ")" +
    "(?:(?:\\((?:\\+|00)?\\s?221\\)|(?:\\+|00)?\\s?221)" + SEP + ")?" +
    "(?:\\(" + OP_SN + "\\)|\\[" + OP_SN + "\\]|7" + SEP + "[0-8]|3" + SEP + "[03])" +
    SEP + "\\d{3}" + SEP + "\\d{2}" + SEP + "\\d{2}(?![_\\/\\-]?\\d|\\.\\d{1,2}(?!\\d))", "g");
  // 2. Numeros avec « + » et indicatif.
  var RE_TEL_INTL = new RegExp(
    "(?:\\(\\+\\d{1,3}\\)|\\+" + SEP_INTL + "\\d)(?:" + SEP_INTL + "\\d){6,}", "g");
  // 3. Toute suite d'au moins 8 chiffres, quel que soit son decoupage. « : » n'y separe pas deux
  // chiffres, pour garder les horaires (« 08:00 - 18:00 »).
  var RE_LONG = new RegExp("\\d(?:" + SEP_LONG + "\\d){7,}", "g");
  // La meme, quand un espace (ou « # », « ( »...) la coupe : passe avant les references, sinon
  // « Moov76 12 34 56 » deviendrait « [RÉFÉRENCE] 12 34 56 ». Elle part du vrai debut de la suite,
  // jamais du milieu.
  var LIENS = "[.,_()\\/+\\-]";
  var RE_LONG_COUPE = new RegExp(
    "(^" + LIENS + "{0,5}|%20|[^0-9A-Za-z.,_()\\/+\\-]" + LIENS + "{0,5}|[A-Za-z]" + LIENS + "{1,5}|[A-Za-z]" + pasUnJeton(8) + ")" +
    "(?=[\\d.\\-_\\/]*[^0-9" + LETTRE + "\\u0000.\\-_\\/])\\d(?:" + SEP_LONG + "\\d){7,}", "g");
  // Dans le chemin d'une adresse, « / » separe des dossiers (« /2026/10/05/12 ») : il ne compte
  // comme separateur que pour un numero senegalais.
  var RE_LONG_CHEMIN = new RegExp("\\d(?:" + sepSauf(":\\/") + "\\d){7,}", "g");

  // Dates jj/mm/aaaa et jj/mm/aa, mises a l'abri avant la recherche des numeros. Une date collee
  // a d'autres chiffres (« 06/12/10/26/78 ») est un numero, et une date prise dans un jeton avec
  // des lettres (« 12/05/26TX123456 ») est une reference : RE_REF s'en charge.
  var RE_JOUR = /(?:0?[1-9]|[12]\d|3[01])\/(?:0?[1-9]|1[0-2])\/(?:(?:19|20)\d{2}|\d{2})(?!\d)/g;
  var RE_CHIFFRE_AVANT = new RegExp("\\d" + SEP + "$");
  var RE_CHIFFRE_APRES = new RegExp("^" + SEP + "\\d");
  var RE_JETON_AVANT = /[A-Za-z][A-Za-z0-9.\-_\/]{0,40}$/, RE_JETON_APRES = /^[A-Za-z0-9.\-_\/]{0,40}[A-Za-z]/;
  var RE_HEURE_AVANT = /(?:^|\D)\d{1,2}\s?[h:]\s?\d{2},?\s$/;
  var RE_HEURE_APRES = /^\s+\d{1,2}\s?[h:]\s?\d{2}(?!\d)/;

  function protegerDates(texte, store) {
    return texte.replace(RE_JOUR, function (date, position) {
      var avant = texte.slice(Math.max(0, position - 41), position);
      var apres = texte.slice(position + date.length, position + date.length + 41);
      var anneeComplete = /\d{4}$/.test(date);
      if (/\d\/?$/.test(avant) || /^\/\d/.test(apres)) return date;
      if (RE_JETON_AVANT.test(avant) || RE_JETON_APRES.test(apres)) return date;
      if (!anneeComplete && ((RE_CHIFFRE_AVANT.test(avant) && !RE_HEURE_AVANT.test(avant)) ||
          (RE_CHIFFRE_APRES.test(apres) && !RE_HEURE_APRES.test(apres)))) return date;
      store.push(date);
      return "\u0000" + (store.length - 1) + "\u0000";
    });
  }

  var DEVISE = "(?:f\\s?cfa|fcfa|cfa|xof|francs?|frs?|f)";
  var NOMBRE = "\\d{1,3}(?:[\\s.,\\u00a0]\\d{3})+(?:[.,]\\d+)?|\\d+(?:[.,]\\d+)?";
  var RE_MONTANT = new RegExp(
    "(?:(?:" + NOMBRE + ")\\s?" + DEVISE + "(?![" + MIN + MAJ + "])" +
    "|\\b(?:cfa|fcfa|xof)\\s?(?:" + NOMBRE + "))", "gi");
  // « solde : 42 500 », « montant de 25000 » : le mot-cle reste, le nombre part.
  var RE_MONTANT_MOT = new RegExp(
    "\\b(montant|somme|solde|frais)(\\s*(?:de|:)?\\s*)(?:" + NOMBRE + ")", "gi");

  // References de transaction : un jeton qui melange lettres et chiffres, 6 caracteres ou plus.
  // (sans lookbehind : les anciens Safari iOS ne le comprennent pas)
  var RE_REF = /(^|[^A-Za-z0-9\u0000])((?=[A-Za-z0-9.\-_\/]*\d)(?=[A-Za-z0-9.\-_\/]*[A-Za-z])[A-Za-z0-9][A-Za-z0-9.\-_\/]{4,}[A-Za-z0-9])(?![A-Za-z0-9])/g;

  var RE_DATE = /\b\d{1,2}[\/.\-]\d{1,2}[\/.\-](?:\d{4}|\d{2})\b|\b\d{1,2}\s?[h:]\s?\d{2}\b/g;
  var RE_ANNEE = /\b(?:19|20)\d{2}\b/g;
  // « _ » entoure les mots en italique sur WhatsApp (« _482913_ ») : il ne fait pas partie du code.
  var RE_CODE = /(^|[^A-Za-z0-9])(?!(?:19|20)\d{2}(?![A-Za-z0-9]))\d{4,8}(?![A-Za-z0-9])/g;

  // Noms : apres un marqueur, ou mots reconnus dans les listes.
  var MARQUEURS = "(?:de|du|à|a|par|pour|chez|avec|from|to|M\\.|Mr\\.?|Mme|Mlle|Monsieur|Madame|Mademoiselle|Dr\\.?|cher|chère|bonjour|bonsoir|salut|salam|nom|prénom|bénéficiaire|beneficiaire|expéditeur|expediteur|destinataire|titulaire|client)";
  var RE_APRES_MARQUEUR = new RegExp(
    "(^|[^" + MIN + MAJ + "])(" + MARQUEURS + ")(\\s*:?\\s+)((?:" + MOT_CAP + ")(?:\\s+(?:" + MOT_CAP + ")){0,3})", "g");
  var RE_MOT_CAP = new RegExp("(^|[^" + MIN + MAJ + "\\u0000\\[])(" + MOT_CAP + ")(?![" + MIN + MAJ + "'’-])", "g");

  function estNomProbable(mot) {
    var m = mot.toLowerCase();
    if (SET_EXCLUS[m]) return false;
    return !!(SET_PRENOMS[m] || SET_NOMS[m]);
  }

  // « M. Ndiongue », « Madame Mbissine Djigo » : apres un titre, le mot en majuscule est un nom.
  var RE_TITRE = new RegExp(
    "(^|[^" + MIN + MAJ + "])(M\\.|Mr\\.?|Mme\\.?|Mlle\\.?|Monsieur|Madame|Mademoiselle|Dr\\.?|Docteur|Me\\.?|Maître)(\\s+)" +
    "((?:" + MOT_CAP + ")(?:\\s+(?:" + MOT_CAP + ")){0,3})", "g");

  function masquerNomsApresTitre(texte) {
    return texte.replace(RE_TITRE, function (tout, avant, titre, espace, groupe) {
      var mots = groupe.split(/\s+/), garde = 0;
      while (garde < mots.length && !SET_EXCLUS[mots[garde].toLowerCase()]) garde++;
      if (!garde) return tout;
      var reste = mots.slice(garde).join(" ");
      return avant + titre + espace + J.nom + (reste ? " " + reste : "");
    });
  }

  function masquerNomsApresMarqueur(texte) {
    return texte.replace(RE_APRES_MARQUEUR, function (tout, avant, marqueur, espace, groupe) {
      var mots = groupe.split(/\s+/);
      // on s'arrete au premier mot exclu (marque, lieu, mot d'interface)
      var garde = [];
      for (var i = 0; i < mots.length; i++) {
        if (SET_EXCLUS[mots[i].toLowerCase()]) break;
        garde.push(mots[i]);
      }
      if (!garde.length) return tout;
      // un seul mot en tete de phrase apres « a » ou « de » peut etre un mot ordinaire :
      // on ne masque que s'il est connu ou en majuscules, ou si un second mot suit
      if (garde.length === 1 && /^(?:de|du|à|a|par|pour|chez|avec|to|from)$/i.test(marqueur)) {
        var w = garde[0];
        var enCapitales = w.length > 1 && w === w.toUpperCase();
        if (!estNomProbable(w) && !enCapitales) return tout;
      }
      var reste = mots.slice(garde.length).join(" ");
      return avant + marqueur + espace + J.nom + (reste ? " " + reste : "");
    });
  }

  function masquerNomsConnus(texte) {
    return texte.replace(RE_MOT_CAP, function (tout, avant, mot) {
      // « Diop-[NUMÉRO] », « Awa-Diop » : le trait d'union ne doit pas cacher un nom connu
      var bord = /['’-]*$/.exec(mot)[0];
      return mot.split(/['’-]/).some(estNomProbable) ? avant + J.nom + bord : tout;
    }).replace(/\[NOM\](?:\s+\[NOM\])+/g, J.nom);
  }

  function nettoyerUrl(url, domaines) {
    var brut = /\[[^\[\]]+\]$/.test(url) ? url : url.replace(/[.,;:!?)\]]+$/, "");
    var fin = url.slice(brut.length);
    var m = /^((?:https?:\/\/)?)([^\/?#]+)([^?#]*)(\?[^#]*)?(#.*)?$/i.exec(brut);
    if (!m) return url;
    var hote = m[2].toLowerCase().replace(/^www\./, "");
    if (domaines.indexOf(hote) < 0) domaines.push(hote);
    var chemin = m[3] || "";
    // un numero ou un identifiant peut se cacher dans le chemin (wa.me/2217..., /suivi/AB12CD34)
    chemin = masquerNumeros(chemin.replace(/(?=[A-Za-z0-9]*\d)(?=[A-Za-z0-9]*[A-Za-z])[A-Za-z0-9]{6,}/g, J.ref))
                   .replace(RE_LONG_CHEMIN, J.tel)
                   .replace(/\d{6,}/g, J.tel);
    var requete = m[4] ? "?" + J.params : "";
    return m[1] + m[2] + chemin + requete + fin;
  }

  // « wa.me/77 123 45 67 », « ...?tel=77 123 45 67 » : l'adresse s'arrete a l'espace et emporterait
  // le debut du numero. Ces chiffres de fin (sept au plus : au-dela, le numero est deja entier)
  // restent dans le texte, pour etre masques avec la suite.
  var RE_CHIFFRES_FIN = /(?:^|[^0-9A-Za-zÀ-ÿ.,\-_()\[\]+])([+(\[]{0,2}\d(?:[.,\-_()\[\]+]*\d){0,6}[.,\-_()\[\]+]*)$/;
  function protegerUrls(texte, store, domaines) {
    return texte.replace(RE_URL, function (url, position) {
      var suite = texte.slice(position + url.length, position + url.length + 20);
      var fin = RE_CHIFFRE_APRES.test(suite) ? RE_CHIFFRES_FIN.exec(url) : null;
      var chiffres = fin ? fin[1] : "";
      if (chiffres) url = url.slice(0, url.length - chiffres.length);
      store.push(nettoyerUrl(url, domaines));
      return "\u0000" + (store.length - 1) + "\u0000" + (chiffres && /[?#]/.test(url) ? " " : "") + chiffres;
    });
  }

  function apresPrefixe(_, avant) { return avant + J.tel; }
  function masquerNumeros(texte) {
    return texte.replace(RE_TEL_SN, apresPrefixe).replace(RE_TEL_INTL, J.tel);
  }

  // NFKC ramene les chiffres « exotiques » (pleine chasse, exposants...) a 0-9 ; les chiffres
  // arabes sont convertis. On retire ce qui sert a couper un numero sans se voir : caracteres
  // de controle, invisibles, sens d'ecriture, et decorations (emoji « 7 » encadre, soulignement).
  function normaliser(texte) {
    return String(texte || "").normalize("NFKC")
      .replace(/[\u0000-\u0008\u000E-\u001F\u007F\u00AD\u0300-\u036F\u061C\u180E\u200B-\u200F\u202A-\u202E\u2060-\u206F\u20E3\uFE00-\uFE0F\uFEFF]/g, "")
      .replace(/[\u0660-\u0669\u06F0-\u06F9]/g, function (c) {
        return String(c.charCodeAt(0) - (c < "\u06F0" ? 0x0660 : 0x06F0));
      });
  }

  // ---------------------------------------------------------------------------- API
  function masquer(texte) {
    var domaines = [];
    var store = [];
    var t = normaliser(texte);

    t = t.replace(RE_EMAIL, J.email);
    t = protegerUrls(t, store, domaines);
    t = protegerDates(t, store);
    // avant les montants : sinon « 77 123 45 67F » devient « 77 123 45 [MONTANT] »
    t = t.replace(RE_TEL_SN, apresPrefixe);
    t = t.replace(RE_MONTANT, J.montant);
    t = t.replace(RE_MONTANT_MOT, function (_, mot, esp) { return mot + esp + J.montant; });
    t = masquerNumeros(t).replace(RE_LONG_COUPE, apresPrefixe);
    t = t.replace(RE_REF, function (_, avant) { return avant + J.ref; });
    t = t.replace(RE_LONG, J.tel);
    t = proteger(t, RE_DATE, store);
    t = proteger(t, RE_ANNEE, store);
    t = t.replace(RE_CODE, function (_, avant) { return avant + J.code; });
    t = masquerNomsApresTitre(t);
    t = masquerNomsApresMarqueur(t);
    t = masquerNomsConnus(t);
    t = restaurer(t, store);

    return { texte: t, domaines: domaines, version: VERSION };
  }

  // Masquage manuel : remplace toutes les occurrences d'un extrait choisi par la personne.
  function masquerExtrait(texte, extrait) {
    extrait = String(extrait || "").trim();
    if (extrait.length < 2) return texte;
    return texte.split(extrait).join(J.manuel);
  }

  // Normalise un numero d'expediteur pour l'empreinte serveur (chiffres seuls, indicatif 221).
  function normaliserNumero(n) {
    var d = normaliser(n).replace(/\D/g, "");
    if (d.indexOf("00") === 0) d = d.slice(2);
    if (d.length === 9 && /^(?:7[0-8]|3[03])/.test(d)) d = "221" + d;
    return d.length >= 8 && d.length <= 15 ? d : "";
  }

  var api = { masquer: masquer, masquerExtrait: masquerExtrait, normaliserNumero: normaliserNumero, JETONS: J, VERSION: VERSION };
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.Masquage = api;
})(typeof self !== "undefined" ? self : this);
