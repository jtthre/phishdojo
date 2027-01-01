-- Masquage des numeros cote base : memes ecritures que tests/formes_numeros.js (numeros fictifs).
-- Pour mettre a jour les deux listes : node tests/formes_numeros.js
-- (tests/fuite.test.js echoue si elles different).
\set QUIET on

-- 1. Aucune ecriture d'un numero ne survit, dans une phrase, seule, doublee ou apres une date.
do $$
declare n text; phrase text; sortie text; total int := 0;
begin
  for n in select json_array_elements_text($numeros$[
  "77 123 45 67",
  "771234567",
  "77.123.45.67",
  "77-123-45-67",
  "(77) 123 45 67",
  "(77)123-45-67",
  "[77] 123 45 67",
  "(77 123 45 67)",
  "77/123/45/67",
  "77 / 123 / 45 / 67",
  "77_123_45_67",
  "77,123,45,67",
  "77, 123, 45, 67",
  "77  123  45  67",
  "77    123    45    67",
  "77....123....45....67",
  "77 🇸🇳 123 45 67",
  "77👉👉👉123👉👉👉45 67",
  "77 - 123 - 45 - 67",
  "77*123*45*67",
  "77|123|45|67",
  "77:123:45:67",
  "77;123;45;67",
  "77=123=45=67",
  "77•123•45•67",
  "77–123–45–67",
  "77—123—45—67",
  "77~123~45~67",
  "7 7 1 2 3 4 5 6 7",
  "7-7-1-2-3-4-5-6-7",
  "77/12/34/567",
  "77/1234567",
  "(77) 12 34 567",
  "33/823/45/67",
  "(33) 823 45 67",
  "30/123/45/67",
  "30/10/2026/7",
  "+221 77 123 45 67",
  "(+221) 77 123 45 67",
  "+221 (77) 123 45 67",
  "(221)77/123/45/67",
  "00221/77/123/45/67",
  "+221/77/123/45/67",
  "221_77_123_45_67",
  "(00221) 77 123 45 67",
  "+221, 77, 123, 45, 67",
  "+33/6/12/34/56/78",
  "+33 (0)6 12 34 56 78",
  "(+33) 6/12/34/56/78",
  "+223_76_12_34_56",
  "00 223 76 12 34 56",
  "+1 (770) 123-4567",
  "(06) 12 34 56 78",
  "06/12/34/56/78",
  "06,12,34,56,78",
  "76/12/34/56",
  "06/12/10/26/78",
  "01/06/12/10/26",
  "06/12/25 56 78",
  "+33 6 12 34 56 78 06.12.34.56.78",
  "06.93.42.71.05 76553",
  "06 12 00 34 56 78",
  "06.12.00.34.56.78",
  "19-70808, 06.17.99.08.11",
  "4829+33 6 12 34 56 78",
  "7\ufe0f\u20e37\ufe0f\u20e31\ufe0f\u20e32\ufe0f\u20e33\ufe0f\u20e34\ufe0f\u20e35\ufe0f\u20e36\ufe0f\u20e37\ufe0f\u20e3",
  "7\ufe0f\u20e37\ufe0f\u20e3 1\ufe0f\u20e32\ufe0f\u20e33\ufe0f\u20e3 4\ufe0f\u20e35\ufe0f\u20e3 6\ufe0f\u20e37\ufe0f\u20e3",
  "٧٧ ١٢٣ ٤٥ ٦٧",
  "۷۷/۱۲۳/۴۵/۶۷",
  "７７／１２３／４５／６７",
  "7\u03327\u0332 1\u03322\u03323\u0332 4\u03325\u0332 6\u03327\u0332",
  "77\u2066123\u206945\u202e67",
  "77\u0001123\u000245\u000367",
  "wa.me/77-123-45-67",
  "wa.me/+221-77-123-45-67",
  "wa.me/221%2077%20123%2045%2067",
  "https://exemple.com/77/123/45/67",
  "https://exemple.com/p/(77)123.45.67",
  "https://exemple.com/06-12-34-56-78/",
  "wa.me/77 123 45 67",
  "https://wa.me/77 12 34 567",
  "wa.me/+221 77 123 45 67",
  "wa.me/(77) 123 45 67",
  "wa.me/76 12 34 56",
  "https://exemple.com/p?tel=77 123 45 67",
  "https://exemple.com/p?a=1&tel=77-123 45 67",
  "https://exemple.com/p?t=76 12 34 56",
  "Wave77 123 45 67",
  "numero77/123/45/67",
  "numero77 12 34 567",
  "Moov76 12 34 56",
  "Moov06# 148 09 60",
  "Mali/76 12 34 56",
  "Tel77,123,45,67",
  "Tel:77/123/45/67",
  "num_77_123_45_67",
  "n°77/123/45/67"
]$numeros$::json) loop
    foreach phrase in array array['Appelez le ' || n || ' vite', n, 'Contact (' || n || ').', 'Le numero:' || n || ', merci',
                                  n || ' / ' || n, 'Le 05/10/2026 ' || n] loop
      sortie := prive.remasquer(phrase);
      assert replace(replace(sortie, '05/10/2026', ''), '%20', '') !~ '[0-9٠-٩۰-۹]', 'numero non masque : ' || phrase || ' -> ' || sortie;
      assert sortie !~ '[\u0001\u0002]', 'marque interne laissee dans : ' || phrase;
      assert prive.remasquer(sortie) = sortie, 'remasquage non idempotent : ' || sortie;
    end loop;
    total := total + 1;
  end loop;
  raise notice 'OK N1 - % ecritures de numeros masquees par la base', total;
