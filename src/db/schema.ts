import { sql } from "drizzle-orm";
import {
  check,
  index,
  integer,
  sqliteTable,
  text,
  type AnySQLiteColumn,
} from "drizzle-orm/sqlite-core";

import { PRIORITIES, STATUSES } from "@/lib/tasks/constants";

export { PRIORITIES, STATUSES };

export const tasks = sqliteTable(
  "tasks",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    title: text("title").notNull(),
    description: text("description").notNull().default(""),
    status: text("status", { enum: STATUSES }).notNull().default("todo"),
    priority: text("priority", { enum: PRIORITIES }).notNull().default("medium"),
    // Підзадачі (агент B): лише один рівень; видалення батька каскадно видаляє дітей.
    parentId: integer("parent_id").references((): AnySQLiteColumn => tasks.id, {
      onDelete: "cascade",
    }),
    createdAt: text("created_at")
      .notNull()
      .default(sql`(strftime('%Y-%m-%dT%H:%M:%fZ','now'))`),
    updatedAt: text("updated_at")
      .notNull()
      .default(sql`(strftime('%Y-%m-%dT%H:%M:%fZ','now'))`),
  },
  (t) => [
    index("tasks_parent_idx").on(t.parentId),
    check("tasks_title_nonempty", sql`length(trim(${t.title})) > 0`),
  ],
);

export type Task = typeof tasks.$inferSelect;
export type { Priority, Status } from "@/lib/tasks/constants";
