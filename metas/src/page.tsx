import { createRoot } from "react-dom/client";
import { Download, Upload, HardDrive, Database } from "lucide-react";
import {
  saveBoard,
  loadBoard,
  readBackup,
  exportBoard,
  conflict,
  readFailed,
  writeFailed,
  limit,
  invalid,
} from "./storage.ts";
const container = document.getElementById("root")!;
const server = container.dataset.storage === "server";

import { useEffect, useRef, useState, type FormEvent } from "react";
import {
  Target,
  House,
  CreditCard,
  Laptop,
  Wrench,
  Plane,
  PiggyBank,
  ShoppingBag,
  GraduationCap,
  Car,
  Smartphone,
  Gift,
  HeartPulse,
  Music,
  Camera,
  LayoutGrid,
  CalendarDays,
  Calendar,
  CheckCircle2,
  Plus,
  X,
  Pencil,
  Trash2,
  ChevronDown,
  SlidersHorizontal,
  Coins,
  Wallet,
  CirclePlus,
  Check,
} from "lucide-react";
import {
  type Goal,
  types,
  priorities,
  symbols,
  today,
  examples,
  money,
  saved,
  left,
  percent,
} from "./model.ts";
const icons = [
  House,
  CreditCard,
  Laptop,
  Wrench,
  Plane,
  PiggyBank,
  ShoppingBag,
  GraduationCap,
  Car,
  Smartphone,
  Gift,
  HeartPulse,
  Music,
  Camera,
  Target,
];
const colors = [
  "blue",
  "orange",
  "purple",
  "green",
  "blue",
  "green",
  "orange",
  "purple",
  "blue",
  "purple",
  "orange",
  "green",
  "purple",
  "blue",
  "green",
];
const tabs = ["Tablero", "Por fecha", "Completadas"];
const tabIcons = [LayoutGrid, CalendarDays, CheckCircle2];
const dateLabel = (day: string, long = false) =>
  day
    ? new Date(day + "T12:00:00")
        .toLocaleDateString("es-MX", {
          day: "numeric",
          month: long ? "long" : "short",
          year: "numeric",
        })
        .replaceAll(" de ", " ")
        .replace(".", "")
    : "Sin fecha";
function Tile({ icon }: { icon: Goal["icon"] }) {
  const i = symbols.indexOf(icon),
    Icon = icons[i];
  return (
    <span className={"tile " + colors[i]}>
      <Icon />
    </span>
  );
}
function Bar({ g }: { g: Goal }) {
  return (
    <div
      className="track"
      role="progressbar"
      aria-label={g.name}
      aria-valuenow={percent(saved(g), g.target)}
      aria-valuemin={0}
      aria-valuemax={100}
    >
      <i style={{ width: (saved(g) / g.target) * 100 + "%" }} />
    </div>
  );
}
const toCents = (v: FormDataEntryValue | null) => Math.round(Number(v) * 100);
const months = (a: string, b: string) =>
  12 * (+b.slice(0, 4) - +a.slice(0, 4)) + (+b.slice(5, 7) - +a.slice(5, 7));
type Action =
  | "new"
  | "edit"
  | "detail"
  | "add"
  | "delete"
  | "undo"
  | "clear"
  | "backup"
  | "restore";
