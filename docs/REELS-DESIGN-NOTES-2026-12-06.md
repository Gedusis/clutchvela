# ClutchVela: Reels dizaino ir patikimumo gairės

## Šaltinių ribos

Visų penkių Instagram nuorodų nepavyko atidaryti per naršymo įrankį. Išvados remiasi naudotojo pateiktomis penkiomis ekrano nuotraukomis, ribota projekto kodo peržiūra ir žemiau nurodytais pirminiais šaltiniais. Pilni video, animacijų laikas ir pateikiamas kodas nebuvo peržiūrėti. UI/UX nuotraukoje matomi devyni punktai, nors antraštėje žadama dešimt; trūkstamo punkto neišgalvojame.

Nuorodos:

- https://www.instagram.com/reel/Ddi5_OkoiDa/
- https://www.instagram.com/reel/DgOXXIOtR2O/
- https://www.instagram.com/reel/DdhUimstrag/
- https://www.instagram.com/reel/DfT_DWgzb9H/
- https://www.instagram.com/reel/DghyDBXNv4Y/

## Sąveikų principai

| Matoma idėja | Pritaikymas ClutchVela | Ribos |
| --- | --- | --- |
| Pulse to confirm | Vienkartinis subtilus patvirtinimas nukopijavus užsakymo numerį ar išsaugojus pasirinkimą | Mokėjimo ar užsakymo sėkmės nerodyti iki serverio patvirtinimo; gerbti reduced-motion |
| Expand the same element | Aiškiai išsiskleidžiančios papildomos checkout parinktys ir reviews sritis | Išsaugoti fokusą, aria-expanded, vietą puslapyje ir užpildytus laukus |
| Crossfade icons with blur | Trumpas ikonų perėjimas tarp kopijavimo ir sėkmės būsenų | Neužlieti skaitomo teksto; nereikia sunkios animacijų bibliotekos vien dėl šio efekto |
| Rubber band past the edge | Galimas lengvas carousel krašto atsakas | Nekurti papildomo scroll užgrobimo; naršyklės natūrali sąveika lieka svarbesnė |
| Reveal with masks | Švelnus reviews kraštų ar sekcijos atskleidimas | Nematomos kortelės neturi palikti klaidinančių klaviatūros taikinių |
| Stage the focus | Dialogo fonas pritemsta, svarbiausias veiksmas aiškus | Nepritemdyti visos svetainės dėl kiekvieno input; fokusą grąžinti uždarius dialogą |
| Fitts law | Patogūs mobilūs mygtukai, pakankami tarpai ir paspaudimo plotas | Dizaino komforto tikslas apie 44 px; tai nėra universalus WCAG AA minimumas |
| Hicks law | Vienas pagrindinis veiksmas, aiškios parinkčių grupės | Papildomus pasirinkimus atskleisti palaipsniui, neslepiant kainos ir svarbių sąlygų |
| Doherty threshold | Paspaudimas iškart pakeičia mygtuko ar laukimo būseną | Greitas atsakas nėra garantija, kad serveris baigs darbą per 400 ms; nekurti fiktyvios sėkmės |