end $$;

-- 2. Dates, heures et petits nombres restent lisibles.
do $$
declare phrase text;
begin
  for phrase in select json_array_elements_text($intacts$[
  "Reçu le 05/10/2026 à 14:32.",
  "Reçu le 05/10/2026 14:32",
  "Le 5/1/2027, 3 colis",
  "Le 30/10/2026, 5 colis livrés",
  "05/10/26 14:32",
  "Le 05/10/26 à 14h32",
  "14:32 05/10/26",
  "14h32, 05/10/26",
  "Du 05/10/2026 au 12/10/2026",
  "05/10/2026 - 12/10/2026",
  "Ouvert 7j/7",
  "Ouvert de 08:00 - 18:00",
  "En 2025 et 2026",
  "Étape 1/3, puis 2/3",
  "Gagné 3-2 puis 1-0"
]$intacts$::json) loop
    assert prive.remasquer(phrase) = phrase, 'texte modifie a tort : ' || phrase || ' -> ' || prive.remasquer(phrase);
  end loop;
  assert prive.remasquer('77 123 45 67 / 78 234 56 78') = '[NUMÉRO] / [NUMÉRO]', 'deux numeros confondus';
  foreach phrase in array array['12/05/26TX123456', '01/01/2027MP240101AB', '05/10/2026_TX123456', 'TX12/05/2026', 'CI771234567', 'SN82J782811754'] loop
    assert regexp_replace(prive.remasquer('Recu ' || phrase || ' ok'), '[0-9]{2}/[0-9]{2}/(20)?[0-9]{2}', '') !~ '[0-9]', 'reference collee a une date : ' || prive.remasquer(phrase);
  end loop;
  assert prive.remasquer('Code _482913_, ref _TX123456_, _Promo 2026_') = 'Code _[CODE]_, ref _[RÉFÉRENCE]_, _Promo 2026_', 'italique WhatsApp';
  assert prive.remasquer('Envoie au 77 123 45 67.500F') !~ '[0-9]{4}', 'numero suivi d''un montant';
  raise notice 'OK N2 - dates, heures et petits nombres conserves';
end $$;

-- 3. Une insertion anonyme directe (client contourne) est remasquee par le declencheur.
set role anon;
insert into public.signalements (id, canal, texte) values
  ('a0000000-0000-4000-8000-000000000001', 'whatsapp', 'Rappelez le (77) 123 45 67, le 78/234/56/78 ou wa.me/221%2077%20123%2045%2067');
reset role;
do $$
declare t text;
begin
  select texte into t from public.signalements where id = 'a0000000-0000-4000-8000-000000000001';
  assert replace(t, '%20', '') !~ '[0-9]', 'numero stocke en clair : ' || t;
  raise notice 'OK N3 - insertion directe remasquee : %', t;
end $$;

-- 4. Un texte long fait pour ralentir les expressions ne bloque pas l'insertion.
do $$
declare motif text; debut timestamptz; ms numeric;
begin
  foreach motif in array array['7 ', '77-', '+2', '(7', '%20', '05/10/', '7/', '00', '1,,,', '(+221'] loop
    debut := clock_timestamp();
    perform prive.remasquer(left(repeat(motif, 2000), 2000));
    ms := extract(epoch from clock_timestamp() - debut) * 1000;
    assert ms < 2000, 'trop lent sur ' || motif || ' : ' || ms || ' ms';
  end loop;
  raise notice 'OK N4 - temps borne sur des textes pieges';
end $$;

delete from public.signalements;
\echo 'Tous les tests SQL sont passes.'
