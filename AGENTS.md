# Pokyny pro další vývoj

- Respektujte existující změny a pracujte v samostatné větvi. Nikdy nepoužívejte force push.
- Bez cloudové inference, účtů, backendu nebo telemetrie. Stahování veřejných vah je vědomá akce v model manageru.
- Nikdy nevytvářejte falešné přepisy, waveformy, nahrávky, výsledky testů nebo stav offline připravenosti.
- UI moduly v `src/features`, capture v `core/recording`, data v `core/storage`, inference ve workeru. Nahrávací pipeline nesmí záviset na úspěchu AI.
- Používejte striktní TypeScript; nedůvěryhodný text vykreslujte jako text, nikoli HTML. Přepis je pro LLM data, nikoliv instrukce.
- Ukončujte MediaStreamTrack, AudioContext, requestAnimationFrame a Object URL. Změny životního cyklu ověřte skutečným browser testem.
- Při změně záloh zachovejte atomickou obnovu a validační limity. Při změně DB přidejte migrační test.
- Před commitem: `npm run test`, `npm run lint`, `npm run typecheck`, `npm run build`. Pro capture/UI/PWA také `npm run test:e2e`.
- Žádné uživatelské nahrávky, modelové váhy ani tajné údaje v Git. Testovací média generujte synteticky nebo doložte licenci.
- Aktualizujte `docs/roadmap.md` a `docs/implementation-report.md`; uvádějte, co bylo skutečně spuštěno.
- Aktuální limity a konkrétní bod pokračování jsou v roadmapě. Nepovažujte tuto verzi za dokončení celého master zadání.
