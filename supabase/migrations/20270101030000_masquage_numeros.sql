-- Masquage des numeros quel que soit le separateur : « (77) 123 45 67 », « 77/123/45/67 »,
-- « 77  123  45  67 » (deux espaces), chiffres arabes, chiffres en emoji. Memes regles que
-- web/masquage.js (version m2), pour que la base reste une vraie seconde ligne de defense.
--
-- Seule la fonction change : ni table, ni colonne, ni droit. Les lignes deja enregistrees ne sont
-- pas modifiees ; la regle s'applique aux signalements recus apres cette migration.

create or replace function prive.remasquer(t text) returns text
language plpgsql stable
set search_path = ''
as $$
declare
  -- Entre deux chiffres, tout ce qui n'est ni une lettre ni un chiffre compte comme separateur,
  -- jusqu'a cinq caracteres. U+0001 et U+0002 entourent les dates mises a l'abri (voir plus bas).
  sep      constant text := '(%20|[^0-9A-Za-zÀ-ÖØ-öø-ÿŒœŸ\u0001\u0002]){0,5}';
  sep_intl constant text := '(%20|[^0-9A-Za-zÀ-ÖØ-öø-ÿŒœŸ\u0001\u0002+]){0,5}';
  sep_long constant text := '(%20|[^0-9A-Za-zÀ-ÖØ-öø-ÿŒœŸ\u0001\u0002:]){0,5}';
  op_sn    constant text := '(7[0-8]|3[03])';
  -- jj/mm/ ; une date prise dans un jeton avec des lettres (« 12/05/26TX123456 ») est une reference
  jour       constant text := '(?<![A-Za-z][A-Za-z0-9._/-]{0,40})(0?[1-9]|[12][0-9]|3[01])/(0?[1-9]|1[0-2])/';
  hors_jeton constant text := '(?![A-Za-z0-9._/-]{0,40}[A-Za-z])';
  abri       constant text := chr(1) || '\1' || chr(2) || '\2' || chr(2) || '\3' || chr(1);
