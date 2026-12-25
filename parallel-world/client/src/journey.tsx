// 專屬開發者商標宣告: 温小玉♪(´ε｀ )偷懶一下_yhn
// 出國門・雙城美食街角：花蓮東大門 × 大阪道頓堀
// 學 GPT 兩站做法（美食地圖篩選行程＋地球街角景點步行路線迷路協助），內容自有：
// 花蓮地點取自島上 OSM 真店名（dongdamen.json），大阪地點座標經 OSM Nominatim 查證；
// 步行路線由 OSRM 沿真實道路計算（含路名步驟），花蓮另有離線路網備援，不畫直線冒充路線。
import { useMemo, useRef, useState } from "react";
import { DATA, POIS, ll, latLonOf } from "./island";

export type JourneyCity = "hualien" | "osaka";
export interface JourneyStop { id: string; city: JourneyCity; name: string }
export interface RoutePin { x: number; y: number; label: string }
export interface JourneyMapApi {
  /** 飛到某城市地點（真地圖打底，場景還原） */
  flyToPlace: (city: JourneyCity, lat: number, lon: number, scale?: number) => void;
  /** 在地圖場景上畫步行路線與編號針 */
  showRoute: (pts: [number, number][], pins: RoutePin[]) => void;
  clearRoute: () => void;
  /** 沿路線步行模擬（小人沿真路走） */
  startWalk: () => void;
  skipWalk: () => void;
  walkState: "idle" | "walking" | "done";
  /** 目前地圖中心經緯度（迷路協助用，不取精確定位） */
  getCenterLatLon: () => [number, number];
  toast: (text: string) => void;
}
interface JourneyReward { coins: number; xp: number; festival: number; msg: string }

type Cat = "food" | "cafe" | "market" | "sight";
interface Place {
  id: string; city: JourneyCity; name: string; cat: Cat; note: string;
  lat: number; lon: number;
}
const CAT_LABEL: Record<Cat, string> = { food: "美食", cafe: "咖啡甜點", market: "市場夜市", sight: "景點街角" };

// 花蓮：名稱對照島上 OSM 真店名取座標，查無就略過（不造假座標）
const HUALIEN_CURATED: { name: string; cat: Cat; note: string }[] = [
  { name: "東大門觀光夜市", cat: "market", note: "福町、自強、原住民、各省一條街" },
  { name: "重慶市場", cat: "market", note: "在地早市，買菜看花蓮日常" },
  { name: "戴記扁食", cat: "food", note: "花蓮扁食老店" },
  { name: "公正包子店", cat: "food", note: "小籠包配豆漿" },
  { name: "周家蒸餃", cat: "food", note: "蒸餃小籠包" },
  { name: "口福牛肉麵", cat: "food", note: "中山路牛肉麵" },
  { name: "耕壽司", cat: "food", note: "節約街日料" },
  { name: "鵝肉先生", cat: "food", note: "中山路鵝肉" },
  { name: "玉里臭豆腐", cat: "food", note: "夜市排隊臭豆腐" },
  { name: "豬豬豬原住民美食(豬豬炒泡麵)", cat: "food", note: "原住民一條街炒泡麵" },
  { name: "廟口紅茶", cat: "cafe", note: "鋼管紅茶、台式馬卡龍" },
  { name: "黎明紅茶", cat: "cafe", note: "老店紅茶配蛋餅" },
  { name: "一心泡泡冰", cat: "cafe", note: "中華路泡泡冰" },
  { name: "五霸焦糖包心粉圓冰", cat: "cafe", note: "包心粉圓冰" },
  { name: "秘密海咖啡簡餐", cat: "cafe", note: "北濱看海咖啡" },
  { name: "舊鐵道行人徒步區", cat: "sight", note: "鐵道文化園區散步" },
  { name: "天公廟", cat: "sight", note: "謝謝門放天燈的地方" },
  { name: "花蓮港燈塔", cat: "sight", note: "海岸路燈塔" },
  { name: "北濱天主堂", cat: "sight", note: "海邊教堂，心靈門旁" },
  { name: "花蓮城隍廟", cat: "sight", note: "成功街老廟" },
];
// 大阪：座標經 OpenStreetMap Nominatim 逐一查證（2026-12-25）
const OSAKA_PLACES: Place[] = [
  { id: "osaka-ebisu", city: "osaka", name: "道頓堀戎橋", cat: "sight", note: "固力果跑跑人正前方", lat: 34.66907, lon: 135.50130 },
  { id: "osaka-glico", city: "osaka", name: "道頓堀グリコサイン", cat: "sight", note: "跑跑人招牌打卡點", lat: 34.66893, lon: 135.50105 },
  { id: "osaka-kani", city: "osaka", name: "かに道楽 道頓堀本店", cat: "food", note: "大螃蟹招牌，螃蟹料理", lat: 34.66886, lon: 135.50150 },
  { id: "osaka-kinryu", city: "osaka", name: "金龍ラーメン", cat: "food", note: "道頓堀金龍拉麵", lat: 34.66865, lon: 135.50304 },
  { id: "osaka-hozenji", city: "osaka", name: "法善寺横丁", cat: "sight", note: "石板小巷，水掛不動尊", lat: 34.66818, lon: 135.50267 },
  { id: "osaka-wanaka", city: "osaka", name: "たこ焼道楽わなか", cat: "food", note: "千日前章魚燒", lat: 34.66521, lon: 135.50340 },
  { id: "osaka-kuromon", city: "osaka", name: "黒門市場", cat: "market", note: "大阪廚房，海鮮現吃", lat: 34.66371, lon: 135.50693 },
  { id: "osaka-shinsaibashi", city: "osaka", name: "心斎橋筋商店街", cat: "sight", note: "拱廊商店街一路逛", lat: 34.67335, lon: 135.50137 },
  { id: "osaka-namba-yasaka", city: "osaka", name: "難波八阪神社", cat: "sight", note: "大獅子頭舞台", lat: 34.66148, lon: 135.49673 },
  { id: "osaka-tsutenkaku", city: "osaka", name: "通天閣", cat: "sight", note: "新世界地標，串炸街", lat: 34.65254, lon: 135.50631 },
];
const ANCHORS: Record<JourneyCity, { name: string; lat: number; lon: number }> = {
  hualien: { name: "東大門夜市入口", lat: 23.9739, lon: 121.6118 },
  osaka: { name: "道頓堀戎橋", lat: 34.66907, lon: 135.50130 },
};

