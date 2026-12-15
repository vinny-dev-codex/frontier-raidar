import type { GeneratedReadingMap } from "./generated-reading-map";

export type SavedReadingFile = {
  id: string;
  file: File;
  title: string;
  author: string;
  cover?: string;
  diagram?: GeneratedReadingMap;
};

function openReadingFiles() {
  return new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open("frontier-reading", 1);
    request.onupgradeneeded = () => request.result.createObjectStore("books", { keyPath: "id" });
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function readingFilesTransaction<T>(
  mode: IDBTransactionMode,
  operation: (store: IDBObjectStore) => IDBRequest<T>,
) {
  const database = await openReadingFiles();
  try {
    return await new Promise<T>((resolve, reject) => {
      const transaction = database.transaction("books", mode);
      const request = operation(transaction.objectStore("books"));
      transaction.oncomplete = () => resolve(request.result);
      transaction.onabort = () => reject(transaction.error ?? request.error);
    });
  } finally {
    database.close();
  }
}

export function listReadingFiles(): Promise<SavedReadingFile[]> {
  return readingFilesTransaction("readonly", (store) => store.getAll());
}

export async function saveReadingFile(entry: SavedReadingFile) {
  await readingFilesTransaction("readwrite", (store) => store.put(entry));
}

export async function deleteReadingFile(id: string) {
  await readingFilesTransaction("readwrite", (store) => store.delete(id));
}
