const key = 'slidequest:v1';
let init;
const cache = new Map();
let ephemeral = false;
export function readState() {
  let s;
  try {
    s = JSON.parse(localStorage.getItem(key));
  } catch {
    ephemeral = true;
  }
  return { progress: {}, profile: {}, theme: 'light', list: [], ...s };
}
export const state = readState();
export function save() {
  try {
    localStorage.setItem(key, JSON.stringify(state));
    return true;
  } catch {
    ephemeral = true;
    return false;
  }
}
export const temporary = () => ephemeral;
function db() {
  if (!init)
    init = new Promise((resolve, reject) => {
      const r = indexedDB.open('slidequest-library', 1);
      r.onupgradeneeded = () => r.result.createObjectStore('files');
      r.onerror = () => reject(r.error);
      r.onsuccess = () => resolve(r.result);
    });
  return init;
}
async function transact(mode, fn) {
  const connection = await db();
  return new Promise((resolve, reject) => {
    const tx = connection.transaction('files', mode),
      request = fn(tx.objectStore('files'));
    tx.oncomplete = () => resolve(request.result);
    tx.onabort = () => reject(tx.error);
    tx.onerror = () => reject(tx.error);
  });
}
export async function storeFile(deck) {
  let stored = true;
  try {
    await transact('readwrite', (s) => s.put(deck, deck.id));
    cache.delete(deck.id);
  } catch {
    ephemeral = true;
    stored = false;
    cache.set(deck.id, deck);
  }
  const { id, title, count, format, origin, label, studyOnly } = deck;
  // If an edit exceeds quota, retain the previously saved notebook on disk.
  const previous = state.list.find((x) => x.id === id);
  if (!stored && previous && !previous.volatile) return false;
  state.list = [
    { id, title, count, format, origin, label, studyOnly, volatile: !stored },
    ...state.list.filter((x) => x.id !== id),
  ];
  return save() && stored;
}
export async function getFile(id) {
  if (cache.has(id)) return cache.get(id);
  return transact('readonly', (s) => s.get(id));
}
export async function removeFile(id) {
  if (!state.list.find((x) => x.id === id)?.volatile) await transact('readwrite', (s) => s.delete(id));
  cache.delete(id);
  state.list = state.list.filter((x) => x.id !== id);
  delete state.progress[id];
  save();
}
state.list = state.list.filter((d) => !d.volatile);
