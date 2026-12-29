/** A small key and value store in IndexedDB. */
const NAME = 'callback';

const withStore = async <T>(
  mode: IDBTransactionMode,
  use: (store: IDBObjectStore) => IDBRequest<T> | void
): Promise<T | undefined> => {
  const db = await new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open(NAME, 1);
    request.onupgradeneeded = () => request.result.createObjectStore('kept');
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
  try {
    return await new Promise((resolve, reject) => {
      const transaction = db.transaction('kept', mode);
      const request = use(transaction.objectStore('kept'));
      transaction.oncomplete = () => resolve(request?.result);
      transaction.onerror = () => reject(transaction.error);
      transaction.onabort = () => reject(transaction.error);
    });
  } finally {
    db.close();
  }
};

export const load = <T>(key: string) =>
  withStore<T>('readonly', (store) => store.get(key) as IDBRequest<T>);
export const save = async (key: string, value: unknown) => {
  await withStore('readwrite', (store) => void store.put(value, key));
};
export const drop = async (keys: string[]) => {
  await withStore('readwrite', (store) => keys.forEach((key) => store.delete(key)));
};
export const wipe = async () => {
  await withStore('readwrite', (store) => void store.clear());
};
