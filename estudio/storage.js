// Una transacción por cambio. La revisión evita sobrescribir otra pestaña o una página restaurada.
let connection;
export async function connect() {
  connection = await new Promise((resolve, reject) => {
    const req = indexedDB.open('mis-apps-estudio-v1', 1);
    req.onupgradeneeded = () => req.result.createObjectStore('local');
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
  return new Promise((resolve, reject) => {
    const req = connection.transaction('local').objectStore('local').get('state');
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}
export function save(db, rev) {
  return new Promise((resolve, reject) => {
    const tx = connection.transaction('local', 'readwrite');
    const store = tx.objectStore('local'),
      read = store.get('state');
    let conflict = false;
    read.onsuccess = () => {
      if ((read.result?.rev || 0) !== rev) {
        conflict = true;
        tx.abort();
        return;
      }
      store.put({ data: db, rev: rev + 1 }, 'state');
    };
    tx.oncomplete = () => resolve(rev + 1);
    tx.onabort = () =>
      reject(
        Error(
          conflict
            ? 'Hubo cambios en otra pestaña. Recarga la página antes de guardar.'
            : 'No se pudo guardar. Comprueba el espacio libre y el acceso al almacenamiento.',
        ),
      );
  });
}
