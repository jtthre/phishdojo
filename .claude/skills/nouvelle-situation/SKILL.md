---
name: nouvelle-situation
description: Règles de contenu pour écrire ou modifier un exercice du Dojo - situation (web/situations.js) ou message à décortiquer (web/dojo-contenu.js).
---

Une situation apprend un réflexe, elle n'apprend pas à arnaquer.

**Format** (voir `web/situations.js`) : `scene` (le contexte en deux phrases maximum), `choix` (trois réflexes, un seul juste, position variable), `bonne`, `pourquoi` (l'explication), `methode` (le nom de la méthode), `tech` (taxonomie de la base quand elle s'applique : `code_annulation`, `faux_agent`, `faux_gain`, `trop_percu`, `faux_fournisseur`, `qr_code`, `faux_emploi`, `faux_colis`, `faux_placement`, sinon `autre`).

**Message à décortiquer** (voir `web/dojo-contenu.js`) : `canal`, `de`, `contexte`, `passages` (`t`, `indice: true` si c'est un signal d'arnaque, `pourquoi` pour **chaque** passage, même sain), `arnaque`, `bilan`. Une arnaque a au moins deux indices et deux passages sains, et la demande de l'escroc (payer, donner un code) y est **résumée entre crochets**, jamais rédigée ; résume aussi des passages sains, pour que les crochets ne trahissent pas la réponse. Au moins trois messages sur dix restent sains. Ne marque comme indice que ce qui distingue vraiment l'arnaque : une formule de politesse n'en est pas un. Lance `node --test tests/dojo.test.js`.

**Interdits** (règle 5 de CLAUDE.md, « réaliste mais désamorcé ») : un message d'arnaque cliquable, ou un script d'arnaque locale reproduit en entier (on l'annote) ; un domaine qui n'est ni réservé (`.example`, `.test`) ni neutralisé (`[.]`) ; un logo ou une charte d'opérateur, de banque ou d'administration (les noms peuvent être cités) ; un vrai numéro, un vrai lien ou un vrai nom de personne.

**Langue** : chaque texte est en français, dans la structure `{ fr: … }` (prête pour d'autres langues). N'ajoute jamais de version wolof écrite par toi (règle 7 de CLAUDE.md).

**Bon réflexe de référence** : raccrocher, ne jamais donner de code reçu par SMS, rappeler soi-même le service client depuis l'application officielle, signaler (signalementcyber.dgpn.sn, DSC, commissariat).
