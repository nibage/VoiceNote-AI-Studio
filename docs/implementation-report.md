# Implementační report — VoiceNote AI Studio 0.1.0

Práce proběhla 13.–14. prosince 2026. Výchozí repozitář byl prázdný. Výsledkem je funkční vývojová verze s reálným záznamem a lokální AI; část pokročilého master zadání zůstává v roadmapě.

## Implementované moduly

- **Přehled a rozhraní:** responzivní pracovní plocha, sbalitelná navigace, české UI, částečná anglická navigace, světlý/tmavý/systémový vzhled, vyhledávání, stavy úložiště, modelů a offline dostupnosti. Žádné ukázkové nahrávky vydávané za skutečná data.
- **Hlas / meeting:** mikrofon, skutečný signál z analyzérů, sdílené audio + mikrofon, gain/mute, oddělené stopy respektující ztlumení, pause/resume, značky a poznámky. Bez audio stopy se meeting nezahájí. Neaktivní track při přípravě také vede k odmítnutí.
- **Video:** obrazovka, kamera, kombinace přes canvas, preview, cílové rozlišení/FPS/bitrate, runtime MIME detekce a uložená skutečná nastavení. Podpora systémového zvuku se nepředpokládá bez získané stopy.
- **Persistence:** IndexedDB bloky přibližně každé dvě sekundy, seriální zápisy, kvóta, omezení čekající fronty na 64 MB, rozpoznání přerušených záznamů, migrace v1→v2, atomické mazání. Zapsaná média jsou oddělena od úspěchu AI.
- **Import / knihovna / projekty:** drop a souborová fronta, metadata probe, kontrola velikosti a formátu, zrušení importu, přehrávač, fulltext, filtry, řazení, složka, tagy, favorite, archive, duplicate, delete, projekty a přiřazování.
- **Přepis:** skutečný Whisper worker, vícejazyčné Tiny/Base/Small/Medium profily, CS/EN/auto, časové segmenty, editace, ruční mluvčí, checkpointy, cancel a přepnutí z neúspěšné inicializace WebGPU na WASM. ASR zpracovává 25s nové bloky s 2s překryvem.
- **Model manager:** vědomý download, odhad velikosti/nároků, licence a zdroj, reload/remove a ověření souborů. Váhy nad 32 MB se streamují do OPFS; CacheStorage drží malé soubory a manifesty. Readiness kontroluje také existenci a přesnou velikost OPFS souboru. Offline inference nepovoluje síťové stahování chybějících modelových souborů.
- **Experimentální asistent:** skutečný Qwen 2.5 0.5B Instruct v lokálním workeru, shrnutí/zápis, úpravy textu, nadpis, rozhodnutí, úkoly, návrh e-mailu, překlad a otázky. Hierarchické zpracování dlouhého textu, editovatelná tabulka úkolů, původní přepis zachován. Výstupy nejsou zárukou faktické správnosti.
- **Export / zálohy:** TXT, MD, JSON, escapované HTML, CSV s ochranou běžných formula prefixů, DOCX, PDF tisk, SRT/VTT, originál a WAV mono 16 kHz. Streamovaný ZIP přes File System Access nebo omezený Blob fallback. Obnova vytvoří nové ID, zachová typy/archiv a ověřuje odkazy, velikosti i duplicitní bloky před atomickým zápisem.
- **PWA / DevOps:** manifest, vlastní ikony, offline UI/lazy chunky/lokální WASM, bezpečný update prompt při neaktivním záznamu, lockfile, CI a Pages workflow, dokumentace a licenční inventář.

## Skutečně provedené kontroly

