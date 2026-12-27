/* Copy the old Live data without changing it so rollback remains possible. */
function open(name, create) {
    return new Promise((resolve, reject) => {
        let missing = false;
        const request = indexedDB.open(name);
        request.onupgradeneeded = () => {
            if (create) create(request.result);
            else { missing = true; request.transaction.abort(); }
        };
        request.onerror = () => missing ? resolve(null) : reject(request.error);
        request.onblocked = () => reject(Error('Lokaler Speicher blockiert. Bitte andere FC-Manager-Fenster schließen.'));
        request.onsuccess = () => resolve(request.result);
    });
}

const read = request => new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
});

async function legacyEntries(name, storeName) {
    const db = await open(name);
    if (!db) return [];
    try {
        if (!db.objectStoreNames.contains(storeName)) return [];
        const store = db.transaction(storeName).objectStore(storeName);
        const [keys, values] = await Promise.all([read(store.getAllKeys()), read(store.getAll())]);
        return keys.map((key, index) => [key, values[index]]);
    } finally { db.close(); }
}

function legacyLocals() {
    try {
        return Object.keys(localStorage).filter(key => key.startsWith('fcm_'))
            .map(key => [key, localStorage.getItem(key)]);
    } catch { return []; }
}

async function copyOnce(oldName, newName, storeName, keyed, includeLocals) {
    const newDb = await open(newName, db => {
        db.createObjectStore(storeName, keyed ? {keyPath:'key'} : undefined);
        db.createObjectStore('initial-copy');
    });
    try {
        if (!newDb.objectStoreNames.contains('initial-copy')) {
            throw Error('Der neue Live-Speicher konnte nicht eindeutig zugeordnet werden.');
        }
        const complete = await read(newDb.transaction('initial-copy').objectStore('initial-copy').get('done'));
        if (complete) return;
        const entries = new Map(includeLocals ? legacyLocals() : []);
        for (const [key, value] of await legacyEntries(oldName, storeName)) entries.set(key, value);
        await new Promise((resolve, reject) => {
            const tx = newDb.transaction([storeName, 'initial-copy'], 'readwrite');
            tx.oncomplete = resolve;
            tx.onabort = () => reject(tx.error || Error('Die Spielstände konnten nicht kopiert werden.'));
            const marker = tx.objectStore('initial-copy');
            const check = marker.get('done');
            check.onsuccess = () => {
                if (check.result) return;
                const target = tx.objectStore(storeName);
                for (const [key, value] of entries) {
                    if (keyed) target.put(value);
                    else target.put(value, key);
                }
                marker.put(true, 'done');
            };
        });
    } finally { newDb.close(); }
}

export async function copyPreviousLiveStorage(name) {
    if (typeof indexedDB === 'undefined') throw Error('IndexedDB wird für die sichere Übernahme des Live-Spielstands benötigt.');
    await copyOnce('fcm27', name, 'kv', false, true);
    await copyOnce('fcm27-packages', name+'-packages', 'packages', true, false);
}
