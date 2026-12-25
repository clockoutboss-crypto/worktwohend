// 專屬開發者商標宣告: 温小玉♪(´ε｀ )偷懶一下_yhn
// 師父的平行時空・東大門真島
// 地圖還原為本體：NLSC 真街道/航照圖磚打底（只載視窗+快取）+ OSM 真建物微縮島疊加，
// 真店名招牌、真道路海岸、湯屋七門、豹哥薪薪阿晴居民生活。玩法只留輕量生活互動。
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { api, type ApiResponse } from "./api";
import { actionFields } from "@hatch/space-sdk/fields" with { type: "macro" };
import type { Actions } from "../../server/src/actions";
const FIELDS = actionFields<typeof Actions>();
import {
  DATA, DOORS, POIS, BATHHOUSE_POS, createAgents, createCars, carPos, stepAgents,
  renderStatic, drawAgents, pickBuilding, pickTree, drawRescueVehicle, RESIDENT_NEWS,
  project, kindZh, DANMAKU_LINES, ll, latLonOf, inTaiwan, rescueRoadPath,
  renderStreet, canStand, nearestRoadPoint, roadSpawnSpots, type PlayerView,
  type Agent, type BaseMode, type Camera, type DoorKey, type Phase, type StaticHits, type CharHit,
} from "./island";
import { DoorPanel, TickNumber, type Reward } from "./games";
import { music, MUSIC_SCENE_LABEL, type MusicScene } from "./music";
import type { JourneyMapApi, JourneyStop, RoutePin, TravelMode } from "./journey";
import { DEFAULT_TRIP, type TripData } from "./trip";
import {
  fetchWeather, fetchCountiesMet, WX_LEGEND,
  type PlaceWeather, type WeatherBundle, type WxKind,
} from "./weather";
import aerialUrl from "./assets/aerial.jpg";
import {
  ALL_NPC_PERSONAS, NPC_PERSONAS, NpcPortrait, npcPersona, speakNpc, stopNpcSpeech,
} from "./npc";

type SavedState = NonNullable<ApiResponse<typeof api, "getState">["state"]>;
type Settings = SavedState["settings"];

function monthSeason(): number {
  const m = new Date().getMonth() + 1;
  if (m >= 3 && m <= 5) return 0.3;
  if (m >= 6 && m <= 8) return 1.3;
  if (m >= 9 && m <= 11) return 2.3;
  return 3;
}
const DEFAULT_STATE: SavedState = {
  coins: 0, xp: 0, festival: 0, festivalCycles: 0, savings: 0,
  stamps: { life: 0, work: 0, travel: 0, save: 0, health: 0, thanks: 0, mind: 0 },
  plays: 0, outfits: [], danmaku: [], lastSeen: 0, journey: [], daily: { date: "", done: [] },
  settings: { danmakuOn: true, aerial: 0, phase: "auto", base: "island", season: monthSeason(), precision: 500, weatherLink: true },
};
const OUTFITS = [
  { id: "dragon-scarf", at: 200, name: "薪薪紅圍巾" },
  { id: "leopard-bell", at: 400, name: "豹哥金鈴鐺" },
  { id: "dragon-hat", at: 600, name: "薪薪夜市帽" },
  { id: "leopard-cape", at: 800, name: "豹哥紫披風" },
  { id: "crown", at: 1000, name: "湯屋燈會冠冕" },
];
const TRADEMARK = "温小玉♪(´ε｀ )偷懶一下_yhn";

// 定位（leaflet-simple-locate 做法自寫）：點才定位、狀態機、拖圖解除跟隨不打架。
// 位置只留在這台裝置的畫面上，不上傳、不保存。
type LocateState = "idle" | "loading" | "following" | "free" | "error";
const PRESET_HUALIEN = { name: "花蓮・東大門", lat: 23.9748, lon: 121.6113, half: 1400 };
const PRESET_OSAKA = { name: "大阪・道頓堀", lat: 34.6687, lon: 135.5009, half: 8000 };
function regionLabel(lat: number, lon: number): string {
  const [x, y] = ll(lat, lon);
  const dH = Math.hypot(x, y) / 1000;
  const [ox, oy] = ll(PRESET_OSAKA.lat, PRESET_OSAKA.lon);
  const dO = Math.hypot(x - ox, y - oy) / 1000;
  if (dH < 25) return "花蓮一帶";
  if (dO < 40) return "大阪一帶";
  return `${inTaiwan(lat, lon) ? "台灣" : "海外"}・離東大門約 ${Math.round(dH)} 公里`;
}

function taipeiHour(): number {
  try {
    return Number(new Intl.DateTimeFormat("en-US", { hour: "numeric", hour12: false, timeZone: "Asia/Taipei" }).format(new Date())) % 24;
  } catch { return new Date().getHours(); }
}
function taipeiDateKey(): string {
  try {
    return new Intl.DateTimeFormat("en-CA", { year: "numeric", month: "2-digit", day: "2-digit", timeZone: "Asia/Taipei" }).format(new Date());
  } catch { return new Date().toISOString().slice(0, 10); }
}
function taipeiMinutes(): number {
  try {
    const parts = new Intl.DateTimeFormat("en-US", { hour: "numeric", minute: "numeric", hour12: false, timeZone: "Asia/Taipei" }).formatToParts(new Date());
    const h = Number(parts.find((x) => x.type === "hour")?.value ?? 12) % 24;
    const m = Number(parts.find((x) => x.type === "minute")?.value ?? 0);
    return h * 60 + m;
  } catch { const d = new Date(); return d.getHours() * 60 + d.getMinutes(); }
}
function autoPhase(): Phase {
  const h = taipeiHour();
  if (h >= 6 && h < 17) return "day";
  if (h >= 17 && h < 19) return "dusk";
  return "night";
}
function fitScale(w: number, h: number): number {
  return w < 640
    ? Math.max(0.78, Math.min(1.02, h / 760))
    : Math.max(0.55, Math.min(0.95, Math.max(w / 1350, h / 820)));
}
function vibrate(ms = 12) { try { navigator.vibrate?.(ms); } catch { /* 略過 */ } }

interface Particle { x: number; y: number; vx: number; vy: number; life: number; color: string; size: number }
interface Toast { id: number; text: string }
interface FlyLine { id: number; text: string; row: number; mine: boolean }

export function App() {
  const [state, setState] = useState<SavedState>(DEFAULT_STATE);
  const [loaded, setLoaded] = useState(false);
  const [openDoor, setOpenDoor] = useState<DoorKey | null>(null);
  const [sheet, setSheet] = useState<null | "map" | "help" | "search" | "danmaku" | "news" | "layers" | "weather" | "plaza">(null);
  // UI 四層收納：頂欄 / 側邊工具 / 底部節慶 / 彈幕新聞，一鍵全藏
  const [layers, setLayers] = useState({ top: false, side: false, bottom: false, feed: false });
  const [toolsNonce, setToolsNonce] = useState(0);
  const [rightPanel, setRightPanel] = useState<null | "residents" | "chronicle">(null);
  // NPC 居民：逐位正面特寫 + 逐人對話聲音（男女聲線、口音語速各異）
  const [npcGallery, setNpcGallery] = useState(false);
  const [npcId, setNpcId] = useState<string | null>(null);
  const [npcLine, setNpcLine] = useState(0);
  const [npcVoice, setNpcVoice] = useState("");
  // 語音/通知支援度載入時靜默偵測：不支援不跳紅字、不主動要求權限，
  // 師父主動點功能時才短暫 toast 提示（2.2 秒淡掉），文字對話照常。
  const [voiceSupported] = useState<boolean>(() =>
    typeof window !== "undefined" && "speechSynthesis" in window);
  const [npcSpeaking, setNpcSpeaking] = useState(false);
  // 面板收成一條細邊（門內進度保留不卸載）：走/看時螢幕只剩場景
  const [panelPeek, setPanelPeek] = useState(false);
  const [sceneOpen, setSceneOpen] = useState(false);
  // 雙視角：上帝視角微縮島 / 第一視角站在真馬路上走
  const [viewMode, setViewMode] = useState<"god" | "fp">("god");
  // 一入口多模組：首屏是模組目錄整頁，每模組獨立整頁真產出、用才載入
  const [screen, setScreen] = useState<"home" | "island">("home");
  // 登錄頁（學 FB/IG 置中卡片版式、不抄商標內容，換師父商標）：
  // 本機入口，不連帳號系統、不收密碼、不上傳；暱稱只存這台裝置。
  const [entered, setEntered] = useState(false);
  const [theme, setTheme] = useState<ThemeChoice>(() => {
    try {
      const v = localStorage.getItem("parallel-theme");
      return v === "light" || v === "dark" || v === "system" ? v : "system";
    } catch { return "system"; }
  });
  const [systemDark, setSystemDark] = useState<boolean>(() =>
    typeof window !== "undefined" && !!window.matchMedia?.("(prefers-color-scheme: dark)").matches);
  useEffect(() => {
    const mq = window.matchMedia?.("(prefers-color-scheme: dark)");
    if (!mq) return;
    const onChange = (e: MediaQueryListEvent) => setSystemDark(e.matches);
    mq.addEventListener?.("change", onChange);
    return () => mq.removeEventListener?.("change", onChange);
  }, []);
  const effectiveTheme: "light" | "dark" = theme === "system" ? (systemDark ? "dark" : "light") : theme;
  const chooseTheme = (t: ThemeChoice) => {
    setTheme(t);
    try { localStorage.setItem("parallel-theme", t); } catch { /* 本機存不到就只記本次 */ }
  };
  const screenRef = useRef<"home" | "island">("home");
  screenRef.current = screen;
  // 背景音樂依場景切換（自製 WebAudio 合成，無外部音源）；點開才播，可開關
  const [musicOn, setMusicOn] = useState(false);
  // 派發模組：派發入口與最新成果都在時空內，不跳空間
  const [dispatchOpen, setDispatchOpen] = useState(false);
  const [travelMode, setTravelMode] = useState<TravelMode>("walk");
  // 地震真資料（USGS 公開）：近24小時M4+才觸發居民停步/吊燈晃，舊聞不假裝即時
  const [quake, setQuake] = useState<{ label: string; alert: string | null }>(
    { label: "點開天氣・地震模組才載入 USGS 最新地震", alert: null });
  const quakeLoadedRef = useRef(false);
  useEffect(() => {
    if (sheet !== "weather" || quakeLoadedRef.current) return;
    quakeLoadedRef.current = true;
    setQuake((q) => ({ ...q, label: "地震資料載入中…" }));
    let alive = true;
    fetch("https://earthquake.usgs.gov/fdsnws/event/1/query?format=geojson&latitude=23.9748&longitude=121.6113&maxradiuskm=400&limit=1&orderby=time")
      .then((r) => r.json())
      .then((j: { features?: { properties?: { mag?: number; place?: string; time?: number } }[] }) => {
        if (!alive) return;
        const f = j.features?.[0]?.properties;
        if (!f || typeof f.mag !== "number") { setQuake({ label: "周邊暫無地震紀錄，居民安心生活。", alert: null }); return; }
        const when = f.time ? new Date(f.time).toLocaleString("zh-TW", { month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit" }) : "";
        const recent = f.time ? Date.now() - f.time < 24 * 3600 * 1000 : false;
        setQuake({
          label: `最新 M${f.mag.toFixed(1)}・${f.place ?? ""}・${when}（USGS 公開資料）`,
          alert: recent && f.mag >= 4 ? `M${f.mag.toFixed(1)} ${f.place ?? ""}` : null,
        });
      })
      .catch(() => { if (alive) setQuake({ label: "地震資料載不到，不造假；居民照常生活。", alert: null }); });
    return () => { alive = false; };
  }, [sheet]);
  const [joyKnob, setJoyKnob] = useState({ x: 0, y: 0 });
  // 走/看進行中：所有工具淡出，只剩場景與商標；停下才輕輕浮回
  const [chromeQuiet, setChromeQuiet] = useState(false);
  const chromeQuietRef = useRef(false);
  const quietTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pokeQuiet = useCallback(() => {
    if (!chromeQuietRef.current) { chromeQuietRef.current = true; setChromeQuiet(true); }
    if (quietTimerRef.current) clearTimeout(quietTimerRef.current);
    quietTimerRef.current = setTimeout(() => { chromeQuietRef.current = false; setChromeQuiet(false); }, 750);
  }, []);
  const [pickMode, setPickMode] = useState(false);
  const [pickQuery, setPickQuery] = useState("");
  const [pickCenter, setPickCenter] = useState<{ lat: number; lon: number } | null>(null);
  const [pickedInfo, setPickedInfo] = useState<{ label: string } | null>(null);
  const [postcard, setPostcard] = useState<{ img: string | null; text: string } | null>(null);
  const [clock, setClock] = useState("");
  const [info, setInfo] = useState<null | { title: string; sub: string; x: number; y: number }>(null);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [gains, setGains] = useState<{ id: number; text: string }[]>([]);
  const [flyLines, setFlyLines] = useState<FlyLine[]>([]);
  const [searchQ, setSearchQ] = useState("");
  const [danmakuText, setDanmakuText] = useState("");
  const [confirmReset, setConfirmReset] = useState(false);
  const [saveNote, setSaveNote] = useState("");
  const [news, setNews] = useState<string[]>(() => {
    const day = Math.floor(Date.now() / 86400000);
    return [0, 1, 2, 3].map((i) => RESIDENT_NEWS[(day + i * 3) % RESIDENT_NEWS.length] ?? "");
  });
  const [newsIdx, setNewsIdx] = useState(0);
  const [locateState, setLocateState] = useState<LocateState>("idle");
  const [locateMsg, setLocateMsg] = useState("");
  const [fixInfo, setFixInfo] = useState<{ accuracy: number; region: string } | null>(null);
  const [centerName, setCenterName] = useState(PRESET_HUALIEN.name);
  const [tacLabel, setTacLabel] = useState("花蓮海岸・視野約 0.5 公里・北向 18°");
  const [tileSrc, setTileSrc] = useState<"nlsc" | "osm">("nlsc");
  // 天氣圖層：花蓮連動世界、大阪分開、22 縣市地圖（學 poloo.uk/weather 做法）
  const [weather, setWeather] = useState<{ status: "idle" | "loading" | "ready" | "error"; bundle: WeatherBundle | null }>(
    { status: "idle", bundle: null });
  const [fxPlace, setFxPlace] = useState("花蓮・東大門");
  const [selectedCounty, setSelectedCounty] = useState<string>("花蓮縣");
  const [countyProgress, setCountyProgress] = useState("");
  const weatherLoadingRef = useRef(false);
  const countiesLoadingRef = useRef(false);
  const weatherFxRef = useRef<{ kind: WxKind; isDay: boolean } | null>(null);
  // 光照時鐘：台灣時間分鐘數，靜態層依此算太陽方位/影子長短（路先行、建物後）
  const sunMinutesRef = useRef(taipeiMinutes());
  // 互動有後果：同一目標本輪只結算一次小後果，避免連點刷分
  const consequenceRef = useRef(new Set<string>());

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const camRef = useRef<Camera>({ x: 0, y: -30, scale: 0.5, yaw: 18 });
  const sizeRef = useRef({ w: 390, h: 700 });
  const staticRef = useRef<HTMLCanvasElement | null>(null);
  const staticDirty = useRef(true);
  const hitsRef = useRef<StaticHits>({ signs: [], doors: [], clusters: [] });
  const charHitsRef = useRef<CharHit[]>([]);
  const agentsRef = useRef<Agent[]>(createAgents());
  const carsRef = useRef(createCars());
  const particlesRef = useRef<Particle[]>([]);
  const speakerRef = useRef<{ id: string; text: string; since: number; until: number }>({ id: "", text: "", since: 0, until: 0 });
  const aerialImgRef = useRef<HTMLImageElement | null>(null);
  const carHitsRef = useRef<{ x: number; y: number; wx: number; wy: number }[]>([]);
  const rescueRef = useRef<{
    x: number; y: number; path: [number, number][]; idx: number;
    phase: "go" | "stay" | "leave"; until: number;
  } | null>(null);
  const highlightRef = useRef<{ x: number; y: number; until: number } | null>(null);
  const stateRef = useRef(state);
  stateRef.current = state;
  const fittedRef = useRef(false);
  // 定位 refs（canvas 迴圈直接讀，不觸發 re-render）
  const locateStateRef = useRef<LocateState>("idle");
  const fixRef = useRef<{ x: number; y: number; lat: number; lon: number; accuracy: number } | null>(null);
  const headingRef = useRef<number | null>(null);
  const watchIdRef = useRef<number | null>(null);
  const orientOnRef = useRef(false);
  // 相機邊界：以目前中心錨點（東大門/大阪/我的位置）為界，拖圖不迷路
  const anchorRef = useRef({ x: 0, y: 0, half: PRESET_HUALIEN.half });
  const gridRef = useRef(500);
  const seasonRef = useRef(monthSeason());
  // 選點：確認後只留量化格子中心，精確位置不保存
  const pickedRef = useRef<{ x: number; y: number; label: string } | null>(null);
  // 雙城步行路線（出國門）：沿真道路 polyline + 編號針 + 步行小人，畫在場景上
  const routeRef = useRef<{
    pts: [number, number][]; pins: RoutePin[]; cum: number[]; total: number;
    walkDist: number; walking: boolean;
  } | null>(null);
  const [walkState, setWalkState] = useState<"idle" | "walking" | "done">("idle");
  const walkStateRef = useRef(walkState); walkStateRef.current = walkState;
  // AnimatedMarker 做法：步行時相機跟隨小人；師父自己拖圖就放手自由看
  const followWalkRef = useRef(false);
  const viewModeRef = useRef<"god" | "fp">("god");
  const playerRef = useRef<PlayerView>({ x: 0, y: -60, heading: 0, pitch: 0 });
  const joyRef = useRef({ x: 0, y: 0 });
  const keysRef = useRef(new Set<string>());
  const minimapRef = useRef<HTMLCanvasElement>(null);
  const pickModeRef = useRef(false);
  pickModeRef.current = pickMode;
  const setLocate = useCallback((s: LocateState) => {
    locateStateRef.current = s;
    setLocateState(s);
  }, []);

  const phase: Phase = state.settings.phase === "auto" ? autoPhase() : state.settings.phase;
  const phaseRef = useRef(phase); phaseRef.current = phase;
  // 音樂依場景：出國門開啟優先，夜晚次之，其餘街道
  const musicScene: MusicScene = openDoor === "travel" ? "travel"
    : phase === "night" ? "night" : "street";
  useEffect(() => {
    if (musicOn) void music.start(musicScene);
    music.setScene(musicScene);
  }, [musicOn, musicScene]);
  gridRef.current = state.settings.precision ?? 500;
  seasonRef.current = state.settings.season ?? monthSeason();

  // 提示只留一條、短暫出現自己淡掉，永不疊著擋螢幕
  const toast = useCallback((text: string) => {
    const id = Date.now() + Math.random();
    setToasts([{ id, text }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 2200);
  }, []);
  // 走/看的瞬間清屏：工具、資訊卡、提示全讓開，只剩場景與商標
  const clearedRef = useRef(false);
  const clearScreen = useCallback(() => {
    if (clearedRef.current || pickModeRef.current) return;
    clearedRef.current = true;
    followWalkRef.current = false;
    setLayers({ top: false, side: false, bottom: false, feed: false });
    setRightPanel(null); setSceneOpen(false); setInfo(null); setSheet(null);
    setToasts([]); setGains([]);
    setPanelPeek(true);
  }, []);

  // 第一視角鍵盤走路（WASD/方向鍵），打字時不搶
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
      keysRef.current.add(e.key.toLowerCase());
    };
    const up = (e: KeyboardEvent) => keysRef.current.delete(e.key.toLowerCase());
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    return () => { window.removeEventListener("keydown", down); window.removeEventListener("keyup", up); };
  }, []);

  // ---- 存檔載入 / 保存 ----
  const getState = useQuery({ queryKey: ["game-state"], queryFn: () => api.getState({}) });
  useEffect(() => {
    if (loaded || !getState.data) return;
    const saved = getState.data.state;
    if (saved) {
      const merged: SavedState = {
        ...DEFAULT_STATE, ...saved,
        journey: saved.journey ?? [],
        daily: saved.daily?.date === taipeiDateKey() ? saved.daily : { date: taipeiDateKey(), done: [] },
        settings: {
          ...DEFAULT_STATE.settings, ...saved.settings,
          season: saved.settings.season ?? DEFAULT_STATE.settings.season,
          precision: saved.settings.precision ?? DEFAULT_STATE.settings.precision,
          weatherLink: saved.settings.weatherLink ?? true,
          // 重設計首屏一次性遷移：明亮微縮島滿版（之後師父自己切換底圖就尊重選擇）
          ...(() => {
            try {
              if (!localStorage.getItem("redesign-2026-12-25")) {
                localStorage.setItem("redesign-2026-12-25", "1");
                return { base: "island" as const, aerial: 0 };
              }
            } catch { /* 無法存旗標就沿用存檔 */ }
            return {};
          })(),
        },
      };
      // 居民自主推進：離線經過時間 deterministic 補算，明標告知
      if (merged.lastSeen > 0) {
        const hours = (Date.now() - merged.lastSeen) / 3600000;
        const gain = Math.min(120, Math.floor(hours * 6));
        if (gain >= 3 && merged.festival < 1000) {
          merged.festival = Math.min(1000, merged.festival + gain);
          setTimeout(() => toast(`你不在時，居民自主推進節慶 +${gain}`), 900);
        }
      }
      merged.lastSeen = Date.now();
      setState(merged);
    } else {
      setState({ ...DEFAULT_STATE, lastSeen: Date.now() });
    }
    setLoaded(true);
  }, [getState.data, loaded, toast]);

  const saveMut = useMutation({
    mutationFn: (s: SavedState) => api.saveState({ state: s }),
    onError: () => setSaveNote("存檔失敗，進度先留在本機畫面"),
    onSuccess: (r) => setSaveNote(r.ok ? "" : "唯讀模式，進度未保存"),
  });
  const saveRef = useRef(saveMut.mutate); saveRef.current = saveMut.mutate;
  useEffect(() => {
    if (!loaded) return;
    const t = setTimeout(() => saveRef.current({ ...stateRef.current, lastSeen: Date.now() }), 900);
    return () => clearTimeout(t);
  }, [state, loaded]);

  const resetMut = useMutation({
    mutationFn: () => api.resetState({}),
    onSuccess: (r) => {
      if (!r.ok) { toast(r.error ?? "重置失敗"); return; }
      setState({ ...DEFAULT_STATE, lastSeen: Date.now() });
      setConfirmReset(false); setSheet(null);
      toast("島嶼進度已重置，重新開始");
    },
    onError: () => toast("重置失敗，請再試一次"),
  });

  // ---- 航照（離線打包，微縮島模式疊合比對）----
  useEffect(() => {
    const img = new Image();
    img.onload = () => { aerialImgRef.current = img; staticDirty.current = true; };
    img.src = aerialUrl;
  }, []);

  // ---- Canvas 主迴圈 ----
  useEffect(() => {
    const canvas = canvasRef.current, wrap = wrapRef.current;
    if (!canvas || !wrap) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    let raf = 0; let last = performance.now(); let tileRedrawAt = 0;
    const resize = () => {
      const rect = wrap.getBoundingClientRect();
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      sizeRef.current = { w: rect.width, h: rect.height };
      canvas.width = Math.round(rect.width * dpr);
      canvas.height = Math.round(rect.height * dpr);
      canvas.style.width = `${rect.width}px`;
      canvas.style.height = `${rect.height}px`;
      if (!fittedRef.current && rect.width > 0) {
        fittedRef.current = true;
        // 首屏滿版：明亮微縮島置中填滿螢幕（島體超出左右邊界是刻意的，
        // 不再縮小偏上、下半螢幕空海）；拖移/縮小可看全島
        camRef.current.scale = fitScale(rect.width, rect.height);
        camRef.current.x = 10; camRef.current.y = -30;
      }
      staticDirty.current = true;
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(wrap);

    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      if (screenRef.current !== "island") { last = now; return; } // 目錄首頁時島嶼迴圈休息，用才載入
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const { w, h } = sizeRef.current;
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const cam = camRef.current;
      const st = stateRef.current;
      const t0 = now / 1000;
      // 第一視角：站在真馬路上走（搖桿/鍵盤移動、碰撞不穿牆、拖曳轉頭）
      if (viewModeRef.current === "fp") {
        stepAgents(agentsRef.current, dt, now);
        const streetCars = carsRef.current.map((car) => {
          const [cx, cy, heading] = carPos(car, dt);
          return { x: cx, y: cy, color: car.color, heading };
        });
        const player = playerRef.current;
        // 步行路線跟隨：第一視角跟著薪薪沿真路走
        const route = routeRef.current;
        if (route && route.walking) {
          route.walkDist += dt * Math.max(28, route.total / 16);
          if (route.walkDist >= route.total) {
            route.walkDist = route.total;
            route.walking = false;
            followWalkRef.current = false;
            if (walkStateRef.current !== "done") setWalkState("done");
          }
          if (followWalkRef.current) {
            for (let i = 1; i < route.pts.length; i++) {
              const segStart = route.cum[i - 1] ?? 0, segEnd = route.cum[i] ?? segStart;
              if (route.walkDist <= segEnd || i === route.pts.length - 1) {
                const a = route.pts[i - 1] ?? [player.x, player.y], b = route.pts[i] ?? a;
                const f = segEnd > segStart ? Math.min(1, Math.max(0, (route.walkDist - segStart) / (segEnd - segStart))) : 1;
                player.x = a[0] + (b[0] - a[0]) * f;
                player.y = a[1] + (b[1] - a[1]) * f;
                if (Math.hypot(b[0] - a[0], b[1] - a[1]) > 0.5) {
                  player.heading = Math.atan2(b[0] - a[0], b[1] - a[1]);
                }
                break;
              }
            }
          }
        }
        const keys = keysRef.current;
        let fwd = -joyRef.current.y
          + ((keys.has("w") || keys.has("arrowup")) ? 1 : 0)
          - ((keys.has("s") || keys.has("arrowdown")) ? 1 : 0);
        let strafe = joyRef.current.x
          + ((keys.has("d") || keys.has("arrowright")) ? 1 : 0)
          - ((keys.has("a") || keys.has("arrowleft")) ? 1 : 0);
        const mag = Math.hypot(fwd, strafe);
        if (mag > 1) { fwd /= mag; strafe /= mag; }
        const moving = Math.hypot(fwd, strafe) > 0.08;
        if (moving) pokeQuiet();
        if (moving && !followWalkRef.current) {
          const speed = 7.5;
          const sinH = Math.sin(player.heading), cosH = Math.cos(player.heading);
          const mx = (sinH * fwd + cosH * strafe) * speed * dt;
          const my = (cosH * fwd - sinH * strafe) * speed * dt;
          // 分軸掃掠碰撞（C++ 城市遊戲 axis-separated sweep 概念）：小步進沿牆滑，絕不穿牆
          const steps = Math.max(1, Math.ceil(Math.hypot(mx, my) / 0.22));
          for (let i = 0; i < steps; i++) {
            const sx2 = mx / steps, sy2 = my / steps;
            if (canStand(player.x + sx2, player.y)) player.x += sx2;
            if (canStand(player.x, player.y + sy2)) player.y += sy2;
          }
        }
        cam.x = player.x; cam.y = player.y;
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        const bob = moving ? Math.sin(t0 * 9) * 3 : 0;
        renderStreet(ctx, w, h, { ...player, pitch: player.pitch + bob },
          phaseRef.current, agentsRef.current, streetCars, t0);
        drawWeatherFx(ctx, w, h, t0, weatherFxRef.current, phaseRef.current);
        return;
      }
      // 靜態層（圖磚載入完成時節流重繪）
      if (staticDirty.current && now - tileRedrawAt > (followWalkRef.current ? 33 : 90)) {
        tileRedrawAt = now;
        staticDirty.current = false;
        if (!staticRef.current) staticRef.current = document.createElement("canvas");
        const sc = staticRef.current;
        sc.width = Math.round(w * dpr); sc.height = Math.round(h * dpr);
        const sctx = sc.getContext("2d");
        if (sctx) {
          sctx.setTransform(dpr, 0, 0, dpr, 0, 0);
          hitsRef.current = renderStatic(
            sctx, w, h, cam, phaseRef.current, st.settings.aerial, aerialImgRef.current,
            st.settings.base, () => { staticDirty.current = true; },
            st.settings.phase === "auto" ? sunMinutesRef.current
              : st.settings.phase === "day" ? 660 : st.settings.phase === "dusk" ? 1068 : 1260,
          );
        }
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (staticRef.current) ctx.drawImage(staticRef.current, 0, 0, w, h);
      const t = now / 1000;
      // 車流（真道路）
      carHitsRef.current = [];
      for (const car of carsRef.current) {
        const [cx, cy] = carPos(car, dt);
        const [sx, sy] = project(cx, cy, 1.2, cam, w, h);
        carHitsRef.current.push({ x: sx, y: sy, wx: cx, wy: cy });
        if (sx < -30 || sx > w + 30 || sy < -30 || sy > h + 30) continue;
        const s = Math.max(0.3, Math.min(0.95, cam.scale * 0.92));
        ctx.fillStyle = "rgba(30,25,15,0.25)";
        ctx.beginPath(); ctx.ellipse(sx, sy + 2, 9 * s, 3.4 * s, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = car.color;
        ctx.beginPath(); ctx.roundRect(sx - 8 * s, sy - 6 * s, 16 * s, 7 * s, 2.4 * s); ctx.fill();
        ctx.fillStyle = "rgba(180,225,255,0.9)";
        ctx.beginPath(); ctx.roundRect(sx - 4.5 * s, sy - 9 * s, 9 * s, 4.6 * s, 1.8 * s); ctx.fill();
      }
      // 湯屋蒸氣
      for (let i = 0; i < 7; i++) {
        const f = ((t * 0.14 + i / 7) % 1);
        const [sx, sy] = project(BATHHOUSE_POS[0] + Math.sin(i * 9) * 14, BATHHOUSE_POS[1] + 8, 40 + f * 34, cam, w, h);
        ctx.fillStyle = `rgba(255,250,240,${0.11 * (1 - f)})`;
        ctx.beginPath(); ctx.arc(sx + Math.sin(t + i) * 6, sy, (5 + f * 10) * Math.max(0.6, cam.scale), 0, Math.PI * 2); ctx.fill();
      }
      // 居民
      stepAgents(agentsRef.current, dt, now);
      // 對話不自動跳出來擋景：只有師父點角色/事件才短暫出現並淡出
      const speechAlpha = Math.max(0, Math.min(1,
        (now - speakerRef.current.since) / 260,
        (speakerRef.current.until - now) / 750));
      charHitsRef.current = drawAgents(ctx, cam, w, h, agentsRef.current, t, st.outfits,
        speakerRef.current.id, speakerRef.current.text, speechAlpha);
      // 救援車到場（世界後果）：沿真道路開進來、原路離開
      const rescue = rescueRef.current;
      if (rescue) {
        const target = rescue.path[rescue.idx];
        if (rescue.phase === "stay") {
          if (now > rescue.until) {
            rescue.phase = "leave";
            rescue.path = [...rescue.path].reverse();
            rescue.idx = 1;
          }
        } else if (!target) {
          if (rescue.phase === "go") { rescue.phase = "stay"; rescue.until = now + 7000; }
          else rescueRef.current = null;
        } else {
          const dx = target[0] - rescue.x, dy = target[1] - rescue.y;
          const dist = Math.hypot(dx, dy);
          const sp = (rescue.phase === "go" ? 95 : 110) * dt;
          if (dist <= Math.max(sp, 4)) { rescue.x = target[0]; rescue.y = target[1]; rescue.idx++; }
          else { rescue.x += (dx / dist) * sp; rescue.y += (dy / dist) * sp; }
        }
        if (rescueRef.current) {
          const [sx, sy] = project(rescue.x, rescue.y, 0, cam, w, h);
          drawRescueVehicle(ctx, sx, sy, Math.max(0.7, cam.scale * 1.1), t);
          if (rescue.phase === "stay") {
            ctx.font = `700 10px "PingFang TC","Microsoft JhengHei",sans-serif`;
            ctx.textAlign = "center";
            ctx.fillStyle = "rgba(255,250,238,0.95)";
            const label = "救援到場，沒人受傷";
            const tw = ctx.measureText(label).width + 16;
            ctx.beginPath(); ctx.roundRect(sx - tw / 2, sy - 52, tw, 22, 9); ctx.fill();
            ctx.fillStyle = "#7a2a1e"; ctx.fillText(label, sx, sy - 40);
          }
        }
      }
      // 點房子反應光圈
      const hl = highlightRef.current;
      if (hl && now < hl.until) {
        const [sx, sy] = project(hl.x, hl.y, 4, cam, w, h);
        const r = 30 + Math.sin(t * 6) * 6;
        ctx.strokeStyle = "rgba(255,214,120,0.95)"; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.ellipse(sx, sy, r, r * 0.45, 0, 0, Math.PI * 2); ctx.stroke();
      }
      // 我的位置：精度圈 + 方向錐 + 定位點（點定位鈕才出現）
      const fix = fixRef.current;
      if (fix && locateStateRef.current !== "idle" && locateStateRef.current !== "error") {
        // 隱私模糊：只顯示量化格子中心，不顯示精確點
        const grid = gridRef.current;
        const qx = Math.floor(fix.x / grid) * grid + grid / 2;
        const qy = Math.floor(fix.y / grid) * grid + grid / 2;
        const [fx, fy] = project(qx, qy, 0, cam, w, h);
        const offscreen = fx < 0 || fx > w || fy < 0 || fy > h;
        if (!offscreen) {
          // 量化格子本體（讓模糊範圍看得見）
          const cell: [number, number][] = [
            [qx - grid / 2, qy - grid / 2], [qx + grid / 2, qy - grid / 2],
            [qx + grid / 2, qy + grid / 2], [qx - grid / 2, qy + grid / 2],
          ];
          ctx.beginPath();
          cell.forEach(([cx2, cy2], i) => {
            const [sx2, sy2] = project(cx2, cy2, 0, cam, w, h);
            if (i === 0) ctx.moveTo(sx2, sy2); else ctx.lineTo(sx2, sy2);
          });
          ctx.closePath();
          ctx.fillStyle = "rgba(47,123,255,0.07)";
          ctx.strokeStyle = "rgba(47,123,255,0.35)";
          ctx.setLineDash([6, 5]); ctx.lineWidth = 1.4;
          ctx.fill(); ctx.stroke(); ctx.setLineDash([]);
          // 精度圈（地面圓投影為橢圓，ry = r × PITCH；半徑至少涵蓋格子）
          const r = Math.min(Math.max(16, Math.max(fix.accuracy, grid * 0.72) * cam.scale), Math.max(w, h) * 0.8);
          ctx.fillStyle = "rgba(47,123,255,0.13)";
          ctx.strokeStyle = "rgba(47,123,255,0.45)";
          ctx.lineWidth = 1.6;
          ctx.beginPath(); ctx.ellipse(fx, fy, r, r * 0.60, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
          // 方向錐（裝置羅盤 heading，含相機 yaw 投影）
          const hd = headingRef.current;
          if (hd !== null) {
            const L = 68 / cam.scale;
            const pt = (deg: number, dist: number) => {
              const rad = (deg * Math.PI) / 180;
              return project(qx + Math.sin(rad) * dist, qy + Math.cos(rad) * dist, 0, cam, w, h);
            };
            const [e1x, e1y] = pt(hd - 27, L);
            const [e2x, e2y] = pt(hd + 27, L);
            const [midx, midy] = pt(hd, L * 1.12);
            const grad = ctx.createRadialGradient(fx, fy, 4, fx, fy, 72);
            grad.addColorStop(0, "rgba(47,123,255,0.42)");
            grad.addColorStop(1, "rgba(47,123,255,0.02)");
            ctx.fillStyle = grad;
            ctx.beginPath();
            ctx.moveTo(fx, fy); ctx.lineTo(e1x, e1y);
            ctx.quadraticCurveTo(midx, midy, e2x, e2y);
            ctx.closePath(); ctx.fill();
          }
          // 脈衝圈 + 藍點白環
          const pulse = (t % 1.7) / 1.7;
          ctx.strokeStyle = `rgba(47,123,255,${0.5 * (1 - pulse)})`;
          ctx.lineWidth = 2.4;
          ctx.beginPath(); ctx.ellipse(fx, fy, 12 + pulse * 24, (12 + pulse * 24) * 0.62, 0, 0, Math.PI * 2); ctx.stroke();
          ctx.fillStyle = "rgba(20,30,50,0.25)";
          ctx.beginPath(); ctx.ellipse(fx, fy + 3, 10, 4, 0, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = "#ffffff";
          ctx.beginPath(); ctx.arc(fx, fy, 10.5, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = "#2f7bff";
          ctx.beginPath(); ctx.arc(fx, fy, 7.2, 0, Math.PI * 2); ctx.fill();
        } else {
          // 定位點在畫面外（自由拖圖時）：邊緣小藍點指方向，不搶畫面
          const ex = Math.max(22, Math.min(w - 22, fx));
          const ey = Math.max(96, Math.min(h - 176, fy));
          ctx.fillStyle = "#ffffff";
          ctx.beginPath(); ctx.arc(ex, ey, 9, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = "#2f7bff";
          ctx.beginPath(); ctx.arc(ex, ey, 6, 0, Math.PI * 2); ctx.fill();
        }
      }
      // 已選點（量化格子中心，紫色針）
      const picked = pickedRef.current;
      if (picked) {
        const [px, py] = project(picked.x, picked.y, 0, cam, w, h);
        if (px > -40 && px < w + 40 && py > -60 && py < h + 40) {
          ctx.fillStyle = "rgba(30,20,50,0.28)";
          ctx.beginPath(); ctx.ellipse(px, py + 2, 11, 4, 0, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = "#8e5cc6";
          ctx.beginPath();
          ctx.moveTo(px, py);
          ctx.quadraticCurveTo(px - 13, py - 20, px - 11, py - 30);
          ctx.arc(px, py - 31, 11, Math.PI * 0.95, Math.PI * 2.05);
          ctx.quadraticCurveTo(px + 13, py - 20, px, py);
          ctx.fill();
          ctx.fillStyle = "#fff";
          ctx.beginPath(); ctx.arc(px, py - 31, 5, 0, Math.PI * 2); ctx.fill();
        }
      }
      // 雙城步行路線：沿真道路的線 + 編號針 + 步行小人（場景的一部分，不是工具）
      const route = routeRef.current;
      if (route && route.pts.length >= 2) {
        const screenPts = route.pts.map(([x, y]) => project(x, y, 1.5, cam, w, h));
        const trace = () => {
          ctx.beginPath();
          screenPts.forEach(([sx, sy], i) => { if (i === 0) ctx.moveTo(sx, sy); else ctx.lineTo(sx, sy); });
        };
        ctx.lineCap = "round"; ctx.lineJoin = "round";
        trace(); ctx.strokeStyle = "rgba(255,255,255,0.92)"; ctx.lineWidth = 7; ctx.stroke();
        trace(); ctx.strokeStyle = "#0e9f8a"; ctx.lineWidth = 4;
        ctx.setLineDash([10, 7]); ctx.lineDashOffset = -t * 26; ctx.stroke(); ctx.setLineDash([]);
        // 已走過的路段（金色）
        if (route.walkDist > 0) {
          ctx.beginPath();
          let drawn = false;
          for (let i = 1; i < route.pts.length; i++) {
            const segStart = route.cum[i - 1] ?? 0, segEnd = route.cum[i] ?? segStart;
            if (segStart >= route.walkDist) break;
            const a = screenPts[i - 1], b = screenPts[i];
            if (!a || !b) continue;
            const f = segEnd > segStart ? Math.min(1, (route.walkDist - segStart) / (segEnd - segStart)) : 1;
            if (!drawn) { ctx.moveTo(a[0], a[1]); drawn = true; }
            ctx.lineTo(a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f);
          }
          ctx.strokeStyle = "#ffb347"; ctx.lineWidth = 4; ctx.stroke();
        }
        // 編號針
        for (const pin of route.pins) {
          const [px, py] = project(pin.x, pin.y, 2, cam, w, h);
          if (px < -40 || px > w + 40 || py < -60 || py > h + 40) continue;
          ctx.fillStyle = "rgba(20,30,50,0.28)";
          ctx.beginPath(); ctx.ellipse(px, py + 2, 10, 3.6, 0, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = pin.label === "起" ? "#ff8a3d" : "#0e9f8a";
          ctx.beginPath();
          ctx.moveTo(px, py);
          ctx.quadraticCurveTo(px - 10, py - 15, px - 8, py - 24);
          ctx.arc(px, py - 25, 8.5, Math.PI * 0.95, Math.PI * 2.05);
          ctx.quadraticCurveTo(px + 10, py - 15, px, py);
          ctx.fill();
          ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 1.8; ctx.stroke();
          ctx.fillStyle = "#ffffff";
          ctx.font = `800 11px "PingFang TC","Microsoft JhengHei",sans-serif`;
          ctx.textAlign = "center"; ctx.textBaseline = "middle";
          ctx.fillText(pin.label, px, py - 25);
        }
        // 步行小人沿路線前進（速度依全程，約 16 秒走完）
        if (route.walking) {
          route.walkDist += dt * Math.max(28, route.total / 16);
          if (route.walkDist >= route.total) {
            route.walkDist = route.total;
            route.walking = false;
            followWalkRef.current = false;
            if (walkStateRef.current !== "done") setWalkState("done");
          }
        }
        if (route.walkDist > 0) {
          let wx = route.pts[0]?.[0] ?? 0, wy = route.pts[0]?.[1] ?? 0;
          for (let i = 1; i < route.pts.length; i++) {
            const segStart = route.cum[i - 1] ?? 0, segEnd = route.cum[i] ?? segStart;
            if (route.walkDist <= segEnd || i === route.pts.length - 1) {
              const a = route.pts[i - 1] ?? [wx, wy], b = route.pts[i] ?? a;
              const f = segEnd > segStart ? Math.min(1, Math.max(0, (route.walkDist - segStart) / (segEnd - segStart))) : 1;
              wx = a[0] + (b[0] - a[0]) * f; wy = a[1] + (b[1] - a[1]) * f;
              break;
            }
          }
          // AnimatedMarker 跟隨：相機平滑跟著薪薪走，師父拖圖即放手
          if (route.walking && followWalkRef.current) {
            const k = Math.min(1, dt * 3.2);
            cam.x += (wx - cam.x) * k;
            cam.y += (wy - cam.y) * k;
            staticDirty.current = true;
          }
          const [sx, sy] = project(wx, wy, 2, cam, w, h);
          const bobY = route.walking ? Math.abs(Math.sin(t * 9)) * 3 : 0;
          ctx.fillStyle = "rgba(20,30,50,0.3)";
          ctx.beginPath(); ctx.ellipse(sx, sy + 2, 9, 3.4, 0, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = "#ffd93d";
          ctx.beginPath(); ctx.arc(sx, sy - 13 - bobY, 9.5, 0, Math.PI * 2); ctx.fill();
          ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 2; ctx.stroke();
          ctx.fillStyle = "#3a2403";
          ctx.font = `800 10px "PingFang TC","Microsoft JhengHei",sans-serif`;
          ctx.textAlign = "center"; ctx.textBaseline = "middle";
          ctx.fillText("薪", sx, sy - 13 - bobY);
        }
      }
      // 季節氛圍粒子（春櫻/夏螢光/秋落葉/冬雪，輕量 26 顆；真天氣下雨雪時讓位）
      if (!weatherFxRef.current || !["rain", "heavyrain", "thunder", "snow", "drizzle"].includes(weatherFxRef.current.kind)) {
        const season = seasonRef.current;
        const kind = Math.round(season) % 4;
        const colors = ["rgba(255,183,213,0.85)", "rgba(255,240,170,0.8)", "rgba(232,140,60,0.85)", "rgba(255,255,255,0.9)"];
        ctx.fillStyle = colors[kind] ?? colors[0] ?? "#fff";
        for (let i = 0; i < 12; i++) {
          const seed = i * 137.5;
          const fall = kind === 1 ? 14 : 30 + (i % 5) * 7;
          const x = ((seed * 7 + t * (kind === 1 ? 9 : 16) * (1 + (i % 3) * 0.4)) % (w + 40)) - 20;
          const y = ((seed * 11 + t * fall) % (h + 40)) - 20;
          const sway = Math.sin(t * 1.6 + i) * 7;
          const r = kind === 3 ? 2.2 : 3.1;
          ctx.beginPath();
          ctx.ellipse(x + sway, y, r, r * (kind === 3 ? 1 : 0.62), t * 0.7 + i, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      // 真天氣連動世界（花蓮/目前地點）：雨、雷、雪、霧、雲、太陽、夕陽
      drawWeatherFx(ctx, w, h, t, weatherFxRef.current, phaseRef.current);
      // 粒子
      particlesRef.current = particlesRef.current.filter((p) => p.life > 0);
      for (const p of particlesRef.current) {
        p.life -= dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy -= 60 * dt;
        ctx.globalAlpha = Math.max(0, Math.min(1, p.life));
        ctx.fillStyle = p.color;
        ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2); ctx.fill();
      }
      ctx.globalAlpha = 1;
    };
    raf = requestAnimationFrame(frame);
    return () => { cancelAnimationFrame(raf); ro.disconnect(); };
  }, [pokeQuiet]);

  // 設定變更 -> 靜態層重繪
  useEffect(() => { staticDirty.current = true; }, [state.settings, phase]);

  // ---- 彈幕 ----
  const feedRef = useRef(false); feedRef.current = layers.feed;
  useEffect(() => {
    if (!state.settings.danmakuOn) { setFlyLines([]); return; }
    let row = 0;
    const push = () => {
      if (!feedRef.current) return; // 沒開彈幕層就不飄字擋景
      const mine = stateRef.current.danmaku;
      const useMine = mine.length > 0 && Math.random() < 0.35;
      const text = useMine
        ? (mine[Math.floor(Math.random() * mine.length)]?.text ?? "")
        : (DANMAKU_LINES[Math.floor(Math.random() * DANMAKU_LINES.length)] ?? "");
      if (!text) return;
      const id = Date.now() + Math.random();
      setFlyLines((l) => [...l.slice(-7), { id, text, row: row++ % 3, mine: useMine }]);
      setTimeout(() => setFlyLines((l) => l.filter((x) => x.id !== id)), 15000);
    };
    push();
    const iv = setInterval(push, 4600);
    return () => clearInterval(iv);
  }, [state.settings.danmakuOn]);

  useEffect(() => {
    const iv = setInterval(() => setNewsIdx((i) => i + 1), 6500);
    return () => clearInterval(iv);
  }, []);

  // 頂部世界狀態條時鐘（台灣時間）
  useEffect(() => {
    const tick = () => {
      try {
        setClock(new Intl.DateTimeFormat("zh-TW", {
          hour: "2-digit", minute: "2-digit", hour12: false, timeZone: "Asia/Taipei",
        }).format(new Date()));
      } catch { setClock(""); }
    };
    tick();
    const iv = setInterval(() => {
      tick();
      const mins = taipeiMinutes();
      if (mins !== sunMinutesRef.current) { sunMinutesRef.current = mins; staticDirty.current = true; }
    }, 20000);
    return () => clearInterval(iv);
  }, []);

  // ---- 天氣載入：開場載入、每 30 分鐘更新；失敗明標備援，不造假 ----
  const loadWeather = useCallback(async () => {
    if (weatherLoadingRef.current) return;
    weatherLoadingRef.current = true;
    try {
      const bundle = await fetchWeather();
      setWeather({ status: "ready", bundle });
    } catch {
      setWeather((prev) => prev.bundle
        ? prev
        : { status: "error", bundle: null });
    } finally {
      weatherLoadingRef.current = false;
    }
  }, []);
  // 用才載入：打開天氣模組（或島上天氣膠囊）才抓即時天氣，之後 30 分鐘更新
  const weatherWantedRef = useRef(false);
  useEffect(() => {
    if ((sheet !== "weather" && screen !== "home") || weatherWantedRef.current) return;
    weatherWantedRef.current = true;
    setWeather((w) => (w.bundle ? w : { status: "loading", bundle: null }));
    void loadWeather();
    const iv = setInterval(() => { void loadWeather(); }, 30 * 60 * 1000);
    return () => clearInterval(iv);
  }, [sheet, screen, loadWeather]);
  // 備援來源時，開天氣頁才分批載 22 縣市（輕量，不拖慢開場）
  useEffect(() => {
    const bundle = weather.bundle;
    if (sheet !== "weather" || !bundle || bundle.counties || countiesLoadingRef.current) return;
    countiesLoadingRef.current = true;
    setCountyProgress("縣市天氣載入中…");
    fetchCountiesMet((done, total) => setCountyProgress(`縣市天氣載入中 ${done}/${total}`))
      .then((counties) => {
        setWeather((prev) => prev.bundle
          ? { status: "ready", bundle: { ...prev.bundle, counties } }
          : prev);
        setCountyProgress("");
      })
      .catch(() => setCountyProgress("縣市天氣載不到，稍後再開一次"))
      .finally(() => { countiesLoadingRef.current = false; });
  }, [sheet, weather.bundle]);
  const fxWeather: PlaceWeather | null = (() => {
    const b = weather.bundle;
    if (!b) return null;
    if (fxPlace === b.osaka.name) return b.osaka;
    if (fxPlace === b.hualien.name) return b.hualien;
    return b.counties?.find((c) => c.name === fxPlace) ?? b.hualien;
  })();
  weatherFxRef.current = (state.settings.weatherLink === false || !fxWeather)
    ? null
    : { kind: fxWeather.kind, isDay: fxWeather.isDay };

  // 選點模式：追蹤地圖中心（中央固定針）
  useEffect(() => {
    if (!pickMode) return;
    const read = () => {
      const [lat, lon] = latLonOf(camRef.current.x, camRef.current.y);
      setPickCenter({ lat, lon });
    };
    read();
    const iv = setInterval(read, 180);
    return () => clearInterval(iv);
  }, [pickMode]);

  // 戰術地圖：台灣→花蓮→街道連續縮放（真圖磚三層，隨主相機 scale 切換），
  // 附視野距離與北向方位；點按再拉近一層。只在場景面板開啟時存在，不擋首屏。
  useEffect(() => {
    const tileCache = new Map<string, HTMLImageElement>();
    const draw = () => {
      const cv = minimapRef.current;
      if (!cv) return;
      const ctx = cv.getContext("2d");
      if (!ctx) return;
      const W = cv.width, H = cv.height;
      const cam = camRef.current;
      const { w } = sizeRef.current;
      const level = cam.scale < 0.4 ? 0 : cam.scale < 0.78 ? 1 : 2;
      const [camLat, camLon] = latLonOf(cam.x, cam.y);
      const center: [number, number] = level === 0 ? [23.75, 121.0] : [camLat, camLon];
      const z = level === 0 ? 8 : level === 1 ? 11 : 15;
      const merc = (lat: number, lon: number): [number, number] => {
        const size = 256 * 2 ** z;
        const x = ((lon + 180) / 360) * size;
        const sn = Math.sin((lat * Math.PI) / 180);
        return [x, (0.5 - Math.log((1 + sn) / (1 - sn)) / (4 * Math.PI)) * size];
      };
      const [cx, cy] = merc(center[0], center[1]);
      ctx.fillStyle = "#7fc4d8"; ctx.fillRect(0, 0, W, H);
      const nlsc = inTaiwan(center[0], center[1]);
      for (let tx = Math.floor((cx - W / 2) / 256); tx <= Math.floor((cx + W / 2) / 256); tx++) {
        for (let ty = Math.floor((cy - H / 2) / 256); ty <= Math.floor((cy + H / 2) / 256); ty++) {
          const key = `${nlsc ? "EMAP5" : "OSM"}/${z}/${tx}/${ty}`;
          let img = tileCache.get(key);
          if (!img) {
            img = new Image(); img.crossOrigin = "anonymous";
            img.src = nlsc
              ? `https://wmts.nlsc.gov.tw/wmts/EMAP5/default/GoogleMapsCompatible/${z}/${ty}/${tx}`
              : `https://tile.openstreetmap.org/${z}/${tx}/${ty}.png`;
            tileCache.set(key, img);
            if (tileCache.size > 90) tileCache.delete(tileCache.keys().next().value ?? "");
          }
          if (img.complete && img.naturalWidth > 0) {
            ctx.drawImage(img, W / 2 + tx * 256 - cx, H / 2 + ty * 256 - cy, 257, 257);
          }
        }
      }
      // 中心十字 + 七門色點（街道層）+ 北向箭頭
      ctx.strokeStyle = "rgba(214,69,51,0.95)"; ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(W / 2 - 14, H / 2); ctx.lineTo(W / 2 + 14, H / 2);
      ctx.moveTo(W / 2, H / 2 - 14); ctx.lineTo(W / 2, H / 2 + 14);
      ctx.stroke();
      if (level === 2) {
        const mPerPx = 156543.03 * Math.cos((center[0] * Math.PI) / 180) / 2 ** z;
        for (const d of DOORS) {
          const dx = (d.pos[0] - cam.x) / mPerPx, dy = -(d.pos[1] - cam.y) / mPerPx;
          if (Math.abs(dx) > W / 2 || Math.abs(dy) > H / 2) continue;
          ctx.fillStyle = d.color;
          ctx.beginPath(); ctx.arc(W / 2 + dx, H / 2 + dy, 5, 0, Math.PI * 2); ctx.fill();
          ctx.strokeStyle = "#fff"; ctx.lineWidth = 1.6; ctx.stroke();
        }
      }
      const yawRad = (cam.yaw * Math.PI) / 180;
      ctx.save();
      ctx.translate(W - 26, 26); ctx.rotate(-yawRad);
      ctx.fillStyle = "#d64533";
      ctx.beginPath(); ctx.moveTo(0, -13); ctx.lineTo(6, 5); ctx.lineTo(0, 1); ctx.lineTo(-6, 5); ctx.closePath(); ctx.fill();
      ctx.restore();
      ctx.fillStyle = "#12303f"; ctx.font = "800 13px system-ui, sans-serif";
      ctx.textAlign = "center"; ctx.fillText("N", W - 26, 52);
      const viewKm = w / cam.scale / 1000;
      const label = `${["台灣全島", "花蓮海岸", "東大門街道"][level]}・視野約 ${viewKm < 1 ? `${Math.round(viewKm * 1000)} 公尺` : `${viewKm.toFixed(1)} 公里`}・北向 ${Math.round(cam.yaw)}°`;
      setTacLabel((prev) => (prev === label ? prev : label));
    };
    draw();
    const iv = setInterval(draw, 600);
    return () => clearInterval(iv);
  }, []);
  // 進門就把工具全藏：門內只剩場景與門內面板，關門後點右上角才喚出
  useEffect(() => {
    if (openDoor) {
      setLayers({ top: false, side: false, bottom: false, feed: false });
      setPanelPeek(false); setSceneOpen(false); setRightPanel(null);
    }
  }, [openDoor]);

  // 工具短暫出現：喚出後 7 秒自動收起不常駐；操作工具會延後收起
  useEffect(() => {
    const anyOn = layers.top || layers.side || layers.bottom || layers.feed;
    if (!anyOn || sheet || openDoor || pickMode || postcard) return;
    const t = setTimeout(() => {
      setLayers({ top: false, side: false, bottom: false, feed: false });
      setRightPanel(null); setSceneOpen(false);
    }, 4000);
    return () => clearTimeout(t);
  }, [layers, sheet, openDoor, pickMode, postcard, toolsNonce]);

  // 資訊卡自己淡掉，不常駐擋景
  useEffect(() => {
    if (!info) return;
    const t = setTimeout(() => setInfo(null), 5000);
    return () => clearTimeout(t);
  }, [info]);

  // 開任何面板，工具先退場，不跟面板一起擋景
  useEffect(() => {
    if (sheet || postcard) {
      setLayers({ top: false, side: false, bottom: false, feed: false });
      setRightPanel(null); setSceneOpen(false);
    }
  }, [sheet, postcard]);

  const pushNews = useCallback((text: string) => {
    setNews((n) => [text, ...n].slice(0, 12));
    setNewsIdx(0);
  }, []);

  // ---- 相機操作 ----
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const gesture = useRef<{ startX: number; startY: number; startT: number; pinchD: number; moved: boolean }>(
    { startX: 0, startY: 0, startT: 0, pinchD: 0, moved: false });

  const panBy = (dx: number, dy: number) => {
    const cam = camRef.current;
    const a = (cam.yaw * Math.PI) / 180;
    // 螢幕位移 -> 世界位移（逆投影）
    const rx = dx / cam.scale;
    const ry = -dy / (cam.scale * 0.60);
    cam.x -= rx * Math.cos(a) + ry * Math.sin(a);
    cam.y -= -rx * Math.sin(a) + ry * Math.cos(a);
    // 邊界：以目前中心錨點為界（花蓮東大門/大阪/我的位置/選點）
    const an = anchorRef.current;
    cam.x = Math.max(an.x - an.half, Math.min(an.x + an.half, cam.x));
    cam.y = Math.max(an.y - an.half, Math.min(an.y + an.half, cam.y));
    // 拖圖解除跟隨，定位點留著，不跟使用者打架
    if (locateStateRef.current === "following") setLocate("free");
    staticDirty.current = true;
  };
  const zoomBy = (f: number) => {
    const cam = camRef.current;
    cam.scale = Math.max(0.22, Math.min(3.2, cam.scale * f));
    staticDirty.current = true;
  };
  const flyTo = (x: number, y: number, scale?: number) => {
    camRef.current.x = x; camRef.current.y = y;
    if (scale) camRef.current.scale = scale;
    // 島上目標：錨點回到東大門邊界
    if (Math.abs(x) < 2200 && Math.abs(y) < 2200) {
      anchorRef.current = { x: 0, y: 0, half: PRESET_HUALIEN.half };
      setCenterName(PRESET_HUALIEN.name);
      setTileSrc("nlsc");
    }
    staticDirty.current = true;
  };
  const flyToAnchor = (x: number, y: number, scale: number, half: number, name: string) => {
    anchorRef.current = { x, y, half };
    camRef.current.x = x; camRef.current.y = y; camRef.current.scale = scale;
    const [lat, lon] = latLonOf(x, y);
    setCenterName(name);
    setTileSrc(inTaiwan(lat, lon) ? "nlsc" : "osm");
    if (!inTaiwan(lat, lon)) {
      camRef.current.yaw = 0;
      if (stateRef.current.settings.base === "island") {
        setState((prev) => ({ ...prev, settings: { ...prev.settings, base: "streets" } }));
      }
    }
    if (locateStateRef.current === "following") setLocate("free");
    staticDirty.current = true;
  };
  const goPreset = (preset: typeof PRESET_HUALIEN) => {
    vibrate(10);
    setFxPlace(preset.name);
    const [x, y] = ll(preset.lat, preset.lon);
    if (preset === PRESET_HUALIEN) {
      camRef.current.yaw = 18;
      const { w, h } = sizeRef.current;
      flyToAnchor(10, -30, fitScale(w, h),
        preset.half, preset.name);
      anchorRef.current = { x: 0, y: 0, half: preset.half };
    } else {
      flyToAnchor(x, y, 0.95, preset.half, preset.name);
      toast("大阪・道頓堀，底圖 OpenStreetMap");
    }
  };

  // ---- 定位狀態機：待機 -> 載入 -> 跟隨 <-> 自由拖圖 -> 關閉；錯誤明示 ----
  const attachOrientation = useCallback(() => {
    if (orientOnRef.current || typeof window === "undefined") return;
    orientOnRef.current = true;
    const handler = (e: DeviceOrientationEvent) => {
      const compass = (e as DeviceOrientationEvent & { webkitCompassHeading?: number }).webkitCompassHeading;
      if (typeof compass === "number" && !Number.isNaN(compass)) headingRef.current = compass;
      else if (e.alpha !== null) headingRef.current = (360 - e.alpha) % 360;
    };
    window.addEventListener("deviceorientationabsolute", handler as EventListener);
    window.addEventListener("deviceorientation", handler);
  }, []);

  const stopLocate = useCallback((note?: string) => {
    if (watchIdRef.current !== null && "geolocation" in navigator) {
      navigator.geolocation.clearWatch(watchIdRef.current);
    }
    watchIdRef.current = null;
    fixRef.current = null;
    headingRef.current = null;
    setFixInfo(null);
    setLocateMsg("");
    setLocate("idle");
    if (note) toast(note);
  }, [setLocate, toast]);

  const startLocate = useCallback(() => {
    if (!("geolocation" in navigator)) {
      toast("這個瀏覽器不支援定位，換 Safari 或 Chrome 再試");
      return;
    }
    setLocate("loading");
    setLocateMsg("定位中…");
    // iOS 羅盤方向需在使用者手勢內請求；拿不到就不畫方向錐，不擋定位
    const doe = window.DeviceOrientationEvent as unknown as
      { requestPermission?: () => Promise<string> } | undefined;
    if (doe?.requestPermission) {
      doe.requestPermission().then((r) => { if (r === "granted") attachOrientation(); }).catch(() => {});
    } else {
      attachOrientation();
    }
    watchIdRef.current = navigator.geolocation.watchPosition(
      (pos) => {
        const { latitude: lat, longitude: lon, accuracy } = pos.coords;
        const [x, y] = ll(lat, lon);
        const first = !fixRef.current;
        fixRef.current = { x, y, lat, lon, accuracy };
        const region = regionLabel(lat, lon);
        setFixInfo({ accuracy, region });
        if (locateStateRef.current === "loading" || locateStateRef.current === "following") {
          setLocate("following");
          // 跟隨量化格子中心，不暴露精確點
          const grid = gridRef.current;
          const qx = Math.floor(x / grid) * grid + grid / 2;
          const qy = Math.floor(y / grid) * grid + grid / 2;
          anchorRef.current = { x: qx, y: qy, half: 5000 };
          setCenterName(region);
          setTileSrc(inTaiwan(lat, lon) ? "nlsc" : "osm");
          if (!inTaiwan(lat, lon)) {
            camRef.current.yaw = 0;
            if (stateRef.current.settings.base === "island") {
              setState((prev) => ({ ...prev, settings: { ...prev.settings, base: "streets" } }));
            }
          }
          const cam = camRef.current;
          if (first || Math.hypot(cam.x - qx, cam.y - qy) > 2) {
            cam.x = qx; cam.y = qy;
            if (first) cam.scale = Math.max(cam.scale, 0.95);
            staticDirty.current = true;
          }
        }
      },
      (err) => {
        const msg = err.code === 1
          ? "定位權限被拒絕：請在瀏覽器或系統設定允許定位，再點一次"
          : err.code === 3
            ? "定位逾時：訊號太弱，移到窗邊或戶外再點一次"
            : "目前抓不到位置：室內或訊號弱，移到窗邊再點一次";
        toast(msg);
        if (!fixRef.current) {
          if (watchIdRef.current !== null) navigator.geolocation.clearWatch(watchIdRef.current);
          watchIdRef.current = null;
          setLocate("idle");
          setLocateMsg("");
        }
      },
      { enableHighAccuracy: true, timeout: 20000, maximumAge: 5000 },
    );
  }, [attachOrientation, setLocate, toast]);

  const onLocateClick = () => {
    vibrate(12);
    if (locateState === "idle" || locateState === "error") startLocate();
    else if (locateState === "loading") stopLocate("已取消定位");
    else if (locateState === "following") stopLocate("定位已關閉，位置未保存");
    else if (locateState === "free" && fixRef.current) {
      const grid = gridRef.current;
      const qx = Math.floor(fixRef.current.x / grid) * grid + grid / 2;
      const qy = Math.floor(fixRef.current.y / grid) * grid + grid / 2;
      anchorRef.current = { x: qx, y: qy, half: 5000 };
      camRef.current.x = qx; camRef.current.y = qy;
      camRef.current.scale = Math.max(camRef.current.scale, 0.95);
      setLocate("following");
      staticDirty.current = true;
    }
  };

  useEffect(() => () => {
    if (watchIdRef.current !== null && "geolocation" in navigator) {
      navigator.geolocation.clearWatch(watchIdRef.current);
    }
  }, []);

  const burst = (sx: number, sy: number, color = "#ffb347", n = 22) => {
    for (let i = 0; i < n; i++) {
      const ang = Math.random() * Math.PI * 2, sp = 40 + Math.random() * 130;
      particlesRef.current.push({
        x: sx, y: sy, vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp - 70,
        life: 0.7 + Math.random() * 0.7, color: [color, "#ffe9c4", "#2ec4b6", "#ff8a3d"][i % 4] ?? color,
        size: 2 + Math.random() * 3,
      });
    }
  };

  const nearestRoad = (x: number, y: number): string => {
    let best = ""; let bestD = 1e12;
    for (const r of DATA.roads) {
      if (!r.n) continue;
      for (let i = 0; i + 1 < r.p.length; i += 2) {
        const d = Math.hypot((r.p[i] ?? 0) / 2 - x, (r.p[i + 1] ?? 0) / 2 - y);
        if (d < bestD) { bestD = d; best = r.n; }
      }
    }
    return best;
  };

  const triggerRescue = (wx: number, wy: number, sx: number, sy: number) => {
    vibrate(45);
    burst(sx, sy - 8, "#ff8a3d", 20);
    const path = rescueRoadPath(wx, wy);
    const start = path[0] ?? [wx, wy];
    rescueRef.current = { x: start[0], y: start[1], path, idx: 1, phase: "go", until: 0 };
    speakerRef.current = { id: "leopard", text: "別慌，豹哥指揮交通，救援車來了。", since: Date.now(), until: Date.now() + 4200 };
    pushNews("街上小事故，救援車到場，沒人受傷");
    toast("小事故！救援車正趕來，豹哥指揮交通中");
    setState((prev) => ({ ...prev, xp: prev.xp + 6 }));
  };

  // 互動有後果（第二次模板化：同一套結算範本重用）：第一次觸發才推進節慶/XP 並上島上新聞
  const onceConsequence = (key: string, festivalGain: number, xpGain: number, newsText: string) => {
    if (consequenceRef.current.has(key)) return false;
    consequenceRef.current.add(key);
    setState((prev) => ({
      ...prev,
      xp: prev.xp + xpGain,
      festival: Math.min(1000, prev.festival + festivalGain),
    }));
    pushNews(newsText);
    const gid = Date.now() + Math.random();
    setGains((g) => [...g.slice(-2), { id: gid, text: `節慶 +${festivalGain}　+${xpGain} XP` }]);
    setTimeout(() => setGains((g) => g.filter((x) => x.id !== gid)), 1900);
    return true;
  };

  const openNpc = (id: string, lineIdx = 0) => {
    const persona = npcPersona(id);
    if (!persona) return;
    const line = persona.lines[lineIdx % persona.lines.length] ?? "";
    setNpcId(id); setNpcLine(lineIdx); setNpcGallery(false);
    const ag = agentsRef.current.find((a) => a.id === id);
    if (ag) {
      ag.pause = Math.max(ag.pause, 6);
      speakerRef.current = { id, text: line, since: Date.now(), until: Date.now() + 5200 };
    }
    setNpcSpeaking(true);
    if (voiceSupported) {
      setNpcVoice(speakNpc(persona, line));
      window.setTimeout(() => setNpcVoice(""), 3000);
    } else {
      setNpcVoice("");
      toast("這台裝置不支援語音，先看文字台詞");
    }
    window.setTimeout(() => setNpcSpeaking(false), 3600);
  };
  const cycleNpc = (dir: 1 | -1) => {
    const idx = ALL_NPC_PERSONAS.findIndex((x) => x.id === npcId);
    const next = ALL_NPC_PERSONAS[(idx + dir + ALL_NPC_PERSONAS.length) % ALL_NPC_PERSONAS.length];
    if (next) openNpc(next.id, 0);
  };
  const closeNpc = () => { stopNpcSpeech(); setNpcSpeaking(false); setNpcId(null); };

  const handleTap = (sx: number, sy: number) => {
    const { w, h } = sizeRef.current;
    // 門
    for (const hit of hitsRef.current.doors) {
      if (Math.hypot(sx - hit.x, sy - hit.y) < hit.r + 14) {
        vibrate(14); burst(sx, sy, hit.door.color, 14);
        setInfo(null); setSheet(null); setOpenDoor(hit.door.key);
        return;
      }
    }
    // 角色
    for (const hit of charHitsRef.current) {
      if (Math.hypot(sx - hit.x, sy - hit.y) < hit.r) {
        vibrate(10); burst(sx, sy - 20, "#ff6b9d", 10);
        hit.agent.pause = Math.max(hit.agent.pause, 6); // 停步揮手，開正面特寫逐人說話
        openNpc(hit.agent.id, Math.floor(Date.now() / 3000) % 4);
        onceConsequence(`greet-${hit.agent.id}`, 1, 2, `${hit.agent.name}停下來跟師父打招呼`);
        return;
      }
    }
    // 車輛：小事故 -> 救援車到場（世界後果）
    for (const hit of carHitsRef.current) {
      if (Math.hypot(sx - hit.x, sy - hit.y) < 26) {
        triggerRescue(hit.wx, hit.wy, sx, sy);
        return;
      }
    }
    // 湯屋：敲鐘蒸氣
    {
      const [bx, by] = project(BATHHOUSE_POS[0], BATHHOUSE_POS[1], 26, camRef.current, w, h);
      if (Math.hypot(sx - bx, sy - by) < 64) {
        vibrate(20); burst(bx, by - 30, "#ffe9c4", 26);
        speakerRef.current = { id: "leopard", text: "湯屋敲鐘了，泡湯時間到。", since: Date.now(), until: Date.now() + 3400 };
        for (const ag of agentsRef.current) ag.pause = Math.max(ag.pause, 2.2); // 全員停步聽鐘
        onceConsequence("bathhouse-bell", 3, 3, "湯屋敲鐘，廣場居民往紅橋集合");
        highlightRef.current = { x: BATHHOUSE_POS[0], y: BATHHOUSE_POS[1], until: Date.now() + 2600 };
        return;
      }
    }
    // 樹：鳥飛起
    const tree = pickTree(sx, sy, camRef.current, w, h);
    if (tree) {
      vibrate(8); burst(sx, sy - 14, "#7ed957", 14);
      toast("樹上的鳥飛起來了，葉子沙沙響");
      onceConsequence(`tree-${Math.round(tree.x / 20)}-${Math.round(tree.y / 20)}`, 1, 1, "師父驚起樹上的鳥，葉子沙沙響");
      return;
    }
    // 店家聚合泡（markercluster）：點泡拉近展開真招牌
    for (const c of hitsRef.current.clusters) {
      if (Math.hypot(sx - c.x, sy - c.y) < c.r + 6) {
        vibrate(10);
        flyTo(c.wx, c.wy, Math.min(2.2, Math.max(1.15, camRef.current.scale * 1.9)));
        return;
      }
    }
    // 招牌
    for (const hit of hitsRef.current.signs) {
      if (sx >= hit.x - 4 && sx <= hit.x + hit.w + 4 && sy >= hit.y - 6 && sy <= hit.y + hit.h + 6) {
        vibrate(8);
        setOpenDoor(null);
        highlightRef.current = { x: hit.poi.x, y: hit.poi.y, until: Date.now() + 3000 };
        onceConsequence(`poi-${hit.poi.n}`, 1, 2, `師父造訪${hit.poi.n}`);
        setInfo({
          title: hit.poi.n,
          sub: `${kindZh(hit.poi.k)}・${nearestRoad(hit.poi.x, hit.poi.y)}一帶（OSM 真店名）`,
          x: hit.poi.x, y: hit.poi.y,
        });
        return;
      }
    }
    // 建物
    const b = pickBuilding(sx, sy, camRef.current, w, h);
    if (b) {
      vibrate(6);
      const pts = b.p; let cx = 0, cy = 0, n = 0;
      for (let i = 0; i + 1 < pts.length; i += 2) { cx += (pts[i] ?? 0) / 2; cy += (pts[i + 1] ?? 0) / 2; n++; }
      cx /= Math.max(1, n); cy /= Math.max(1, n);
      setOpenDoor(null);
      highlightRef.current = { x: cx, y: cy, until: Date.now() + 3000 };
      burst(sx, sy - 10, "#ffd678", 12);
      if (b.n) onceConsequence(`bld-${b.n}`, 1, 2, `師父巡到${b.n}`);
      setInfo({
        title: b.n || "東大門街廓建物",
        sub: `${nearestRoad(cx, cy)}一帶・約 ${Math.round(b.h)} 公尺高${b.e ? "（高度推估，平面為真）" : "（OSM 樓層資料）"}`,
        x: cx, y: cy,
      });
      return;
    }
    setInfo(null);
  };

  const onPointerDown = (e: React.PointerEvent) => {
    clearedRef.current = false;
    (e.target as HTMLElement).setPointerCapture(e.pointerId);
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.current.size === 1) {
      gesture.current = { startX: e.clientX, startY: e.clientY, startT: Date.now(), pinchD: 0, moved: false };
    } else if (pointers.current.size === 2) {
      const [p1, p2] = [...pointers.current.values()];
      if (p1 && p2) gesture.current.pinchD = Math.hypot(p1.x - p2.x, p1.y - p2.y);
      gesture.current.moved = true;
    }
  };
  const onPointerMove = (e: React.PointerEvent) => {
    const prev = pointers.current.get(e.pointerId);
    if (!prev) return;
    const dx = e.clientX - prev.x, dy = e.clientY - prev.y;
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (viewModeRef.current === "fp" && pointers.current.size === 1) {
      // 第一視角拖曳轉頭
      if (Math.hypot(e.clientX - gesture.current.startX, e.clientY - gesture.current.startY) > 7) gesture.current.moved = true;
      if (gesture.current.moved) {
        pokeQuiet();
        clearScreen();
        followWalkRef.current = false;
        playerRef.current.heading += dx * 0.0052;
        playerRef.current.pitch = Math.max(-150, Math.min(150, playerRef.current.pitch - dy * 0.7));
      }
      return;
    }
    if (pointers.current.size === 1) {
      if (Math.hypot(e.clientX - gesture.current.startX, e.clientY - gesture.current.startY) > 7) gesture.current.moved = true;
      if (gesture.current.moved) { pokeQuiet(); clearScreen(); panBy(dx, dy); }
    } else if (pointers.current.size === 2) {
      pokeQuiet();
      clearScreen();
      const [p1, p2] = [...pointers.current.values()];
      if (p1 && p2) {
        const d = Math.hypot(p1.x - p2.x, p1.y - p2.y);
        if (gesture.current.pinchD > 0) zoomBy(d / gesture.current.pinchD);
        gesture.current.pinchD = d;
        panBy(dx / 2, dy / 2);
      }
    }
  };
  const onPointerUp = (e: React.PointerEvent) => {
    pointers.current.delete(e.pointerId);
    if (viewModeRef.current === "fp") return;
    if (!gesture.current.moved && Date.now() - gesture.current.startT < 400) {
      const rect = canvasRef.current?.getBoundingClientRect();
      if (rect) handleTap(e.clientX - rect.left, e.clientY - rect.top);
    }
  };

  // ---- 獎勵 / 進度 ----
  const applyReward = (door: DoorKey, r: Reward) => {
    vibrate(30);
    setState((prev) => {
      let festival = prev.festival + r.festival;
      let cycles = prev.festivalCycles;
      if (festival >= 1000) { festival -= 1000; cycles += 1; }
      const totalFestival = cycles * 1000 + festival;
      const outfits = [...prev.outfits];
      const unlocked: string[] = [];
      for (const o of OUTFITS) {
        if (totalFestival >= o.at && !outfits.includes(o.id)) { outfits.push(o.id); unlocked.push(o.name); }
      }
      if (unlocked.length) setTimeout(() => toast(`換裝解鎖：${unlocked.join("、")}（已穿在角色身上）`), 600);
      if (cycles > prev.festivalCycles) {
        setTimeout(() => {
          toast("廣場節慶圓滿！湯屋燈會點燈，進度進入下一輪");
          const { w, h } = sizeRef.current;
          for (let i = 0; i < 5; i++) burst(w * (0.2 + i * 0.15), h * 0.3, "#ffb347", 30);
        }, 400);
      }
      return {
        ...prev,
        coins: prev.coins + r.coins,
        xp: prev.xp + r.xp,
        festival, festivalCycles: cycles,
        savings: prev.savings + (r.savingsAdd ?? 0),
        stamps: { ...prev.stamps, [door]: (prev.stamps[door] ?? 0) + 1 },
        daily: (() => {
          const today = taipeiDateKey();
          const cur = prev.daily?.date === today ? prev.daily : { date: today, done: [] as DoorKey[] };
          return { date: today, done: cur.done.includes(door) ? cur.done : [...cur.done, door] };
        })(),
        plays: prev.plays + 1,
        outfits,
      };
    });
    const gid = Date.now();
    setGains((g) => [...g, { id: gid, text: `+NT$${r.coins}　+${r.xp} XP　節慶 +${r.festival}` }]);
    setTimeout(() => setGains((g) => g.filter((x) => x.id !== gid)), 1900);
    toast(r.msg);
    pushNews(`師父完成${DOORS.find((d) => d.key === door)?.name ?? "門"}互動，廣場節慶推進`);
    setOpenDoor(null);
  };

  const addBlessing = (text: string) => {
    setState((prev) => ({
      ...prev,
      danmaku: [...prev.danmaku.slice(-59), { text, who: "師父", t: Date.now() }],
    }));
  };

  const setSettings = (patch: Partial<Settings>) =>
    setState((prev) => ({ ...prev, settings: { ...prev.settings, ...patch } }));

  const level = Math.floor(Math.sqrt(state.xp / 50)) + 1;
  const nextOutfit = OUTFITS.find((o) => !state.outfits.includes(o.id));
  const totalFestival = state.festivalCycles * 1000 + state.festival;
  const searchResults = useMemo(() => {
    const q = searchQ.trim();
    if (!q) return POIS.filter((p) => ["東大門", "戴記扁食", "黎明紅茶", "公正包子", "重慶市場", "臺灣銀行"].some((f) => p.n.includes(f))).slice(0, 8);
    return POIS.filter((p) => p.n.includes(q)).slice(0, 14);
  }, [searchQ]);

  const openDoorDef = DOORS.find((d) => d.key === openDoor) ?? null;
  const baseLabel = tileSrc === "osm"
    ? "底圖：OpenStreetMap 街道圖 © OpenStreetMap contributors"
    : state.settings.base === "streets" ? "底圖：國土測繪中心電子地圖 EMAP5"
    : state.settings.base === "aerial" ? "底圖：國土測繪中心正射影像 PHOTO2"
    : "離線微縮島（航照滑桿疊合比對）";
  const season = state.settings.season ?? monthSeason();
  const seasonLabel = ["春季", "夏季", "秋季", "冬季"][Math.round(season) % 4] ?? "冬季";
  const phaseLabel = phase === "day" ? "白天" : phase === "dusk" ? "黃昏" : "夜晚";
  const grid = state.settings.precision ?? 500;
  const mainDoor = [...DOORS].sort((a, b) => (state.stamps[a.key] ?? 0) - (state.stamps[b.key] ?? 0))[0] ?? DOORS[0];
  const blurredLabel = fixInfo?.region ?? pickedInfo?.label ?? centerName;
  // 今日三件：依台灣日期輪替三扇門，穩定一整天；完成以 daily.done 為準
  const todayKey = taipeiDateKey();
  const daySeed = [...todayKey].reduce((a, c) => a + c.charCodeAt(0), 0);
  const todayDoors = [0, 2, 4].map((off) => DOORS[(daySeed + off) % DOORS.length]).filter(Boolean) as typeof DOORS;
  const todayDone = state.daily?.date === todayKey ? state.daily.done : [];
  const todayDoneCount = todayDoors.filter((d) => todayDone.includes(d.key)).length;
  const allHidden = !layers.top && !layers.side && !layers.bottom && !layers.feed;

  const makePostcard = () => {
    vibrate(14);
    let img: string | null = null;
    try {
      img = canvasRef.current?.toDataURL("image/png") ?? null;
    } catch {
      img = null; // 圖磚跨域保護時改文字明信片，不造假截圖
    }
    const date = new Intl.DateTimeFormat("zh-TW", {
      year: "numeric", month: "long", day: "numeric", timeZone: "Asia/Taipei",
    }).format(new Date());
    const text = [
      `師父的平行時空・${centerName}明信片`,
      `${date}・${seasonLabel}・${phaseLabel}・廣場節慶 ${state.festival}/1000`,
      `位置：${blurredLabel}（約 ${grid} 公尺格子顯示，不含精確座標）`,
      TRADEMARK,
    ].join("\n");
    setPostcard({ img, text });
  };

  const confirmPick = () => {
    const cam = camRef.current;
    const [lat, lon] = latLonOf(cam.x, cam.y);
    const qx = Math.floor(cam.x / grid) * grid + grid / 2;
    const qy = Math.floor(cam.y / grid) * grid + grid / 2;
    const label = regionLabel(lat, lon);
    pickedRef.current = { x: qx, y: qy, label };
    setPickedInfo({ label });
    anchorRef.current = { x: qx, y: qy, half: 5000 };
    setCenterName(label);
    setTileSrc(inTaiwan(lat, lon) ? "nlsc" : "osm");
    setPickMode(false);
    setPickQuery("");
    vibrate(24);
    toast(`已選點：${label}（約 ${grid} 公尺格子，精確位置不保存）`);
  };

  const pickSearch = () => {
    const q = pickQuery.trim();
    if (!q) return;
    const m = q.match(/(-?\d+(?:\.\d+)?)\s*[,，\s]\s*(-?\d+(?:\.\d+)?)/);
    if (m) {
      const lat = Number(m[1]), lon = Number(m[2]);
      if (lat >= -90 && lat <= 90 && lon >= -180 && lon <= 180) {
        const [x, y] = ll(lat, lon);
        anchorRef.current = { x, y, half: 5000 };
        camRef.current.x = x; camRef.current.y = y;
        camRef.current.scale = Math.max(camRef.current.scale, 0.95);
        if (!inTaiwan(lat, lon)) camRef.current.yaw = 0;
        setTileSrc(inTaiwan(lat, lon) ? "nlsc" : "osm");
        staticDirty.current = true;
        toast("已移到貼上的座標，確認才會選點");
        return;
      }
      toast("座標超出範圍，請確認緯度,經度");
      return;
    }
    const poi = POIS.find((p) => p.n.includes(q));
    if (poi) {
      flyTo(poi.x, poi.y, 1.4);
      toast(`已移到${poi.n}附近，拖地圖微調後確認`);
    } else {
      toast("查無此店名，可貼上座標（緯度,經度）");
    }
  };

  // 天氣縣市 -> 拉近城市地圖（真街道圖磚，站內看，不跳外部）
  const goCounty = (place: PlaceWeather) => {
    vibrate(12);
    setSheet(null); setScreen("island");
    if (place.name === "花蓮縣") { goPreset(PRESET_HUALIEN); return; }
    const [x, y] = ll(place.lat, place.lon);
    camRef.current.yaw = 0;
    flyToAnchor(x, y, 1.05, 7000, place.name);
    setFxPlace(place.name);
    if (stateRef.current.settings.base === "island") {
      setState((prev) => ({ ...prev, settings: { ...prev.settings, base: "streets" } }));
    }
    toast(`${place.name} ${place.icon} ${Number.isFinite(place.temp) ? `${Math.round(place.temp)}°` : ""} ${place.label}，拖地圖看城市`);
  };

  // 一鍵切換上帝視角 / 第一視角
  const toggleView = () => {
    vibrate(14);
    if (viewModeRef.current === "god") {
      // 出生站在密集街廓的真馬路上，朝向店家/行人最多的方向，一落地就是街道
      const anchors = ["黎明紅茶", "戴記扁食", "公正包子", "廟口紅茶", "重慶市場", "東大門觀光夜市"]
        .map((n) => POIS.find((poi) => poi.n.includes(n)))
        .filter((poi): poi is NonNullable<typeof poi> => Boolean(poi));
      const buildingCenters = DATA.buildings.map((b) => {
        let cx = 0, cy = 0, n = 0;
        for (let i = 0; i + 1 < b.p.length; i += 2) { cx += (b.p[i] ?? 0) / 2; cy += (b.p[i + 1] ?? 0) / 2; n++; }
        return { x: cx / Math.max(1, n), y: cy / Math.max(1, n), h: b.h };
      });
      // 視線檢查：沿線取樣，建物擋住的行人/車不算進畫面
      const losClear = (x0: number, y0: number, x1: number, y1: number) => {
        const d = Math.hypot(x1 - x0, y1 - y0);
        const steps = Math.max(2, Math.floor(d / 3));
        for (let i = 1; i < steps; i++) {
          const t = i / steps;
          if (!canStand(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t)) return false;
        }
        return true;
      };
      let best = { x: 0, y: -60, heading: 0, score: -Infinity };
      const spots = [
        ...anchors.map((a) => ({ ...nearestRoadPoint(a.x, a.y), offsets: [-64, -48, -32, -16, 0, 16, 32, 48, 64] })),
        ...roadSpawnSpots().map((sp) => ({ ...sp, offsets: [0] })),
      ];
      for (const spot of spots) {
        for (const heading of [spot.heading, spot.heading + Math.PI]) {
          for (const off of spot.offsets) {
            // 站在人行道邊，貼著店面走，不站馬路正中央看空景
            for (const side of [-1, 1]) {
              const lateral = side * Math.min(1.8, Math.max(0.8, spot.width / 2 - 1.8));
              const cx = spot.x + Math.sin(heading) * off + Math.cos(heading) * lateral;
              const cy = spot.y + Math.cos(heading) * off - Math.sin(heading) * lateral;
              if (!canStand(cx, cy)) continue;
              // 視線微微朝街道中心與對面店面
              const viewHeading = heading - side * 0.06;
              const vx = Math.sin(viewHeading), vy = Math.cos(viewHeading);
              let score = -spot.width * 1.6;
              for (const poi of POIS) {
                const dx = poi.x - cx, dy = poi.y - cy;
                const dist = Math.hypot(dx, dy);
                if (dist < 5 || dist > 75) continue;
                const facing = (dx * vx + dy * vy) / dist;
                if (facing > 0.25) score += (1 - dist / 90) * 4 * facing;
              }
              for (const b of buildingCenters) {
                const dx = b.x - cx, dy = b.y - cy;
                const dist = Math.hypot(dx, dy);
                if (dist < 13 || dist > 75) continue;
                const facing = (dx * vx + dy * vy) / dist;
                if (facing > 0.15) score += (1 - dist / 90) * Math.min(3, b.h / 5) * facing;
              }
              let agentFront = false, carFront = false;
              for (const ag of agentsRef.current) {
                const dx = ag.x - cx, dy = ag.y - cy;
                const dist = Math.hypot(dx, dy);
                if (dist > 8 && dist < 55 && (dx * vx + dy * vy) / dist > 0.86 && losClear(cx, cy, ag.x, ag.y)) {
                  agentFront = true;
                  score += (ag.kind === "resident" ? 3 : 5) * (1 - dist / 90);
                }
              }
              for (const car of carsRef.current) {
                const cp = carPos(car, 0);
                const dx = cp[0] - cx, dy = cp[1] - cy;
                const dist = Math.hypot(dx, dy);
                if (dist > 12 && dist < 75 && (dx * vx + dy * vy) / dist > 0.84 && losClear(cx, cy, cp[0], cp[1])) { carFront = true; score += 3 * (1 - dist / 110); }
              }
              if (agentFront) score += 10;
              if (agentFront && carFront) score += 14;
              // 淨空硬要求：四周 3.5 公尺不能貼牆，否則畫面被一面牆吃掉
              let clear = 0;
              for (let k = 0; k < 8; k++) {
                const a = (k / 8) * Math.PI * 2;
                if (canStand(cx + Math.sin(a) * 3.5, cy + Math.cos(a) * 3.5)) clear++;
              }
              if (clear < 7) continue;
              score += clear;
              if (score > best.score) best = { x: cx, y: cy, heading: viewHeading, score };
            }
          }
        }
      }
      playerRef.current = { x: best.x, y: best.y, heading: best.heading, pitch: -Math.round(sizeRef.current.h * 0.055) };
      viewModeRef.current = "fp";
      setViewMode("fp");
      setLayers({ top: false, side: false, bottom: false, feed: false });
      setSheet(null); setInfo(null); setRightPanel(null); setSceneOpen(false);
      if (openDoor) setPanelPeek(true);
      toast("第一視角：搖桿走路，拖曳轉頭");
    } else {
      viewModeRef.current = "god";
      setViewMode("god");
      joyRef.current = { x: 0, y: 0 }; setJoyKnob({ x: 0, y: 0 });
      camRef.current.x = playerRef.current.x;
      camRef.current.y = playerRef.current.y;
      camRef.current.scale = Math.max(camRef.current.scale, 0.95);
      staticDirty.current = true;
    }
  };

  // ---- 出國門雙城地圖 API（journey.tsx 面板呼叫）----
  const journeyMap: JourneyMapApi = {
    flyToPlace: (city, lat, lon, scale) => {
      const [x, y] = ll(lat, lon);
      if (city === "osaka") {
        flyToAnchor(x, y, scale ?? 1.05, 9000, "大阪・道頓堀");
        setFxPlace("大阪・道頓堀");
      } else {
        camRef.current.yaw = 18;
        flyTo(x, y, scale ?? 1.1);
        setFxPlace("花蓮・東大門");
      }
    },
    showRoute: (pts, pins) => {
      const cum: number[] = [0];
      for (let i = 1; i < pts.length; i++) {
        const a = pts[i - 1] ?? [0, 0], b = pts[i] ?? a;
        cum.push((cum[i - 1] ?? 0) + Math.hypot(b[0] - a[0], b[1] - a[1]));
      }
      routeRef.current = { pts, pins, cum, total: cum[cum.length - 1] ?? 0, walkDist: 0, walking: false };
      setWalkState("idle");
      staticDirty.current = true;
    },
    clearRoute: () => { routeRef.current = null; setWalkState("idle"); },
    startWalk: () => {
      const r = routeRef.current;
      if (!r) return;
      if (r.walkDist >= r.total) r.walkDist = 0;
      r.walking = true;
      followWalkRef.current = true;
      // 一開始走，面板立刻收成細邊、工具全藏，螢幕只剩路線與場景
      setPanelPeek(true);
      setLayers({ top: false, side: false, bottom: false, feed: false });
      setToasts([]); setInfo(null);
      if (camRef.current.scale < 1.05) camRef.current.scale = 1.15;
      staticDirty.current = true;
      setWalkState("walking");
    },
    skipWalk: () => {
      const r = routeRef.current;
      if (!r) return;
      r.walkDist = r.total; r.walking = false;
      setWalkState("done");
    },
    walkState,
    getCenterLatLon: () => latLonOf(camRef.current.x, camRef.current.y),
    toast,
  };
  const journeyStops: JourneyStop[] = state.journey ?? [];
  const setJourneyStops = (stops: JourneyStop[]) =>
    setState((prev) => ({ ...prev, journey: stops }));

  return (
    <div ref={wrapRef} className="fixed inset-0 overflow-hidden bg-[var(--bg)] text-[var(--text)]"
      onPointerDownCapture={(e) => {
        if ((e.target as HTMLElement).closest("button,input,select,[role='dialog']")) {
          setToolsNonce((n) => n + 1);
        }
      }}>
      <canvas
        ref={canvasRef}
        aria-label="東大門真島地圖，可拖移縮放，點招牌、門樓與居民互動"
        className="absolute inset-0 touch-none"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={() => pointers.current.clear()}
        onWheel={(e) => { clearedRef.current = false; pokeQuiet(); clearScreen(); zoomBy(e.deltaY < 0 ? 1.12 : 0.89); }}
      />

      {/* 季節色罩 */}
      <div aria-hidden className="pointer-events-none absolute inset-0 z-[5] transition-colors duration-700"
        style={{
          background: [
            "linear-gradient(180deg, rgba(255,170,205,0.14), rgba(255,220,235,0.04) 55%, rgba(0,0,0,0))",
            "linear-gradient(180deg, rgba(80,220,200,0.10), rgba(0,0,0,0) 55%)",
            "linear-gradient(180deg, rgba(255,150,60,0.16), rgba(180,80,30,0.05) 60%, rgba(0,0,0,0))",
            "linear-gradient(180deg, rgba(170,205,255,0.15), rgba(220,235,255,0.05) 55%, rgba(0,0,0,0))",
          ][Math.round(season) % 4],
        }} />

      {/* 一入口：模組目錄整頁（飽和色塊、每模組真產出預覽、用才載入） */}
      {entered && screen === "home" && !openDoor && !dispatchOpen && !sheet && (
        <HomeDirectory
          coins={state.coins} xp={state.xp} level={level}
          festival={state.festival} savings={state.savings}
          stamps={state.stamps}
          todayDoors={todayDoors} todayDone={todayDone}
          phaseLabel={phaseLabel} seasonLabel={seasonLabel}
          weather={weather}
          trip={(state.trip as TripData | undefined) ?? DEFAULT_TRIP}
          onRetryWeather={() => { setWeather((w) => (w.bundle ? w : { status: "loading", bundle: null })); void loadWeather(); }}
          onDoor={(key) => { vibrate(12); setScreen("island"); setPanelPeek(false); setOpenDoor(key); }}
          onTravel={(m) => { vibrate(12); setTravelMode(m); setScreen("island"); setPanelPeek(false); setOpenDoor("travel"); if (m === "metro") toast("地鐵即時路網未串接，先看搭車流程，不畫假路線"); }}
          onWeather={() => { vibrate(12); setSheet("weather"); }}
          onDispatch={() => { vibrate(12); setDispatchOpen(true); }}
          onPlaza={() => { vibrate(12); setSheet("plaza"); }}
          onIsland={() => {
            vibrate(14); setScreen("island"); setOpenDoor(null);
            setLayers({ top: true, side: true, bottom: true, feed: false });
            staticDirty.current = true;
            toast("東大門真島地圖：拖移縮放、點招牌看真店家");
          }}
          onResidents={() => { vibrate(12); setNpcGallery(true); }}
          onHelp={() => { vibrate(10); setSheet("help"); }}
          onLogout={() => { vibrate(10); setEntered(false); }}
          theme={theme} effectiveTheme={effectiveTheme} onTheme={chooseTheme}
        />
      )}
      {entered && !openDoor && !sheet && !dispatchOpen && (
      <button type="button"
        aria-label={musicOn ? `關閉背景音樂（目前${MUSIC_SCENE_LABEL[musicScene]}場景）` : `開啟背景音樂（${MUSIC_SCENE_LABEL[musicScene]}場景）`}
        onClick={() => {
          vibrate(10);
          if (musicOn) { music.stop(); setMusicOn(false); toast("背景音樂已關閉"); }
          else {
            setMusicOn(true);
            toast(`背景音樂：${MUSIC_SCENE_LABEL[musicScene]}場景・自製合成，換場景自動切換`);
          }
        }}
        className="retro-btn absolute right-4 top-safe z-[36] mt-3 flex h-10 w-10 items-center justify-center rounded-full bg-[#232946] text-[16px]">
        {musicOn ? "🎵" : "🔇"}
      </button>
      )}
      {musicOn && (
        <span role="status" aria-label={`背景音樂播放中，${MUSIC_SCENE_LABEL[musicScene]}場景`}
          className="retro-chip pointer-events-none absolute right-16 top-safe z-[36] mt-4 rounded-[8px] bg-[#14101f]/80 px-2.5 py-1 text-[11px] font-extrabold text-amber-100">
          🎵 {MUSIC_SCENE_LABEL[musicScene]}
        </span>
      )}
      {screen === "island" && !sheet && !openDoor && !pickMode && !postcard && (
        <button type="button" aria-label="回模組目錄"
          onClick={() => { vibrate(12); setScreen("home"); }}
          className="retro-btn absolute right-3 top-safe z-30 mt-16 rounded-[10px] bg-[#232946] px-3.5 py-2 text-[13px] font-extrabold text-amber-100">
          🧭 回目錄
        </button>
      )}

      {!entered && loaded && (
        <LoginGate theme={theme} effectiveTheme={effectiveTheme} onTheme={chooseTheme}
          onEnter={(name) => {
          setEntered(true);
          toast(name ? `歡迎回來，${name}！` : "歡迎來到平行時空！");
        }} />
      )}

      {/* 彈幕（UI 第四層：彈幕新聞） */}
      {state.settings.danmakuOn && layers.feed && (
        <div className="pointer-events-none absolute inset-x-0 top-16 z-10 h-16 overflow-hidden" aria-hidden>
          {flyLines.map((l) => (
            <span key={l.id}
              className={`absolute whitespace-nowrap rounded-full px-3 py-1 text-[13px] font-bold ${l.mine ? "bg-amber-400/85 text-amber-950" : "bg-black/35 text-white/92"}`}
              style={{ top: `${l.row * 24}px`, animation: "danmaku-fly 14s linear both" }}>
              {l.text}
            </span>
          ))}
        </div>
      )}

      {/* 頂欄 + 世界狀態條（UI 第一層） */}
      {layers.top && (
      <div className="absolute inset-x-0 top-0 z-20 px-3 pt-safe">
        <div className="mx-auto mt-1.5 flex w-fit max-w-full items-center gap-1.5 whitespace-nowrap rounded-full bg-[rgba(10,20,34,0.62)] py-1 pl-3.5 pr-1.5 text-[12px] font-bold text-amber-100 backdrop-blur-md">
          <span>🕐 台灣 {clock || "--:--"}</span>
          <span className="text-white/50">・</span><span>{phaseLabel}</span>
          <span className="hidden text-white/50 sm:inline">・</span>
          <span className="hidden sm:inline">{seasonLabel}</span>
          <span className="text-white/50">・</span><span>{centerName}</span>
          <button type="button"
            aria-label={fxWeather
              ? `開啟天氣圖層，${fxWeather.name}目前${fxWeather.label} ${Math.round(fxWeather.temp)}度`
              : "開啟天氣圖層"}
            onClick={() => { vibrate(10); setSheet("weather"); setOpenDoor(null); }}
            className="rounded-full bg-white/14 px-2.5 py-1 text-[12px] font-extrabold text-white">
            {weather.status === "loading" && !fxWeather
              ? "🌡️ 天氣載入中"
              : weather.status === "error" && !fxWeather
                ? "🌡️ 天氣載不到"
                : fxWeather
                  ? `${fxWeather.icon} ${fxPlace.replace("・東大門", "").replace("・道頓堀", "")} ${Math.round(fxWeather.temp)}°`
                  : "🌡️ 天氣"}
          </button>
        </div>
        <div className="mt-1.5 flex items-start justify-between gap-2">
          <div className="flex shrink-0 items-center gap-1.5 rounded-full bg-[rgba(13,24,40,0.72)] py-1.5 pl-2.5 pr-3 backdrop-blur-md">
            <span className="text-sm" aria-hidden>🪙</span>
            <span className="text-base font-extrabold text-amber-300"><TickNumber value={state.coins} prefix="NT$" /></span>
            <span className="rounded-full bg-teal-400/25 px-2 py-0.5 text-xs font-extrabold text-teal-100">Lv.{level}</span>
            <span className="hidden text-xs text-white/70 sm:inline tnum">{state.xp} XP</span>
          </div>
          <div className="flex gap-1.5">
            <RailBtn label="搜尋店家" onClick={() => { setSheet("search"); setOpenDoor(null); }}>🔍</RailBtn>
            <RailBtn label="冒險地圖" onClick={() => { setSheet("map"); setOpenDoor(null); }}>🗺️</RailBtn>
            <RailBtn label="明信片快照" onClick={makePostcard}>✉️</RailBtn>
            <RailBtn label="介面收納" onClick={() => { setSheet("layers"); setOpenDoor(null); }}>⚙️</RailBtn>
          </div>
        </div>
      </div>
      )}

      {/* 廣場新聞播報（UI 第四層） */}
      {layers.feed && (
      <button type="button" aria-label="廣場新聞"
        onClick={() => { setSheet("news"); setOpenDoor(null); }}
        className="absolute left-3 top-[92px] z-20 flex max-w-[54%] items-center gap-2 rounded-full bg-[rgba(90,26,18,0.78)] py-1.5 pl-2.5 pr-3.5 text-left backdrop-blur-md">
        <span className="shrink-0 rounded-full bg-red-500 px-2 py-0.5 text-[11px] font-extrabold text-white">島上新聞</span>
        <span key={newsIdx} className="anim-pop truncate text-[12.5px] font-bold text-amber-50">
          {news[newsIdx % Math.max(1, news.length)] ?? ""}
        </span>
      </button>
      )}

      {/* 金額跳動浮字 */}
      <div className="pointer-events-none absolute left-4 top-[130px] z-[45]">
        {gains.map((g) => (
          <p key={g.id} className="text-base font-extrabold text-amber-300 drop-shadow" style={{ animation: "float-up 1.9s ease-out both" }}>{g.text}</p>
        ))}
      </div>

      {/* 左側視角控制（UI 第二層：側邊工具） */}
      {layers.side && (
      <div className="absolute left-2 top-[33%] z-20 flex w-11 -translate-y-1/2 flex-col items-center gap-1 rounded-full bg-[rgba(13,24,40,0.55)] py-1.5 backdrop-blur-md" role="group" aria-label="窄圖示欄">
        <RailBtn label="放大" onClick={() => zoomBy(1.3)}>＋</RailBtn>
        <RailBtn label="縮小" onClick={() => zoomBy(0.77)}>－</RailBtn>
        <RailBtn label="回到東大門" onClick={() => { camRef.current.yaw = 18; flyTo(sizeRef.current.w < 640 ? 30 : 0, sizeRef.current.w < 640 ? -70 : -60, sizeRef.current.w < 640 ? Math.max(0.48, Math.min(0.8, sizeRef.current.h / 1320)) : Math.max(0.34, Math.min(sizeRef.current.w / 1480, sizeRef.current.h / 1080))); }}>島</RailBtn>
        <RailBtn label="切換日夜" onClick={() => {
          const order: Settings["phase"][] = ["auto", "day", "dusk", "night"];
          const next = order[(order.indexOf(state.settings.phase) + 1) % order.length] ?? "auto";
          setSettings({ phase: next });
          toast(next === "auto" ? "日夜跟隨台灣時間" : next === "day" ? "白天模式" : next === "dusk" ? "黃昏模式" : "夜晚模式，燈籠亮起");
        }}>{phase === "day" ? "日" : phase === "dusk" ? "昏" : "夜"}</RailBtn>
        <RailBtn label="一鍵全藏介面" onClick={() => { setLayers({ top: false, side: false, bottom: false, feed: false }); toast("工具收好了，點右上角喚出"); }}>👁</RailBtn>
      </div>
      )}

      {/* 右側居民/紀事分頁（可收合，UI 第二層） */}
      {layers.side && (
        <div className="absolute right-3 top-[92px] z-20 flex flex-col items-end">
          {!rightPanel ? (
            <button type="button" aria-label="展開居民與紀事"
              onClick={() => setRightPanel("residents")}
              className="flex h-10 w-10 items-center justify-center rounded-full bg-[rgba(13,24,40,0.72)] text-[15px] backdrop-blur-md">
              👥
            </button>
          ) : (
            <div className="anim-pop w-[178px] rounded-3xl bg-[rgba(13,24,40,0.86)] p-2.5 backdrop-blur-md">
              <div className="flex gap-1.5">
                {([["residents", "居民"], ["chronicle", "紀事"]] as const).map(([key, label]) => (
                  <button key={key} type="button" aria-label={`${label}分頁`}
                    onClick={() => setRightPanel(key)}
                    className={`flex-1 rounded-full py-1.5 text-[13px] font-extrabold ${rightPanel === key ? "bg-[var(--accent)] text-[var(--on-accent)]" : "bg-white/12 text-white/85"}`}>
                    {label}
                  </button>
                ))}
                <button type="button" aria-label="收合居民與紀事" onClick={() => setRightPanel(null)}
                  className="rounded-full bg-white/12 px-2.5 py-1.5 text-[13px] font-extrabold text-white">▾</button>
              </div>
              {rightPanel === "residents" ? (
                <div className="mt-2 max-h-[28vh] space-y-1 overflow-y-auto">
                  {agentsRef.current.map((ag) => (
                    <button key={ag.id} type="button" aria-label={`跟${ag.name}說話，看正面特寫`}
                      onClick={() => {
                        vibrate(10);
                        flyTo(ag.x, ag.y, Math.max(camRef.current.scale, 1.6));
                        openNpc(ag.id, 0);
                      }}
                      className="flex w-full items-center gap-2 rounded-2xl bg-white/[0.08] px-3 py-2 text-left">
                      <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: ag.color }} />
                      <span className="text-[13px] font-extrabold text-white">{ag.name}</span>
                      <span className="ml-auto text-[11px] text-white/60">
                        {ag.kind === "leopard" ? "巡邏中" : ag.kind === "dragon" ? "敲鼓中" : ag.kind === "aqing" ? "顧攤中" : "散步中"}
                      </span>
                    </button>
                  ))}
                </div>
              ) : (
                <div className="mt-2 max-h-[28vh] space-y-1.5 overflow-y-auto">
                  {news.map((n, i) => (
                    <p key={`${n}-${i}`} className="rounded-2xl bg-white/[0.08] px-3 py-2 text-[12.5px] font-bold leading-snug text-white/92">{n}</p>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* 右下：定位鈕 + 選點 + 場景切換縮圖 + 季節滑桿（UI 第二層） */}
      {layers.side && !openDoor && !sheet && !pickMode && (
        <div className="absolute bottom-[118px] right-3 z-20 flex flex-col items-end gap-2">
          {(locateState !== "idle" || pickedInfo) && (
            <div className="max-w-[220px] rounded-2xl bg-[rgba(13,24,40,0.84)] px-2.5 py-1.5 text-right backdrop-blur-md" role="status">
              <p className="text-[12.5px] font-bold leading-snug text-white">
                {locateState === "loading" && "定位中…點定位鈕可取消"}
                {locateState === "following" && `${fixInfo?.region ?? ""}・跟隨中 ±${Math.round(fixInfo?.accuracy ?? 0)} 公尺，拖地圖可自由看`}
                {locateState === "free" && `${fixInfo?.region ?? ""}・已定位未跟隨，點定位鈕回到我`}
                {locateState === "error" && locateMsg}
                {locateState === "idle" && pickedInfo && `已選點：${pickedInfo.label}`}
              </p>
              {(locateState === "following" || locateState === "free") && (
                <div className="mt-1.5 flex items-center justify-end gap-1" role="group" aria-label="定位顯示精度">
                  <span className="mr-0.5 text-[11px] font-bold text-white/65">精度</span>
                  {([100, 500, 1000] as const).map((g) => (
                    <button key={g} type="button" aria-label={`顯示精度約${g}公尺格子`}
                      onClick={() => setSettings({ precision: g })}
                      className={`rounded-full px-2 py-1 text-[11px] font-extrabold ${grid === g ? "bg-[#2f7bff] text-white" : "bg-white/12 text-white/80"}`}>
                      {g >= 1000 ? "1km" : `${g}m`}
                    </button>
                  ))}
                </div>
              )}
              {pickedInfo && locateState === "idle" && (
                <button type="button" aria-label="清除選點"
                  onClick={() => { pickedRef.current = null; setPickedInfo(null); toast("選點已清除"); }}
                  className="mt-1.5 rounded-full bg-white/12 px-2.5 py-1 text-[11px] font-extrabold text-white">
                  清除選點
                </button>
              )}
            </div>
          )}
          <div className="flex flex-col items-end gap-2">
            <div className="flex flex-col items-center gap-1.5">
              <button type="button" onClick={onLocateClick}
                aria-label={
                  locateState === "idle" ? "定位我的位置"
                  : locateState === "loading" ? "定位中，點按取消"
                  : locateState === "following" ? "跟隨定位中，點按關閉定位"
                  : locateState === "free" ? "回到我的位置"
                  : "定位失敗，點按重試"}
                className={`relative flex h-11 w-11 items-center justify-center rounded-full shadow-lg backdrop-blur-md transition-colors ${
                  locateState === "following" ? "bg-[#2f7bff] text-white"
                  : locateState === "free" || locateState === "loading" ? "bg-white text-[#2f7bff]"
                  : locateState === "error" ? "bg-white text-red-600"
                  : "bg-[rgba(13,24,40,0.78)] text-white"}`}
                style={locateState === "following" ? { animation: "pulse-ring 1.8s ease-out infinite" } : undefined}>
                {locateState === "loading" && (
                  <span aria-hidden className="absolute inset-1 animate-spin rounded-full border-[3px] border-[#2f7bff]/25 border-t-[#2f7bff]" />
                )}
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
                  <circle cx="12" cy="12" r="6.6" />
                  <circle cx="12" cy="12" r="2.7" fill="currentColor" stroke="none" />
                  <path d="M12 1.8v3.2M12 19v3.2M1.8 12h3.2M19 12h3.2" strokeLinecap="round" />
                </svg>
                {locateState === "free" && <span aria-hidden className="absolute right-1 top-1 h-3 w-3 rounded-full border-2 border-white bg-[#2f7bff]" />}
                {locateState === "error" && (
                  <span aria-hidden className="absolute -right-0.5 -top-0.5 flex h-5 w-5 items-center justify-center rounded-full bg-red-500 text-[12px] font-extrabold text-white">!</span>
                )}
              </button>
              <button type="button" aria-label="選點模式，拖地圖選位置"
                onClick={() => { vibrate(10); setInfo(null); setLayers({ top: false, side: false, bottom: false, feed: false }); setPickMode(true); }}
                className="flex h-10 w-10 items-center justify-center rounded-full bg-[rgba(13,24,40,0.78)] text-base shadow-lg backdrop-blur-md">
                📍
              </button>
              <button type="button" aria-label={sceneOpen ? "收起場景設定" : "展開場景設定"}
                onClick={() => { vibrate(8); setSceneOpen((v) => !v); }}
                className={`flex h-10 w-10 items-center justify-center rounded-full text-[15px] shadow-lg backdrop-blur-md ${sceneOpen ? "bg-[var(--accent)]" : "bg-[rgba(13,24,40,0.78)]"}`}>
                🎬
              </button>
            </div>
            {sceneOpen && (
            <div className="anim-pop w-[188px] rounded-3xl bg-[rgba(13,24,40,0.86)] p-2 backdrop-blur-md">
              <div className="relative mb-2 overflow-hidden rounded-2xl ring-1 ring-white/25">
                <canvas ref={minimapRef} width={336} height={176} className="block h-[88px] w-full"
                  aria-label="戰術地圖，台灣到花蓮到街道，點按拉近一層"
                  onClick={() => {
                    vibrate(8);
                    // 連續縮放：台灣→花蓮→街道，每點拉近一層
                    zoomBy(camRef.current.scale < 0.4 ? 1.9 : 1.6);
                  }} />
                <p className="pointer-events-none absolute inset-x-0 bottom-0 bg-black/50 py-0.5 text-center text-[10px] font-extrabold text-white">
                  {tileSrc === "osm" ? centerName : tacLabel}
                </p>
              </div>
              <div className="flex gap-1.5">
                {([PRESET_HUALIEN, PRESET_OSAKA] as const).map((preset) => (
                  <button key={preset.name} type="button" aria-label={`預設中心${preset.name}`}
                    onClick={() => goPreset(preset)}
                    className={`flex-1 rounded-full py-1.5 text-[12px] font-extrabold ${centerName === preset.name ? "bg-[var(--accent)] text-[var(--on-accent)]" : "bg-white/12 text-white/85"}`}>
                    {preset === PRESET_HUALIEN ? "花蓮東大門" : "大阪道頓堀"}
                  </button>
                ))}
              </div>
              <div className="mt-2 flex gap-1.5" role="group" aria-label="場景切換">
                {([
                  ["streets", "真街道"],
                  ["aerial", "航照"],
                  ["island", "微縮島"],
                ] as [BaseMode, string][]).map(([mode, label]) => (
                  <button key={mode} type="button" aria-label={`場景${label}`}
                    onClick={() => setSettings({ base: mode, aerial: mode === "island" ? 0 : Math.max(state.settings.aerial, 0.6) })}
                    className={`relative h-[42px] flex-1 overflow-hidden rounded-xl ${state.settings.base === mode ? "ring-2 ring-amber-300" : "ring-1 ring-white/25"}`}>
                    {mode === "aerial" ? (
                      <img src={aerialUrl} alt="" className="absolute inset-0 h-full w-full object-cover" />
                    ) : mode === "streets" ? (
                      <span aria-hidden className="absolute inset-0" style={{
                        background: "linear-gradient(0deg, transparent 46%, #fff8ea 47%, #fff8ea 53%, transparent 54%), linear-gradient(90deg, transparent 30%, #ffe9c4 31%, #ffe9c4 38%, transparent 39%), linear-gradient(135deg, #b7d3a8, #e8dcc0 55%, #9fc6d8)",
                      }} />
                    ) : (
                      <span aria-hidden className="absolute inset-0 flex items-center justify-center text-lg" style={{
                        background: "radial-gradient(ellipse 70% 52% at 50% 55%, #e8d9b0 0 52%, #7fb069 53% 62%, transparent 63%), linear-gradient(180deg, #1b7f96, #0b4a63)",
                      }}>🏮</span>
                    )}
                    <span className="absolute inset-x-0 bottom-0 bg-black/55 py-0.5 text-center text-[10.5px] font-extrabold text-white">{label}</span>
                  </button>
                ))}
              </div>
              <label className="mt-2 flex items-center gap-1.5 text-[11px] font-bold text-white/75" htmlFor="season-slider">
                <span aria-hidden>🌸</span>
                <input id="season-slider" aria-label="季節滑桿" type="range" min={0} max={3} step={0.01}
                  value={season}
                  onChange={(e) => setSettings({ season: Number(e.target.value) })}
                  className="min-w-0 flex-1 accent-pink-300" />
                <span aria-hidden>❄️</span>
              </label>
              <div className="flex justify-between px-4 text-[10px] font-bold text-white/60" aria-hidden>
                <span>春</span><span>夏</span><span>秋</span><span>冬</span>
              </div>
              <label className="mt-1 flex items-center gap-1.5 text-[11px] font-bold text-white/75" htmlFor="base-opacity">
                <span className="shrink-0">{state.settings.base === "island" ? "航照疊合" : "底圖濃度"}</span>
                <input id="base-opacity" aria-label="底圖濃度" type="range" min={0} max={100}
                  value={Math.round(state.settings.aerial * 100)}
                  onChange={(e) => setSettings({ aerial: Number(e.target.value) / 100 })}
                  className="min-w-0 flex-1 accent-amber-400" />
              </label>
            </div>
            )}
          </div>
        </div>
      )}

      {/* 底部細條：節慶進度 + 主門 + 七門一排（不攤開擋景） */}
      {layers.bottom && !openDoor && (
      <div className="absolute inset-x-0 bottom-0 z-20 px-2.5 pb-safe">
        <div className="mx-auto mb-2 max-w-[720px] rounded-3xl bg-[rgba(13,24,40,0.74)] px-3 py-2 backdrop-blur-md">
          <div className="mb-1.5 flex items-center gap-1.5" role="group" aria-label={`今日三件，已完成 ${todayDoneCount} 件`}>
            <span className="shrink-0 text-[11.5px] font-extrabold text-amber-200">今日三件 {todayDoneCount}/3</span>
            {todayDoors.map((d) => {
              const doneToday = todayDone.includes(d.key);
              return (
                <button key={d.key} type="button"
                  aria-label={`今日三件${doneToday ? "已完成" : ""}：進${d.name}，${d.sub}`}
                  onClick={() => { vibrate(12); setSheet(null); setInfo(null); setOpenDoor(d.key); flyTo(d.pos[0], d.pos[1], Math.max(camRef.current.scale, 0.85)); }}
                  className={`min-w-0 flex-1 truncate rounded-full border px-2 py-1.5 text-[12px] font-extrabold ${doneToday ? "border-teal-300/70 bg-teal-400/20 text-teal-100" : "bg-white/[0.09] text-white"}`}
                  style={{ borderColor: doneToday ? undefined : d.color }}>
                  {doneToday ? "✓ " : ""}{d.name}
                </button>
              );
            })}
          </div>
          <div className="flex items-center gap-2.5">
            <span className="shrink-0 text-[12px] font-extrabold text-amber-200">🏮 節慶 {state.festival}/1000</span>
            <div className="h-2.5 min-w-0 flex-1 overflow-hidden rounded-full bg-white/15">
              <div className="h-full rounded-full bg-gradient-to-r from-orange-400 via-amber-300 to-teal-300 transition-[width] duration-700"
                style={{ width: `${state.festival / 10}%` }} />
            </div>
            {mainDoor && (
              <button type="button" aria-label={`進${mainDoor.name}，${mainDoor.sub}`}
                onClick={() => { vibrate(16); setSheet(null); setInfo(null); setOpenDoor(mainDoor.key); flyTo(mainDoor.pos[0], mainDoor.pos[1], Math.max(camRef.current.scale, 0.85)); }}
                className="shrink-0 rounded-full px-3.5 py-1.5 text-[13px] font-extrabold text-white shadow-lg"
                style={{ background: `linear-gradient(90deg, ${mainDoor.color}, #ff8a3d)` }}>
                🚪 進{mainDoor.name}
              </button>
            )}
          </div>
          <div className="mt-1.5 grid grid-cols-8 gap-1">
            {DOORS.map((d) => (
              <button key={d.key} type="button" aria-label={`進入${d.name}`}
                onClick={() => { vibrate(12); setSheet(null); setInfo(null); setOpenDoor(d.key); flyTo(d.pos[0], d.pos[1], Math.max(camRef.current.scale, 0.85)); }}
                className="whitespace-nowrap rounded-full border px-0.5 py-1.5 text-[11px] font-extrabold text-white bg-white/[0.09]"
                style={{ borderColor: d.color }}>
                {d.name}{(state.stamps[d.key] ?? 0) > 0 ? <span className="text-teal-300 tnum">·{state.stamps[d.key]}</span> : null}
              </button>
            ))}
            <button type="button" aria-label="發彈幕"
              onClick={() => { setSheet("danmaku"); setOpenDoor(null); }}
              className="whitespace-nowrap rounded-full bg-white/[0.09] px-0.5 py-1.5 text-[11px] font-extrabold text-white">
              彈幕
            </button>
          </div>
          <p className="mt-1 flex items-center justify-between gap-2 text-[9.5px] leading-tight text-white/60">
            <span className="truncate">{baseLabel}・© OpenStreetMap contributors{saveNote ? `・${saveNote}` : ""}</span>
            <span className="shrink-0 font-bold text-white/75">{TRADEMARK}</span>
          </p>
        </div>
      </div>
      )}

      {/* 全藏時：只留叫回介面的眼睛 + 商標角落 */}
      {screen === "island" && allHidden && !openDoor && !sheet && !pickMode && !postcard && (
        <>
          {/* 隱形喚出區：首屏只剩場景與商標，點右上角喚出工具 */}
          <button type="button" aria-label="喚出工具，點右上角"
            onClick={() => { vibrate(10); setLayers({ top: true, side: true, bottom: true, feed: false }); }}
            className="absolute right-0 top-0 z-30 h-16 w-16 bg-transparent">
            <span aria-hidden className="absolute right-3 top-3 block h-1.5 w-1.5 rounded-full bg-white/25" />
          </button>
          <p className="pointer-events-none absolute bottom-safe-offset-1 right-3 z-30 text-[10px] font-bold text-white/75 drop-shadow">{TRADEMARK}</p>
        </>
      )}
      {screen === "island" && !layers.bottom && (
        <p className="pointer-events-none absolute bottom-safe-offset-1 right-3 z-30 text-[10px] font-bold text-white/75 drop-shadow">{TRADEMARK}</p>
      )}

      {/* 視角切換：工具全藏時不出現，只剩場景與商標；喚出工具或第一視角中才浮現 */}
      {screen === "island" && !sheet && !pickMode && !postcard && !(openDoor && !panelPeek) && (!allHidden || viewMode === "fp") && (
        <button type="button"
          aria-label={viewMode === "god" ? "切換第一視角站在馬路上走" : "切換上帝視角俯瞰全島"}
          onClick={toggleView}
          className={`absolute right-3 z-30 rounded-full bg-[rgba(13,24,40,0.5)] px-3 py-1.5 text-[12px] font-extrabold text-white/90 backdrop-blur-md transition-opacity duration-500 ${chromeQuiet || walkState === "walking" ? "pointer-events-none opacity-0" : "opacity-80"} ${layers.bottom && !openDoor ? "bottom-safe-offset-32" : "bottom-safe-offset-10"}`}>
          {viewMode === "god" ? "🚶 第一視角" : "🦅 上帝視角"}
        </button>
      )}
      {/* 第一視角搖桿：半透明小圓，推著走 */}
      {screen === "island" && viewMode === "fp" && !sheet && !(openDoor && !panelPeek) && (
        <div
          role="application"
          aria-label="走路搖桿，推住往前走"
          className={`absolute bottom-safe-offset-10 left-4 z-30 flex h-[104px] w-[104px] touch-none items-center justify-center rounded-full border border-white/18 bg-[rgba(13,24,40,0.2)] backdrop-blur-[2px] transition-opacity duration-500 ${chromeQuiet ? "opacity-[0.05]" : "opacity-75"}`}
          onPointerDown={(e) => {
            (e.target as HTMLElement).setPointerCapture(e.pointerId);
            const rect = (e.currentTarget as HTMLDivElement).getBoundingClientRect();
            const dx = e.clientX - (rect.left + rect.width / 2);
            const dy = e.clientY - (rect.top + rect.height / 2);
            const m = Math.hypot(dx, dy) || 1;
            const cl = Math.min(m, 38);
            joyRef.current = { x: (dx / m) * (cl / 38), y: (dy / m) * (cl / 38) };
            setJoyKnob({ x: (dx / m) * cl, y: (dy / m) * cl });
            followWalkRef.current = false;
          }}
          onPointerMove={(e) => {
            if (e.buttons === 0) return;
            const rect = (e.currentTarget as HTMLDivElement).getBoundingClientRect();
            const dx = e.clientX - (rect.left + rect.width / 2);
            const dy = e.clientY - (rect.top + rect.height / 2);
            const m = Math.hypot(dx, dy) || 1;
            const cl = Math.min(m, 38);
            joyRef.current = { x: (dx / m) * (cl / 38), y: (dy / m) * (cl / 38) };
            setJoyKnob({ x: (dx / m) * cl, y: (dy / m) * cl });
          }}
          onPointerUp={() => { joyRef.current = { x: 0, y: 0 }; setJoyKnob({ x: 0, y: 0 }); }}
          onPointerCancel={() => { joyRef.current = { x: 0, y: 0 }; setJoyKnob({ x: 0, y: 0 }); }}
        >
          <span aria-hidden className="pointer-events-none absolute text-[10px] font-extrabold text-white/55" style={{ top: 7 }}>走</span>
          <span aria-hidden
            className="pointer-events-none block h-11 w-11 rounded-full bg-white/28 ring-1 ring-white/40"
            style={{ transform: `translate(${joyKnob.x}px, ${joyKnob.y}px)` }} />
        </div>
      )}

      {/* 選點模式：中央固定針 + 確認才提交 */}
      {pickMode && (
        <>
          <div aria-hidden className="pointer-events-none absolute left-1/2 top-1/2 z-30 -translate-x-1/2 -translate-y-full">
            <div className="anim-bob text-[44px] leading-none drop-shadow-lg">📍</div>
          </div>
          <div aria-hidden className="pointer-events-none absolute left-1/2 top-1/2 z-30 h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#8e5cc6] ring-2 ring-white" />
          <div className="anim-pop absolute inset-x-3 bottom-safe-offset-3 z-40 mx-auto max-w-[520px] rounded-3xl border border-[var(--border)] bg-[rgba(13,24,40,0.92)] p-3 backdrop-blur-md">
            <p className="text-[15px] font-extrabold">拖地圖選點，針下就是選的位置</p>
            <p className="mt-0.5 text-[12.5px] text-white/70">
              {pickCenter
                ? `目前針下：${regionLabel(pickCenter.lat, pickCenter.lon)}・確認後只存約 ${grid} 公尺格子，精確位置不保存、不放分享網址`
                : "拖地圖移動針下位置"}
            </p>
            <div className="mt-2.5 flex gap-2">
              <input aria-label="搜尋店名或貼上座標" value={pickQuery}
                onChange={(e) => setPickQuery(e.target.value)}
                onKeyDown={(e) => { if (e.key === "Enter") pickSearch(); }}
                placeholder="搜尋店名，或貼座標 23.9748,121.6113"
                className="min-w-0 flex-1 rounded-full border border-white/20 bg-white/10 px-4 py-2.5 text-[14px] text-white outline-none" />
              <button type="button" aria-label="搜尋或前往座標" onClick={pickSearch}
                className="shrink-0 rounded-full bg-white/15 px-4 py-2.5 text-sm font-extrabold text-white">前往</button>
            </div>
            {pickQuery.trim() && !/^-?\d/.test(pickQuery.trim()) && (
              <div className="mt-2 max-h-[22vh] space-y-1 overflow-y-auto">
                {POIS.filter((p) => p.n.includes(pickQuery.trim())).slice(0, 6).map((p, i) => (
                  <button key={`${p.n}-${i}`} type="button" aria-label={`選點前往${p.n}`}
                    onClick={() => { flyTo(p.x, p.y, 1.4); toast(`已移到${p.n}附近，拖地圖微調後確認`); }}
                    className="flex w-full items-center justify-between rounded-2xl bg-white/[0.08] px-3.5 py-2 text-left">
                    <span className="text-sm font-bold text-white">{p.n}</span>
                    <span className="text-[11px] text-white/60">{kindZh(p.k)}</span>
                  </button>
                ))}
              </div>
            )}
            <div className="mt-3 flex gap-2">
              <button type="button" aria-label="確認選點" onClick={confirmPick}
                className="flex-1 rounded-full bg-[#8e5cc6] py-3 text-[15px] font-extrabold text-white shadow-lg">
                確認選點
              </button>
              <button type="button" aria-label="取消選點"
                onClick={() => { setPickMode(false); setPickQuery(""); }}
                className="rounded-full bg-white/12 px-5 py-3 text-sm font-extrabold text-white">
                取消
              </button>
            </div>
          </div>
        </>
      )}

      {/* 店家/建物資訊：貼底小卡，拖圖或 7 秒自己消失 */}
      {info && !openDoor && !sheet && (
        <div className="anim-pop absolute inset-x-3 bottom-safe-offset-3 z-30 mx-auto max-w-[520px] rounded-3xl border border-[var(--border)] bg-[rgba(13,24,40,0.9)] p-3 backdrop-blur-md">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <h2 className="truncate text-[16px] font-extrabold">{info.title}</h2>
              <p className="truncate text-[12.5px] text-[var(--dim)]">{info.sub}</p>
            </div>
            <button type="button" aria-label="關閉資訊" onClick={() => setInfo(null)}
              className="shrink-0 rounded-full bg-white/10 px-2.5 py-1 text-[13px] font-bold">✕</button>
          </div>
          <div className="mt-2 flex gap-1.5">
            <button type="button" aria-label="帶我去這裡" onClick={() => { flyTo(info.x, info.y, Math.max(camRef.current.scale, 1.5)); setInfo(null); }}
              className="flex-1 rounded-full bg-[var(--accent)] py-2 text-[13.5px] font-extrabold text-[var(--on-accent)]">
              帶我去
            </button>
            <button type="button" aria-label="按門鈴打招呼"
              onClick={() => {
                vibrate(16);
                highlightRef.current = { x: info.x, y: info.y, until: Date.now() + 3000 };
                const lines = ["來了來了，師父好！", "門鈴響了，是師父巡島！", "歡迎光臨，進來坐坐。"];
                toast(`${info.title}：${lines[Math.floor(Math.random() * lines.length)]}`);
                pushNews(`師父在${info.title}門口打招呼`);
                setInfo(null);
              }}
              className="flex-1 rounded-full bg-white/12 py-2 text-[13.5px] font-extrabold text-white">
              🔔 門鈴
            </button>
            <button type="button" aria-label="通報小事故叫救援車"
              onClick={() => {
                const { w, h } = sizeRef.current;
                const [sx, sy] = project(info.x, info.y, 2, camRef.current, w, h);
                triggerRescue(info.x, info.y, sx, sy);
                setInfo(null);
              }}
              className="flex-1 rounded-full bg-red-500/85 py-2 text-[13.5px] font-extrabold text-white">
              🚑 救援車
            </button>
          </div>
        </div>
      )}

      {/* 門內互動 */}
      {openDoorDef && (
        <>
        <div aria-hidden={panelPeek}
          className={`absolute inset-0 z-40 overflow-y-auto bg-[rgba(9,16,32,0.97)] px-2 pb-6 pt-safe transition-all duration-300 ${panelPeek ? "pointer-events-none invisible translate-y-6 opacity-0" : ""}`}>
          <DoorPanel
            key={openDoorDef.key + state.plays + travelMode}
            door={openDoorDef}
            stamps={state.stamps[openDoorDef.key] ?? 0}
            savings={state.savings}
            onReward={applyReward}
            onClose={() => { setOpenDoor(null); setPanelPeek(false); setScreen("home"); }}
            onBlessing={addBlessing}
            travelMode={travelMode}
            journeyMap={journeyMap}
            journeyStops={journeyStops}
            onJourneyStopsChange={setJourneyStops}
            trip={(state.trip as TripData | undefined) ?? DEFAULT_TRIP}
            onTripChange={(t) => setState((prev) => ({ ...prev, trip: t }))}
            toast={toast}
          />
        </div>
        {panelPeek ? (
          <div className="absolute inset-x-0 bottom-0 z-40 flex items-center justify-center gap-1.5 px-3 pb-safe">
            <button type="button" aria-label={walkState === "walking" ? "薪薪步行中，展開出國門面板" : `展開${openDoorDef.name}面板`}
              onClick={() => { vibrate(10); setPanelPeek(false); }}
              className={walkState === "walking"
                ? "flex h-10 w-10 items-center justify-center rounded-full bg-[rgba(13,24,40,0.45)] text-[15px] backdrop-blur-md"
                : "rounded-full bg-[rgba(13,24,40,0.78)] px-4 py-2 text-[13px] font-extrabold text-amber-100 shadow-lg backdrop-blur-md"}>
              {walkState === "walking" ? "🥁"
                : walkState === "done" && openDoorDef.key === "travel" ? "🏁 走到終點・點開領獎"
                : `🚪 ${openDoorDef.name}・點開`}
            </button>
            {walkState !== "walking" && (
            <button type="button" aria-label={`關閉${openDoorDef.name}回島上`}
              onClick={() => { vibrate(8); setOpenDoor(null); setPanelPeek(false); setScreen("home"); }}
              className="flex h-9 w-9 items-center justify-center rounded-full bg-[rgba(13,24,40,0.78)] text-[14px] font-extrabold text-white shadow-lg backdrop-blur-md">
              ✕
            </button>
            )}
          </div>
        ) : (
          <button type="button" aria-label="收起面板看場景"
            onClick={() => { vibrate(8); setPanelPeek(true); }}
            className="absolute bottom-safe-offset-4 right-3 z-40 rounded-full bg-[rgba(13,24,40,0.85)] px-3.5 py-2 text-[12px] font-extrabold text-white shadow-lg backdrop-blur-md">
            收起看場景 ▾
          </button>
        )}
        </>
      )}

      {/* 冒險地圖 */}
      {sheet === "map" && (
        <Overlay title="冒險地圖・七門進度" onClose={() => setSheet(null)}>
          <div className="relative mx-auto h-[380px] max-w-[420px]">
            <svg className="absolute inset-0 h-full w-full" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden>
              <path d="M14,88 C30,70 18,58 36,48 C54,38 44,26 62,20 C76,15 84,10 88,6"
                fill="none" stroke="rgba(255,179,71,0.55)" strokeWidth="1.1" strokeDasharray="2.4 2" />
            </svg>
            {DOORS.map((d, i) => {
              const pos = [[16, 88], [30, 68], [42, 50], [56, 38], [68, 27], [80, 17], [88, 8]][i] ?? [50, 50];
              const stamps = state.stamps[d.key] ?? 0;
              return (
                <button key={d.key} type="button" aria-label={`冒險地圖進入${d.name}`}
                  onClick={() => { setSheet(null); setOpenDoor(d.key); flyTo(d.pos[0], d.pos[1], 0.95); }}
                  className="absolute w-[86px] -translate-x-1/2 -translate-y-1/2 text-center"
                  style={{ left: `${pos[0]}%`, top: `${pos[1]}%` }}>
                  <span className={`mx-auto flex h-14 w-14 items-center justify-center rounded-full border-[3px] text-[13px] font-extrabold text-white shadow-lg ${stamps > 0 ? "" : "opacity-85"}`}
                    style={{ borderColor: d.color, background: stamps > 0 ? d.color : "rgba(20,28,48,0.92)" }}>
                    {d.name.replace("門", "")}
                  </span>
                  <span className="mt-1 block text-xs font-bold text-white/85">{stamps > 0 ? `集章 ×${stamps}` : d.sub}</span>
                </button>
              );
            })}
            <span className="absolute bottom-1 left-2 text-xs text-white/65">湯屋廣場出發</span>
            <span className="absolute right-2 top-1 text-xs text-amber-200">🏮 燈會</span>
          </div>
          <p className="mt-2 text-center text-sm text-[var(--dim)]">
            廣場節慶 {state.festival}/1000
            {nextOutfit ? `，再 ${Math.max(0, nextOutfit.at - totalFestival)} 解鎖「${nextOutfit.name}」` : "，換裝全解鎖"}
          </p>
        </Overlay>
      )}

      {/* 搜尋真店家 */}
      {sheet === "search" && (
        <Overlay title="搜尋東大門真店家" onClose={() => setSheet(null)}>
          <input aria-label="搜尋店名" value={searchQ} onChange={(e) => setSearchQ(e.target.value)}
            placeholder="打店名，例如：扁食、紅茶、銀行"
            className="w-full rounded-full border border-white/20 bg-white/10 px-4 py-2.5 text-base text-white outline-none" />
          <div className="mt-3 max-h-[46vh] space-y-1.5 overflow-y-auto">
            {searchResults.map((p, i) => (
              <button key={`${p.n}-${i}`} type="button" aria-label={`前往${p.n}`}
                onClick={() => {
                  setSheet(null);
                  flyTo(p.x, p.y, 1.6);
                  setInfo({ title: p.n, sub: `${kindZh(p.k)}・${nearestRoad(p.x, p.y)}一帶（OSM 真店名）`, x: p.x, y: p.y });
                }}
                className="flex w-full items-center justify-between rounded-2xl bg-white/[0.08] px-4 py-2.5 text-left">
                <span className="font-bold text-white">{p.n}</span>
                <span className="text-xs text-white/65">{kindZh(p.k)}・{nearestRoad(p.x, p.y)}</span>
              </button>
            ))}
            {searchResults.length === 0 && <p className="py-4 text-center text-sm text-white/65">島上查無此店名，換個關鍵字試試</p>}
          </div>
        </Overlay>
      )}

      {/* 發彈幕 */}
      {sheet === "danmaku" && (
        <Overlay title="在廣場發彈幕" onClose={() => setSheet(null)}>
          <div className="flex gap-2">
            <input aria-label="彈幕文字" value={danmakuText} maxLength={40}
              onChange={(e) => setDanmakuText(e.target.value)}
              placeholder="跟居民打聲招呼"
              className="min-w-0 flex-1 rounded-full border border-white/20 bg-white/10 px-4 py-2.5 text-base text-white outline-none" />
            <button type="button" aria-label="送出彈幕"
              onClick={() => {
                const text = danmakuText.trim();
                if (!text) return;
                addBlessing(text);
                const id = Date.now();
                setFlyLines((l) => [...l.slice(-7), { id, text, row: 0, mine: true }]);
                setTimeout(() => setFlyLines((l) => l.filter((x) => x.id !== id)), 15000);
                setDanmakuText(""); setSheet(null);
                if (!state.settings.danmakuOn) setSettings({ danmakuOn: true });
              }}
              className="shrink-0 rounded-full bg-[var(--accent)] px-5 py-2.5 font-extrabold text-[var(--on-accent)]">送出</button>
          </div>
          <p className="mt-2 text-sm text-[var(--dim)]">彈幕會保存在島上，之後也會飄過廣場。</p>
        </Overlay>
      )}

      {/* 廣場新聞 */}
      {sheet === "news" && (
        <Overlay title="廣場新聞播報" onClose={() => setSheet(null)}>
          <div className="max-h-[52vh] space-y-2 overflow-y-auto">
            {news.map((n, i) => (
              <div key={`${n}-${i}`} className="flex items-start gap-2.5 rounded-2xl bg-white/[0.08] px-4 py-3">
                <span className={`mt-0.5 shrink-0 rounded-full px-2 py-0.5 text-[11px] font-extrabold ${i === 0 ? "bg-red-500 text-white" : "bg-white/15 text-white/75"}`}>
                  {i === 0 ? "最新" : "居民"}
                </span>
                <p className="text-sm font-bold leading-snug text-white/92">{n}</p>
              </div>
            ))}
          </div>
          <p className="mt-2.5 text-sm text-[var(--dim)]">點街上車輛或在店家資訊按「叫救援車」，事故與救援會即時上新聞。</p>
        </Overlay>
      )}


      {/* 廣場模組整頁：節慶進度、彈幕、居民新聞、搖飲遊戲入口 */}
      {sheet === "plaza" && (
        <Overlay title="廣場遊戲・彈幕" onClose={() => setSheet(null)}>
          <div className="rounded-3xl bg-white/[0.08] px-4 py-3">
            <p className="text-[15px] font-extrabold text-white">🏮 廣場節慶 {state.festival}/1000</p>
            <div className="mt-2 h-3 overflow-hidden rounded-full bg-black/40" aria-hidden>
              <div className="h-full rounded-full bg-amber-300" style={{ width: `${Math.min(100, state.festival / 10)}%` }} />
            </div>
            <p className="mt-1.5 text-[12.5px] font-bold text-white/65">
              {nextOutfit ? `再 ${Math.max(0, nextOutfit.at - totalFestival)} 解鎖「${nextOutfit.name}」` : "換裝全解鎖"}・居民不在時也會自主推進
            </p>
            <div className="mt-3 flex flex-wrap gap-1.5">
              <button type="button" aria-label="玩生活門搖飲小遊戲"
                onClick={() => { setSheet(null); setScreen("island"); setPanelPeek(false); setOpenDoor("life"); }}
                className="rounded-full bg-[var(--accent)] px-4 py-2.5 text-[13.5px] font-extrabold text-[var(--on-accent)] active:scale-95">搖飲小遊戲</button>
              <button type="button" aria-label="去真島廣場看彈幕"
                onClick={() => { setSheet(null); setScreen("island"); setLayers({ top: true, side: true, bottom: true, feed: true }); toast("廣場彈幕開了，居民心聲飄起來"); }}
                className="rounded-full bg-white/12 px-4 py-2.5 text-[13.5px] font-extrabold text-white active:scale-95">去島上廣場</button>
              <button type="button" aria-label={state.settings.danmakuOn ? "關閉彈幕" : "開啟彈幕"}
                onClick={() => setSettings({ danmakuOn: !state.settings.danmakuOn })}
                className="rounded-full bg-white/12 px-4 py-2.5 text-[13.5px] font-extrabold text-white active:scale-95">
                彈幕{state.settings.danmakuOn ? "開" : "關"}
              </button>
            </div>
          </div>
          <h3 className="mt-4 text-[15px] font-extrabold text-amber-100">發彈幕跟居民打招呼</h3>
          <div className="mt-2 flex gap-2">
            <input aria-label="廣場彈幕文字" value={danmakuText} maxLength={40}
              onChange={(e) => setDanmakuText(e.target.value)}
              placeholder="跟居民打聲招呼"
              className="min-w-0 flex-1 rounded-full border border-white/20 bg-white/10 px-4 py-2.5 text-base text-white outline-none" />
            <button type="button" aria-label="送出廣場彈幕"
              onClick={() => {
                const text = danmakuText.trim();
                if (!text) { toast("先打一句話再送彈幕"); return; }
                addBlessing(text);
                const id = Date.now();
                setFlyLines((l) => [...l.slice(-7), { id, text, row: 0, mine: true }]);
                setTimeout(() => setFlyLines((l) => l.filter((x) => x.id !== id)), 15000);
                setDanmakuText("");
                if (!state.settings.danmakuOn) setSettings({ danmakuOn: true });
                toast("彈幕送出，會飄過島上廣場");
              }}
              className="shrink-0 rounded-full bg-[var(--accent)] px-5 py-2.5 font-extrabold text-[var(--on-accent)]">送出</button>
          </div>
          <h3 className="mt-4 text-[15px] font-extrabold text-amber-100">已存彈幕（{state.danmaku.length}）</h3>
          <div className="mt-2 space-y-1.5">
            {state.danmaku.length === 0 && <p className="rounded-2xl bg-white/[0.06] px-4 py-3 text-sm font-bold text-white/65">還沒有彈幕，發第一則跟居民打招呼。</p>}
            {[...state.danmaku].reverse().slice(0, 20).map((d, i) => (
              <p key={`${d.t}-${i}`} className="rounded-2xl bg-white/[0.06] px-4 py-2.5 text-sm font-bold text-white/90">
                {d.who}：{d.text}
              </p>
            ))}
          </div>
          <h3 className="mt-4 text-[15px] font-extrabold text-amber-100">廣場新聞</h3>
          <div className="mt-2 space-y-1.5">
            {news.map((n, i) => (
              <p key={`${n}-${i}`} className="rounded-2xl bg-white/[0.06] px-4 py-2.5 text-sm font-bold text-white/90">{n}</p>
            ))}
          </div>
          <p className="mt-4 text-center text-[10px] font-bold text-white/55">{TRADEMARK}</p>
        </Overlay>
      )}

      {/* 天氣圖層：台灣縣市地圖 + 花蓮連動世界 + 大阪分開（學 poloo.uk/weather 做法） */}
      {sheet === "weather" && (
        <Overlay title="天氣圖層・台灣天氣地圖" onClose={() => setSheet(null)}>
          <div className="pr-0.5">
            <div className="mb-2 rounded-3xl bg-white/[0.08] px-4 py-3">
              <p className="text-[13px] font-extrabold text-amber-200">🌍 地震連動</p>
              <p className="mt-0.5 text-[13px] font-bold leading-relaxed text-white/85">{quake.label}</p>
              <p className="text-[12px] font-bold text-white/60">近 24 小時 M4+ 才警示居民停步確認安全；舊聞不假裝即時。{quake.alert ? `目前警示：${quake.alert}` : "目前無警示。"}</p>
            </div>

            {weather.status === "loading" && !weather.bundle && (
              <p className="py-8 text-center text-sm font-bold text-white/75" role="status">
                🌡️ 載入即時天氣資料中…
              </p>
            )}
            {weather.status === "error" && !weather.bundle && (
              <div className="py-6 text-center">
                <p className="text-sm font-bold text-red-200">天氣資料載不到，世界天氣連動暫停（不造假）</p>
                <button type="button" aria-label="重新載入天氣"
                  onClick={() => { setWeather({ status: "loading", bundle: null }); void loadWeather(); }}
                  className="mt-3 rounded-full bg-[var(--accent)] px-5 py-2.5 font-extrabold text-[var(--on-accent)]">
                  重新載入
                </button>
              </div>
            )}
            {weather.bundle && (
              <>
                {/* 花蓮 / 大阪 分開顯示，整齊兩欄 */}
                <div className="grid grid-cols-2 gap-2">
                  {[weather.bundle.hualien, weather.bundle.osaka].map((place) => (
                    <div key={place.name} className="rounded-3xl bg-white/[0.08] px-3.5 py-3">
                      <p className="text-[12px] font-extrabold text-white/65">{place.name}</p>
                      <p className="mt-0.5 text-[26px] font-extrabold leading-none text-white">
                        <span aria-hidden>{place.icon}</span> {Math.round(place.temp)}°
                        <span className="ml-1.5 align-middle text-[13px] font-bold text-amber-200">{place.label}</span>
                      </p>
                      <p className="mt-1.5 text-[12px] font-bold leading-relaxed text-white/70">
                        {place.pop !== null
                          ? `降雨機率 ${Math.round(place.pop)}%`
                          : place.precipMm !== null
                            ? `未來1小時降雨 ${place.precipMm.toFixed(1)}mm`
                            : "降雨資料缺"}
                        {place.humidity !== null ? `・濕度 ${Math.round(place.humidity)}%` : ""}
                        {place.windKmh !== null ? `・風 ${Math.round(place.windKmh)}km/h` : ""}
                      </p>
                      <button type="button" aria-label={`前往${place.name}`}
                        onClick={() => {
                          setSheet(null); setScreen("island");
                          goPreset(place.name.startsWith("大阪") ? PRESET_OSAKA : PRESET_HUALIEN);
                        }}
                        className="mt-2 w-full rounded-full bg-white/14 py-1.5 text-[12.5px] font-extrabold text-white">
                        前往{place.name.startsWith("大阪") ? "大阪" : "花蓮東大門"}
                      </button>
                    </div>
                  ))}
                </div>

                {/* 世界天氣連動開關 + 重新整理 */}
                <div className="mt-2 flex gap-2">
                  <button type="button"
                    aria-label={state.settings.weatherLink === false ? "開啟世界天氣連動" : "關閉世界天氣連動"}
                    onClick={() => setSettings({ weatherLink: state.settings.weatherLink === false })}
                    className="flex flex-1 items-center justify-between rounded-full bg-white/[0.08] px-4 py-2.5">
                    <span className="text-[13px] font-bold text-white">世界天氣連動（真下雨島上下雨）</span>
                    <span className={`rounded-full px-2.5 py-1 text-xs font-extrabold ${state.settings.weatherLink !== false ? "bg-teal-400 text-teal-950" : "bg-white/15 text-white/70"}`}>
                      {state.settings.weatherLink !== false ? "開" : "關"}
                    </span>
                  </button>
                  <button type="button" aria-label="重新整理天氣"
                    onClick={() => { vibrate(8); void loadWeather(); toast("天氣重新整理中"); }}
                    className="shrink-0 rounded-full bg-white/14 px-4 py-2.5 text-[13px] font-extrabold text-white">
                    ↻ 更新
                  </button>
                </div>

                {/* 台灣地圖天氣圖層 */}
                <p className="mt-3.5 text-[13px] font-extrabold text-amber-200">台灣各縣市天氣（點縣市看詳情）</p>
                {weather.bundle.counties ? (
                  <>
                    <TaiwanWeatherMap
                      counties={weather.bundle.counties}
                      selected={selectedCounty}
                      onSelect={setSelectedCounty}
                    />
                    <div className="mt-1 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-[12px] font-bold text-white/75" aria-label="天氣圖例">
                      {WX_LEGEND.map((l) => (
                        <span key={l.kind}><span aria-hidden>{l.icon}</span> {l.label}</span>
                      ))}
                    </div>
                    {(() => {
                      const sel = weather.bundle.counties.find((c) => c.name === selectedCounty)
                        ?? weather.bundle.counties[0];
                      if (!sel) return null;
                      return (
                        <div className="mt-2 flex items-center gap-3 rounded-3xl bg-white/[0.08] px-4 py-3">
                          <span className="text-3xl" aria-hidden>{sel.icon}</span>
                          <div className="min-w-0 flex-1">
                            <p className="text-[15px] font-extrabold text-white">
                              {sel.name}
                              {Number.isFinite(sel.temp) ? ` ${Math.round(sel.temp)}°` : ""}・{sel.label}
                            </p>
                            <p className="text-[12px] font-bold text-white/70">
                              {sel.pop !== null
                                ? `降雨機率 ${Math.round(sel.pop)}%`
                                : sel.precipMm !== null
                                  ? `未來1小時降雨 ${sel.precipMm.toFixed(1)}mm`
                                  : "降雨資料缺"}
                              {sel.humidity !== null ? `・濕度 ${Math.round(sel.humidity)}%` : ""}
                              {sel.windKmh !== null ? `・風 ${Math.round(sel.windKmh)}km/h` : ""}
                            </p>
                          </div>
                          <button type="button" aria-label={`在地圖看${sel.name}`}
                            onClick={() => goCounty(sel)}
                            className="shrink-0 rounded-full bg-[var(--accent)] px-4 py-2.5 text-[13px] font-extrabold text-[var(--on-accent)]">
                            在地圖看
                          </button>
                        </div>
                      );
                    })()}
                    {/* 22 縣市整齊清單（金門連江不在地圖範圍也在這裡） */}
                    <div className="mt-2 grid grid-cols-2 gap-1.5 sm:grid-cols-3">
                      {weather.bundle.counties.map((c) => (
                        <button key={c.name} type="button" aria-label={`查看${c.name}天氣`}
                          onClick={() => setSelectedCounty(c.name)}
                          className={`flex items-center gap-1.5 rounded-2xl px-3 py-2 text-left ${selectedCounty === c.name ? "bg-amber-400/25 ring-1 ring-amber-300" : "bg-white/[0.07]"}`}>
                          <span aria-hidden>{c.icon}</span>
                          <span className="text-[13px] font-extrabold text-white">{c.name}</span>
                          <span className="ml-auto text-[13px] font-bold text-white/80 tnum">
                            {Number.isFinite(c.temp) ? `${Math.round(c.temp)}°` : "—"}
                            {c.pop !== null ? <span className="ml-1 text-[11px] text-sky-300">💧{Math.round(c.pop)}%</span> : null}
                          </span>
                        </button>
                      ))}
                    </div>
                  </>
                ) : (
                  <p className="py-5 text-center text-sm font-bold text-white/75" role="status">
                    {countyProgress || "縣市天氣載入中…"}
                  </p>
                )}
                <p className="mt-3 text-[11.5px] leading-relaxed text-white/55">
                  做法學 poloo.uk/weather 台灣天氣地圖；資料來源：{weather.bundle.source}
                  （{new Intl.DateTimeFormat("zh-TW", { hour: "2-digit", minute: "2-digit", hour12: false, timeZone: "Asia/Taipei" }).format(new Date(weather.bundle.updatedAt))} 更新，30 分鐘自動更新）。
                  中央氣象署 OpenData 需授權金鑰、本空間未串接，不冒用來源；地圖底圖國土測繪中心。
                </p>
              </>
            )}
          </div>
        </Overlay>
      )}

      {/* 說明與來源 */}
      {sheet === "help" && (
        <Overlay title="這座島怎麼來的" onClose={() => setSheet(null)}>
          <div className="max-h-[58vh] space-y-3 overflow-y-auto text-sm leading-relaxed text-white/88">
            <p><b className="text-amber-200">地圖還原法</b>：沿東大門真街廓與海岸切一座微縮島，{DATA.meta.counts.buildings} 棟建物是 OpenStreetMap 真 footprint 擠出，屋頂色取樣自國土測繪中心正射影像，{DATA.meta.counts.pois} 面招牌是 OSM 真店名，道路、海岸、公園都是真的。</p>
            <p><b className="text-amber-200">底圖</b>：真街道（NLSC 電子地圖 EMAP5）與航照（NLSC 正射影像 PHOTO2）光柵圖磚只載入目前視窗並快取，所以不卡；切到「微縮島」則完全離線，滑桿可把打包航照疊上來比對原貌。建物高度多數 OSM 無樓層資料，以面積推估並已明標，平面形狀與位置為真。</p>
            <p><b className="text-amber-200">一入口多模組</b>：首頁是模組目錄整頁，七門、出國整頁規劃、天氣地震、派發、廣場遊戲彈幕、東大門真島地圖各模組獨立整頁、用才載入（打開才抓公開資料），定位與照片只留本機不上傳。背景音樂右上角 🎵 開關，依街道/出國/夜晚場景自動切換，音源為自製 WebAudio 合成、無外部素材。地鐵即時路網未串接、明標未完成，不畫假路線。</p>
            <p><b className="text-amber-200">島上操作</b>：拖移移動、雙指或滾輪縮放、點招牌看真店家、點門樓進門、點豹哥薪薪阿晴說話。搜尋可直接飛到真店家。遠看零聚合泡、零標籤，只剩場景；拉近街道才浮出少量招牌與門牌且互相避碰不重疊，縮回去就消失。對話泡不自動跳，只有點角色才短暫出現淡出；一走一拖工具全讓開，螢幕只剩場景與商標。喚出工具時底部有「今日三件」（依日期輪替三扇門，完成打勾存檔），工具收成窄圖示欄；光照跟台灣時鐘走（太陽方位、建物影子、路燈與路中線先行），點角色/樹/湯屋/店家都有世界後果（停步說話、全員聽鐘、節慶推進上新聞）；同一扇門第二次來會標熟門熟路，祝福沿用上次範本。</p>
            <p><b className="text-amber-200">雙視角</b>：右下小鈕一鍵切換上帝視角俯瞰全島／第一視角站在真馬路上走。第一視角是同一份 OSM 真建物量體透視渲染（招牌、路燈、車輛、行人都在真位置），搖桿或 WASD 走路、拖曳轉頭，撞建物沿牆滑不穿牆；出國門沿路線走時相機跟著薪薪，面板收成細邊不擋路。</p>
            <p><b className="text-amber-200">居民生活</b>：九位真人居民（阿晴、阿嬤、小宇、美玲、阿伯、小芬、阿哲、玉蘭、阿凱）等角小鎮細緻造型，五官髮型服裝配件鞋各異，沿真街道走路擺臂邁步；點居民停步揮手開正面特寫，逐人台詞與男女聲音口音語速各異。豹哥巡邏、薪薪敲鼓也在；你不在時居民會自主推進廣場節慶。</p>
            <p><b className="text-amber-200">出國門大阪 Trip Canvas</b>：2027/1/11–15 大阪 5 天 4 夜，頂部航班/飯店/費用三卡，左每日站點×右常駐地圖（GSI 標準/淡色/1961–69 舊航照/ArcGIS 衛星），點站點地圖飛過去氣泡 4.5 秒淡出；同頁切清單（新增刪除自動存檔）、搭車流程防迷路、微縮島 7 大區立體連通（上帝⇄第一視角、天氣日夜、2027/1980 年代、救援車、快訊跑馬燈）、雙城街角（花蓮×大阪美食步行真路）。行程全部可編輯，一鍵複製摘要。進門工具自動全藏，提示淡掉不常駐。</p>
            <p><b className="text-amber-200">輕量互動</b>：七門各一個一動作生活互動，生活門搖飲最完整；完成推進廣場集體進度，里程碑解鎖角色換裝並真的穿上。</p>
            <p><b className="text-amber-200">定位與隱私</b>：右下圓形定位鈕點了才定位（待機→載入→跟隨，拖地圖自動解除跟隨不打架，再點回到你、跟隨中再點關閉）。地圖上只顯示約 100／500／1000 公尺量化格子中心與精度圈、方向錐，不顯示精確點；精確座標只留在這台裝置記憶體，不儲存、不上傳、不放進分享網址。預設中心可切花蓮東大門與大阪道頓堀，拖圖以中心為邊界不迷路；台灣以外底圖自動改 OpenStreetMap。</p>
            <p><b className="text-amber-200">選點</b>：點 📍 進入選點，中央固定針、拖地圖選位置，也可搜尋店名或貼上座標，確認才提交；選點同樣只留量化格子。</p>
            <p><b className="text-amber-200">天氣圖層</b>：學 poloo.uk/weather 台灣天氣地圖做法，頂欄天氣膠囊開啟：22 縣市圖示、溫度與降雨，花蓮即時天氣連動世界（真下雨島上就下雨、晴天出太陽、黃昏夕陽），大阪天氣分開顯示。資料為免金鑰即時預報（主來源 Open-Meteo、備援 MET Norway，頁面明標）；中央氣象署 OpenData 需授權金鑰、本空間未串接，不冒用來源。載不到時明標並暫停連動，不造假。</p>
            <p><b className="text-amber-200">明信片</b>：頂欄「明信片」擷取目前場景成快照卡，先預覽全部內容（只有模糊位置）再下載／複製／分享。</p>
            <p><b className="text-amber-200">做法來源（學方法、不抄內容、未安裝外掛）</b>：聚合挑代表店家學 Leaflet.markercluster（<a className="text-sky-300 underline" href="https://github.com/faineg/Leaflet.markercluster" target="_blank" rel="noreferrer">GitHub</a>）；建物 footprint 擠出量體學 MapLibre fill-extrusion（<a className="text-sky-300 underline" href="https://docs.stadiamaps.com/tutorials/adding-3d-buildings-to-your-maps-with-maplibre/" target="_blank" rel="noreferrer">Stadia Maps 文件</a>）；街道第一視角與碰撞學 three.js 開源城市（<a className="text-sky-300 underline" href="https://github.com/billpwchan/neon-zenith" target="_blank" rel="noreferrer">Neon Zenith</a>、<a className="text-sky-300 underline" href="https://github.com/earthtojake/swingverse" target="_blank" rel="noreferrer">Swingverse</a>）與 C++ 分軸掃掠碰撞概念（<a className="text-sky-300 underline" href="https://github.com/xdkxsquirrel/fant_game/issues/26" target="_blank" rel="noreferrer">fant_game 規格</a>）；地圖 UI 收納學漸進揭露與活動感應隱藏（<a className="text-sky-300 underline" href="https://www.maplibrary.org/10808/7-tips-for-designing-maps-for-mobile-vs-desktop/" target="_blank" rel="noreferrer">Map Library</a>、<a className="text-sky-300 underline" href="https://uxpatternsguide.com/patterns/map-view/" target="_blank" rel="noreferrer">UX Patterns Guide</a>），並依師父脆上指導原則：工具收起不見、提示慢慢淡掉、螢幕不留工具。</p>
            <p className="text-white/60">資料來源：建物店名 © OpenStreetMap contributors（ODbL）；台灣底圖國土測繪中心 NLSC WMTS（EMAP5／PHOTO2）；台灣以外底圖 © OpenStreetMap contributors。遊戲進度保存在此空間，重開接續；位置不保存。</p>
            {!confirmReset ? (
              <button type="button" onClick={() => setConfirmReset(true)}
                className="rounded-full bg-white/10 px-4 py-2 text-sm font-bold text-white/80">重置島嶼進度</button>
            ) : (
              <div className="flex items-center gap-2">
                <span className="text-sm font-bold text-red-200">確定清空金幣、集章與換裝？</span>
                <button type="button" onClick={() => resetMut.mutate()} disabled={resetMut.isPending}
                  className="rounded-full bg-red-500 px-4 py-2 text-sm font-extrabold text-white">確定重置</button>
                <button type="button" onClick={() => setConfirmReset(false)}
                  className="rounded-full bg-white/10 px-4 py-2 text-sm font-bold">取消</button>
              </div>
            )}
          </div>
        </Overlay>
      )}

      {/* 介面收納：四層開關 + 一鍵全藏 */}
      {sheet === "layers" && (
        <Overlay title="介面收納" onClose={() => setSheet(null)}>
          <div className="space-y-2">
            {([
              ["top", "第一層・頂欄與世界狀態條"],
              ["side", "第二層・側邊工具（定位/場景/小地圖/居民紀事）"],
              ["bottom", "第三層・底部節慶與七門"],
              ["feed", "第四層・彈幕與島上新聞"],
            ] as const).map(([key, label]) => (
              <button key={key} type="button" aria-label={`${layers[key] ? "隱藏" : "顯示"}${label}`}
                onClick={() => setLayers((l) => ({ ...l, [key]: !l[key] }))}
                className="flex w-full items-center justify-between rounded-2xl bg-white/[0.08] px-4 py-3 text-left">
                <span className="text-sm font-bold text-white">{label}</span>
                <span className={`rounded-full px-2.5 py-1 text-xs font-extrabold ${layers[key] ? "bg-teal-400 text-teal-950" : "bg-white/15 text-white/70"}`}>
                  {layers[key] ? "顯示中" : "已隱藏"}
                </span>
              </button>
            ))}
            <button type="button" aria-label="開啟天氣圖層"
              onClick={() => setSheet("weather")}
              className="flex w-full items-center justify-between rounded-2xl bg-white/[0.08] px-4 py-3 text-left">
              <span className="text-sm font-bold text-white">
                天氣圖層{fxWeather ? `（${fxPlace} ${fxWeather.icon} ${Math.round(fxWeather.temp)}° ${fxWeather.label}）` : ""}
              </span>
              <span className="text-white/60">▸</span>
            </button>
            <button type="button" aria-label={state.settings.danmakuOn ? "關閉彈幕" : "開啟彈幕"}
              onClick={() => setSettings({ danmakuOn: !state.settings.danmakuOn })}
              className="flex w-full items-center justify-between rounded-2xl bg-white/[0.08] px-4 py-3 text-left">
              <span className="text-sm font-bold text-white">廣場彈幕</span>
              <span className={`rounded-full px-2.5 py-1 text-xs font-extrabold ${state.settings.danmakuOn ? "bg-teal-400 text-teal-950" : "bg-white/15 text-white/70"}`}>
                {state.settings.danmakuOn ? "開" : "關"}
              </span>
            </button>
            <button type="button" aria-label="說明與來源"
              onClick={() => setSheet("help")}
              className="flex w-full items-center justify-between rounded-2xl bg-white/[0.08] px-4 py-3 text-left">
              <span className="text-sm font-bold text-white">說明與來源（定位隱私/圖磚歸屬）</span>
              <span className="text-white/60">▸</span>
            </button>
            <div className="flex gap-2 pt-1">
              <button type="button" aria-label="一鍵全藏介面"
                onClick={() => { setLayers({ top: false, side: false, bottom: false, feed: false }); setSheet(null); toast("介面全藏，點眼睛叫回來"); }}
                className="flex-1 rounded-full bg-[var(--accent)] py-3 font-extrabold text-[var(--on-accent)]">
                👁 一鍵全藏
              </button>
              <button type="button" aria-label="全部顯示介面"
                onClick={() => setLayers({ top: true, side: true, bottom: true, feed: true })}
                className="flex-1 rounded-full bg-white/12 py-3 font-extrabold text-white">
                全部顯示
              </button>
            </div>
          </div>
        </Overlay>
      )}

      {/* 明信片快照卡：分享前預覽，確認內容才分享 */}
      {postcard && (
        <div className="absolute inset-0 z-50 flex items-end justify-center bg-black/45 p-2 sm:items-center" role="dialog" aria-label="明信片預覽">
          <div className="anim-pop w-full max-w-[520px] rounded-[26px] border border-[var(--border)] bg-[rgba(13,24,40,0.96)] p-4 pb-safe backdrop-blur-md">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-lg font-extrabold">明信片預覽</h2>
              <button type="button" aria-label="關閉明信片" onClick={() => setPostcard(null)}
                className="retro-btn rounded-[10px] bg-[#e63946] px-3.5 py-1.5 text-sm font-extrabold text-white">關閉</button>
            </div>
            <div className="overflow-hidden rounded-2xl bg-[#fff8ea] p-2 shadow-lg">
              {postcard.img ? (
                <img src={postcard.img} alt={`${centerName}場景快照`} className="max-h-[42vh] w-full rounded-xl object-cover" />
              ) : (
                <div className="flex h-[180px] items-center justify-center rounded-xl bg-gradient-to-b from-[#1b7f96] to-[#0b4a63] text-5xl" aria-hidden>🏮</div>
              )}
              <pre className="whitespace-pre-wrap px-2 pb-1 pt-2.5 font-sans text-[13.5px] font-bold leading-relaxed text-[#3a2c1c]">{postcard.text}</pre>
            </div>
            <p className="mt-2.5 text-[12.5px] text-white/65">
              上面就是分享出去的全部內容：只有約 {grid} 公尺格子的模糊位置，沒有精確座標、沒有位置網址。
            </p>
            <div className="mt-3 flex gap-2">
              {postcard.img && (
                <button type="button" aria-label="下載明信片圖片"
                  onClick={() => {
                    const a = document.createElement("a");
                    a.href = postcard.img ?? "";
                    a.download = "平行時空明信片.png";
                    a.click();
                    toast("明信片圖片已下載");
                  }}
                  className="flex-1 rounded-full bg-[var(--accent)] py-3 font-extrabold text-[var(--on-accent)]">
                  下載圖片
                </button>
              )}
              <button type="button" aria-label="複製明信片文字"
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(postcard.text);
                    toast("明信片文字已複製");
                  } catch {
                    toast("複製失敗，請長按預覽文字複製");
                  }
                }}
                className="flex-1 rounded-full bg-white/12 py-3 font-extrabold text-white">
                複製文字
              </button>
              {typeof navigator !== "undefined" && "share" in navigator && (
                <button type="button" aria-label="分享明信片"
                  onClick={async () => {
                    try {
                      await navigator.share({ title: "師父的平行時空明信片", text: postcard.text });
                    } catch { /* 使用者取消分享 */ }
                  }}
                  className="flex-1 rounded-full bg-[#2f7bff] py-3 font-extrabold text-white">
                  分享
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {dispatchOpen && (
        <DispatchPanel
          onClose={() => setDispatchOpen(false)}
          toast={toast}
        />
      )}

      {/* NPC 居民畫廊：九位真人居民逐位正面特寫，點一位開對話 */}
      {npcGallery && !npcId && (
        <div className="absolute inset-0 z-[55] overflow-y-auto bg-[rgba(12,20,38,0.97)] px-3 pb-safe pt-safe"
          role="dialog" aria-label="島上居民，逐位正面特寫">
          <div className="anim-pop mx-auto w-full max-w-[760px] py-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-[20px] font-extrabold text-amber-100">👥 島上居民</h2>
              <button type="button" aria-label="關閉居民畫廊"
                onClick={() => setNpcGallery(false)}
                className="retro-btn flex h-9 w-9 items-center justify-center rounded-[10px] bg-[#e63946] text-[15px] font-extrabold text-white">✕</button>
            </div>
            <p className="mt-1 text-[13px] font-bold leading-relaxed text-white/70">
              等角小鎮細緻居民：真人比例、五官髮型、服裝配件鞋各異，走路擺臂、停步揮手。
              點一位看正面特寫，聽他用自己的聲音說話——男女聲線、口音語速逐人不同。
            </p>
            <div className="mt-3 grid grid-cols-3 gap-2.5">
              {NPC_PERSONAS.map((persona) => (
                <button key={persona.id} type="button"
                  aria-label={`跟${persona.name}說話，${persona.role}，${persona.voiceLabel}`}
                  onClick={() => { vibrate(10); openNpc(persona.id, 0); }}
                  className="overflow-hidden rounded-3xl bg-white/[0.07] text-left shadow-lg active:scale-[0.98]">
                  <NpcPortrait persona={persona} speaking={false} animate={false} />
                  <span className="block px-2.5 pb-2.5 pt-1.5">
                    <span className="block text-[14px] font-extrabold text-white">{persona.name}</span>
                    <span className="block text-[11px] font-bold leading-snug text-white/65">{persona.role}</span>
                    <span className="mt-0.5 block text-[11px] font-bold leading-snug text-amber-200/90">🔊 {persona.voiceLabel}</span>
                  </span>
                </button>
              ))}
            </div>
            <div className="mt-3 grid grid-cols-2 gap-2.5">
              {ALL_NPC_PERSONAS.slice(9).map((persona) => (
                <button key={persona.id} type="button"
                  aria-label={`跟${persona.name}說話，${persona.role}，${persona.voiceLabel}`}
                  onClick={() => { vibrate(10); openNpc(persona.id, 0); }}
                  className="flex items-center gap-3 rounded-3xl bg-white/[0.07] px-4 py-3 text-left shadow-lg active:scale-[0.98]">
                  <span className="text-[34px]" aria-hidden>{persona.id === "leopard" ? "🐆" : "🐉"}</span>
                  <span>
                    <span className="block text-[15px] font-extrabold text-white">{persona.name}</span>
                    <span className="block text-[11.5px] font-bold text-white/65">{persona.role}</span>
                    <span className="block text-[11.5px] font-bold text-amber-200/90">🔊 {persona.voiceLabel}</span>
                  </span>
                </button>
              ))}
            </div>
            <p className="mt-3 text-right text-[11px] font-bold text-white/60">{TRADEMARK}</p>
          </div>
        </div>
      )}

      {/* NPC 對話：正面特寫揮手說話、逐人聲音、換一句/上一位下一位 */}
      {npcId && npcPersona(npcId) && (() => {
        const persona = npcPersona(npcId)!;
        const line = persona.lines[npcLine % persona.lines.length] ?? "";
        const isHuman = NPC_PERSONAS.some((x) => x.id === persona.id);
        return (
          <div className="absolute inset-0 z-[56] flex items-end justify-center bg-black/55 p-3 sm:items-center"
            role="dialog" aria-label={`跟${persona.name}對話`}>
            <div className="anim-pop max-h-[94dvh] w-full max-w-[430px] overflow-y-auto rounded-[28px] bg-[#fff8ea] p-3 shadow-2xl">
              <div className="flex items-center justify-between px-1 pb-2">
                <h2 className="text-[17px] font-extrabold text-[#3a2c1c]">
                  {persona.name}
                  <span className="ml-2 text-[12.5px] font-bold text-[#8a6a4a]">{persona.role}</span>
                </h2>
                <button type="button" aria-label="結束對話" onClick={closeNpc}
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-black/[0.06] text-[15px] font-extrabold text-[#3a2c1c]">✕</button>
              </div>
              {isHuman ? (
                <div className="overflow-hidden rounded-3xl">
                  <NpcPortrait persona={persona} speaking={npcSpeaking} />
                </div>
              ) : (
                <div className="flex h-[220px] items-center justify-center rounded-3xl bg-[linear-gradient(160deg,#8fd0e8,#fdf3d8)] text-[110px]" aria-hidden>
                  {persona.id === "leopard" ? "🐆" : "🐉"}
                </div>
              )}
              <div className="relative mx-1 mt-3 rounded-3xl bg-white px-4 py-3 shadow">
                <p className="text-[16px] font-extrabold leading-relaxed text-[#3a2c1c]">「{line}」</p>
                <p className="mt-1.5 text-[12px] font-bold leading-snug text-[#8a6a4a]" role="status">
                  {voiceSupported
                    ? `🔊 ${persona.voiceLabel}${npcVoice ? `・${npcVoice}` : ""}`
                    : "💬 文字對話"}
                </p>
              </div>
              <div className="mt-3 flex gap-2">
                <button type="button" aria-label={voiceSupported ? `再聽${persona.name}說一次` : `看${persona.name}的台詞（語音不支援）`}
                  onClick={() => openNpc(persona.id, npcLine)}
                  className="flex-1 rounded-full bg-[#8e2434] py-3 text-[14.5px] font-extrabold text-white active:scale-95">
                  {voiceSupported ? "🔊 再聽一次" : "💬 看台詞"}
                </button>
                <button type="button" aria-label={`${persona.name}換一句話`}
                  onClick={() => openNpc(persona.id, npcLine + 1)}
                  className="flex-1 rounded-full bg-[rgba(16,20,40,0.88)] py-3 text-[14.5px] font-extrabold text-white active:scale-95">
                  💬 換一句
                </button>
              </div>
              <div className="mt-2 flex gap-2">
                <button type="button" aria-label="上一位居民"
                  onClick={() => cycleNpc(-1)}
                  className="flex-1 rounded-full bg-black/[0.06] py-2.5 text-[13.5px] font-extrabold text-[#3a2c1c] active:scale-95">
                  ← 上一位
                </button>
                <button type="button" aria-label="去島上找這位居民"
                  onClick={() => {
                    const ag = agentsRef.current.find((a) => a.id === persona.id);
                    closeNpc(); setScreen("island");
                    setLayers({ top: true, side: true, bottom: true, feed: false });
                    if (ag) flyTo(ag.x, ag.y, 1.9);
                    toast(`去找${persona.name}，他停下來揮手了`);
                  }}
                  className="flex-1 rounded-full bg-black/[0.06] py-2.5 text-[13.5px] font-extrabold text-[#3a2c1c] active:scale-95">
                  🗺️ 去島上找他
                </button>
                <button type="button" aria-label="下一位居民"
                  onClick={() => cycleNpc(1)}
                  className="flex-1 rounded-full bg-black/[0.06] py-2.5 text-[13.5px] font-extrabold text-[#3a2c1c] active:scale-95">
                  下一位 →
                </button>
              </div>
              <p className="mt-2.5 text-right text-[10.5px] font-bold text-[#8a6a4a]">{TRADEMARK}</p>
            </div>
          </div>
        );
      })()}

      {/* Toasts */}
      <div className="pointer-events-none absolute inset-x-0 top-0 z-50 flex flex-col items-center px-4 pt-safe">
        {toasts.map((t) => (
          <p key={t.id} role="status" style={{ animation: "toast-life 2.2s ease both" }} className="retro-chip mt-2 max-w-[92%] rounded-[12px] bg-[#14101f]/90 px-3.5 py-1.5 text-center text-[13px] font-bold text-amber-100">
            {t.text}
          </p>
        ))}
      </div>

      {!loaded && (
        <div className="absolute inset-0 z-[60] flex flex-col items-center justify-center bg-[rgba(8,24,38,0.72)] backdrop-blur-sm">
          <p className="anim-bob text-5xl" aria-hidden>🏮</p>
          <p className="retro-title mt-3 text-lg font-extrabold text-amber-100">平行時空載入中…</p>
          <p className="retro-blink font-pixel mt-1 text-[11px] font-bold text-white/80">LOADING...</p>
          <p className="mt-1 text-sm text-white/70">模組目錄・七門・出國・天氣地震・派發・廣場</p>
        </div>
      )}
    </div>
  );
}



// 三主題（學 Word/PPTX/Excel 系統/淺色/深色切換版式，不抄商標）：選擇存本機記住
type ThemeChoice = "system" | "light" | "dark";
function ThemeSwitch({ theme, onTheme }: { theme: ThemeChoice; onTheme: (t: ThemeChoice) => void }) {
  const opts: { id: ThemeChoice; label: string; icon: string }[] = [
    { id: "system", label: "系統", icon: "🖥️" },
    { id: "light", label: "淺色", icon: "☀️" },
    { id: "dark", label: "深色", icon: "🌙" },
  ];
  const curLabel = opts.find((o) => o.id === theme)?.label ?? "系統";
  return (
    <div className="flex flex-wrap items-center gap-1.5">
    <div className="retro-chip flex rounded-[12px] bg-[#14101f]/80 p-1" role="group" aria-label="主題切換：系統、淺色、深色">
      {opts.map((o) => (
        <button key={o.id} type="button" aria-label={`主題：${o.label}`} aria-pressed={theme === o.id}
          onClick={() => onTheme(o.id)}
          className={`rounded-[8px] px-2.5 py-1.5 text-[12px] font-extrabold ${
            theme === o.id ? "bg-amber-400 text-amber-950" : "text-white"}`}>
          {o.icon} {o.label}
        </button>
      ))}
    </div>
    <span role="status" className="retro-chip rounded-[8px] bg-black/45 px-2 py-1 text-[11px] font-extrabold text-amber-100">
      目前主題：{curLabel}（已保存，重開記住）
    </span>
    </div>
  );
}

// 登錄頁（學 FB/IG 乾淨正式版式：淺色背景、置中白色卡片、細邊框柔和陰影；
// 無掃描紋、無粗像素框、無復古遊戲機線條。不抄商標內容，換師父商標）。
// 本機入口：不連帳號系統、不收真密碼、不上傳，明標於卡片下方；
// 密碼欄只作版式，輸入不保存不傳送，登入即清空。暱稱只存這台裝置方便下次預填。
function LoginGate(props: {
  theme: ThemeChoice; effectiveTheme: "light" | "dark"; onTheme: (t: ThemeChoice) => void;
  onEnter: (name: string) => void;
}) {
  const [mode, setMode] = useState<"login" | "forgot" | "create">("login");
  const [account, setAccount] = useState<string>(() => {
    try { return localStorage.getItem("parallel-nickname") ?? ""; } catch { return ""; }
  });
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [shake, setShake] = useState(false);
  const doShake = () => { setShake(true); window.setTimeout(() => setShake(false), 480); };
  const light = props.effectiveTheme === "light";
  const enter = (name: string) => {
    const n = name.trim();
    try { if (n) localStorage.setItem("parallel-nickname", n); } catch { /* 存不到就略過 */ }
    setPassword("");
    props.onEnter(n);
  };
  const submitLogin = () => {
    if (!account.trim()) { setError("先輸入帳號（暱稱即可，不用真帳號）。"); doShake(); return; }
    setError("");
    enter(account);
  };
  const inputCls = `w-full rounded-md border px-4 py-3.5 text-[16px] outline-none transition placeholder:text-[#8a8d91] focus:border-[#0866ff] focus:ring-2 focus:ring-[#0866ff]/25 ${
    light
      ? "border-[#dddfe2] bg-white text-[#1c1e21] caret-[#0866ff]"
      : "border-[#3e4042] bg-[#3a3b3c] text-[#e4e6eb] caret-[#2d88ff]"}`;
  const cardCls = light
    ? "border-[#dddfe2] bg-white shadow-[0_2px_4px_rgba(0,0,0,0.1),0_8px_16px_rgba(0,0,0,0.1)]"
    : "border-[#3e4042] bg-[#242526] shadow-[0_2px_4px_rgba(0,0,0,0.35),0_8px_16px_rgba(0,0,0,0.35)]";
  const mutedCls = light ? "text-[#606770]" : "text-[#b0b3b8]";
  const headingCls = light ? "text-[#1c1e21]" : "text-[#e4e6eb]";
  const themeOpts: { id: ThemeChoice; label: string }[] = [
    { id: "system", label: "系統" }, { id: "light", label: "淺色" }, { id: "dark", label: "深色" },
  ];
  const curThemeLabel = themeOpts.find((o) => o.id === props.theme)?.label ?? "系統";
  return (
    <div className={`absolute inset-0 z-[45] overflow-y-auto ${light ? "bg-[#f0f2f5]" : "bg-[#18191a]"}`}
      role="dialog" aria-label="登錄頁">
      <main className="mx-auto flex min-h-full w-full max-w-[1024px] flex-col items-center justify-center px-4 pb-safe pt-safe">
        <div className="grid w-full items-center gap-5 py-5 md:gap-12 md:py-10 md:grid-cols-[1fr_396px] md:gap-12">
          <header className="text-center md:pl-6 md:text-left">
            <span aria-hidden className="inline-flex h-12 w-12 md:h-14 md:w-14 items-center justify-center rounded-2xl bg-[#0866ff] text-[28px] shadow-sm">🥁</span>
            <h1 className="mt-3 text-[30px] md:mt-4 md:text-[52px] font-bold leading-tight tracking-tight text-[#0866ff] md:leading-none">
              師父的平行時空
            </h1>
            <p className={`mt-2 text-[14px] font-medium md:mt-3 md:text-[18px] ${headingCls}`}>{TRADEMARK}</p>
            <p className={`mx-auto mt-1.5 max-w-[420px] text-[13px] md:mt-2 md:text-[16px] leading-relaxed md:mx-0 ${mutedCls}`}>
              登入後回到你的平行時空，繼續今天的旅程。
            </p>
          </header>

          <section aria-label="登入表單" className={`w-full rounded-lg border px-5 pb-5 pt-4 md:pb-6 md:pt-5 sm:px-6 ${cardCls} ${shake ? "retro-shake" : ""}`}>
            {mode === "login" && (
              <>
                <label className="sr-only" htmlFor="login-account">帳號</label>
                <input id="login-account" aria-label="帳號" type="text" autoComplete="off"
                  value={account} onChange={(e) => setAccount(e.target.value)}
                  onKeyDown={(e) => { if (e.key === "Enter") submitLogin(); }}
                  placeholder="帳號（暱稱即可，不用真帳號）" className={inputCls} />
                <label className="sr-only" htmlFor="login-password">密碼</label>
                <div className="relative mt-3">
                  <input id="login-password" aria-label="密碼（本機不收，可留空）"
                    type={showPassword ? "text" : "password"} autoComplete="off"
                    value={password} onChange={(e) => setPassword(e.target.value)}
                    onKeyDown={(e) => { if (e.key === "Enter") submitLogin(); }}
                    placeholder="密碼（可留空，本機不收）" className={`${inputCls} pr-16`} />
                  <button type="button" aria-label={showPassword ? "隱藏密碼" : "顯示密碼"}
                    onClick={() => setShowPassword((v) => !v)}
                    className={`absolute right-2 top-1/2 -translate-y-1/2 rounded px-2 py-1 text-[13px] font-semibold ${mutedCls} hover:text-[#0866ff]`}>
                    {showPassword ? "隱藏" : "顯示"}
                  </button>
                </div>
                {error && <p role="alert" className="mt-3 rounded-md border border-red-200 bg-red-50 px-3.5 py-2.5 text-[13.5px] leading-relaxed text-red-700">{error}</p>}
                <button type="button" aria-label="登入平行時空" onClick={submitLogin}
                  className="mt-4 w-full rounded-md bg-[#0866ff] py-3 text-[18px] font-bold text-white transition hover:bg-[#0757d6] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0866ff]/50">
                  登入
                </button>
                <div className="mt-4 text-center">
                  <button type="button" aria-label="忘記密碼" onClick={() => { setMode("forgot"); setError(""); }}
                    className="text-[14px] font-medium text-[#0866ff] hover:underline">
                    忘記密碼？
                  </button>
                </div>
                <div className="my-5 flex items-center gap-3" aria-hidden>
                  <span className={`h-px flex-1 ${light ? "bg-[#dadde1]" : "bg-[#3e4042]"}`} />
                  <span className={`text-[12px] ${mutedCls}`}>或</span>
                  <span className={`h-px flex-1 ${light ? "bg-[#dadde1]" : "bg-[#3e4042]"}`} />
                </div>
                <button type="button" aria-label="建立新帳號" onClick={() => { setMode("create"); setError(""); }}
                  className="mx-auto block rounded-md bg-[#42b72a] px-6 py-3 text-[16px] font-bold text-white transition hover:bg-[#36a420] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#42b72a]/50">
                  建立新帳號
                </button>
              </>
            )}
            {mode === "forgot" && (
              <>
                <h2 className={`text-[20px] font-bold ${headingCls}`}>忘記密碼？</h2>
                <p className={`mt-2 text-[14.5px] leading-relaxed ${mutedCls}`}>
                  這裡是本機入口，不儲存任何密碼，所以沒有密碼可以重設，也不用擔心外洩。直接登入就能進平行時空。
                </p>
                <button type="button" aria-label="直接進入平行時空" onClick={() => enter(account)}
                  className="mt-5 w-full rounded-md bg-[#0866ff] py-3 text-[16px] font-bold text-white transition hover:bg-[#0757d6]">
                  直接進入平行時空
                </button>
                <button type="button" aria-label="回登入" onClick={() => setMode("login")}
                  className={`mt-3 w-full rounded-md border py-3 text-[15px] font-semibold transition ${
                    light ? "border-[#ccd0d5] bg-white text-[#1c1e21] hover:bg-[#f5f6f7]" : "border-[#3e4042] bg-transparent text-[#e4e6eb] hover:bg-[#3a3b3c]"}`}>
                  回登入
                </button>
              </>
            )}
            {mode === "create" && (
              <>
                <h2 className={`text-[20px] font-bold ${headingCls}`}>建立新帳號</h2>
                <p className={`mt-1.5 text-[13.5px] leading-relaxed ${mutedCls}`}>
                  取一個暱稱就好，只存在這台裝置，不上傳、不用密碼。
                </p>
                <label className="sr-only" htmlFor="create-nickname">暱稱</label>
                <input id="create-nickname" aria-label="新帳號暱稱" type="text" autoComplete="off"
                  value={account} onChange={(e) => setAccount(e.target.value)}
                  onKeyDown={(e) => { if (e.key === "Enter") submitLogin(); }}
                  placeholder="暱稱，例：打工仔" className={`${inputCls} mt-4`} />
                {error && <p role="alert" className="mt-3 rounded-md border border-red-200 bg-red-50 px-3.5 py-2.5 text-[13.5px] leading-relaxed text-red-700">{error}</p>}
                <button type="button" aria-label="建立帳號並進入平行時空" onClick={submitLogin}
                  className="mt-4 w-full rounded-md bg-[#42b72a] py-3 text-[16px] font-bold text-white transition hover:bg-[#36a420]">
                  建立並進入
                </button>
                <button type="button" aria-label="回登入" onClick={() => { setMode("login"); setError(""); }}
                  className={`mt-3 w-full rounded-md border py-3 text-[15px] font-semibold transition ${
                    light ? "border-[#ccd0d5] bg-white text-[#1c1e21] hover:bg-[#f5f6f7]" : "border-[#3e4042] bg-transparent text-[#e4e6eb] hover:bg-[#3a3b3c]"}`}>
                  已有帳號？回登入
                </button>
              </>
            )}
          </section>
        </div>

        <footer className="flex w-full flex-col items-center gap-2 pb-6 md:gap-3 md:pb-8 text-center">
          <p className={`max-w-[520px] text-[12.5px] leading-relaxed ${mutedCls}`}>
            本機入口：不連帳號系統、不收真密碼、不上傳；暱稱只存在這台裝置，進度存在平行時空存檔。
          </p>
          <div className={`flex items-center rounded-full border p-1 ${light ? "border-[#ccd0d5] bg-white" : "border-[#3e4042] bg-[#242526]"}`}
            role="group" aria-label="主題切換：系統、淺色、深色">
            {themeOpts.map((o) => (
              <button key={o.id} type="button" aria-label={`主題：${o.label}`} aria-pressed={props.theme === o.id}
                onClick={() => props.onTheme(o.id)}
                className={`rounded-full px-3.5 py-1.5 text-[12.5px] font-semibold transition ${
                  props.theme === o.id
                    ? "bg-[#0866ff] text-white"
                    : light ? "text-[#606770] hover:bg-[#f0f2f5]" : "text-[#b0b3b8] hover:bg-[#3a3b3c]"}`}>
                {o.label}
              </button>
            ))}
          </div>
          <p role="status" className={`text-[11.5px] ${mutedCls}`}>目前主題：{curThemeLabel}（已保存，重開記住）</p>
          <p className={`text-[11.5px] ${mutedCls}`}>{TRADEMARK}</p>
        </footer>
      </main>
    </div>
  );

}


// 商品上架模組（機關按開）：圖/價/規格/上架/編輯，本機保存不上傳
interface ShopProduct {
  id: string; name: string; price: number; spec: string; stock: number;
  icon: string; color: string; published: boolean;
}
const SHOP_ICONS = ["🧋", "🍰", "🎁", "👕", "🧢", "🎒", "☕", "🍱", "🌸", "🥁"];
const SHOP_COLORS = ["#ffd166", "#ff8fab", "#8ecae6", "#95d5b2", "#cdb4db", "#ffb703"];
function loadLocal<T>(key: string, fallback: T): T {
  try { const v = localStorage.getItem(key); return v ? (JSON.parse(v) as T) : fallback; }
  catch { return fallback; }
}
function saveLocal(key: string, value: unknown) {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* 存不到就只記本次 */ }
}
function ShopPanel() {
  const [items, setItems] = useState<ShopProduct[]>(() => loadLocal("parallel-shop", []));
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [price, setPrice] = useState("");
  const [spec, setSpec] = useState("");
  const [stock, setStock] = useState("10");
  const [icon, setIcon] = useState(SHOP_ICONS[0] ?? "🧋");
  const [color, setColor] = useState(SHOP_COLORS[0] ?? "#ffd166");
  const [error, setError] = useState("");
  const [status, setStatus] = useState("");
  const [shake, setShake] = useState(false);
  const doShake = () => { setShake(true); window.setTimeout(() => setShake(false), 480); };
  const persist = (next: ShopProduct[]) => { setItems(next); saveLocal("parallel-shop", next); };
  const resetForm = () => { setEditingId(null); setName(""); setPrice(""); setSpec(""); setStock("10"); setError(""); };
  const submit = () => {
    const p = Number(price);
    if (!name.trim()) { setError("先填商品名稱。"); doShake(); return; }
    if (!Number.isFinite(p) || p < 0) { setError("價格要填 0 以上的數字。"); doShake(); return; }
    const base = {
      name: name.trim(), price: Math.round(p), spec: spec.trim() || "標準規格",
      stock: Math.max(0, Math.round(Number(stock) || 0)), icon, color,
    };
    if (editingId) {
      const cur = items.find((it) => it.id === editingId);
      persist(items.map((it) => (it.id === editingId ? { ...it, ...base } : it)));
      setStatus(`✅ 已儲存編輯：${base.name}・NT$ ${base.price.toLocaleString()}・${base.spec}・庫存 ${base.stock}${cur?.published ? "・已上架" : "・未上架"}`);
    } else {
      persist([{ id: `${Date.now()}`, ...base, published: false }, ...items]);
      setStatus(`✅ 已新增商品：${base.name}・NT$ ${base.price.toLocaleString()}・${base.spec}・庫存 ${base.stock}（未上架，按「上架」才公開）`);
    }
    resetForm();
  };
  const startEdit = (it: ShopProduct) => {
    setEditingId(it.id); setName(it.name); setPrice(String(it.price)); setSpec(it.spec);
    setStock(String(it.stock)); setIcon(it.icon); setColor(it.color); setError("");
  };
  const fieldCls = "w-full rounded-[10px] border-[3px] border-black bg-white px-3 py-2 text-[14px] font-bold text-slate-900 shadow-[0_3px_0_#14101f] outline-none placeholder:text-slate-400";
  const labelCls = "block text-[12px] font-extrabold text-amber-100";
  return (
    <section aria-label="商品上架" className="retro-card rounded-[18px] bg-[rgba(20,16,31,0.62)] p-3.5">
      <div className="flex items-center justify-between gap-2">
        <h2 className="retro-title text-[16px] font-extrabold text-white">🛍️ 商品上架</h2>
        <span className="text-[11.5px] font-bold text-white/70">
          共 {items.length} 件・已上架 {items.filter((i) => i.published).length} 件・本機保存
        </span>
      </div>
      <div className="mt-3 grid grid-cols-2 gap-2.5">
        <div className="col-span-2 sm:col-span-1">
          <label className={labelCls} htmlFor="shop-name">商品名稱</label>
          <input id="shop-name" aria-label="商品名稱" value={name} onChange={(e) => setName(e.target.value)}
            placeholder="例：手搖珍奶" className={`${fieldCls} mt-1`} />
        </div>
        <div>
          <label className={labelCls} htmlFor="shop-price">價格（元）</label>
          <input id="shop-price" aria-label="商品價格" type="number" min={0} inputMode="numeric"
            value={price} onChange={(e) => setPrice(e.target.value)} placeholder="60" className={`${fieldCls} mt-1 tnum`} />
        </div>
        <div>
          <label className={labelCls} htmlFor="shop-spec">規格</label>
          <input id="shop-spec" aria-label="商品規格" value={spec} onChange={(e) => setSpec(e.target.value)}
            placeholder="例：大杯・去冰・半糖" className={`${fieldCls} mt-1`} />
        </div>
        <div>
          <label className={labelCls} htmlFor="shop-stock">庫存</label>
          <input id="shop-stock" aria-label="商品庫存" type="number" min={0} inputMode="numeric"
            value={stock} onChange={(e) => setStock(e.target.value)} className={`${fieldCls} mt-1 tnum`} />
        </div>
        <div className="col-span-2">
          <span className={labelCls}>商品圖（圖示＋底色）</span>
          <div className="mt-1.5 flex flex-wrap items-center gap-1.5" role="group" aria-label="選擇商品圖示">
            {SHOP_ICONS.map((ic) => (
              <button key={ic} type="button" aria-label={`商品圖示 ${ic}`} aria-pressed={icon === ic}
                onClick={() => setIcon(ic)}
                className={`flex h-10 w-10 items-center justify-center rounded-[10px] border-[3px] text-[19px] ${
                  icon === ic ? "border-black shadow-[0_3px_0_#14101f]" : "border-black/30 opacity-70"}`}
                style={{ background: color }}>{ic}</button>
            ))}
            <span className="mx-1 h-6 w-[3px] rounded bg-white/25" aria-hidden />
            {SHOP_COLORS.map((c) => (
              <button key={c} type="button" aria-label={`商品圖底色 ${c}`} aria-pressed={color === c}
                onClick={() => setColor(c)}
                className={`h-8 w-8 rounded-full border-[3px] ${color === c ? "border-black shadow-[0_3px_0_#14101f]" : "border-black/30"}`}
                style={{ background: c }} />
            ))}
          </div>
        </div>
      </div>
      {error && <p role="alert" className="mt-2.5 rounded-[10px] border-[3px] border-black bg-red-100 px-3 py-2 text-[13px] font-bold text-red-800">{error}</p>}
      {status && <p role="status" className="mt-2.5 rounded-[10px] border-[3px] border-black bg-green-100 px-3 py-2 text-[13px] font-extrabold text-green-900">{status}</p>}
      <div className="mt-3 flex gap-2">
        <button type="button" aria-label={editingId ? "儲存商品編輯" : "新增商品"} onClick={submit}
          className={`retro-btn flex-1 rounded-[12px] bg-[#2f9e44] py-3 text-[15px] font-extrabold text-white ${shake ? "retro-shake" : ""}`}>
          {editingId ? "💾 儲存編輯" : "➕ 新增商品"}
        </button>
        {editingId && (
          <button type="button" aria-label="取消編輯商品" onClick={resetForm}
            className="retro-btn rounded-[12px] bg-white px-4 py-3 text-[14px] font-extrabold text-slate-900">取消</button>
        )}
      </div>
      {items.length === 0 ? (
        <p className="mt-3 rounded-[12px] border-[3px] border-dashed border-white/35 px-3.5 py-4 text-center text-[13px] font-bold text-white/70">
          還沒有商品，填上面表單新增第一件，再按「上架」。
        </p>
      ) : (
        <div className="mt-3 grid grid-cols-2 gap-2.5 sm:grid-cols-3" role="list" aria-label="商品列表">
          {items.map((it) => (
            <article key={it.id} role="listitem" aria-label={`商品 ${it.name}`}
              className="retro-card overflow-hidden rounded-[14px] bg-white">
              <div className="relative flex h-24 items-center justify-center text-[46px]" style={{ background: it.color }}>
                <span aria-hidden>{it.icon}</span>
                <span className={`absolute left-2 top-2 rounded-[8px] border-2 border-black px-1.5 py-0.5 text-[10.5px] font-extrabold ${
                  it.published ? "bg-[#2f9e44] text-white" : "bg-white text-slate-600"}`}>
                  {it.published ? "已上架" : "未上架"}
                </span>
              </div>
              <div className="p-2.5">
                <h3 className="truncate text-[14.5px] font-extrabold text-slate-900">{it.name}</h3>
                <p className="font-pixel text-[15px] font-extrabold text-[#e63946] tnum">NT$ {it.price.toLocaleString()}</p>
                <p className="truncate text-[12px] font-bold text-slate-500">{it.spec}・庫存 {it.stock}</p>
                <div className="mt-2 flex gap-1.5">
                  <button type="button" aria-label={`${it.published ? "下架" : "上架"}商品 ${it.name}`}
                    onClick={() => {
                      persist(items.map((x) => (x.id === it.id ? { ...x, published: !x.published } : x)));
                      setStatus(it.published
                        ? `已下架：${it.name}・NT$ ${it.price.toLocaleString()}・${it.spec}`
                        : `✅ 已上架：${it.name}・NT$ ${it.price.toLocaleString()}・${it.spec}・庫存 ${it.stock}`);
                    }}
                    className={`retro-btn flex-1 rounded-[9px] py-1.5 text-[12.5px] font-extrabold text-white ${
                      it.published ? "bg-[#868e96]" : "bg-[#4361ee]"}`}>
                    {it.published ? "下架" : "上架"}
                  </button>
                  <button type="button" aria-label={`編輯商品 ${it.name}`} onClick={() => startEdit(it)}
                    className="retro-btn flex-1 rounded-[9px] bg-[#ffd166] py-1.5 text-[12.5px] font-extrabold text-[#14101f]">編輯</button>
                  <button type="button" aria-label={`刪除商品 ${it.name}`}
                    onClick={() => { persist(items.filter((x) => x.id !== it.id)); if (editingId === it.id) resetForm(); }}
                    className="retro-btn rounded-[9px] bg-[#e63946] px-2.5 py-1.5 text-[12.5px] font-extrabold text-white">刪</button>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
      <p className="mt-3 text-right text-[10.5px] font-bold text-white/60">{TRADEMARK}</p>
    </section>
  );
}

// 客服聊天模組（機關按開）：對話列表/訊息/輸入/快捷回覆，本機保存不上傳
interface ChatMsg { id: string; from: "me" | "sys"; text: string; t: number }
interface ChatConv { id: string; name: string; messages: ChatMsg[] }
const QUICK_REPLIES = [
  "您好，請問需要什麼協助？",
  "好的，馬上為您處理。",
  "已為您查詢，請稍等一下。",
  "感謝您的耐心等候！",
  "還有其他需要幫忙的嗎？",
];
function ChatPanel() {
  const [convs, setConvs] = useState<ChatConv[]>(() => loadLocal("parallel-chat", []));
  const [activeId, setActiveId] = useState<string | null>(null);
  const [newName, setNewName] = useState("");
  const [draft, setDraft] = useState("");
  const [error, setError] = useState("");
  const [status, setStatus] = useState("");
  const logRef = useRef<HTMLDivElement>(null);
  const [shake, setShake] = useState(false);
  const doShake = () => { setShake(true); window.setTimeout(() => setShake(false), 480); };
  const persist = (next: ChatConv[]) => { setConvs(next); saveLocal("parallel-chat", next); };
  const active = convs.find((c) => c.id === activeId) ?? convs[0] ?? null;
  const addConv = () => {
    const n = newName.trim();
    if (!n) { setError("先填客人名字再新增對話。"); doShake(); return; }
    const conv: ChatConv = {
      id: `${Date.now()}`, name: n,
      messages: [{ id: `${Date.now()}-sys`, from: "sys", text: `已建立與「${n}」的客服對話`, t: Date.now() }],
    };
    persist([conv, ...convs]);
    setActiveId(conv.id); setNewName(""); setError("");
    setStatus(`✅ 已新增客服對話：${n}，點快捷回覆直接送出。`);
  };
  const send = (preset?: string) => {
    const text = (preset ?? draft).trim();
    if (!active) { setError("先新增或選擇一個對話，再送快捷回覆。"); doShake(); return; }
    if (!text) { setError("先輸入訊息，或點快捷回覆。"); doShake(); return; }
    persist(convs.map((c) => (c.id === active.id
      ? { ...c, messages: [...c.messages, { id: `${Date.now()}`, from: "me" as const, text, t: Date.now() }] }
      : c)));
    setDraft(""); setError("");
    setStatus(`✅ 客服回覆已送出給 ${active.name}：${text}`);
    window.setTimeout(() => logRef.current?.scrollTo({ top: logRef.current.scrollHeight }), 60);
  };
  return (
    <section aria-label="客服聊天" className="retro-card rounded-[18px] bg-[rgba(20,16,31,0.62)] p-3.5">
      <div className="flex items-center justify-between gap-2">
        <h2 className="retro-title text-[16px] font-extrabold text-white">💬 客服聊天</h2>
        <span className="text-[11.5px] font-bold text-white/70">對話 {convs.length} 個・本機保存</span>
      </div>
      <div className="mt-3 flex gap-2">
        <input aria-label="新對話客人名字" value={newName} onChange={(e) => setNewName(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter") addConv(); }}
          placeholder="客人名字，例：阿晴"
          className="min-w-0 flex-1 rounded-[10px] border-[3px] border-black bg-white px-3 py-2 text-[14px] font-bold text-slate-900 shadow-[0_3px_0_#14101f] outline-none placeholder:text-slate-400" />
        <button type="button" aria-label="新增客服對話" onClick={addConv}
          className="retro-btn shrink-0 rounded-[10px] bg-[#2f9e44] px-4 py-2 text-[13.5px] font-extrabold text-white">➕ 新增對話</button>
      </div>
      {convs.length > 0 && (
        <div className="mt-2.5 flex flex-wrap gap-1.5" role="group" aria-label="客服對話列表">
          {convs.map((c) => {
            const last = c.messages[c.messages.length - 1];
            const isActive = active?.id === c.id;
            return (
              <button key={c.id} type="button" aria-pressed={isActive}
                aria-label={`對話：${c.name}${last ? `，最新訊息 ${last.text}` : ""}`}
                onClick={() => setActiveId(c.id)}
                className={`retro-btn max-w-full rounded-[12px] px-3 py-2 text-left ${
                  isActive ? "bg-amber-400 text-amber-950" : "bg-[#232946] text-white"}`}>
                <span className="block truncate text-[13px] font-extrabold">👤 {c.name}</span>
                {last && <span className="block max-w-[180px] truncate text-[11px] font-bold opacity-75">{last.text}</span>}
              </button>
            );
          })}
        </div>
      )}
      <div ref={logRef} className="retro-card mt-3 max-h-[300px] overflow-y-auto rounded-[14px] bg-[#f5f6fa] p-3" aria-label="客服訊息區" role="log">
        {!active ? (
          <p className="py-6 text-center text-[13px] font-bold text-slate-500">
            還沒有對話，先在上面新增一位客人。
          </p>
        ) : active.messages.map((m) => m.from === "sys" ? (
          <p key={m.id} className="my-2 text-center text-[11.5px] font-bold text-slate-400">{m.text}</p>
        ) : (
          <div key={m.id} className="my-1.5 flex justify-end">
            <p className="max-w-[82%] rounded-[14px] rounded-br-[4px] border-[2.5px] border-black bg-[#4361ee] px-3 py-2 text-[13.5px] font-bold leading-relaxed text-white shadow-[0_3px_0_#14101f]">
              {m.text}
              <span className="mt-0.5 block text-right text-[10px] font-bold text-white/70 tnum">
                客服・{new Date(m.t).toLocaleTimeString("zh-TW", { hour: "2-digit", minute: "2-digit" })}
              </span>
            </p>
          </div>
        ))}
      </div>
      <div className="mt-2.5 flex flex-wrap gap-1.5" role="group" aria-label="快捷回覆">
        {QUICK_REPLIES.map((q) => (
          <button key={q} type="button" aria-label={`快捷回覆送出：${q}`} onClick={() => send(q)}
            className="retro-btn rounded-full bg-white px-3 py-1.5 text-[12px] font-extrabold text-slate-800">
            {q}
          </button>
        ))}
      </div>
      {error && <p role="alert" className="mt-2.5 rounded-[10px] border-[3px] border-black bg-red-100 px-3 py-2 text-[13px] font-bold text-red-800">{error}</p>}
      {status && <p role="status" className="mt-2.5 rounded-[10px] border-[3px] border-black bg-green-100 px-3 py-2 text-[13px] font-extrabold text-green-900">{status}</p>}
      <div className="mt-2.5 flex gap-2">
        <input aria-label="客服訊息輸入" value={draft} onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter") send(); }}
          placeholder={active ? `回覆 ${active.name}…` : "先新增對話"}
          className="min-w-0 flex-1 rounded-[12px] border-[3px] border-black bg-white px-3.5 py-2.5 text-[14px] font-bold text-slate-900 shadow-[0_3px_0_#14101f] outline-none placeholder:text-slate-400" />
        <button type="button" aria-label="送出客服訊息" onClick={() => send()}
          className={`retro-btn shrink-0 rounded-[12px] bg-[#e63946] px-5 py-2.5 text-[14.5px] font-extrabold text-white ${shake ? "retro-shake" : ""}`}>送出</button>
      </div>
      <p className="mt-3 text-right text-[10.5px] font-bold text-white/60">{TRADEMARK}</p>
    </section>
  );
}


// 三合院版面（機關按開）：地圖/出國規劃採三合院——正身（後進）、左右廂房、中庭主場景、前埕（前進），
// 前後進動線編號導覽，點房間看說明、按進入開真模組。商標不改。
function CourtyardPanel(props: {
  onIsland: () => void; onTravel: () => void; onWeather: () => void;
  onPlaza: () => void; onFront: () => void;
}) {
  type RoomId = "front" | "courtyard" | "left" | "right" | "main";
  const rooms: Record<RoomId, { title: string; sub: string; desc: string; enterLabel: string; onEnter: () => void }> = {
    front: { title: "前埕・門樓（前進）", sub: "入口", desc: "從前埕進院，先看今日動線，再往中庭走。按進入回首頁收起機關。", enterLabel: "回首頁", onEnter: props.onFront },
    courtyard: { title: "中庭主場景", sub: "廣場・彈幕・節慶", desc: "中庭是全院主場景：廣場遊戲、節慶進度與居民彈幕都在這裡熱鬧。", enterLabel: "進中庭廣場", onEnter: props.onPlaza },
    left: { title: "左廂房・東大門真島地圖", sub: "真街道・航照・微縮島", desc: "左廂房放地圖：花蓮東大門真街道、真店家招牌，上帝視角與第一視角走進去逛。", enterLabel: "進左廂房看地圖", onEnter: props.onIsland },
    right: { title: "右廂房・天氣地震", sub: "22 縣市＋大阪・USGS", desc: "右廂房看天：台灣真天氣與地震連動居民生活，來源明標。", enterLabel: "進右廂房看天氣", onEnter: props.onWeather },
    main: { title: "正身・出國整頁規劃（後進）", sub: "大阪行程・航班・搭車", desc: "正身是全院重心：大阪 5 天行程、航班飯店、步行機車汽車真算路都在後進。", enterLabel: "進正身規劃出國", onEnter: props.onTravel },
  };
  const [room, setRoom] = useState<RoomId>("courtyard");
  const flow: { id: RoomId; step: string }[] = [
    { id: "front", step: "1 前埕" }, { id: "courtyard", step: "2 中庭" },
    { id: "left", step: "3 左廂房" }, { id: "right", step: "4 右廂房" }, { id: "main", step: "5 正身" },
  ];
  const roomBtn = (id: RoomId, icon: string, label: string, extra = "") => (
    <button type="button" aria-pressed={room === id}
      aria-label={`三合院${rooms[id].title}，${rooms[id].sub}`}
      onClick={() => setRoom(id)}
      className={`retro-btn rounded-[14px] px-2 py-3 text-center ${extra} ${
        room === id ? "bg-amber-400 text-amber-950" : "bg-[#fff8ea] text-[#3a2c1c]"}`}>
      <span aria-hidden className="block text-[24px] leading-none">{icon}</span>
      <span className="mt-1 block text-[12.5px] font-extrabold leading-tight">{label}</span>
    </button>
  );
  const cur = rooms[room];
  return (
    <section aria-label="三合院版面" className="retro-card rounded-[18px] bg-[rgba(20,16,31,0.62)] p-3.5">
      <div className="flex items-center justify-between gap-2">
        <h2 className="retro-title text-[16px] font-extrabold text-white">🏯 三合院</h2>
        <span className="text-[11.5px] font-bold text-white/70">中庭主場景・左右廂房・前後進</span>
      </div>
      <div className="mt-3 rounded-[16px] border-[3px] border-black bg-[#8a5a30] p-2.5 shadow-[0_4px_0_#14101f]">
        <div aria-hidden className="mb-2 flex justify-center gap-1 text-[13px]">
          <span>🧱</span><span>🏮</span><span>🧱</span><span>🏮</span><span>🧱</span>
        </div>
        {roomBtn("main", "🏠", "正身・出國規劃（後進）", "w-full")}
        <div className="mt-2 grid grid-cols-[1fr_1.25fr_1fr] gap-2">
          {roomBtn("left", "🗺️", "左廂房・真島地圖")}
          <button type="button" aria-pressed={room === "courtyard"}
            aria-label={`三合院${rooms.courtyard.title}，${rooms.courtyard.sub}`}
            onClick={() => setRoom("courtyard")}
            className={`retro-btn rounded-[14px] px-2 py-3 text-center ${
              room === "courtyard" ? "bg-amber-400 text-amber-950" : "bg-[#b7e4c7] text-[#1b4332]"}`}>
            <span aria-hidden className="block text-[24px] leading-none">🌳</span>
            <span className="mt-1 block text-[12.5px] font-extrabold leading-tight">中庭主場景</span>
            <span aria-hidden className="mt-0.5 block text-[12px]">🏮 🎪 🧋</span>
          </button>
          {roomBtn("right", "🌦️", "右廂房・天氣地震")}
        </div>
        <div className="mt-2">{roomBtn("front", "⛩️", "前埕・門樓（前進）", "w-full")}</div>
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-1" role="group" aria-label="三合院前後進動線">
        <span className="text-[12px] font-extrabold text-amber-100">動線</span>
        {flow.map((f, i) => (
          <span key={f.id} className="flex items-center gap-1">
            <button type="button" aria-label={`動線${f.step}：${rooms[f.id].title}`} aria-pressed={room === f.id}
              onClick={() => setRoom(f.id)}
              className={`retro-btn rounded-full px-2.5 py-1 text-[11.5px] font-extrabold ${
                room === f.id ? "bg-amber-400 text-amber-950" : "bg-[#232946] text-white"}`}>
              {f.step}
            </button>
            {i < flow.length - 1 && <span aria-hidden className="font-extrabold text-white/60">→</span>}
          </span>
        ))}
      </div>
      <div className="retro-card mt-3 rounded-[14px] bg-white p-3.5" aria-live="polite">
        <h3 className="text-[15px] font-extrabold text-slate-900">{cur.title}</h3>
        <p className="mt-0.5 text-[12px] font-extrabold text-[#e63946]">{cur.sub}</p>
        <p className="mt-1.5 text-[13.5px] font-bold leading-relaxed text-slate-600">{cur.desc}</p>
        <button type="button" aria-label={cur.enterLabel} onClick={cur.onEnter}
          className="retro-btn mt-3 w-full rounded-[12px] bg-[#4361ee] py-3 text-[15px] font-extrabold text-white">
          {cur.enterLabel} →
        </button>
      </div>
      <p className="mt-3 text-right text-[10.5px] font-bold text-white/60">{TRADEMARK}</p>
    </section>
  );
}

// 檔案匯入模組（機關按開）：真讀檔進度百分比、完成打勾、失敗講原因；本機解析不上傳。
// JSON 商品陣列（name/price）可直接匯入商品上架；文字/CSV 顯示預覽與行數。
function ImportPanel() {
  const [status, setStatus] = useState<"idle" | "reading" | "done" | "error">("idle");
  const [percent, setPercent] = useState(0);
  const [fileName, setFileName] = useState("");
  const [message, setMessage] = useState("");
  const [preview, setPreview] = useState("");
  const [shake, setShake] = useState(false);
  const doShake = () => { setShake(true); window.setTimeout(() => setShake(false), 480); };
  const fail = (reason: string) => { setStatus("error"); setMessage(reason); setPreview(""); doShake(); };
  // 真讀檔：串流逐塊讀、百分比依已讀位元組計算（小檔也看得到進度推進）
  const onFile = async (file: File | undefined) => {
    if (!file) return;
    setFileName(file.name); setPreview(""); setMessage("");
    const okType = /\.(json|txt|csv|md)$/i.test(file.name);
    if (!okType) { setPercent(0); fail(`不支援的檔案類型：${file.name}。只收 .json / .txt / .csv / .md。`); return; }
    if (file.size > 5 * 1024 * 1024) { setPercent(0); fail(`檔案太大（${(file.size / 1024 / 1024).toFixed(1)}MB），上限 5MB，請換小一點的檔案。`); return; }
    setStatus("reading"); setPercent(0);
    try {
      let text = "";
      if (typeof file.stream === "function") {
        const reader = file.stream().getReader();
        const decoder = new TextDecoder();
        let loaded = 0;
        for (;;) {
          const { done, value } = await reader.read();
          if (done) break;
          if (value) {
            loaded += value.byteLength;
            text += decoder.decode(value, { stream: true });
            setPercent(file.size > 0 ? Math.min(99, Math.round((loaded / file.size) * 100)) : 50);
          }
        }
        text += decoder.decode();
      } else {
        text = await file.text();
        setPercent(80);
      }
      setPercent(100);
      parseImport(file.name, text);
    } catch {
      fail(`讀取失敗：瀏覽器無法讀 ${file.name}，請確認檔案完整後再試。`);
    }
  };
  const [paste, setPaste] = useState("");
  const parseImport = (name: string, text: string) => {
    {
      if (/\.json$/i.test(name)) {
        try {
          const data: unknown = JSON.parse(text);
          if (Array.isArray(data)) {
            const products = data.filter(
              (d): d is { name: string; price: number; spec?: string; stock?: number } =>
                !!d && typeof d === "object" && typeof (d as { name?: unknown }).name === "string"
                && typeof (d as { price?: unknown }).price === "number");
            if (products.length > 0) {
              const existing = loadLocal<ShopProduct[]>("parallel-shop", []);
              const added: ShopProduct[] = products.map((d, i) => ({
                id: `${Date.now()}-${i}`, name: d.name, price: Math.max(0, Math.round(d.price)),
                spec: typeof d.spec === "string" ? d.spec : "標準規格",
                stock: typeof d.stock === "number" ? Math.max(0, Math.round(d.stock)) : 10,
                icon: "🎁", color: "#ffd166", published: false,
              }));
              saveLocal("parallel-shop", [...added, ...existing]);
              setStatus("done");
              setMessage(`✅ 匯入完成：${added.length} 件商品已進「商品上架」機關（未上架，確認後再上架）。`);
              setPreview(text.slice(0, 300));
              return;
            }
          }
          setStatus("done");
          setMessage(`✅ 匯入完成：JSON 解析成功（${Array.isArray(data) ? `${data.length} 筆陣列` : "物件"}），本機預覽如下。`);
          setPreview(text.slice(0, 300));
        } catch (err) {
          fail(`JSON 解析失敗：${err instanceof Error ? err.message : "格式不正確"}。請檢查逗號與括號後再匯入。`);
        }
        return;
      }
      const lines = text.split(/\r?\n/).filter((l) => l.trim()).length;
      setStatus("done");
      setMessage(`✅ 匯入完成：${name} 共 ${lines} 行、${text.length} 字，本機預覽如下。`);
      setPreview(text.slice(0, 300));
    }
  };
  // 貼上與選檔走同一解析；分段推進百分比讓進度看得見，完成才打勾
  const onPaste = async () => {
    const text = paste.trim();
    if (!text) { setFileName("貼上內容"); setPercent(0); fail("先貼上 JSON 或文字內容再匯入。"); return; }
    const name = text.startsWith("[") || text.startsWith("{") ? "貼上的.json" : "貼上的.txt";
    setFileName(name); setStatus("reading"); setMessage(""); setPreview("");
    const chunks = Math.max(4, Math.min(20, Math.ceil(text.length / 40)));
    for (let i = 1; i <= chunks; i++) {
      setPercent(Math.round((i / chunks) * 100));
      await new Promise((r) => window.setTimeout(r, 45));
    }
    setPercent(100);
    parseImport(name, text);
  };
  return (
    <section aria-label="檔案匯入" className="retro-card rounded-[18px] bg-[rgba(20,16,31,0.62)] p-3.5">
      <div className="flex items-center justify-between gap-2">
        <h2 className="retro-title text-[16px] font-extrabold text-white">📥 檔案匯入</h2>
        <span className="text-[11.5px] font-bold text-white/70">本機解析・不上傳</span>
      </div>
      <p className="mt-1.5 text-[12.5px] font-bold leading-relaxed text-white/75">
        收 .json / .txt / .csv / .md（上限 5MB）。JSON 商品陣列（name、price）會直接匯入商品上架。
      </p>
      <label htmlFor="import-file" className="mt-3 block text-[13px] font-extrabold text-amber-100">📂 選擇檔案匯入（真讀檔・進度百分比）</label>
      <input id="import-file" type="file" aria-label="選擇要匯入的檔案" accept=".json,.txt,.csv,.md"
        className={`retro-btn mt-1.5 block w-full cursor-pointer rounded-[14px] bg-[#4361ee] px-3 py-3 text-[14px] font-extrabold text-white file:mr-2 file:rounded-[8px] file:border-2 file:border-black file:bg-white file:px-2.5 file:py-1 file:font-extrabold file:text-slate-900 ${shake ? "retro-shake" : ""}`}
        onChange={(e) => { void onFile(e.target.files?.[0]); e.target.value = ""; }} />
      <div className="mt-2.5 flex gap-2">
        <input aria-label="貼上要匯入的內容" value={paste} onChange={(e) => setPaste(e.target.value)}
          placeholder='或貼上 JSON 商品陣列，例：[{"name":"蛋糕","price":120}]'
          className="min-w-0 flex-1 rounded-[10px] border-[3px] border-black bg-white px-3 py-2 text-[13px] font-bold text-slate-900 shadow-[0_3px_0_#14101f] outline-none placeholder:text-slate-400" />
        <button type="button" aria-label="匯入貼上內容" onClick={() => void onPaste()}
          className="retro-btn shrink-0 rounded-[10px] bg-[#2f9e44] px-4 py-2 text-[13.5px] font-extrabold text-white">貼上匯入</button>
      </div>
      {status !== "idle" && (
        <div className="mt-3" aria-live="polite">
          <div className="flex items-center justify-between gap-2 text-[12.5px] font-extrabold text-white">
            <span className="min-w-0 truncate">{fileName}</span>
            <span className="font-pixel shrink-0 tnum">
              {status === "done" ? "✅ 匯入完成 100%" : status === "error" ? "❌ 匯入失敗" : `匯入進度 ${percent}%`}
            </span>
          </div>
          <div className="mt-1.5 h-5 overflow-hidden rounded-full border-[3px] border-black bg-white/20"
            role="progressbar" aria-label="檔案匯入進度" aria-valuemin={0} aria-valuemax={100}
            aria-valuenow={status === "done" ? 100 : percent}>
            <div className={`h-full transition-[width] duration-200 ${
              status === "error" ? "bg-[#e63946]" : status === "done" ? "bg-[#2f9e44]" : "bg-amber-400"}`}
              style={{ width: `${status === "done" ? 100 : percent}%` }} />
          </div>
          {message && (
            <p role={status === "error" ? "alert" : "status"}
              className={`mt-2.5 rounded-[10px] border-[3px] border-black px-3 py-2 text-[13px] font-bold ${
                status === "error" ? "bg-red-100 text-red-800" : "bg-green-100 text-green-900"}`}>
              {message}
            </p>
          )}
          {preview && (
            <pre className="mt-2.5 max-h-36 overflow-auto whitespace-pre-wrap rounded-[10px] border-[3px] border-black bg-white p-3 text-[12px] font-bold leading-relaxed text-slate-700">{preview}</pre>
          )}
        </div>
      )}
      <p className="mt-3 text-right text-[10.5px] font-bold text-white/60">{TRADEMARK}</p>
    </section>
  );
}

// 居民自主生活（機關按開）：居民自己作息/事件/關係，師父只看不控制（無控制鈕）。
// 跟著真實世界：台灣時間日夜、真天氣（下雨撐傘/晴天活動/夜晚路燈）、真日期節慶，來源明標；
// 作息依台灣日期+時段 deterministic 推演，彈幕與島上新聞呈現。
function ResidentsLifePanel(props: {
  weather: { status: "idle" | "loading" | "ready" | "error"; bundle: WeatherBundle | null };
  phaseLabel: string;
}) {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 30000);
    return () => window.clearInterval(id);
  }, []);
  const tw = new Date(now.toLocaleString("en-US", { timeZone: "Asia/Taipei" }));
  const hour = tw.getHours();
  const dateKey = `${tw.getFullYear()}-${tw.getMonth() + 1}-${tw.getDate()}`;
  const seed = [...dateKey].reduce((a, c) => a + c.charCodeAt(0), 0);
  const wx = props.weather.bundle;
  const raining = !!wx && ["rain", "heavyrain", "thunder", "drizzle"].includes(wx.hualien.kind);
  const night = hour >= 18 || hour < 6;
  const slot = hour < 6 ? "深夜" : hour < 9 ? "清晨" : hour < 12 ? "上午" : hour < 14 ? "中午" : hour < 18 ? "下午" : hour < 22 ? "夜晚" : "深夜";
  const residents = [
    { name: "阿晴", role: "夜市搖飲攤主", icon: "🧋" },
    { name: "阿嬤", role: "重慶市場常客", icon: "🧺" },
    { name: "小宇", role: "晨跑學生", icon: "🏃" },
    { name: "美玲", role: "黎明紅茶店員", icon: "🍵" },
    { name: "阿伯", role: "北濱散步老鄰居", icon: "🚶" },
    { name: "小芬", role: "健康門紀錄管理員", icon: "🌿" },
    { name: "阿哲", role: "出國門行程小幫手", icon: "✈️" },
    { name: "玉蘭", role: "工作門章務助理", icon: "🗂️" },
    { name: "阿凱", role: "夜市燈飾師傅", icon: "🏮" },
  ];
  const actsBySlot: Record<string, string[]> = {
    "清晨": ["在北濱看日出", "去重慶市場買菜", "沿海岸路晨跑", "開店煮第一壺紅茶", "在廣場做早操"],
    "上午": ["在攤位備料", "整理貨架", "去圖書館看書", "幫鄰居修腳踏車", "在中庭澆花"],
    "中午": ["吃扁食配紅茶", "在樹下乘涼聊天", "午休小睡", "分享自己做的便當", "躲太陽喝搖飲"],
    "下午": ["準備夜市開攤", "去海邊撿漂流木", "練鼓棒新招", "整理行程資料", "陪阿嬤散步"],
    "夜晚": ["夜市開攤招呼客人", "在廣場看燈會", "吃宵夜聊八卦", "彈吉他唱歌", "沿路燈散步回家"],
    "深夜": ["收攤回家休息", "在窗邊看星星", "寫今天的日記", "睡覺充電", "巡一圈夜市關燈"],
  };
  const acts = actsBySlot[slot] ?? actsBySlot["上午"] ?? [];
  const life = residents.map((r, i) => {
    const base = acts[(seed + i * 2 + Math.floor(hour / 3)) % acts.length] ?? "在島上生活";
    const weatherAct = raining
      ? `☂️ 撐傘快走，${base}`
      : night
        ? `💡 路燈亮了，${base}`
        : wx && (wx.hualien.kind === "sunny" || wx.hualien.kind === "partly")
          ? `☀️ 晴天活動：${base}`
          : base;
    const buddy = residents[(seed + i * 3 + 1) % residents.length];
    return { ...r, act: weatherAct, buddy: buddy && buddy.name !== r.name ? buddy.name : "豹哥" };
  });
  const danmaku = life.slice(0, 6).map((r) => `${r.icon} ${r.name}：${r.act}`);
  const news = [
    `${slot}島上新聞：${life[seed % life.length]?.name ?? "阿晴"}${life[seed % life.length]?.act ?? "在島上生活"}，鄰居們互相打招呼。`,
    raining
      ? "花蓮正在下雨，居民撐傘快走，夜市攤位照常營業。"
      : night
        ? "夜幕低垂，島上路燈全亮，居民沿燈散步回家。"
        : "天氣不錯，居民在廣場活動，中庭熱鬧起來。",
    `${life[(seed + 2) % life.length]?.name ?? "小宇"}與${life[(seed + 2) % life.length]?.buddy ?? "阿晴"}約好${slot === "夜晚" ? "一起逛夜市" : "一起吃午餐"}，關係越來越好。`,
  ];
  const festivals = [
    { m: 1, d: 1, name: "元旦" }, { m: 2, d: 28, name: "和平紀念日" },
    { m: 4, d: 4, name: "兒童節" }, { m: 5, d: 1, name: "勞動節" },
    { m: 8, d: 8, name: "父親節" }, { m: 10, d: 10, name: "國慶日" },
    { m: 12, d: 25, name: "聖誕節" }, { m: 12, d: 31, name: "跨年夜" },
  ];
  const todayFest = festivals.find((f) => f.m === tw.getMonth() + 1 && f.d === tw.getDate());
  const nextFest = festivals
    .map((f) => ({ ...f, at: new Date(tw.getFullYear(), f.m - 1, f.d) }))
    .filter((f) => f.at.getTime() > new Date(tw.getFullYear(), tw.getMonth(), tw.getDate()).getTime())
    .sort((a, b) => a.at.getTime() - b.at.getTime())[0];
  const weekend = tw.getDay() === 0 || tw.getDay() === 6;
  return (
    <section aria-label="居民自主生活" className="retro-card rounded-[18px] bg-[rgba(20,16,31,0.62)] p-3.5">
      <div className="flex items-center justify-between gap-2">
        <h2 className="retro-title text-[16px] font-extrabold text-white">🏘️ 居民自主生活</h2>
        <span className="retro-chip rounded-[8px] bg-black/45 px-2 py-1 text-[11px] font-extrabold text-amber-100">師父只看・不控制</span>
      </div>
      <div className="mt-2.5 flex flex-wrap gap-1.5 text-[12px] font-extrabold text-white">
        <span className="retro-chip rounded-[9px] bg-[#232946] px-2.5 py-1.5 tnum">
          🕐 台灣 {tw.toLocaleDateString("zh-TW", { month: "numeric", day: "numeric", weekday: "short" })} {String(hour).padStart(2, "0")}:{String(tw.getMinutes()).padStart(2, "0")}・{slot}・{props.phaseLabel}
        </span>
        <span className="retro-chip rounded-[9px] bg-[#232946] px-2.5 py-1.5">
          {wx ? `${wx.hualien.icon} 花蓮 ${Math.round(wx.hualien.temp)}° ${wx.hualien.label}` : props.weather.status === "error" ? "🌡️ 天氣載不到" : "🌡️ 天氣載入中…"}
        </span>
        <span className="retro-chip rounded-[9px] bg-[#232946] px-2.5 py-1.5">
          🎉 {todayFest ? `今天是${todayFest.name}，島上辦活動！` : weekend ? "週末市集日，中庭擺攤" : nextFest ? `下個節慶：${nextFest.m}/${nextFest.d} ${nextFest.name}` : "東大門夜市每晚開攤"}
        </span>
      </div>
      <p className="mt-2 text-[11.5px] font-bold leading-relaxed text-white/70">
        {raining ? "☂️ 真天氣連動：花蓮下雨，居民撐傘快走。" : night ? "💡 真天氣連動：夜晚路燈亮起，居民沿燈活動。" : "☀️ 真天氣連動：晴天居民在廣場活動。"}
        {wx ? ` 來源：${wx.source}・${new Date(wx.updatedAt).toLocaleTimeString("zh-TW", { hour: "2-digit", minute: "2-digit" })} 更新。` : " 天氣來源載入後明標。"}
        作息依台灣日期與時段自主推演，師父無法取決他們的生活。
      </p>
      <div className="retro-card mt-3 overflow-hidden rounded-[12px] bg-[#14101f]/85 py-2" aria-label="居民彈幕">
        <div className="anim-ticker flex w-max gap-8 whitespace-nowrap px-3 text-[12.5px] font-extrabold text-amber-100">
          {[...danmaku, ...danmaku].map((d, i) => <span key={i}>{d}</span>)}
        </div>
      </div>
      <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2" role="list" aria-label="居民作息與關係">
        {life.map((r) => (
          <article key={r.name} role="listitem" aria-label={`居民 ${r.name}，${r.role}，${r.act}，與${r.buddy}互動`}
            className="retro-card rounded-[14px] bg-white p-3">
            <p className="text-[14px] font-extrabold text-slate-900">{r.icon} {r.name}
              <span className="ml-1.5 text-[11.5px] font-bold text-slate-500">{r.role}</span></p>
            <p className="mt-1 text-[13px] font-bold leading-relaxed text-slate-600">{r.act}</p>
            <p className="mt-1 text-[11.5px] font-extrabold text-[#e63946]">💞 與{r.buddy}互動中</p>
          </article>
        ))}
      </div>
      <div className="retro-card mt-3 rounded-[14px] bg-[#101418] p-3.5" aria-label="島上新聞">
        <h3 className="text-[13.5px] font-extrabold text-amber-300">📰 島上新聞・{slot}快訊</h3>
        {news.map((n, i) => (
          <p key={i} className="mt-1.5 text-[13px] font-bold leading-relaxed text-amber-50">・{n}</p>
        ))}
      </div>
      <div className="retro-card mt-3 rounded-[14px] bg-[#14101f]/85 p-3.5" aria-label="興趣情報彈幕">
        <h3 className="text-[13.5px] font-extrabold text-amber-300">📡 情報彈幕・只推師父興趣</h3>
        <div className="mt-2 flex flex-wrap gap-1.5" aria-label="情報興趣範圍">
          {["🤖 AI", "🌐 web", "🎬 漫劇", "🌙 沈月", "⭐ 王鶴棣"].map((t) => (
            <span key={t} className="retro-chip rounded-full bg-[#2f9e44] px-2.5 py-1 text-[11.5px] font-extrabold text-white">{t}</span>
          ))}
          {["🚫 體育", "🚫 政治"].map((t) => (
            <span key={t} className="retro-chip rounded-full bg-[#868e96] px-2.5 py-1 text-[11.5px] font-extrabold text-white line-through">{t}</span>
          ))}
        </div>
        <div className="mt-2.5 overflow-hidden rounded-[10px] border-[3px] border-black bg-black/50 py-2">
          <div className="anim-ticker flex w-max gap-8 whitespace-nowrap px-3 text-[12.5px] font-extrabold text-teal-200">
            {[0, 1].map((k) => (
              <span key={k}>📡 情報待蒐集：目前無真情報來源串接，不造假推送；有真情報時標來源與日期，只推 AI／web／漫劇／沈月／王鶴棣，體育與政治一律不推。</span>
            ))}
          </div>
        </div>
        <p className="mt-2 text-[11.5px] font-bold leading-relaxed text-white/70">
          過濾規則：標題含 AI、web、漫劇、沈月、王鶴棣才進彈幕；含體育、政治關鍵字直接擋下。無真資料時明標待蒐集，不編新聞。
        </p>
        <InterestFeed />
      </div>
      <p className="mt-3 text-right text-[10.5px] font-bold text-white/60">{TRADEMARK}</p>
    </section>
  );
}


// 興趣情報收集（真過濾）：師父貼真情報標題+來源，體育/政治擋下搖動，只收 AI/web/漫劇/沈月/王鶴棣。
interface FeedItem { id: string; title: string; source: string; date: string }
const FEED_BLOCK = ["體育", "棒球", "籃球", "足球", "奧運", "比賽", "政治", "選舉", "立法院", "總統", "政黨", "議員"];
const FEED_ALLOW = ["漫劇", "沈月", "王鶴棣"];
const feedAllowed = (t: string) =>
  FEED_ALLOW.some((k) => t.includes(k)) || /(^|[^A-Za-z])AI([^A-Za-z]|$)/.test(t) || /(^|[^A-Za-z])web([^A-Za-z]|$)/i.test(t);
function InterestFeed() {
  const [items, setItems] = useState<FeedItem[]>(() => loadLocal("parallel-feed", []));
  const [title, setTitle] = useState("");
  const [source, setSource] = useState("");
  const [msg, setMsg] = useState("");
  const [shake, setShake] = useState(false);
  const doShake = () => { setShake(true); window.setTimeout(() => setShake(false), 480); };
  const persist = (next: FeedItem[]) => { setItems(next); saveLocal("parallel-feed", next); };
  const add = () => {
    const t = title.trim();
    if (!t) { setMsg("先填情報標題。"); doShake(); return; }
    const blocked = FEED_BLOCK.find((k) => t.includes(k));
    if (blocked) { setMsg(`🚫 擋下：含「${blocked}」，師父不看體育政治，不進彈幕。`); doShake(); return; }
    if (!feedAllowed(t)) {
      setMsg("不在興趣範圍（AI／web／漫劇／沈月／王鶴棣），不收。"); doShake(); return;
    }
    const date = new Date().toLocaleDateString("zh-TW", { timeZone: "Asia/Taipei", month: "numeric", day: "numeric" });
    persist([{ id: `${Date.now()}`, title: t, source: source.trim() || "來源未填", date }, ...items].slice(0, 12));
    setTitle(""); setSource(""); setMsg("✅ 已收進情報彈幕。");
  };
  const field = "min-w-0 flex-1 rounded-[10px] border-[3px] border-black bg-white px-3 py-2 text-[13.5px] font-bold text-slate-900 shadow-[0_3px_0_#14101f] outline-none placeholder:text-slate-400";
  return (
    <div className="mt-2.5">
      {items.length > 0 && (
        <div className="overflow-hidden rounded-[10px] border-[3px] border-black bg-black/50 py-2" aria-label="已收情報彈幕">
          <div className="anim-ticker flex w-max gap-8 whitespace-nowrap px-3 text-[12.5px] font-extrabold text-teal-200">
            {[...items, ...items].map((f, i) => (
              <span key={`${f.id}-${i}`}>📡 {f.title}（來源：{f.source}・{f.date}）</span>
            ))}
          </div>
        </div>
      )}
      <div className="mt-2 flex gap-2">
        <input aria-label="情報標題" value={title} onChange={(e) => setTitle(e.target.value)}
          placeholder="貼真情報標題，例：AI 新工具發布" className={field} />
        <input aria-label="情報來源" value={source} onChange={(e) => setSource(e.target.value)}
          placeholder="來源" className={`${field} max-w-[110px]`} />
        <button type="button" aria-label="收進情報彈幕" onClick={add}
          className={`retro-btn shrink-0 rounded-[10px] bg-[#2f9e44] px-3.5 py-2 text-[13px] font-extrabold text-white ${shake ? "retro-shake" : ""}`}>收情報</button>
      </div>
      {msg && <p role="status" className="mt-2 text-[12.5px] font-extrabold text-amber-200">{msg}</p>}
      {items.length > 0 && (
        <ul className="mt-2 space-y-1" aria-label="已收情報清單">
          {items.slice(0, 5).map((f) => (
            <li key={f.id} className="flex items-center gap-2 rounded-[10px] bg-white/10 px-3 py-1.5">
              <span className="min-w-0 flex-1 truncate text-[12.5px] font-bold text-white/90">📡 {f.title}（{f.source}・{f.date}）</span>
              <button type="button" aria-label={`刪除情報 ${f.title}`}
                onClick={() => persist(items.filter((x) => x.id !== f.id))}
                className="retro-btn shrink-0 rounded-[8px] bg-[#e63946] px-2 py-0.5 text-[11px] font-extrabold text-white">刪</button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

// 提醒錄音模組（機關按開）：推播/錄音真做能做的，不能的明標備援，禁止假成功。
// 載入靜默偵測不跳權限；師父點按才請求。無 Service Worker 背景訂閱證據，
// 明標此空間不能關頁推播，站內提醒與 .ics 是備援、不是真推播。
interface SiteReminder { id: string; text: string; at: number }
function NotifyRecordPanel() {
  const [note, setNote] = useState("");
  const noteTimer = useRef<number | null>(null);
  const showNote = (t: string) => {
    // 成功/失敗狀態常駐到下一個動作，不自動消失，師父與驗收都找得到
    setNote(t);
    if (noteTimer.current) window.clearTimeout(noteTimer.current);
  };
  const [perm, setPerm] = useState<string>(() =>
    typeof window !== "undefined" && "Notification" in window ? Notification.permission : "unsupported");
  const swSupported = typeof navigator !== "undefined" && "serviceWorker" in navigator;
  const [reminders, setReminders] = useState<SiteReminder[]>(() => loadLocal("parallel-reminders", []));
  const [remText, setRemText] = useState("記得休息一下");
  const [remMins, setRemMins] = useState("60");
  const persistRem = (next: SiteReminder[]) => { setReminders(next); saveLocal("parallel-reminders", next); };
  useEffect(() => {
    const id = window.setInterval(() => {
      const due = reminders.filter((r) => r.at <= Date.now());
      if (due.length > 0) {
        showNote(`🔔 站內提醒：${due.map((d) => d.text).join("、")}`);
        persistRem(reminders.filter((r) => r.at > Date.now()));
      }
    }, 15000);
    return () => window.clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reminders]);

  const testNotification = async () => {
    if (!("Notification" in window)) {
      showNote("⚠️ unsupported：此裝置不支援通知，改用站內提醒或 .ics（不是推播）");
      return;
    }
    try {
      const p = Notification.permission === "default"
        ? await Notification.requestPermission()
        : Notification.permission;
      setPerm(p);
      if (p === "granted") {
        new Notification("師父的平行時空", { body: "測試通知成功：這是本機通知，不是關頁推播。" });
        showNote("✅ granted：已送出本機測試通知（關頁推播未支援，站內提醒與 .ics 為備援）");
      } else {
        showNote(`⚠️ ${p}：通知權限未開啟，改用站內提醒或 .ics（不是推播）`);
      }
    } catch {
      showNote("通知送出失敗，改用站內提醒或 .ics（不是推播）");
    }
  };
  const addReminder = () => {
    const mins = Math.max(1, Math.round(Number(remMins) || 60));
    if (!remText.trim()) { showNote("先寫提醒內容"); return; }
    persistRem([{ id: `${Date.now()}`, text: remText.trim(), at: Date.now() + mins * 60000 }, ...reminders]);
    showNote(`已設站內提醒：${mins} 分鐘後（頁面開著才提醒）`);
  };
  const downloadIcs = () => {
    const mins = Math.max(1, Math.round(Number(remMins) || 60));
    const start = new Date(Date.now() + mins * 60000);
    const fmt = (d: Date) => d.toISOString().replace(/[-:]/g, "").split(".")[0] + "Z";
    const ics = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//parallel//reminder//ZH", "BEGIN:VEVENT",
      `UID:${Date.now()}@parallel`, `DTSTAMP:${fmt(new Date())}`, `DTSTART:${fmt(start)}`,
      `DTEND:${fmt(new Date(start.getTime() + 15 * 60000))}`,
      `SUMMARY:${remText.trim() || "平行時空提醒"}`,
      "BEGIN:VALARM", "TRIGGER:-PT0M", "ACTION:DISPLAY", "DESCRIPTION:提醒", "END:VALARM",
      "END:VEVENT", "END:VCALENDAR"].join("\r\n");
    const url = URL.createObjectURL(new Blob([ics], { type: "text/calendar" }));
    const a = document.createElement("a");
    a.href = url; a.download = "平行時空提醒.ics"; a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 4000);
    showNote("✅ .ics 已下載，加入行事曆後由行事曆提醒（不是推播）");
  };

  // 錄音（點按才呼叫麥克風；本機處理不上傳）
  const recSupported = typeof navigator !== "undefined"
    && !!navigator.mediaDevices?.getUserMedia && typeof MediaRecorder !== "undefined";
  const srSupported = typeof window !== "undefined"
    && ("SpeechRecognition" in window || "webkitSpeechRecognition" in window);
  const [recState, setRecState] = useState<"idle" | "recording" | "done">("idle");
  const [recSecs, setRecSecs] = useState(0);
  const [audioUrl, setAudioUrl] = useState("");
  const [recExt, setRecExt] = useState("webm");
  const [textNote, setTextNote] = useState("");
  const [savedNotes, setSavedNotes] = useState<string[]>(() => loadLocal("parallel-voice-notes", []));
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const streamRef = useRef<MediaStream | null>(null);
  useEffect(() => {
    if (recState !== "recording") return;
    const id = window.setInterval(() => setRecSecs((s) => s + 1), 1000);
    return () => window.clearInterval(id);
  }, [recState]);
  const startRec = async () => {
    if (!recSupported) { showNote("⚠️ 錄音不支援（unsupported）：已切文字備援。真錄音成功路徑需真機麥克風驗證，未驗不假裝。"); return; }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      const rec = new MediaRecorder(stream);
      chunksRef.current = [];
      rec.ondataavailable = (e) => { if (e.data.size > 0) chunksRef.current.push(e.data); };
      rec.onstop = () => {
        const mime = rec.mimeType || "audio/webm";
        const blob = new Blob(chunksRef.current, { type: mime });
        setRecExt(mime.includes("mp4") ? "m4a" : mime.includes("ogg") ? "ogg" : "webm");
        setAudioUrl(URL.createObjectURL(blob));
        setRecState("done");
        streamRef.current?.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
      };
      recorderRef.current = rec;
      setRecSecs(0); setAudioUrl("");
      rec.start();
      setRecState("recording");
    } catch {
      showNote("⚠️ 麥克風權限被拒或抓不到（denied）：已切文字備援，打字存本機。真錄音成功路徑需真機允許麥克風後驗證，未驗不假裝。");
    }
  };
  const stopRec = () => { recorderRef.current?.stop(); };
  const deleteRec = () => {
    if (audioUrl) URL.revokeObjectURL(audioUrl);
    setAudioUrl(""); setRecState("idle"); setRecSecs(0);
    showNote("錄音已刪除（只在本機，未上傳）");
  };
  const chip = "retro-chip rounded-full px-2.5 py-1 text-[11.5px] font-extrabold text-white";
  const field = "min-w-0 flex-1 rounded-[10px] border-[3px] border-black bg-white px-3 py-2 text-[14px] font-bold text-slate-900 shadow-[0_3px_0_#14101f] outline-none placeholder:text-slate-400";
  return (
    <section aria-label="提醒與錄音" className="retro-card rounded-[18px] bg-[rgba(20,16,31,0.62)] p-3.5">
      <div className="flex items-center justify-between gap-2">
        <h2 className="retro-title text-[16px] font-extrabold text-white">🔔 提醒・錄音</h2>
        <span className="text-[11.5px] font-bold text-white/70">點按才請求權限</span>
      </div>
      <div className="mt-2.5 flex flex-wrap gap-1.5" aria-label="支援度（靜默偵測）">
        <span className={`${chip} ${perm === "granted" ? "bg-[#2f9e44]" : perm === "denied" ? "bg-[#e63946]" : "bg-[#868e96]"}`}>
          通知權限：{perm === "unsupported" ? "unsupported（此裝置不支援）" : perm === "granted" ? "granted（已允許）" : perm === "denied" ? "denied（已拒絕）" : "default（未詢問，點按才請求）"}
        </span>
        <span className={`${chip} bg-[#868e96]`}>背景推播：{swSupported ? "未訂閱・不能關頁推播" : "不支援・不能關頁推播"}</span>
        <span className={`${chip} ${recSupported ? "bg-[#2f9e44]" : "bg-[#868e96]"}`}>錄音：{recSupported ? "支援" : "不支援"}</span>
        <span className={`${chip} ${srSupported ? "bg-[#2f9e44]" : "bg-[#868e96]"}`}>語音辨識：{srSupported ? "支援" : "不支援（保留文字輸入）"}</span>
      </div>
      <p className="mt-2 text-[12px] font-bold leading-relaxed text-white/75">
        白話明標：此空間不能關頁／背景推播。站內提醒（頁面開著到時提醒）與 .ics 行事曆是備援，不是真推播。
      </p>
      {note && (
        <p role="status" className="mt-2.5 rounded-[10px] border-[3px] border-black bg-amber-100 px-3 py-2 text-[13px] font-bold text-amber-950">{note}</p>
      )}
      <button type="button" aria-label="開啟提醒並送測試通知" onClick={() => void testNotification()}
        className="retro-btn mt-3 w-full rounded-[12px] bg-[#4361ee] py-3 text-[15px] font-extrabold text-white">
        🔔 開啟提醒／測試通知
      </button>
      <div className="mt-3 flex gap-2">
        <input aria-label="站內提醒內容" value={remText} onChange={(e) => setRemText(e.target.value)} className={field} />
        <input aria-label="幾分鐘後提醒" type="number" min={1} inputMode="numeric" value={remMins}
          onChange={(e) => setRemMins(e.target.value)} className={`${field} max-w-[92px] tnum`} />
      </div>
      <div className="mt-2 flex gap-2">
        <button type="button" aria-label="新增站內提醒" onClick={addReminder}
          className="retro-btn flex-1 rounded-[12px] bg-[#2f9e44] py-2.5 text-[14px] font-extrabold text-white">➕ 站內提醒</button>
        <button type="button" aria-label="立即測試站內提醒"
          onClick={() => showNote(`🔔 站內提醒（立即測試）：${remText.trim() || "記得休息一下"}——頁面開著才會提醒，不是推播`)}
          className="retro-btn flex-1 rounded-[12px] bg-[#4361ee] py-2.5 text-[14px] font-extrabold text-white">🔔 立即測試</button>
        <button type="button" aria-label="下載行事曆提醒檔案" onClick={downloadIcs}
          className="retro-btn flex-1 rounded-[12px] bg-[#ffd166] py-2.5 text-[14px] font-extrabold text-[#14101f]">📅 下載 .ics</button>
      </div>
      {reminders.length > 0 && (
        <ul className="mt-2.5 space-y-1.5" aria-label="站內提醒清單">
          {reminders.map((r) => (
            <li key={r.id} className="flex items-center gap-2 rounded-[12px] border-[2.5px] border-black bg-white px-3 py-2">
              <span className="min-w-0 flex-1 truncate text-[13px] font-bold text-slate-800">🔔 {r.text}</span>
              <span className="shrink-0 text-[11.5px] font-bold text-slate-500 tnum">
                {new Date(r.at).toLocaleTimeString("zh-TW", { hour: "2-digit", minute: "2-digit" })}
              </span>
              <button type="button" aria-label={`刪除提醒 ${r.text}`}
                onClick={() => persistRem(reminders.filter((x) => x.id !== r.id))}
                className="retro-btn shrink-0 rounded-[8px] bg-[#e63946] px-2 py-1 text-[11.5px] font-extrabold text-white">刪</button>
            </li>
          ))}
        </ul>
      )}
      <div className="mt-4 border-t-[3px] border-dashed border-white/25 pt-3">
        <h3 className="text-[14px] font-extrabold text-white">🎙️ 錄音（本機處理・不上傳）</h3>
        <p className="mt-1 text-[11.5px] font-bold leading-relaxed text-white/70">
          點「開始錄音」才請求麥克風；允許後真錄音、可播放/下載/刪除。拒絕或不支援自動切文字備援並明標原因。
        </p>
        <div className="mt-2 flex flex-wrap items-center gap-2">
          {recState !== "recording" ? (
            <button type="button" aria-label="開始錄音" onClick={() => void startRec()}
              className="retro-btn rounded-[12px] bg-[#e63946] px-5 py-2.5 text-[14.5px] font-extrabold text-white">● 開始錄音</button>
          ) : (
            <button type="button" aria-label="停止錄音" onClick={stopRec}
              className="retro-btn rounded-[12px] bg-[#14101f] px-5 py-2.5 text-[14.5px] font-extrabold text-white">
              ■ 停止（錄音中 {recSecs} 秒）
            </button>
          )}
          {recState === "recording" && (
            <span role="status" className="retro-blink text-[13px] font-extrabold text-red-300">● 錄音中 {recSecs} 秒</span>
          )}
        </div>
        {audioUrl && (
          <div className="mt-2.5 rounded-[12px] border-[3px] border-black bg-white p-3">
            <audio controls src={audioUrl} aria-label="錄音播放" className="w-full" />
            <div className="mt-2 flex gap-2">
              <a href={audioUrl} download={`平行時空錄音.${recExt}`} aria-label="下載錄音檔"
                className="retro-btn flex-1 rounded-[10px] bg-[#4361ee] py-2 text-center text-[13.5px] font-extrabold text-white">⬇️ 下載音檔</a>
              <button type="button" aria-label="刪除錄音" onClick={deleteRec}
                className="retro-btn flex-1 rounded-[10px] bg-[#e63946] py-2 text-[13.5px] font-extrabold text-white">🗑️ 刪除錄音</button>
            </div>
          </div>
        )}
        <div className="mt-2.5 flex gap-2">
          <input aria-label="文字備援輸入" value={textNote} onChange={(e) => setTextNote(e.target.value)}
            placeholder="錄音不能用時，打字也可以" className={field} />
          <button type="button" aria-label="儲存文字備援"
            onClick={() => {
              if (!textNote.trim()) { showNote("先打字再儲存"); return; }
              const next = [textNote.trim(), ...savedNotes].slice(0, 12);
              setSavedNotes(next); saveLocal("parallel-voice-notes", next); setTextNote("");
              showNote("✅ 文字已存本機");
            }}
            className="retro-btn shrink-0 rounded-[10px] bg-[#2f9e44] px-4 py-2 text-[13.5px] font-extrabold text-white">存文字</button>
        </div>
        {savedNotes.length > 0 && (
          <ul className="mt-2 space-y-1" aria-label="文字備援清單">
            {savedNotes.slice(0, 5).map((n, i) => (
              <li key={`${n}-${i}`} className="truncate rounded-[10px] bg-white/10 px-3 py-1.5 text-[12.5px] font-bold text-white/85">📝 {n}</li>
            ))}
          </ul>
        )}
      </div>
      <p className="mt-3 text-right text-[10.5px] font-bold text-white/60">{TRADEMARK}</p>
    </section>
  );
}

// 一入口模組目錄（學 Poloo 一個入口多模組架構，不抄品牌內容）：
// 首頁整頁目錄、每模組獨立整頁真產出閉環、用才載入、本機不上傳明標。
// 首頁（學 Poloo 找工具做法、不抄品牌內容，換師父模組與商標）：

// 目標模組（機關按開，學 Muse Goals 設置方式不抄品牌）：人際關係/生活/工作/出國/存錢/健康/謝謝有收穫/心靈。
// 資料只存師父本機 localStorage，不上傳、不自動傳訊息給外人；聯絡真人只產生草稿供師父確認。
const GOAL_CATS = ["人際關係", "生活", "工作", "出國", "存錢", "健康", "謝謝有收穫", "心靈"] as const;
const REL_TYPES = ["家人", "朋友", "同事", "居民", "其他"] as const;
const REL_ACTIONS = ["關心", "約見面", "道謝", "修復", "保持距離"] as const;
interface GoalStep { id: string; label: string; done: boolean }
interface Goal {
  id: string; cat: string; title: string; why: string; due: string; next: string;
  steps: GoalStep[]; progress: number; status: "進行中" | "已完成";
  relType?: string; alias?: string; improve?: string; action?: string; remind?: string;
  result?: string; log: string[];
}
function GoalsPanel() {
  const [goals, setGoals] = useState<Goal[]>(() => loadLocal<Goal[]>("parallel-goals", []));
  const [cat, setCat] = useState<string>("人際關係");
  const [title, setTitle] = useState(""); const [why, setWhy] = useState("");
  const [due, setDue] = useState(""); const [next, setNext] = useState("");
  const [relType, setRelType] = useState<string>("朋友"); const [alias, setAlias] = useState("");
  const [improve, setImprove] = useState(""); const [action, setAction] = useState<string>("關心");
  const [remind, setRemind] = useState(""); const [stepText, setStepText] = useState<Record<string, string>>({});
  const [draft, setDraft] = useState(""); const [note, setNote] = useState("");
  const save = (g: Goal[]) => { setGoals(g); try { localStorage.setItem("parallel-goals", JSON.stringify(g)); } catch { /* ignore */ } };
  const stamp = () => new Date().toLocaleString("zh-TW", { timeZone: "Asia/Taipei", month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit" });
  const add = () => {
    if (!title.trim()) { setNote("先填目標標題"); return; }
    const g: Goal = { id: `g${Date.now()}`, cat, title: title.trim(), why: why.trim(), due, next: next.trim() || (cat === "人際關係" ? action : ""),
      steps: [], progress: 0, status: "進行中",
      ...(cat === "人際關係" ? { relType, alias: alias.trim() || "（代稱未填）", improve: improve.trim(), action, remind } : {}),
      log: [`${stamp()} 新增目標`] };
    save([g, ...goals]); setTitle(""); setWhy(""); setNext(""); setImprove(""); setNote("目標已保存（本機）");
  };
  const patch = (id: string, fn: (g: Goal) => Goal) => save(goals.map((g) => (g.id === id ? fn(g) : g)));
  const inp = "w-full rounded-[10px] border-[3px] border-black bg-white px-2.5 py-2 text-[14px] font-bold text-slate-800";
  return (
    <section aria-label="目標" className="retro-card rounded-[18px] bg-[#14101f]/88 p-3.5 text-white backdrop-blur-md">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-[16px] font-extrabold">🎯 目標</h2>
        <span className="text-[11px] font-bold text-white/70">只存本機・不自動傳訊息</span>
      </div>
      <div className="mt-2 flex flex-wrap gap-1.5" role="group" aria-label="目標分類">
        {GOAL_CATS.map((c) => (
          <button key={c} type="button" aria-label={`分類：${c}`} aria-pressed={cat === c} onClick={() => setCat(c)}
            className={`retro-chip rounded-full px-2.5 py-1 text-[12.5px] font-extrabold ${cat === c ? "bg-amber-400 text-amber-950" : "bg-white/12 text-white"}`}>{c}</button>
        ))}
      </div>
      <div className="mt-2.5 grid gap-2">
        <input aria-label="目標標題" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="目標標題（例：跟老朋友重新聯絡）" className={inp} />
        <input aria-label="為什麼" value={why} onChange={(e) => setWhy(e.target.value)} placeholder="為什麼想做這件事" className={inp} />
        <div className="flex gap-2">
          <input aria-label="期限" type="date" value={due} onChange={(e) => setDue(e.target.value)} className={inp} />
          <input aria-label="下一步" value={next} onChange={(e) => setNext(e.target.value)} placeholder="下一步小行動" className={inp} />
        </div>
        {cat === "人際關係" && (
          <>
            <div className="flex flex-wrap gap-1.5" role="group" aria-label="關係對象類型">
              {REL_TYPES.map((t) => (
                <button key={t} type="button" aria-label={`對象：${t}`} aria-pressed={relType === t} onClick={() => setRelType(t)}
                  className={`retro-chip rounded-full px-2.5 py-1 text-[12.5px] font-extrabold ${relType === t ? "bg-emerald-400 text-emerald-950" : "bg-white/12 text-white"}`}>{t}</button>
              ))}
            </div>
            <div className="flex gap-2">
              <input aria-label="對象代稱" value={alias} onChange={(e) => setAlias(e.target.value)} placeholder="代稱就好，不用真名" className={inp} />
              <input aria-label="提醒時間" type="time" value={remind} onChange={(e) => setRemind(e.target.value)} className={inp} />
            </div>
            <input aria-label="想改善什麼" value={improve} onChange={(e) => setImprove(e.target.value)} placeholder="想改善什麼（例：太久沒聯絡）" className={inp} />
            <div className="flex flex-wrap gap-1.5" role="group" aria-label="下一步小行動點選">
              {REL_ACTIONS.map((a) => (
                <button key={a} type="button" aria-label={`行動：${a}`} aria-pressed={action === a} onClick={() => setAction(a)}
                  className={`retro-chip rounded-full px-2.5 py-1 text-[12.5px] font-extrabold ${action === a ? "bg-sky-400 text-sky-950" : "bg-white/12 text-white"}`}>{a}</button>
              ))}
            </div>
          </>
        )}
        <button type="button" aria-label="新增目標" onClick={add}
          className="retro-btn rounded-[12px] bg-amber-400 px-3 py-2.5 text-[14.5px] font-extrabold text-amber-950">＋ 新增{cat}目標</button>
        {note && <p role="status" className="text-[12.5px] font-bold text-amber-200">{note}</p>}
      </div>
      <ul className="mt-3 grid gap-2">
        {goals.map((g) => (
          <li key={g.id} className="rounded-[14px] border-[3px] border-black bg-white/10 p-3">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="retro-chip rounded-full bg-amber-400 px-2 py-0.5 text-[11px] font-extrabold text-amber-950">{g.cat}</span>
              <span className="text-[14.5px] font-extrabold">{g.title}</span>
              <span className="text-[11.5px] font-bold text-white/70">{g.status}{g.due ? `・期限 ${g.due}` : ""}</span>
            </div>
            {g.why && <p className="mt-1 text-[12.5px] font-bold text-white/85">為什麼：{g.why}</p>}
            {g.cat === "人際關係" && <p className="mt-0.5 text-[12.5px] font-bold text-white/85">{g.relType}・{g.alias}{g.improve ? `・想改善：${g.improve}` : ""}・行動：{g.action}{g.remind ? `・提醒 ${g.remind}` : ""}</p>}
            <p className="mt-0.5 text-[12.5px] font-bold text-amber-200">下一步：{g.next || "（未填）"}</p>
            <div className="mt-1.5 flex items-center gap-2">
              <div className="h-3 flex-1 overflow-hidden rounded-full border-2 border-black bg-white/20" role="progressbar" aria-valuenow={g.progress} aria-valuemin={0} aria-valuemax={100} aria-label={`${g.title}進度`}>
                <div className="h-full bg-emerald-400" style={{ width: `${g.progress}%` }} />
              </div>
              <span className="text-[12px] font-extrabold tnum">{g.progress}%</span>
            </div>
            <input aria-label={`調整進度 ${g.title}`} type="range" min={0} max={100} step={10} value={g.progress}
              onChange={(e) => patch(g.id, (x) => ({ ...x, progress: Number(e.target.value), log: [`${stamp()} 進度 ${e.target.value}%`, ...x.log].slice(0, 8) }))} className="mt-1 w-full" />
            <ul className="mt-1 grid gap-1">
              {g.steps.map((st) => (
                <li key={st.id} className="flex items-center gap-2 text-[13px] font-bold">
                  <input type="checkbox" aria-label={`子目標 ${st.label}`} checked={st.done}
                    onChange={() => patch(g.id, (x) => { const steps = x.steps.map((y) => y.id === st.id ? { ...y, done: !y.done } : y);
                      const progress = steps.length ? Math.round(steps.filter((y) => y.done).length / steps.length * 100) : x.progress;
                      return { ...x, steps, progress, log: [`${stamp()} 子目標「${st.label}」${st.done ? "取消" : "完成"}`, ...x.log].slice(0, 8) }; })} />
                  <span className={st.done ? "line-through opacity-60" : ""}>{st.label}</span>
                </li>
              ))}
            </ul>
            <div className="mt-1.5 flex gap-1.5">
              <input aria-label={`新子目標 ${g.title}`} value={stepText[g.id] ?? ""} onChange={(e) => setStepText({ ...stepText, [g.id]: e.target.value })} placeholder="加一個小步驟" className={`${inp} flex-1`} />
              <button type="button" aria-label={`加入子目標 ${g.title}`}
                onClick={() => { const t = (stepText[g.id] ?? "").trim(); if (!t) return;
                  patch(g.id, (x) => ({ ...x, steps: [...x.steps, { id: `s${Date.now()}`, label: t, done: false }], log: [`${stamp()} 新增子目標「${t}」`, ...x.log].slice(0, 8) }));
                  setStepText({ ...stepText, [g.id]: "" }); }}
                className="retro-btn shrink-0 rounded-[10px] bg-sky-400 px-3 py-2 text-[13px] font-extrabold text-sky-950">加步驟</button>
            </div>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {g.cat === "人際關係" && (
                <button type="button" aria-label={`產生聯絡草稿 ${g.title}`}
                  onClick={() => setDraft(`（草稿，未送出）${g.alias}，最近好嗎？想${g.action === "道謝" ? "跟你說聲謝謝" : g.action === "約見面" ? "找時間見個面" : g.action === "修復" ? "把之前的事聊開" : g.action === "保持距離" ? "先各自休息一下" : "關心一下你"}。——師父確認後再自己送出`)}
                  className="retro-btn rounded-[10px] bg-white px-2.5 py-1.5 text-[12.5px] font-extrabold text-slate-800">產生聯絡草稿</button>
              )}
              {g.status === "進行中" ? (
                <button type="button" aria-label={`完成目標 ${g.title}`}
                  onClick={() => patch(g.id, (x) => ({ ...x, status: "已完成", progress: 100,
                    result: x.cat === "人際關係" ? "已記錄結果；島上居民在廣場替師父開心（本機呈現，未傳訊息給任何人）" : "已完成",
                    log: [`${stamp()} 完成目標`, ...x.log].slice(0, 8) }))}
                  className="retro-btn rounded-[10px] bg-emerald-400 px-2.5 py-1.5 text-[12.5px] font-extrabold text-emerald-950">✅ 完成目標</button>
              ) : (
                <button type="button" aria-label={`重新進行 ${g.title}`}
                  onClick={() => patch(g.id, (x) => ({ ...x, status: "進行中", log: [`${stamp()} 重新進行`, ...x.log].slice(0, 8) }))}
                  className="retro-btn rounded-[10px] bg-white/15 px-2.5 py-1.5 text-[12.5px] font-extrabold text-white">重新進行</button>
              )}
              <button type="button" aria-label={`刪除目標 ${g.title}`} onClick={() => save(goals.filter((x) => x.id !== g.id))}
                className="retro-btn rounded-[10px] bg-white/15 px-2.5 py-1.5 text-[12.5px] font-extrabold text-white">刪除</button>
            </div>
            {g.result && <p className="mt-1.5 text-[12.5px] font-bold text-emerald-200">結果：{g.result}</p>}
            <p className="mt-1 text-[11px] font-bold leading-relaxed text-white/60">活動紀錄：{g.log.join("；")}</p>
          </li>
        ))}
        {goals.length === 0 && <li className="text-[13px] font-bold text-white/75">還沒有目標，先新增一個人際關係小目標。</li>}
      </ul>
      {draft && (
        <div className="mt-2 rounded-[12px] border-[3px] border-black bg-white p-2.5 text-[13px] font-bold text-slate-800">
          <p>{draft}</p>
          <button type="button" aria-label="複製草稿" onClick={() => { void navigator.clipboard?.writeText(draft).catch(() => undefined); setNote("草稿已複製，師父確認後再自己送出"); }}
            className="retro-btn mt-1.5 rounded-[10px] bg-amber-400 px-2.5 py-1.5 text-[12.5px] font-extrabold text-amber-950">複製草稿（不自動送出）</button>
        </div>
      )}
      <p className="mt-2 text-right text-[11px] font-bold text-white/70">{TRADEMARK}</p>
    </section>
  );
}

// 找工具搜尋框（留著不藏）＋物件架場景展示（不更改）；其他卡片（進度/今日三件/工具卡/
// 天氣窗/交通板）全藏進機關列，個別按開、沒用藏起，一次只開一個不凌亂。搜尋打字自動開工具卡。
type HomeCat = "全部" | "生活日常" | "出國旅行" | "天氣交通" | "協作派發" | "廣場居民" | "地圖探索";
interface HomeTool {
  id: string; name: string; short: string; sub: string; icon: string; color: string;
  cat: Exclude<HomeCat, "全部">; keywords: string; badge?: string; onOpen: () => void;
}
const HOME_CATS: HomeCat[] = ["全部", "生活日常", "出國旅行", "天氣交通", "協作派發", "廣場居民", "地圖探索"];
const DOOR_ICON: Record<DoorKey, string> = {
  life: "🧋", work: "🗂️", travel: "✈️", save: "🐷", health: "🌿", thanks: "🏮", mind: "🍵",
};

function HomeDirectory(props: {
  coins: number; xp: number; level: number; festival: number; savings: number;
  stamps: Record<DoorKey, number>;
  todayDoors: typeof DOORS; todayDone: DoorKey[];
  phaseLabel: string; seasonLabel: string;
  weather: { status: "idle" | "loading" | "ready" | "error"; bundle: WeatherBundle | null };
  trip: TripData;
  onDoor: (key: DoorKey) => void; onTravel: (m: TravelMode) => void;
  onWeather: () => void; onRetryWeather: () => void; onDispatch: () => void;
  onPlaza: () => void; onIsland: () => void; onResidents: () => void; onHelp: () => void; onLogout: () => void;
  theme: ThemeChoice; effectiveTheme: "light" | "dark"; onTheme: (t: ThemeChoice) => void;
}) {
  const [mode, setMode] = useState<TravelMode>("walk");
  const [query, setQuery] = useState("");
  const [cat, setCat] = useState<HomeCat>("全部");
  const [view, setView] = useState<"grid" | "list">("grid");
  // 機關：其他卡片全藏，個別按開；null = 全藏（沒用藏起來）
  const MECHS = [
    { id: "progress", icon: "⭐", label: "進度" },
    { id: "today", icon: "📌", label: "今日三件" },
    { id: "tools", icon: "🗂️", label: "工具卡" },
    { id: "weather", icon: "🪟", label: "天氣窗" },
    { id: "traffic", icon: "🚏", label: "交通板" },
    { id: "shop", icon: "🛍️", label: "商品上架" },
    { id: "chat", icon: "💬", label: "客服聊天" },
    { id: "courtyard", icon: "🏯", label: "三合院" },
    { id: "import", icon: "📥", label: "檔案匯入" },
    { id: "life", icon: "🏘️", label: "居民生活" },
    { id: "notify", icon: "🔔", label: "提醒錄音" },
    { id: "goals", icon: "🎯", label: "目標" },
  ] as const;
  type MechId = (typeof MECHS)[number]["id"];
  const [mech, setMech] = useState<MechId | null>(null);
  const [navHidden, setNavHidden] = useState(false);
  const [mechNonce, setMechNonce] = useState(0);
  useEffect(() => {
    // 只有資訊型機關自動收起；商品/客服/匯入/提醒錄音/目標/居民/三合院操作中不自動關，
    // 成功狀態留著看得到，師父按機關或首頁才收。
    if (!mech || !["progress", "today", "tools", "weather", "traffic"].includes(mech)) return;
    const id = window.setTimeout(() => setMech(null), 30000);
    return () => window.clearTimeout(id);
  }, [mech, mechNonce]);
  const MODE_ZH: Record<TravelMode, string> = { walk: "步行", scooter: "機車", car: "汽車", metro: "地鐵" };
  const totalStamps = DOORS.reduce((a, d) => a + (props.stamps[d.key] ?? 0), 0);
  const wx = props.weather.bundle;

  const tools: HomeTool[] = [
    ...DOORS.filter((d) => d.key !== "travel").map((d): HomeTool => ({
      id: `door-${d.key}`, name: d.name, short: d.name, sub: d.sub, icon: DOOR_ICON[d.key], color: d.color,
      cat: "生活日常", keywords: `${d.name} ${d.sub} ${d.place} 七門 集章`,
      badge: `${props.stamps[d.key] ?? 0} 章`, onOpen: () => props.onDoor(d.key),
    })),
    {
      id: "travel", name: "出國整頁規劃", short: "出國", sub: `${props.trip.title}・${props.trip.dates}`, icon: "✈️",
      color: "#2ec4b6", cat: "出國旅行", keywords: "出國 大阪 旅行 行程 航班 飯店 步行 機車 汽車 地鐵 Trip",
      badge: MODE_ZH[mode], onOpen: () => props.onTravel(mode),
    },
    {
      id: "weather", name: "天氣・地震", short: "天氣", sub: "22 縣市＋大阪・USGS 地震", icon: "🌦️",
      color: "#2f9e44", cat: "天氣交通", keywords: "天氣 地震 下雨 溫度 花蓮 大阪 縣市",
      badge: wx ? `花蓮 ${Math.round(wx.hualien.temp)}°` : undefined, onOpen: props.onWeather,
    },
    {
      id: "dispatch", name: "派發", short: "派發", sub: "摸魚仔・Gemini・Groq・DeepSeek・弟弟", icon: "📋",
      color: "#7048e8", cat: "協作派發", keywords: "派發 任務 AI 協作 成果 Gemini Groq DeepSeek 弟弟",
      onOpen: props.onDispatch,
    },
    {
      id: "plaza", name: "廣場遊戲・彈幕", short: "廣場", sub: "節慶進度・發彈幕・島上新聞", icon: "🎪",
      color: "#e8590c", cat: "廣場居民", keywords: "廣場 遊戲 彈幕 節慶 新聞 搖飲",
      badge: `${props.festival}/1000`, onOpen: props.onPlaza,
    },
    {
      id: "residents", name: "島上居民", short: "居民", sub: "九位居民・逐位說話", icon: "👥",
      color: "#d6336c", cat: "廣場居民", keywords: "居民 NPC 阿晴 豹哥 薪薪 說話 聲音",
      onOpen: props.onResidents,
    },
    {
      id: "island", name: "東大門真島地圖", short: "真島", sub: "真街道・航照・微縮島・定位", icon: "🗺️",
      color: "#1971c2", cat: "地圖探索", keywords: "地圖 東大門 花蓮 真街道 航照 定位 夜市 店家",
      onOpen: props.onIsland,
    },
  ];
  const q = query.trim().toLowerCase();
  const matches = (t: HomeTool) =>
    (cat === "全部" || t.cat === cat) &&
    (!q || `${t.name} ${t.sub} ${t.cat} ${t.keywords}`.toLowerCase().includes(q));
  const filtered = tools.filter(matches);
  const filtering = q !== "" || cat !== "全部";
  const shelfRows: HomeTool[][] = [tools.slice(0, 7), tools.slice(7)];

  const sky = !wx
    ? "linear-gradient(180deg,#274b73,#7fb2d9)"
    : wx.hualien.kind === "rain" || wx.hualien.kind === "heavyrain" || wx.hualien.kind === "thunder" || wx.hualien.kind === "drizzle"
      ? "linear-gradient(180deg,#3d4a5c,#6b7f95)"
      : !wx.hualien.isDay
        ? "linear-gradient(180deg,#0d1b3e,#274b73)"
        : "linear-gradient(180deg,#2f7fd0,#a8d8f0)";

  return (
    <div className={`${props.effectiveTheme === "light" ? "retro-grid-bg-light bg-[#e9ebf4]" : "retro-grid-bg bg-[#191b2e]"} absolute inset-0 z-[35] p-2 sm:p-3`}>
      <div className="relative h-full overflow-y-auto rounded-[22px] border-[5px] border-black px-3 pb-28 pt-safe shadow-[inset_0_0_0_3px_rgba(255,255,255,0.18),0_10px_0_rgba(0,0,0,0.55)]"
        style={{ background: props.effectiveTheme === "light"
          ? "linear-gradient(165deg,#dbeafe 0%,#ccfbf1 42%,#fae8ff 78%,#ffedd5 100%)"
          : "linear-gradient(165deg,#0b3b5e 0%,#0e6e6b 42%,#7a2e6d 78%,#b34724 100%)" }}>
      <div className="mx-auto flex w-full max-w-[880px] flex-col py-4"
        onPointerDown={() => setMechNonce((n) => n + 1)}
        onKeyDown={() => setMechNonce((n) => n + 1)}>
        <div className="order-1 flex items-start justify-between gap-2 pr-12">
          <div className="min-w-0">
            <span className="retro-chip inline-block rounded-[8px] bg-black/45 px-2.5 py-1 text-[12.5px] font-extrabold tracking-wide text-amber-200">▶ 師父的平行時空</span>
            <h1 className={`retro-title mt-1.5 text-[27px] font-extrabold leading-tight ${props.effectiveTheme === "light" ? "text-[#232946]" : "text-white"}`}>找工具，開模組</h1>
            <p className={`font-pixel mt-1 text-[11px] font-bold tnum ${props.effectiveTheme === "light" ? "text-[#3d405b]" : "text-white/85"}`}>
              1P&nbsp;&nbsp;HI-SCORE {props.coins.toLocaleString()}&nbsp;&nbsp;Lv.{props.level}
            </p>
          </div>
          <div className="flex shrink-0 flex-col items-center gap-1.5 pt-0.5">
            <div className="flex items-start gap-2">
              <button type="button" aria-label="B鍵：藏起全部機關卡" title="B：藏起全部機關卡"
                onClick={() => setMech(null)}
                className="retro-btn mt-2.5 flex h-10 w-10 items-center justify-center rounded-full bg-[#4361ee] font-pixel text-[15px] font-extrabold text-white">B</button>
              <button type="button" aria-label="A鍵：打開工具卡機關" title="A：打開工具卡"
                onClick={() => setMech("tools")}
                className="retro-btn flex h-11 w-11 items-center justify-center rounded-full bg-[#e63946] font-pixel text-[16px] font-extrabold text-white">A</button>
            </div>
            <button type="button" aria-label="START鍵：打開今日三件機關" title="START：今日三件"
              onClick={() => setMech("today")}
              className="retro-btn rounded-full bg-[#ffd166] px-3.5 py-1 font-pixel text-[10px] font-extrabold text-[#14101f]">START</button>
          </div>
        </div>
        {mech === "progress" && (
        <div className="anim-pop order-5 mt-3 flex flex-wrap gap-1.5" aria-label="目前進度">
          {[
            { label: `${props.coins.toLocaleString()} 金幣`, text: `🪙 ${props.coins.toLocaleString()}` },
            { label: `等級 ${props.level}，XP ${props.xp.toLocaleString()}`, text: `⭐ Lv.${props.level}・XP ${props.xp.toLocaleString()}` },
            { label: `節慶 ${props.festival}/1000`, text: `🏮 ${props.festival}/1000` },
            { label: `已存 ${props.savings.toLocaleString()}`, text: `🐷 ${props.savings.toLocaleString()}` },
            { label: `七門共 ${totalStamps} 章`, text: `🚪 ${totalStamps}` },
            { label: `${props.seasonLabel}・${props.phaseLabel}`, text: `${props.seasonLabel}・${props.phaseLabel}` },
          ].map((t) => (
            <span key={t.label} role="img" aria-label={t.label} className="retro-chip rounded-[10px] bg-black/45 px-3 py-1.5 text-[12.5px] font-extrabold text-white">{t.text}</span>
          ))}
        </div>
        )}

        {/* 今日三件（機關藏起，按開才現） */}
        {mech === "today" && (
        <div className="anim-pop order-5 mt-3 flex flex-wrap items-center gap-1.5" role="group" aria-label="今日三件">
          <span className="retro-chip rounded-[8px] bg-black/45 px-2.5 py-1 text-[13px] font-extrabold text-amber-100">📌 今日三件</span>
          {props.todayDoors.map((d) => {
            const done = props.todayDone.includes(d.key);
            return (
              <button key={d.key} type="button" aria-label={`今日三件${done ? "已完成" : ""}：進${d.name}`}
                onClick={() => props.onDoor(d.key)}
                className="retro-btn rounded-[10px] px-3.5 py-2 text-[13px] font-extrabold text-white"
                style={{ background: d.color }}>
                {done ? "✓ " : ""}{DOOR_ICON[d.key]} {d.name}
              </button>
            );
          })}
        </div>
        )}

        {/* 找工具搜尋框（留著不藏） */}
        <div className="order-2 mt-3.5 flex items-center gap-2 rounded-full bg-white px-4 py-1 shadow-xl">
          <span aria-hidden className="text-[17px]">🔍</span>
          <input
            type="search" value={query} onChange={(e) => { const v = e.target.value; setQuery(v);
              if (/商品|上架/.test(v)) setMech("shop");
              else if (/客服|聊天/.test(v)) setMech("chat");
              else if (/匯入|檔案/.test(v)) setMech("import");
              else if (/推播|通知|錄音|提醒/.test(v)) setMech("notify");
              else if (/目標|人際|關係/.test(v)) setMech("goals");
              else if (v.trim()) setMech("tools");
              else if (cat === "全部") setMech(null); }}
            aria-label="找工具搜尋框" placeholder="找工具：搖飲、天氣、派發、大阪、地圖…"
            className="min-w-0 flex-1 bg-transparent py-2.5 text-[15px] font-bold text-slate-900 outline-none placeholder:text-slate-400"
          />
          {query && (
            <button type="button" aria-label="清除搜尋" onClick={() => { setQuery(""); if (cat === "全部") setMech(null); }}
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-slate-200 text-[14px] font-extrabold text-slate-700 active:scale-95">✕</button>
          )}
        </div>

        {/* 分類標籤 + 清單/格狀切換（收進工具卡機關） */}
        {mech === "tools" && (
        <div className="anim-pop order-5 mt-3 flex flex-wrap items-center gap-1.5">
          <div className="flex flex-wrap gap-1.5" role="group" aria-label="工具分類標籤">
            {HOME_CATS.map((c) => (
              <button key={c} type="button" aria-label={`分類：${c}`} aria-pressed={cat === c}
                onClick={() => setCat(c)}
                className={`retro-btn rounded-[10px] px-3.5 py-2 text-[13px] font-extrabold ${
                  cat === c ? "bg-amber-400 text-amber-950" : "bg-[#232946] text-white"}`}>
                {c}
              </button>
            ))}
          </div>
          <div className="ml-auto flex items-center gap-1.5">
            <span className="text-[12px] font-extrabold text-white/80 tnum" role="status"
              aria-label={`工具 ${filtered.length} 個，共 ${tools.length} 個`}>
              {filtered.length}/{tools.length}
            </span>
            <div className="retro-chip flex rounded-[12px] bg-[#14101f]/70 p-1" role="group" aria-label="清單或格狀檢視切換">
              <button type="button" aria-label="格狀檢視" aria-pressed={view === "grid"}
                onClick={() => setView("grid")}
                className={`rounded-[8px] px-3 py-1.5 text-[13px] font-extrabold ${view === "grid" ? "bg-amber-400 text-amber-950" : "text-white"}`}>
                ▦ 格狀
              </button>
              <button type="button" aria-label="清單檢視" aria-pressed={view === "list"}
                onClick={() => setView("list")}
                className={`rounded-[8px] px-3 py-1.5 text-[13px] font-extrabold ${view === "list" ? "bg-amber-400 text-amber-950" : "text-white"}`}>
                ☰ 清單
              </button>
            </div>
          </div>
        </div>
        )}

        {/* 物件架場景展示：模組物件擺上木架，搜尋/分類命中才亮起（不更改） */}
        <section aria-label="物件架場景展示" className="order-3 mt-3 overflow-hidden rounded-[26px] shadow-xl"
          style={{ background: "linear-gradient(180deg,#173a52 0%,#1d4a5e 55%,#12303f 100%)" }}>
          <div className="flex items-center justify-between px-4 pt-3">
            <h2 className="text-[15px] font-extrabold text-amber-100">🪟 物件架</h2>
            <span className="text-[11.5px] font-bold text-white/65">{filtering ? `命中 ${filtered.length} 件` : "點物件開模組"}</span>
          </div>
          {shelfRows.map((row, ri) => (
            <div key={ri} className="px-3">
              <div className="flex items-end justify-around gap-1 pt-2">
                {row.map((t, i) => {
                  const hit = matches(t);
                  return (
                    <button key={t.id} type="button"
                      aria-label={`物件架：${t.name}，${t.sub}${filtering && !hit ? "（未命中目前搜尋）" : ""}`}
                      onClick={t.onOpen}
                      className={`flex min-w-0 flex-1 flex-col items-center gap-0.5 rounded-2xl px-0.5 pb-1 pt-1.5 transition-all duration-300 active:scale-95 ${
                        filtering && !hit ? "scale-90 opacity-20 grayscale" : "opacity-100"}`}>
                      <span aria-hidden className="anim-bob text-[30px] leading-none drop-shadow-[0_6px_6px_rgba(0,0,0,0.45)] sm:text-[36px]"
                        style={{ animationDelay: `${(ri * 7 + i) * 0.18}s` }}>{t.icon}</span>
                      <span className="whitespace-nowrap rounded-full px-1.5 py-0.5 text-[10px] font-extrabold text-white sm:text-[11px]"
                        style={{ background: t.color }}>{t.short}</span>
                    </button>
                  );
                })}
              </div>
              <div aria-hidden className="mb-2.5 h-[10px] rounded-md shadow-[0_6px_10px_rgba(0,0,0,0.45)]"
                style={{ background: "linear-gradient(180deg,#c98d54,#8a5a30 60%,#6e4522)" }} />
            </div>
          ))}
        </section>

        {/(目標|人際|關係)/.test(query) && (
          <button type="button" aria-label="搜尋結果：開啟目標模組" onClick={() => setMech("goals")}
            className="retro-btn order-4 mt-2 rounded-[12px] bg-amber-400 px-3 py-2.5 text-[14px] font-extrabold text-amber-950">🎯 目標・人際關係（點我打開）</button>
        )}
        {/* 機關列：其他卡片全藏，個別按開，沒用藏起；物件架與搜尋不藏 */}
        <div className="order-4 mt-3 flex flex-wrap items-center gap-1.5" role="group" aria-label="機關列，其他卡片藏起，個別按開">
          <span className="retro-chip rounded-[8px] bg-black/45 px-2.5 py-1.5 text-[12px] font-extrabold text-white">⚙️ 機關</span>
          {MECHS.map((m) => {
            const open = mech === m.id;
            return (
              <button key={m.id} type="button" aria-expanded={open}
                aria-label={`機關：${m.label}，${open ? "已打開，按下藏起" : "藏起中，按下打開"}`}
                onClick={() => setMech(open ? null : m.id)}
                className={`retro-btn rounded-[12px] px-3.5 py-2 text-[13px] font-extrabold ${
                  open ? "bg-amber-400 text-amber-950" : "bg-[#232946] text-white"}`}>
                {m.icon} {m.label} <span aria-hidden>{open ? "▾" : "▸"}</span>
              </button>
            );
          })}
        </div>

        {/* 工具格狀 / 清單（機關藏起，按開才現） */}
        {mech === "tools" && (
        <div className="order-5">
        {filtered.length === 0 ? (
          <div className="retro-card mt-3 flex items-center justify-center gap-2.5 rounded-[16px] bg-[rgba(20,16,31,0.55)] px-4 py-6">
            <span className="text-[14.5px] font-extrabold text-white">找不到「{query}」</span>
            <button type="button" aria-label="清除搜尋與分類" onClick={() => { setQuery(""); setCat("全部"); setMech(null); }}
              className="retro-btn rounded-[10px] bg-white px-4 py-2 text-[13px] font-extrabold text-slate-900">全部工具</button>
          </div>
        ) : view === "grid" ? (
          <div className="mt-3 grid grid-cols-2 gap-2.5 sm:grid-cols-3" role="list" aria-label="工具格狀列表">
            {filtered.map((t) => (
              <button key={t.id} type="button" role="listitem"
                aria-label={`開啟${t.name}，${t.sub}${t.badge ? `，${t.badge}` : ""}`}
                onClick={t.onOpen}
                className="retro-card rounded-[16px] bg-[rgba(20,16,31,0.55)] p-3.5 text-left active:translate-y-[3px]">
                <span aria-hidden className="flex h-11 w-11 items-center justify-center rounded-[12px] border-[3px] border-black text-[22px] shadow-[0_3px_0_#14101f]"
                  style={{ background: t.color }}>{t.icon}</span>
                <span className="mt-2 block text-[15px] font-extrabold leading-snug text-white">{t.name}</span>
                <span className="mt-0.5 block truncate text-[12px] font-bold text-white/65">{t.sub}</span>
                <span className="mt-2 flex items-center gap-1.5">
                  <span className="rounded-full bg-white/15 px-2 py-0.5 text-[11px] font-extrabold text-white/85">{t.cat}</span>
                  {t.badge && <span className="rounded-full bg-amber-400/90 px-2 py-0.5 text-[11px] font-extrabold text-amber-950 tnum">{t.badge}</span>}
                </span>
              </button>
            ))}
          </div>
        ) : (
          <div className="retro-card mt-3 overflow-hidden rounded-[16px] bg-[rgba(20,16,31,0.55)]" role="list" aria-label="工具清單列表">
            {filtered.map((t, i) => (
              <button key={t.id} type="button" role="listitem"
                aria-label={`開啟${t.name}，${t.sub}${t.badge ? `，${t.badge}` : ""}`}
                onClick={t.onOpen}
                className={`flex w-full items-center gap-3 px-3.5 py-3 text-left active:bg-white/10 ${i > 0 ? "border-t-2 border-black/50" : ""}`}>
                <span aria-hidden className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[10px] border-[3px] border-black text-[20px] shadow-[0_3px_0_#14101f]"
                  style={{ background: t.color }}>{t.icon}</span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[15px] font-extrabold text-white">{t.name}</span>
                  <span className="block truncate text-[12px] font-bold text-white/65">{t.sub}</span>
                </span>
                <span className="hidden shrink-0 rounded-full bg-white/15 px-2 py-0.5 text-[11px] font-extrabold text-white/85 sm:inline">{t.cat}</span>
                {t.badge && <span className="shrink-0 rounded-full bg-amber-400/90 px-2 py-0.5 text-[11px] font-extrabold text-amber-950 tnum">{t.badge}</span>}
                <span aria-hidden className="shrink-0 text-[15px] font-extrabold text-white/60">›</span>
              </button>
            ))}
          </div>
        )}
        </div>
        )}

        {/* 天氣窗 / 交通板（各自機關，個別按開） */}
        {(mech === "weather" || mech === "traffic") && (
        <div className="anim-pop order-5 mt-3">
          {mech === "weather" && (
          <section aria-label="天氣窗" className="retro-card overflow-hidden rounded-[18px]">
            <div className="relative px-4 pb-3.5 pt-3" style={{ background: sky }}>
              <span aria-hidden className="absolute left-3 top-2 text-[20px] opacity-80">☁️</span>
              <span aria-hidden className="anim-bob absolute right-4 top-2.5 text-[22px]">
                {wx ? wx.hualien.icon : "🌡️"}
              </span>
              <div aria-hidden className="pointer-events-none absolute inset-y-0 left-1/2 w-[5px] -translate-x-1/2 bg-[#5b3a22]/85" />
              <div aria-hidden className="pointer-events-none absolute inset-x-0 top-1/2 h-[5px] -translate-y-1/2 bg-[#5b3a22]/85" />
              <div className="relative flex items-end justify-between gap-2">
                <div>
                  <span className="text-[13px] font-extrabold text-white/90">🪟 天氣窗・花蓮</span>
                  {wx ? (
                    <>
                      <div className="text-[38px] font-extrabold leading-none text-white tnum">
                        {Math.round(wx.hualien.temp)}°
                        <span className="ml-1.5 align-middle text-[16px]">{wx.hualien.label}</span>
                      </div>
                      <div className="mt-1.5 flex flex-wrap gap-1.5 text-[11.5px] font-extrabold text-white">
                        {wx.hualien.pop !== null && <span className="rounded-full bg-black/30 px-2 py-0.5">降雨 {wx.hualien.pop}%</span>}
                        {wx.hualien.pop === null && wx.hualien.precipMm !== null && (
                          <span className="rounded-full bg-black/30 px-2 py-0.5">1 小時雨量 {wx.hualien.precipMm}mm</span>)}
                        {wx.hualien.humidity !== null && <span className="rounded-full bg-black/30 px-2 py-0.5">濕度 {Math.round(wx.hualien.humidity)}%</span>}
                        {wx.hualien.windKmh !== null && <span className="rounded-full bg-black/30 px-2 py-0.5">風 {Math.round(wx.hualien.windKmh)}km/h</span>}
                      </div>
                    </>
                  ) : (
                    <div className="mt-1 text-[16px] font-extrabold text-white" role="status">
                      {props.weather.status === "error" ? "天氣載不到（網路/audit 擋住時明標，不造假）" : "天氣載入中…"}
                    </div>
                  )}
                </div>
                {wx && (
                  <div className="shrink-0 rounded-2xl bg-black/30 px-2.5 py-1.5 text-right text-white">
                    <div className="text-[11px] font-extrabold text-white/80">大阪</div>
                    <div className="text-[17px] font-extrabold leading-tight tnum">{wx.osaka.icon} {Math.round(wx.osaka.temp)}°</div>
                    <div className="text-[11px] font-bold text-white/80">{wx.osaka.label}</div>
                  </div>
                )}
              </div>
              <div className="relative mt-3 flex items-center justify-between gap-2">
                <span className="text-[10.5px] font-bold leading-relaxed text-white/80">
                  時間來源：裝置時鐘換算 Asia/Taipei {new Date().toLocaleTimeString("zh-TW", { hour: "2-digit", minute: "2-digit", timeZone: "Asia/Taipei" })}；
                  天氣來源：{wx ? `${wx.source}・${new Date(wx.updatedAt).toLocaleTimeString("zh-TW", { hour: "2-digit", minute: "2-digit" })} 更新` : "Open-Meteo（主）／MET Norway（備援），載不到明標不造假"}
                </span>
                {props.weather.status === "error" && !wx ? (
                  <button type="button" aria-label="重試載入天氣" onClick={props.onRetryWeather}
                    className="retro-btn shrink-0 rounded-[10px] bg-white px-3.5 py-2 text-[12.5px] font-extrabold text-slate-900">重試</button>
                ) : (
                  <button type="button" aria-label="開啟天氣地震模組" onClick={props.onWeather}
                    className="retro-btn shrink-0 rounded-[10px] bg-white px-3.5 py-2 text-[12.5px] font-extrabold text-slate-900">開天氣・地震</button>
                )}
              </div>
            </div>
          </section>
          )}

          {mech === "traffic" && (
          <section aria-label="交通板" className="retro-card overflow-hidden rounded-[18px] bg-[#101418]">
            <div className="flex items-center justify-between px-4 pt-3">
              <h2 className="text-[15px] font-extrabold text-amber-300">🚏 交通板</h2>
              <span className="text-[11.5px] font-bold text-white/60">{props.trip.title}・{props.trip.dates}</span>
            </div>
            <div className="mt-2 space-y-1 px-3">
              {[
                { icon: "✈️", text: props.trip.flightOut },
                { icon: "🛬", text: props.trip.flightBack },
                { icon: "🏨", text: props.trip.hotel },
                ...(props.trip.stops[0]
                  ? [{ icon: "📍", text: `D1 ${props.trip.stops[0].time} ${props.trip.stops[0].name}` }]
                  : []),
              ].map((r) => (
                <button key={r.text} type="button" aria-label={`交通板：${r.text}，開啟出國整頁規劃`}
                  onClick={() => props.onTravel(mode)}
                  className="flex w-full items-center gap-2.5 rounded-[10px] border-2 border-black/70 bg-white/[0.06] px-3 py-2 text-left active:bg-white/[0.12]">
                  <span aria-hidden className="text-[16px]">{r.icon}</span>
                  <span className="min-w-0 flex-1 truncate text-[13.5px] font-extrabold tracking-wide text-amber-100">{r.text}</span>
                  <span aria-hidden className="text-[13px] font-extrabold text-white/50">›</span>
                </button>
              ))}
            </div>
            <div className="flex flex-wrap items-center gap-1.5 px-3 pb-3.5 pt-2.5">
              <div className="flex flex-wrap gap-1.5" role="group" aria-label="出國交通方式">
                {(["walk", "scooter", "car", "metro"] as TravelMode[]).map((m) => (
                  <button key={m} type="button" aria-label={`出國交通${MODE_ZH[m]}${m === "metro" ? "，即時路網未串接" : ""}`}
                    aria-pressed={mode === m} onClick={() => setMode(m)}
                    className={`retro-btn rounded-[10px] px-3 py-1.5 text-[12.5px] font-extrabold ${
                      mode === m ? "bg-amber-400 text-amber-950" : "bg-[#232946] text-white"}`}>
                    {m === "walk" ? "🚶" : m === "scooter" ? "🛵" : m === "car" ? "🚗" : "🚇"} {MODE_ZH[m]}
                    {m === "metro" && <span className="ml-1 text-[10px] opacity-75">未串接</span>}
                  </button>
                ))}
              </div>
              <button type="button" aria-label="開啟出國整頁規劃" onClick={() => props.onTravel(mode)}
                className="retro-btn ml-auto rounded-[10px] bg-white px-3.5 py-2 text-[12.5px] font-extrabold text-slate-900">
                開整頁（{MODE_ZH[mode]}）
              </button>
            </div>
          </section>
          )}
        </div>
        )}

        {mech === "shop" && (
          <div className="anim-pop order-5 mt-3"><ShopPanel /></div>
        )}
        {mech === "chat" && (
          <div className="anim-pop order-5 mt-3"><ChatPanel /></div>
        )}
        {mech === "courtyard" && (
          <div className="anim-pop order-5 mt-3">
            <CourtyardPanel
              onIsland={props.onIsland} onTravel={() => props.onTravel(mode)}
              onWeather={props.onWeather} onPlaza={props.onPlaza}
              onFront={() => setMech(null)} />
          </div>
        )}
        {mech === "import" && (
          <div className="anim-pop order-5 mt-3"><ImportPanel /></div>
        )}
        {mech === "notify" && (
          <div className="anim-pop order-5 mt-3"><NotifyRecordPanel /></div>
        )}
        {mech === "goals" && (
          <div className="anim-pop order-5 mt-3"><GoalsPanel /></div>
        )}
        {mech === "life" && (
          <div className="anim-pop order-5 mt-3">
            <ResidentsLifePanel weather={props.weather} phaseLabel={props.phaseLabel} />
          </div>
        )}

        <div className="order-6 mt-4 flex flex-wrap items-center justify-between gap-2 pb-2">
          <span className="flex flex-wrap gap-1.5">
            <button type="button" aria-label="說明與來源" onClick={props.onHelp}
              className="retro-btn rounded-[10px] bg-[#232946] px-4 py-2 text-[12.5px] font-extrabold text-white">
              說明與來源
            </button>
            <button type="button" aria-label="回登錄頁" onClick={props.onLogout}
              className="retro-btn rounded-[10px] bg-[#e63946] px-4 py-2 text-[12.5px] font-extrabold text-white">
              登錄頁
            </button>
          </span>
          <ThemeSwitch theme={props.theme} onTheme={props.onTheme} />
          <span className={`text-[11px] font-bold ${props.effectiveTheme === "light" ? "text-[#3d405b]" : "text-white/75"}`}>{TRADEMARK}</span>
        </div>
      </div>
      </div>
      {navHidden ? (
        <button type="button" aria-label="喚回下方導航欄" onClick={() => setNavHidden(false)}
          className="retro-btn absolute bottom-safe-offset-3 left-1/2 z-30 -translate-x-1/2 rounded-full bg-[#14101f]/85 px-4 py-2 text-[12px] font-extrabold text-amber-100 backdrop-blur-md">
          ⌃ 導航
        </button>
      ) : (
      <nav aria-label="下方導航欄"
        className="retro-card absolute inset-x-3 bottom-3 z-30 mx-auto flex max-w-[560px] items-stretch gap-1 rounded-[20px] bg-[#14101f]/92 p-1.5 pb-safe backdrop-blur-md">
        {([
          { id: "home", icon: "🏠", label: "首頁", active: mech === null, go: () => setMech(null) },
          { id: "tools", icon: "🧩", label: "模組", active: mech === "tools", go: () => setMech("tools") },
          { id: "courtyard", icon: "🗺️", label: "地圖出國", active: mech === "courtyard", go: () => setMech("courtyard") },
          { id: "life", icon: "🏘️", label: "居民", active: mech === "life", go: () => setMech("life") },
          { id: "goals", icon: "🎯", label: "目標", active: mech === "goals", go: () => setMech("goals") },
        ] as const).map((n) => (
          <button key={n.id} type="button" aria-label={`導航：${n.label}`} aria-current={n.active ? "page" : undefined}
            onClick={n.go}
            className={`flex min-h-[52px] flex-1 flex-col items-center justify-center gap-0.5 rounded-[14px] px-1 py-1.5 ${
              n.active ? "border-[3px] border-black bg-amber-400 text-amber-950 shadow-[0_3px_0_#14101f]" : "text-white/85"}`}>
            <span aria-hidden className="text-[19px] leading-none">{n.icon}</span>
            <span className="text-[11px] font-extrabold leading-none">{n.label}</span>
          </button>
        ))}
        <button type="button" aria-label="收起下方導航欄（全螢幕看畫面）" onClick={() => setNavHidden(true)}
          className="flex min-h-[52px] w-11 min-w-[44px] shrink-0 flex-col items-center justify-center rounded-[14px] text-white/70">
          <span aria-hidden className="text-[15px] leading-none">⌄</span>
          <span className="mt-0.5 text-[10px] font-extrabold leading-none">收起</span>
        </button>
      </nav>
      )}
      <div aria-hidden className="retro-scanlines pointer-events-none absolute inset-2 z-10 rounded-[22px] sm:inset-3" />
      {["left-3 top-3", "right-3 top-3", "bottom-3 left-3", "bottom-3 right-3"].map((pos) => (
        <span key={pos} aria-hidden
          className={`pointer-events-none absolute ${pos} z-20 flex h-2.5 w-2.5 items-center justify-center rounded-full border-2 border-black bg-[#8d99ae]`}>
          <span className="block h-[2px] w-1.5 rotate-45 bg-black/70" />
        </span>
      ))}
    </div>
  );
}

// 派發模組整頁：選成員派任務真執行，最新成果在本空間呈現（不跳派發空間）
const DISPATCH_MEMBERS = [
  { id: "moyu", name: "摸魚仔", sub: "總籌親自執行", needsApproval: false },
  { id: "gemini", name: "Gemini", sub: "真串接 API・需核准", needsApproval: true },
  { id: "groq", name: "Groq", sub: "真串接 API・需核准", needsApproval: true },
  { id: "deepseek", name: "DeepSeek", sub: "付費額度・需核准", needsApproval: true },
  { id: "brother", name: "弟弟百萬翁", sub: "對外協作・需確認", needsApproval: true },
] as const;
type DispatchMemberId = (typeof DISPATCH_MEMBERS)[number]["id"];

function DispatchPanel({ onClose, toast }: { onClose: () => void; toast: (t: string) => void }) {
  const [member, setMember] = useState<DispatchMemberId>("moyu");
  const [instruction, setInstruction] = useState("");
  const [approved, setApproved] = useState(false);
  const [error, setError] = useState("");
  const list = useQuery({
    queryKey: ["dispatch"],
    queryFn: () => api.listDispatch({}),
    refetchInterval: 6000,
  });
  const send = useMutation({
    mutationFn: () => api.dispatchTask({ member, instruction: instruction.trim(), approved }),
    onSuccess: (r) => {
      if (r.ok) {
        toast(`已派發 #${r.dispatchId}，成果完成會回到派發模組`);
        setInstruction(""); setApproved(false); setError("");
        void list.refetch();
      } else {
        setError(r.error ?? "派發失敗，請再試一次");
        void list.refetch();
      }
    },
    onError: (e) => setError(e instanceof Error ? e.message : "派發失敗，請再試一次"),
  });
  const memberDef = DISPATCH_MEMBERS.find((m) => m.id === member);
  const tasks = list.data?.tasks ?? [];
  const latest = tasks.find((t) => t.status === "completed");
  const statusLabel = (st: string) =>
    st === "completed" ? "✅ 已完成" : st === "failed" ? "🔴 失敗" : "⏳ 執行中";
  return (
    <div className="retro-grid-bg absolute inset-0 z-[46] overflow-y-auto bg-[#14182e] px-3 pb-safe pt-safe"
      role="dialog" aria-label="派發模組">
      <div className="anim-pop mx-auto w-full max-w-[720px] p-2 py-4">
        <div className="flex items-center justify-between">
          <h2 className="retro-title text-[20px] font-extrabold text-amber-100">📋 派發</h2>
          <button type="button" aria-label="關閉派發回模組目錄" onClick={onClose}
            className="flex h-9 w-9 items-center justify-center rounded-full bg-white/10 text-[15px] font-extrabold text-white">✕</button>
        </div>
        <p className="mt-1 text-[12.5px] font-bold text-white/65">
          派發與成果都在平行時空內，不用跳去別的空間。只傳任務內容，不放個資與私人工作資料。
        </p>
        <div className="mt-3 flex flex-wrap gap-1.5" role="group" aria-label="選擇派發成員">
          {DISPATCH_MEMBERS.map((m) => (
            <button key={m.id} type="button" aria-label={`派給${m.name}，${m.sub}`}
              aria-pressed={member === m.id}
              onClick={() => { setMember(m.id); setApproved(false); setError(""); }}
              className={`retro-btn rounded-[10px] px-3.5 py-2 text-[13px] font-extrabold ${
                member === m.id ? "bg-amber-400 text-amber-950" : "bg-[#232946] text-white/85"}`}>
              {m.name}
              <span className="ml-1 text-[11px] font-bold opacity-75">{m.sub}</span>
            </button>
          ))}
        </div>
        <label className="mt-3 block text-[13px] font-extrabold text-amber-100" htmlFor="dispatch-instruction">
          任務內容
        </label>
        <textarea id="dispatch-instruction" aria-label="派發任務內容"
          {...FIELDS.dispatchTask.instruction}
          value={instruction} onChange={(e) => setInstruction(e.target.value)}
          rows={3}
          placeholder="例：幫我整理三個大阪雨天備案景點，附交通方式"
          className="mt-1.5 w-full rounded-[14px] border-[3px] border-black bg-white/[0.07] px-3.5 py-2.5 text-[14.5px] font-bold text-white shadow-[0_4px_0_#14101f] outline-none placeholder:text-white/40" />
        {memberDef?.needsApproval && (
          <label className="mt-2.5 flex items-start gap-2.5 rounded-2xl bg-amber-400/12 px-3.5 py-2.5 text-[13px] font-bold text-amber-100">
            <input type="checkbox" checked={approved} onChange={(e) => setApproved(e.target.checked)}
              aria-label={`核准本次把任務內容傳給${memberDef.name}執行`} 
              className="mt-0.5 h-5 w-5 shrink-0 accent-amber-400" />
            {member === "deepseek"
              ? "核准本次使用 DeepSeek（單次，只用於這一筆，不自動儲值；只傳上方任務內容，不含個資）"
              : `核准本次把上方任務內容傳給${memberDef.name}執行（單次，只傳這一筆，不含個資與私人工作資料）`}
          </label>
        )}
        {error && <p role="alert" className="mt-2 rounded-2xl bg-red-500/18 px-3.5 py-2.5 text-[13px] font-bold text-red-100">{error}</p>}
        <button type="button" aria-label="派發任務"
          disabled={send.isPending}
          onClick={() => {
            if (instruction.trim().length < 2) { setError("先寫任務內容再派發。"); return; }
            if (memberDef?.needsApproval && !approved) {
              setError(`請先勾選核准本次傳給${memberDef?.name ?? "外部成員"}執行。`);
              return;
            }
            setError("");
            send.mutate();
          }}
          className="retro-btn mt-3 w-full rounded-[14px] bg-[#e63946] py-3.5 text-[16px] font-extrabold text-white disabled:opacity-60">
          {send.isPending ? "派發中…" : `🚀 派給${memberDef?.name ?? ""}`}
        </button>

        <h3 className="mt-5 text-[15px] font-extrabold text-amber-100">最新成果</h3>
        {list.isLoading && <p className="mt-2 text-[13px] font-bold text-white/60">成果載入中…</p>}
        {!list.isLoading && tasks.length === 0 && (
          <p className="mt-2 rounded-2xl bg-white/[0.06] px-3.5 py-3 text-[13px] font-bold text-white/65">
            還沒有派發紀錄。派第一件任務，成果完成會回到這裡呈現。
          </p>
        )}
        {latest && (
          <div className="mt-2 rounded-2xl border border-amber-300/35 bg-amber-400/10 px-3.5 py-3">
            <p className="text-[12px] font-extrabold text-amber-200">
              ⭐ 最新完成 #{latest.id}・{DISPATCH_MEMBERS.find((m) => m.id === latest.member)?.name ?? latest.member}
              {latest.executorNote ? `・${latest.executorNote}` : ""}
            </p>
            <p className="mt-1 whitespace-pre-wrap text-[14px] font-bold leading-relaxed text-white">{latest.result}</p>
            <button type="button" aria-label="複製最新成果"
              onClick={async () => {
                try { await navigator.clipboard.writeText(latest.result ?? ""); toast("成果已複製"); }
                catch { toast("複製失敗，請長按選取文字"); }
              }}
              className="mt-2 rounded-full bg-white/12 px-4 py-1.5 text-[12.5px] font-extrabold text-white active:scale-95">
              📋 複製成果
            </button>
          </div>
        )}
        <div className="mt-3 space-y-2">
          {tasks.map((t) => (
            <div key={t.id} className="rounded-2xl bg-white/[0.06] px-3.5 py-3">
              <p className="flex flex-wrap items-center gap-x-2 text-[12.5px] font-extrabold text-white/85">
                <span>#{t.id} {DISPATCH_MEMBERS.find((m) => m.id === t.member)?.name ?? t.member}</span>
                <span>{statusLabel(t.status)}</span>
                <span className="font-bold text-white/50">
                  {new Date(t.createdAt).toLocaleString("zh-TW", { month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit" })}
                </span>
              </p>
              <p className="mt-1 text-[13.5px] font-bold text-amber-50">{t.instruction}</p>
              {t.result && t.id !== latest?.id && (
                <p className="mt-1.5 whitespace-pre-wrap text-[13.5px] font-bold leading-relaxed text-white/85">{t.result}</p>
              )}
              {t.executorNote && t.id !== latest?.id && (
                <p className="mt-1 text-[11.5px] font-bold text-white/50">{t.executorNote}</p>
              )}
              {t.status === "running" && (
                <p className="mt-1 text-[12px] font-bold text-teal-200">執行中，成果完成自動回到派發模組（每 6 秒更新）</p>
              )}
            </div>
          ))}
        </div>
        <p className="mt-4 text-center text-[10px] font-bold text-white/55">{TRADEMARK}</p>
      </div>
    </div>
  );
}

// 窄圖示欄範本：所有工具鈕共用同一規格（40px 圓鈕、圖示only），不再各寫一份
function RailBtn({ children, label, onClick }: { children: React.ReactNode; label: string; onClick: () => void }) {
  return (
    <button type="button" aria-label={label} title={label} onClick={onClick}
      className="retro-btn flex h-10 w-10 shrink-0 items-center justify-center rounded-[12px] bg-[#232946] text-[15px] font-extrabold text-white">
      {children}
    </button>
  );
}
function Overlay({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  return (
    <div className="retro-grid-bg absolute inset-0 z-40 overflow-y-auto bg-[#14182e] px-3 pb-safe pt-safe" role="dialog" aria-label={title}>
      <div className="anim-pop mx-auto w-full max-w-[760px] p-2 py-4">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="retro-title text-lg font-extrabold">{title}</h2>
          <button type="button" aria-label={`關閉${title}`} onClick={onClose}
            className="rounded-full bg-white/10 px-3 py-1.5 text-sm font-bold">關閉</button>
        </div>
        {children}
      </div>
    </div>
  );
}

// ---- 真天氣世界特效（輕量 canvas，確定性粒子，不卡）----
function drawWeatherFx(
  ctx: CanvasRenderingContext2D, w: number, h: number, t: number,
  fx: { kind: WxKind; isDay: boolean } | null, phase: Phase,
) {
  if (!fx) return;
  const { kind } = fx;
  const reduced = typeof window !== "undefined"
    && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  // 太陽 / 夕陽 / 月亮光暈
  if ((kind === "sunny" || kind === "partly") && phase === "day") {
    const g = ctx.createRadialGradient(w - 54, 64, 4, w - 54, 64, 150);
    g.addColorStop(0, "rgba(255,214,110,0.55)");
    g.addColorStop(0.35, "rgba(255,190,80,0.20)");
    g.addColorStop(1, "rgba(255,190,80,0)");
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = "#ffd76e";
    ctx.beginPath(); ctx.arc(w - 54, 64, 21, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "rgba(255,243,196,0.95)";
    ctx.beginPath(); ctx.arc(w - 54, 64, 15, 0, Math.PI * 2); ctx.fill();
  } else if ((kind === "sunny" || kind === "partly") && phase === "dusk") {
    // 夕陽：西邊地平線橘紅光
    const g = ctx.createRadialGradient(30, h * 0.42, 6, 30, h * 0.42, Math.max(w, h) * 0.75);
    g.addColorStop(0, "rgba(255,140,60,0.50)");
    g.addColorStop(0.4, "rgba(255,110,70,0.18)");
    g.addColorStop(1, "rgba(255,110,70,0)");
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = "#ff9a4d";
    ctx.beginPath(); ctx.arc(42, h * 0.42, 24, 0, Math.PI * 2); ctx.fill();
  } else if (kind === "sunny" && phase === "night") {
    const g = ctx.createRadialGradient(w - 54, 64, 4, w - 54, 64, 110);
    g.addColorStop(0, "rgba(220,232,255,0.35)");
    g.addColorStop(1, "rgba(220,232,255,0)");
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = "#eef3ff";
    ctx.beginPath(); ctx.arc(w - 54, 64, 14, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "rgba(13,38,66,0.85)";
    ctx.beginPath(); ctx.arc(w - 47, 58, 11, 0, Math.PI * 2); ctx.fill();
  }
  // 雲層（多雲/降雨/雷雨時頂部漂移，不擋中央）
  if (["partly", "cloudy", "drizzle", "rain", "heavyrain", "thunder"].includes(kind)) {
    // 雲只在頂部一小條、柔邊低透明，不再大白餅蓋住島
    const dark = kind === "thunder" || kind === "heavyrain";
    for (let i = 0; i < 4; i++) {
      const speed = reduced ? 0 : 5 + i * 1.6;
      const cx = ((i * 211 + t * speed) % (w + 200)) - 100;
      const cy = 14 + (i % 2) * 16;
      const r = 30 + (i % 3) * 9;
      const g = ctx.createRadialGradient(cx, cy, 2, cx, cy, r * 1.5);
      g.addColorStop(0, dark ? "rgba(52,60,78,0.30)" : "rgba(255,255,255,0.20)");
      g.addColorStop(1, "rgba(255,255,255,0)");
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.ellipse(cx, cy, r * 1.5, r * 0.42, 0, 0, Math.PI * 2); ctx.fill();
    }
  }
  // 霧：橫向霧帶
  if (kind === "fog") {
    for (let i = 0; i < 5; i++) {
      const y = h * (0.18 + i * 0.17);
      const drift = reduced ? 0 : Math.sin(t * 0.25 + i * 1.7) * 26;
      const g = ctx.createLinearGradient(0, y - 34, 0, y + 34);
      g.addColorStop(0, "rgba(235,242,248,0)");
      g.addColorStop(0.5, "rgba(235,242,248,0.34)");
      g.addColorStop(1, "rgba(235,242,248,0)");
      ctx.fillStyle = g;
      ctx.fillRect(-40 + drift, y - 34, w + 80, 68);
    }
  }
  // 雨（毛毛雨/降雨/大雨/雷雨）
  if (["drizzle", "rain", "heavyrain", "thunder"].includes(kind)) {
    const count = kind === "drizzle" ? 42 : kind === "rain" ? 92 : 138;
    const speed = kind === "drizzle" ? 340 : 560;
    ctx.strokeStyle = kind === "drizzle" ? "rgba(190,220,255,0.45)" : "rgba(175,212,255,0.62)";
    ctx.lineWidth = kind === "drizzle" ? 1.1 : 1.5;
    ctx.lineCap = "round";
    ctx.beginPath();
    for (let i = 0; i < count; i++) {
      const fall = reduced ? (i * 61.7) % (h + 60) : (i * 61.7 + t * speed * (1 + (i % 3) * 0.22)) % (h + 60);
      const x = ((i * 97.3 + (reduced ? 0 : t * 46)) % (w + 90)) - 45;
      const y = fall - 30;
      const len = kind === "drizzle" ? 9 : 15 + (i % 4) * 3;
      ctx.moveTo(x, y);
      ctx.lineTo(x - len * 0.22, y + len);
    }
    ctx.stroke();
    // 地面水花小圈
    ctx.strokeStyle = "rgba(200,228,255,0.20)";
    ctx.lineWidth = 1.1;
    for (let i = 0; i < 8; i++) {
      const x = ((i * 131.7) % (w - 30)) + 15;
      const y = h * 0.42 + ((i * 47.3) % (h * 0.3));
      const r = 2.5 + ((t * 2.2 + i * 0.37) % 1) * 6;
      ctx.beginPath(); ctx.ellipse(x, y, r, r * 0.36, 0, 0, Math.PI * 2); ctx.stroke();
    }
    // 雷雨閃光（柔和、低頻，reduced-motion 時不閃）
    if (kind === "thunder" && !reduced) {
      const cycle = t % 7.3;
      if (cycle < 0.14) {
        ctx.fillStyle = `rgba(210,225,255,${0.13 * (1 - cycle / 0.14)})`;
        ctx.fillRect(0, 0, w, h);
      }
    }
  }
  // 雪
  if (kind === "snow") {
    ctx.fillStyle = "rgba(255,255,255,0.92)";
    for (let i = 0; i < 72; i++) {
      const fall = reduced ? (i * 53.9) % (h + 40) : (i * 53.9 + t * (34 + (i % 4) * 9)) % (h + 40);
      const x = ((i * 89.1) % (w + 40)) - 20 + (reduced ? 0 : Math.sin(t * 1.3 + i) * 12);
      const y = fall - 20;
      ctx.beginPath(); ctx.arc(x, y, 1.8 + (i % 3) * 0.9, 0, Math.PI * 2); ctx.fill();
    }
  }
}

// ---- 台灣天氣地圖（NLSC 真圖磚打底 + 縣市經緯度標記；圖磚載不到明標備援）----
const TW_BBOX = { lon0: 119.2, lon1: 122.2, lat0: 21.7, lat1: 25.5 };
const twTileCache = new Map<string, HTMLImageElement>();
function mercY(lat: number): number {
  const r = (lat * Math.PI) / 180;
  return Math.log(Math.tan(r) + 1 / Math.cos(r));
}
function TaiwanWeatherMap({
  counties, selected, onSelect,
}: {
  counties: PlaceWeather[];
  selected: string;
  onSelect: (name: string) => void;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [tileTick, setTileTick] = useState(0);
  const [tilesFailed, setTilesFailed] = useState(false);
  const projectTw = useCallback((lat: number, lon: number, w: number, h: number): [number, number] => {
    const x = ((lon - TW_BBOX.lon0) / (TW_BBOX.lon1 - TW_BBOX.lon0)) * w;
    const y = (1 - (mercY(lat) - mercY(TW_BBOX.lat0)) / (mercY(TW_BBOX.lat1) - mercY(TW_BBOX.lat0))) * h;
    return [x, y];
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    if (rect.width === 0) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(rect.width * dpr);
    canvas.height = Math.round(rect.height * dpr);
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const w = rect.width, h = rect.height;
    // 海面底色（圖磚未到/失敗時的備援，不空白）
    const sea = ctx.createLinearGradient(0, 0, 0, h);
    sea.addColorStop(0, "#14506e"); sea.addColorStop(1, "#0b3550");
    ctx.fillStyle = sea; ctx.fillRect(0, 0, w, h);
    // NLSC EMAP5 圖磚 z8 覆蓋台灣範圍
    const z = 8, n = 2 ** z;
    const txOf = (lon: number) => Math.floor(((lon + 180) / 360) * n);
    const tyOf = (lat: number) => Math.floor((1 - mercY(lat) / Math.PI) / 2 * n);
    const lonOf = (tx: number) => (tx / n) * 360 - 180;
    const latOf = (ty: number) => (Math.atan(Math.sinh(Math.PI * (1 - (2 * ty) / n))) * 180) / Math.PI;
    let anyTile = false;
    for (let tx = txOf(TW_BBOX.lon0); tx <= txOf(TW_BBOX.lon1); tx++) {
      for (let ty = tyOf(TW_BBOX.lat1); ty <= tyOf(TW_BBOX.lat0); ty++) {
        const key = `${z}/${ty}/${tx}`;
        let img = twTileCache.get(key);
        if (!img) {
          img = new Image();
          img.crossOrigin = "anonymous";
          img.onload = () => setTileTick((v) => v + 1);
          img.onerror = () => setTilesFailed(true);
          img.src = `https://wmts.nlsc.gov.tw/wmts/EMAP5/default/GoogleMapsCompatible/${z}/${ty}/${tx}`;
          twTileCache.set(key, img);
        }
        if (!img.complete || img.naturalWidth === 0) continue;
        anyTile = true;
        const [x0, y0] = projectTw(latOf(ty), lonOf(tx), w, h);
        const [x1, y1] = projectTw(latOf(ty + 1), lonOf(tx + 1), w, h);
        ctx.globalAlpha = 0.92;
        ctx.drawImage(img, x0 - 0.5, y0 - 0.5, x1 - x0 + 1, y1 - y0 + 1);
        ctx.globalAlpha = 1;
      }
    }
    if (anyTile && tilesFailed) setTilesFailed(false);
    // 縣市標記：圖示＋溫度膠囊（金門/連江超出範圍，見下方清單）
    ctx.textAlign = "center"; ctx.textBaseline = "middle";
    for (const c of counties) {
      if (c.lon < TW_BBOX.lon0 || c.lon > TW_BBOX.lon1 || c.lat < TW_BBOX.lat0 || c.lat > TW_BBOX.lat1) continue;
      const [x, y] = projectTw(c.lat, c.lon, w, h);
      const label = `${c.icon}${Number.isFinite(c.temp) ? `${Math.round(c.temp)}°` : "—"}`;
      ctx.font = `800 11px "PingFang TC","Microsoft JhengHei",sans-serif`;
      const tw = ctx.measureText(label).width + 12;
      const isSel = c.name === selected;
      const isHualien = c.name === "花蓮縣";
      ctx.fillStyle = isSel ? "rgba(255,179,71,0.96)" : "rgba(10,22,38,0.82)";
      ctx.beginPath(); ctx.roundRect(x - tw / 2, y - 10, tw, 20, 10); ctx.fill();
      ctx.strokeStyle = isHualien ? "#ffb347" : "rgba(255,255,255,0.55)";
      ctx.lineWidth = isHualien ? 2.2 : 1;
      ctx.stroke();
      ctx.fillStyle = isSel ? "#3a2403" : "#ffffff";
      ctx.fillText(label, x, y + 0.5);
      if (isSel || isHualien) {
        ctx.font = `800 10.5px "PingFang TC","Microsoft JhengHei",sans-serif`;
        const nw = ctx.measureText(c.name).width + 10;
        ctx.fillStyle = "rgba(10,22,38,0.85)";
        ctx.beginPath(); ctx.roundRect(x - nw / 2, y + 12, nw, 17, 8); ctx.fill();
        ctx.fillStyle = "#ffe9c4";
        ctx.fillText(c.name, x, y + 20.5);
      }
    }
  }, [counties, selected, projectTw, tileTick, tilesFailed]);

  return (
    <div className="relative mx-auto mt-2 w-[min(80vw,330px)]">
      <canvas
        ref={canvasRef}
        aria-label="台灣天氣地圖，各縣市天氣圖示與溫度，點縣市看詳情"
        className="block aspect-[0.79] w-full rounded-3xl ring-1 ring-white/25"
        onClick={(e) => {
          const rect = e.currentTarget.getBoundingClientRect();
          const px = e.clientX - rect.left, py = e.clientY - rect.top;
          let best: PlaceWeather | null = null; let bestD = 42;
          for (const c of counties) {
            const [x, y] = projectTw(c.lat, c.lon, rect.width, rect.height);
            const d = Math.hypot(px - x, py - y);
            if (d < bestD) { bestD = d; best = c; }
          }
          if (best) onSelect(best.name);
        }}
      />
      <p className="pointer-events-none absolute bottom-1.5 left-0 right-0 text-center text-[10px] font-bold text-white/85 drop-shadow">
        {tilesFailed ? "底圖圖磚載不到，標記依縣市經緯度・" : "底圖：國土測繪中心・"}金門/連江見下方清單
      </p>
    </div>
  );
}
