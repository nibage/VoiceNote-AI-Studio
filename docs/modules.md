# Stav modulů

| Modul                  | Implementace                                                                         | Omezení                                                       |
| ---------------------- | ------------------------------------------------------------------------------------ | ------------------------------------------------------------- |
| A Přehled              | Rekordér, poslední položky/přepisy, oblíbené, projekty, kvóta, stav modelů a API     | Žádné ukázkové nahrávky                                       |
| B Hlasové poznámky     | Mikrofon, skutečný waveform, gain, pause/resume, značky, textový editor              | Živý přepis plánován                                          |
| C Meeting              | Sdílený audio zdroj + mikrofon, mix, mute/gain, oddělené stopy, stop při ended       | Systémový zvuk závisí na OS a zdroji                          |
| D Obrazovka            | Screen / kamera / kompozice, FPS a kvalita jako cíle, preview                        | Canvas background throttling; obecná MP4 konverze není        |
| E Import               | Fronta, drop, metadata decoder probe, persistentní chunky, cancel                    | Žádný další dekodér pro nepodporované kodeky                  |
| F Přepis               | Skutečný Whisper, worker, checkpointy, timestamps, CS/EN/auto                        | Paměťové limity dekódování, overlap heuristika                |
| G Model manager        | Tiny/base/small/medium + Qwen, vědomý download, cache check, delete/reload           | Bez pinned model revision/hash manifestu                      |
| H Asistent             | Lokální Qwen, několik textových operací, otázky, hierarchický kontext                | Experimentální kvalita a prompt injection nelze plně vyloučit |
| I Meeting Intelligence | Zápis do 9 sekcí + kompletní původní přepis; editovatelná tabulka úkolů              | Žádná automatická identifikace osob; ruční mluvčí             |
| J Knihovna             | Fulltext přes přepisy, filtry, řazení, složky, tagy, favorite, archive, copy, delete | Fulltext je klientský scan, bez indexu pro obrovské knihovny  |
| K Export               | TXT/MD/JSON/HTML/CSV/DOCX, PDF tisk, SRT/VTT, originál, WAV, ZIP                     | MP3 encoding a MP4 transcoding plánovány; ZIP restore limity  |
| Projekty               | CRUD, přiřazování položek, záloha projektu                                           | Bez kolaborace                                                |
| Nastavení/PWA          | Vzhled, částečná EN navigace, storage persist request, zálohy, bezpečná aktualizace  | Skutečná instalace závisí na prohlížeči                       |

„Implementace“ znamená existující kód; seznam skutečně provedených testů je samostatně v reportu.
