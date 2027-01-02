// src/managers/SaveManager.js
// IndexedDB schema for progress/ghosts/settings/daily/stats

const SaveManager = {
  db: null,
  dbName: 'NeonDriftDB',
  version: 1,
  objectStores: ['progress', 'ghosts', 'settings', 'daily', 'stats'],

  init() {
    return new Promise((resolve, reject) => {
      const request = indexedDB.open(this.dbName, this.version);

      request.onupgradeneeded = (event) => {
        const db = event.target.result;
        for (const store of this.objectStores) {
          if (!db.objectStoreNames.contains(store)) {
            db.createObjectStore(store);
          }
        }
      };

      request.onsuccess = (event) => {
        this.db = event.target.result;
        resolve(this.db);
      };

      request.onerror = (event) => {
        this.db = null;
        reject(event.target.error);
      };
    });
  },

  async get(store, key) {
    if (!this.db) await this.init();
    return new Promise((resolve, reject) => {
      const transaction = this.db.transaction(store, 'readonly');
      const storeObj = transaction.objectStore(store);
      const request = storeObj.get(key);
      request.onsuccess = () => resolve(request.result);
      transaction.onerror = () => reject(transaction.error);
    });
  },

  async set(store, key, value) {
    if (!this.db) await this.init();
    return new Promise((resolve, reject) => {
      const transaction = this.db.transaction(store, 'readwrite');
      const storeObj = transaction.objectStore(store);
      storeObj.put(value, key);
      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(transaction.error);
    });
  },

  async remove(store, key) {
    if (!this.db) await this.init();
    return new Promise((resolve, reject) => {
      const transaction = this.db.transaction(store, 'readwrite');
      const storeObj = transaction.objectStore(store);
      storeObj.delete(key);
      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(transaction.error);
    });
  },

  async saveGhost(circuitSeed, ghostData) {
    if (!this.db) await this.init();
    return new Promise((resolve, reject) => {
      const transaction = this.db.transaction('ghosts', 'readwrite');
      const store = transaction.objectStore('ghosts');
      const key = `${circuitSeed}-${Date.now()}`;
      store.put({ ...ghostData, timestamp: Date.now(), circuitSeed }, key);
      transaction.oncomplete = () => resolve(key);
      transaction.onerror = () => reject(transaction.error);
    });
  },

  async loadGhosts(circuitSeed) {
    if (!this.db) await this.init();
    return new Promise((resolve, reject) => {
      const transaction = this.db.transaction('ghosts', 'readonly');
      const store = transaction.objectStore('ghosts');
      const keyRange = IDBKeyRange.bound(`${circuitSeed}-`, `${circuitSeed}-\xff`);
      const request = store.openCursor(keyRange);
      const ghosts = [];
      request.onsuccess = (event) => {
        const cursor = event.target.result;
        if (cursor) {
          ghosts.push({ ...cursor.value, key: cursor.key });
          cursor.continue();
        } else {
          resolve(ghosts);
        }
      };
      request.onerror = () => reject(request.error);
    });
  },

  async deleteOldGhosts(circuitSeed, maxCount = 10) {
    if (!this.db) await this.init();
    const ghosts = await this.loadGhosts(circuitSeed);
    if (ghosts.length <= maxCount) {
      return;
    }
    // Sort by timestamp descending, keep newest maxCount
    ghosts.sort((a, b) => b.timestamp - a.timestamp);
    const toDelete = ghosts.slice(maxCount);
    return new Promise((resolve, reject) => {
      const transaction = this.db.transaction('ghosts', 'readwrite');
      const store = transaction.objectStore('ghosts');
      for (const ghost of toDelete) {
        store.delete(ghost.key);
      }
      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(transaction.error);
    });
  }
};

export { SaveManager };