# Soukromí a datové toky

Záznam vždy vyžaduje viditelnou akci a oprávnění prohlížeče. Aplikace neobchází systémové dialogy. Viditelný stav rozlišuje přípravu, náhled, záznam, pauzu a ukládání.

Nahrávky, importy, přepisy, poznámky, projekty a AI výstupy jsou v IndexedDB příslušného originu. Modely jsou v CacheStorage a větší váhy v OPFS téhož originu. Data nejsou aplikací šifrována. Uživatelé stejného profilu zařízení a skripty stejného originu mohou mít přístup. HTTPS chrání přenos aplikace, nikoliv data uložená na disku před vlastníkem zařízení.

Při vědomém stahování modelu probíhají HTTPS GET požadavky na Hugging Face a jeho distribuční úložiště. Provozovatel distribuce uvidí běžná metadata spojení včetně IP. Nedostává vaše audio nebo přepis. UI neobsahuje online Speech API, analytiku, reklamní skripty ani AI endpoint pro cloudovou inference.

Service worker ukládá UI a ONNX runtime pro offline použití. Samostatná cache modelů se kontroluje při otevření správce a při inference; UI readiness není stejná jako readiness modelu. Cache lze odstranit v manageru nebo v nastavení prohlížeče.

Import zálohy validuje strukturu, odkazy, číselné hodnoty, souborové cesty a velikosti. Obnovené položky dostanou nové ID. React vykresluje přepisy/AI jako text. HTML export escapuje vstupy, CSV chrání běžné prefixy spreadsheet formulí. CSP omezuje zdroje skriptů, workerů, médií a síťová spojení; obsahuje WASM potřebné povolení.

Prompt asistenta označuje přepis jako nedůvěryhodná data. To není úplná obrana proti prompt injection; asistent proto nemá nástroje pro externí akce ani možnost odesílat zprávy, spouštět kód nebo uploadovat média. Výstupy vyžadují lidskou kontrolu.

Smazání položky odstraní její databázové záznamy a bloky na úrovni aplikace. Nejedná se o forenzně bezpečné přepsání fyzického disku. Zálohy jsou obyčejné nešifrované ZIP soubory, které si uživatel musí bezpečně uložit.

Respektujte souhlas účastníků meetingů a příslušná pravidla nahrávání. Aplikace neposkytuje právní posouzení konkrétní situace.