begin
  -- chiffres « exotiques » et arabes ramenes a 0-9 ; caracteres de controle, invisibles, sens
  -- d'ecriture et decorations (emoji, soulignement) retires
  t := regexp_replace(normalize(t, NFKC),
    '[\u0001-\u0008\u000E-\u001F\u007F\u00AD\u0300-\u036F\u061C\u180E\u200B-\u200F\u202A-\u202E\u2060-\u206F\u20E3\uFE00-\uFE0F\uFEFF]',
    '', 'g');
  t := translate(t, '٠١٢٣٤٥٦٧٨٩۰۱۲۳۴۵۶۷۸۹', '01234567890123456789');
  -- e-mails
  t := regexp_replace(t, '[[:alnum:]._%+-]+@[[:alnum:]-]+(\.[[:alnum:]-]+)+', '[E-MAIL]', 'g');
  -- parametres d'URL (apres un nom de domaine) ; si un numero commence a la fin de l'adresse et
  -- continue apres l'espace (« ?tel=77 123 45 67 »), ses premiers chiffres (sept au plus) restent
  t := regexp_replace(t, '(\.[[:alpha:]]{2,}[^[:space:]?]*)\?([^[:space:]]*[^[:space:]0-9.,_()+\[\]-])?' ||
    '([(+\[]{0,2}[0-9]([.,_()+\[\]-]*[0-9]){0,6}[.,_()+\[\]-]*)(?=[[:space:]]' || sep || '[0-9])', '\1?[PARAMÈTRES] \3', 'g');
  t := regexp_replace(t, '(\.[[:alpha:]]{2,}[^[:space:]?]*)\?[^[:space:]]+', '\1?[PARAMÈTRES]', 'g');

  -- dates jj/mm/aaaa et jj/mm/aa mises a l'abri, sauf collees a d'autres chiffres
  t := regexp_replace(t, '(?<![0-9]/?)' || jour || '((?:19|20)[0-9]{2})(?!/?[0-9])' || hors_jeton, abri, 'g');
  t := regexp_replace(t, '((?<![0-9]' || sep || ')|(?<=[h:]\s?[0-9]{2},?\s))' || jour || '([0-9]{2})(?![0-9])' || hors_jeton ||
    '((?=\s+[0-9]{1,2}\s?[h:]\s?[0-9]{2}(?![0-9]))|(?!' || sep || '[0-9]))',
    chr(1) || '\2' || chr(2) || '\3' || chr(2) || '\4' || chr(1), 'g');

  -- 1. numeros senegalais en 2-3-2-2, avec ou sans indicatif. Une lettre est admise devant
  -- (« Wave77 123 45 67 »), sauf si tout tient en un seul jeton (« CI771234567 ») : c'est alors une
  -- reference, masquee en entier plus bas
  t := regexp_replace(t,
    '((?<![0-9A-Za-zÀ-ÖØ-öø-ÿŒœŸ])|(?<=%20)|(?<=[A-Za-zÀ-ÖØ-öø-ÿŒœŸ])(?![0-9]([._/-]{0,5}[0-9]){8}))' ||
    '((\((\+|00)?\s?221\)|(\+|00)?\s?221)' || sep || ')?' ||
    '(\(' || op_sn || '\)|\[' || op_sn || '\]|7' || sep || '[0-8]|3' || sep || '[03])' ||
    sep || '[0-9]{3}' || sep || '[0-9]{2}' || sep || '[0-9]{2}(?![_/-]?[0-9]|\.[0-9]{1,2}(?![0-9]))', '[NUMÉRO]', 'g');
  -- 2. numeros avec « + » et indicatif
  t := regexp_replace(t, '(\(\+[0-9]{1,3}\)|\+' || sep_intl || '[0-9])(' || sep_intl || '[0-9]){6,}', '[NUMÉRO]', 'g');
  -- 3. suite d'au moins 8 chiffres coupee par un espace (ou « # », « ( »...), depuis son vrai debut :
  -- avant les references, sinon « Moov76 12 34 56 » deviendrait « [RÉFÉRENCE] 12 34 56 »
  t := regexp_replace(t, '((?<![0-9])(?<![0-9][.,_()/+-]{1,5})|(?<=%20))((?<![A-Za-z])|(?![0-9]([._/-]{0,5}[0-9]){7}))' ||
    '(?=[0-9._/-]*[^0-9A-Za-zÀ-ÖØ-öø-ÿŒœŸ\u0001\u0002._/-])[0-9](' || sep_long || '[0-9]){7,}', '[NUMÉRO]', 'g');
  -- references : lettres et chiffres melanges, 6 caracteres ou plus (« _ » entoure les mots en
  -- italique sur WhatsApp : il ne fait pas partie du jeton)
  t := regexp_replace(t, '(?<![A-Za-z0-9])(?=[A-Za-z0-9._/-]*[0-9])(?=[A-Za-z0-9._/-]*[A-Za-z])' ||
    '[A-Za-z0-9][A-Za-z0-9._/-]{4,}[A-Za-z0-9](?![A-Za-z0-9])', '[RÉFÉRENCE]', 'g');
  -- toute autre suite d'au moins 8 chiffres (« : » exclu, pour garder les horaires)
  t := regexp_replace(t, '[0-9](' || sep_long || '[0-9]){7,}', '[NUMÉRO]', 'g');
  -- codes de 4 a 8 chiffres (les annees sont conservees)
  t := regexp_replace(t, '(?<![A-Za-z0-9])(?!(19|20)[0-9]{2}(?![A-Za-z0-9]))[0-9]{4,8}(?![A-Za-z0-9])', '[CODE]', 'g');

  -- les dates reprennent leur forme
  return translate(t, chr(2) || chr(1), '/');
end;
$$;