function hualienPlaces(): Place[] {
  const out: Place[] = [];
  for (const c of HUALIEN_CURATED) {
    const poi = POIS.find((p) => p.n === c.name) ?? POIS.find((p) => p.n.includes(c.name.replace(/\(.*\)/, "")));
    if (!poi) continue;
    const [lat, lon] = latLonOf(poi.x, poi.y);
    out.push({ id: `hualien-${c.name}`, city: "hualien", name: c.name, cat: c.cat, note: c.note, lat, lon });
  }
  return out;
}
export const ALL_PLACES: Place[] = [...hualienPlaces(), ...OSAKA_PLACES];

function distM(aLat: number, aLon: number, bLat: number, bLon: number): number {
  const [ax, ay] = ll(aLat, aLon); const [bx, by] = ll(bLat, bLon);
  return Math.hypot(ax - bx, ay - by);
}
function bearingZh(fromLat: number, fromLon: number, toLat: number, toLon: number): string {
  const [fx, fy] = ll(fromLat, fromLon); const [tx, ty] = ll(toLat, toLon);
  const deg = ((Math.atan2(tx - fx, ty - fy) * 180) / Math.PI + 360) % 360;
  const dirs = ["北", "東北", "東", "東南", "南", "西南", "西", "西北"];
  return dirs[Math.round(deg / 45) % 8] ?? "北";
}
const fmtDist = (m: number) => (m >= 1000 ? `${(m / 1000).toFixed(2)} 公里` : `${Math.round(m)} 公尺`);

export type TravelMode = "walk" | "scooter" | "car" | "metro";
const MODE_LABEL: Record<TravelMode, string> = { walk: "🚶 步行", scooter: "🛵 機車", car: "🚗 汽車", metro: "🚇 地鐵" };
interface RouteResult {
  pts: [number, number][]; distance: number; durationMin: number; mode: TravelMode;
  steps: { text: string; distance: number }[];
  source: string;
}
const routeCache = new Map<string, RouteResult>();

