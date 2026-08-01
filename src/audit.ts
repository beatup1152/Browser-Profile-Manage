import type Database from "better-sqlite3";

export type SessionStatus = "running" | "completed" | "failed";

export function startSession(
  db: Database.Database,
  profileId: number,
  operatorId: number,
  notes?: string
): number {
  const result = db
    .prepare(
      `INSERT INTO sessions (profile_id, operator_id, notes) VALUES (?, ?, ?)`
    )
    .run(profileId, operatorId, notes ?? null);

  return Number(result.lastInsertRowid);
}

export function endSession(
  db: Database.Database,
  sessionId: number,
  status: Extract<SessionStatus, "completed" | "failed"> = "completed"
): void {
  db.prepare(
    `UPDATE sessions SET ended_at = datetime('now'), status = ? WHERE id = ?`
  ).run(status, sessionId);
}

export interface SessionRecord {
  id: number;
  profileId: number;
  operatorId: number;
  startedAt: string;
  endedAt: string | null;
  status: SessionStatus;
  notes: string | null;
}

export function listSessionsForProfile(
  db: Database.Database,
  profileId: number
): SessionRecord[] {
  const rows = db
    .prepare(
      `SELECT id, profile_id, operator_id, started_at, ended_at, status, notes
       FROM sessions WHERE profile_id = ? ORDER BY started_at DESC`
    )
    .all(profileId) as Array<{
    id: number;
    profile_id: number;
    operator_id: number;
    started_at: string;
    ended_at: string | null;
    status: SessionStatus;
    notes: string | null;
  }>;

  return rows.map((r) => ({
    id: r.id,
    profileId: r.profile_id,
    operatorId: r.operator_id,
    startedAt: r.started_at,
    endedAt: r.ended_at,
    status: r.status,
    notes: r.notes,
  }));
}