| Kontrola                         | Výsledek                                                                                                                                                      |
| -------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Unit / integrace                 | **14 prošlých testů ve 4 souborech**: exporty, překryvy, persistence, migrace, přerušení, zálohy, OPFS cache včetně zkráceného souboru a mazání               |
| Lint / strict TypeScript / build | Prošlo; sestaven také Pages base path `/VoiceNote-AI-Studio/`, zkontrolovány assety, worker, runtime a SW scope                                               |
| npm audit                        | 0 známých zranitelností při poslední instalaci; nejde o úplný bezpečnostní audit                                                                              |
| Základní browser sada            | **10 prošlých scénářů**, 3 opt-in scénáře v této sadě záměrně přeskočeny; čistý exit 0                                                                        |
| PWA                              | Samostatný test prošel: SW ready, reload, odpojení sítě, znovunačtení dashboardu a model manageru; čistý exit 0                                               |
| Whisper Tiny                     | Skutečné stažení, zničení původního workeru reloadem, nové načtení z lokální cache a přepis anglického veřejného vzorku s vypnutou sítí; prošlo, čistý exit 0 |
| Qwen                             | Skutečné stažení/ověření OPFS, reload, offline generování ze syntetického českého přepisu a kontrola nezměněného originálu; prošlo, čistý exit 0              |
| GitHub Actions / Linux           | Čisté `npm ci`, lint, typecheck, build, 14 unit/integračních testů, 10 browser scénářů a samostatný PWA test prošly; Node 24.22.3                            |
| GitHub Pages                     | Build i deploy prošly; veřejná aplikace HTTP 200, assety a manifest pod `/VoiceNote-AI-Studio/`. Skutečný Tiny cold-cache offline přepis (18,2 s) i Qwen offline shrnutí českého textu se zachováním originálu (1,7 min) prošly i na Pages |

Browser scénáře zahrnuly navigaci a zachování editací po reloadu, projekty a vzhled; skutečný MediaRecorder/pause/resume/playback; odmítnuté oprávnění; chybějící nebo již ukončenou meeting stopu; mix, samostatné stopy a měření RMS potvrzující ztlumený mikrofon; video s kamerou a skutečným výstupem 640 × 360; mobil bez horizontálního přetečení; skutečné HTML/DOCX/WAV/ZIP soubory a přehrání obnoveného média po smazání originálu.

Testovací vstupy byly vlastní oscilátory/canvas, browser fake devices a veřejný `jfk.wav` z Xenova/transformers.js-docs. Capture API dialogy se v automatických testech nahrazují syntetickými MediaStream vstupy; samotný MediaRecorder, Web Audio, přehrávač, IndexedDB, OPFS, exporty, modely a service worker jsou skutečné. Fyzické zařízení ani systémový dialog tím nejsou certifikované. Screenshoty jsou lokálně v `artifacts/desktop.png` a `artifacts/mobile.png`, nejsou v Git.

Prostředí: Windows, Node 26.13, npm 11.20, Chrome 158.0.8127.37. Finální testovací ovladač je Playwright 1.66. Izolované profily používají krátké cesty kvůli Windows cache a explicitní download adresář. Modelové testy mají samostatný opakovaně použitelný profil v ignorovaném `artifacts/`, aby neopakovaly velká stažení.

## Architektura a hlavní závislosti

React 19.3.1, TypeScript 5.9.3, Vite 7.3.8, Dexie 4.4.7, Transformers.js 4.3.2 s ONNX verzí uzamčenou lockfile, Lucide, docx, fflate 0.8.4, vite-plugin-pwa/Workbox, Vitest 4.1.12, Playwright a fake-indexeddb. Vlastní CSS tokens omezují počet UI závislostí. Úplné licence a verze jsou v `third-party-licenses.json` a distribuovaných notices.

UI v `features`, capture v `core/recording`, DB v `core/storage`, modelová cache a RPC v `core/ai`, inference ve workeru. Žádný povinný backend, účet, klíč, předplatné, reklamy nebo telemetrie. Viz [architektura](architecture.md) a [soukromí](privacy.md).

## Zbývající práce a omezení