async function osrmRoute(points: { lat: number; lon: number }[], mode: TravelMode): Promise<RouteResult> {
  const coords = points.map((p) => `${p.lon},${p.lat}`).join(";");
  const profile = mode === "walk" ? "foot" : "driving";
  const url = `https://router.project-osrm.org/route/v1/${profile}/${coords}?overview=full&geometries=geojson&steps=true`;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`OSRM ${res.status}`);
  const data = (await res.json()) as {
    code?: string;
    routes?: {
      distance: number; duration: number;
      geometry: { coordinates: [number, number][] };
      legs: { steps: { name: string; distance: number; maneuver: { type: string; modifier?: string } }[] }[];
    }[];
  };
  const route = data.routes?.[0];
  if (data.code !== "Ok" || !route) throw new Error("OSRM no route");
  const pts = route.geometry.coordinates.map(([lon, lat]) => ll(lat, lon));
  const modZh: Record<string, string> = {
    left: "左轉", right: "右轉", "slight left": "微靠左", "slight right": "微靠右",
    "sharp left": "急左轉", "sharp right": "急右轉", straight: "直走", uturn: "迴轉",
  };
  const steps: { text: string; distance: number }[] = [];
  for (const leg of route.legs) {
    for (const s of leg.steps) {
      if (s.distance < 8 && s.maneuver.type !== "arrive") continue;
      const road = s.name?.trim() ? `「${s.name.trim()}」` : "小巷";
      const text = s.maneuver.type === "depart" ? `出發，沿${road}走`
        : s.maneuver.type === "arrive" ? "抵達目的地"
        : `${modZh[s.maneuver.modifier ?? "straight"] ?? "直走"}，沿${road}走`;
      const last = steps[steps.length - 1];
      if (last && last.text === text) last.distance += s.distance;
      else steps.push({ text, distance: s.distance });
    }
  }
  const durationMin = mode === "walk"
    ? Math.max(1, Math.round(route.distance / 75))
    : Math.max(1, Math.round((route.duration / 60) * (mode === "scooter" ? 1.15 : 1)));
  return {
    pts, distance: route.distance, durationMin, mode, steps,
    source: mode === "walk" ? "OSRM 步行路網沿 OpenStreetMap 真實道路"
      : mode === "scooter" ? "OSRM 車行路網估算機車路線（禁行機車路段出發前核對）"
      : "OSRM 車行路網沿 OpenStreetMap 真實道路",
  };
}

