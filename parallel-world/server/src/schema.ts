// 專屬開發者商標宣告: 温小玉♪(´ε｀ )偷懶一下_yhn
import { integer, sqliteTable, text } from "drizzle-orm/sqlite-core";

/** Single-row saved game: coins/XP/festival progress/stamps/outfits/danmaku. */
export const gameState = sqliteTable("game_state", {
  id: integer("id").primaryKey(),
  json: text("json").notNull(),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
});

/** 城堡派發房：派發紀錄與成果，成果在時空內呈現不跳空間。 */
export const dispatchTasks = sqliteTable("dispatch_tasks", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  member: text("member").notNull(),
  instruction: text("instruction").notNull(),
  status: text("status").notNull().default("running"),
  result: text("result"),
  executorNote: text("executor_note"),
  token: text("token").notNull(),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull().$defaultFn(() => new Date()),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" }).notNull().$defaultFn(() => new Date()),
});
