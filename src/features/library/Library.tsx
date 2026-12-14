import { useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import {
  FileAudio,
  Film,
  Star,
  Search,
  MoreHorizontal,
  FileText,
  FolderOpen,
} from "lucide-react";
import { db, deleteRecording, newRecording } from "../../core/storage/db";
import { size, time, errorMessage } from "../../utils/format";
export default function Library({
  open,
  search = "",
  notify,
}: {
  open: (id: string) => void;
  search?: string;
  notify: (s: string) => void;
}) {
  const records = useLiveQuery(() => db.recordings.toArray(), []);
  const transcripts = useLiveQuery(() => db.transcripts.toArray(), []);
  const [query, setQuery] = useState(search);
  const [filter, setFilter] = useState("all");
  const [sort, setSort] = useState("newest");
  const values = records
    ?.filter((r) => {
      const q = query.toLocaleLowerCase();
      return (
        (filter === "all"
          ? !r.archived
          : filter === "favorites"
            ? r.favorite
            : filter === "archived"
              ? r.archived
              : r.kind === filter) &&
        `${r.title} ${r.notes} ${r.tags.join(" ")} ${r.folder} ${
          transcripts
            ?.find((t) => t.recordingId === r.id)
            ?.segments.map((s) => s.text)
            .join(" ") ?? ""
        }`
          .toLocaleLowerCase()
          .includes(q)
      );
    })
    .sort((a, b) =>
      sort === "name"
        ? a.title.localeCompare(b.title)
        : sort === "oldest"
          ? a.createdAt - b.createdAt
          : b.createdAt - a.createdAt,
    );
  return (
    <>
      <div className="page-heading">
        <div>
          <span className="eyebrow">VŠECHNO NA JEDNOM MÍSTĚ</span>
          <h1>
            Vaše knihovna <span className="count">{records?.length ?? 0}</span>
          </h1>
          <p>Nahrávky, poznámky a přepisy uložené pouze u vás.</p>
        </div>
        <button
          className="primary"
          onClick={async () => {
            const r = newRecording("Nová textová poznámka", "note");
            await db.recordings.add(r);
            open(r.id);
          }}
        >
          + Textová poznámka
        </button>
      </div>
      <div className="toolbar">
        <label className="search-field">
          <Search size={17} />
          <input
            placeholder="Hledat i v přepisech…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </label>
        <select
          aria-label="Filtr knihovny"
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
        >
          <option value="all">Všechny položky</option>
          <option value="favorites">Oblíbené</option>
          <option value="voice">Hlasové poznámky</option>
          <option value="meeting">Meetingy</option>
          <option value="screen">Obrazovka</option>
          <option value="import">Importované</option>
          <option value="archived">Archiv</option>
        </select>
        <select
          aria-label="Řazení"
          value={sort}
          onChange={(e) => setSort(e.target.value)}
        >
          <option value="newest">Nejnovější</option>
          <option value="oldest">Nejstarší</option>
          <option value="name">Podle názvu</option>
        </select>
      </div>
      <div className="panel library-list">
        <div className="list-header">
          <span>NÁZEV</span>
          <span>DÉLKA / VELIKOST</span>
          <span>VYTVOŘENO</span>
          <span />
        </div>
        {!records ? (
          <div className="skeleton" />
        ) : !values?.length ? (
          <div className="empty">
            <FolderOpen size={36} />
            <h3>Zatím je tu volno.</h3>
            <p>Vytvořte nahrávku, napište poznámku nebo importujte soubor.</p>
          </div>
        ) : (
          values.map((r) => (
            <div key={r.id} className="library-row">
              <button className="record-link" onClick={() => open(r.id)}>
                <span className={`file-icon ${r.kind}`}>
                  {r.mime.startsWith("video") ? (
                    <Film size={20} />
                  ) : r.kind === "note" ? (
                    <FileText size={20} />
                  ) : (
                    <FileAudio size={20} />
                  )}
                </span>
                <span>
                  <strong>{r.title}</strong>
                  <small>
                    {r.status === "interrupted"
                      ? "Přerušený záznam · obnova podle kontejneru"
                      : r.kind === "meeting"
                        ? "Meeting"
                        : r.kind === "note"
                          ? "Poznámka"
                          : "Nahrávka"}
                    {r.folder && ` · ${r.folder}`}
                    {r.tags.length ? ` · ${r.tags.join(", ")}` : ""}
                  </small>
                </span>
              </button>
              <span className="muted small">
                {time(r.duration)} · {size(r.bytes)}
              </span>
              <span className="muted small">
                {new Date(r.createdAt).toLocaleDateString("cs-CZ")}
              </span>
              <div className="inline">
                <button
                  className={`icon-button ${r.favorite ? "accent" : ""}`}
                  aria-label={`Oblíbené: ${r.title}`}
                  onClick={() =>
                    db.recordings.update(r.id, { favorite: !r.favorite })
                  }
                >
                  <Star size={16} fill={r.favorite ? "currentColor" : "none"} />
                </button>
                <details className="context-menu">
                  <summary aria-label={`Akce: ${r.title}`}>
                    <MoreHorizontal size={18} />
                  </summary>
                  <div>
                    <button
                      onClick={() =>
                        db.recordings.update(r.id, { archived: !r.archived })
                      }
                    >
                      {r.archived ? "Obnovit z archivu" : "Archivovat"}
                    </button>
                    <button
                      onClick={async () => {
                        try {
                          const id = crypto.randomUUID();
                          await db.transaction(
                            "rw",
                            [
                              db.recordings,
                              db.chunks,
                              db.transcripts,
                              db.summaries,
                            ],
                            async () => {
                              await db.recordings.add({
                                ...r,
                                id,
                                title: `${r.title} · kopie`,
                                createdAt: Date.now(),
                              });
                              for (const c of await db.chunks
                                .where("recordingId")
                                .equals(r.id)
                                .toArray()) {
                                await db.chunks.add({
                                  recordingId: id,
                                  track: c.track,
                                  sequence: c.sequence,
                                  data: c.data,
                                });
                              }
                              const t = await db.transcripts.get(r.id);
                              if (t)
                                await db.transcripts.add({
                                  ...t,
                                  recordingId: id,
                                });
                              const s = await db.summaries.get(r.id);
                              if (s)
                                await db.summaries.add({
                                  ...s,
                                  recordingId: id,
                                });
                            },
                          );
                          notify("Kopie vytvořena.");
                        } catch (e) {
                          notify(errorMessage(e));
                        }
                      }}
                    >
                      Duplikovat
                    </button>
                    <button
                      className="danger"
                      onClick={async () => {
                        if (
                          confirm(
                            `Trvale odstranit „${r.title}“ a všechna jeho média?`,
                          )
                        ) {
                          await deleteRecording(r.id);
                          notify("Položka odstraněna.");
                        }
                      }}
                    >
                      Odstranit
                    </button>
                  </div>
                </details>
              </div>
            </div>
          ))
        )}
      </div>
    </>
  );
}
