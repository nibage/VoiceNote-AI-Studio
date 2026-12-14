# Roadmapa a bod pokračování

Stav je poctivý vývojový základ 0.1, nikoliv splnění celé produktové definice. Záznam a AI pipeline jsou oddělené a data zůstávají lokální.

| Fáze           | Stav                                                                                                       |
| -------------- | ---------------------------------------------------------------------------------------------------------- |
| 1 Foundation   | Implementováno: layout, moduly, české UI, částečná EN navigace, DB v2, témata, PWA konfigurace             |
| 2 Recording    | Implementováno: mic/meeting/screen/camera, mix/metery, pause/resume, značky, chunk storage, kvóta, cleanup |
| 3 Library      | Implementováno: importní fronta, playback, filtry/fulltext, projekty, metadata a editor                    |
| 4 Local ASR    | Skutečný worker a model manager implementovány; kvalitativní CS a velké modely potřebují cílené ověření    |
| 5 Intelligence | Experimentální Qwen, textové akce, hierarchický kontext a úkoly; kvalita není garantována                  |
| 6 Export       | Textové formáty, PDF tisk, DOCX, originál, WAV, ZIP implementovány s popsanými limity                      |
| 7 Production   | Lokální i Linux CI kontroly a offline PWA prošly, Pages publikován; fyzický device, bezpečnostní a a11y audit zbývají |

## Přesný další krok

1. Proveďte fyzický checklist pro Windows/macOS/Linux: sdílené audio při sluchátkách, systémové dialogy, odpojení zařízení, plná kvóta a několika hodinový soak test. Základní browser sada, PWA a oba skutečné lokální modely již prošly automatickými scénáři.
2. Změřte přepis známého českého vzorku s referencí (WER), kvalitu češtiny a faktickou přesnost asistenta. Ověřte Base/Small/Medium a WebGPU na fyzických GPU. Funkční offline test Tiny a generování Qwen již existují jako opt-in příkazy.
3. Pinujte SHA revize všech modelů, přidejte manifest přesných souborů/velikostí/hashů a testy neúplného cache downloadu. Současný marker ověřuje soubory z úspěšně načtené pipeline, nikoliv kryptografickou neměnnost.
4. Přesuňte dekódování dlouhých médií na lokální streaming decoder ve workeru (WebCodecs/demux nebo licenčně vhodný decoder). Odstraňte limit whole-file decode a přidejte skutečný 3h soak test. Až potom přidejte adaptivní živý přepis.
5. Přesuňte ZIP restore do streamovaného workeru; sjednoťte exportní a obnovovací kapacitu. Zvažte OPFS také pro média podle benchmarků; velké modely jej již používají.

## Zbývající produktové funkce

- Kompletní anglické překlady, lokalizované formátování, volba jazyka per transcript nad CS/EN/auto.
- Automatický adaptivní výběr modelu podle skutečného benchmarku zařízení; modelové checkpointy s revizí a kontrolou změny zdrojového média.
- Živý přepis po blocích s bezpečným fallbackem na post-processing; explicitní volitelný online Speech režim jen po informovaném souhlasu (není potřeba pro současný produkt).
- Odpočet před záznamem, browser PiP ovládání náhledu a lepší nastavování kompozice. Výsledná camera-in-screen kompozice již existuje, ale není to samostatné browser PiP API.
- Volitelná automatická diarizace, nikoli identifikace lidí z hlasu. Současní mluvčí jsou ruční.
- Přesnější časové odkazy napojené i na AI text, trvalá historie AI chatů a předchozích výstupů. Současný Summary drží poslední výstup, původní přepis zachovává.
- Lokální MP3 enkodér a MP4 transcode jen s vhodnou licencí a prokazatelnou funkčností. Nyní se exportuje skutečný původní kontejner.
- Samostatné rozšíření modelového backend adaptéru, efektivní fulltext index pro velké knihovny, virtuální segmentový editor.
- Pokrytí fyzických zařízení, systémových dialogů, kvóty, odpojení mikrofonu, SW update při záznamu a a11y auditu.
- Průběžné regresní ověření produkčního hostingu a CSP. GitHub Pages je publikován, skutečný Tiny offline přepis i Qwen offline shrnutí již prošly pod cílovou doménou a základní cestou.

Žádná položka tohoto seznamu se nemá prezentovat jako hotová nebo otestovaná jen proto, že existuje v plánu.
