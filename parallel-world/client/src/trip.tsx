// 專屬開發者商標宣告: 温小玉♪(´ε｀ )偷懶一下_yhn
// 出國門・大阪 Trip Canvas：照 trip-canvas 架構整合進出國門，不新作空間。
// 頂部摘要三卡（航班/飯店/費用進度）、左每日站點×右常駐互動地圖、全行程/D1-D5、
// 底圖 GSI標準/淡色/1961-69舊航照/ArcGIS衛星、同頁切清單/搭車流程/微縮島/雙城街角。
// 行程為師父提供（2027/1/11-15 大阪5天4夜2人），全部可編輯、自動存檔；
// 站點座標經 OpenStreetMap Nominatim 查證（2026-12-25），圖磚實測可用，不假裝即時。
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { JourneyPanel, type JourneyMapApi, type JourneyStop, type TravelMode } from "./journey";

export interface TripStop {
  id: string; day: number; time: string; name: string; note: string;
  lat?: number; lon?: number;
}
export interface TripCheck { id: string; label: string; done: boolean }
export interface TripData {
  title: string; dates: string; people: number;
  flightOut: string; flightBack: string; hotel: string;
  paid: number; total: number; theme?: "dark" | "light";
  stops: TripStop[]; checklist: TripCheck[];
}

export const DEFAULT_TRIP: TripData = {
  title: "大阪 5 天 4 夜",
  dates: "2027/1/11（一）– 1/15（五）",
  people: 2,
  flightOut: "樂桃 T2 去程 09:30 – 13:20",
  flightBack: "樂桃 回程 15:15 – 17:30",
  hotel: "心齋橋舒適飯店・4 晚含早餐",
  paid: 20000,
  total: 39098,
  theme: "dark",
  stops: [
    { id: "d1-kix", day: 1, time: "13:20", name: "關西機場抵達", note: "入境、領行李，往南海電鐵方向", lat: 34.4342045, lon: 135.2225230 },
    { id: "d1-namba", day: 1, time: "15:00", name: "難波站", note: "南海電鐵機場線到難波，轉御堂筋線或步行", lat: 34.6636625, lon: 135.5017751 },
    { id: "d1-hotel", day: 1, time: "16:30", name: "心齋橋舒適飯店入住", note: "放行李、休息一下再出門", lat: 34.6721369, lon: 135.5035552 },
    { id: "d1-dotonbori", day: 1, time: "18:30", name: "道頓堀・戎橋", note: "固力果跑跑人、晚餐散步", lat: 34.66907, lon: 135.50130 },
    { id: "d2-kizu", day: 2, time: "08:00", name: "木津市場", note: "大阪木津卸賣市場，早餐海鮮", lat: 34.6572725, lon: 135.5000135 },
    { id: "d2-yasaka", day: 2, time: "10:00", name: "難波八阪神社", note: "大獅子頭舞台", lat: 34.66148, lon: 135.49673 },
    { id: "d2-kaiyukan", day: 2, time: "13:00", name: "海遊館", note: "大阪港，旁邊天保山大摩天輪", lat: 34.6551600, lon: 135.4293909 },
    { id: "d2-shinsekai", day: 2, time: "17:30", name: "新世界・通天閣", note: "串炸街、通天閣夜景", lat: 34.65254, lon: 135.50631 },
    { id: "d3-castle", day: 3, time: "09:00", name: "大阪城", note: "天守閣、城公園慢慢逛", lat: 34.6871828, lon: 135.5253958 },
    { id: "d3-umeda", day: 3, time: "13:30", name: "梅田・藍天大廈", note: "空中庭園展望台看大阪全景", lat: 34.7052927, lon: 135.4905349 },
    { id: "d3-katsuoji", day: 3, time: "15:30", name: "勝尾寺（備案）", note: "備案：箕面勝尾寺，達摩不倒翁", lat: 34.8656228, lon: 135.4922571 },
    { id: "d4-usj", day: 4, time: "08:30", name: "日本環球影城 USJ", note: "整天玩，地球儀前拍照", lat: 34.6656393, lon: 135.4324527 },
    { id: "d4-hotel", day: 4, time: "20:00", name: "回心齋橋飯店", note: "JR 夢咲線轉環狀線回難波", lat: 34.6721369, lon: 135.5035552 },
    { id: "d5-shop", day: 5, time: "10:00", name: "心齋橋筋採買", note: "拱廊商店街最後採買", lat: 34.67335, lon: 135.50137 },
    { id: "d5-namba", day: 5, time: "13:00", name: "難波往機場", note: "南海電鐵回關西機場，預留報到時間", lat: 34.6636625, lon: 135.5017751 },
    { id: "d5-kix", day: 5, time: "15:15", name: "關西機場・樂桃回程", note: "15:15 起飛，17:30 抵達", lat: 34.4342045, lon: 135.2225230 },
  ],
  checklist: [
    { id: "c-passport", label: "護照（效期確認）", done: false },
    { id: "c-flight", label: "樂桃訂位確認", done: false },
    { id: "c-hotel", label: "心齋橋舒適飯店訂房", done: false },
    { id: "c-vjw", label: "Visit Japan Web 入境申報", done: false },
    { id: "c-esim", label: "eSIM／漫遊", done: false },
    { id: "c-icoca", label: "交通卡 ICOCA", done: false },
    { id: "c-usj", label: "USJ 門票", done: false },
    { id: "c-cash", label: "日圓現金", done: false },
    { id: "c-insurance", label: "旅遊平安險", done: false },
    { id: "c-power", label: "行動電源", done: false },
  ],
};

const DAY_LABEL = ["全行程", "D1 1/11（一）", "D2 1/12（二）", "D3 1/13（三）", "D4 1/14（四）", "D5 1/15（五）"];
const DAY_COLOR = ["#ffb347", "#ff6b6b", "#2ec4b6", "#4da3ff", "#b388ff", "#ffd93d"];
function vibrate(ms = 10) { try { navigator.vibrate?.(ms); } catch { /* 略過 */ } }
const uid = () => `t${Date.now().toString(36)}${Math.floor(Math.random() * 999)}`;

