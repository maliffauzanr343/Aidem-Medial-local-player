import type Database from 'better-sqlite3';
import crypto from 'node:crypto';
import type { MediaKind, QueueItemRecord, QueueSection } from '../types';
import { nowIso } from '../utils';

interface QueueItemRow {
  id: string;
  media_id: string;
  media_type: MediaKind;
  section: QueueSection;
  position: number;
  added_at: string;
}

function mapRow(row: QueueItemRow): QueueItemRecord {
  return {
    id: row.id,
    mediaId: row.media_id,
    mediaType: row.media_type,
    section: row.section,
    position: row.position,
    addedAt: row.added_at,
  };
}

export interface AddQueueItemInput {
  id?: string;
  mediaId: string;
  mediaType: MediaKind;
  section: QueueSection;
  addedAt?: string;
}

export class QueueRepository {
  private readonly db: Database.Database;
  private readonly listAllStmt: Database.Statement;
  private readonly listBySectionStmt: Database.Statement;
  private readonly getByIdStmt: Database.Statement;
  private readonly nextPositionStmt: Database.Statement;
  private readonly insertStmt: Database.Statement;
  private readonly deleteByIdStmt: Database.Statement;
  private readonly deleteSectionStmt: Database.Statement;
  private readonly deleteAllStmt: Database.Statement;
  private readonly updatePositionStmt: Database.Statement;

  constructor(db: Database.Database) {
    this.db = db;
    this.listAllStmt = db.prepare(`
      SELECT * FROM queue_items
      ORDER BY CASE section WHEN 'up-next' THEN 0 ELSE 1 END ASC, position ASC, added_at ASC
    `);
    this.listBySectionStmt = db.prepare(`
      SELECT * FROM queue_items WHERE section = ? ORDER BY position ASC, added_at ASC
    `);
    this.getByIdStmt = db.prepare(`SELECT * FROM queue_items WHERE id = ?`);
    this.nextPositionStmt = db.prepare(
      `SELECT COALESCE(MAX(position), -1) + 1 AS next_pos FROM queue_items WHERE section = ?`,
    );
    this.insertStmt = db.prepare(`
      INSERT INTO queue_items (id, media_id, media_type, section, position, added_at)
      VALUES (@id, @media_id, @media_type, @section, @position, @added_at)
    `);
    this.deleteByIdStmt = db.prepare(`DELETE FROM queue_items WHERE id = ?`);
    this.deleteSectionStmt = db.prepare(`DELETE FROM queue_items WHERE section = ?`);
    this.deleteAllStmt = db.prepare(`DELETE FROM queue_items`);
    this.updatePositionStmt = db.prepare(
      `UPDATE queue_items SET position = ? WHERE section = ? AND id = ?`,
    );
  }

  public listAll(): QueueItemRecord[] {
    return (this.listAllStmt.all() as QueueItemRow[]).map(mapRow);
  }

  public listBySection(section: QueueSection): QueueItemRecord[] {
    return (this.listBySectionStmt.all(section) as QueueItemRow[]).map(mapRow);
  }

  public append(input: AddQueueItemInput): QueueItemRecord {
    const run = this.db.transaction(() => {
      const posRow = this.nextPositionStmt.get(input.section) as { next_pos: number };
      const id = input.id ?? crypto.randomUUID();
      this.insertStmt.run({
        id,
        media_id: input.mediaId,
        media_type: input.mediaType,
        section: input.section,
        position: posRow.next_pos,
        added_at: input.addedAt ?? nowIso(),
      });
      return mapRow(this.getByIdStmt.get(id) as QueueItemRow);
    });
    return run();
  }

  public replaceSection(section: QueueSection, items: readonly Omit<AddQueueItemInput, 'section'>[]): QueueItemRecord[] {
    const run = this.db.transaction(() => {
      this.deleteSectionStmt.run(section);
      const timestamp = nowIso();
      items.forEach((item, index) => {
        this.insertStmt.run({
          id: item.id ?? crypto.randomUUID(),
          media_id: item.mediaId,
          media_type: item.mediaType,
          section,
          position: index,
          added_at: item.addedAt ?? timestamp,
        });
      });
      return this.listBySection(section);
    });
    return run();
  }

  public replaceAll(items: readonly AddQueueItemInput[]): QueueItemRecord[] {
    const run = this.db.transaction(() => {
      this.deleteAllStmt.run();
      const counters: Record<QueueSection, number> = { 'up-next': 0, 'play-later': 0 };
      const timestamp = nowIso();
      for (const item of items) {
        const position = counters[item.section];
        counters[item.section] += 1;
        this.insertStmt.run({
          id: item.id ?? crypto.randomUUID(),
          media_id: item.mediaId,
          media_type: item.mediaType,
          section: item.section,
          position,
          added_at: item.addedAt ?? timestamp,
        });
      }
      return this.listAll();
    });
    return run();
  }

  public remove(id: string): boolean {
    const run = this.db.transaction(() => {
      const existing = this.getByIdStmt.get(id) as QueueItemRow | undefined;
      if (!existing) return false;
      this.deleteByIdStmt.run(id);
      const remaining = this.listBySection(existing.section);
      remaining.forEach((item, index) => {
        if (item.position !== index) {
          this.updatePositionStmt.run(index, existing.section, item.id);
        }
      });
      return true;
    });
    return run();
  }

  public reorderSection(section: QueueSection, orderedIds: readonly string[]): QueueItemRecord[] {
    const run = this.db.transaction(() => {
      const existing = this.listBySection(section);
      const existingIds = new Set(existing.map((item) => item.id));
      const seen = new Set<string>();
      const finalOrder: string[] = [];

      for (const id of orderedIds) {
        if (existingIds.has(id) && !seen.has(id)) {
          seen.add(id);
          finalOrder.push(id);
        }
      }
      for (const item of existing) {
        if (!seen.has(item.id)) {
          finalOrder.push(item.id);
        }
      }

      finalOrder.forEach((id, index) => {
        this.updatePositionStmt.run(index, section, id);
      });
      return this.listBySection(section);
    });
    return run();
  }

  public clear(): void {
    this.deleteAllStmt.run();
  }
}
