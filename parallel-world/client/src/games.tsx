// 專屬開發者商標宣告: 温小玉♪(´ε｀ )偷懶一下_yhn
// 七門真產出模組（師父令：節奏喝水等看不懂無用小遊戲全刪除，只留真產出）。
// 生活=生活紀錄、工作=交辦清單、出國=Trip Canvas、存錢=存錢紀錄、
// 健康=身體紀錄（睡眠/步數，喝水類已依師父令刪除）、謝謝=祝福牆（送彈幕）、心靈=心情日記。資料存本機。
import { useEffect, useState } from "react";
import type { DoorDef, DoorKey } from "./island";
import type { JourneyMapApi, JourneyStop, TravelMode } from "./journey";
import { TripCanvasPanel, type TripData } from "./trip";

export interface Reward {
  coins: number; xp: number; festival: number; msg: string; savingsAdd?: number;
}
interface GameProps {
  door: DoorDef;
  stamps?: number;
  savings: number;
  onReward: (door: DoorKey, r: Reward) => void;
  onClose: () => void;
  onBlessing: (text: string) => void;
  journeyMap?: JourneyMapApi;
  journeyStops?: JourneyStop[];
  onJourneyStopsChange?: (stops: JourneyStop[]) => void;
  travelMode?: TravelMode;
  trip?: TripData;
  onTripChange?: (t: TripData) => void;
  toast?: (t: string) => void;
}

export function TickNumber({ value, prefix = "" }: { value: number; prefix?: string }) {
  const [shown, setShown] = useState(value);
  useEffect(() => {
    if (shown === value) return;
    const iv = setInterval(() => {
      setShown((cur) => {
        if (cur === value) { clearInterval(iv); return cur; }
        const diff = value - cur;
        const step = Math.max(1, Math.ceil(Math.abs(diff) / 7)) * Math.sign(diff);
        return Math.abs(step) >= Math.abs(diff) ? value : cur + step;
      });
    }, 45);
    return () => clearInterval(iv);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);
  return <span className="tnum">{prefix}{shown.toLocaleString()}</span>;
}

function vibrate(ms = 12) { try { navigator.vibrate?.(ms); } catch { /* 不支援就略過 */ } }
function loadLocal<T>(key: string, fallback: T): T {
  try { const v = localStorage.getItem(key); return v ? (JSON.parse(v) as T) : fallback; }
  catch { return fallback; }
}
function saveLocal(key: string, value: unknown) {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* 存不到就只記本次 */ }
}

const STORY: Record<DoorKey, string> = {
  life: "記下今天的生活小事，一句就好，存起來慢慢看。",
  work: "交辦清單：寫下要做的事，做完打勾，一件一件清掉。",
  travel: "大阪 Trip Canvas：2027/1/11–15 行程地圖、清單、搭車流程、微縮島，雙城街角也在裡面。",
  save: "存錢紀錄：存一筆記一筆，總額看得見。",
  health: "身體紀錄：記昨晚睡幾小時、今天走幾步，一眼看趨勢。",
  thanks: "祝福牆：寫一句祝福，送上廣場彈幕給全島。",
  mind: "心情日記：選今天的心情，寫一句話留給自己。",
};

export function DoorPanel(props: GameProps) {
  const { door, onClose } = props;
  return (
    <div className={`anim-pop pointer-events-auto mx-auto w-full ${door.key === "travel" ? "max-w-[1020px]" : "max-w-[560px]"} rounded-t-[26px] border border-[var(--border)] bg-[rgba(13,24,40,0.92)] p-4 pb-safe shadow-2xl backdrop-blur-md sm:rounded-[26px]`}>
      <div className="mb-1 flex items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <span className="inline-block h-3.5 w-3.5 rounded-full" style={{ background: door.color }} />
            <h2 className="text-xl font-extrabold text-[var(--text)]">{door.name}・{door.sub}</h2>
          </div>
          <p className="mt-0.5 text-xs text-[var(--dim)]">{door.place}</p>
          <p className="mt-1.5 text-sm leading-snug text-[var(--text)]/90">{STORY[door.key]}</p>
          {(props.stamps ?? 0) >= 1 && (
            <p className="mt-1.5 inline-block rounded-full bg-teal-400/20 px-2.5 py-1 text-[12px] font-extrabold text-teal-100">
              ↺ 熟門熟路・第 {(props.stamps ?? 0) + 1} 次來
            </p>
          )}
        </div>
        <button type="button" aria-label="關閉門內模組" onClick={onClose}
          className="retro-btn shrink-0 rounded-[10px] bg-[#e63946] px-3 py-1.5 text-sm font-extrabold text-white">回目錄</button>
      </div>
      {door.key === "life" && <LifeNotes {...props} />}
      {door.key === "work" && <WorkTodos {...props} />}
      {door.key === "travel" && props.journeyMap && props.trip && (
        <TripCanvasPanel
          initialMode={props.travelMode}
          trip={props.trip}
          onTripChange={props.onTripChange ?? (() => {})}
          toast={props.toast ?? (() => {})}
          journeyMap={props.journeyMap}
          journeyStops={props.journeyStops ?? []}
          onJourneyStopsChange={props.onJourneyStopsChange ?? (() => {})}
          onReward={(r) => props.onReward(door.key, r)}
        />
      )}
      {door.key === "save" && <SaveRecord {...props} />}
      {door.key === "health" && <HealthRecord {...props} />}
      {door.key === "thanks" && <ThanksWall {...props} />}
      {door.key === "mind" && <MindDiary {...props} />}
    </div>
  );
}