WCAG 2.2 target-size minimum kriterijus numato 24 × 24 CSS px arba atitinkamas išimtis, įskaitant tarpus. Būsenų pranešimai turi būti prieinami ir ekrano skaitytuvams. Šaltiniai: [W3C target size](https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum), [W3C status messages](https://www.w3.org/WAI/WCAG21/Understanding/status-messages.html).

## Mokėjimo kvito kryptis

Kompaktiška tamsi kortelė su subtiliu stiklo efektu ir žaidimo akcentu: Valorant raudona, CS2 oranžinė. Vengti visos vaivorykštės glow, kuris konkuruotų su suma ir būsena.

- Aiškūs atskiri vaizdai: tikrinama, laukiama mokėjimo, nepavyko patikrinti, patvirtinta, grąžinta / atšaukta.
- Tik patvirtintai būsenai — trumpas žiedo ar varnelės pasirodymas; ne nuolatinis pulsavimas.
- Užsakymo numeris su veikiančiu Copy, žaidimas / paslauga, serverio suma ir valiuta, tikra data ir kitas veiksmas.
- Kortelės paskutinius skaitmenis rodyti tik gavus tokius duomenis iš autorizuoto serverio atsakymo. Neišgalvoti Visa 4242 ar kito mokėjimo metodo.
- `CheckoutSuccess.tsx` jau atskiria serverio patvirtintą užsakymą nuo pending; per dizaino pakeitimus šios logikos nekeisti.

## Admin dashboard kryptis

Iš naujo pritaikyti struktūrą mūsų tamsiai temai, ne aklai kopijuoti šviesų mėlyną pavyzdį.

- Viršuje — glausta veiklos santrauka ir žaidimo / laikotarpio filtrai.
- KPI: apmokėti laukiantys užsakymai, aktyvūs užsakymai, pradelstas ETA, neatsakyta pagalba; tik iš realių duomenų.
- Pagrindinėje srityje — darbų eilė su aiškia būsena ir kitu veiksmu. Grafikai neturi nustumti skubių darbų.
- Pajamų metrikoms aiškiai apibrėžti laikotarpį, valiutą, refundus ir ar skaičiuojamos bruto, ar neto sumos. Nepateikti paskutinių N įkeltų eilučių kaip visos įmonės apyvartos.
- Trūkstant duomenų rodyti empty / error būseną, ne demonstracinius skaičius. Admin / owner teisės ir RLS lieka galioti.
- Nuotraukoje matomas StatsCard kodo fragmentas nėra visas dashboard ar mokėjimų įgyvendinimas; nekopijuoti jo kaip paruoštos sistemos.

## Patikimumo ir privatumo peržiūros sąrašas

Nuotraukų sąrašas naudingas kaip peržiūros pradžia, bet nėra teisinio atitikimo garantija.

1. Privatumo informacija, paslaugų sąlygos, refund tvarka ir realūs veiklos vykdytojo kontaktai turi atitikti tikrą paslaugą. Neišgalvoti įmonės rekvizitų ar saugojimo terminų.
2. Susirašyti realiai naudojamus cookies, browser storage, analitiką, mokėjimo integracijas ir įterpinius. Nereikalingi cookies neturi būti įjungiami vien parodžius juostą; būtiniems cookies taikomos išimtys. [Your Europe](https://europa.eu/youreurope/citizens/consumers/internet-telecoms/data-protection-online-privacy/index_en.htm).
3. „Form consent“ nereiškia, kad kiekvienai formai privalomas bendras sutikimo checkbox. Teisinis pagrindas priklauso nuo tikslo; sutarties vykdymas ir sutikimas yra skirtingi pagrindai. [Europos Komisija](https://commission.europa.eu/law/law-topic/data-protection/information-business-and-organisations/legal-grounds-processing-data_en).
4. Atskirti tikrus klientų atsiliepimus, Discord ekrano nuotraukas ir patvirtintų svetainės užsakymų reviews. Žvaigždžių, įvertinimo ir verified skaičiaus neišvesti iš prielaidų ar sukurtų tekstų. ES reikalauja skaidrumo, kaip nustatoma reviews kilmė. [Your Europe: unfair practices](https://europa.eu/youreurope/citizens/consumers/unfair-treatment/unfair-commercial-practices/).
5. „100 % safe“, „money-back guarantee“, „24/7“ ir online skaičiai turi turėti pagrindimą ir tiksliai apibrėžtą prasmę. Neįrodytas garantijas pakeisti konkrečiu proceso aprašymu.
6. Tikrinti alt tekstus, kontrastą, input labels, klaviatūros valdymą, aiškius mygtukų pavadinimus ir reduced-motion. Automatiniai testai nėra visas prieinamumo auditas.
7. Vaizdų ir video autorystės nurodymas savaime nesuteikia naudojimo teisių. Naudoti tinkamai leidžiamus embed ir turėti aiškias teises saviems viešiems klientų pavyzdžiams.

## Pirminės projekto išvados ir prioritetai

- `CookieBanner.tsx` išsaugo pasirinkimą į localStorage. Rasta tik ši to paties consent rakto naudojimo vieta; realų neprivalomų integracijų valdymą reikia vertinti atskirai. Ši peržiūra nenustatė, kad svetainėje būtinai veikia analitikos sekimas.
- `CoachingPreview.tsx` įkelia iframe tik po Play, bet YouTube miniatiūros kraunamos anksčiau iš i.ytimg.com. „nocookie“ nėra pažadas, kad iki Play nebus jokių užklausų trečiajai šaliai. Esamas tekstas apie nuotraukas tai atskleidžia.
- Lokalizacijos failuose yra „100 % safe“ ir „24/7“ tekstų. Reikia peržiūrėti, kurie iš jų pasiekiami gyvame UI, ir pagrįsti arba tikslinti teiginius.
- Formų klaidų fokusas, serverio tikrinamos mokėjimo būsenos, paskyrų atskyrimas ir reduced-motion jau turi įgyvendinimų bei testų; jų nereikia kurti iš naujo.

Siūloma darbų seka: patikimumo / consent inventorizacija; tada kvito dizainas; admin KPI ir darbų eilės pertvarkymas; galiausiai pasirinktos mikroanimacijos su mobilių įrenginių ir klaviatūros patikra. Šis dokumentas yra darbų kryptis, ne jau atliktas svetainės perdarymas ar teisinė išvada.
