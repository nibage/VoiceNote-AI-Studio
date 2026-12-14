# Implementační report — VoiceNote AI Studio 0.1.0

Datum: 2026-12-13 až 2026-12-14. Výchozí GitHub repozitář byl prázdný. Implementace vznikla ve větvi `codex/voicenote-studio`. Jde o funkční vývojovou verzi s reálným capture a lokálními pipeline, **nikoliv dokončení celé produktové definice z master zadání**.

## Skutečně implementováno

- Statická React/TypeScript aplikace s modulárním UI, českým výchozím jazykem, částečnou anglickou navigací, desktopovým sidebarem a mobilní navigací, třemi tématy a accessible focus.
- Skutečný mikrofon, sdílené meeting audio + mikrofon, gain/mute pro každý vstup, analyzéry skutečného signálu, oddělené audio stopy. Meeting bez sdílené audio stopy se odmítne.
- Screen/webcam capture a canvas kompozice, preview, runtime MIME volba, cílové profily 720p–4K a 15–60 FPS, uložená skutečná nastavení tracků.
- Pause/resume, časovač, značky s ruční poznámkou, dvousekundové bloky, seriální zápisy do IndexedDB, kvóta, limit čekající fronty, detekce ukončené stopy, cleanup zdrojů a rozpoznání přerušené nahrávky po reloadu.
- Importní fronta s drag/drop, metadata probe, kontrola formátu/kvóty, zrušení a rollback importu. Knihovna s přehráváním, fulltextem v přepisech, filtry, řazením, tagy, složkou, favorite, archive, copy a delete. Projekty a přiřazování.
- Editor přepisu se segmenty, ručními mluvčími a časovým seekingem. Skutečný Transformers.js worker s Whisper profily, cache model managerem, zrušením, checkpointy a WebGPU→WASM inicializačním fallbackem. Modely se stahují pouze po akci uživatele.
- Experimentální Qwen asistent: textové úpravy, zápis, shrnutí, rozhodnutí, JSON extrakce úkolů, otázky a překlad; hierarchické zpracování dlouhého textu; editovatelná tabulka úkolů. Původní přepis se asistentem nepřepisuje.
- TXT, MD, JSON, escapované HTML, CSV s ochranou běžných formula prefixů, DOCX, PDF přes tisk prohlížeče, SRT/VTT, původní média a WAV mono 16 kHz. ZIP backup s File System Access streamingem a atomická validovaná obnova kopií.
- PWA manifest, PNG/SVG ikony, service worker precache UI/lazy chunků/lokálního WASM, prompt aktualizace zakázaný při aktivních zdrojích. Žádná runtime CDN pro inference knihovnu.
- GitHub Actions kontroly a Pages workflow, lockfile, bezpečnostní dokumentace, licence, návody a manuální checklist.

## Skutečně provedené kontroly

| Kontrola                        | Pozorovaný výsledek                                                                                                                                                                                                                                               |
| ------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Unit + integrace                | **11 testů prošlo**, 3 soubory: exporty/překryvy, persistence/migrace/obnova přerušení, validace a atomická obnova ZIP                                                                                                                                            |
| ESLint                          | Prošel bez chyb při poslední kontrole zdrojů                                                                                                                                                                                                                      |
| TypeScript strict               | Prošel                                                                                                                                                                                                                                                            |
| Produkční build                 | Prošel; aplikace včetně lazy chunků a lokálního WASM sestavena; offline precache přibližně 27 MB                                                                                                                                                                  |
| npm audit po opravách           | **0 známých zranitelností** při poslední instalaci; nejde o úplný bezpečnostní audit                                                                                                                                                                              |
| Browser: mikrofon               | Scénář prošel: skutečný MediaRecorder, pause/resume, značka, lokální save a playback syntetického vstupu                                                                                                                                                          |
| Browser: missing meeting audio  | Scénář prošel: zobrazené odmítnutí a nezahájený záznam                                                                                                                                                                                                            |
| Browser: odmítnuté oprávnění    | Scénář prošel: vysvětlení a použitelný UI stav                                                                                                                                                                                                                    |
| Browser: mix a oddělené stopy   | Scénář prošel se syntetickou tab audio stopou a browser mikrofonem                                                                                                                                                                                                |
| Browser: desktop                | Scénář prošel bez runtime error; skutečný screenshot viz lokální `artifacts/desktop.png` (není v Git)                                                                                                                                                             |
| Browser: navigace a persistence | Scénář prošel po opravě testovacího selektoru: poznámka, přepis, projekt a vzhled zachovány po reloadu                                                                                                                                                            |
| Browser: mobil                  | Scénář prošel při 390 × 844: spodní navigace dostupná a dokument bez horizontálního přetečení; screenshot `artifacts/mobile.png`                                                                                                                                  |
| PWA offline                     | Samostatný scénář prošel: po SW ready a reloadu bylo možné odpojit síť, znovu načíst dashboard a otevřít model manager                                                                                                                                            |
| Celá E2E sada / teardown        | Reporter zaznamenal **7 prošlých scénářů a 2 záměrně přeskočené opt-in testy**; PWA navíc prošla samostatně. **Čistý exit runneru není potvrzen**: při ukončení na Windows visel a běhy byly přerušeny. Výsledek scénářů a ukončení procesu jsou odlišné kontroly |
| Skutečná AI inference | Whisper Tiny: reálné stažení a přepis anglické řeči s vypnutou sítí prošly (24,9 s). Kvalita české řeči není měřena. Qwen: test odhalil chybu ověření modelové cache, řešení probíhá; výstup není simulován. |
| Fyzická zařízení / systémy      | Windows/macOS/Linux checklist nebyl celý proveden; fyzický systémový zvuk, odpojení mikrofonu a několikahodinový soak test nejsou certifikovány                                                                                                                   |

