import "server-only";
import { randomUUID } from "node:crypto";
import type { AuditAction, AuditDetail, AuditEntity, SessionUser } from "@/lib/domain";
import { currentRequestId } from "./requestContext";
import type { Repository } from "./repo/types";

const BLOCKED_KEYS = new Set(["note", "reason", "text", "csv"]);
const VALUE_MAX = 120;

/** Keeps counts and reference values; drops free-text keys and shortens long strings. */
export function cleanAuditDetail(detail: AuditDetail): AuditDetail {
  const clean: AuditDetail = {};
  for (const [key, value] of Object.entries(detail)) {
    if (BLOCKED_KEYS.has(key.toLowerCase())) continue;
    clean[key] = typeof value === "string" && value.length > VALUE_MAX ? `${value.slice(0, VALUE_MAX - 3)}...` : value;
  }
  return clean;
}

function logAuditFailure(session: SessionUser, action: AuditAction, entity: AuditEntity, entityId: string | null, error: unknown): void {
  console.error(
    JSON.stringify({
      level: "error",
      event: "audit_write_failed",
      requestId: currentRequestId(),
      userId: session.id,
      action,
      entity,
      entityId,
      error: error instanceof Error ? error.message : String(error),
    }),
  );
}

/**
 * Records that the user did something, through a repository already open for that user. `detail` holds
 * counts and reference values only: never note text, never a raw rejection reason.
 *
 * A failure to write the audit entry is logged and does not fail the request, because the change it
 * describes has already been saved and reporting an error would invite a duplicate.
 *
 * Exported (not just used by `audit()` below) so a repository method that must guarantee its own write
 * is audited can call it directly with the repository it is already running against, instead of asking
 * `audit()` to fetch a second one — which, inside src/server/repo/memory.ts or supabase.ts, would import
 * this module's own caller (the repository factory in ./repo) back into itself.
 */
export async function appendAuditEntry(
  repo: Repository,
  session: SessionUser,
  action: AuditAction,
  entity: AuditEntity,
  entityId: string | null,
  detail: AuditDetail = {},
): Promise<void> {
  try {
    await repo.appendAudit({
      id: randomUUID(),
      at: new Date().toISOString(),
      userId: session.id,
      role: session.role,
      action,
      entity,
      entityId,
      detail: cleanAuditDetail(detail),
    });
  } catch (error) {
    logAuditFailure(session, action, entity, entityId, error);
  }
}

/**
 * Records that the user did something. Call it after the change succeeded. `detail` holds counts and
 * reference values only: never note text, never a raw rejection reason.
 *
 * A failure to get the repository or to write the audit entry is logged and does not fail the request,
 * because the change it describes has already been saved and reporting an error would invite a duplicate.
 */
export async function audit(
  session: SessionUser,
  action: AuditAction,
  entity: AuditEntity,
  entityId: string | null,
  detail: AuditDetail = {},
): Promise<void> {
  let repo: Repository;
  try {
    // Loaded at call time, not at the top of the file: a static import of the repository factory here
    // would cycle back into this module from src/server/repo/memory.ts and supabase.ts, which import
    // appendAuditEntry above.
    const { getRepository } = await import("./repo");
    repo = await getRepository(session);
  } catch (error) {
    logAuditFailure(session, action, entity, entityId, error);
    return;
  }
  await appendAuditEntry(repo, session, action, entity, entityId, detail);
}