// ---------- 常駐互動地圖（GSI / ArcGIS 真圖磚，自寫 canvas） ----------
type Basemap = "gsi" | "pale" | "old" | "sat";
const BASEMAPS: { key: Basemap; label: string; attr: string }[] = [
  { key: "gsi", label: "GSI 標準", attr: "地理院タイル © 国土地理院" },
  { key: "pale", label: "GSI 淡色", attr: "地理院タイル © 国土地理院" },
  { key: "old", label: "1961–69 舊航照", attr: "地理院タイル（1961–69年撮影）© 国土地理院" },
  { key: "sat", label: "ArcGIS 衛星", attr: "Esri, Maxar, Earthstar Geographics" },
];
function tileUrl(base: Basemap, z: number, x: number, y: number): string {
  if (base === "sat") return `https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/${z}/${y}/${x}`;
  if (base === "pale") return `https://cyberjapandata.gsi.go.jp/xyz/pale/${z}/${x}/${y}.png`;
  if (base === "old") return `https://cyberjapandata.gsi.go.jp/xyz/ort_old10/${z}/${x}/${y}.png`;
  return `https://cyberjapandata.gsi.go.jp/xyz/std/${z}/${x}/${y}.png`;
}
const tileCache = new Map<string, HTMLImageElement>();
function worldPx(lat: number, lon: number, z: number): [number, number] {
  const size = 256 * 2 ** z;
  const x = ((lon + 180) / 360) * size;
  const s = Math.sin((lat * Math.PI) / 180);
  const y = (0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * size;
  return [x, y];
}
function latLonAtPx(x: number, y: number, z: number): [number, number] {
  const size = 256 * 2 ** z;
  const lon = (x / size) * 360 - 180;
  const n = Math.PI - (2 * Math.PI * y) / size;
  const lat = (180 / Math.PI) * Math.atan(0.5 * (Math.exp(n) - Math.exp(-n)));
  return [lat, lon];
}

interface MapCam { lat: number; lon: number; z: number }
function TripMap(props: {
  stops: TripStop[]; day: number; basemap: Basemap;
  selected: TripStop | null; flyNonce: number;
  onSelect: (s: TripStop) => void;
  onCenter: (lat: number, lon: number) => void;
  light: boolean;
}) {
  const { stops, day, basemap, selected, flyNonce, onSelect, onCenter, light } = props;
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const camRef = useRef<MapCam>({ lat: 34.6687, lon: 135.5009, z: 13 });
  const [tick, setTick] = useState(0);
  const [bubble, setBubble] = useState<{ stop: TripStop; x: number; y: number; key: number } | null>(null);
  const dragRef = useRef<{ x: number; y: number; moved: boolean } | null>(null);
  const shown = useMemo(
    () => stops.filter((s) => s.lat !== undefined && s.lon !== undefined && (day === 0 || s.day === day)),
    [stops, day],
  );

  // 點站點：地圖飛過去＋氣泡 4.5 秒淡出
  useEffect(() => {
    if (!selected || selected.lat === undefined || selected.lon === undefined) return;
    const from = { ...camRef.current };
    const to: MapCam = { lat: selected.lat, lon: selected.lon, z: Math.max(from.z, 15) };
    const t0 = performance.now();
    let raf = 0;
    const step = (now: number) => {
      const k = Math.min(1, (now - t0) / 850);
      const e = 1 - (1 - k) ** 3;
      camRef.current = {
        lat: from.lat + (to.lat - from.lat) * e,
        lon: from.lon + (to.lon - from.lon) * e,
        z: from.z + (to.z - from.z) * e,
      };
      setTick((t) => t + 1);
      if (k < 1) raf = requestAnimationFrame(step);
      else {
        const wrap = wrapRef.current;
        if (wrap) setBubble({ stop: selected, x: wrap.clientWidth / 2, y: wrap.clientHeight / 2, key: Date.now() });
      }
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selected?.id, flyNonce]);

  useEffect(() => {
    if (!bubble) return;
    const t = setTimeout(() => setBubble(null), 4500);
    return () => clearTimeout(t);
  }, [bubble]);

  useEffect(() => {
    const canvas = canvasRef.current, wrap = wrapRef.current;
    if (!canvas || !wrap) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const w = wrap.clientWidth, h = wrap.clientHeight;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = w * dpr; canvas.height = h * dpr;
    canvas.style.width = `${w}px`; canvas.style.height = `${h}px`;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const cam = camRef.current;
    const z = Math.max(10, Math.min(17, Math.round(cam.z)));
    const scale = 2 ** (cam.z - z);
    const [cx, cy] = worldPx(cam.lat, cam.lon, z);
    ctx.fillStyle = light ? "#e8eef2" : "#12242e";
    ctx.fillRect(0, 0, w, h);
    const x0 = Math.floor((cx - w / 2 / scale) / 256), x1 = Math.floor((cx + w / 2 / scale) / 256);
    const y0 = Math.floor((cy - h / 2 / scale) / 256), y1 = Math.floor((cy + h / 2 / scale) / 256);
    let loading = false;
    for (let tx = x0; tx <= x1; tx++) for (let ty = y0; ty <= y1; ty++) {
      const url = tileUrl(basemap, z, tx, ty);
      let img = tileCache.get(url);
      if (!img) {
        img = new Image();
        img.crossOrigin = "anonymous";
        img.onload = () => setTick((t) => t + 1);
        img.src = url;
        tileCache.set(url, img);
        if (tileCache.size > 320) tileCache.delete(tileCache.keys().next().value ?? "");
      }
      const dx = w / 2 + (tx * 256 - cx) * scale;
      const dy = h / 2 + (ty * 256 - cy) * scale;
      if (img.complete && img.naturalWidth > 0) ctx.drawImage(img, dx, dy, 256 * scale + 1, 256 * scale + 1);
      else loading = true;
    }
    // 同日站點連線（示意順序，非道路路線，明標於圖例）
    const byDay = new Map<number, TripStop[]>();
    for (const s of shown) byDay.set(s.day, [...(byDay.get(s.day) ?? []), s]);
    for (const [d, list] of byDay) {
      if (list.length < 2) continue;
      ctx.strokeStyle = DAY_COLOR[d] ?? "#ffb347";
      ctx.globalAlpha = 0.75; ctx.lineWidth = 3; ctx.setLineDash([7, 6]);
      ctx.beginPath();
      list.forEach((s, i) => {
        const [px, py] = worldPx(s.lat ?? cam.lat, s.lon ?? cam.lon, z);
        const sx = w / 2 + (px - cx) * scale, sy = h / 2 + (py - cy) * scale;
        if (i === 0) ctx.moveTo(sx, sy); else ctx.lineTo(sx, sy);
      });
      ctx.stroke(); ctx.setLineDash([]); ctx.globalAlpha = 1;
    }
    // 站點針
    shown.forEach((s) => {
      const [px, py] = worldPx(s.lat ?? cam.lat, s.lon ?? cam.lon, z);
      const sx = w / 2 + (px - cx) * scale, sy = h / 2 + (py - cy) * scale;
      if (sx < -30 || sx > w + 30 || sy < -30 || sy > h + 30) return;
      const idx = stops.filter((x) => x.day === s.day).findIndex((x) => x.id === s.id);
      const isSel = selected?.id === s.id;
      ctx.beginPath();
      ctx.arc(sx, sy, isSel ? 15 : 12, 0, Math.PI * 2);
      ctx.fillStyle = DAY_COLOR[s.day] ?? "#ffb347";
      ctx.fill();
      ctx.lineWidth = 2.5; ctx.strokeStyle = "#ffffff"; ctx.stroke();
      ctx.fillStyle = "#1c2430";
      ctx.font = "800 11px system-ui, sans-serif";
      ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.fillText(String(idx + 1), sx, sy + 0.5);
    });
    if (loading) {
      ctx.fillStyle = light ? "rgba(30,40,50,0.65)" : "rgba(255,248,234,0.75)";
      ctx.font = "700 12px system-ui, sans-serif"; ctx.textAlign = "center";
      ctx.fillText("地圖圖磚載入中…", w / 2, h - 26);
    }
    onCenter(cam.lat, cam.lon);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tick, basemap, shown, selected?.id, light]);

  const pick = (clientX: number, clientY: number) => {
    const wrap = wrapRef.current;
    if (!wrap) return;
    const rect = wrap.getBoundingClientRect();
    const mx = clientX - rect.left, my = clientY - rect.top;
    const cam = camRef.current;
    const z = Math.max(10, Math.min(17, Math.round(cam.z)));
    const scale = 2 ** (cam.z - z);
    const [cx, cy] = worldPx(cam.lat, cam.lon, z);
    let best: TripStop | null = null, bestD = 30;
    for (const s of shown) {
      const [px, py] = worldPx(s.lat ?? cam.lat, s.lon ?? cam.lon, z);
      const sx = rect.width / 2 + (px - cx) * scale, sy = rect.height / 2 + (py - cy) * scale;
      const d = Math.hypot(sx - mx, sy - my);
      if (d < bestD) { bestD = d; best = s; }
    }
    if (best) { vibrate(12); onSelect(best); }
  };
  const pan = (dx: number, dy: number) => {
    const cam = camRef.current;
    const z = Math.max(10, Math.min(17, Math.round(cam.z)));
    const scale = 2 ** (cam.z - z);
    const [cx, cy] = worldPx(cam.lat, cam.lon, z);
    const [lat, lon] = latLonAtPx(cx - dx / scale, cy - dy / scale, z);
    camRef.current = { ...cam, lat, lon };
    setBubble(null);
    setTick((t) => t + 1);
  };
  const zoom = (d: number) => {
    camRef.current = { ...camRef.current, z: Math.max(10, Math.min(17, camRef.current.z + d)) };
    setTick((t) => t + 1);
  };
  return (
    <div ref={wrapRef} className="relative h-full min-h-[280px] w-full overflow-hidden">
      <canvas
        ref={canvasRef}
        aria-label="大阪行程地圖，可拖移，點站點針看資訊"
        className="absolute inset-0 touch-none"
        onPointerDown={(e) => { dragRef.current = { x: e.clientX, y: e.clientY, moved: false }; (e.target as HTMLElement).setPointerCapture(e.pointerId); }}
        onPointerMove={(e) => {
          const d = dragRef.current;
          if (!d) return;
          const dx = e.clientX - d.x, dy = e.clientY - d.y;
          if (Math.abs(dx) + Math.abs(dy) > 4) d.moved = true;
          if (d.moved) { pan(dx, dy); d.x = e.clientX; d.y = e.clientY; }
        }}
        onPointerUp={(e) => { if (dragRef.current && !dragRef.current.moved) pick(e.clientX, e.clientY); dragRef.current = null; }}
        onWheel={(e) => zoom(e.deltaY < 0 ? 0.6 : -0.6)}
      />
      {bubble && (
        <div key={bubble.key} role="status"
          className="anim-bubble pointer-events-none absolute z-10 max-w-[230px] -translate-x-1/2 -translate-y-[calc(100%+22px)] rounded-2xl bg-[rgba(13,24,40,0.92)] px-3.5 py-2.5 text-center shadow-xl"
          style={{ left: bubble.x, top: bubble.y }}>
          <p className="text-[14px] font-extrabold text-white">{bubble.stop.time} {bubble.stop.name}</p>
          {bubble.stop.note && <p className="mt-0.5 text-[12px] font-bold leading-snug text-white/75">{bubble.stop.note}</p>}
        </div>
      )}
      <div className="absolute right-2 top-2 z-10 flex flex-col gap-1.5">
        <button type="button" aria-label="地圖放大" onClick={() => zoom(1)}
          className="flex h-9 w-9 items-center justify-center rounded-full bg-[rgba(13,24,40,0.78)] text-lg font-extrabold text-white backdrop-blur-md">＋</button>
        <button type="button" aria-label="地圖縮小" onClick={() => zoom(-1)}
          className="flex h-9 w-9 items-center justify-center rounded-full bg-[rgba(13,24,40,0.78)] text-lg font-extrabold text-white backdrop-blur-md">－</button>
      </div>
      <p className="pointer-events-none absolute bottom-1.5 left-2 z-10 rounded-full bg-black/45 px-2 py-0.5 text-[10px] font-bold text-white/85">
        {BASEMAPS.find((b) => b.key === basemap)?.attr}・虛線為站點順序示意
      </p>
    </div>
  );
}

// ---------- 微縮島 3D：7 大區立體連通（自寫 canvas 等角投影） ----------
interface Zone { id: string; name: string; sub: string; lat: number; lon: number; color: string; h: number; landmark: string }
const ZONES: Zone[] = [
  { id: "namba", name: "難波・心齋橋・道頓堀", sub: "戎橋／飯店基地", lat: 34.6687, lon: 135.5013, color: "#ff6b6b", h: 26, landmark: "glico" },
  { id: "castle", name: "大阪城", sub: "天守閣／城公園", lat: 34.6872, lon: 135.5254, color: "#2ec4b6", h: 20, landmark: "castle" },
  { id: "umeda", name: "梅田・藍天大廈", sub: "空中庭園", lat: 34.7053, lon: 135.4905, color: "#4da3ff", h: 34, landmark: "sky" },
  { id: "tennoji", name: "天王寺・通天閣", sub: "HARUKAS／新世界", lat: 34.6490, lon: 135.5100, color: "#ffb347", h: 32, landmark: "tower" },
  { id: "port", name: "大阪港・海遊館", sub: "摩天輪／渡船", lat: 34.6552, lon: 135.4294, color: "#38b6d3", h: 18, landmark: "wheel" },
  { id: "usj", name: "USJ 環球影城", sub: "地球儀", lat: 34.6656, lon: 135.4325, color: "#b388ff", h: 16, landmark: "globe" },
  { id: "shinosaka", name: "新大阪・北郊", sub: "往勝尾寺方向", lat: 34.7341, lon: 135.5019, color: "#9ccc65", h: 22, landmark: "station" },
];
const LINES: { name: string; color: string; pts: string[] }[] = [
  { name: "御堂筋線", color: "#e60012", pts: ["shinosaka", "umeda", "namba", "tennoji"] },
  { name: "中央線", color: "#009944", pts: ["port", "namba", "castle"] },
  { name: "夢咲線", color: "#8e44ad", pts: ["usj", "port", "namba"] },
];
const NPC_LINES = ["師父！大阪見！", "戎橋集合別迷路喔", "章魚燒要趁熱吃", "USJ 地球儀前拍照！", "勝尾寺達摩保佑你"];
type Ground = "sat" | "gsi" | "style";
type SkyMode = "day" | "dusk" | "night";
type WxMode = "sunny" | "cloudy" | "rain";

function zoneXY(z: Zone): [number, number] {
  return [(z.lon - 135.478) * 88, (34.692 - z.lat) * 111]; // km, y 向南為正
}
function seeded(n: number): number {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}

function MiniIsland(props: { toast: (t: string) => void; light: boolean }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const [ground, setGround] = useState<Ground>("style");
  const [sky, setSky] = useState<SkyMode>("dusk");
  const [wx, setWx] = useState<WxMode>("sunny");
  const [era, setEra] = useState<2027 | 1980>(2027);
  const [view, setView] = useState<"god" | "fp">("god");
  const [bubble, setBubble] = useState("");
  const stateRef = useRef({ yaw: -0.5, pitch: 0.62, rescue: null as null | { zone: Zone; t: number }, greet: 0, fp: { x: 0, y: 2.2, heading: 0.4, look: 0 }, keys: new Set<string>() });
  const optRef = useRef({ ground, sky, wx, era, view });
  optRef.current = { ground, sky, wx, era, view };
  const dragRef = useRef<{ x: number; y: number; moved: boolean } | null>(null);

  const say = (text: string) => {
    setBubble(text);
    window.setTimeout(() => setBubble((b) => (b === text ? "" : b)), 3400);
  };

  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
      stateRef.current.keys.add(e.key.toLowerCase());
    };
    const up = (e: KeyboardEvent) => stateRef.current.keys.delete(e.key.toLowerCase());
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    return () => { window.removeEventListener("keydown", down); window.removeEventListener("keyup", up); };
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current, wrap = wrapRef.current;
    if (!canvas || !wrap) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    let raf = 0;
    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      const w = wrap.clientWidth, h = wrap.clientHeight;
      if (w === 0 || h === 0) return;
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      if (canvas.width !== Math.round(w * dpr)) { canvas.width = w * dpr; canvas.height = h * dpr; canvas.style.width = `${w}px`; canvas.style.height = `${h}px`; }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const st = stateRef.current, opt = optRef.current;
      const t = now / 1000;
      // 第一視角移動
      if (opt.view === "fp") {
        const sp = 0.045;
        const k = st.keys;
        const fwd = (k.has("w") || k.has("arrowup") ? 1 : 0) - (k.has("s") || k.has("arrowdown") ? 1 : 0);
        const side = (k.has("d") || k.has("arrowright") ? 1 : 0) - (k.has("a") || k.has("arrowleft") ? 1 : 0);
        st.fp.x += (Math.sin(st.fp.heading) * fwd + Math.cos(st.fp.heading) * side) * sp;
        st.fp.y -= (Math.cos(st.fp.heading) * fwd - Math.sin(st.fp.heading) * side) * sp;
        st.fp.x = Math.max(-6.5, Math.min(6.5, st.fp.x));
        st.fp.y = Math.max(-5.5, Math.min(6.5, st.fp.y));
      }
      drawScene(ctx, w, h, t);
    };
    const drawScene = (c: CanvasRenderingContext2D, w: number, h: number, t: number) => {
      const st = stateRef.current, opt = optRef.current;
      const night = opt.sky === "night", dusk = opt.sky === "dusk";
      const old = opt.era === 1980;
      const skyGrad = c.createLinearGradient(0, 0, 0, h);
      if (night) { skyGrad.addColorStop(0, "#0b1230"); skyGrad.addColorStop(1, "#26355e"); }
      else if (dusk) { skyGrad.addColorStop(0, "#3a4a7a"); skyGrad.addColorStop(0.6, "#e8836b"); skyGrad.addColorStop(1, "#f7c59f"); }
      else { skyGrad.addColorStop(0, "#7ec8e3"); skyGrad.addColorStop(1, "#dff3f7"); }
      c.fillStyle = skyGrad; c.fillRect(0, 0, w, h);
      // 太陽/月亮
      c.beginPath();
      c.arc(w * 0.82, h * (night ? 0.16 : dusk ? 0.42 : 0.18), night ? 17 : 24, 0, Math.PI * 2);
      c.fillStyle = night ? "#f5f0d8" : dusk ? "#ffb347" : "#ffd93d";
      c.globalAlpha = opt.wx === "cloudy" ? 0.35 : 0.95; c.fill(); c.globalAlpha = 1;
      if (opt.wx !== "sunny") {
        c.fillStyle = night ? "rgba(40,50,80,0.85)" : "rgba(255,255,255,0.88)";
        for (let i = 0; i < 5; i++) {
          const cxp = ((seeded(i * 7) * w + t * (6 + i * 2)) % (w + 160)) - 80;
          const cyp = 26 + seeded(i * 13) * 46;
          c.beginPath(); c.ellipse(cxp, cyp, 52, 15, 0, 0, Math.PI * 2); c.fill();
          c.beginPath(); c.ellipse(cxp + 30, cyp + 5, 38, 12, 0, 0, Math.PI * 2); c.fill();
        }
      }

      const scale = Math.min(w / 10.6, h / 9.4);
      const proj = (x: number, y: number, z: number): [number, number] => {
        if (opt.view === "fp") {
          // 第一視角：以玩家位置/朝向透視投影（z 為高度 km*0.09）
          const dx = x - st.fp.x, dy = st.fp.y - y;
          const sin = Math.sin(-st.fp.heading), cos = Math.cos(-st.fp.heading);
          const rx = dx * cos - dy * sin, ry = dx * sin + dy * cos;
          const depth = Math.max(0.25, ry);
          const f = h * 1.15;
          return [w / 2 + (rx / depth) * f * 0.55, h * 0.58 + st.fp.look - ((z * 0.09 + 0.16) / depth) * f * 0.55];
        }
        const cos = Math.cos(st.yaw), sin = Math.sin(st.yaw);
        const rx = x * cos - y * sin, ry = x * sin + y * cos;
        return [w / 2 + rx * scale, h * 0.56 + ry * scale * st.pitch - z * scale * 0.028];
      };

      // 地面
      const corners: [number, number][] = [[-7, -6], [7, -6], [7, 7], [-7, 7]];
      const cps = corners.map(([x, y]) => proj(x, y, 0));
      const groundPath = () => {
        c.beginPath();
        cps.forEach(([x, y], i) => (i === 0 ? c.moveTo(x, y) : c.lineTo(x, y)));
        c.closePath();
      };
      if (opt.view === "god" && opt.ground !== "style") {
        // 真實圖磚底板 3x3（衛星 ArcGIS / GSI 街道），貼到地面四邊形
        c.save(); groundPath(); c.clip();
        const z = 13;
        const [ccx, ccy] = worldPx(34.692, 135.478, z);
        const ctxTile = Math.floor(ccx / 256), cty = Math.floor(ccy / 256);
        const [tlx, tly] = cps[0] ?? [0, 0], [trx, try_] = cps[1] ?? [w, 0];
        const [brx, bry] = cps[2] ?? [w, h], [blx, bly] = cps[3] ?? [0, h];
        for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) {
          const url = tileUrl(opt.ground === "sat" ? "sat" : "gsi", z, ctxTile + i, cty + j);
          let img = tileCache.get(url);
          if (!img) { img = new Image(); img.crossOrigin = "anonymous"; img.src = url; tileCache.set(url, img); }
          const u0 = (i + 1) / 3, v0 = (j + 1) / 3, u1 = u0 + 1 / 3, v1 = v0 + 1 / 3;
          const lerp2 = (u: number, v: number): [number, number] => [
            (tlx * (1 - u) + trx * u) * (1 - v) + (blx * (1 - u) + brx * u) * v,
            (tly * (1 - u) + try_ * u) * (1 - v) + (bly * (1 - u) + bry * u) * v,
          ];
          const [ax, ay] = lerp2(u0, v0), [bx, by] = lerp2(u1, v0), [dx2, dy2] = lerp2(u0, v1);
          if (img.complete && img.naturalWidth > 0) {
            c.save();
            c.transform((bx - ax) / 256, (by - ay) / 256, (dx2 - ax) / 256, (dy2 - ay) / 256, ax, ay);
            c.drawImage(img, 0, 0, 258, 258);
            c.restore();
          }
        }
        if (night) { c.fillStyle = "rgba(10,16,48,0.45)"; c.fillRect(0, 0, w, h); }
        if (old) { c.fillStyle = "rgba(190,140,70,0.28)"; c.fillRect(0, 0, w, h); }
        c.restore();
      } else {
        groundPath();
        c.fillStyle = old ? "#c9b18a" : night ? "#2a4a66" : dusk ? "#6fae8e" : "#a8e0b8";
        c.fill();
        // 大阪灣（西側海面）
        c.save(); groundPath(); c.clip();
        const [sx0, sy0] = proj(-7, -6, 0), [sx1] = proj(-3.4, -6, 0);
        const sea = c.createLinearGradient(sx0, 0, sx1, 0);
        sea.addColorStop(0, night ? "#123a5e" : "#2e8fb8"); sea.addColorStop(1, "rgba(46,143,184,0)");
        c.fillStyle = sea; c.fillRect(0, sy0 - 80, sx1 + 60, h);
        c.restore();
      }
      groundPath();
      c.strokeStyle = old ? "rgba(120,90,50,0.6)" : "rgba(255,255,255,0.35)";
      c.lineWidth = 2; c.stroke();

      // 地鐵線串連 7 大區
      const zoneById = new Map(ZONES.map((z) => [z.id, z]));
      for (const line of LINES) {
        c.beginPath();
        line.pts.forEach((id, i) => {
          const zn = zoneById.get(id);
          if (!zn) return;
          const [x, y] = zoneXY(zn);
          const [px, py] = proj(x, y, 2);
          if (i === 0) c.moveTo(px, py); else c.lineTo(px, py);
        });
        c.strokeStyle = line.color; c.lineWidth = 3.5; c.globalAlpha = 0.9; c.stroke(); c.globalAlpha = 1;
        // 列車光點沿線跑
        const segs = line.pts.length - 1;
        const prog = (t * 0.07 + seeded(line.name.length)) % 1;
        const seg = Math.min(segs - 1, Math.floor(prog * segs));
        const a = zoneById.get(line.pts[seg] ?? ""), b = zoneById.get(line.pts[seg + 1] ?? "");
        if (a && b) {
          const k = prog * segs - seg;
          const [ax, ay] = zoneXY(a), [bx, by] = zoneXY(b);
          const [px, py] = proj(ax + (bx - ax) * k, ay + (by - ay) * k, 5);
          c.beginPath(); c.arc(px, py, 4.5, 0, Math.PI * 2);
          c.fillStyle = "#ffffff"; c.fill();
          c.lineWidth = 2; c.strokeStyle = line.color; c.stroke();
        }
      }

      // 建物群 + 地標（依深度排序）
      interface Box { x: number; y: number; wdt: number; hgt: number; color: string; zone: Zone }
      const boxes: Box[] = [];
      ZONES.forEach((zn, zi) => {
        const [zx, zy] = zoneXY(zn);
        for (let i = 0; i < 14; i++) {
          const ang = seeded(zi * 100 + i) * Math.PI * 2;
          const rad = 0.35 + seeded(zi * 100 + i + 50) * 0.85;
          boxes.push({
            x: zx + Math.cos(ang) * rad, y: zy + Math.sin(ang) * rad * 0.8,
            wdt: 0.16 + seeded(i + zi) * 0.2,
            hgt: zn.h * (0.35 + seeded(zi * 31 + i) * 0.85),
            color: zn.color, zone: zn,
          });
        }
      });
      const depthOf = (x: number, y: number) => {
        if (opt.view === "fp") return -Math.hypot(x - st.fp.x, y - st.fp.y);
        const cos = Math.cos(st.yaw), sin = Math.sin(st.yaw);
        return x * sin + y * cos;
      };
      boxes.sort((a, b) => depthOf(a.x, a.y) - depthOf(b.x, b.y));
      const shade = (hex: string, f: number): string => {
        const n = parseInt(hex.slice(1), 16);
        const r = Math.min(255, Math.round(((n >> 16) & 255) * f));
        const g = Math.min(255, Math.round(((n >> 8) & 255) * f));
        const bch = Math.min(255, Math.round((n & 255) * f));
        return `rgb(${r},${g},${bch})`;
      };
      for (const box of boxes) {
        if (opt.view === "fp" && Math.hypot(box.x - st.fp.x, box.y - st.fp.y) > 7) continue;
        const hw = box.wdt / 2;
        const rescueFlash = st.rescue?.zone.id === box.zone.id && Math.floor(t * 3) % 2 === 0;
        const base = rescueFlash ? "#ff2222" : old ? "#b09a78" : box.color;
        const p = (dx: number, dy: number, z: number) => proj(box.x + dx, box.y + dy, z);
        const face = (pts: [number, number][], fill: string) => {
          c.beginPath();
          pts.forEach(([x, y], i) => (i === 0 ? c.moveTo(x, y) : c.lineTo(x, y)));
          c.closePath(); c.fillStyle = fill; c.fill();
        };
        face([p(-hw, hw, 0), p(hw, hw, 0), p(hw, hw, box.hgt), p(-hw, hw, box.hgt)], shade(base.startsWith("#") ? base : "#888888", night ? 0.55 : 0.82));
        face([p(hw, -hw, 0), p(hw, hw, 0), p(hw, hw, box.hgt), p(hw, -hw, box.hgt)], shade(base.startsWith("#") ? base : "#888888", night ? 0.42 : 0.66));
        face([p(-hw, -hw, box.hgt), p(hw, -hw, box.hgt), p(hw, hw, box.hgt), p(-hw, hw, box.hgt)],
          old ? "#d8c49c" : night && !old ? shade(box.color, 1.15) : shade(box.color, 1.08));
        if (night || dusk) {
          c.fillStyle = old ? "rgba(255,200,110,0.9)" : "rgba(255,230,150,0.95)";
          for (let wy = 0; wy < 3; wy++) for (let wxp = 0; wxp < 2; wxp++) {
            if (seeded(box.x * 91 + wy * 7 + wxp) < 0.45) continue;
            const [lx, ly] = p(-hw + box.wdt * (0.25 + wxp * 0.45), hw, box.hgt * (0.3 + wy * 0.25));
            c.fillRect(lx - 1.6, ly - 1.6, 3.2, 3.2);
          }
        }
      }
      // 地標 + 彩色分區圖釘（編號+區色，一眼分清 7 大區）
      ZONES.forEach((zn, zi) => {
        const [zx, zy] = zoneXY(zn);
        const [px, py] = proj(zx, zy, zn.h + 36);
        c.font = "800 12px system-ui, sans-serif"; c.textAlign = "center";
        const label = zn.name;
        const tw = c.measureText(label).width + 14;
        c.fillStyle = "rgba(255,252,244,0.94)";
        c.beginPath(); c.roundRect(px - tw / 2, py - 11, tw, 22, 11); c.fill();
        c.strokeStyle = zn.color; c.lineWidth = 2.4; c.stroke();
        c.fillStyle = "#22303f"; c.textBaseline = "middle";
        c.fillText(label, px, py + 0.5);
        // 圖釘：區色圓+白編號+尖角指向地標
        const pinY = py - 30;
        c.fillStyle = zn.color;
        c.beginPath();
        c.moveTo(px, py - 12);
        c.quadraticCurveTo(px - 13, pinY + 4, px - 11, pinY - 4);
        c.arc(px, pinY - 5, 11, Math.PI * 0.95, Math.PI * 2.05);
        c.quadraticCurveTo(px + 13, pinY + 4, px, py - 12);
        c.fill();
        c.strokeStyle = "#ffffff"; c.lineWidth = 2; c.stroke();
        c.fillStyle = "#ffffff"; c.font = "800 12px system-ui, sans-serif";
        c.fillText(String(zi + 1), px, pinY - 4.5);
        drawLandmark(c, zn, proj, t, night || dusk, old);
      });
      // 方向羅盤（上帝視角左上，隨旋轉指向真北）
      if (opt.view === "god") {
        const cxp = 34, cyp = 40;
        c.fillStyle = "rgba(255,252,244,0.92)";
        c.beginPath(); c.arc(cxp, cyp, 26, 0, Math.PI * 2); c.fill();
        c.strokeStyle = "rgba(34,48,63,0.35)"; c.lineWidth = 1.4; c.stroke();
        c.save(); c.translate(cxp, cyp); c.rotate(st.yaw);
        c.fillStyle = "#d64533";
        c.beginPath(); c.moveTo(0, -19); c.lineTo(6, 3); c.lineTo(0, -1); c.lineTo(-6, 3); c.closePath(); c.fill();
        c.fillStyle = "#5b7a99";
        c.beginPath(); c.moveTo(0, 19); c.lineTo(5, 2); c.lineTo(-5, 2); c.closePath(); c.fill();
        c.restore();
        c.fillStyle = "#22303f"; c.font = "800 11px system-ui, sans-serif"; c.textAlign = "center"; c.textBaseline = "middle";
        c.fillText("N", cxp, cyp - 20);
      }
      // NPC 居民沿線走動、靠近揮手
      for (let i = 0; i < 7; i++) {
        const zn = ZONES[i % ZONES.length];
        if (!zn) continue;
        const [zx, zy] = zoneXY(zn);
        const ang = t * 0.35 + i * 1.7;
        const nx = zx + Math.cos(ang) * 0.75, ny = zy + Math.sin(ang) * 0.55;
        const [px, py] = proj(nx, ny, 0);
        const s = opt.view === "fp" ? Math.max(6, 26 / Math.max(0.6, Math.hypot(nx - st.fp.x, ny - st.fp.y))) : 9;
        const bob = Math.abs(Math.sin(t * 5 + i)) * 2.5;
        c.beginPath(); c.arc(px, py - s - bob, s * 0.42, 0, Math.PI * 2);
        c.fillStyle = ["#ffd93d", "#7a5cc6", "#ff8a3d", "#4da3ff", "#c65d8f", "#2ec4b6", "#f5ead2"][i] ?? "#fff"; c.fill();
        c.strokeStyle = "rgba(20,28,40,0.85)"; c.lineWidth = Math.max(2, s * 0.22);
        c.beginPath(); c.moveTo(px, py - s * 0.55 - bob); c.lineTo(px, py - bob); c.stroke();
        const waving = st.greet > t || i === Math.floor(t / 6) % 7;
        if (waving) {
          const wave = Math.sin(t * 10) * s * 0.35;
          c.beginPath(); c.moveTo(px, py - s * 0.5 - bob); c.lineTo(px + s * 0.7, py - s * 1.15 - bob + wave); c.stroke();
        }
      }
      // 救援車
      if (st.rescue) {
        const zn = st.rescue.zone;
        const [zx, zy] = zoneXY(zn);
        const k = Math.min(1, (t - st.rescue.t) / 2.6);
        const [px, py] = proj(zx - 2.4 * (1 - k), zy + 1.6 * (1 - k), 0);
        c.fillStyle = "#ffffff";
        c.beginPath(); c.roundRect(px - 15, py - 13, 30, 14, 4); c.fill();
        c.fillStyle = "#e60012"; c.fillRect(px - 15, py - 8, 30, 4);
        c.beginPath(); c.arc(px, py - 16, 4, 0, Math.PI * 2);
        c.fillStyle = Math.floor(t * 6) % 2 ? "#ff2222" : "#ffb347"; c.fill();
        if (k >= 1 && t - st.rescue.t > 4.6) {
          st.rescue = null;
          say(`${zn.name} 排除完成，安心逛！`);
        }
      }
      // 天氣雨
      if (opt.wx === "rain") {
        c.strokeStyle = "rgba(180,220,255,0.75)"; c.lineWidth = 1.4;
        c.beginPath();
        for (let i = 0; i < 90; i++) {
          const rx = (seeded(i * 3) * w + t * 60) % w;
          const ry = (seeded(i * 7) * h + t * 420) % h;
          c.moveTo(rx, ry); c.lineTo(rx - 4, ry + 13);
        }
        c.stroke();
      }
      if (old) { c.fillStyle = "rgba(200,150,80,0.13)"; c.fillRect(0, 0, w, h); }
      // 第一視角：低頭看見雙手雙腳
      if (opt.view === "fp") {
        const lookDown = Math.max(0, Math.min(1, st.fp.look / 90));
        if (lookDown > 0.25) {
          const stepPh = Math.sin(t * 6) * 8 * lookDown;
          c.fillStyle = "#3a4a6b";
          c.beginPath(); c.ellipse(w / 2 - 34, h - 26 + stepPh, 21, 12, -0.2, 0, Math.PI * 2); c.fill();
          c.beginPath(); c.ellipse(w / 2 + 34, h - 26 - stepPh, 21, 12, 0.2, 0, Math.PI * 2); c.fill();
          c.fillStyle = "#f2c49b";
          c.beginPath(); c.ellipse(38, h - 60 + stepPh * 0.6, 17, 23, 0.3, 0, Math.PI * 2); c.fill();
          c.beginPath(); c.ellipse(w - 38, h - 60 - stepPh * 0.6, 17, 23, -0.3, 0, Math.PI * 2); c.fill();
        }
      }
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const onTap = (clientX: number, clientY: number) => {
    const wrap = wrapRef.current;
    if (!wrap) return;
    const rect = wrap.getBoundingClientRect();
    const mx = clientX - rect.left, my = clientY - rect.top;
    const st = stateRef.current;
    const w = rect.width, h = rect.height;
    const scale = Math.min(w / 10.6, h / 9.4);
    let best: Zone | null = null, bestD = 90;
    for (const zn of ZONES) {
      const [zx, zy] = zoneXY(zn);
      const cos = Math.cos(st.yaw), sin = Math.sin(st.yaw);
      const rx = zx * cos - zy * sin, ry = zx * sin + zy * cos;
      const px = w / 2 + rx * scale, py = h * 0.56 + ry * scale * st.pitch - (zn.h + 36) * scale * 0.028;
      const d = Math.hypot(px - mx, py - my);
      if (d < bestD) { bestD = d; best = zn; }
    }
    if (best) {
      vibrate(18);
      st.rescue = { zone: best, t: performance.now() / 1000 };
      say(`${best.name} 有狀況，救援車趕來中！`);
      props.toast(`${best.name}・${best.sub}`);
    }
  };

  const chip = (active: boolean) =>
    `rounded-full px-3 py-1.5 text-[12.5px] font-extrabold ${active ? "bg-teal-400 text-teal-950" : props.light ? "bg-black/8 text-slate-700" : "bg-white/12 text-white/85"}`;

  return (
    <div>
      <div className="flex flex-wrap gap-1.5" role="group" aria-label="微縮島地面">
        {([["sat", "衛星底板"], ["gsi", "GSI 街道"], ["style", "風格底板"]] as [Ground, string][]).map(([k, label]) => (
          <button key={k} type="button" aria-label={`地面${label}`} onClick={() => { vibrate(8); setGround(k); }} className={chip(ground === k)}>{label}</button>
        ))}
        <span className="mx-0.5 self-center opacity-40">|</span>
        {([["day", "白天"], ["dusk", "黃昏"], ["night", "夜晚"]] as [SkyMode, string][]).map(([k, label]) => (
          <button key={k} type="button" aria-label={`時段${label}`} onClick={() => { vibrate(8); setSky(k); }} className={chip(sky === k)}>{label}</button>
        ))}
        {([["sunny", "晴"], ["cloudy", "陰"], ["rain", "雨"]] as [WxMode, string][]).map(([k, label]) => (
          <button key={k} type="button" aria-label={`天氣${label}`} onClick={() => { vibrate(8); setWx(k); }} className={chip(wx === k)}>{label}</button>
        ))}
        <button type="button" aria-label="切換年代2027霓虹或1980懷舊"
          onClick={() => { vibrate(10); setEra(era === 2027 ? 1980 : 2027); say(era === 2027 ? "回到 1980 懷舊大阪" : "2027 霓虹大阪！"); }}
          className={chip(era === 1980)}>{era === 2027 ? "2027 霓虹" : "1980 懷舊"}</button>
        <button type="button" aria-label={view === "god" ? "切換第一視角走路" : "切換上帝視角"}
          onClick={() => { vibrate(12); setView(view === "god" ? "fp" : "god"); say(view === "god" ? "第一視角：WASD／按鈕走，拖曳轉頭，往下拖看雙手雙腳" : "上帝視角俯瞰 7 大區"); }}
          className={chip(view === "fp")}>{view === "god" ? "🚶 第一視角" : "🦅 上帝視角"}</button>
        <button type="button" aria-label="跟居民打招呼"
          onClick={() => { vibrate(12); stateRef.current.greet = performance.now() / 1000 + 3; say(NPC_LINES[Math.floor(Math.random() * NPC_LINES.length)] ?? NPC_LINES[0] ?? ""); }}
          className={chip(false)}>👋 打招呼</button>
      </div>
      <div ref={wrapRef} className="relative mt-2 h-[46dvh] min-h-[320px] overflow-hidden rounded-3xl">
        <canvas
          ref={canvasRef}
          aria-label="大阪微縮島，拖曳旋轉，點建築救援車趕來"
          className="absolute inset-0 touch-none"
          onPointerDown={(e) => { dragRef.current = { x: e.clientX, y: e.clientY, moved: false }; (e.target as HTMLElement).setPointerCapture(e.pointerId); }}
          onPointerMove={(e) => {
            const d = dragRef.current;
            if (!d) return;
            const dx = e.clientX - d.x, dy = e.clientY - d.y;
            if (Math.abs(dx) + Math.abs(dy) > 5) d.moved = true;
            if (d.moved) {
              const st = stateRef.current;
              if (optRef.current.view === "fp") {
                st.fp.heading += dx * 0.008;
                st.fp.look = Math.max(-70, Math.min(120, st.fp.look + dy * 0.9));
              } else {
                st.yaw += dx * 0.008;
                st.pitch = Math.max(0.3, Math.min(0.95, st.pitch + dy * 0.003));
              }
              d.x = e.clientX; d.y = e.clientY;
            }
          }}
          onPointerUp={(e) => { if (dragRef.current && !dragRef.current.moved && optRef.current.view === "god") onTap(e.clientX, e.clientY); dragRef.current = null; }}
        />
        {bubble && (
          <p role="status" className="anim-pop pointer-events-none absolute left-1/2 top-3 max-w-[88%] -translate-x-1/2 rounded-full bg-[rgba(13,24,40,0.88)] px-4 py-2 text-center text-[13px] font-extrabold text-amber-100 shadow-lg">
            {bubble}
          </p>
        )}
        {view === "fp" && (
          <div className="absolute bottom-9 left-1/2 z-10 flex -translate-x-1/2 gap-1.5">
            {([["◀", "a"], ["▲ 前進", "w"], ["▼", "s"], ["▶", "d"]] as [string, string][]).map(([label, key]) => (
              <button key={key} type="button" aria-label={`第一視角移動${label}`}
                onPointerDown={() => stateRef.current.keys.add(key)}
                onPointerUp={() => stateRef.current.keys.delete(key)}
                onPointerLeave={() => stateRef.current.keys.delete(key)}
                className="rounded-full bg-[rgba(13,24,40,0.72)] px-4 py-2.5 text-[13px] font-extrabold text-white backdrop-blur-md">
                {label}
              </button>
            ))}
          </div>
        )}
        {/* 底部電視快訊跑馬燈 */}
        <div className="pointer-events-none absolute inset-x-0 bottom-0 z-10 flex items-center overflow-hidden bg-[rgba(10,16,32,0.88)] py-1.5">
          <span className="shrink-0 bg-red-600 px-2.5 py-0.5 text-[11px] font-extrabold text-white">快訊</span>
          <div className="anim-ticker whitespace-nowrap text-[12px] font-bold text-amber-100">
            {`　師父大阪行 2027/1/11–15・樂桃 T2 09:30 出發　・　住心齋橋舒適飯店 4 晚含早餐　・　D2 木津市場→難波八阪→海遊館→新世界　・　D4 USJ 整天　・　費用已付 NT$20,000／合計 NT$39,098　・　迷路就回戎橋錨點　`}
          </div>
        </div>
      </div>
      <p className={`mt-1.5 text-[11.5px] font-bold ${props.light ? "text-slate-500" : "text-white/55"}`}>
        紅御堂筋線・綠中央線・紫夢咲線串連 7 大區；拖曳旋轉，點任一區建築紅光晃動、救援車趕來排除。地面衛星為 ArcGIS 3×3 圖磚、街道為 GSI 圖磚。
      </p>
      {/* 大阪灣三區交通分清：都在灣岸，不代表同一路線 */}
      <div className="mt-2 grid grid-cols-3 gap-1.5" role="group" aria-label="大阪灣三區交通">
        {([
          ["港區｜大阪港", "#38b6d3", "中央線・大阪港站", "海遊館・天保山摩天輪"],
          ["此花區｜USJ", "#b388ff", "JR 夢咲線・環球城站", "環球影城・CityWalk"],
          ["住之江區｜南港", "#ffb347", "南港線・Cosmosquare", "ATC・咲洲人工島"],
        ] as [string, string, string, string][]).map(([title, color, line, spots]) => (
          <div key={title} className={`rounded-2xl border-t-4 px-2 py-2 ${props.light ? "bg-white" : "bg-white/10"}`} style={{ borderTopColor: color }}>
            <p className="text-[12px] font-extrabold leading-tight">{title}</p>
            <p className="mt-0.5 text-[11px] font-bold leading-tight opacity-80">{line}</p>
            <p className="text-[11px] font-bold leading-tight opacity-60">{spots}</p>
          </div>
        ))}
      </div>
      <p className={`mt-1.5 text-[11.5px] font-bold leading-snug ${props.light ? "text-slate-500" : "text-white/60"}`}>
        中央線與夢咲線不互通；天保山渡船約 400 公尺、固定時刻表，不是隨到隨搭的接駁。
      </p>
      {/* 郊區方向羅盤：先看方向，再決定交通與一日遊 */}
      <div className="mt-1.5 flex flex-wrap gap-1.5" role="group" aria-label="大阪郊區方向羅盤">
        {["⬆ 北：箕面・勝尾寺", "↗ 東北：枚方・京都方向", "➡ 東：生駒・奈良", "⬇ 南：堺・關西機場"].map((d) => (
          <span key={d} className={`rounded-full px-2.5 py-1 text-[11.5px] font-extrabold ${props.light ? "bg-black/8 text-slate-700" : "bg-white/12 text-white/85"}`}>{d}</span>
        ))}
      </div>
    </div>
  );
}