Testovací prostředí: Windows, Node 26.13, npm 11.20, nainstalovaný Chrome 158.0.8127.37. Pokus o instalaci Chromium pro aktuální Playwright skončil HTTP 403 se zprávou o nedostupnosti služby v lokalitě. Pro testování byl použit nainstalovaný Chrome a Playwright 1.57. Výsledky testových případů a čistý exit celého runneru jsou výslovně rozlišeny.

## Architektura a závislosti

React 19.3.1, TypeScript 5.9.3, Vite 7.3.8, Dexie 4.4.7, Transformers.js 4.3.2 s kompatibilním tranzitivním ONNX runtime z lockfile, Lucide, docx a fflate 0.8.4. Testy: Vitest 4.1.12, fake-indexeddb, Playwright. CSS používá vlastní design tokens místo dalšího UI frameworku. Verze tranzitivních glob/minimatch jsou přepsány na opravené verze a build s nimi byl ověřen. Úplný licenční inventář je v `third-party-licenses.json`.

UI, capture, persistence, exporty a worker jsou oddělené; viz [architektura](architecture.md). Velká média se ukládají jako persistentní IndexedDB bloky. OPFS není implementováno. AI běží v jediném izolovaném workeru, nejvýše jedna náročná úloha současně. Selhání AI nemaže nahrávku.

## Známé limity a zbývající práce

- Whisper Tiny má ověřenou offline inference anglického vzorku; další profily a česká kvalita potřebují cílené testy. Textový model vyžaduje dořešení ověřené cache. Textový asistent je experimentální a může vytvořit nesprávné závěry. Modelové profily používají upstream `main`; SHA pinning a hash manifest zbývají.
- Nahrávání je chunkované; AI dekódování je zatím whole-file, do 250 MB a dvou hodin. Dlouhý záznam může být uložen, ale nemusí být možné jej vcelku přepsat. Překryvy používají heuristiku; nebyla měřena česká WER.
- ZIP restore zatím do 128 MB / 512 MB rozbaleno, synchronní rozbalení může krátce blokovat UI. Streamingový restore a media decoder worker jsou další priorita.
- Live ASR, automatická diarizace, countdown, samostatné browser PiP ovládání, MP3 enkodér, obecná MP4 konverze, plná angličtina, historie AI výstupů/chatů a automatický model benchmark nejsou hotové.
- Canvas při skrytí záložky může mít nižší FPS. Audio systému/okna a skutečné video parametry závisí na browseru a OS. Bez získané audio stopy meeting nevznikne. Prohlížečem poskytnutá tichá stopa není důkaz řeči.
- Finalizace přerušeného kontejneru není garantována; zachované bloky mohou vyžadovat externí opravu. Několikahodinová výdrž a nízká kvóta vyžadují manuální testy.
- Data ani ZIP zálohy nejsou aplikačně šifrované. Smazání z aplikace není forenzní přepsání disku. Zálohy a souhlas nahrávaných účastníků zůstávají odpovědností uživatele.
- Nebyl proveden kompletní penetration, accessibility nebo browser compatibility audit. Prompt injection není plně řešená, ale asistent nemá nástroje pro externí akce.

## Spuštění, nasazení a pokračování

`npm install`, `npm run dev`, `npm run build`, `npm run preview`, `npm run test`, `npm run lint`, `npm run typecheck`. Detailní instrukce a Pages base path jsou v [README](../README.md). Nasazení na GitHub Pages je připraveno, ale nebylo publikováno ani ověřeno na veřejné adrese.

Přesný další pracovní bod a priority jsou v [roadmapě](roadmap.md). Historie změn je v `git log --oneline`; konkrétní commity provedené v tomto pracovním běhu jsou uvedeny v závěrečném předání. Není vytvářena smyšlená historie jednotlivých fází.

