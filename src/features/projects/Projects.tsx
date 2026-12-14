import { useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { FolderOpen, Download, Trash2 } from "lucide-react";
import { db } from "../../core/storage/db";
import { backup } from "../export/files";
import { errorMessage } from "../../utils/format";
export default function Projects({
  open,
  notify,
}: {
  open: (id: string) => void;
  notify: (s: string) => void;
}) {
  const projects = useLiveQuery(() => db.projects.toArray(), []);
  const recordings = useLiveQuery(() => db.recordings.toArray(), []);
  const [title, setTitle] = useState("");
  return (
    <>
      <div className="page-heading">
        <div>
          <span className="eyebrow">MYŠLENKY V SOUVISLOSTECH</span>
          <h1>Projekty</h1>
          <p>
            Spojte související nahrávky. Projekt přiřadíte v detailu položky.
          </p>
        </div>
      </div>
      <form
        className="panel inline"
        onSubmit={async (e) => {
          e.preventDefault();
          if (!title.trim()) return;
          await db.projects.add({
            id: crypto.randomUUID(),
            title: title.trim(),
            createdAt: Date.now(),
          });
          setTitle("");
        }}
      >
        <input
          aria-label="Název projektu"
          placeholder="Název nového projektu…"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
        />
        <button className="primary" type="submit">
          Vytvořit projekt
        </button>
      </form>
      <div className="model-grid">
        {projects?.map((p) => (
          <section className="panel" key={p.id}>
            <div className="inline between">
              <FolderOpen className="accent" />
              <button
                className="icon-button"
                aria-label="Odstranit projekt"
                onClick={async () => {
                  if (
                    confirm("Odstranit projekt? Nahrávky zůstanou v knihovně.")
                  )
                    await db.transaction(
                      "rw",
                      [db.projects, db.recordings],
                      async () => {
                        await db.recordings
                          .where("projectId")
                          .equals(p.id)
                          .modify({ projectId: undefined });
                        await db.projects.delete(p.id);
                      },
                    );
                }}
              >
                <Trash2 size={16} />
              </button>
            </div>
            <input
              className="project-title"
              aria-label="Přejmenovat projekt"
              value={p.title}
              onChange={(e) =>
                db.projects.update(p.id, { title: e.target.value })
              }
            />
            {recordings
              ?.filter((r) => r.projectId === p.id)
              .map((r) => (
                <button className="full" key={r.id} onClick={() => open(r.id)}>
                  {r.title} ↗
                </button>
              ))}
            <button
              onClick={() => backup(p.id).catch((e) => notify(errorMessage(e)))}
            >
              <Download size={15} /> Záloha projektu
            </button>
          </section>
        ))}
      </div>
      {!projects?.length && (
        <div className="empty">
          <FolderOpen size={38} />
          <h3>Začněte novým projektem.</h3>
        </div>
      )}
    </>
  );
}
