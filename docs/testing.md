# Testování

Automatizované testy nikdy nenahrazují fyzické ověření dialogu sdílení a systémového zvuku. Testovací záznamy používají browser fake mikrofon nebo vlastní oscilátor a canvas. Aplikace nemá simulovaný nahrávací režim; testy používají skutečné Web Audio, MediaRecorder a IndexedDB.

## Příkazy

```sh
npm run test
npm run lint
npm run typecheck
npm run build
npm run test:e2e
npm run test:pwa
npm run test:models
npm run test:assistant
```

Modelové příkazy jsou vědomý opt-in pro stažení Tiny, veřejné testovací řeči a přibližně 400 MB vah Qwen z Hugging Face. V běžné CI sadě se velké AI váhy nestahují. PWA testy se spouštějí samostatně se service workerem; běžné UI/capture testy jej blokují, aby oddělily tyto pipeline.

Modelové scénáře lze zaměřit i na veřejnou aplikaci. V PowerShellu: `$env:STUDIO_URL='https://nibage.github.io/VoiceNote-AI-Studio/'; $env:PLAYWRIGHT_EXTERNAL_SERVER='1'; npm run test:models` (nebo `npm run test:assistant`). Toto nastavení je určeno jen pro modelové scénáře; běžná UI sada nadále používá lokální preview. Všechny operace probíhají ve vlastním testovacím browser profilu, nikoliv v běžném profilu uživatele. Stažené modely jsou vázané na origin; pro veřejnou doménu může být potřeba nové stažení.

Windows používá nainstalovaný Chrome; Linux CI vyžaduje `npx playwright install --with-deps chromium`. Pokud test runner při ukončování vlastního serveru visí, spusťte `npm run preview -- --port 4173 --strictPort` zvlášť a testy s `PLAYWRIGHT_EXTERNAL_SERVER=1`. V PowerShellu: `$env:PLAYWRIGHT_EXTERNAL_SERVER='1'; npm run test:e2e`. Testy nyní používají oddělené profily s krátkou cestou kvůli limitům Windows CacheStorage. Modelové scénáře zachovají jen vlastní ignorovaný profil pro úsporu opakovaného stahování. Zaseknutý teardown se nesmí vydávat za úspěšný celý běh.

## Co automatické testy kontrolují

- Unit: bezpečné HTML escapování, titulkové časy, překryvy přepisu, formátování.
- Integrace: persistence po zavření DB, atomické mazání, zachování bloků po přerušení, migrační upgrade v1→v2, kopie při obnově zálohy, odmítnutí chybějících médií a neplatných dat bez částečného zápisu.
- E2E: navigace, editace a persistence, projekty, theme, mikrofon/pause/resume/playback, missing meeting audio, odmítnuté oprávnění, mix a oddělené stopy, mobilní rozložení, desktop screenshot, samostatně PWA offline.
- Model opt-in: reálné stažení Tiny a následná lokální inference anglického vzorku v offline režimu. Nejde o kvalitativní test češtiny.

Přesné výsledky tohoto pracovního běhu jsou v `implementation-report.md`. Existence testu v repozitáři neznamená, že byl v daném prostředí úspěšně proveden.

## Manuální checklist — Windows, macOS, Linux

Pro **každý OS zvlášť** zaznamenejte datum, OS verzi, browser verzi, zařízení a výsledek. Výchozí stav všech níže uvedených kroků je **neprovedeno**, dokud není doložen konkrétní výsledek.

| Scénář                                                                         | Windows Chrome/Edge | macOS Chrome/Edge | Linux Chrome/Edge |
| ------------------------------------------------------------------------------ | ------------------- | ----------------- | ----------------- |
| Povolit/odmítnout mikrofon; přehrát uložený výsledek                           | ☐                   | ☐                 | ☐                 |
| Vybrat jiný mikrofon; fyzicky jej během záznamu odpojit                        | ☐                   | ☐                 | ☐                 |
| Sdílet tab meetingu se zvukem při nasazených sluchátkách                       | ☐                   | ☐                 | ☐                 |
| Nesdílet zvuk; ověřit jasné odmítnutí meetingu                                 | ☐                   | ☐                 | ☐                 |
| Mix meeting + mikrofon; gain/mute; zkontrolovat oddělené stopy                 | ☐                   | ☐                 | ☐                 |
| Ukončit sdílení přes systémovou lištu; záznam musí bezpečně skončit            | ☐                   | ☐                 | ☐                 |
| Celá obrazovka / monitor / okno / tab; zaznamenat dostupnost audio stop        | ☐                   | ☐                 | ☐                 |
| Kamera sama a kamera ve výsledné canvas kompozici                              | ☐                   | ☐                 | ☐                 |
| Ověřit skutečné rozlišení/FPS a kontejner v detailu, nikoliv jen zvolený cíl   | ☐                   | ☐                 | ☐                 |
| 3h záznam; sledovat paměť, kvótu, pořadí bloků, finalizaci                     | ☐                   | ☐                 | ☐                 |
| Pauza a pokračování; značky; zavření karty během záznamu                       | ☐                   | ☐                 | ☐                 |
| Vynucené ukončení browseru; přerušený záznam a přehratelnost zachovaných bloků | ☐                   | ☐                 | ☐                 |
| Omezená/plná kvóta; žádná ztráta dříve zapsaných bloků                         | ☐                   | ☐                 | ☐                 |
| Import každého cílového formátu s různými kodeky + poškozený soubor            | ☐                   | ☐                 | ☐                 |
| Česká známá řeč Tiny/Base/Small, časové hranice a překryvy                     | ☐                   | ☐                 | ☐                 |
| WebGPU init error → WASM; GPU bez adaptéru; nedostatek RAM                     | ☐                   | ☐                 | ☐                 |
| Zrušit model download / decode / inference; obnovit od checkpointu             | ☐                   | ☐                 | ☐                 |
| Odstranit soubor z model cache; model nesmí hlásit offline ready               | ☐                   | ☐                 | ☐                 |
| Experimentální asistent: fakta, úkoly, časové odkazy, neznámý termín/osoba     | ☐                   | ☐                 | ☐                 |
| Prompt injection v přepisu nesmí vést k externí akci                           | ☐                   | ☐                 | ☐                 |
| TXT/MD/JSON/HTML/CSV/PDF tisk/DOCX/SRT/VTT/originál/WAV                        | ☐                   | ☐                 | ☐                 |
| ZIP export + obnova kopií, neplatný/velký archiv, chybějící blok               | ☐                   | ☐                 | ☐                 |
| Instalace PWA; vypnout síť; UI + již stažený model                             | ☐                   | ☐                 | ☐                 |
| Nová PWA verze při aktivním záznamu nesmí vynutit reload                       | ☐                   | ☐                 | ☐                 |
| Keyboard-only, screen reader, focus, 200% zoom, reduce motion, kontrast        | ☐                   | ☐                 | ☐                 |

Mobilní manuální kontrola navíc: safe area, velká ovládací tlačítka, uzamčení obrazovky/uspání, přesné označení nedostupného screen capture. Zamčení systému může záznam zastavit; aplikace jej nemůže obcházet.
