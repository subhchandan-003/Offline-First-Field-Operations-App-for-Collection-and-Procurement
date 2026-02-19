import { openDB } from 'idb';

const DB_NAME = 'fieldops-db';
const DB_VERSION = 1;

const STORES = {
  FARMERS: 'local_farmers',
  LOTS: 'local_lots',
  ATTACHMENTS: 'local_attachments',
  OUTBOX: 'local_outbox_events',
  SYNC_STATE: 'local_sync_state',
  CONFIGS: 'local_configs',
  SESSION: 'local_session',
};

let dbPromise = null;

function getDB() {
  if (!dbPromise) {
    dbPromise = openDB(DB_NAME, DB_VERSION, {
      upgrade(db) {
        // Farmers
        if (!db.objectStoreNames.contains(STORES.FARMERS)) {
          const farmerStore = db.createObjectStore(STORES.FARMERS, { keyPath: 'farmerId' });
          farmerStore.createIndex('phone', 'phone', { unique: false });
          farmerStore.createIndex('name', 'name', { unique: false });
        }

        // Lots
        if (!db.objectStoreNames.contains(STORES.LOTS)) {
          const lotStore = db.createObjectStore(STORES.LOTS, { keyPath: 'lotId' });
          lotStore.createIndex('farmerId', 'farmerId', { unique: false });
          lotStore.createIndex('syncStatus', 'syncStatus', { unique: false });
          lotStore.createIndex('centerId', 'centerId', { unique: false });
          lotStore.createIndex('createdAt', 'createdAt', { unique: false });
          lotStore.createIndex('status', 'status', { unique: false });
        }

        // Attachments
        if (!db.objectStoreNames.contains(STORES.ATTACHMENTS)) {
          const attStore = db.createObjectStore(STORES.ATTACHMENTS, { keyPath: 'attachmentId' });
          attStore.createIndex('lotId', 'lotId', { unique: false });
        }

        // Outbox events (append-only)
        if (!db.objectStoreNames.contains(STORES.OUTBOX)) {
          const outboxStore = db.createObjectStore(STORES.OUTBOX, { keyPath: 'eventId' });
          outboxStore.createIndex('status', 'status', { unique: false });
          outboxStore.createIndex('createdAt', 'createdAt', { unique: false });
        }

        // Sync state
        if (!db.objectStoreNames.contains(STORES.SYNC_STATE)) {
          db.createObjectStore(STORES.SYNC_STATE, { keyPath: 'key' });
        }

        // Configs (rate cards, checklists, SKUs)
        if (!db.objectStoreNames.contains(STORES.CONFIGS)) {
          db.createObjectStore(STORES.CONFIGS, { keyPath: 'key' });
        }

        // Session
        if (!db.objectStoreNames.contains(STORES.SESSION)) {
          db.createObjectStore(STORES.SESSION, { keyPath: 'key' });
        }
      },
    });
  }
  return dbPromise;
}

// Generic helpers
export async function dbGet(storeName, key) {
  const db = await getDB();
  return db.get(storeName, key);
}

export async function dbGetAll(storeName) {
  const db = await getDB();
  return db.getAll(storeName);
}

export async function dbPut(storeName, value) {
  const db = await getDB();
  return db.put(storeName, value);
}

export async function dbDelete(storeName, key) {
  const db = await getDB();
  return db.delete(storeName, key);
}

export async function dbClear(storeName) {
  const db = await getDB();
  return db.clear(storeName);
}

export async function dbGetByIndex(storeName, indexName, value) {
  const db = await getDB();
  return db.getAllFromIndex(storeName, indexName, value);
}

export async function dbCount(storeName) {
  const db = await getDB();
  return db.count(storeName);
}

// Session management
export async function saveSession(session) {
  await dbPut(STORES.SESSION, { key: 'current', ...session });
}

export async function getSession() {
  return dbGet(STORES.SESSION, 'current');
}

export async function clearSession() {
  await dbDelete(STORES.SESSION, 'current');
}

// Farmer operations
export async function saveFarmerLocal(farmer) {
  return dbPut(STORES.FARMERS, farmer);
}

export async function getFarmerLocal(farmerId) {
  return dbGet(STORES.FARMERS, farmerId);
}

export async function searchFarmersLocal(query) {
  const all = await dbGetAll(STORES.FARMERS);
  if (!query) return all;
  const q = query.toLowerCase();
  return all.filter(f =>
    (f.name && f.name.toLowerCase().includes(q)) ||
    (f.phone && f.phone.includes(q)) ||
    (f.farmerId && f.farmerId.toLowerCase().includes(q)) ||
    (f.localId && f.localId.toLowerCase().includes(q))
  );
}

// Lot operations
export async function saveLotLocal(lot) {
  return dbPut(STORES.LOTS, { ...lot, updatedAt: new Date().toISOString() });
}

export async function getLotLocal(lotId) {
  return dbGet(STORES.LOTS, lotId);
}

export async function getAllLotsLocal() {
  return dbGetAll(STORES.LOTS);
}

export async function getLotsLocalByStatus(syncStatus) {
  return dbGetByIndex(STORES.LOTS, 'syncStatus', syncStatus);
}

export async function getLotsLocalByCenter(centerId) {
  return dbGetByIndex(STORES.LOTS, 'centerId', centerId);
}

// Attachment operations
export async function saveAttachmentLocal(attachment) {
  return dbPut(STORES.ATTACHMENTS, attachment);
}

export async function getAttachmentsForLot(lotId) {
  return dbGetByIndex(STORES.ATTACHMENTS, 'lotId', lotId);
}

// Outbox operations
export async function addOutboxEvent(event) {
  return dbPut(STORES.OUTBOX, {
    ...event,
    status: 'pending',
    createdAt: new Date().toISOString(),
    retryCount: 0
  });
}

export async function getPendingOutboxEvents() {
  return dbGetByIndex(STORES.OUTBOX, 'status', 'pending');
}

export async function markOutboxEventDone(eventId) {
  const event = await dbGet(STORES.OUTBOX, eventId);
  if (event) {
    event.status = 'done';
    event.processedAt = new Date().toISOString();
    await dbPut(STORES.OUTBOX, event);
  }
}

export async function markOutboxEventFailed(eventId, error) {
  const event = await dbGet(STORES.OUTBOX, eventId);
  if (event) {
    event.status = 'pending';
    event.lastError = error;
    event.retryCount = (event.retryCount || 0) + 1;
    await dbPut(STORES.OUTBOX, event);
  }
}

export async function getOutboxCount() {
  const pending = await getPendingOutboxEvents();
  return pending.length;
}

// Sync state
export async function getSyncState() {
  return dbGet(STORES.SYNC_STATE, 'sync') || { key: 'sync', lastAckCursor: null, lastSuccessfulSyncAt: null };
}

export async function updateSyncState(updates) {
  const current = (await dbGet(STORES.SYNC_STATE, 'sync')) || { key: 'sync' };
  return dbPut(STORES.SYNC_STATE, { ...current, ...updates });
}

// Configs
export async function saveConfig(type, data) {
  return dbPut(STORES.CONFIGS, { key: type, ...data, savedAt: new Date().toISOString() });
}

export async function getConfig(type) {
  return dbGet(STORES.CONFIGS, type);
}

export { STORES };
export default getDB;
