/* PhishDojo - contenu du Dojo : parcours, modules et messages a decortiquer. Donnees seules.
 *
 * Regle 5 de CLAUDE.md (« realiste mais desamorce »), verifiee par tests/dojo.test.js :
 *  - messages inventes et annotes ; la demande de l'escroc est resumee entre crochets, jamais
 *    redigee : le texte ne peut pas servir de modele. Des passages sains sont aussi resumes, pour
 *    que les crochets ne trahissent pas la reponse ;
 *  - domaines reserves (.example, .test) ou neutralises ([.]), aucun lien ;
 *  - aucun vrai numero (chiffres remplaces par X), aucun nom de personne, aucune marque imitee.
 *
 * Passage : { t: texte, indice: true si c'est un signal d'arnaque, pourquoi: explication }.
 * Les passages sains ont aussi leur « pourquoi » : il s'affiche si on les a coches a tort. */
window.PDS_DOJO = {
  fr: {
    parcours: [
      {
        id: "public",
        titre: "Grand public",
        texte: "Les bons réflexes face aux SMS, à WhatsApp et aux appels.",
        modules: [
          { id: "reflexes", type: "qcm", source: "situations", titre: "Les bons réflexes", texte: "Une situation, trois réactions possibles : laquelle vous protège ?" },
          { id: "indices", type: "indices", source: "messages", titre: "Repérer les indices", texte: "Cochez ce qui cloche dans un message, puis rendez votre verdict. Attention : certains messages sont sains." }
        ]
      },
      {
        id: "analyste",
        titre: "Analyste",
        texte: "Adresses imitées, en-têtes d'e-mail, redirections, pièces jointes : lire des traces brutes et justifier son verdict.",
        modules: []
      }
    ],
    messages: [
      {
        id: "compte-suspendu", canal: "SMS", de: "Numéro inconnu (77 XXX XX XX)", arnaque: true,
        contexte: "Vous utilisez un service de mobile money. Ce SMS arrive en pleine journée.",
        passages: [
          { t: "Cher client,", pourquoi: "Une formule impersonnelle ne prouve rien à elle seule : beaucoup de vrais SMS commencent ainsi." },
          { t: "votre compte sera suspendu aujourd'hui à 18 h.", indice: true, pourquoi: "Menace et délai très court : on veut vous faire agir avant de réfléchir." },
          { t: "[demande de confirmer votre code secret]", indice: true, pourquoi: "Votre code, vous le saisissez vous-même dans l'application ou le menu officiel du service. Personne n'a à vous demander de le communiquer." },
          { t: "Adresse indiquée : mobile-money-verification[.]example", indice: true, pourquoi: "L'adresse contient des mots rassurants, mais ce n'est pas celle de votre service. Passez toujours par l'application." },
          { t: "[formule de politesse]", pourquoi: "Une politesse banale, présente dans les vrais messages comme dans les faux." }
        ],
        bilan: "Urgence, demande de code, adresse inconnue : trois signaux qui vont souvent ensemble. Le bon réflexe est d'ouvrir soi-même l'application officielle."
      },
      {
        id: "depot-recu", canal: "SMS", de: "Votre service de mobile money", arnaque: false,
        contexte: "Un client vient de vous payer devant vous.",
        passages: [
          { t: "Vous avez reçu 15 000 F.", pourquoi: "Vous attendiez ce paiement, et le message ne fait que vous informer." },
          { t: "Nouveau solde : 18 250 F.", pourquoi: "Un avis de dépôt indique souvent le solde. Il suffit de comparer avec l'application." },
          { t: "[date, heure et référence de l'opération]", pourquoi: "Ces détails permettent de retrouver l'opération dans l'historique de l'application." },
          { t: "Pour toute question, ouvrez votre application.", pourquoi: "Le message renvoie vers l'application, pas vers un lien ou un numéro inconnu." }
        ],
        bilan: "Ce message ne demande rien : ni code, ni clic, ni argent. Mais un avis de dépôt peut être imité, nom d'expéditeur compris : avant de remettre la marchandise, vérifiez toujours le solde dans l'application."
      },
      {
        id: "proche-presse", canal: "WhatsApp", de: "Numéro inconnu (76 XXX XX XX)", arnaque: true,
        contexte: "La photo de profil est celle d'un membre de votre famille.",
        passages: [
          { t: "C'est moi, voici mon nouveau numéro.", indice: true, pourquoi: "Un nouveau numéro se confirme par l'ancien. Une photo de profil se copie en quelques secondes." },
          { t: "Je ne peux pas t'appeler, mon micro est cassé.", indice: true, pourquoi: "Il écarte d'avance la vérification la plus simple : entendre sa voix." },
          { t: "[demande urgente d'argent, avant midi]", indice: true, pourquoi: "De l'argent et une heure limite : la pression est là pour vous empêcher de vérifier." },
          { t: "[demande d'envoyer l'argent sur le compte d'un tiers]", indice: true, pourquoi: "Le bénéficiaire n'est pas la personne qui demande : c'est le compte de l'escroc." },
          { t: "Je suis en déplacement cette semaine.", pourquoi: "Un détail ordinaire : il ne prouve rien, et n'a rien d'alarmant à lui seul." },
          { t: "J'espère que tu vas bien.", pourquoi: "Une phrase gentille ne prouve rien, dans un sens comme dans l'autre." }
        ],
        bilan: "Appelez la personne sur son ancien numéro, ou posez une question dont elle seule connaît la réponse."
      },
      {
        id: "code-demande", canal: "SMS", de: "Votre application", arnaque: false,
        contexte: "Vous êtes en train de vous connecter, et l'application vient d'annoncer l'envoi d'un code.",
        passages: [
          { t: "Votre code de connexion est XXXXXX.", pourquoi: "Vous venez de le demander. Le même SMS, reçu sans rien avoir fait, serait une alerte." },
          { t: "Il expire dans 5 minutes.", pourquoi: "Ce délai protège le code, il ne vous menace de rien." },
          { t: "Ne le communiquez à personne, même à un agent.", pourquoi: "C'est exactement ce que dit un vrai message de sécurité." }
        ],
        bilan: "Le contexte change tout : un code demandé est normal. Un code que vous n'avez pas demandé signifie que quelqu'un essaie d'entrer dans votre compte."
      },
      {
        id: "appel-securite", canal: "Appel", de: "Numéro inconnu", arnaque: true,
        contexte: "Extrait d'un appel. Votre interlocuteur parle calmement, avec un vocabulaire professionnel.",
        passages: [
          { t: "« Bonjour, je ne vous dérange pas ? »", pourquoi: "Une entrée en matière banale, chez un vrai agent comme chez un faux." },
          { t: "« Ici le service sécurité de votre opérateur. »", indice: true, pourquoi: "N'importe qui peut le dire. Un prétendu service qui vous appelle d'un numéro inconnu doit vous alerter : c'est à vous de rappeler." },
          { t: "« J'ai votre nom et votre quartier sous les yeux. »", indice: true, pourquoi: "Ces informations circulent ou s'achètent. Les citer sert à gagner votre confiance." },
          { t: "[demande de lire à voix haute un code reçu par SMS]", indice: true, pourquoi: "Ce code ouvre votre compte. Un vrai agent n'en a jamais besoin." },
          { t: "« Restez en ligne et n'en parlez à personne. »", indice: true, pourquoi: "On vous isole pour que personne ne vous dise que c'est une arnaque." },
          { t: "« Cela ne prendra que deux minutes. »", pourquoi: "Une formule courante au téléphone. Ce qui compte, c'est ce qu'on vous demande ensuite." }
        ],
        bilan: "Raccrochez, puis rappelez vous-même le service client avec le numéro affiché dans l'application."
      },
      {
        id: "colis-frais", canal: "SMS", de: "Numéro inconnu (70 XXX XX XX)", arnaque: true,
        contexte: "Vous n'attendez aucun colis en particulier.",
        passages: [
          { t: "Bonjour,", pourquoi: "Une salutation ne dit rien de l'expéditeur." },
          { t: "Votre colis est arrivé à l'entrepôt.", indice: true, pourquoi: "Vous n'attendez rien, et le message ne cite ni expéditeur, ni numéro de suivi. C'est l'appât." },
          { t: "[demande de payer de petits « frais de dédouanement »]", indice: true, pourquoi: "La petite somme endort la méfiance. Le but est surtout d'obtenir vos coordonnées de paiement." },
          { t: "Sous 24 h, sinon il sera renvoyé.", indice: true, pourquoi: "Encore un délai pour vous presser." },
          { t: "Paiement : suivi-livraison[.]example/regler", indice: true, pourquoi: "Un lien de paiement reçu par SMS. Le vrai suivi se consulte en tapant soi-même l'adresse du transporteur." },
          { t: "[formule de politesse]", pourquoi: "Présente dans les vrais messages comme dans les faux : elle ne vous apprend rien." }
        ],
        bilan: "Pas de colis attendu, des frais et un délai : on ignore, et on signale."
      },
      {
        id: "rappel-rdv", canal: "SMS", de: "Centre de santé", arnaque: false,
        contexte: "Vous avez pris ce rendez-vous la semaine dernière.",
        passages: [
          { t: "Rappel : consultation jeudi à 9 h.", pourquoi: "La date correspond au rendez-vous que vous avez pris." },
          { t: "[demande d'apporter votre carnet de santé]", pourquoi: "On vous demande d'apporter un document sur place, pas de l'envoyer." },
          { t: "Pour annuler, appelez l'accueil au numéro inscrit sur votre carnet.", pourquoi: "Le message vous renvoie vers un numéro que vous avez déjà : c'est un bon signe." }
        ],
        bilan: "Attendu, sans lien, sans argent ni code : rien d'anormal. À force de se méfier de tout, on se fatigue et on rate les vraies alertes."
      },
      {
        id: "placement-groupe", canal: "WhatsApp", de: "Groupe « Réussir ensemble »", arnaque: true,
        contexte: "Un ancien camarade vous a ajouté au groupe hier soir.",
        passages: [
          { t: "Bonsoir à tous et bienvenue aux nouveaux.", pourquoi: "Un simple message d'accueil." },
          { t: "30 000 F deviennent 90 000 F en dix jours, garanti.", indice: true, pourquoi: "Aucun placement ne garantit de tripler une somme. La garantie est le premier signe de l'arnaque." },
          { t: "Regardez les captures des membres déjà payés.", indice: true, pourquoi: "Une capture se fabrique en deux minutes, et les premiers payés le sont avec l'argent des suivants." },
          { t: "[annonce d'une réunion d'information samedi]", pourquoi: "Une réunion peut être réelle : certaines arnaques en organisent. Ce n'est ni un signal, ni une garantie." },
          { t: "Plus que cinq places ce soir.", indice: true, pourquoi: "La rareté inventée pousse à payer avant d'avoir posé des questions." },
          { t: "[prime promise pour chaque personne recrutée]", indice: true, pourquoi: "Si l'argent vient du recrutement, c'est une pyramide : elle s'effondre dès que les arrivées ralentissent." }
        ],
        bilan: "Gain garanti, preuves invérifiables, urgence et recrutement : c'est le portrait d'une pyramide. Quittez le groupe et prévenez la personne qui vous a ajouté."
      },
      {
        id: "embauche-express", canal: "E-mail", de: "recrutement-entreprise@messagerie.example", arnaque: true,
        contexte: "Vous avez répondu à une annonce vue sur les réseaux sociaux.",
        passages: [
          { t: "Objet : suite à votre candidature", pourquoi: "Vous avez bien postulé : l'objet est cohérent. C'est ce qui rend le message crédible." },
          { t: "Votre profil est retenu, sans entretien.", indice: true, pourquoi: "Une entreprise rencontre ou appelle les candidats avant de les embaucher." },
          { t: "[description du poste : Dakar, temps plein]", pourquoi: "Une information ordinaire, qui ne prouve rien." },
          { t: "[demande de payer des frais de dossier]", indice: true, pourquoi: "Un employeur ne fait jamais payer un candidat." },
          { t: "[demande d'une photo de votre pièce d'identité]", indice: true, pourquoi: "Avant tout contrat, cette copie peut servir à usurper votre identité." }
        ],
        bilan: "L'adresse de l'expéditeur est aussi un signal : une messagerie ouverte à tous, pas le domaine de l'entreprise. Vérifiez l'offre auprès de l'entreprise elle-même."
      }
    ]
  }
};
