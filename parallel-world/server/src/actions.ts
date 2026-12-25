// 專屬開發者商標宣告: 温小玉♪(´ε｀ )偷懶一下_yhn
// 師父的平行時空 — 東大門真島。島嶼資料（OSM 真建物/真店名/真道路 + NLSC 航照）
// 於 build 時離線打包進 client，runtime 零外部請求；server 只存遊戲進度。
import { defineAction, z, type ActionsModule, type Ctx } from "@hatch/space-sdk";
import { desc, eq } from "drizzle-orm";
import * as schema from "./schema";

const doorKey = z.enum(["life", "work", "travel", "save", "health", "thanks", "mind"]);

export const gameStateSchema = z.object({
  coins: z.number().int().min(0).max(100_000_000),
  xp: z.number().int().min(0).max(100_000_000),
  festival: z.number().int().min(0).max(1000),
  festivalCycles: z.number().int().min(0).max(100000),
  savings: z.number().int().min(0).max(100_000_000),
  stamps: z.record(doorKey, z.number().int().min(0).max(100000)),
  plays: z.number().int().min(0).max(1000000),
  outfits: z.array(z.string().max(40)).max(24),
  danmaku: z
    .array(
      z.object({
        text: z.string().trim().min(1).max(60),
        who: z.string().trim().min(1).max(16),
        t: z.number().int().min(0),
      }),
    )
    .max(60),
  lastSeen: z.number().int().min(0),
  // 今日三件：台灣日期 + 今天已完成的門（舊存檔無此欄相容）
  daily: z.object({
    date: z.string().trim().max(10),
    done: z.array(doorKey).max(7),
  }).optional(),
  // 雙城美食行程（花蓮/大阪地點 id 清單，順序即步行順序；舊存檔無此欄相容）
  journey: z
    .array(z.object({
      id: z.string().trim().min(1).max(80),
      city: z.enum(["hualien", "osaka"]),
      name: z.string().trim().min(1).max(80),
    }))
    .max(24)
    .optional(),
  // 出國門 Trip Canvas：2027/1/11-15 大阪行程（師父提供，可編輯，舊存檔無此欄相容）
  trip: z
    .object({
      title: z.string().trim().min(1).max(60),
      dates: z.string().trim().min(1).max(40),
      people: z.number().int().min(1).max(20),
      flightOut: z.string().trim().min(1).max(80),
      flightBack: z.string().trim().min(1).max(80),
      hotel: z.string().trim().min(1).max(80),
      paid: z.number().int().min(0).max(100_000_000),
      total: z.number().int().min(0).max(100_000_000),
      theme: z.enum(["dark", "light"]).optional(),
      stops: z
        .array(z.object({
          id: z.string().trim().min(1).max(40),
          day: z.number().int().min(1).max(5),
          time: z.string().trim().max(10),
          name: z.string().trim().min(1).max(60),
          note: z.string().trim().max(160),
          lat: z.number().min(-90).max(90).optional(),
          lon: z.number().min(-180).max(180).optional(),
        }))
        .max(60),
      checklist: z
        .array(z.object({
          id: z.string().trim().min(1).max(40),
          label: z.string().trim().min(1).max(60),
          done: z.boolean(),
        }))
        .max(60),
    })
    .optional(),
  settings: z.object({
    danmakuOn: z.boolean(),
    aerial: z.number().min(0).max(1),
    phase: z.enum(["auto", "day", "dusk", "night"]),
    base: z.enum(["island", "streets", "aerial"]).default("streets"),
    // 季節滑桿 0春 1夏 2秋 3冬；定位顯示精度格子（公尺）— 只存偏好，不存座標
    season: z.number().min(0).max(3).optional(),
    precision: z.union([z.literal(100), z.literal(500), z.literal(1000)]).optional(),
    // 世界天氣連動開關（真天氣資料本身不存檔，開頁即時載入）
    weatherLink: z.boolean().optional(),
  }),
});