function drawLandmark(
  c: CanvasRenderingContext2D, zn: Zone,
  proj: (x: number, y: number, z: number) => [number, number],
  t: number, lit: boolean, old: boolean,
) {
  const [zx, zy] = zoneXY(zn);
  const [px, py] = proj(zx, zy, 0);
  const [, topY] = proj(zx, zy, zn.h + 26);
  const hgt = Math.max(26, py - topY);
  c.save();
  c.translate(px, py);
  const neon = lit && !old;
  if (zn.landmark === "castle") {
    c.fillStyle = "#f5f0e0";
    c.beginPath(); c.moveTo(-16, 0); c.lineTo(16, 0); c.lineTo(10, -hgt * 0.55); c.lineTo(-10, -hgt * 0.55); c.closePath(); c.fill();
    c.fillStyle = "#2e7d6b";
    for (let i = 0; i < 3; i++) {
      const y = -hgt * (0.55 + i * 0.15), wdt = 15 - i * 3.5;
      c.beginPath(); c.moveTo(-wdt, y); c.lineTo(wdt, y); c.lineTo(wdt * 0.55, y - 9); c.lineTo(-wdt * 0.55, y - 9); c.closePath(); c.fill();
    }
    c.fillStyle = "#ffd93d"; c.beginPath(); c.arc(0, -hgt - 2, 3.5, 0, Math.PI * 2); c.fill();
  } else if (zn.landmark === "tower") {
    c.strokeStyle = neon ? "#ffb347" : "#8a94a6"; c.lineWidth = 3;
    c.beginPath(); c.moveTo(-11, 0); c.lineTo(-4, -hgt); c.moveTo(11, 0); c.lineTo(4, -hgt); c.stroke();
    c.lineWidth = 1.6;
    for (let i = 1; i < 5; i++) {
      const y = (-hgt * i) / 5, wdt = 11 - i * 1.4;
      c.beginPath(); c.moveTo(-wdt, y); c.lineTo(wdt, y); c.stroke();
    }
    c.fillStyle = neon ? "#ff6b6b" : "#c65d4d";
    c.beginPath(); c.arc(0, -hgt - 5, 6, 0, Math.PI * 2); c.fill();
  } else if (zn.landmark === "wheel") {
    const r = hgt * 0.42, cy = -hgt * 0.55;
    c.strokeStyle = neon ? "#7ee8fa" : "#5b7a99"; c.lineWidth = 3;
    c.beginPath(); c.arc(0, cy, r, 0, Math.PI * 2); c.stroke();
    for (let i = 0; i < 8; i++) {
      const a = t * 0.25 + (i * Math.PI) / 4;
      c.beginPath(); c.arc(Math.cos(a) * r, cy + Math.sin(a) * r, 4, 0, Math.PI * 2);
      c.fillStyle = ["#ff6b6b", "#ffd93d", "#2ec4b6", "#4da3ff"][i % 4] ?? "#fff"; c.fill();
    }
    c.strokeStyle = "#5b7a99"; c.lineWidth = 3;
    c.beginPath(); c.moveTo(0, cy); c.lineTo(-13, 0); c.moveTo(0, cy); c.lineTo(13, 0); c.stroke();
  } else if (zn.landmark === "globe") {
    const r = hgt * 0.34, cy = -hgt * 0.5;
    const g = c.createRadialGradient(-r * 0.3, cy - r * 0.3, 2, 0, cy, r);
    g.addColorStop(0, "#9fd8ff"); g.addColorStop(1, "#1c5fa8");
    c.fillStyle = g; c.beginPath(); c.arc(0, cy, r, 0, Math.PI * 2); c.fill();
    c.strokeStyle = "rgba(255,255,255,0.8)"; c.lineWidth = 1.6;
    c.beginPath(); c.ellipse(0, cy, r, r * 0.38, -0.35, 0, Math.PI * 2); c.stroke();
    c.fillStyle = "#8a94a6"; c.fillRect(-3, cy + r * 0.7, 6, hgt * 0.3);
  } else if (zn.landmark === "sky") {
    c.fillStyle = neon ? "#3d5a80" : "#a8bfd4";
    c.fillRect(-15, -hgt, 11, hgt); c.fillRect(4, -hgt, 11, hgt);
    c.fillStyle = neon ? "#ffd93d" : "#e8eef2";
    c.beginPath(); c.ellipse(0, -hgt, 17, 6, 0, 0, Math.PI * 2); c.fill();
  } else if (zn.landmark === "glico") {
    c.fillStyle = neon ? "#123a7a" : "#33507a";
    c.fillRect(-17, -hgt * 0.72, 34, hgt * 0.72);
    c.strokeStyle = neon ? "#7ee8fa" : "#ffffff"; c.lineWidth = 3; c.lineCap = "round";
    const bob = Math.sin(t * 4) * 2;
    c.beginPath(); c.arc(0, -hgt * 0.58 + bob, 4.5, 0, Math.PI * 2); c.stroke();
    c.beginPath();
    c.moveTo(0, -hgt * 0.5 + bob); c.lineTo(0, -hgt * 0.3 + bob);
    c.moveTo(0, -hgt * 0.46 + bob); c.lineTo(-9, -hgt * 0.6 + bob);
    c.moveTo(0, -hgt * 0.46 + bob); c.lineTo(9, -hgt * 0.6 + bob);
    c.moveTo(0, -hgt * 0.3 + bob); c.lineTo(-7, -hgt * 0.14 + bob);
    c.moveTo(0, -hgt * 0.3 + bob); c.lineTo(8, -hgt * 0.2 + bob);
    c.stroke();
  } else {
    c.fillStyle = neon ? "#4a6b8a" : "#b8c8d4";
    c.fillRect(-18, -hgt * 0.5, 36, hgt * 0.5);
    c.fillStyle = "#2e7d6b";
    c.beginPath(); c.moveTo(-21, -hgt * 0.5); c.lineTo(21, -hgt * 0.5); c.lineTo(0, -hgt * 0.78); c.closePath(); c.fill();
  }
  c.restore();
}