export default function App() {
  const [goals, setGoals] = useState<Goal[]>([]),
    [version, setVersion] = useState(-1),
    [busy, setBusy] = useState(false),
    [err, setErr] = useState(""),
    [msg, setMsg] = useState("");
  const [id, select] = useState(""),
    [tab, setTab] = useState(0),
    [filter, setFilter] = useState("Todas"),
    [action, setAction] = useState<Action>("new"),
    [idx, setIdx] = useState(0);
  const [symbol, setSymbol] = useState<Goal["icon"]>("Compras"),
    [customIcon, setCustomIcon] = useState(false);
  const [formKey, resetForm] = useState(0);
  const [pending, setPending] = useState<Goal[] | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const g = goals.find((x) => x.id === id),
    editing = action === "edit" ? g : undefined;
  const demo = version === 0,
    now = today();
  async function load() {
    setErr("");
    try {
      const data = await loadBoard(server);
      setGoals(data.goals ?? examples(today()));
      setVersion(data.version);
    } catch {
      setErr(readFailed);
    }
  }
  function download() {
    try {
      const raw = exportBoard({ version, goals });
      const url = URL.createObjectURL(
        new Blob([raw], { type: "application/json" }),
      );
      const a = document.createElement("a");
      a.href = url;
      a.download = "mis-metas-" + today() + ".json";
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 30000);
    } catch {
      setErr("No se pudo generar el archivo de respaldo.");
    }
  }
  async function pick(file: File | undefined) {
    if (!file) return;
    try {
      if (file.size > limit) throw Error();
      const data = readBackup(await file.text());
      setPending(data.goals);
      open("restore");
    } catch {
      setErr(invalid);
    }
  }
  useEffect(() => {
    load();
  }, []);
  useEffect(() => {
    if (!msg) return;
    const t = setTimeout(() => setMsg(""), 3500);
    return () => clearTimeout(t);
  }, [msg]);
  const active = goals.filter((x) => left(x) > 0),
    done = goals.filter((x) => !left(x));
  const visible = (tab === 2 ? done : active).filter(
    (x) => filter === "Todas" || x.priority === filter,
  );
  const total = active.reduce((s, x) => s + x.target, 0),
    sum = active.reduce((s, x) => s + saved(x), 0),
    pct = percent(sum, total);
  const sections: Record<string, Goal[]> = {};
  if (tab === 1) {
    for (const x of [...visible].sort((a, b) =>
      (a.due || "z").localeCompare(b.due || "z"),
    )) {
      const key = x.due.slice(0, 7) || "none";
      (sections[key] ??= []).push(x);
    }
  }
  function open(a: Action, x?: Goal, i = 0) {
    resetForm((n) => n + 1);
    select(x?.id || "");
    setAction(a);
    setIdx(i);
    setErr("");
    setSymbol(x?.icon ?? "Compras");
    setCustomIcon(!!x);
    if (!dialog.current?.open) dialog.current?.showModal();
    dialog.current?.scrollTo(0, 0);
  }
  function close() {
    dialog.current?.close();
    setErr("");
    select("");
  }
  async function commit(
    next: Goal[],
    message: string,
    toTab = tab,
    practice = demo && !["new", "clear", "restore"].includes(action),
  ) {
    if (busy) return;
    setBusy(true);
    setErr("");
    try {
      if (!practice) {
        setVersion(await saveBoard(server, version, next));
      }
      setGoals(next);
      close();
      setTab(toTab);
      setFilter("Todas");
      setMsg(practice ? "Prueba con datos de ejemplo. No se guardó." : message);
    } catch (e) {
      setErr(
        e instanceof Error && e.message === conflict ? conflict : writeFailed,
      );
    } finally {
      setBusy(false);
    }
  }
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = new FormData(e.currentTarget),
      str = (key: string) => String(data.get(key) || "").trim();
    const target = toCents(data.get("target")),
      initial = toCents(data.get("initial"));
    if (!str("name")) return setErr("Escribe un nombre para tu meta.");
    if ((editing ? saved(editing) : initial) > target)
      return setErr("El monto objetivo debe cubrir lo que ya tienes apartado.");
    const x: Goal = {
      id: editing?.id || crypto.randomUUID(),
      name: str("name"),
      type: str("type") as Goal["type"],
      priority: str("priority") as Goal["priority"],
      icon: symbol,
      target,
      note: str("note"),
      due: str("due"),
      entries:
        editing?.entries ??
        (initial
          ? [{ amount: initial, date: now, note: "Saldo inicial" }]
          : []),
    };
    commit(
      editing
        ? goals.map((y) => (y.id === id ? x : y))
        : [x, ...(demo ? [] : goals)],
      left(x)
        ? editing
          ? "Cambios guardados"
          : "Meta creada"
        : "¡Meta completada!",
      left(x) ? (tab === 2 ? 0 : tab) : 2,
    );
  }
  function contribute(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!g) return;
    const d = new FormData(e.currentTarget),
      amount = toCents(d.get("amount"));
    if (amount <= 0 || amount > left(g))
      return setErr("Revisa el monto de la aportación.");
    const x = {
      ...g,
      entries: [
        ...g.entries,
        {
          amount,
          date: String(d.get("date")),
          note: String(d.get("note")).trim(),
        },
      ],
    };
    commit(
      goals.map((y) => (y.id === id ? x : y)),
      left(x) ? "Aportación guardada" : "¡Meta completada!",
      left(x) ? tab : 2,
    );
  }
  function card(x: Goal) {
    const p = percent(saved(x), x.target),
      full = !left(x);
    return (
      <article className="goal" key={x.id}>
        <button
          className="surface"
          aria-label={"Ver detalles de " + x.name}
          onClick={() => open("detail", x)}
        />
        <div className="line start">
          <Tile icon={x.icon} />
          <div className="name">
            <h2>{x.name}</h2>
            <div className="meta">
              {x.type}
              <span>·</span>
              <span className={x.due && x.due < now && !full ? "over" : ""}>
                {dateLabel(x.due)}
              </span>
            </div>
          </div>
          <span
            className={
              "badge " +
              (full
                ? "green"
                : x.priority === "Alta"
                  ? "orange"
                  : x.priority === "Media"
                    ? "purple"
                    : "blue")
            }
          >
            {full ? "Completada" : x.priority}
          </span>
        </div>
        <div className="line nums">
          <div>
            <strong>{money(saved(x))}</strong> <span> / {money(x.target)}</span>
          </div>
          <b>{p}%</b>
        </div>
        <Bar g={x} />
        <div className="line bottom">
          {full ? (
            <span>Meta alcanzada</span>
          ) : (
            <span>
              Faltan <b>{money(left(x))}</b>
            </span>
          )}
          <button
            className="link"
            onClick={() => open(full ? "detail" : "add", x)}
          >
            {full ? (
              <>
                <Check size={16} />
                Ver detalle
              </>
            ) : (
              <>
                <CirclePlus size={17} />
                Aportar
              </>
            )}
          </button>
        </div>
      </article>
    );
  }
  const alert = err && (
    <div role="alert">
      {err}{" "}
      {(err === conflict || err === readFailed) && (
        <button
          type="button"
          className="link"
          onClick={() => location.reload()}
        >
          Recargar
        </button>
      )}
    </div>
  );
  const count =
    active.length +
    " " +
    (active.length === 1 ? "meta activa" : "metas activas");
  return (
    <>
      <header>
        {!server && (
          <div className="wrap apps-row">
            <a className="apps-back" href="../">Mis apps</a>
          </div>
        )}
        <div className="wrap head">
          <span className="brand">
            <Target size={27} strokeWidth={2.2} />
          </span>
          <div>
            <h1>Mis metas</h1>
            <div className="byline">{demo ? "Datos de ejemplo · " : ""}MXN</div>
          </div>
          <div className="actions">
            {demo && (
              <button className="clear" onClick={() => open("clear")}>
                Quitar ejemplos
              </button>
            )}
            <button
              className="primary"
              disabled={version < 0}
              onClick={() => open("new")}
            >
              <Plus size={19} />
              Nueva meta
            </button>
          </div>
        </div>
      </header>
      <main className="wrap">
        {version < 0 ? (
          <div className="empty">{alert || "Cargando tus metas…"}</div>
        ) : (
          <>
            <section className="summary" aria-label="Resumen de metas activas">
              <div className="metric">
                <div className="label">
                  <Target />
                  Objetivo total
                </div>
                <strong>{money(total)}</strong>
                <span>{count}</span>
              </div>
              <div className="metric focus">
                <div>
                  <div className="label">
                    <Wallet />
                    Ya apartado
                  </div>
                  <strong>{money(sum)}</strong>
                  <span>{pct}% del total</span>
                </div>
                <div
                  className="ring"
                  aria-hidden="true"
                  style={{
                    background:
                      "conic-gradient(var(--green) " + pct + "%,#e5f0ed 0)",
                  }}
                >
                  <div>{pct}%</div>
                </div>
              </div>
              <div className="metric">
                <div className="label">
                  <Coins />
                  Por reunir
                </div>
                <strong>{money(total - sum)}</strong>
                <span>De las metas activas</span>
              </div>
            </section>
            <div className="toolbar">
              <nav aria-label="Vista de metas">
                {tabs.map((name, i) => {
                  const Icon = tabIcons[i];
                  return (
                    <button
                      key={i}
                      aria-pressed={i === tab}
                      onClick={() => {
                        setTab(i);
                        setFilter("Todas");
                      }}
                    >
                      <Icon />
                      {name}
                      {i === 2 && done.length > 0
                        ? " (" + done.length + ")"
                        : ""}
                    </button>
                  );
                })}
              </nav>
              <label
                className={"filter " + (filter !== "Todas" ? "applied" : "")}
              >
                <SlidersHorizontal size={16} />
                <span>{filter === "Todas" ? "Prioridad" : filter}</span>
                <ChevronDown size={16} />
                <select
                  aria-label="Filtrar por prioridad"
                  value={filter}
                  onChange={(e) => setFilter(e.target.value)}
                >
                  {["Todas", ...priorities].map((p) => (
                    <option key={p}>{p}</option>
                  ))}
                </select>
              </label>
            </div>
            {!visible.length ? (
              <section className="empty">
                <span className="tile green">
                  {tab === 2 ? <CheckCircle2 /> : <Target />}
                </span>
                <h2>
                  {filter !== "Todas"
                    ? "Sin metas con esta prioridad"
                    : tab === 2
                      ? "Aún no has completado una meta"
                      : goals.length
                        ? "¡Todas tus metas están completas!"
                        : "Crea tu primera meta"}
                </h2>
                {filter !== "Todas" ? (
                  <button className="link" onClick={() => setFilter("Todas")}>
                    Ver todas las prioridades
                  </button>
                ) : tab === 2 ? (
                  <p>Aquí aparecerán las metas cuando llegues al 100%.</p>
                ) : (
                  <button className="primary" onClick={() => open("new")}>
                    <Plus />
                    Nueva meta
                  </button>
                )}
              </section>
            ) : tab === 1 ? (
              Object.entries(sections).map(([key, arr]) => (
                <section className="month" key={key}>
                  <div className="line">
                    <h2>
                      <Calendar size={18} />
                      {key === "none"
                        ? "Sin fecha"
                        : new Date(key + "-01T12:00:00").toLocaleDateString(
                            "es-MX",
                            { month: "long", year: "numeric" },
                          )}
                    </h2>
                    <span>
                      Faltan{" "}
                      <b>{money(arr.reduce((s, x) => s + left(x), 0))}</b>
                    </span>
                  </div>
                  <div className="board">{arr.map(card)}</div>
                </section>
              ))
            ) : (
              <div className="board">{visible.map(card)}</div>
            )}
          </>
        )}
        {version >= 0 && (
          <footer>
            <span>
              {server ? <Database size={16} /> : <HardDrive size={16} />}
              {server
                ? "Guardado en este servidor"
                : "Guardado en este navegador"}
            </span>
            <button className="link" onClick={() => open("backup")}>
              Respaldos
            </button>
          </footer>
        )}
      </main>
      <dialog
        ref={dialog}
        aria-labelledby="heading"
        onCancel={(e) => {
          if (busy) e.preventDefault();
          else setErr("");
        }}
        onClick={(e) => {
          if (e.target === dialog.current && !busy) close();
        }}
      >
        <div className="modal">
          <div className="line title">
            <h2 id="heading">
              {action === "backup"
                ? "Respaldos"
                : action === "restore"
                  ? "Restaurar respaldo"
                  : action === "new"
                    ? "Nueva meta"
                    : action === "edit"
                      ? "Editar meta"
                      : action === "clear"
                        ? "Quitar ejemplos"
                        : action === "delete"
                          ? "Eliminar meta"
                          : action === "undo"
                            ? "Eliminar aportación"
                            : action === "add"
                              ? "Registrar aportación"
                              : "Detalle de meta"}
            </h2>
            <button
              disabled={busy}
              aria-label="Cerrar"
              className="plain"
              onClick={close}
            >
              <X />
            </button>
          </div>
          {demo && !["clear", "backup", "restore"].includes(action) && (
            <p className="notice">
              {action === "new"
                ? "Al guardar tu primera meta, se quitarán los ejemplos."
                : "Estás probando una meta de ejemplo. Los cambios son temporales."}
            </p>
          )}
          {g && action !== "edit" && (
            <div className="line start">
              <Tile icon={g.icon} />
              <div className="name">
                <h2>{g.name}</h2>
                <div className="meta">
                  {g.type} · {dateLabel(g.due)} · Prioridad{" "}
                  {g.priority.toLowerCase()}
                </div>
              </div>
            </div>
          )}
          {action === "backup" ? (
            <>
              <p>
                {server
                  ? "Tus metas se guardan en el servidor que ejecuta la aplicación."
                  : "Tus metas se guardan solo en este navegador. Al borrar los datos del sitio o usar otro dispositivo, necesitarás un respaldo para recuperarlas."}
              </p>
              <p className="notice">
                El archivo JSON incluye tus metas, notas y aportaciones sin
                cifrar. Guárdalo en un lugar privado.
              </p>
              {!demo && (
                <button className="primary" onClick={download}>
                  <Download size={18} />
                  Descargar respaldo
                </button>
              )}
              <label className="file">
                <Upload size={17} />
                Importar respaldo
                <input
                  aria-label="Importar respaldo"
                  type="file"
                  accept=".json,application/json"
                  onChange={(e) => {
                    const f = e.currentTarget.files?.[0];
                    e.currentTarget.value = "";
                    pick(f);
                  }}
                />
              </label>
            </>
          ) : action === "restore" && pending ? (
            <>
              <p>
                Este respaldo contiene {pending.length}{" "}
                {pending.length === 1 ? "meta" : "metas"}. Se reemplazará el
                tablero actual, incluido su historial.
              </p>
              {!demo && (
                <button className="link" onClick={download}>
                  <Download size={18} />
                  Descargar el tablero actual
                </button>
              )}
              <div className="line">
                <button
                  className="link"
                  disabled={busy}
                  onClick={() => open("backup")}
                >
                  Cancelar
                </button>
                <button
                  className="primary"
                  disabled={busy}
                  onClick={() => commit(pending, "Respaldo restaurado", 0)}
                >
                  Restaurar
                </button>
              </div>
            </>
          ) : action === "new" || action === "edit" ? (
            <form key={formKey} onSubmit={submit}>
              <label>
                Nombre
                <input
                  required
                  name="name"
                  maxLength={64}
                  placeholder="Ej. Viaje a la playa"
                  defaultValue={editing?.name}
                />
              </label>
              <div className="pair">
                <label>
                  Tipo
                  <select
                    name="type"
                    defaultValue={editing?.type}
                    onChange={(e) => {
                      if (!customIcon)
                        setSymbol(
                          (
                            [
                              "Compras",
                              "Tarjeta",
                              "Ahorro",
                              "Viaje",
                              "Meta",
                            ] as const
                          )[e.target.selectedIndex],
                        );
                    }}
                  >
                    {types.map((t) => (
                      <option key={t}>{t}</option>
                    ))}
                  </select>
                </label>
                <label>
                  Prioridad
                  <select
                    name="priority"
                    defaultValue={editing?.priority ?? "Media"}
                  >
                    {priorities.map((p) => (
                      <option key={p}>{p}</option>
                    ))}
                  </select>
                </label>
              </div>
              <div className="pair">
                <label>
                  Objetivo (MXN)
                  <input
                    name="target"
                    type="number"
                    inputMode="decimal"
                    min="0.01"
                    max="999999999.99"
                    step=".01"
                    required
                    placeholder="5000"
                    defaultValue={editing ? editing.target / 100 : ""}
                  />
                </label>
                <label>
                  Ya apartado (MXN)
                  <input
                    name="initial"
                    type="number"
                    inputMode="decimal"
                    min="0"
                    max="999999999.99"
                    step=".01"
                    placeholder="0"
                    readOnly={!!editing}
                    defaultValue={editing ? saved(editing) / 100 : ""}
                  />
                </label>
              </div>
              <label>
                Fecha objetivo (opcional)
                <input
                  type="date"
                  max="9999-12-31"
                  name="due"
                  defaultValue={editing?.due}
                />
              </label>
              <fieldset>
                <legend>Ícono</legend>
                <div className="symbols">
                  {symbols.map((s, i) => {
                    const Icon = icons[i];
                    return (
                      <button
                        type="button"
                        title={s}
                        aria-label={s}
                        aria-pressed={s === symbol}
                        className={colors[i]}
                        key={s}
                        onClick={() => {
                          setSymbol(s);
                          setCustomIcon(true);
                        }}
                      >
                        <Icon size={19} />
                      </button>
                    );
                  })}
                </div>
              </fieldset>
              <label>
                Notas (opcional)
                <textarea
                  name="note"
                  maxLength={500}
                  rows={2}
                  defaultValue={editing?.note}
                />
              </label>
              <button className="primary" disabled={busy}>
                {busy
                  ? "Guardando…"
                  : editing
                    ? "Guardar cambios"
                    : "Crear meta"}
              </button>
            </form>
          ) : action === "clear" ? (
            <>
              <p>
                Se quitarán todas las metas de ejemplo para que empieces con el
                tablero vacío.
              </p>
              <button
                className="primary"
                disabled={busy}
                onClick={() => commit([], "Tablero listo", 0)}
              >
                Empezar en blanco
              </button>
            </>
          ) : g && action === "detail" ? (
            <>
              <div>
                <div className="line nums">
                  <div>
                    <strong>{money(saved(g))}</strong> / {money(g.target)}
                  </div>
                  <b>{percent(saved(g), g.target)}%</b>
                </div>
                <Bar g={g} />
              </div>
              {left(g) > 0 ? (
                <>
                  <div className="line">
                    <span>Por reunir</span>
                    <b>{money(left(g))}</b>
                  </div>
                  {g.due && (
                    <div className="notice">
                      {g.due < now ? (
                        "La fecha objetivo ya pasó. Puedes cambiarla en Editar."
                      ) : g.due === now ? (
                        "La fecha objetivo es hoy."
                      ) : (
                        <>
                          Para llegar a tiempo, aparta{" "}
                          <b>
                            {money(
                              Math.ceil(left(g) / (months(now, g.due) + 1)),
                            )}
                          </b>{" "}
                          al mes o{" "}
                          <b>
                            {money(
                              Math.ceil(
                                left(g) /
                                  (1 +
                                    Math.floor(
                                      (Date.parse(g.due) - Date.parse(now)) /
                                        604800000,
                                    )),
                              ),
                            )}
                          </b>{" "}
                          por semana, empezando hoy. El cálculo mensual incluye
                          el mes actual y el mes de la meta.
                        </>
                      )}
                    </div>
                  )}
                  <button className="primary" onClick={() => open("add", g)}>
                    <CirclePlus size={18} />
                    Aportar
                  </button>
                </>
              ) : (
                <div className="notice">¡Meta completada!</div>
              )}
              {g.note && <p className="notes">{g.note}</p>}
              <div>
                <h3>Historial de aportaciones</h3>
                {!g.entries.length ? (
                  <p>Sin aportaciones todavía.</p>
                ) : (
                  g.entries
                    .map((e, i) => ({ ...e, i }))
                    .sort((a, b) => b.date.localeCompare(a.date) || b.i - a.i)
                    .map((e) => (
                      <div className="entry" key={e.i}>
                        <div>
                          {dateLabel(e.date)}
                          <small>{e.note}</small>
                        </div>
                        <b>{money(e.amount)}</b>
                        <button
                          className="plain"
                          title="Eliminar aportación"
                          aria-label={
                            "Eliminar aportación de " + money(e.amount)
                          }
                          onClick={() => open("undo", g, e.i)}
                        >
                          <Trash2 size={16} />
                        </button>
                      </div>
                    ))
                )}
              </div>
              <div className="line">
                <button className="link" onClick={() => open("edit", g)}>
                  <Pencil size={16} />
                  Editar
                </button>
                <button
                  className="danger link"
                  onClick={() => open("delete", g)}
                >
                  <Trash2 size={16} />
                  Eliminar meta
                </button>
              </div>
            </>
          ) : g && action === "add" ? (
            <form key={formKey} onSubmit={contribute}>
              <div className="line">
                <span>Por reunir</span>
                <b>{money(left(g))}</b>
              </div>
              <label>
                Monto (MXN)
                <input
                  type="number"
                  name="amount"
                  min="0.01"
                  max={left(g) / 100}
                  step=".01"
                  inputMode="decimal"
                  required
                  placeholder="0.00"
                />
              </label>
              <button
                className="link"
                type="button"
                onClick={(e) => {
                  const el = e.currentTarget.form!.elements.namedItem(
                    "amount",
                  ) as HTMLInputElement;
                  el.value = String(left(g) / 100);
                }}
              >
                Usar el monto restante
              </button>
              <label>
                Fecha de aportación
                <input
                  type="date"
                  name="date"
                  defaultValue={now}
                  max={now}
                  required
                />
              </label>
              <label>
                Nota (opcional)
                <input name="note" maxLength={100} />
              </label>
              <button className="primary" disabled={busy}>
                {busy ? "Guardando…" : "Guardar aportación"}
              </button>
            </form>
          ) : (
            g && (
              <>
                <p>
                  {action === "undo"
                    ? "Se descontarán " +
                      money(g.entries[idx]?.amount || 0) +
                      " del monto apartado."
                    : "Se eliminarán esta meta y todo su historial de aportaciones."}
                </p>
                <div className="line">
                  <button
                    className="link"
                    onClick={() => open("detail", g)}
                    disabled={busy}
                  >
                    Cancelar
                  </button>
                  <button
                    className="primary red"
                    disabled={busy}
                    onClick={() =>
                      action === "delete"
                        ? commit(
                            goals.filter((x) => x.id !== id),
                            "Meta eliminada",
                          )
                        : commit(
                            goals.map((x) =>
                              x.id === id
                                ? {
                                    ...x,
                                    entries: x.entries.filter(
                                      (_, i) => i !== idx,
                                    ),
                                  }
                                : x,
                            ),
                            "Aportación eliminada",
                            0,
                          )
                    }
                  >
                    Eliminar
                  </button>
                </div>
              </>
            )
          )}
          {alert}
        </div>
      </dialog>
      {msg && (
        <div className="toast" role="status">
          <Check size={18} />
          {msg}
        </div>
      )}
    </>
  );
}

createRoot(container).render(<App />);
