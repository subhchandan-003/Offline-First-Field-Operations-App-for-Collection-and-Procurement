import { syncAPI, attachmentAPI } from './api';
import {
  getPendingOutboxEvents, markOutboxEventDone, markOutboxEventFailed,
  updateSyncState, getSyncState, saveLotLocal, saveFarmerLocal,
  saveConfig, getAttachmentsForLot, getAllLotsLocal, getSession
} from '../db/indexedDB';

class SyncService {
  constructor() {
    this.isSyncing = false;
    this.listeners = new Set();
  }

  subscribe(listener) {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  notify(event) {
    this.listeners.forEach(fn => fn(event));
  }

  async sync() {
    if (this.isSyncing) return { success: false, reason: 'already_syncing' };

    const session = await getSession();
    if (!session?.token) return { success: false, reason: 'no_session' };

    if (!navigator.onLine) return { success: false, reason: 'offline' };

    this.isSyncing = true;
    this.notify({ type: 'sync_started' });

    try {
      // Step 1: Upload pending events
      const uploadResult = await this.uploadEvents(session);

      // Step 2: Upload pending attachments
      const attachmentResult = await this.uploadAttachments();

      // Step 3: Pull server updates
      const pullResult = await this.pullUpdates(session);

      // Update sync state
      await updateSyncState({
        lastSuccessfulSyncAt: new Date().toISOString(),
        lastAckCursor: pullResult.cursor || uploadResult.ackCursor
      });

      const result = {
        success: true,
        uploaded: uploadResult.processed || 0,
        failed: uploadResult.failed || 0,
        attachmentsUploaded: attachmentResult.uploaded || 0,
        serverUpdates: pullResult.updatesCount || 0
      };

      this.notify({ type: 'sync_completed', data: result });
      return result;
    } catch (error) {
      const result = { success: false, reason: error.message };
      this.notify({ type: 'sync_failed', data: result });
      return result;
    } finally {
      this.isSyncing = false;
    }
  }

  async uploadEvents(session) {
    const events = await getPendingOutboxEvents();
    if (events.length === 0) return { processed: 0, failed: 0 };

    const syncState = await getSyncState();
    const deviceId = session.deviceId || 'unknown';

    try {
      const { data } = await syncAPI.uploadEvents({
        deviceId,
        events: events.map(e => ({
          eventId: e.eventId,
          lotId: e.lotId,
          eventType: e.eventType,
          payload: e.payload,
          clientCreatedAt: e.createdAt
        })),
        clientTime: new Date().toISOString(),
        lastAckCursor: syncState?.lastAckCursor
      });

      // Mark processed events as done
      for (const ack of (data.acknowledgements || [])) {
        await markOutboxEventDone(ack.eventId);

        // Update local lot sync status
        const event = events.find(e => e.eventId === ack.eventId);
        if (event?.lotId) {
          const lots = await getAllLotsLocal();
          const lot = lots.find(l => l.lotId === event.lotId);
          if (lot) {
            lot.syncStatus = 'synced';
            await saveLotLocal(lot);
          }
        }
      }

      // Mark failed events
      for (const err of (data.errors || [])) {
        await markOutboxEventFailed(err.eventId, err.error);
      }

      this.notify({
        type: 'events_uploaded',
        data: { processed: data.processed, failed: data.failed }
      });

      return data;
    } catch (error) {
      console.error('Upload events failed:', error);
      return { processed: 0, failed: events.length };
    }
  }

  async uploadAttachments() {
    let uploaded = 0;
    const lots = await getAllLotsLocal();

    for (const lot of lots) {
      const attachments = await getAttachmentsForLot(lot.lotId);
      for (const att of attachments) {
        if (att.uploadStatus === 'uploaded' || !att.blob) continue;

        try {
          // Request upload URL
          const { data: reqData } = await attachmentAPI.requestUpload({
            lotId: lot.lotId,
            type: att.type,
            filename: att.filename,
            attachmentId: att.attachmentId
          });

          // Upload file
          const file = new File([att.blob], att.filename, { type: att.mimeType });
          await attachmentAPI.upload(att.attachmentId, file);

          att.uploadStatus = 'uploaded';
          uploaded++;
        } catch (error) {
          console.error('Attachment upload failed:', att.attachmentId, error);
        }
      }
    }

    return { uploaded };
  }

  async pullUpdates(session) {
    const syncState = await getSyncState();
    let updatesCount = 0;

    try {
      const { data } = await syncAPI.pullUpdates({
        cursor: syncState?.lastAckCursor,
        centerId: session.centerId
      });

      // Apply lot updates
      if (data.updates?.lots) {
        for (const lot of data.updates.lots) {
          await saveLotLocal({ ...lot, syncStatus: 'synced' });
          updatesCount++;
        }
      }

      // Apply farmer updates
      if (data.updates?.farmers) {
        for (const farmer of data.updates.farmers) {
          await saveFarmerLocal(farmer);
          updatesCount++;
        }
      }

      // Apply config updates
      if (data.updates?.configs) {
        for (const config of data.updates.configs) {
          await saveConfig(config.type, config);
        }
      }

      return { cursor: data.cursor, updatesCount, hasMore: data.hasMore };
    } catch (error) {
      console.error('Pull updates failed:', error);
      return { updatesCount: 0 };
    }
  }
}

const syncService = new SyncService();
export default syncService;