// ---------- Trip Canvas 主面板 ----------
type TripView = "plan" | "check" | "transit" | "island" | "journey";
const TRANSIT: { day: number; title: string; steps: string[] }[] = [
  { day: 1, title: "機場 → 難波 → 飯店 → 道頓堀", steps: ["關西機場出境後跟「南海電鐵」指標走，搭機場線往難波方向", "難波站下車，確認出口往心齋橋方向，轉御堂筋線一站或步行", "先入住放行李，晚上步行到戎橋，認明固力果跑跑人當錨點"] },
  { day: 2, title: "木津市場 → 難波八阪 → 海遊館 → 新世界", steps: ["木津市場在大國町一帶，早去早餐", "難波八阪神社步行可達，獅子頭很好認", "往大阪港搭中央線到大阪港站，海遊館＋摩天輪", "回程到動物園前／惠美須町，步行進新世界通天閣"] },
  { day: 3, title: "大阪城 → 梅田（備案勝尾寺）", steps: ["中央線到森之宮或谷町四丁目，步行進大阪城公園", "轉往梅田，藍天大廈在大阪站西北側，跟指標走空中庭園", "備案勝尾寺：阪急到箕面萱野再轉巴士，時間要預留半天"] },
  { day: 4, title: "USJ 整天", steps: ["JR 環狀線到西九條轉夢咲線，環球城站下車跟人潮走", "地球儀前先拍照，入園後照 App 排隊時間調整順序", "回程同路線回難波／心齋橋"] },
  { day: 5, title: "心齋橋採買 → 機場", steps: ["心齋橋筋拱廊採買，行李先寄放飯店或車站置物櫃", "難波搭南海電鐵回關西機場，起飛前 2 小時到機場", "樂桃櫃檯報到，15:15 起飛"] },
];
const GUIDE = [
  "先分旅遊區域，再看交通，最後才是行政區——不要用區界切行程。",
  "大阪先抓 7 大區：難波心齋橋道頓堀、大阪城、梅田、天王寺、大阪港、USJ、新大阪北郊。",
  "四層概念：大阪府 → 大阪市 → 24 區 → 旅遊區域，訂房看旅遊區域最準。",
  "天王寺是三區交界（天王寺・阿倍野・浪速），通天閣屬浪速區、新世界一帶。",
  "大阪灣三區（港區・此花區・住之江區）交通不同：海遊館中央線、USJ 夢咲線。",
  "郊區用方向羅盤記：勝尾寺在北邊箕面，機場在南邊泉佐野。",
  "南區廣義難波：難波・日本橋・新世界・天王寺都算南邊活動圈。",
  "住宿基地依行程選：這次住心齋橋，往難波、梅田、USJ 都方便。",
];