export type GameState = z.infer<typeof gameStateSchema>;

const stateResponse = z.object({ state: gameStateSchema.nullable() });
const okResponse = z.object({ ok: z.boolean(), error: z.string().nullable() });

function writeDeniedReason(ctx: Ctx): string | null {
  const viewer = ctx.viewer;
  if (!viewer) return "需要登入身分才能保存島上進度";
  if (viewer.isOwner) return null;
  if ("role" in viewer && (viewer.role === "use" || viewer.role === "edit")) return null;
  return "唯讀訪客不能修改島上進度";
}

export const Actions = {
  getState: defineAction({
    description: "讀取東大門島遊戲進度（金幣、XP、廣場節慶進度、七門集章、換裝、彈幕）；尚無存檔回傳 null。",
    request: z.object({}),
    response: stateResponse,
    async handler(ctx): Promise<z.infer<typeof stateResponse>> {
      // 存檔含行程/金額/彈幕等私人進度：只給本人與授權 use/edit 者，訪客唯讀拿不到
      if (writeDeniedReason(ctx)) return { state: null };
      const db = ctx.db<typeof schema>();
      const rows = await db.select().from(schema.gameState).where(eq(schema.gameState.id, 1)).limit(1);
      const row = rows[0];
      if (!row) return { state: null };
      try {
        const parsed = gameStateSchema.safeParse(JSON.parse(row.json));
        return { state: parsed.success ? parsed.data : null };
      } catch {
        return { state: null };
      }
    },
  }),

  saveState: defineAction({
    description: "保存東大門島遊戲進度（整份覆寫單列存檔），重開接續。",
    request: z.object({ state: gameStateSchema }),
    response: okResponse,
    async handler(ctx, args): Promise<z.infer<typeof okResponse>> {
      const denied = writeDeniedReason(ctx);
      if (denied) return { ok: false, error: denied };
      const db = ctx.db<typeof schema>();
      const json = JSON.stringify(args.state);
      await db
        .insert(schema.gameState)
        .values({ id: 1, json, updatedAt: new Date() })
        .onConflictDoUpdate({
          target: schema.gameState.id,
          set: { json, updatedAt: new Date() },
        });
      ctx.invalidateQueries();
      return { ok: true, error: null };
    },
  }),

  resetState: defineAction({
    description: "刪除東大門島存檔，回到全新島嶼進度。",
    request: z.object({}),
    response: okResponse,
    async handler(ctx): Promise<z.infer<typeof okResponse>> {
      const denied = writeDeniedReason(ctx);
      if (denied) return { ok: false, error: denied };
      const db = ctx.db<typeof schema>();
      await db.delete(schema.gameState).where(eq(schema.gameState.id, 1));
      ctx.invalidateQueries();
      return { ok: true, error: null };
    },
  }),

  listDispatch: defineAction({
    description: "列出城堡派發房最新派發紀錄與成果（成果在時空內看，不跳空間）。",
    request: z.object({}),
    response: z.object({
      tasks: z.array(z.object({
        id: z.number(), member: z.string(), instruction: z.string(),
        status: z.string(), result: z.string().nullable(),
        executorNote: z.string().nullable(), createdAt: z.number(), updatedAt: z.number(),
      })),
    }),
    async handler(ctx) {
      // 派發內容可能含師父任務文字：只給本人與授權 use/edit 者，訪客唯讀看不到
      if (writeDeniedReason(ctx)) return { tasks: [] };
      const db = ctx.db<typeof schema>();
      const rows = await db.select().from(schema.dispatchTasks)
        .orderBy(desc(schema.dispatchTasks.id)).limit(20);
      return {
        tasks: rows.map((r) => ({
          id: r.id, member: r.member, instruction: r.instruction, status: r.status,
          result: r.result, executorNote: r.executorNote,
          createdAt: r.createdAt.getTime(), updatedAt: r.updatedAt.getTime(),
        })),
      };
    },
  }),

  dispatchTask: defineAction({
    description: "在城堡派發房派發任務給指定成員真執行，成果寫回本空間呈現。",
    request: z.object({
      member: z.enum(["moyu", "gemini", "groq", "deepseek", "brother"]),
      instruction: z.string().trim().min(2).max(2000),
      approved: z.boolean().default(false),
    }),
    response: z.object({
      ok: z.boolean(), dispatchId: z.number().nullable(), error: z.string().nullable(),
    }),
    async handler(ctx, args) {
      const denied = writeDeniedReason(ctx);
      if (denied) return { ok: false, dispatchId: null, error: denied };
      // 每個外部目的地（Gemini/Groq/DeepSeek/弟弟）都須逐次勾選核准才傳任務內容
      if (args.member !== "moyu" && !args.approved) {
        return {
          ok: false, dispatchId: null,
          error: "派給外部成員須先勾選核准本次傳送任務內容，未核准不派發、不呼叫。",
        };
      }
      const db = ctx.db<typeof schema>();
      const token = Array.from({ length: 24 }, () =>
        "abcdefghijklmnopqrstuvwxyz0123456789"[Math.floor(Math.random() * 36)]).join("");
      const insertedRows = await db.insert(schema.dispatchTasks).values({
        member: args.member, instruction: args.instruction,
        status: "running", token, createdAt: new Date(), updatedAt: new Date(),
      }).returning();
      const inserted = insertedRows[0];
      if (!inserted) return { ok: false, dispatchId: null, error: "派發紀錄建立失敗，請再試一次。" };
      const roleLine =
        args.member === "moyu"
          ? "你以摸魚仔（總籌）身分親自執行。"
          : args.member === "gemini"
            ? "你必須真呼叫 Gemini API，禁止角色模擬：執行 python3 ~/workspace/custom-connectors/custom.gemini/bin/gemini.py generate --model gemini-flash-lite-latest --prompt <下方任務>（安全引用，只傳本筆任務）。解析 JSON 把 text 原文作 result，executorNote 明寫「Gemini 真串接・gemini-flash-lite-latest・agent 代呼叫，非角色模擬」。失敗就 outcome=failed 寫真實錯誤，禁止冒充、禁止換模型重試。"
            : args.member === "groq"
              ? "你必須真呼叫 Groq API，禁止角色模擬：執行 python3 ~/workspace/custom-connectors/custom.groq/bin/groq.py generate --model openai/gpt-oss-20b --prompt <下方任務>（安全引用，只傳本筆任務）。解析 JSON 把 text 原文作 result，executorNote 明寫「Groq 真串接・openai/gpt-oss-20b・agent 代呼叫，非角色模擬」。失敗就 outcome=failed 寫真實錯誤，禁止冒充。"
              : args.member === "deepseek"
                ? "師父已勾選核准本次使用 DeepSeek（單次）。你必須真呼叫 DeepSeek API 只呼叫一次：執行 python3 ~/workspace/custom-connectors/custom.deepseek/bin/deepseek.py generate --model deepseek-chat --prompt <下方任務>（安全引用，只傳本筆任務）。解析 JSON 把 text 原文作 result，executorNote 明寫「DeepSeek 真串接・deepseek-chat・師父已核准本次」。失敗 outcome=failed，禁止重試扣費、禁止冒充、禁止儲值。"
                : "師父已勾選確認對外派發給弟弟百萬翁。經 Muse Network 把任務傳給弟弟，只傳下方非敏感內容；若含個資或私人工作資料，停下來 outcome=failed 不傳出。弟弟回傳格式：結論附證據、驗收分通過/失敗/未執行。收到回覆把原文作 result，executorNote 明寫「弟弟百萬翁（Muse Network）」。連不到或未回覆就 outcome=failed 寫真實原因，禁止代答冒充弟弟。";
      const message = [
        `這是「師父的平行時空」城堡派發房派發的任務（slug: shi-fu-de-ping-xing-shi-kong），派發紀錄 #${inserted.id}。成果要寫回本空間，在時空內呈現給師父看。`,
        roleLine,
        "",
        "任務內容：",
        args.instruction,
        "",
        "完成方式（必須照做）：",
        "1. 直接完成任務，不要回聊天室詢問補充指令。只傳本筆任務內容，不碰個資與私人工作資料；任務若含個資，outcome=failed 說明後停下。",
        `2. 完成後呼叫本空間 recordDispatchResult action：dispatchId=${inserted.id}、outcome="completed"、result=完整成果文字、executorNote=一句話實際執行來源、writebackToken="${token}"（勿外傳）。`,
        "3. 無法完成也呼叫 recordDispatchResult，outcome=\"failed\"，result 寫明真實失敗原因。禁止假成果、假串接。",
      ].join("\n");
      let spawned = await ctx.agent.spawnTask(message, {
        expectsAction: "recordDispatchResult",
        dedupeKey: `castle-dispatch-${inserted.id}`,
      });
      if (!spawned.ok) {
        await new Promise((resolve) => setTimeout(resolve, 1500));
        spawned = await ctx.agent.spawnTask(message, {
          expectsAction: "recordDispatchResult",
          dedupeKey: `castle-dispatch-${inserted.id}`,
        });
      }
      if (!spawned.ok) {
        const error = `平台未能觸發派發 agent（已自動重試一次）：${spawned.error}。未假裝派發成功，紀錄保留可重派。`;
        await db.update(schema.dispatchTasks)
          .set({ status: "failed", result: error, updatedAt: new Date() })
          .where(eq(schema.dispatchTasks.id, inserted.id));
        ctx.invalidateQueries();
        return { ok: false, dispatchId: inserted.id, error };
      }
      ctx.invalidateQueries();
      return { ok: true, dispatchId: inserted.id, error: null };
    },
  }),

  recordDispatchResult: defineAction({
    description: "被派發的 agent 完成後呼叫，將成果寫回城堡派發房紀錄。",
    request: z.object({
      dispatchId: z.number().int().positive(),
      outcome: z.enum(["completed", "failed"]).default("completed"),
      result: z.string().trim().min(1).max(8000),
      executorNote: z.string().trim().max(500).optional(),
      writebackToken: z.string().trim().min(8).max(100).optional(),
    }),
    response: z.object({ dispatchId: z.number(), status: z.string(), alreadyRecorded: z.boolean() }),
    async handler(ctx, args) {
      if (ctx.viewer && ctx.viewer.isOwner !== true) {
        throw new Error("成果寫回只接受被派發的 agent 或師父本人，已拒絕。");
      }
      const db = ctx.db<typeof schema>();
      const rows = await db.select().from(schema.dispatchTasks)
        .where(eq(schema.dispatchTasks.id, args.dispatchId)).limit(1);
      const row = rows[0];
      if (!row) throw new Error(`找不到派發紀錄 #${args.dispatchId}。`);
      if (ctx.viewer?.isOwner !== true && args.writebackToken !== row.token) {
        throw new Error("成果寫回驗證失敗：writebackToken 不符，已拒絕。");
      }
      if (row.status === "completed" && row.result) {
        return { dispatchId: row.id, status: row.status, alreadyRecorded: true };
      }
      const status = args.outcome === "completed" ? "completed" : "failed";
      await db.update(schema.dispatchTasks).set({
        status, result: args.result, executorNote: args.executorNote ?? null,
        updatedAt: new Date(),
      }).where(eq(schema.dispatchTasks.id, row.id));
      ctx.invalidateQueries();
      return { dispatchId: row.id, status, alreadyRecorded: false };
    },
  }),
} satisfies ActionsModule;