function DoneBar({ text, onClaim }: { text: string; onClaim: () => void }) {
  return (
    <div className="anim-pop mt-3 flex items-center justify-between gap-3 rounded-2xl bg-[rgba(255,179,71,0.16)] px-4 py-3">
      <p className="text-sm font-bold text-amber-100">{text}</p>
      <button type="button" aria-label="領取獎勵回島" onClick={onClaim}
        className="retro-btn shrink-0 rounded-[10px] bg-[var(--accent)] px-4 py-2 text-sm font-extrabold text-[var(--on-accent)]">
        領取回島
      </button>
    </div>
  );
}

const inputCls = "min-w-0 flex-1 rounded-[12px] border-[3px] border-black bg-white px-3.5 py-2.5 text-[14.5px] font-bold text-slate-900 shadow-[0_3px_0_#14101f] outline-none placeholder:text-slate-400";
const addBtnCls = "retro-btn shrink-0 rounded-[12px] bg-[#2f9e44] px-4 py-2.5 text-[14px] font-extrabold text-white";

// ---------- 生活門：生活紀錄 ----------
interface Note { id: string; text: string; t: number }
function LifeNotes({ door, onReward }: GameProps) {
  const [notes, setNotes] = useState<Note[]>(() => loadLocal("door-life-notes", []));
  const [draft, setDraft] = useState("");
  const [did, setDid] = useState(false);
  const persist = (next: Note[]) => { setNotes(next); saveLocal("door-life-notes", next); };
  const add = () => {
    if (!draft.trim()) return;
    vibrate(10);
    persist([{ id: `${Date.now()}`, text: draft.trim(), t: Date.now() }, ...notes]);
    setDraft(""); setDid(true);
  };
  return (
    <div className="mt-2">
      <div className="flex gap-2">
        <input aria-label="生活紀錄內容" value={draft} onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter") add(); }}
          placeholder="今天發生什麼好事？" className={inputCls} />
        <button type="button" aria-label="新增生活紀錄" onClick={add} className={addBtnCls}>記下來</button>
      </div>
      {notes.length === 0 ? (
        <p className="mt-3 text-center text-sm font-bold text-white/60">還沒有紀錄，寫第一句吧。</p>
      ) : (
        <ul className="mt-3 space-y-1.5" aria-label="生活紀錄列表">
          {notes.slice(0, 8).map((n) => (
            <li key={n.id} className="flex items-center gap-2 rounded-[12px] border-[2.5px] border-black bg-white px-3 py-2">
              <span className="min-w-0 flex-1 truncate text-[13.5px] font-bold text-slate-800">{n.text}</span>
              <span className="shrink-0 text-[11px] font-bold text-slate-400 tnum">
                {new Date(n.t).toLocaleDateString("zh-TW", { month: "numeric", day: "numeric" })}
              </span>
              <button type="button" aria-label={`刪除生活紀錄 ${n.text}`}
                onClick={() => persist(notes.filter((x) => x.id !== n.id))}
                className="retro-btn shrink-0 rounded-[8px] bg-[#e63946] px-2 py-1 text-[11.5px] font-extrabold text-white">刪</button>
            </li>
          ))}
        </ul>
      )}
      {did && <DoneBar text="生活紀錄存好了！" onClaim={() => onReward(door.key, { coins: 50, xp: 20, festival: 16, msg: "生活紀錄完成，廣場節慶推進！" })} />}
    </div>
  );
}

