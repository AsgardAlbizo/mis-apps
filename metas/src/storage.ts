import { update, type Goal } from "./model.ts";

export type Snapshot = { version: number; goals: Goal[] | null };
export const localKey = "mis-metas:board:v1";
export const limit = 4 * 1024 * 1024;
export const conflict =
  "El tablero cambió en otra pestaña. Recarga la página antes de volver a guardar.";
export const invalid = "El archivo no es un respaldo válido de Mis metas.";
export const readFailed =
  "No se pudo abrir tu tablero. Revisa el almacenamiento del navegador o la conexión al servidor.";
export const writeFailed =
  "No se pudo guardar. Comprueba el espacio disponible o la conexión antes de reintentar.";
export function readBackup(raw: string) {
  if (new TextEncoder().encode(raw).length > limit) throw new Error(invalid);
  try {
    const record = JSON.parse(raw);
    if (record.format !== undefined && record.format !== "mis-metas/v1")
      throw Error();
    const result = update.parse(record);
    if (!Number.isSafeInteger(result.version)) throw Error();
    return result;
  } catch {
    throw new Error(invalid);
  }
}
export function exportBoard({ version, goals }: Snapshot) {
  const body = JSON.stringify({ format: "mis-metas/v1", version, goals });
  readBackup(body);
  return body;
}
export function readLocal(store: Storage): Snapshot {
  const raw = store.getItem(localKey);
  return raw === null ? { version: 0, goals: null } : readBackup(raw);
}
export function writeLocal(store: Storage, version: number, goals: Goal[]) {
  if (readLocal(store).version !== version) throw Error(conflict);
  const next = { version: version + 1, goals };
  store.setItem(localKey, exportBoard(next));
  return next.version;
}
export async function loadBoard(server: boolean): Promise<Snapshot> {
  if (!server) return readLocal(localStorage);
  const res = await fetch("./api/board", {
    cache: "no-store",
    redirect: "error",
  });
  if (!res.ok) throw Error(readFailed);
  const raw = await res.text();
  const value = JSON.parse(raw);
  return value.version === 0 && value.goals === null ? value : readBackup(raw);
}
export async function saveBoard(
  server: boolean,
  version: number,
  goals: Goal[],
) {
  if (!server) {
    const write = () => writeLocal(localStorage, version, goals);
    return navigator.locks ? navigator.locks.request(localKey, write) : write();
  }
  const res = await fetch("./api/board", {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    redirect: "error",
    body: exportBoard({ version, goals }),
  });
  if (res.status === 409) throw Error(conflict);
  if (!res.ok) throw Error(writeFailed);
  const saved = await res.json();
  if (saved.version !== version + 1) throw Error(writeFailed);
  return saved.version as number;
}
