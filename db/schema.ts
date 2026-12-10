import { integer, sqliteTable, text } from 'void/schema-d1'

export const workspaceSnapshot = sqliteTable('workspace_snapshot', {
  id: integer('id').primaryKey(),
  body: text('body').notNull(),
  updatedAt: text('updated_at').notNull(),
})