// ---------- 工作門：交辦清單 ----------
interface Todo { id: string; text: string; done: boolean }
function WorkTodos({ door, onReward }: GameProps) {
  const [todos, setTodos] = useState<Todo[]>(() => loadLocal("door-work-todos", []));
  const [draft, setDraft] = useState("");
  const persist = (next: Todo[]) => { setTodos(next); saveLocal("door-work-todos", next); };
  const add = () => {
    if (!draft.trim()) return;
    vibrate(10);
    persist([{ id: `${Date.now()}`, text: draft.trim(), done: false }, ...todos]);
    setDraft("");
  };
  const doneCount = todos.filter((t) => t.done).length;
  return (
    <div className="mt-2">
      <div className="flex gap-2">
        <input aria-label="交辦事項" value={draft} onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter") add(); }}
          placeholder="要交辦什麼事？" className={inputCls} />
        <button type="button" aria-label="新增交辦事項" onClick={add} className={addBtnCls}>加入清單</button>
      </div>
      <p className="mt-2 text-[12.5px] font-extrabold text-white/75 tnum">
        共 {todos.length} 件・已完成 {doneCount} 件
      </p>
      {todos.length === 0 ? (
        <p className="mt-2 text-center text-sm font-bold text-white/60">清單是空的，準時下班！</p>
      ) : (
        <ul className="mt-2 space-y-1.5" aria-label="交辦清單列表">
          {todos.slice(0, 10).map((t) => (
            <li key={t.id} className="flex items-center gap-2 rounded-[12px] border-[2.5px] border-black bg-white px-3 py-2">
              <input type="checkbox" checked={t.done} aria-label={`完成交辦：${t.text}`}
                onChange={() => persist(todos.map((x) => (x.id === t.id ? { ...x, done: !x.done } : x)))}
                className="h-5 w-5 shrink-0 accent-[#2f9e44]" />
              <span className={`min-w-0 flex-1 truncate text-[13.5px] font-bold ${t.done ? "text-slate-400 line-through" : "text-slate-800"}`}>{t.text}</span>
              <button type="button" aria-label={`刪除交辦 ${t.text}`}
                onClick={() => persist(todos.filter((x) => x.id !== t.id))}
                className="retro-btn shrink-0 rounded-[8px] bg-[#e63946] px-2 py-1 text-[11.5px] font-extrabold text-white">刪</button>
            </li>
          ))}
        </ul>
      )}
      {doneCount > 0 && (
        <DoneBar text={`已完成 ${doneCount} 件交辦！`}
          onClaim={() => onReward(door.key, { coins: 60, xp: 22, festival: 16, msg: "交辦清單推進，廣場節慶推進！" })} />
      )}
    </div>
  );
}