export function TripCanvasPanel(props: {
  initialMode?: TravelMode;
  trip: TripData;
  onTripChange: (t: TripData) => void;
  toast: (t: string) => void;
  journeyMap: JourneyMapApi;
  journeyStops: JourneyStop[];
  onJourneyStopsChange: (s: JourneyStop[]) => void;
  onReward: (r: { coins: number; xp: number; festival: number; msg: string }) => void;
}): ReactNode {
  const { trip, onTripChange, toast } = props;
  const [view, setView] = useState<TripView>(props.initialMode ? (props.initialMode === "metro" ? "transit" : "journey") : "plan");
  const [day, setDay] = useState(0);
  const [basemap, setBasemap] = useState<Basemap>("gsi");
  const [selected, setSelected] = useState<TripStop | null>(null);
  const [flyNonce, setFlyNonce] = useState(0);
  const [editing, setEditing] = useState(false);
  const [newCheck, setNewCheck] = useState("");
  const centerRef = useRef({ lat: 34.6687, lon: 135.5009 });
  const light = trip.theme === "light";
  const due = Math.max(0, trip.total - trip.paid);
  const paidPct = trip.total > 0 ? Math.min(100, Math.round((trip.paid / trip.total) * 100)) : 0;
  const checkDone = trip.checklist.filter((c) => c.done).length;
  const checkPct = trip.checklist.length ? Math.round((checkDone / trip.checklist.length) * 100) : 0;
  const countdown = useMemo(() => {
    const target = new Date("2027-01-11T09:30:00+08:00").getTime();
    const days = Math.ceil((target - Date.now()) / 86400000);
    return days > 0 ? `倒數 ${days} 天出發` : days === 0 ? "今天出發！" : "旅程進行中／已完成";
  }, []);

  const patch = (p: Partial<TripData>) => onTripChange({ ...trip, ...p });
  const patchStop = (id: string, p: Partial<TripStop>) =>
    patch({ stops: trip.stops.map((s) => (s.id === id ? { ...s, ...p } : s)) });
  const selectStop = (s: TripStop) => {
    vibrate(10);
    setSelected(s);
    setFlyNonce((n) => n + 1);
    if (s.lat === undefined) toast(`${s.name}（無座標，僅清單站點）`);
  };
  const addStop = () => {
    const d = day === 0 ? 1 : day;
    const stop: TripStop = {
      id: uid(), day: d, time: "12:00", name: "新站點", note: "點編輯改名稱與備註",
      lat: centerRef.current.lat, lon: centerRef.current.lon,
    };
    patch({ stops: [...trip.stops, stop] });
    setEditing(true);
    toast(`已新增 D${d} 站點（地圖中心位置），改名保存`);
  };
  const moveStop = (id: string, dir: -1 | 1) => {
    const list = [...trip.stops];
    const i = list.findIndex((s) => s.id === id);
    const j = i + dir;
    const a = list[i], b = list[j];
    if (!a || !b || a.day !== b.day) return;
    list[i] = b; list[j] = a;
    patch({ stops: list });
  };
  const copySummary = async () => {
    const lines = [
      `✈️ ${trip.title}｜${trip.dates}｜${trip.people} 人`,
      `去程：${trip.flightOut}`,
      `回程：${trip.flightBack}`,
      `住宿：${trip.hotel}`,
      `費用：合計 NT$${trip.total.toLocaleString()}，已付 NT$${trip.paid.toLocaleString()}，待付 NT$${due.toLocaleString()}`,
      "",
      ...[1, 2, 3, 4, 5].flatMap((d) => [
        DAY_LABEL[d] ?? `D${d}`,
        ...trip.stops.filter((s) => s.day === d).map((s) => `  ${s.time} ${s.name}${s.note ? `（${s.note}）` : ""}`),
      ]),
      "",
      `清單進度：${checkDone}/${trip.checklist.length}`,
      "温小玉♪(´ε｀ )偷懶一下_yhn",
    ];
    const text = lines.join("\n");
    try {
      await navigator.clipboard.writeText(text);
      toast("行程摘要已複製，貼到 LINE 就能分享");
    } catch {
      const ta = document.createElement("textarea");
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      try { document.execCommand("copy"); toast("行程摘要已複製"); }
      catch { toast("複製失敗，請長按選取文字"); }
      ta.remove();
    }
    vibrate(14);
  };

  const ink = light ? "text-slate-800" : "text-white";
  const dim = light ? "text-slate-500" : "text-white/65";
  const card = light ? "bg-white shadow-sm border border-slate-200" : "bg-white/[0.08]";
  const chip = (active: boolean) =>
    `shrink-0 rounded-full px-3 py-1.5 text-[12.5px] font-extrabold ${active ? "bg-teal-400 text-teal-950" : light ? "bg-slate-200 text-slate-700" : "bg-white/12 text-white/85"}`;
  const inputCls = `min-w-0 rounded-lg px-2 py-1.5 text-[13px] font-bold outline-none ${light ? "bg-slate-100 text-slate-800" : "bg-white/12 text-white"}`;

  return (
    <div className={`mt-1 rounded-3xl p-2.5 transition-colors ${light ? "bg-[#f4f1ea]" : "bg-transparent"}`}>
      {/* 頂部摘要三卡 */}
      <div className="flex flex-wrap items-center gap-2">
        <p className={`min-w-0 flex-1 basis-full text-[15px] font-extrabold sm:basis-auto ${ink}`}>✈️ {trip.title}・{trip.dates}・{trip.people} 人</p>
        <span className="shrink-0 whitespace-nowrap rounded-full bg-amber-400/25 px-2.5 py-1 text-[11.5px] font-extrabold text-amber-600 dark:text-amber-200">{countdown}</span>
        <div className="ml-auto flex shrink-0 gap-1.5">
          <button type="button" aria-label={light ? "切換深色" : "切換淺色"}
            onClick={() => { vibrate(8); patch({ theme: light ? "dark" : "light" }); }}
            className={chip(false)}>{light ? "🌙 深色" : "☀️ 淺色"}</button>
          <button type="button" aria-label="一鍵複製行程摘要" onClick={() => void copySummary()} className={chip(false)}>
            📋 複製摘要
          </button>
        </div>
      </div>
      <div className="mt-2 grid grid-cols-3 gap-1.5">
        <div className={`rounded-2xl px-3 py-2.5 ${card}`}>
          <p className={`text-[11px] font-extrabold ${dim}`}>航班・樂桃</p>
          {editing ? (
            <>
              <input aria-label="去程航班" value={trip.flightOut} maxLength={80} onChange={(e) => patch({ flightOut: e.target.value })} className={`${inputCls} mt-1 w-full`} />
              <input aria-label="回程航班" value={trip.flightBack} maxLength={80} onChange={(e) => patch({ flightBack: e.target.value })} className={`${inputCls} mt-1 w-full`} />
            </>
          ) : (
            <>
              <p className={`mt-0.5 text-[13px] font-extrabold leading-snug ${ink}`}>{trip.flightOut}</p>
              <p className={`text-[12px] font-bold leading-snug ${dim}`}>{trip.flightBack}</p>
            </>
          )}
        </div>
        <div className={`rounded-2xl px-3 py-2.5 ${card}`}>
          <p className={`text-[11px] font-extrabold ${dim}`}>飯店基地</p>
          {editing ? (
            <input aria-label="飯店" value={trip.hotel} maxLength={80} onChange={(e) => patch({ hotel: e.target.value })} className={`${inputCls} mt-1 w-full`} />
          ) : (
            <p className={`mt-0.5 text-[13px] font-extrabold leading-snug ${ink}`}>{trip.hotel}</p>
          )}
          <button type="button" aria-label="地圖飛到飯店"
            onClick={() => { const s = trip.stops.find((x) => x.id === "d1-hotel"); if (s) selectStop(s); }}
            className="mt-1 rounded-full bg-teal-400/25 px-2.5 py-1 text-[11.5px] font-extrabold text-teal-700 dark:text-teal-100">
            地圖看飯店
          </button>
        </div>
        <div className={`rounded-2xl px-3 py-2.5 ${card}`}>
          <p className={`text-[11px] font-extrabold ${dim}`}>費用進度</p>
          {editing ? (
            <div className="mt-1 flex items-center gap-1">
              <input aria-label="已付金額" type="number" min={0} value={trip.paid}
                onChange={(e) => patch({ paid: Math.max(0, Math.floor(Number(e.target.value) || 0)) })} className={`${inputCls} w-full`} />
              <span className={dim}>/</span>
              <input aria-label="合計金額" type="number" min={0} value={trip.total}
                onChange={(e) => patch({ total: Math.max(0, Math.floor(Number(e.target.value) || 0)) })} className={`${inputCls} w-full`} />
            </div>
          ) : (
            <p className={`mt-0.5 text-[13px] font-extrabold leading-snug ${ink}`}>
              已付 NT${trip.paid.toLocaleString()}
              <span className={`block text-[12px] font-bold ${dim}`}>待付 NT${due.toLocaleString()}・合計 NT${trip.total.toLocaleString()}</span>
            </p>
          )}
          <div className={`mt-1.5 h-2 overflow-hidden rounded-full ${light ? "bg-slate-200" : "bg-white/15"}`} role="progressbar" aria-valuenow={paidPct} aria-valuemin={0} aria-valuemax={100} aria-label="費用已付進度">
            <div className="h-full rounded-full bg-teal-400 transition-[width] duration-500" style={{ width: `${paidPct}%` }} />
          </div>
          <p className={`mt-0.5 text-[11px] font-extrabold ${dim}`}>{paidPct}% 已付</p>
        </div>
      </div>

      {/* 同頁切換：行程/清單/搭車/微縮島/雙城 */}
      <div className="mt-2.5 flex gap-1.5 overflow-x-auto pb-0.5" role="group" aria-label="出國門頁面切換">
        {([["plan", "🗺️ 行程地圖"], ["check", `✅ 清單 ${checkDone}/${trip.checklist.length}`], ["transit", "🚃 搭車流程"], ["island", "🏝️ 微縮島"], ["journey", "🍜 雙城街角"]] as [TripView, string][]).map(([k, label]) => (
          <button key={k} type="button" aria-label={`切換${label}`}
            onClick={() => { vibrate(8); setView(k); }} className={chip(view === k)}>{label}</button>
        ))}
        <button type="button" aria-label={editing ? "完成編輯行程" : "編輯行程"}
          onClick={() => { vibrate(10); setEditing(!editing); if (editing) toast("行程已自動存檔"); }}
          className={`ml-auto shrink-0 rounded-full px-3 py-1.5 text-[12.5px] font-extrabold ${editing ? "bg-amber-400 text-amber-950" : light ? "bg-slate-200 text-slate-700" : "bg-white/12 text-white/85"}`}>
          {editing ? "✓ 完成編輯" : "✏️ 編輯"}
        </button>
      </div>

      {view === "plan" && (
        <>
          <div className="mt-2 flex gap-1.5 overflow-x-auto pb-0.5" role="group" aria-label="選擇天數">
            {DAY_LABEL.map((label, d) => (
              <button key={label} type="button" aria-label={`看${label}`}
                onClick={() => { vibrate(8); setDay(d); setSelected(null); }}
                className={`shrink-0 rounded-full px-3 py-1.5 text-[12.5px] font-extrabold ${day === d ? "text-slate-900" : light ? "bg-slate-200 text-slate-700" : "bg-white/12 text-white/85"}`}
                style={day === d ? { background: DAY_COLOR[d] } : undefined}>
                {label}
              </button>
            ))}
          </div>
          <div className="mt-2 grid gap-2 md:grid-cols-[1fr_1.15fr]">
            {/* 左：每日站點 */}
            <div className="order-2 max-h-[52dvh] space-y-1.5 overflow-y-auto pr-0.5 md:order-1">
              {[1, 2, 3, 4, 5].filter((d) => day === 0 || d === day).map((d) => (
                <div key={d}>
                  {day === 0 && (
                    <p className="mb-1 mt-2 flex items-center gap-1.5 text-[12.5px] font-extrabold" style={{ color: DAY_COLOR[d] }}>
                      <span className="inline-block h-2.5 w-2.5 rounded-full" style={{ background: DAY_COLOR[d] }} />
                      {DAY_LABEL[d]}
                    </p>
                  )}
                  {trip.stops.filter((s) => s.day === d).map((s, i) => (
                    <div key={s.id}
                      className={`mb-1.5 flex items-start gap-2 rounded-2xl px-3 py-2 ${selected?.id === s.id ? "ring-2 ring-teal-400" : ""} ${card}`}>
                      <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[11px] font-extrabold text-slate-900" style={{ background: DAY_COLOR[d] }}>
                        {i + 1}
                      </span>
                      {editing ? (
                        <div className="min-w-0 flex-1 space-y-1">
                          <div className="flex gap-1">
                            <input aria-label={`${s.name}時間`} value={s.time} maxLength={10}
                              onChange={(e) => patchStop(s.id, { time: e.target.value })} className={`${inputCls} w-[74px] shrink-0`} />
                            <input aria-label="站點名稱" value={s.name} maxLength={60}
                              onChange={(e) => patchStop(s.id, { name: e.target.value })} className={`${inputCls} flex-1`} />
                          </div>
                          <input aria-label={`${s.name}備註`} value={s.note} maxLength={160}
                            onChange={(e) => patchStop(s.id, { note: e.target.value })} className={`${inputCls} w-full`} />
                          <div className="flex gap-1">
                            <button type="button" aria-label={`${s.name}上移`} onClick={() => moveStop(s.id, -1)} className={chip(false)}>↑</button>
                            <button type="button" aria-label={`${s.name}下移`} onClick={() => moveStop(s.id, 1)} className={chip(false)}>↓</button>
                            <button type="button" aria-label={`刪除站點${s.name}`}
                              onClick={() => { patch({ stops: trip.stops.filter((x) => x.id !== s.id) }); toast(`已刪除 ${s.name}`); }}
                              className="rounded-full bg-red-500/85 px-3 py-1.5 text-[12.5px] font-extrabold text-white">刪除</button>
                          </div>
                        </div>
                      ) : (
                        <button type="button" aria-label={`地圖飛到${s.name}`} onClick={() => selectStop(s)}
                          className="min-w-0 flex-1 text-left">
                          <span className={`block text-[14.5px] font-extrabold leading-snug ${ink}`}>
                            <span className="tnum">{s.time}</span> {s.name}
                          </span>
                          {s.note && <span className={`block text-[12px] font-bold leading-snug ${dim}`}>{s.note}</span>}
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              ))}
              <button type="button" aria-label="新增站點（地圖中心）" onClick={addStop}
                className="w-full rounded-2xl border-2 border-dashed border-teal-400/60 py-2.5 text-[13.5px] font-extrabold text-teal-600 dark:text-teal-200">
                ＋ 新增站點（放在地圖中心）
              </button>
              <p className={`px-1 text-[11.5px] font-bold ${dim}`}>
                點站點或地圖針，地圖飛過去、氣泡 4.5 秒淡出。站點座標：OpenStreetMap 查證；編輯後自動存檔。
              </p>
            </div>
            {/* 右：常駐互動地圖 */}
            <div className="order-1 md:order-2">
              <div className="sticky top-0">
                <div className="flex flex-wrap gap-1.5" role="group" aria-label="底圖切換">
                  {BASEMAPS.map((b) => (
                    <button key={b.key} type="button" aria-label={`底圖${b.label}`}
                      onClick={() => { vibrate(8); setBasemap(b.key); }} className={chip(basemap === b.key)}>
                      {b.label}
                    </button>
                  ))}
                </div>
                <div className="mt-1.5 h-[38dvh] min-h-[280px] overflow-hidden rounded-3xl md:h-[52dvh]">
                  <TripMap
                    stops={trip.stops} day={day} basemap={basemap}
                    selected={selected} flyNonce={flyNonce}
                    onSelect={selectStop}
                    onCenter={(lat, lon) => { centerRef.current = { lat, lon }; }}
                    light={light}
                  />
                </div>
              </div>
            </div>
          </div>
        </>
      )}

      {view === "check" && (
        <div className="mt-2">
          <div className="flex items-center gap-2">
            <p className={`text-[14px] font-extrabold ${ink}`}>出發清單</p>
            <div className={`h-2.5 flex-1 overflow-hidden rounded-full ${light ? "bg-slate-200" : "bg-white/15"}`} role="progressbar" aria-valuenow={checkPct} aria-valuemin={0} aria-valuemax={100} aria-label="清單完成進度">
              <div className="h-full rounded-full bg-teal-400 transition-[width] duration-500" style={{ width: `${checkPct}%` }} />
            </div>
            <span className={`text-[12.5px] font-extrabold ${dim}`}>{checkDone}/{trip.checklist.length}・{checkPct}%</span>
          </div>
          <div className="mt-2 space-y-1.5">
            {trip.checklist.map((c) => (
              <div key={c.id} className={`flex items-center gap-2 rounded-2xl px-3 py-2 ${card}`}>
                <button type="button" aria-label={`${c.done ? "取消完成" : "完成"}${c.label}`}
                  onClick={() => { vibrate(10); patch({ checklist: trip.checklist.map((x) => (x.id === c.id ? { ...x, done: !x.done } : x)) }); }}
                  className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[14px] font-extrabold ${c.done ? "bg-teal-400 text-teal-950" : light ? "bg-slate-200 text-slate-500" : "bg-white/15 text-white/60"}`}>
                  {c.done ? "✓" : ""}
                </button>
                {editing ? (
                  <input aria-label="清單項目" value={c.label} maxLength={60}
                    onChange={(e) => patch({ checklist: trip.checklist.map((x) => (x.id === c.id ? { ...x, label: e.target.value } : x)) })}
                    className={`${inputCls} flex-1`} />
                ) : (
                  <span className={`flex-1 text-[14px] font-bold ${c.done ? `${dim} line-through` : ink}`}>{c.label}</span>
                )}
                <button type="button" aria-label={`刪除清單${c.label}`}
                  onClick={() => patch({ checklist: trip.checklist.filter((x) => x.id !== c.id) })}
                  className="shrink-0 rounded-full bg-red-500/80 px-2.5 py-1 text-[12px] font-extrabold text-white">刪除</button>
              </div>
            ))}
          </div>
          <div className="mt-2 flex gap-1.5">
            <input aria-label="新增清單項目" value={newCheck} maxLength={60} placeholder="新增要帶的東西…"
              onChange={(e) => setNewCheck(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && newCheck.trim()) {
                  patch({ checklist: [...trip.checklist, { id: uid(), label: newCheck.trim(), done: false }] });
                  setNewCheck("");
                }
              }}
              className={`${inputCls} flex-1 !py-2.5`} />
            <button type="button" aria-label="加入清單"
              onClick={() => {
                if (!newCheck.trim()) { toast("先輸入要新增的項目"); return; }
                patch({ checklist: [...trip.checklist, { id: uid(), label: newCheck.trim(), done: false }] });
                setNewCheck(""); vibrate(10);
              }}
              className="shrink-0 rounded-full bg-teal-400 px-4 py-2.5 text-[13.5px] font-extrabold text-teal-950">加入</button>
          </div>
          <p className={`mt-1.5 text-[11.5px] font-bold ${dim}`}>勾選、新增、刪除都自動存檔，重開接續。</p>
        </div>
      )}

      {view === "transit" && (
        <div className="mt-2 space-y-2">
          <p className={`rounded-2xl px-3.5 py-2.5 text-[13px] font-bold leading-snug ${light ? "bg-amber-100 text-amber-900" : "bg-amber-400/15 text-amber-100"}`}>
            防迷路三招：①先認線的顏色與終點站方向 ②下車先拍出口編號 ③迷路就回錨點——飯店或戎橋固力果。以下為搭車流程，出發前再核對班次（不假裝即時）。
          </p>
          {TRANSIT.map((t) => (
            <div key={t.day} className={`rounded-2xl px-3.5 py-2.5 ${card}`}>
              <p className="text-[13.5px] font-extrabold" style={{ color: DAY_COLOR[t.day] }}>
                {DAY_LABEL[t.day]}・{t.title}
              </p>
              <ol className="mt-1 space-y-1">
                {t.steps.map((s, i) => (
                  <li key={i} className={`flex gap-2 text-[13px] font-bold leading-snug ${ink}`}>
                    <span className="shrink-0 text-teal-500">{i + 1}.</span>
                    <span>{s}</span>
                  </li>
                ))}
              </ol>
            </div>
          ))}
          <details className={`rounded-2xl px-3.5 py-2.5 ${card}`}>
            <summary className={`cursor-pointer text-[13.5px] font-extrabold ${ink}`}>大阪攻略圖要點（先區域→交通→行政區）</summary>
            <ul className="mt-1.5 space-y-1">
              {GUIDE.map((g) => (
                <li key={g} className={`text-[12.5px] font-bold leading-snug ${dim}`}>・{g}</li>
              ))}
            </ul>
          </details>
        </div>
      )}

      {view === "island" && (
        <div className="mt-2">
          <MiniIsland toast={toast} light={light} />
        </div>
      )}

      {view === "journey" && (
        <div className="mt-2">
          <JourneyPanel
            initialMode={props.initialMode}
            map={props.journeyMap}
            stops={props.journeyStops}
            onStopsChange={props.onJourneyStopsChange}
            onReward={props.onReward}
          />
        </div>
      )}
      <p className={`mt-2 text-right text-[10.5px] font-bold ${dim}`}>温小玉♪(´ε｀ )偷懶一下_yhn</p>
    </div>
  );
}