/** 花蓮離線備援：島上真道路路網 Dijkstra（頂點 7 公尺內吸附合併） */
function offlineHualienRoute(points: { lat: number; lon: number }[]): RouteResult | null {
  interface Node { x: number; y: number }
  const verts: Node[] = [];
  const edges: { a: number; b: number; name: string }[] = [];
  for (const r of DATA.roads) {
    const idx: number[] = [];
    for (let i = 0; i + 1 < r.p.length; i += 2) {
      idx.push(verts.length);
      verts.push({ x: (r.p[i] ?? 0) / 2, y: (r.p[i + 1] ?? 0) / 2 });
    }
    for (let i = 1; i < idx.length; i++) {
      const a = idx[i - 1], b = idx[i];
      if (a !== undefined && b !== undefined) edges.push({ a, b, name: r.n });
    }
  }
  const parent = verts.map((_, i) => i);
  const find = (x: number): number => {
    let root = x;
    while ((parent[root] ?? root) !== root) root = parent[root] ?? root;
    let cur = x;
    while ((parent[cur] ?? cur) !== root) { const nxt = parent[cur] ?? cur; parent[cur] = root; cur = nxt; }
    return root;
  };
  const grid = new Map<string, number[]>();
  const tol = 7;
  verts.forEach((v, i) => {
    const gx = Math.floor(v.x / tol), gy = Math.floor(v.y / tol);
    for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) {
      for (const j of grid.get(`${gx + dx},${gy + dy}`) ?? []) {
        const o = verts[j];
        if (o && Math.hypot(v.x - o.x, v.y - o.y) <= tol) {
          const ra = find(i), rb = find(j);
          if (ra !== rb) parent[ra] = rb;
        }
      }
    }
    const key = `${gx},${gy}`;
    grid.set(key, [...(grid.get(key) ?? []), i]);
  });
  const adj = new Map<number, { to: number; w: number; name: string }[]>();
  const addEdge = (a: number, b: number, name: string) => {
    const va = verts[a], vb = verts[b];
    if (!va || !vb) return;
    const w = Math.hypot(va.x - vb.x, va.y - vb.y);
    adj.set(a, [...(adj.get(a) ?? []), { to: b, w, name }]);
    adj.set(b, [...(adj.get(b) ?? []), { to: a, w, name }]);
  };
  for (const e of edges) {
    const ra = find(e.a), rb = find(e.b);
    if (ra !== rb) addEdge(ra, rb, e.name);
  }
  // 路口接縫：烘焙裁切使部分路口頂點斷開，25 公尺內的道路頂點視為同一路口相連
  const linkGrid = new Map<string, number[]>();
  const linkTol = 25;
  verts.forEach((v, i) => {
    const gx = Math.floor(v.x / linkTol), gy = Math.floor(v.y / linkTol);
    for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) {
      for (const j of linkGrid.get(`${gx + dx},${gy + dy}`) ?? []) {
        const o = verts[j];
        if (o && Math.hypot(v.x - o.x, v.y - o.y) <= linkTol) {
          const ra = find(i), rb = find(j);
          if (ra !== rb) addEdge(ra, rb, "");
        }
      }
    }
    const key = `${gx},${gy}`;
    linkGrid.set(key, [...(linkGrid.get(key) ?? []), i]);
  });
  // 主路網（最大連通元件）：吸附只選主路網上的頂點，避免吸附到孤立小路段走不通
  const mainComp = new Set<number>();
  {
    const seen = new Set<number>();
    for (const startNode of adj.keys()) {
      if (seen.has(startNode)) continue;
      const comp: number[] = [];
      const queue = [startNode];
      seen.add(startNode);
      while (queue.length) {
        const u = queue.pop() ?? startNode;
        comp.push(u);
        for (const e of adj.get(u) ?? []) {
          if (!seen.has(e.to)) { seen.add(e.to); queue.push(e.to); }
        }
      }
      if (comp.length > mainComp.size) { mainComp.clear(); comp.forEach((n) => mainComp.add(n)); }
    }
  }
  const snap = (lat: number, lon: number): number => {
    const [x, y] = ll(lat, lon);
    let best = -1, bestD = Infinity;
    verts.forEach((v, i) => {
      if (!mainComp.has(find(i))) return;
      const d = Math.hypot(v.x - x, v.y - y);
      if (d < bestD) { bestD = d; best = i; }
    });
    return best >= 0 ? find(best) : -1;
  };
  const legRoute = (from: { lat: number; lon: number }, to: { lat: number; lon: number }) => {
    const start = snap(from.lat, from.lon), goal = snap(to.lat, to.lon);
    if (start < 0 || goal < 0) return null;
    const dist = new Map<number, number>([[start, 0]]);
    const prev = new Map<number, { from: number; name: string }>();
    const queue: [number, number][] = [[0, start]];
    while (queue.length) {
      queue.sort((a, b) => a[0] - b[0]);
      const cur = queue.shift();
      if (!cur) break;
      const [d, u] = cur;
      if (d > (dist.get(u) ?? Infinity)) continue;
      if (u === goal) break;
      for (const e of adj.get(u) ?? []) {
        const nd = d + e.w;
        if (nd < (dist.get(e.to) ?? Infinity)) {
          dist.set(e.to, nd);
          prev.set(e.to, { from: u, name: e.name });
          queue.push([nd, e.to]);
        }
      }
    }
    if (!dist.has(goal)) return null;
    const path: number[] = [goal];
    const names: string[] = [];
    let cur = goal;
    while (cur !== start) {
      const p = prev.get(cur);
      if (!p) return null;
      names.unshift(p.name);
      cur = p.from;
      path.unshift(cur);
    }
    const pts: [number, number][] = path.map((i) => {
      const v = verts[i] ?? { x: 0, y: 0 };
      return [v.x, v.y];
    });
    return { pts, distance: dist.get(goal) ?? 0, names };
  };
  const allPts: [number, number][] = [];
  const steps: { text: string; distance: number }[] = [];
  let total = 0;
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1], b = points[i];
    if (!a || !b) return null;
    const leg = legRoute(a, b);
    if (!leg) return null;
    total += leg.distance;
    allPts.push(...(allPts.length ? leg.pts.slice(1) : leg.pts));
    let runName = "", runDist = 0;
    leg.names.forEach((name, k) => {
      const p0 = leg.pts[k], p1 = leg.pts[k + 1];
      const d = p0 && p1 ? Math.hypot(p1[0] - p0[0], p1[1] - p0[1]) : 0;
      if (name === runName) runDist += d;
      else {
        if (runName || runDist > 0) steps.push({ text: `沿「${runName || "巷道"}」走`, distance: runDist });
        runName = name; runDist = d;
      }
    });
    if (runDist > 0) steps.push({ text: `沿「${runName || "巷道"}」走`, distance: runDist });
  }
  const mergedSteps: { text: string; distance: number }[] = [];
  for (const s of steps) {
    const last = mergedSteps[mergedSteps.length - 1];
    if (last && last.text === s.text) last.distance += s.distance;
    else mergedSteps.push({ ...s });
  }
  return {
    pts: allPts, distance: total, mode: "walk",
    durationMin: Math.max(1, Math.round(total / 75)),
    steps: mergedSteps, source: "島上離線真道路路網（步行備援）",
  };
}

