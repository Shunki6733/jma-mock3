import { workspaceSnapshot } from '@schema'
import { Temporal } from 'temporal-polyfill/implementation'
import { db, eq, sql } from 'void/db'

import { createWorkspace } from '@/domain/seed'
import type { Workspace } from '@/domain/types'
import {
  applyWorkspaceCommand,
  deriveCatalog,
  isWorkspace,
  type DerivedCatalog,
  type WorkspaceCommand,
} from '@/domain/workspace'

const CREATE_SNAPSHOT = sql`CREATE TABLE IF NOT EXISTS workspace_snapshot (
  id integer PRIMARY KEY,
  body text NOT NULL,
  updated_at text NOT NULL
)`

async function ensureWorkspaceTable(): Promise<void> {
  await db.run(CREATE_SNAPSHOT)
}

function readWorkspace(body: string): Workspace | null {
  try {
    const value: unknown = JSON.parse(body)
    if (!isWorkspace(value)) return null
    return value
  } catch {
    return null
  }
}

export async function loadWorkspace(): Promise<Workspace> {
  await ensureWorkspaceTable()
  const rows = await db
    .select()
    .from(workspaceSnapshot)
    .where(eq(workspaceSnapshot.id, 1))
  const saved = rows[0] ? readWorkspace(rows[0].body) : null
  if (saved) return saved
  const initial = createWorkspace()
  await saveWorkspace(initial)
  return initial
}

export async function loadDerived(): Promise<{
  workspace: Workspace
  catalog: DerivedCatalog
}> {
  const workspace = await loadWorkspace()
  return { workspace, catalog: deriveCatalog(workspace) }
}

async function saveWorkspace(workspace: Workspace): Promise<void> {
  await ensureWorkspaceTable()
  const body = JSON.stringify(workspace)
  const updatedAt = Temporal.Now.instant().toString()
  await db
    .insert(workspaceSnapshot)
    .values({ id: 1, body, updatedAt })
    .onConflictDoUpdate({
      target: workspaceSnapshot.id,
      set: { body, updatedAt },
    })
}

export async function runWorkspaceCommand(
  command: WorkspaceCommand,
): Promise<Workspace> {
  const current = await loadWorkspace()
  const next = applyWorkspaceCommand(current, command, createWorkspace)
  await saveWorkspace(next)
  return next
}
