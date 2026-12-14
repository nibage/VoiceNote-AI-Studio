# Architektura

Statická React + TypeScript aplikace sestavená Vite. Bez serveru a bez povinných externích služeb. Přímé DOM/Media API používá pouze capture engine a tenké adaptéry. React zobrazuje stav. Dexie live queries aktualizují knihovnu a editor.

```mermaid
flowchart LR
  Sources[Mikrofon / sdílený zdroj / kamera] --> Capture[RecorderEngine]
  Capture --> Audio[Web Audio gain + analyser + mix]
  Capture --> Canvas[Volitelná canvas kompozice]
  Audio --> Recorder[MediaRecorder]
  Canvas --> Recorder
  Recorder --> Chunks[IndexedDB bloky]
  Chunks --> Library[Knihovna a přehrávač]
  Chunks --> Decode[AudioContext dekódování]
  Decode --> Worker[AI Web Worker]
  Cache[CacheStorage + OPFS modelů] --> Worker
  Worker --> Text[Segmenty / výstupy / úkoly v IndexedDB]
  Text --> Editor[Editor a exporty]
  Chunks --> Backup[Streamovaná ZIP záloha]
```

## Zodpovědnosti

- `src/app`: layout, navigace, PWA aktualizace, aktivní zdroje, téma.
- `features/recording`: ovládání a náhled. Ve verzi 0.1 sdílí tři režimy jeden engine.
- `core/recording/RecorderEngine.ts`: oprávnění, vstupy, gain uzly, skutečné analyzéry, volba runtime kodeku, oddělené stopy, seriální fronta zápisů, finalizace a cleanup.
- `core/storage/db.ts`: Dexie schéma v2, migrace, kvóta, atomické mazání a detekce přerušených záznamů.
- `core/ai/client.ts`: jediná náročná AI úloha současně, worker RPC, zrušení workeru, uložené checkpointy, hierarchické zpracování dlouhého textu. RPC je výměnná hranice enginu; další adaptér lze implementovat bez změny capture pipeline.
- `workers/inference.worker.ts`: lokální ASR a text generation přes Transformers.js. CacheStorage používá dedikované jméno, síťový download je povolen jen při explicitním načtení modelu. Inference používá `local_files_only`.
- `features/export`: escapované textové exporty, DOCX přes dynamický import, PDF přes tisk prohlížeče, WAV PCM mono 16 kHz, ZIP stream/fallback a validovaná atomická obnova.

## Data

Samostatné tabulky: Recording, RecordingChunk, Transcript (obsahuje segmenty), Summary (obsahuje Tasks), Project, ProcessingJob, ModelState. Bookmark, Tag, Speaker, MeetingNote a metadata tracků jsou vložené hodnoty příslušné nahrávky/segmentu. Nejsou vytvářeny prázdné tabulky bez praktické potřeby. Uživatelské téma a jazyk jsou jediné hodnoty v localStorage.

Velká média se zapisují po blocích do IndexedDB, což je aktuální persistentní alternativa k OPFS. Velké modelové soubory nad 32 MB se streamují do OPFS; CacheStorage obsahuje jejich malý manifest. Readiness kontroluje také existenci a přesnou velikost OPFS souborů. Přehrání skládá Blob z uložených bloků; běžný prohlížeč může obsah Blob držet mimo JS heap. AI dekódování používá celou dekódovanou stopu a má limity popsané v README.

## Výpočet a offline

UI a záznam pracují nezávisle na workeru. Zrušení AI terminací workeru uvolní i synchronní ONNX inference. ASR má 25s nové bloky s 2s předchozím překryvem; segmenty překryvu se filtrují podle středu času a identických sousedních textů. Toto není dokonalé zarovnání slov: hranice vyžadují kvalitativní testy.

WebGPU je volitelný; při chybě inicializace se zkouší WASM. WASM používá jediné vlákno kvůli hostingu bez cross-origin isolation. PWA pre-cache zahrnuje UI, lazy chunky a lokální ONNX runtime. AI cache je oddělená; readiness se ověřuje existencí souborů zaznamenaných po úspěšné inicializaci pipeline. Aktualizace SW se aktivuje až po uživatelské akci, zakázané během aktivních zdrojů.

## Další hranice

Zatím neexistuje obecný plugin systém, automatická diarizace, streaming decoder pro AI nebo automatické provádění akcí asistenta. Záměrně se nepřidává složitost, kterou současné chování nepotřebuje.