// ---------- 存錢門：存錢紀錄 ----------
function SaveRecord({ door, savings, onReward }: GameProps) {
  const [amount, setAmount] = useState("");
  const [pending, setPending] = useState(0);
  const [error, setError] = useState("");
  const deposit = () => {
    const n = Math.round(Number(amount));
    if (!Number.isFinite(n) || n <= 0) { setError("先填要存的金額（大於 0）。"); vibrate(35); return; }
    vibrate(12);
    setPending(n); setAmount(""); setError("");
  };
  return (
    <div className="mt-2 text-center">
      <p className="text-sm font-bold text-[var(--dim)]">
        已存總額 <b className="text-[22px] text-amber-300"><TickNumber value={savings + pending} prefix="NT$" /></b>
      </p>
      <div className="mx-auto mt-3 flex max-w-[380px] gap-2">
        <input aria-label="存入金額" type="number" min={1} inputMode="numeric" value={amount}
          onChange={(e) => setAmount(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter") deposit(); }}
          placeholder="存多少？例：100" className={`${inputCls} tnum`} />
        <button type="button" aria-label="存入存錢紀錄" onClick={deposit}
          className="retro-btn shrink-0 rounded-[12px] bg-[#ffc93d] px-5 py-2.5 text-[14.5px] font-extrabold text-[#14101f]">🐷 存入</button>
      </div>
      {error && <p role="alert" className="mt-2 text-sm font-bold text-red-300">{error}</p>}
      {pending > 0 && (
        <DoneBar text={`存入 NT$${pending.toLocaleString()}，積少成多！`}
          onClaim={() => onReward(door.key, { coins: 40, xp: 18, festival: 14, savingsAdd: pending, msg: "存錢紀錄完成，廣場節慶推進！" })} />
      )}
    </div>
  );
}

// ---------- 健康門：身體紀錄（睡眠/步數；喝水類已刪除） ----------
interface HealthEntry { id: string; date: string; sleep: number; steps: number; note: string }
function HealthRecord({ door, onReward }: GameProps) {
  const twDate = new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Taipei" });
  const [entries, setEntries] = useState<HealthEntry[]>(() => loadLocal("door-health-record", []));
  const [sleep, setSleep] = useState("");
  const [steps, setSteps] = useState("");
  const [note, setNote] = useState("");
  const [error, setError] = useState("");
  const [did, setDid] = useState(false);
  const persist = (next: HealthEntry[]) => { setEntries(next); saveLocal("door-health-record", next); };
  const add = () => {
    const sl = Number(sleep); const st = Math.round(Number(steps));
    if (!sleep && !steps) { setError("先填睡眠或步數其中一項。"); vibrate(35); return; }
    if (sleep && (!Number.isFinite(sl) || sl < 0 || sl > 24)) { setError("睡眠填 0–24 小時。"); vibrate(35); return; }
    if (steps && (!Number.isFinite(st) || st < 0)) { setError("步數填 0 以上的數字。"); vibrate(35); return; }
    vibrate(10);
    persist([{ id: `${Date.now()}`, date: twDate, sleep: sleep ? sl : 0, steps: steps ? st : 0, note: note.trim() }, ...entries].slice(0, 30));
    setSleep(""); setSteps(""); setNote(""); setError(""); setDid(true);
  };
  return (
    <div className="mt-2">
      <div className="flex flex-wrap gap-2">
        <input aria-label="昨晚睡眠小時" type="number" min={0} max={24} step={0.5} inputMode="decimal" value={sleep}
          onChange={(e) => setSleep(e.target.value)} placeholder="睡幾小時？例：7.5" className={`${inputCls} tnum`} />
        <input aria-label="今日步數" type="number" min={0} inputMode="numeric" value={steps}
          onChange={(e) => setSteps(e.target.value)} placeholder="走幾步？例：6000" className={`${inputCls} tnum`} />
      </div>
      <div className="mt-2 flex gap-2">
        <input aria-label="身體備註" value={note} onChange={(e) => setNote(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter") add(); }}
          placeholder="備註（可留空）例：肩頸有點緊" className={inputCls} />
        <button type="button" aria-label="儲存身體紀錄" onClick={add}
          className="retro-btn shrink-0 rounded-[12px] bg-[#7ed957] px-5 py-2.5 font-extrabold text-[#14301a]">🌿 記下來</button>
      </div>
      {error && <p role="alert" className="mt-2 text-sm font-bold text-red-300">{error}</p>}
      {entries.length === 0 ? (
        <p className="mt-3 text-center text-sm font-bold text-white/60">還沒有紀錄，記第一筆吧。</p>
      ) : (
        <ul className="mt-3 space-y-1.5" aria-label="身體紀錄列表">
          {entries.slice(0, 8).map((e) => (
            <li key={e.id} className="flex items-center gap-2 rounded-[12px] border-[2.5px] border-black bg-white px-3 py-2">
              <span className="shrink-0 text-[11.5px] font-extrabold text-slate-500 tnum">{e.date.slice(5)}</span>
              <span className="min-w-0 flex-1 truncate text-[13.5px] font-bold text-slate-800 tnum">
                {e.sleep ? `😴 ${e.sleep} 小時` : ""}{e.sleep && e.steps ? "・" : ""}{e.steps ? `👣 ${e.steps.toLocaleString()} 步` : ""}
                {e.note ? `・${e.note}` : ""}
              </span>
              <button type="button" aria-label={`刪除身體紀錄 ${e.date}`}
                onClick={() => persist(entries.filter((x) => x.id !== e.id))}
                className="retro-btn shrink-0 rounded-[8px] bg-[#e63946] px-2 py-1 text-[11.5px] font-extrabold text-white">刪</button>
            </li>
          ))}
        </ul>
      )}
      {did && <DoneBar text="身體紀錄存好了！" onClaim={() => onReward(door.key, { coins: 60, xp: 20, festival: 15, msg: "身體紀錄完成，廣場節慶推進！" })} />}
    </div>
  );
}

// ---------- 謝謝門：祝福牆 ----------
const BLESSINGS = ["謝謝有你們", "準時下班", "身體健康", "夜市生意興隆", "大阪順利"];
function ThanksWall({ door, onReward, onBlessing }: GameProps) {
  const [text, setText] = useState(BLESSINGS[0] ?? "謝謝有你們");
  const [sent, setSent] = useState<string[]>(() => loadLocal("door-thanks-wall", []));
  const send = () => {
    if (!text.trim()) return;
    vibrate(14);
    const item = text.trim().slice(0, 24);
    const next = [item, ...sent].slice(0, 12);
    setSent(next); saveLocal("door-thanks-wall", next);
    onBlessing(item);
  };
  return (
    <div className="mt-2">
      <div className="flex flex-wrap gap-1.5">
        {BLESSINGS.map((b) => (
          <button key={b} type="button" aria-label={`祝福範本：${b}`} aria-pressed={text === b} onClick={() => setText(b)}
            className={`retro-btn rounded-full px-3 py-1.5 text-sm font-extrabold ${text === b ? "bg-pink-400 text-pink-950" : "bg-[#232946] text-white"}`}>{b}</button>
        ))}
      </div>
      <div className="mt-2.5 flex gap-2">
        <input aria-label="祝福文字" value={text} maxLength={24} onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter") send(); }} className={inputCls} />
        <button type="button" aria-label="送出祝福到廣場彈幕" onClick={send}
          className="retro-btn shrink-0 rounded-[12px] bg-pink-400 px-5 py-2.5 font-extrabold text-pink-950">🏮 送祝福</button>
      </div>
      {sent.length > 0 && (
        <ul className="mt-3 flex flex-wrap gap-1.5" aria-label="祝福牆">
          {sent.map((s, i) => (
            <li key={`${s}-${i}`} className="retro-chip rounded-full bg-amber-100 px-3 py-1.5 text-[12.5px] font-extrabold text-amber-950">🏮 {s}</li>
          ))}
        </ul>
      )}
      {sent.length > 0 && (
        <DoneBar text="祝福已上廣場彈幕！"
          onClaim={() => onReward(door.key, { coins: 80, xp: 22, festival: 20, msg: "祝福送達全島，廣場節慶推進！" })} />
      )}
    </div>
  );
}

// ---------- 心靈門：心情日記 ----------
interface Diary { id: string; mood: string; text: string; t: number }
const MOODS = ["😊 開心", "😌 平靜", "🥱 想下班", "😤 有點累", "🤩 期待大阪"];
function MindDiary({ door, onReward }: GameProps) {
  const [mood, setMood] = useState(MOODS[0] ?? "😊 開心");
  const [draft, setDraft] = useState("");
  const [entries, setEntries] = useState<Diary[]>(() => loadLocal("door-mind-diary", []));
  const [did, setDid] = useState(false);
  const save = () => {
    vibrate(10);
    const next = [{ id: `${Date.now()}`, mood, text: draft.trim(), t: Date.now() }, ...entries].slice(0, 12);
    setEntries(next); saveLocal("door-mind-diary", next);
    setDraft(""); setDid(true);
  };
  return (
    <div className="mt-2">
      <div className="flex flex-wrap gap-1.5" role="group" aria-label="選擇今天的心情">
        {MOODS.map((m) => (
          <button key={m} type="button" aria-label={`心情：${m}`} aria-pressed={mood === m} onClick={() => setMood(m)}
            className={`retro-btn rounded-full px-3 py-1.5 text-sm font-extrabold ${mood === m ? "bg-violet-300 text-violet-950" : "bg-[#232946] text-white"}`}>{m}</button>
        ))}
      </div>
      <div className="mt-2.5 flex gap-2">
        <input aria-label="心情日記內容" value={draft} onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter") save(); }}
          placeholder="寫一句話給自己（可留空）" className={inputCls} />
        <button type="button" aria-label="儲存心情日記" onClick={save}
          className="retro-btn shrink-0 rounded-[12px] bg-violet-300 px-5 py-2.5 font-extrabold text-violet-950">🍵 存日記</button>
      </div>
      {entries.length > 0 && (
        <ul className="mt-3 space-y-1.5" aria-label="心情日記列表">
          {entries.slice(0, 6).map((e) => (
            <li key={e.id} className="flex items-center gap-2 rounded-[12px] border-[2.5px] border-black bg-white px-3 py-2">
              <span className="shrink-0 text-[13px] font-extrabold text-slate-800">{e.mood}</span>
              <span className="min-w-0 flex-1 truncate text-[13px] font-bold text-slate-600">{e.text || "（只記心情）"}</span>
              <span className="shrink-0 text-[11px] font-bold text-slate-400 tnum">
                {new Date(e.t).toLocaleDateString("zh-TW", { month: "numeric", day: "numeric" })}
              </span>
            </li>
          ))}
        </ul>
      )}
      {did && <DoneBar text="心情日記存好了！" onClaim={() => onReward(door.key, { coins: 60, xp: 20, festival: 15, msg: "心情日記完成，廣場節慶推進！" })} />}
    </div>
  );
}
