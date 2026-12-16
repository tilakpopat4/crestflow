const AVATAR_KEY_PREFIX = 'crestflow_local_avatar_';
const IDB_NAME = 'crestflow_media_store';
const IDB_STORE = 'avatars';

function readAvatarIdb(uid: string): Promise<string | null> {
  if (typeof indexedDB === 'undefined' || !uid) return Promise.resolve(null);
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(IDB_NAME, 1);
      req.onupgradeneeded = () => {
        if (!req.result.objectStoreNames.contains(IDB_STORE)) {
          req.result.createObjectStore(IDB_STORE);
        }
      };
      req.onerror = () => resolve(null);
      req.onsuccess = () => {
        try {
          const tx = req.result.transaction(IDB_STORE, 'readonly');
          const getReq = tx.objectStore(IDB_STORE).get(uid);
          getReq.onsuccess = () => resolve(typeof getReq.result === 'string' ? getReq.result : null);
          getReq.onerror = () => resolve(null);
        } catch {
          resolve(null);
        }
      };
    } catch {
      resolve(null);
    }
  });
}

function writeAvatarIdb(uid: string, dataUrl: string): Promise<void> {
  if (typeof indexedDB === 'undefined' || !uid) return Promise.resolve();
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(IDB_NAME, 1);
      req.onupgradeneeded = () => {
        if (!req.result.objectStoreNames.contains(IDB_STORE)) {
          req.result.createObjectStore(IDB_STORE);
        }
      };
      req.onerror = () => resolve();
      req.onsuccess = () => {
        try {
          const tx = req.result.transaction(IDB_STORE, 'readwrite');
          if (dataUrl) tx.objectStore(IDB_STORE).put(dataUrl, uid);
          else tx.objectStore(IDB_STORE).delete(uid);
          tx.oncomplete = () => resolve();
          tx.onerror = () => resolve();
        } catch {
          resolve();
        }
      };
    } catch {
      resolve();
    }
  });
}

/**
 * Persists the lossless profile avatar directly in the user's browser
 * (IndexedDB primary + localStorage mirror when within quota).
 */
export async function saveLocalAvatar(uid: string, dataUrl: string): Promise<void> {
  if (typeof window === 'undefined' || !uid) return;
  await writeAvatarIdb(uid, dataUrl);
  try {
    if (dataUrl) {
      window.localStorage.setItem(`${AVATAR_KEY_PREFIX}${uid}`, dataUrl);
    } else {
      window.localStorage.removeItem(`${AVATAR_KEY_PREFIX}${uid}`);
    }
  } catch {
    // Ignore localStorage quota limits when IndexedDB holds the full lossless asset
  }
}

export async function loadLocalAvatar(uid: string): Promise<string | null> {
  if (typeof window === 'undefined' || !uid) return null;
  const fromIdb = await readAvatarIdb(uid);
  if (fromIdb) return fromIdb;
  try {
    return window.localStorage.getItem(`${AVATAR_KEY_PREFIX}${uid}`);
  } catch {
    return null;
  }
}