- **Experimentální AI:** kvalitativní test české řeči/WER a faktické přesnosti asistenta nebyl proveden. Generování českého textu bylo funkčně ověřeno, nikoli certifikováno jako správný zápis. Velké Whisper profily a WebGPU na fyzických GPU vyžadují další testy.
- **Modely:** upstream `main` bez SHA pinningu a kryptografického manifestu. Ověření velikosti a funkční inicializace není ověřením neměnnosti obsahu.
- **Dlouhá média:** záznam je chunkovaný, AI dekódování zatím whole-file do 250 MB a dvou hodin. Vícehodinový soak test, skutečně streamovaný decoder a živý ASR nejsou dokončeny. Překryvy přepisu jsou heuristické.
- **Zálohy:** restore ZIP do 128 MB / 512 MB rozbalených dat; synchronní rozbalení může blokovat UI. Export s FS API streamuje, RAM fallback do 512 MB. Velký archiv zachovejte pro budoucí streamovanou obnovu.
- **Další funkce:** plná angličtina, countdown, samostatné browser PiP ovládání, automatická diarizace, MP3 enkodér, obecný MP4 transcode, historie AI výstupů/chatů a automatický benchmark zařízení zbývají.
- **Browser / OS:** systémové a okenní audio, kodeky, kvalita a FPS závisejí na získaném zdroji a zařízení. Canvas na pozadí může zpomalit. Uspání, ztráta zařízení, plná kvóta, vícenásobné záložky a přerušený kontejner potřebují manuální ověření; přehratelnost všech zapsaných fragmentů po havárii není garantována.
- **Bezpečnost:** lokální data ani ZIP nejsou aplikačně šifrované. Smazání není forenzní přepsání disku. Asistent nemá nástroje pro externí akce, ale úplnou odolnost vůči prompt injection ani bezchybnost výstupů nelze tvrdit. Kompletní penetration a accessibility audit nebyl proveden.

Konkrétní checklist pro Windows, macOS a Linux je v [testování](testing.md); výchozí stav fyzických manuálních kroků je neprovedeno. Přesný bod pokračování je v [roadmapě](roadmap.md).

## Spuštění, nasazení a Git

`npm install` / reprodukovatelně `npm ci`, `npm run dev`, `npm run build`, `npm run preview`, `npm run test`, `npm run lint`, `npm run typecheck`. Dále `test:e2e`, `test:pwa`, `test:models` a `test:assistant`. Modelové příkazy vědomě stahují veřejné váhy. Viz [README](../README.md).

Veřejná aplikace: **https://nibage.github.io/VoiceNote-AI-Studio/**. Pages je aktivován pro GitHub Actions. [Nasazení verze 9cfa3b2](https://github.com/nibage/VoiceNote-AI-Studio/actions/runs/49281791646) i [Quality CI stejné verze](https://github.com/nibage/VoiceNote-AI-Studio/actions/runs/49281791968) prošly. HTTPS a jednovláknový WASM nevyžadují vlastní COOP/COEP hlavičky. Každý další push do `main` spustí aktualizaci.

První Pages instalace selhala při zbytečném stahování nativních/CUDA binárek ONNX z NuGet (timeout). Opraveno oficiálním skip přepínačem v `.npmrc` i prostředí CI; čistá instalace na Linuxu již prošla. Prohlížečový WASM/WebGPU runtime zůstává součástí buildu. Lokálně byl ověřen také `npm rebuild onnxruntime-node --foreground-scripts`. npm 11 u vlastního klíče vydává varování o budoucí nekompatibilitě; pro budoucí npm použijte podporovanou proměnnou `ONNXRUNTIME_NODE_INSTALL=skip`, kterou již nastavují workflow.

Implementační commity, publikované bez force push do `main` a `codex/voicenote-studio`:

- `15805e5` — `feat: implement local recording, library, PWA and Whisper studio`
- `0d5092d` — `fix: harden offline models, audio privacy and backup recovery`
- `9cfa3b2` — `fix: skip unused native ONNX downloads in browser builds`

Navazující dokumentační commit zaznamenává veřejné nasazení a tyto výsledky. Úplná historie včetně jeho hashe je dostupná přes `git log --oneline` a na GitHubu. Modelové váhy, uživatelská média a testovací browser profily nejsou v Git.
