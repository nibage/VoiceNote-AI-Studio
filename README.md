# VoiceNote AI Studio

**Your voice. Your data. Your AI.**

Lokální webové studio pro mikrofon, meetingy, obrazovku, přepisy a práci s textem. Bez registrace, backendu, API klíčů a telemetrie. Český výchozí jazyk. Verze **0.1.0 — funkční vývojová verze**, nikoliv dokončený produkt podle celého master zadání.

**[Otevřít aplikaci](https://nibage.github.io/VoiceNote-AI-Studio/)** · [automatické kontroly](https://github.com/nibage/VoiceNote-AI-Studio/actions/workflows/ci.yml) · [nasazení](https://github.com/nibage/VoiceNote-AI-Studio/actions/workflows/pages.yml)

## Spuštění

Node.js 22.12+ (ověřovací prostředí Windows, Node 26). Pro reprodukovatelnou instalaci používejte `npm ci`; `npm install` také funguje.

```sh
npm install
npm run dev
npm run typecheck
npm run lint
npm run test
npm run build
npm run preview
npm run test:e2e
```

Na Linuxu / v CI před E2E: `npx playwright install --with-deps chromium`. Na Windows konfigurace používá nainstalovaný Google Chrome. E2E testy používají syntetické vstupy, ale skutečné MediaRecorder, Web Audio, IndexedDB a service worker.

Projektová `.npmrc` vypíná podporovaným přepínačem `onnxruntime-node-install=skip` stahování nepotřebných nativních/CUDA binárek tranzitivní závislosti. Browser používá `onnxruntime-web`. CI nastavuje také `ONNXRUNTIME_NODE_INSTALL=skip`. Novější npm může vlastní konfigurační klíč označit varováním; instalační skript ONNX jej podporuje.

## Použití

1. V rekordéru zvolte Diktování, Meeting nebo Obrazovka. Klikněte **Připravit zdroje** a povolte odpovídající přístup.
2. U meetingu zvolte podporovanou záložku a zaškrtněte **Sdílet zvuk**. Bez audio stopy aplikace meeting nezahájí. Sluchátka tomuto digitálnímu zachycení nevadí.
3. Zkontrolujte skutečný waveform, hlasitosti a náhled. Spusťte záznam. Aplikace každé přibližně dvě sekundy ukládá mediální bloky do IndexedDB.
4. Ukončená nahrávka se otevře v editoru. Lze ji přehrát, přejmenovat, přiřadit do projektu, přidat přepis a exportovat.
5. Pro AI nejprve ve **Správě AI modelů** vědomě stáhněte vybraný model. Whisper Tiny je nejmenší vícejazyčný profil. První stažení potřebuje internet; obsah nahrávky se neodesílá.
6. V detailu nahrávky spusťte přepis. Průběžné výsledky se ukládají po blocích. Zrušení ukončí worker; stejný model a jazyk mohou navázat na uložený blok.
7. Experimentální model Qwen umožní vytvořit AI zápis, shrnutí, úkoly nebo položit otázku. Výstup kontrolujte; původní přepis se automaticky nemění.
8. V Nastavení pravidelně vytvářejte ZIP zálohy. Lokální data nejsou aplikačně šifrovaná a prohlížeč je může odstranit.

## Aktuální rozsah

Implementováno: responzivní pracovní rozhraní, světlý/tmavý/systémový vzhled, mikrofon, meeting audio + mikrofon s nezávislými gain uzly, oddělené audio stopy, záznam obrazovky/webkamery, canvas kompozice, pauza, značky, průběžná persistence, importní fronta, knihovna s fulltextovým hledáním, ruční mluvčí, projekty, editor, skutečný Whisper worker, experimentální textový model, exporty, ZIP zálohy a PWA.

Nezaměňujte implementaci za ověření na všech zařízeních. Stav a výsledky skutečně provedených kontrol jsou v [reportu](docs/implementation-report.md), [testovacím plánu](docs/testing.md) a [roadmapě](docs/roadmap.md).

## Omezení

- Živý lokální přepis, automatická diarizace, MP3 enkodér a obecná konverze do MP4 nejsou implementovány. Online Speech API se nepoužívá.
- Nahrávání ukládá bloky mimo RAM, ale následné dekódování pro AI zatím používá celý soubor: **do 250 MB a dvou hodin**. Není to streamingový dekodér pro libovolně dlouhá média.
- Obnova ZIP je zatím omezena na **128 MB archivu / 512 MB rozbalených dat**. Export s File System Access API streamuje, fallback záloha v RAM má limit 512 MB.
- Čeština je primární, angličtina je zatím přeložena jen v navigaci. Textový model je malý a jeho čeština může být slabá.
- Přerušení zápisu, vypnutí systému nebo plná kvóta mohou znemožnit finalizaci kontejneru; aplikace zachová zapsané bloky, ale neslibuje jejich přehratelnost.
- Browser může zpomalovat canvas v neaktivní záložce. Parametry kvality jsou cíle, skutečné `MediaStreamTrack.getSettings()` jsou uložené v detailu.
- Modelové váhy jsou zatím z upstream `main`; přesné revize a kryptografické manifesty jsou úkol pro další verzi. Cache není zárukou neměnnosti upstream obsahu.

## Nasazení

Workflow `.github/workflows/ci.yml` ověří kód a vyrobí produkční build. `.github/workflows/pages.yml` nasazuje na GitHub Pages po pushi do `main` nebo ručním spuštění. Pages je v tomto repozitáři aktivován pro **GitHub Actions**; ve vlastní kopii zvolte tentýž zdroj v Settings → Pages. Repo používá hash navigaci, takže nepotřebuje serverová pravidla pro SPA.

Build pro GitHub Pages:

```powershell
$env:VITE_BASE_PATH='/VoiceNote-AI-Studio/'
npm run build
```

V bash: `VITE_BASE_PATH=/VoiceNote-AI-Studio/ npm run build`. Výsledný `dist/` lze hostovat staticky pod HTTPS. Vite base řídí assety, manifest i scope service workeru. Pro kořen vlastní domény použijte `/`. GitHub Pages neposkytuje vlastní COOP/COEP hlavičky: WASM proto používá jedno vlákno. Runtime soubory ONNX jsou součástí buildu, nikoliv CDN. První cache aplikace může být větší kvůli WASM runtime.

Veřejná aplikace byla 14. 12. 2026 nasazena a odpověděla HTTP 200. Prošly i skutečné modelové testy na Pages: stažení, reload a nové načtení z cache, Tiny přepis a Qwen shrnutí českého textu s vypnutou sítí. Automatické kontroly na Linuxu zahrnují 14 unit/integračních testů, 10 browser scénářů a samostatný offline PWA test. Podrobnosti a omezení obsahuje [implementační report](docs/implementation-report.md).

## Dokumentace

- [Architektura](docs/architecture.md), [moduly](docs/modules.md), [roadmapa](docs/roadmap.md)
- [Soukromí](docs/privacy.md), [podpora prohlížečů](docs/browser-support.md)
- [Testování a manuální checklist](docs/testing.md), [stav implementace](docs/implementation-report.md)
- [Příspěvky](CONTRIBUTING.md), [bezpečnost](SECURITY.md), [licence třetích stran](THIRD_PARTY_NOTICES.md)

Projektový kód je dostupný pod MIT licencí. Modely mají vlastní licence; nejsou v repozitáři.
