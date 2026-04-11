import * as SQLite from 'expo-sqlite';

function uuidv4(): string {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => {
    const r = (Math.random() * 16) | 0;
    return (c === 'x' ? r : (r & 0x3) | 0x8).toString(16);
  });
}

export interface OutboxRow {
  id: string;
  payload: string;
  synced: number;
  attempts: number;
  tier: string | null;
  queued_at: string;
}

let db: SQLite.SQLiteDatabase | null = null;

export async function getDb(): Promise<SQLite.SQLiteDatabase> {
  if (!db) {
    db = await SQLite.openDatabaseAsync('emergency_outbox.db');
    await db.execAsync(`
      CREATE TABLE IF NOT EXISTS outbox (
        id TEXT PRIMARY KEY,
        payload TEXT NOT NULL,
        synced INTEGER DEFAULT 0,
        attempts INTEGER DEFAULT 0,
        tier TEXT,
        queued_at TEXT
      );
      CREATE TABLE IF NOT EXISTS device_config (
        key TEXT PRIMARY KEY,
        value TEXT NOT NULL
      );
    `);
    const existing = await db.getFirstAsync<{ value: string }>(
      `SELECT value FROM device_config WHERE key = 'device_id'`
    );
    if (!existing) {
      await db.runAsync(
        `INSERT INTO device_config (key, value) VALUES ('device_id', ?)`,
        [uuidv4()]
      );
    }
  }
  return db;
}

export async function initOutbox(): Promise<void> {
  await getDb();
}

export async function getDeviceId(): Promise<string> {
  const database = await getDb();
  const row = await database.getFirstAsync<{ value: string }>(
    `SELECT value FROM device_config WHERE key = 'device_id'`
  );
  return row!.value;
}

export async function writeToOutbox(packet: Record<string, unknown>): Promise<void> {
  const database = await getDb();
  await database.runAsync(
    `INSERT OR REPLACE INTO outbox (id, payload, synced, attempts, tier, queued_at) VALUES (?, ?, 0, 0, NULL, ?)`,
    [packet.id as string, JSON.stringify(packet), packet.queued_at as string]
  );
}

export async function getUnsyncedPackets(): Promise<OutboxRow[]> {
  const database = await getDb();
  return database.getAllAsync<OutboxRow>(
    `SELECT * FROM outbox WHERE synced = 0 ORDER BY queued_at ASC`
  );
}

export async function getOldestUnsynced(): Promise<OutboxRow | null> {
  const database = await getDb();
  return database.getFirstAsync<OutboxRow>(
    `SELECT * FROM outbox WHERE synced = 0 ORDER BY queued_at ASC LIMIT 1`
  );
}

export async function getUnsyncedCount(): Promise<number> {
  const database = await getDb();
  const result = await database.getFirstAsync<{ count: number }>(
    `SELECT COUNT(*) as count FROM outbox WHERE synced = 0`
  );
  return result?.count ?? 0;
}

export async function markSynced(id: string): Promise<void> {
  const database = await getDb();
  await database.runAsync(`UPDATE outbox SET synced = 1 WHERE id = ?`, [id]);
}

export async function incrementAttempts(id: string): Promise<void> {
  const database = await getDb();
  await database.runAsync(`UPDATE outbox SET attempts = attempts + 1 WHERE id = ?`, [id]);
}