async function computeRoute(city: JourneyCity, points: { lat: number; lon: number }[], mode: TravelMode): Promise<RouteResult> {
  const key = `${mode};` + points.map((p) => `${p.lat.toFixed(5)},${p.lon.toFixed(5)}`).join(";");
  const hit = routeCache.get(key);
  if (hit) return hit;
  try {
    const r = await osrmRoute(points, mode);
    routeCache.set(key, r);
    return r;
  } catch {
    if (city === "hualien" && mode === "walk") {
      const off = offlineHualienRoute(points);
      if (off) { routeCache.set(key, off); return off; }
    }
    throw new Error("路線服務連不上");
  }
}

function vibrate(ms = 12) { try { navigator.vibrate?.(ms); } catch { /* 略過 */ } }

export function JourneyPanel(props: {
  initialMode?: TravelMode;
  map: JourneyMapApi;
  stops: JourneyStop[];
  onStopsChange: (stops: JourneyStop[]) => void;
  onReward: (r: JourneyReward) => void;
}) {
  const { map, stops, onStopsChange, onReward } = props;
  const [city, setCity] = useState<JourneyCity>("hualien");
  const [filter, setFilter] = useState<Cat | "all">("all");
  const [route, setRoute] = useState<{ title: string; result: RouteResult } | null>(null);
  const [loading, setLoading] = useState("");
  const [error, setError] = useState(props.initialMode === "metro" ? "地鐵即時路網未串接（無免費地鐵算路來源），不畫假路線；請看出國門「搭車」流程頁，或改步行/機車/汽車算路。" : "");
  const [lost, setLost] = useState("");
  const [mode, setMode] = useState<TravelMode>(props.initialMode ?? "walk");
  const [routeFull, setRouteFull] = useState(false);
  const claimedRef = useRef(false);

  const places = useMemo(
    () => ALL_PLACES.filter((p) => p.city === city && (filter === "all" || p.cat === filter)),
    [city, filter],
  );
  const cityStops = stops.filter((s) => s.city === city);
  const stopPlaces = cityStops
    .map((s) => ALL_PLACES.find((p) => p.id === s.id))
    .filter((p): p is Place => Boolean(p));
  const anchor = ANCHORS[city];

  const switchCity = (next: JourneyCity) => {
    vibrate(12);
    setCity(next); setRoute(null); setError(""); setLost("");
    map.clearRoute();
    const a = ANCHORS[next];
    map.flyToPlace(next, a.lat, a.lon, next === "osaka" ? 1.05 : 0.95);
    map.toast(next === "osaka" ? "大阪・道頓堀，真街道地圖" : "花蓮・東大門真島");
  };

  const showRouteFor = async (title: string, points: { lat: number; lon: number; name: string }[]) => {
    if (mode === "metro") {
      setError("地鐵即時路網未串接（無免費地鐵算路來源），不畫假路線；請看出國門「搭車」流程頁，或改步行/機車/汽車算路。");
      map.toast("地鐵路線未完成，明標不假裝");
      return;
    }
    setLoading(title); setError("");
    try {
      const result = await computeRoute(city, points, mode);
      const pins: RoutePin[] = points.map((p, i) => {
        const [x, y] = ll(p.lat, p.lon);
        return { x, y, label: i === 0 ? "起" : String(i) };
      });
      map.showRoute(result.pts, pins);
      setRoute({ title, result });
      const mid = points[Math.floor(points.length / 2)] ?? points[0];
      if (mid) map.flyToPlace(city, mid.lat, mid.lon, Math.max(0.72, 900 / Math.max(300, result.distance)));
      vibrate(18);
    } catch {
      setError(`${MODE_LABEL[mode]}路線服務連不上（網路或服務忙碌），先不畫假路線，稍後再點一次。`);
      map.toast("路線連不上，不畫直線冒充");
    } finally {
      setLoading("");
    }
  };

  const routeToPlace = (place: Place) =>
    void showRouteFor(`${anchor.name} → ${place.name}`, [
      { ...anchor }, { lat: place.lat, lon: place.lon, name: place.name },
    ]);

  const routeItinerary = () => {
    if (stopPlaces.length === 0) { map.toast("先把想去的店加入行程"); return; }
    void showRouteFor(
      `${city === "osaka" ? "大阪" : "花蓮"}行程 ${stopPlaces.length} 站`,
      [{ ...anchor }, ...stopPlaces.map((p) => ({ lat: p.lat, lon: p.lon, name: p.name }))],
    );
  };

  const toggleStop = (place: Place) => {
    vibrate(10);
    if (stops.some((s) => s.id === place.id)) {
      onStopsChange(stops.filter((s) => s.id !== place.id));
    } else {
      if (stops.length >= 24) { map.toast("行程滿了，先移除幾站"); return; }
      onStopsChange([...stops, { id: place.id, city: place.city, name: place.name }]);
      map.toast(`已加入行程：${place.name}`);
    }
  };

  const lostHelp = () => {
    vibrate(20);
    const [lat, lon] = map.getCenterLatLon();
    const near = [...ALL_PLACES.filter((p) => p.city === city)]
      .sort((a, b) => distM(lat, lon, a.lat, a.lon) - distM(lat, lon, b.lat, b.lon))[0];
    const toAnchor = distM(lat, lon, anchor.lat, anchor.lon);
    const dir = bearingZh(lat, lon, anchor.lat, anchor.lon);
    setLost(
      `別慌。地圖中心離最近地標「${near?.name ?? anchor.name}」約 ${near ? fmtDist(distM(lat, lon, near.lat, near.lon)) : "—"}；` +
      `${anchor.name}在${dir}方約 ${fmtDist(toAnchor)}（直線）。下面照真道路帶你走回去。`,
    );
    void showRouteFor(`迷路協助：走回${anchor.name}`, [
      { lat, lon, name: "目前地圖中心" }, { ...anchor },
    ]);
  };

  const claim = () => {
    if (claimedRef.current) return;
    claimedRef.current = true;
    onReward({
      coins: 90, xp: 26, festival: 20,
      msg: "雙城街角走完一輪，廣場節慶推進！",
    });
  };

  return (
    <div className="mt-1">
      {/* 雙城市切換：地球街角，一鍵飛到另一座城 */}
      <div className="flex gap-1.5" role="group" aria-label="選擇城市">
        {([["hualien", "花蓮・東大門"], ["osaka", "大阪・道頓堀"]] as [JourneyCity, string][]).map(([key, label]) => (
          <button key={key} type="button" aria-label={`切換到${label}`}
            onClick={() => switchCity(key)}
            className={`flex-1 rounded-full py-2 text-[14px] font-extrabold ${city === key ? "bg-teal-400 text-teal-950" : "bg-white/12 text-white/85"}`}>
            {label}
          </button>
        ))}
        <button type="button" aria-label="迷路協助，走回錨點" onClick={lostHelp}
          className="shrink-0 rounded-full bg-red-500/85 px-3.5 py-2 text-[14px] font-extrabold text-white">
          🆘 我迷路了
        </button>
      </div>

      {/* 交通模式：步行/機車/汽車真算路；地鐵明標未串接 */}
      <div className="mt-2 flex gap-1.5" role="group" aria-label="交通方式">
        {(Object.keys(MODE_LABEL) as TravelMode[]).map((m) => (
          <button key={m} type="button" aria-label={`交通方式${MODE_LABEL[m]}`} aria-pressed={mode === m}
            onClick={() => { vibrate(8); setMode(m); setError(m === "metro" ? "地鐵即時路網未串接，不畫假路線；搭車流程在出國門「搭車」頁。" : ""); }}
            className={`flex-1 rounded-full py-1.5 text-[13px] font-extrabold ${mode === m ? "bg-[var(--accent)] text-[var(--on-accent)]" : "bg-white/10 text-white/85"}`}>
            {MODE_LABEL[m]}
          </button>
        ))}
      </div>

      {/* 美食地圖篩選 */}
      <div className="mt-2 flex flex-wrap gap-1.5" role="group" aria-label="地點分類篩選">
        {([["all", "全部"], ["food", "美食"], ["cafe", "咖啡甜點"], ["market", "市場夜市"], ["sight", "景點街角"]] as [Cat | "all", string][]).map(([key, label]) => (
          <button key={key} type="button" aria-label={`篩選${label}`}
            onClick={() => { vibrate(8); setFilter(key); }}
            className={`rounded-full px-3 py-1.5 text-[13px] font-extrabold ${filter === key ? "bg-[var(--accent)] text-[var(--on-accent)]" : "bg-white/10 text-white/85"}`}>
            {label}
          </button>
        ))}
        <span className="ml-auto self-center text-[12px] font-bold text-white/60">
          {city === "osaka" ? "座標：OpenStreetMap 查證" : "店名：島上 OSM 真招牌"}
        </span>
      </div>

      {lost && (
        <p className="anim-pop mt-2 rounded-2xl bg-red-500/20 px-3.5 py-2.5 text-[13.5px] font-bold leading-snug text-red-100" role="status">
          {lost}
        </p>
      )}
      {error && (
        <p className="mt-2 rounded-2xl bg-white/10 px-3.5 py-2.5 text-[13.5px] font-bold text-amber-100" role="status">{error}</p>
      )}

      {/* 地點清單：點地名飛過去看場景，路線沿真路，＋加入行程 */}
      <div className="mt-2 max-h-[26vh] space-y-1.5 overflow-y-auto pr-0.5">
        {places.map((place) => {
          const inStops = stops.some((s) => s.id === place.id);
          const d = distM(anchor.lat, anchor.lon, place.lat, place.lon);
          return (
            <div key={place.id} className="flex items-center gap-2 rounded-2xl bg-white/[0.08] px-3 py-2">
              <button type="button" aria-label={`在地圖看${place.name}`}
                onClick={() => { vibrate(10); map.flyToPlace(city, place.lat, place.lon, 1.5); }}
                className="min-w-0 flex-1 text-left">
                <span className="block truncate text-[14.5px] font-extrabold text-white">{place.name}</span>
                <span className="block text-[12px] font-bold leading-snug text-white/65">
                  {CAT_LABEL[place.cat]}・{place.note}
                  <span className="block text-white/50">距{anchor.name}約{fmtDist(d)}（直線）</span>
                </span>
              </button>
              <button type="button" aria-label={`${MODE_LABEL[mode]}路線到${place.name}`}
                onClick={() => routeToPlace(place)} disabled={loading !== ""}
                className="shrink-0 rounded-full bg-teal-400/25 px-3 py-1.5 text-[12.5px] font-extrabold text-teal-100 disabled:opacity-50">
                {loading.includes(place.name) ? "算路中…" : `${MODE_LABEL[mode].split(" ")[1]}路線`}
              </button>
              <button type="button" aria-label={inStops ? `從行程移除${place.name}` : `加入行程${place.name}`}
                onClick={() => toggleStop(place)}
                className={`shrink-0 rounded-full px-3 py-1.5 text-[12.5px] font-extrabold ${inStops ? "bg-teal-400 text-teal-950" : "bg-white/14 text-white"}`}>
                {inStops ? "✓ 行程" : "＋行程"}
              </button>
            </div>
          );
        })}
        {places.length === 0 && <p className="py-3 text-center text-sm text-white/65">這個分類目前沒有地點</p>}
      </div>

      {/* 行程：照順序沿真路走 */}
      <div className="mt-2 rounded-2xl bg-white/[0.07] px-3.5 py-2.5">
        <div className="flex items-center gap-2">
          <p className="text-[13.5px] font-extrabold text-amber-200">
            {city === "osaka" ? "大阪" : "花蓮"}行程（{stopPlaces.length} 站）
          </p>
          {stopPlaces.length > 0 && (
            <button type="button" aria-label="清空本城市行程"
              onClick={() => onStopsChange(stops.filter((s) => s.city !== city))}
              className="ml-auto rounded-full bg-white/12 px-2.5 py-1 text-[12px] font-extrabold text-white/85">
              清空
            </button>
          )}
        </div>
        {stopPlaces.length === 0 ? (
          <p className="mt-1 text-[12.5px] font-bold text-white/60">
            點上面「＋行程」把想吃的、想逛的排進來，從{anchor.name}出發照真道路走。
          </p>
        ) : (
          <>
            <ol className="mt-1.5 space-y-1">
              {stopPlaces.map((p, i) => (
                <li key={p.id} className="flex items-center gap-2 text-[13.5px] font-bold text-white">
                  <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-teal-400 text-[11px] font-extrabold text-teal-950">{i + 1}</span>
                  <span className="min-w-0 flex-1 truncate">{p.name}</span>
                  <button type="button" aria-label={`行程移除${p.name}`}
                    onClick={() => toggleStop(p)}
                    className="shrink-0 rounded-full bg-white/12 px-2 py-0.5 text-[12px] font-extrabold text-white/85">移除</button>
                </li>
              ))}
            </ol>
            <button type="button" aria-label="照行程走，沿真道路畫路線"
              onClick={routeItinerary} disabled={loading !== ""}
              className="mt-2 w-full rounded-full bg-teal-400 py-2.5 text-[14.5px] font-extrabold text-teal-950 disabled:opacity-50">
              {loading ? "沿真道路算路中…" : `照行程走（${anchor.name}出發）`}
            </button>
          </>
        )}
      </div>

      {/* 路線步驟＋步行模擬 */}
      {route && (
        <div className="anim-pop mt-2 rounded-2xl bg-[rgba(20,60,55,0.55)] px-3.5 py-2.5">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <p className="text-[14px] font-extrabold text-teal-100">{route.title}</p>
            <span className="text-[12.5px] font-bold text-white/75">
              全程 {fmtDist(route.result.distance)}・{MODE_LABEL[route.result.mode]}約 {route.result.durationMin} 分鐘
            </span>
          </div>
          <p className="mt-0.5 text-[11.5px] font-bold text-white/55">路線來源：{route.result.source}，照真道路走，不切直線。</p>
          <ol className="mt-1.5 max-h-[16vh] space-y-1 overflow-y-auto pr-0.5">
            {route.result.steps.map((s, i) => (
              <li key={i} className="flex items-baseline gap-2 text-[13px] font-bold text-white/92">
                <span className="shrink-0 text-teal-300">{i + 1}.</span>
                <span className="min-w-0 flex-1">{s.text}</span>
                {s.distance >= 1 && <span className="shrink-0 text-white/60 tnum">{fmtDist(s.distance)}</span>}
              </li>
            ))}
          </ol>
          <div className="mt-2 flex gap-1.5">
            <button type="button" aria-label="整頁看路線步驟"
              onClick={() => setRouteFull(true)}
              className="shrink-0 rounded-full bg-teal-400 px-4 py-2.5 text-[13.5px] font-extrabold text-teal-950">
              整頁路線
            </button>
            <button type="button" aria-label="沿路線步行模擬"
              onClick={() => { vibrate(14); map.startWalk(); }}
              className="flex-1 rounded-full bg-[var(--accent)] py-2.5 text-[14px] font-extrabold text-[var(--on-accent)]">
              {map.walkState === "walking" ? "🚶 步行中…" : map.walkState === "done" ? "🚶 再走一次" : "🚶 沿路線走一遍"}
            </button>
            {map.walkState === "walking" && (
              <button type="button" aria-label="快轉到路線終點"
                onClick={() => map.skipWalk()}
                className="shrink-0 rounded-full bg-white/14 px-4 py-2.5 text-[13.5px] font-extrabold text-white">
                快轉到終點
              </button>
            )}
            <button type="button" aria-label="清除地圖路線"
              onClick={() => { map.clearRoute(); setRoute(null); }}
              className="shrink-0 rounded-full bg-white/12 px-4 py-2.5 text-[13.5px] font-extrabold text-white">
              清除路線
            </button>
          </div>
          {map.walkState === "done" && (
            <div className="anim-pop mt-2 flex items-center justify-between gap-3 rounded-2xl bg-[rgba(255,179,71,0.16)] px-4 py-3">
              <p className="text-sm font-bold text-amber-100">走到終點了，街角都認得了。</p>
              <button type="button" aria-label="領取雙城街角獎勵回島" onClick={claim}
                className="pulse-amber shrink-0 rounded-full bg-[var(--accent)] px-4 py-2 text-sm font-extrabold text-[var(--on-accent)]">
                領取回島
              </button>
            </div>
          )}
        </div>
      )}
      {routeFull && route && (
        <div className="fixed inset-0 z-[70] flex flex-col bg-[rgba(10,20,34,0.98)] p-4 pb-safe pt-safe"
          role="dialog" aria-label="整頁路線">
          <div className="flex items-center gap-2">
            <h3 className="min-w-0 flex-1 truncate text-[17px] font-extrabold text-teal-100">{route.title}</h3>
            <button type="button" aria-label="關閉整頁路線" onClick={() => setRouteFull(false)}
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white/12 font-extrabold text-white">✕</button>
          </div>
          <p className="mt-1 text-[14px] font-bold text-white/85">
            {MODE_LABEL[route.result.mode]}・全程 {fmtDist(route.result.distance)}・約 {route.result.durationMin} 分鐘
          </p>
          <p className="text-[12px] font-bold text-white/55">來源：{route.result.source}。出發前核對路況與禁行規定。</p>
          <ol className="mt-3 flex-1 space-y-2 overflow-y-auto pr-1">
            {route.result.steps.map((s, i) => (
              <li key={i} className="flex items-baseline gap-2.5 rounded-2xl bg-white/[0.07] px-3.5 py-2.5 text-[15px] font-bold text-white">
                <span className="flex h-6 w-6 shrink-0 translate-y-0.5 items-center justify-center rounded-full bg-teal-400 text-[12px] font-extrabold text-teal-950">{i + 1}</span>
                <span className="min-w-0 flex-1">{s.text}</span>
                {s.distance >= 1 && <span className="shrink-0 text-white/60 tnum">{fmtDist(s.distance)}</span>}
              </li>
            ))}
          </ol>
          <p className="pt-2 text-center text-[10px] font-bold text-white/50">温小玉♪(´ε｀ )偷懶一下_yhn</p>
        </div>
      )}
    </div>
  );
}
