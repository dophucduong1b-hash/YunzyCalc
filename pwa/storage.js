(function (root) {
  'use strict';

  const HISTORY_KEY = 'yunzycalc_v1_history';
  const THEME_KEY = 'yunzycalc_v1_theme';
  const DB_NAME = 'YunzyCalcDB';
  const DB_VERSION = 1;
  const STORE_NAME = 'kv';
  const MAX_HISTORY = 500;

  let dbPromise = null;

  function openDB() {
    if (dbPromise) return dbPromise;
    if (typeof indexedDB === 'undefined') {
      return Promise.resolve(null);
    }
    dbPromise = new Promise((resolve) => {
      try {
        const req = indexedDB.open(DB_NAME, DB_VERSION);
        req.onupgradeneeded = function () {
          const db = req.result;
          if (!db.objectStoreNames.contains(STORE_NAME)) {
            db.createObjectStore(STORE_NAME);
          }
        };
        req.onsuccess = function () {
          resolve(req.result);
        };
        req.onerror = function () {
          resolve(null);
        };
      } catch (_) {
        resolve(null);
      }
    });
    return dbPromise;
  }

  async function idbGet(key) {
    const db = await openDB();
    if (!db) return null;
    return new Promise((resolve) => {
      try {
        const tx = db.transaction(STORE_NAME, 'readonly');
        const store = tx.objectStore(STORE_NAME);
        const req = store.get(key);
        req.onsuccess = function () {
          resolve(req.result !== undefined ? req.result : null);
        };
        req.onerror = function () {
          resolve(null);
        };
      } catch (_) {
        resolve(null);
      }
    });
  }

  async function idbSet(key, value) {
    const db = await openDB();
    if (!db) return;
    return new Promise((resolve) => {
      try {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        const store = tx.objectStore(STORE_NAME);
        store.put(value, key);
        tx.oncomplete = function () {
          resolve();
        };
        tx.onerror = function () {
          resolve();
        };
      } catch (_) {
        resolve();
      }
    });
  }

  function safeLocalGet(key) {
    try {
      return localStorage.getItem(key);
    } catch (_) {
      return null;
    }
  }

  function safeLocalSet(key, value) {
    try {
      localStorage.setItem(key, value);
    } catch (_) {
      // Ignore storage quota errors cleanly
    }
  }

  function sanitizeHistory(items) {
    if (!Array.isArray(items)) return [];
    return items
      .filter(
        (item) =>
          item &&
          typeof item.id === 'string' &&
          typeof item.expression === 'string' &&
          typeof item.result === 'string' &&
          typeof item.timestamp === 'number'
      )
      .slice(0, MAX_HISTORY);
  }

  function loadHistory() {
    const raw = safeLocalGet(HISTORY_KEY);
    if (!raw) return [];
    try {
      return sanitizeHistory(JSON.parse(raw));
    } catch (_) {
      return [];
    }
  }

  function saveHistory(items) {
    const clean = sanitizeHistory(items);
    const json = JSON.stringify(clean);
    safeLocalSet(HISTORY_KEY, json);
    idbSet(HISTORY_KEY, clean);
    return clean;
  }

  function addEntry(entry) {
    const list = loadHistory();
    const item = {
      id: Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 7),
      expression: String(entry.expression || ''),
      result: String(entry.result || '0'),
      rawResult: String(entry.rawResult !== undefined ? entry.rawResult : entry.result || '0'),
      timestamp: typeof entry.timestamp === 'number' ? entry.timestamp : Date.now()
    };
    const next = [item, ...list].slice(0, MAX_HISTORY);
    saveHistory(next);
    return next;
  }

  function deleteEntry(id) {
    const next = loadHistory().filter((item) => item.id !== id);
    return saveHistory(next);
  }

  function clearHistory() {
    return saveHistory([]);
  }

  async function hydrateFromDB() {
    const localRaw = safeLocalGet(HISTORY_KEY);
    if (localRaw) {
      const parsed = loadHistory();
      if (parsed.length > 0) return parsed;
    }
    const dbItems = await idbGet(HISTORY_KEY);
    const clean = sanitizeHistory(dbItems);
    if (clean.length > 0) {
      safeLocalSet(HISTORY_KEY, JSON.stringify(clean));
    }
    return clean;
  }

  function getTheme() {
    const saved = safeLocalGet(THEME_KEY);
    if (saved === 'light' || saved === 'dark' || saved === 'system') {
      return saved;
    }
    return 'system';
  }

  function setTheme(mode) {
    const valid = mode === 'light' || mode === 'dark' || mode === 'system' ? mode : 'system';
    safeLocalSet(THEME_KEY, valid);
    idbSet(THEME_KEY, valid);
    return valid;
  }

  async function hydrateThemeFromDB() {
    const localTheme = safeLocalGet(THEME_KEY);
    if (localTheme === 'light' || localTheme === 'dark' || localTheme === 'system') {
      return localTheme;
    }
    const dbTheme = await idbGet(THEME_KEY);
    if (dbTheme === 'light' || dbTheme === 'dark' || dbTheme === 'system') {
      safeLocalSet(THEME_KEY, dbTheme);
      return dbTheme;
    }
    return 'system';
  }

  root.YunzyStorage = {
    loadHistory,
    addEntry,
    deleteEntry,
    clearHistory,
    hydrateFromDB,
    getTheme,
    setTheme,
    hydrateThemeFromDB
  };
})(typeof globalThis !== 'undefined' ? globalThis : this);
