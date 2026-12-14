# Podpora prohlížečů

Primární cíl: aktuální desktopový Chrome a Edge pod HTTPS nebo localhost. Funkce používají runtime kontrolu API, kodeků a skutečně získaných tracků. Podpora API není záruka oprávnění, kapacity zařízení nebo dostupnosti audio stopy.

| Funkce                   | Chrome / Edge desktop                         | Mobil / jiné prohlížeče                         |
| ------------------------ | --------------------------------------------- | ----------------------------------------------- |
| Mikrofon / MediaRecorder | Podle oprávnění a runtime kodeku              | Ověřit runtime, mobil může přerušit při zamčení |
| Audio záložky meetingu   | Sdílená záložka se zapnutým zvukem            | Často není Screen Capture API                   |
| Systémový / okenní zvuk  | Závisí na OS, browser verzi a vybraném zdroji | Neslibováno                                     |
| Kamera a screen video    | Podle dostupnosti API                         | Kamera často ano, screen capture často ne       |
| WebM / MP4               | `MediaRecorder.isTypeSupported` rozhoduje     | Formát se nikdy nepředpokládá                   |
| WebGPU                   | Volitelný, chyby inicializace → WASM          | WASM fallback podle modelu a paměti             |
| File System Access       | Preferovaný streamovaný export                | Blob download fallback s limitem                |
| PWA a offline            | Po úspěšné SW precache                        | Instalace a kvóty jsou platformní               |

Výběr celé obrazovky nezaručuje systémový zvuk. Aplikace nedokáže vynutit zaškrtnutí sdílení zvuku v bezpečnostním dialogu. Sluchátka neblokují digitální zvuk sdílené záložky. Ticho na skutečné audio stopě má nulový meter; přítomnost stopy sama nepotvrzuje, že někdo právě mluví.

GitHub Pages neumí vlastní COOP/COEP hlavičky. Jednovláknové WASM nepotřebuje SharedArrayBuffer. Pro vyšší WASM výkon lze později nasadit na statický hosting s vlastními hlavičkami (např. vlastní nginx nebo podporovaný hosting); současná aplikace je nevyžaduje.

Rozlišení a FPS v nastavení jsou preferované cíle. Browser může dodat jiné hodnoty. Detail nahrávky ukládá skutečná nastavení tracků. Canvas kompozice může při skrytí záložky zpomalit. PiP a automatický export MP4 nejsou v základu garantovány.

Ruční ověření na Windows/macOS/Linux je v `testing.md`. Neoznačujte žádný systém za ověřený jen na základě této tabulky.
