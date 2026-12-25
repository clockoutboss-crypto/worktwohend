// 專屬開發者商標宣告: 温小玉♪(´ε｀ )偷懶一下_yhn
// 東大門真島渲染核心：OSM 真建物 footprint 擠出 + NLSC 航照取樣屋頂色 +
// 真店名招牌 + 真道路/海岸/公園，全部離線打包，runtime 零外部請求。
// 自寫 isometric 投影 + 畫家排序 + 靜態層快取，手機輕量不卡。
import rawData from "./assets/dongdamen.json";
import { drawHumanNpc, npcPersona } from "./npc";

export type Phase = "day" | "dusk" | "night";
export type DoorKey = "life" | "work" | "travel" | "save" | "health" | "thanks" | "mind";

export interface Building { p: number[]; h: number; e: number; t: string; n: string; c: [number, number, number] }
export interface Road { p: number[]; w: number; n: string; c: string }
export interface Poi { n: string; k: string; x: number; y: number }
export interface Poly { p: number[]; n: string }
export interface IslandData {
  meta: {
    lat0: number; lon0: number; island: number[];
    aerial: { w: number; e: number; n: number; s: number };
    counts: { buildings: number; roads: number; pois: number };
  };
  buildings: Building[]; roads: Road[]; pois: Poi[]; greens: Poly[]; markets: Poly[]; coast: number[][];
}
export const DATA = rawData as unknown as IslandData;

const LAT0 = DATA.meta.lat0, LON0 = DATA.meta.lon0;
const KX = 111320 * Math.cos((LAT0 * Math.PI) / 180), KY = 110540;
/** lat/lon -> 本地公尺（x 東、y 北） */
export function ll(lat: number, lon: number): [number, number] {
  return [(lon - LON0) * KX, (lat - LAT0) * KY];
}
/** 本地公尺 -> lat/lon */
export function latLonOf(x: number, y: number): [number, number] {
  return [LAT0 + y / KY, LON0 + x / KX];
}
/** NLSC 圖磚覆蓋範圍（台灣本島與近海）；範圍外改用 OpenStreetMap 圖磚 */
export function inTaiwan(lat: number, lon: number): boolean {
  return lat >= 21.7 && lat <= 25.5 && lon >= 119.2 && lon <= 122.2;
}

export interface DoorDef {
  key: DoorKey; name: string; sub: string; color: string; pos: [number, number]; place: string;
}
export const DOORS: DoorDef[] = [
  { key: "life", name: "生活門", sub: "生活紀錄", color: "#ff8a3d", pos: ll(23.9739, 121.6118), place: "東大門夜市入口・中山路" },
  { key: "work", name: "工作門", sub: "交辦清單", color: "#4da3ff", pos: ll(23.97618, 121.61203), place: "花蓮縣警察局花蓮分局旁" },
  { key: "travel", name: "出國門", sub: "大阪 Trip Canvas", color: "#2ec4b6", pos: ll(23.9775, 121.6158), place: "北濱公園・看海出發" },
  { key: "save", name: "存錢門", sub: "存錢紀錄", color: "#ffc93d", pos: ll(23.97705, 121.61055), place: "臺灣銀行花蓮分行前" },
  { key: "health", name: "健康門", sub: "身體紀錄", color: "#7ed957", pos: ll(23.97795, 121.61412), place: "花蓮縣立中正體育館" },
  { key: "thanks", name: "謝謝門", sub: "祝福牆", color: "#ff6b9d", pos: ll(23.97598, 121.61493), place: "天公廟前" },
  { key: "mind", name: "心靈門", sub: "心情日記", color: "#b388ff", pos: ll(23.97305, 121.61354), place: "北濱天主堂旁" },
];
export const BATHHOUSE_POS = ll(23.97205, 121.61105);

export interface Camera { x: number; y: number; scale: number; yaw: number }
export const PITCH = 0.60;

export function project(wx: number, wy: number, wz: number, cam: Camera, w: number, h: number): [number, number, number] {
  const a = (cam.yaw * Math.PI) / 180;
  const cos = Math.cos(a), sin = Math.sin(a);
  const rx = wx * cos - wy * sin;
  const ry = wx * sin + wy * cos;
  return [w / 2 + (rx - (cam.x * cos - cam.y * sin)) * cam.scale,
          h / 2 - (ry - (cam.x * sin + cam.y * cos)) * cam.scale * PITCH - wz * cam.scale,
          ry];
}

function unq(p: number[]): [number, number][] {
  const out: [number, number][] = [];
  for (let i = 0; i + 1 < p.length; i += 2) out.push([(p[i] ?? 0) / 2, (p[i + 1] ?? 0) / 2]);
  return out;
}
export const ISLAND_POLY = unq(DATA.meta.island);
const BUILDINGS = DATA.buildings.map((b) => ({ ...b, pts: unq(b.p) }));
const ROADS = DATA.roads.map((r) => ({ ...r, pts: unq(r.p) }));
const GREENS = DATA.greens.map((g) => ({ ...g, pts: unq(g.p) }));
const MARKETS = DATA.markets.map((g) => ({ ...g, pts: unq(g.p) }));
const COAST = DATA.coast.map(unq);
export const POIS = DATA.pois.map((p) => ({ n: p.n, k: p.k, x: p.x / 2, y: p.y / 2 }));

export const KIND_ZH: Record<string, string> = {
  restaurant: "餐廳", cafe: "咖啡館", fast_food: "速食", beverages: "飲料店", bakery: "烘焙坊",
  convenience: "便利商店", supermarket: "超市", bank: "銀行", atm: "提款機", pharmacy: "藥局",
  clinic: "診所", hospital: "醫院", school: "學校", kindergarten: "幼兒園", place_of_worship: "寺廟教堂",
  marketplace: "市場", post_office: "郵局", police: "警察局", fuel: "加油站", parking: "停車場",
  hotel: "旅館", guest_house: "民宿", hostel: "青旅", attraction: "景點", viewpoint: "觀景點",
  jewelry: "玉石珠寶", gift: "禮品店", clothes: "服飾", books: "書店", laundry: "洗衣店",
  bar: "酒吧", pub: "酒館", ice_cream: "冰淇淋", seafood: "海產", market: "市場",
};
export function kindZh(k: string): string { return KIND_ZH[k] ?? "店家"; }

function hash(n: number): number {
  let x = (n * 2654435761) % 4294967296;
  x = (x ^ (x >> 13)) % 4294967296;
  return ((x * 1274126177) % 4294967296) / 4294967296;
}
function shade(c: [number, number, number], f: number, alpha = 1): string {
  // 航照取樣色偏灰：明亮微縮島要提飽和+提亮，屋頂才有彩色分區感
  const avg = (c[0] + c[1] + c[2]) / 3;
  const vivid = c.map((v) => Math.max(0, Math.min(255, avg + (v - avg) * 1.45 + 22))) as [number, number, number];
  const r = Math.min(255, Math.round(vivid[0] * f)), g = Math.min(255, Math.round(vivid[1] * f)), b = Math.min(255, Math.round(vivid[2] * f));
  return `rgba(${r},${g},${b},${alpha})`;
}

const PALETTES: Record<Phase, { sea1: string; sea2: string; ground: string; cliff: string; green: string; market: string; road: string; roadEdge: string; bright: number; overlay: string }> = {
  day: { sea1: "#3ec6dd", sea2: "#12809e", ground: "#f2e3ba", cliff: "#b08d5f", green: "#7ed957", market: "#ffe3a3", road: "#fffaf0", roadEdge: "#d9c69c", bright: 1.06, overlay: "rgba(0,0,0,0)" },
  dusk: { sea1: "#3d7ea6", sea2: "#1d4e73", ground: "#e8cfa0", cliff: "#96754e", green: "#6fae5e", market: "#f2cf92", road: "#f7e8c8", roadEdge: "#c4a878", bright: 1.0, overlay: "rgba(255,120,60,0.08)" },
  night: { sea1: "#1d6a8a", sea2: "#114a66", ground: "#c9bb98", cliff: "#6b5a3d", green: "#55854e", market: "#c2a878", road: "#cfc2a2", roadEdge: "#94865f", bright: 0.88, overlay: "rgba(16,20,70,0.22)" },
};


// ---- 真街道/航照光柵圖磚層（NLSC 官方 WMTS，只載視窗 + 快取）----
export type BaseMode = "island" | "streets" | "aerial";
const TILE_CACHE = new Map<string, HTMLImageElement>();
const TILE_LOADING = new Set<string>();
const TILE_FAILED = new Set<string>();
export function tileStats() { return { cached: TILE_CACHE.size, failed: TILE_FAILED.size }; }
function getTile(layer: string, z: number, x: number, y: number, onLoad: () => void): HTMLImageElement | null {
  // layer: NLSC 圖層名（EMAP5/PHOTO2，僅台灣）或 "OSM"（OpenStreetMap，台灣以外）
  const key = `${layer}/${z}/${x}/${y}`;
  const hit = TILE_CACHE.get(key);
  if (hit) return hit.complete && hit.naturalWidth > 0 ? hit : null;
  if (TILE_LOADING.has(key) || TILE_FAILED.has(key)) return null;
  TILE_LOADING.add(key);
  const img = new Image();
  img.crossOrigin = "anonymous";
  img.onload = () => {
    TILE_LOADING.delete(key);
    TILE_CACHE.set(key, img);
    if (TILE_CACHE.size > 260) {
      const first = TILE_CACHE.keys().next().value;
      if (first) TILE_CACHE.delete(first);
    }
    onLoad();
  };
  img.onerror = () => { TILE_LOADING.delete(key); TILE_FAILED.add(key); onLoad(); };
  img.src = layer === "OSM"
    ? `https://tile.openstreetmap.org/${z}/${x}/${y}.png`
    : `https://wmts.nlsc.gov.tw/wmts/${layer}/default/GoogleMapsCompatible/${z}/${y}/${x}`;
  return null;
}
function drawTileBase(
  ctx: CanvasRenderingContext2D, w: number, h: number, cam: Camera,
  mode: BaseMode, opacity: number, onTileLoad: () => void,
  P: (x: number, y: number, z?: number) => [number, number, number],
) {
  if (mode === "island" || opacity <= 0.01) return;
  const [camLat, camLon] = latLonOf(cam.x, cam.y);
  const layer = inTaiwan(camLat, camLon) ? (mode === "streets" ? "EMAP5" : "PHOTO2") : "OSM";
  let z = Math.round(Math.log2(156543.03 * Math.cos((camLat * Math.PI) / 180) * cam.scale));
  z = Math.max(14, Math.min(18, z));
  const radius = (Math.hypot(w, h) / cam.scale) * 0.72 + 200;
  const latC = LAT0 + cam.y / KY, lonC = LON0 + cam.x / KX;
  const dLat = radius / KY, dLon = radius / KX;
  const n = 2 ** z;
  const txOf = (lon: number) => ((lon + 180) / 360) * n;
  const tyOf = (lat: number) => (1 - Math.log(Math.tan((lat * Math.PI) / 180) + 1 / Math.cos((lat * Math.PI) / 180)) / Math.PI) / 2 * n;
  let x0 = Math.floor(txOf(lonC - dLon)), x1 = Math.floor(txOf(lonC + dLon));
  let y0 = Math.floor(tyOf(latC + dLat)), y1 = Math.floor(tyOf(latC - dLat));
  // 只載視窗：圖磚數上限保護
  while ((x1 - x0 + 1) * (y1 - y0 + 1) > 72 && z > 13) {
    z--; x0 = Math.floor(x0 / 2); x1 = Math.floor(x1 / 2); y0 = Math.floor(y0 / 2); y1 = Math.floor(y1 / 2);
  }
  const lonOf = (tx: number) => (tx / n) * 360 - 180;
  const latOf = (ty: number) => (Math.atan(Math.sinh(Math.PI * (1 - (2 * ty) / n))) * 180) / Math.PI;
  ctx.save();
  ctx.globalAlpha = opacity;
  for (let tx = x0; tx <= x1; tx++) {
    for (let ty = y0; ty <= y1; ty++) {
      const img = getTile(layer, z, tx, ty, onTileLoad);
      if (!img) continue;
      const nw = ll(latOf(ty), lonOf(tx));
      const ne = ll(latOf(ty), lonOf(tx + 1));
      const sw = ll(latOf(ty + 1), lonOf(tx));
      const [ax, ay] = P(nw[0], nw[1]); const [bx, by] = P(ne[0], ne[1]); const [cx2, cy2] = P(sw[0], sw[1]);
      if (Math.max(ax, bx, cx2) < -80 || Math.min(ax, bx, cx2) > w + 80 || Math.max(ay, by, cy2) < -80 || Math.min(ay, by, cy2) > h + 80) continue;
      ctx.save();
      ctx.setTransform((bx - ax) / 256, (by - ay) / 256, (cx2 - ax) / 256, (cy2 - ay) / 256, ax, ay);
      ctx.drawImage(img, -0.6, -0.6, 257.2, 257.2);
      ctx.restore();
    }
  }
  ctx.restore();
}

// 樹：公園內散佈 + 主要道路兩側（deterministic，靜態層繪製）
interface Tree { x: number; y: number; s: number }
const TREES: Tree[] = (() => {
  const out: Tree[] = [];
  const inPoly = (x: number, y: number, poly: [number, number][]) => {
    let inside = false;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      const [xi, yi] = poly[i] ?? [0, 0]; const [xj, yj] = poly[j] ?? [0, 0];
      if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
    }
    return inside;
  };
  GREENS.forEach((g, gi) => {
    const xs = g.pts.map((p) => p[0]), ys = g.pts.map((p) => p[1]);
    const minX = Math.min(...xs), maxX = Math.max(...xs), minY = Math.min(...ys), maxY = Math.max(...ys);
    const area = (maxX - minX) * (maxY - minY);
    const n = Math.min(90, Math.floor(area / 900));
    for (let i = 0; i < n; i++) {
      const x = minX + hash(gi * 977 + i * 31) * (maxX - minX);
      const y = minY + hash(gi * 613 + i * 47) * (maxY - minY);
      if (inPoly(x, y, g.pts)) out.push({ x, y, s: 0.8 + hash(i * 7 + gi) * 0.7 });
    }
  });
  ROADS.filter((r) => r.w >= 8).forEach((r, ri) => {
    let acc = 0;
    for (let i = 1; i < r.pts.length; i++) {
      const [x1, y1] = r.pts[i - 1] ?? [0, 0]; const [x2, y2] = r.pts[i] ?? [0, 0];
      const len = Math.hypot(x2 - x1, y2 - y1);
      acc += len;
      if (acc > 42) {
        acc = 0;
        const side = hash(ri * 131 + i) > 0.5 ? 1 : -1;
        const nx = (-(y2 - y1) / (len || 1)) * side * (r.w / 2 + 3);
        const ny = ((x2 - x1) / (len || 1)) * side * (r.w / 2 + 3);
        const x = x2 + nx, y = y2 + ny;
        if (inPoly(x, y, ISLAND_POLY)) out.push({ x, y, s: 0.7 + hash(ri + i * 3) * 0.5 });
      }
    }
  });
  return out.slice(0, 900);
})();

export interface SignHit { x: number; y: number; w: number; h: number; poi: (typeof POIS)[number] }
export interface DoorHit { x: number; y: number; r: number; door: DoorDef }
/** markercluster 做法：遠看店家聚合成一顆計數泡，點泡拉近才展開真招牌，不蓋場景 */
export interface ClusterHit { x: number; y: number; r: number; count: number; wx: number; wy: number }
export interface StaticHits { signs: SignHit[]; doors: DoorHit[]; clusters: ClusterHit[] }

const FAMOUS = ["東大門", "戴記扁食", "黎明紅茶", "廟口紅茶", "公正包子", "重慶市場", "臺灣銀行", "天公廟", "北濱天主堂", "星巴克", "麥當勞", "肯德基", "花蓮一信", "更生日報", "中正體育館", "英雄館", "警察局", "郵局"];
function poiPriority(p: (typeof POIS)[number]): number {
  if (FAMOUS.some((f) => p.n.includes(f))) return 100;
  const w: Record<string, number> = { restaurant: 70, cafe: 65, beverages: 68, fast_food: 66, bakery: 60, marketplace: 90, bank: 55, place_of_worship: 80, hotel: 50, guest_house: 45, convenience: 40, supermarket: 55, school: 60, police: 75, post_office: 60 };
  return w[p.k] ?? 30;
}
function signColor(k: string): string {
  if (["restaurant", "fast_food", "beverages", "cafe", "bakery", "ice_cream"].includes(k)) return "#ff8a3d";
  if (["bank"].includes(k)) return "#2f9e6e";
  if (["place_of_worship"].includes(k)) return "#8e5cc6";
  if (["hotel", "guest_house", "hostel"].includes(k)) return "#4da3ff";
  if (["marketplace"].includes(k)) return "#d64533";
  return "#5b7a8c";
}

export function renderStatic(
  ctx: CanvasRenderingContext2D, w: number, h: number, cam: Camera,
  phase: Phase, aerial: number, aerialImg: HTMLImageElement | null,
  baseMode: BaseMode = "island", onTileLoad: () => void = () => {},
  sunMinutes = 660,
): StaticHits {
  // 光照時鐘：太陽方位/高度由台灣時間推（6 時東升、12 時最高、18 時西落），
  // 影子方向與長短、暖色罩、路燈亮度都跟著時鐘走；夜間改月光弱影。
  const sunT = Math.max(0, Math.min(1, (sunMinutes - 360) / 720));
  const sunElev = Math.sin(Math.PI * sunT);
  const isDaylight = sunMinutes >= 330 && sunMinutes <= 1110;
  const shadowDirX = isDaylight ? (sunT - 0.5) * 2 : 0.45;
  const shadowDirY = isDaylight ? 0.16 + (1 - sunElev) * 0.3 : 0.2;
  const shadowLen = isDaylight ? 1.7 - sunElev * 1.15 : 0.7;
  const shadowAlpha = isDaylight ? 0.1 + (1 - sunElev) * 0.13 : 0.07;
  const pal = PALETTES[phase];
  const P = (x: number, y: number, z = 0) => project(x, y, z, cam, w, h);
  // 海
  const sea = ctx.createLinearGradient(0, 0, 0, h);
  sea.addColorStop(0, pal.sea1); sea.addColorStop(1, pal.sea2);
  ctx.fillStyle = sea; ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = phase === "night" ? "rgba(160,220,255,0.14)" : "rgba(255,255,255,0.20)";
  ctx.lineWidth = 1.4;
  for (let i = 0; i < 26; i++) {
    const x = hash(i * 17) * w, y = hash(i * 29 + 5) * h, len = 14 + hash(i * 7) * 30;
    ctx.beginPath(); ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + len / 2, y - 3, x + len, y); ctx.stroke();
  }
  // 島崖 + 地面永遠先畫（明亮底盤）；真街道/航照圖磚之後以近不透明覆蓋，
  // 圖磚載不到時建築仍落在島面上，不浮海、也不半透明重影
  const tileBase = baseMode !== "island";
  const islandScreen = ISLAND_POLY.map(([x, y]) => P(x, y));
  const cliffDepth = Math.max(14, 30 * cam.scale);
  ctx.beginPath();
  islandScreen.forEach(([sx, sy], i) => { if (i === 0) ctx.moveTo(sx, sy + cliffDepth); else ctx.lineTo(sx, sy + cliffDepth); });
  ctx.closePath(); ctx.fillStyle = pal.cliff; ctx.fill();
  ctx.beginPath();
  islandScreen.forEach(([sx, sy], i) => { if (i === 0) ctx.moveTo(sx, sy); else ctx.lineTo(sx, sy); });
  ctx.closePath(); ctx.fillStyle = pal.ground; ctx.fill();
  ctx.save();
  ctx.clip();

  // 航照疊合（同一投影 affine 對位）
  if (baseMode === "island" && aerial > 0.01 && aerialImg && aerialImg.complete && aerialImg.naturalWidth > 0) {
    const a = DATA.meta.aerial;
    const [x0, y0] = P(a.w, a.n); const [x1, y1] = P(a.e, a.n); const [x2, y2] = P(a.w, a.s);
    const iw = aerialImg.naturalWidth, ih = aerialImg.naturalHeight;
    ctx.save();
    ctx.globalAlpha = aerial;
    ctx.setTransform((x1 - x0) / iw, (y1 - y0) / iw, (x2 - x0) / ih, (y2 - y0) / ih, x0, y0);
    ctx.drawImage(aerialImg, 0, 0);
    ctx.restore();
  }
  const fade = tileBase ? 1 : 1 - aerial * 0.82; // 圖磚覆蓋前先畫好街廓，載不到也有地面

  // 公園綠地 / 夜市廣場
  ctx.globalAlpha = fade;
  for (const g of GREENS) {
    ctx.beginPath();
    g.pts.forEach(([x, y], i) => { const [sx, sy] = P(x, y); if (i === 0) ctx.moveTo(sx, sy); else ctx.lineTo(sx, sy); });
    ctx.closePath(); ctx.fillStyle = pal.green; ctx.fill();
  }
  for (const m of MARKETS) {
    ctx.beginPath();
    m.pts.forEach(([x, y], i) => { const [sx, sy] = P(x, y); if (i === 0) ctx.moveTo(sx, sy); else ctx.lineTo(sx, sy); });
    ctx.closePath(); ctx.fillStyle = pal.market; ctx.fill();
    ctx.strokeStyle = "rgba(214,69,51,0.5)"; ctx.lineWidth = 2; ctx.stroke();
  }
  // 海岸沙灘
  for (const line of COAST) {
    ctx.beginPath();
    line.forEach(([x, y], i) => { const [sx, sy] = P(x, y); if (i === 0) ctx.moveTo(sx, sy); else ctx.lineTo(sx, sy); });
    ctx.strokeStyle = "#e8d9ae"; ctx.lineWidth = Math.max(3, 9 * cam.scale); ctx.lineCap = "round"; ctx.stroke();
  }
  // 道路
  ctx.lineCap = "round"; ctx.lineJoin = "round";
  for (const pass of [0, 1]) {
    for (const r of ROADS) {
      if (r.pts.length < 2) continue;
      ctx.beginPath();
      r.pts.forEach(([x, y], i) => { const [sx, sy] = P(x, y); if (i === 0) ctx.moveTo(sx, sy); else ctx.lineTo(sx, sy); });
      ctx.strokeStyle = pass === 0 ? pal.roadEdge : pal.road;
      ctx.lineWidth = Math.max(pass === 0 ? 1.6 : 1, r.w * cam.scale * (pass === 0 ? 1.18 : 1));
      ctx.stroke();
    }
  }
  // 路先行：主幹道中線與路燈先畫好，建物才疊上去；拉近才出中線，遠看不雜
  if (cam.scale >= 0.85) {
    ctx.strokeStyle = phase === "night" ? "rgba(255,233,196,0.55)" : "rgba(255,255,255,0.75)";
    ctx.lineWidth = Math.max(1, 1.6 * cam.scale);
    ctx.setLineDash([7 * cam.scale, 6 * cam.scale]);
    for (const r of ROADS) {
      if (r.w < 10 || r.pts.length < 2) continue;
      ctx.beginPath();
      r.pts.forEach(([x, y], i) => { const [sx, sy] = P(x, y); if (i === 0) ctx.moveTo(sx, sy); else ctx.lineTo(sx, sy); });
      ctx.stroke();
    }
    ctx.setLineDash([]);
  }
  if (phase !== "day" && cam.scale >= 0.7) {
    // 路燈光點沿主幹道等距亮起（黃昏/夜晚），光照時鐘的一部分
    for (const r of ROADS) {
      if (r.w < 9) continue;
      let acc = 0;
      for (let i = 1; i < r.pts.length; i++) {
        const [x1, y1] = r.pts[i - 1] ?? [0, 0]; const [x2, y2] = r.pts[i] ?? [0, 0];
        acc += Math.hypot(x2 - x1, y2 - y1);
        if (acc < 55) continue;
        acc = 0;
        const [sx, sy] = P(x2, y2, 6);
        if (sx < -30 || sx > w + 30 || sy < -30 || sy > h + 30) continue;
        const rad = Math.max(5, 10 * cam.scale);
        const g = ctx.createRadialGradient(sx, sy, 0, sx, sy, rad);
        g.addColorStop(0, "rgba(255,196,96,0.26)"); g.addColorStop(1, "rgba(255,196,96,0)");
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.arc(sx, sy, rad, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "#ffd98a";
        ctx.beginPath(); ctx.arc(sx, sy, Math.max(1.4, 2 * cam.scale), 0, Math.PI * 2); ctx.fill();
      }
    }
  }
  ctx.restore();
  ctx.globalAlpha = 1;
  // 真街道/航照圖磚（只載視窗，近不透明覆蓋底盤，避免錯位重影）
  if (tileBase) drawTileBase(ctx, w, h, cam, baseMode, Math.max(aerial, 0.94), onTileLoad, P);

  // ---- 立體物件（畫家排序）----
  type Drawable = { ry: number; draw: () => void };
  const drawables: Drawable[] = [];
  const aRad = (cam.yaw * Math.PI) / 180;
  const cosA = Math.cos(aRad), sinA = Math.sin(aRad);
  const ryOf = (x: number, y: number) => x * sinA + y * cosA;

  for (const b of BUILDINGS) {
    let cx = 0, cy = 0;
    for (const [x, y] of b.pts) { cx += x; cy += y; }
    cx /= b.pts.length; cy /= b.pts.length;
    const [scx, scy] = P(cx, cy);
    if (scx < -160 || scx > w + 160 || scy < -200 || scy > h + 160) continue;
    drawables.push({
      ry: ryOf(cx, cy),
      draw: () => {
        const alpha = baseMode === "island" ? 1 - aerial * 0.78 : 1;
        // 建物影子：方向/長短跟光照時鐘（清晨往西拉長、正午短、黃昏往東）
        if (cam.scale >= 0.45) {
          const ox = shadowDirX * b.h * shadowLen * cam.scale;
          const oy = shadowDirY * b.h * shadowLen * cam.scale;
          ctx.beginPath();
          b.pts.forEach(([x, y], i) => {
            const [sx, sy] = P(x, y);
            if (i === 0) ctx.moveTo(sx + ox, sy + oy); else ctx.lineTo(sx + ox, sy + oy);
          });
          ctx.closePath();
          ctx.fillStyle = `rgba(24,28,48,${shadowAlpha * alpha})`;
          ctx.fill();
        }
        // signed area 判繞向
        let area = 0;
        for (let i = 0; i < b.pts.length; i++) {
          const [x1, y1] = b.pts[i] ?? [0, 0]; const [x2, y2] = b.pts[(i + 1) % b.pts.length] ?? [0, 0];
          area += x1 * y2 - x2 * y1;
        }
        const sgn = area > 0 ? 1 : -1;
        // 牆面（只畫朝向觀者）
        for (let i = 0; i < b.pts.length; i++) {
          const [x1, y1] = b.pts[i] ?? [0, 0]; const [x2, y2] = b.pts[(i + 1) % b.pts.length] ?? [0, 0];
          const dx = x2 - x1, dy = y2 - y1;
          const nx = sgn * dy, ny = sgn * -dx;
          const nry = nx * sinA + ny * cosA;
          if (nry > 0.02) continue;
          const nrx = nx * cosA - ny * sinA;
          const light = 0.62 + Math.max(0, -nry / (Math.hypot(nx, ny) || 1)) * 0.28 + (nrx > 0 ? 0.08 : 0);
          const [ax, ay] = P(x1, y1); const [bx, by] = P(x2, y2);
          const [ax2, ay2] = P(x1, y1, b.h); const [bx2, by2] = P(x2, y2, b.h);
          ctx.beginPath();
          ctx.moveTo(ax, ay); ctx.lineTo(bx, by); ctx.lineTo(bx2, by2); ctx.lineTo(ax2, ay2); ctx.closePath();
          ctx.fillStyle = shade(b.c, light * pal.bright * 0.92, alpha); ctx.fill();
          // 夜間窗光
          if (phase !== "day" && cam.scale > 0.75 && b.h > 7) {
            const floors = Math.min(6, Math.floor(b.h / 3.4));
            const cols = Math.min(5, Math.max(1, Math.floor(Math.hypot(dx, dy) / 5)));
            ctx.fillStyle = "rgba(255,214,120,0.9)";
            for (let f = 0; f < floors; f++) for (let cix = 0; cix < cols; cix++) {
              if (hash(i * 91 + f * 17 + cix * 7 + Math.round(cx)) < 0.45) continue;
              const t = (cix + 0.5) / cols, zz = 1.6 + f * 3.2;
              const [wx, wy] = P(x1 + dx * t, y1 + dy * t, zz);
              ctx.fillRect(wx - 1.3, wy - 1.8, 2.6, 3.6);
            }
          }
        }
        // 屋頂（航照取樣真色）
        ctx.beginPath();
        b.pts.forEach(([x, y], i) => { const [sx, sy] = P(x, y, b.h); if (i === 0) ctx.moveTo(sx, sy); else ctx.lineTo(sx, sy); });
        ctx.closePath();
        const roofPal: [number, number, number][] = [
          [232, 131, 107], [244, 197, 141], [168, 216, 185], [154, 197, 232],
          [240, 178, 195], [255, 225, 160], [190, 178, 232], [245, 240, 225],
        ];
        const rp = roofPal[Math.floor(hash(Math.round(cx * 3 + cy * 7)) * roofPal.length)] ?? roofPal[0]!;
        const roofC: [number, number, number] = [
          b.c[0] * 0.45 + rp[0] * 0.55, b.c[1] * 0.45 + rp[1] * 0.55, b.c[2] * 0.45 + rp[2] * 0.55,
        ];
        ctx.fillStyle = shade(roofC, pal.bright * 1.04, alpha); ctx.fill();
        ctx.strokeStyle = `rgba(60,45,30,${0.25 * alpha})`; ctx.lineWidth = 0.7; ctx.stroke();
      },
    });
  }

  for (const t of TREES) {
    const [sx, sy] = P(t.x, t.y);
    if (sx < -40 || sx > w + 40 || sy < -60 || sy > h + 40) continue;
    drawables.push({
      ry: ryOf(t.x, t.y),
      draw: () => {
        const s = Math.max(2.2, 5.2 * cam.scale) * t.s;
        ctx.globalAlpha = baseMode === "island" ? 1 - aerial * 0.7 : 1;
        ctx.strokeStyle = "#6b4a2c"; ctx.lineWidth = Math.max(1, s * 0.22);
        ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(sx, sy - s * 0.9); ctx.stroke();
        ctx.fillStyle = phase === "night" ? "#2f5d33" : "#4e9a4e";
        ctx.beginPath(); ctx.arc(sx, sy - s * 1.25, s * 0.72, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = phase === "night" ? "#3a7040" : "#65b765";
        ctx.beginPath(); ctx.arc(sx - s * 0.3, sy - s * 1.5, s * 0.45, 0, Math.PI * 2); ctx.fill();
        ctx.globalAlpha = 1;
      },
    });
  }

  // 湯屋（手寫精模，坐鎮夜市廣場）
  drawables.push({ ry: ryOf(BATHHOUSE_POS[0], BATHHOUSE_POS[1]), draw: () => drawBathhouse(ctx, cam, w, h, phase, aerial) });
  // 七門門樓
  const doorHits: DoorHit[] = [];
  const doorLabels: { x: number; y: number; door: DoorDef }[] = [];
  for (const door of DOORS) {
    drawables.push({
      ry: ryOf(door.pos[0], door.pos[1]),
      draw: () => {
        const hit = drawGate(ctx, cam, w, h, door, phase);
        doorHits.push(hit);
        const [lx, ly] = P(door.pos[0], door.pos[1], (door.key === "life" ? 21 : 17) + 5);
        doorLabels.push({ x: lx, y: ly, door });
      },
    });
  }

  drawables.sort((m, n) => n.ry - m.ry);
  for (const d of drawables) d.draw();

  // 日夜罩 + 燈籠光
  if (pal.overlay !== "rgba(0,0,0,0)") { ctx.fillStyle = pal.overlay; ctx.fillRect(0, 0, w, h); }
  if (isDaylight && sunElev < 0.55) {
    // 清晨/黃昏暖光從太陽那一側漫進來
    const fromLeft = sunT < 0.5;
    const warm = ctx.createLinearGradient(fromLeft ? 0 : w, 0, fromLeft ? w : 0, h * 0.7);
    warm.addColorStop(0, `rgba(255,166,88,${0.16 * (1 - sunElev)})`);
    warm.addColorStop(1, "rgba(255,166,88,0)");
    ctx.fillStyle = warm; ctx.fillRect(0, 0, w, h);
  }
  if (phase !== "day") {
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    const lanternPts: [number, number][] = [];
    for (const m of MARKETS) for (const [x, y] of m.pts) lanternPts.push([x, y]);
    lanternPts.push(BATHHOUSE_POS, ...DOORS.map((d) => d.pos));
    for (const [x, y] of lanternPts) {
      const [sx, sy] = P(x, y, 7);
      const r = Math.max(7, 16 * cam.scale);
      const g = ctx.createRadialGradient(sx, sy, 0, sx, sy, r);
      g.addColorStop(0, "rgba(255,170,70,0.16)"); g.addColorStop(1, "rgba(255,170,70,0)");
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(sx, sy, r, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }

  // ---- 標籤清屏規則（UI/UX：場景是主角，標籤是配角）----
  // 遠看（上帝視角全島）：零聚合泡、零門牌、零招牌、零路名，只剩場景本體。
  // 拉近街道才浮出少量標籤，且全部進同一張避碰表：門牌先佔位、招牌讓門牌、
  // 路名最後，彼此不重疊、不常駐（縮回去就消失）。markercluster 的聚合邏輯
  // 只用來挑「代表店家」，不再畫計數泡散布螢幕。
  const signHits: SignHit[] = [];
  const clusterHits: ClusterHit[] = [];
  ctx.textAlign = "center"; ctx.textBaseline = "middle";
  type Rect = { x: number; y: number; w: number; h: number };
  const placed: Rect[] = [];
  const clash = (r: Rect, pad = 7) => placed.some((q) =>
    r.x < q.x + q.w + pad && r.x + r.w + pad > q.x &&
    r.y < q.y + q.h + pad && r.y + r.h + pad > q.y);
  // 門牌：拉近才出現，小牌半透明
  if (cam.scale >= 1.08) {
    for (const { x, y, door } of doorLabels) {
      if (x < 30 || x > w - 30 || y < 18 || y > h - 18) continue;
      ctx.font = `800 11px "PingFang TC","Microsoft JhengHei",sans-serif`;
      const tw = ctx.measureText(door.name).width + 12;
      const rect = { x: x - tw / 2, y: y - 9, w: tw, h: 18 };
      if (clash(rect, 10)) continue;
      placed.push(rect);
      ctx.globalAlpha = 0.86;
      ctx.fillStyle = "rgba(20,24,40,0.84)";
      roundRect(ctx, rect.x, rect.y, tw, 18, 8); ctx.fill();
      ctx.strokeStyle = door.color; ctx.lineWidth = 1.5; ctx.stroke();
      ctx.fillStyle = "#fff3d6"; ctx.fillText(door.name, x, y + 0.5);
      ctx.globalAlpha = 1;
    }
  }
  // 真招牌：街道距離才浮出，限量 + 避碰
  if (cam.scale >= 1.18) {
    const maxSigns = cam.scale > 2 ? 14 : 10;
    const minPri = cam.scale > 1.8 ? 40 : 55;
    const visiblePois = POIS
      .map((poi) => ({ poi, pri: poiPriority(poi), at: P(poi.x, poi.y, 9) }))
      .filter(({ pri, at }) => pri >= minPri && at[0] > 34 && at[0] < w - 34 && at[1] > 26 && at[1] < h - 20)
      .sort((m, n) => n.pri - m.pri);
    for (const { poi, at } of visiblePois) {
      if (signHits.length >= maxSigns) break;
      const [sx, sy] = at;
      const label = poi.n.length > 9 ? poi.n.slice(0, 9) : poi.n;
      ctx.font = `600 10.5px "PingFang TC","Microsoft JhengHei",sans-serif`;
      const tw = ctx.measureText(label).width + 12;
      const rect = { x: sx - tw / 2, y: sy - 8, w: tw, h: 16 };
      if (clash(rect)) continue;
      placed.push(rect);
      ctx.globalAlpha = 0.9;
      ctx.strokeStyle = "rgba(70,50,30,0.5)"; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(sx, sy + 8); ctx.lineTo(sx, sy + 8 + Math.max(4, 8 * cam.scale)); ctx.stroke();
      ctx.fillStyle = phase === "night" ? "rgba(26,24,40,0.88)" : "rgba(255,246,224,0.92)";
      ctx.strokeStyle = signColor(poi.k); ctx.lineWidth = 1.3;
      roundRect(ctx, rect.x, rect.y, tw, 16, 6); ctx.fill(); ctx.stroke();
      ctx.fillStyle = phase === "night" ? "#ffe9c4" : "#3a2c1c";
      ctx.fillText(label, sx, sy + 0.5);
      ctx.globalAlpha = 1;
      signHits.push({ x: rect.x, y: rect.y, w: tw, h: 16, poi });
    }
  }
  // 路名：貼近街道才出現，少量且避碰
  if (cam.scale >= 1.55) {
    ctx.font = `600 10px "PingFang TC","Microsoft JhengHei",sans-serif`;
    const seen = new Set<string>();
    let roadLabels = 0;
    for (const r of ROADS) {
      if (roadLabels >= 4) break;
      if (!r.n || r.w < 8 || seen.has(r.n)) continue;
      const mid = r.pts[Math.floor(r.pts.length / 2)] ?? [0, 0];
      const [sx, sy] = P(mid[0], mid[1]);
      if (sx < 44 || sx > w - 44 || sy < 30 || sy > h - 30) continue;
      const tw = ctx.measureText(r.n).width + 10;
      const rect = { x: sx - tw / 2, y: sy - 7.5, w: tw, h: 15 };
      if (clash(rect, 12)) continue;
      seen.add(r.n); placed.push(rect); roadLabels++;
      ctx.globalAlpha = 0.78;
      ctx.fillStyle = phase === "night" ? "rgba(20,26,44,0.7)" : "rgba(255,250,238,0.76)";
      roundRect(ctx, rect.x, rect.y, tw, 15, 8); ctx.fill();
      ctx.fillStyle = phase === "night" ? "#cfe4ff" : "#5a4a33";
      ctx.fillText(r.n, sx, sy + 0.5);
      ctx.globalAlpha = 1;
    }
  }
  return { signs: signHits, doors: doorHits, clusters: clusterHits };
}

export function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawBathhouse(ctx: CanvasRenderingContext2D, cam: Camera, w: number, h: number, phase: Phase, aerial: number) {
  const [bx, by] = BATHHOUSE_POS;
  const P = (x: number, y: number, z = 0) => project(x, y, z, cam, w, h);
  const alpha = 1 - aerial * 0.6;
  ctx.globalAlpha = alpha;
  const rot = -0.21; // 與夜市街廓同向
  const local = (lx: number, ly: number): [number, number] => [
    bx + lx * Math.cos(rot) - ly * Math.sin(rot),
    by + lx * Math.sin(rot) + ly * Math.cos(rot),
  ];
  const box = (hw: number, hd: number, z0: number, z1: number, wall: string, roof: string) => {
    const corners: [number, number][] = [[-hw, -hd], [hw, -hd], [hw, hd], [-hw, hd]].map(([lx = 0, ly = 0]) => local(lx, ly));
    // 前兩面牆（南、東側以螢幕 y 較大者）
    const faces: [number, number][] = [[0, 1], [1, 2], [2, 3], [3, 0]];
    const drawn = faces.map(([i, j]) => {
      const c1 = corners[i] ?? [0, 0], c2 = corners[j] ?? [0, 0];
      const [, sy1] = P(c1[0], c1[1]); const [, sy2] = P(c2[0], c2[1]);
      return { i, j, sy: (sy1 + sy2) / 2 };
    }).sort((m, n) => m.sy - n.sy).slice(2);
    for (const f of drawn) {
      const c1 = corners[f.i] ?? [0, 0], c2 = corners[f.j] ?? [0, 0];
      const [ax, ay] = P(c1[0], c1[1], z0); const [bx2, by2] = P(c2[0], c2[1], z0);
      const [ax2, ay2] = P(c1[0], c1[1], z1); const [bx3, by3] = P(c2[0], c2[1], z1);
      ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx2, by2); ctx.lineTo(bx3, by3); ctx.lineTo(ax2, ay2); ctx.closePath();
      ctx.fillStyle = wall; ctx.fill();
      ctx.strokeStyle = "rgba(90,50,30,0.35)"; ctx.lineWidth = 1; ctx.stroke();
    }
    // 屋簷（外擴）
    const eave: [number, number][] = [[-hw - 4, -hd - 4], [hw + 4, -hd - 4], [hw + 4, hd + 4], [-hw - 4, hd + 4]].map(([lx = 0, ly = 0]) => local(lx, ly));
    ctx.beginPath();
    eave.forEach(([x, y], i) => { const [sx, sy] = P(x, y, z1); if (i === 0) ctx.moveTo(sx, sy); else ctx.lineTo(sx, sy); });
    ctx.closePath(); ctx.fillStyle = roof; ctx.fill();
    ctx.strokeStyle = "rgba(70,30,20,0.5)"; ctx.stroke();
  };
  const wall = phase === "night" ? "#e8d3ae" : "#f7ead0";
  box(34, 24, 0, 13, wall, "#b83a2a");
  if (phase !== "day") {
    // 城堡黃昏燈光：湯屋正面暖窗一格一格亮，不用大光暈糊成一片
    ctx.fillStyle = "rgba(255,205,110,0.95)";
    for (let row = 0; row < 3; row++) for (let col = 0; col < 7; col++) {
      const pt = local(-24 + col * 8, -24.6);
      const [wx, wy] = P(pt[0], pt[1], 3.4 + row * 3.6);
      const ww = Math.max(2.2, 3.4 * cam.scale), wh = Math.max(3, 4.6 * cam.scale);
      ctx.fillRect(wx - ww / 2, wy - wh / 2, ww, wh);
    }
  }
  box(26, 18, 13, 24, wall, "#c64533");
  box(17, 12, 24, 34, "#f3dfba", "#d64533");
  box(8, 7, 34, 43, "#f7ead0", "#8e2f22");
  // 塔尖
  const [tx, ty] = P(bx, by, 50);
  const [tx0, ty0] = P(bx, by, 43);
  ctx.strokeStyle = "#5a3423"; ctx.lineWidth = Math.max(1.6, 3 * cam.scale);
  ctx.beginPath(); ctx.moveTo(tx0, ty0); ctx.lineTo(tx, ty); ctx.stroke();
  ctx.fillStyle = "#ffb347";
  ctx.beginPath(); ctx.arc(tx, ty, Math.max(3, 5 * cam.scale), 0, Math.PI * 2); ctx.fill();
  // 紅橋（廣場前）
  const bridgeC = local(0, -34);
  const [brx, bry] = P(bridgeC[0], bridgeC[1], 0);
  const bw = 46 * cam.scale;
  ctx.strokeStyle = "#c0392b"; ctx.lineWidth = Math.max(2.5, 5 * cam.scale); ctx.lineCap = "round";
  ctx.beginPath(); ctx.moveTo(brx - bw / 2, bry); ctx.quadraticCurveTo(brx, bry - 16 * cam.scale, brx + bw / 2, bry); ctx.stroke();
  ctx.lineWidth = Math.max(1.2, 2 * cam.scale);
  ctx.beginPath(); ctx.moveTo(brx - bw / 2, bry - 7 * cam.scale); ctx.quadraticCurveTo(brx, bry - 22 * cam.scale, brx + bw / 2, bry - 7 * cam.scale); ctx.stroke();
  // 燈籠串 + 湯屋招牌（遠看不掛牌擋景，拉近才出現）
  const [sx, sy] = P(bx, by, 30);
  if (cam.scale >= 0.95) {
  ctx.font = `800 ${Math.max(11, Math.min(15, 16 * cam.scale))}px "PingFang TC","Microsoft JhengHei",sans-serif`;
  ctx.textAlign = "center"; ctx.textBaseline = "middle";
  const label = "湯 屋";
  const tw = ctx.measureText(label).width + 18;
  ctx.fillStyle = "rgba(90,26,18,0.94)";
  roundRect(ctx, sx - tw / 2, sy - 10, tw, 20, 7); ctx.fill();
  ctx.strokeStyle = "#ffb347"; ctx.lineWidth = 1.8; ctx.stroke();
  ctx.fillStyle = "#ffe9c4"; ctx.fillText(label, sx, sy + 1);
  }
  for (let i = -3; i <= 3; i++) {
    const lp = local(i * 10, -28);
    const [lx, ly] = P(lp[0], lp[1], 9);
    ctx.fillStyle = phase === "day" ? "#e2543e" : "#ffb347";
    ctx.beginPath(); ctx.ellipse(lx, ly, Math.max(2.4, 4 * cam.scale), Math.max(3, 5.2 * cam.scale), 0, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawGate(ctx: CanvasRenderingContext2D, cam: Camera, w: number, h: number, door: DoorDef, phase: Phase): DoorHit {
  const [gx, gy] = door.pos;
  const P = (x: number, y: number, z = 0) => project(x, y, z, cam, w, h);
  const big = door.key === "life";
  const hw = big ? 13 : 10, height = big ? 21 : 17;
  // 面向島心
  const ang = Math.atan2(-gy, -gx) + Math.PI / 2;
  const dir: [number, number] = [Math.cos(ang), Math.sin(ang)];
  const p1: [number, number] = [gx - dir[0] * hw, gy - dir[1] * hw];
  const p2: [number, number] = [gx + dir[0] * hw, gy + dir[1] * hw];
  const post = (p: [number, number]) => {
    const [ax, ay] = P(p[0], p[1], 0); const [bx, by] = P(p[0], p[1], height);
    ctx.strokeStyle = "#7a3b26"; ctx.lineWidth = Math.max(3, 6.5 * cam.scale); ctx.lineCap = "round";
    ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx, by); ctx.stroke();
    ctx.fillStyle = door.color;
    ctx.beginPath(); ctx.arc(bx, by, Math.max(2.6, 4.4 * cam.scale), 0, Math.PI * 2); ctx.fill();
  };
  // 門洞光幕
  const [g1x, g1y] = P(p1[0], p1[1], 0); const [g2x, g2y] = P(p2[0], p2[1], 0);
  const [g1tx, g1ty] = P(p1[0], p1[1], height - 2); const [g2tx, g2ty] = P(p2[0], p2[1], height - 2);
  ctx.beginPath(); ctx.moveTo(g1x, g1y); ctx.lineTo(g2x, g2y); ctx.lineTo(g2tx, g2ty); ctx.lineTo(g1tx, g1ty); ctx.closePath();
  ctx.fillStyle = door.color + (phase === "night" ? "55" : "33"); ctx.fill();
  post(p1); post(p2);
  // 橫樑雙層
  for (const [z, ext] of [[height, 4], [height - 4.5, 1.5]] as [number, number][]) {
    const q1: [number, number] = [gx - dir[0] * (hw + ext), gy - dir[1] * (hw + ext)];
    const q2: [number, number] = [gx + dir[0] * (hw + ext), gy + dir[1] * (hw + ext)];
    const [ax, ay] = P(q1[0], q1[1], z); const [bx, by] = P(q2[0], q2[1], z);
    ctx.strokeStyle = "#8e2f22"; ctx.lineWidth = Math.max(3, 6 * cam.scale); ctx.lineCap = "round";
    ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx, by); ctx.stroke();
  }
  // 門牌由 renderStatic 置頂單一繪製，這裡不重複畫（避免雙牌擋景）
  const [hx, hy] = P(gx, gy, height / 2);
  return { x: hx, y: hy, r: Math.max(30, hw * cam.scale * 1.5), door };
}

/** 點建物：回傳最上層命中的建物（屋頂多邊形） */
export function pickBuilding(sx: number, sy: number, cam: Camera, w: number, h: number): Building | null {
  let best: { b: Building; ry: number } | null = null;
  const aRad = (cam.yaw * Math.PI) / 180;
  for (const b of BUILDINGS) {
    const roof = b.pts.map(([x, y]) => project(x, y, b.h, cam, w, h));
    let inside = false;
    for (let i = 0, j = roof.length - 1; i < roof.length; j = i++) {
      const [xi, yi] = roof[i] ?? [0, 0]; const [xj, yj] = roof[j] ?? [0, 0];
      if ((yi > sy) !== (yj > sy) && sx < ((xj - xi) * (sy - yi)) / (yj - yi) + xi) inside = !inside;
    }
    if (!inside) continue;
    let cx = 0, cy = 0;
    for (const [x, y] of b.pts) { cx += x; cy += y; }
    cx /= b.pts.length; cy /= b.pts.length;
    const ry = cx * Math.sin(aRad) + cy * Math.cos(aRad);
    if (!best || ry < best.ry) best = { b, ry };
  }
  return best?.b ?? null;
}

// ---------------- 居民生活（沿真道路走動）----------------
export interface Agent {
  id: string; name: string; kind: "leopard" | "dragon" | "aqing" | "resident";
  x: number; y: number; path: [number, number][]; seg: number; t: number;
  speed: number; pause: number; color: string; hat: string; phase: number; dir: number;
}
const WALK_ROADS = ROADS.filter((r) => r.w >= 5 && r.pts.length >= 2);
/** 找離 (x,y) 最近的真道路頂點，回傳沿該道路走的路線（從最近頂點往較長一端） */
function roadPathFrom(x: number, y: number, seed: number): [number, number][] {
  let bestRoad: (typeof WALK_ROADS)[number] | null = null;
  let bestIdx = 0; let bestD = Infinity;
  for (const r of WALK_ROADS) {
    for (let i = 0; i < r.pts.length; i++) {
      const pt = r.pts[i] ?? [0, 0];
      if (!pointInPoly(pt[0], pt[1], ISLAND_POLY)) continue;
      const d = Math.hypot(pt[0] - x, pt[1] - y);
      if (d < bestD) { bestD = d; bestRoad = r; bestIdx = i; }
    }
  }
  if (!bestRoad) return [[x, y]];
  const forward = bestRoad.pts.slice(bestIdx);
  const backward = bestRoad.pts.slice(0, bestIdx + 1).reverse();
  // 往較長的一端走；兩端差不多長時以 seed 決定，避免全員同向
  const pickForward = forward.length > backward.length + 2
    || (Math.abs(forward.length - backward.length) <= 2 && hash(seed) > 0.5);
  const raw = pickForward ? forward : backward;
  // 路線在島緣截斷，居民永遠不走進海裡
  const path: [number, number][] = [];
  for (const pt of raw) {
    if (!pointInPoly(pt[0], pt[1], ISLAND_POLY)) break;
    path.push(pt);
  }
  return path.length >= 2 ? path : [path[0] ?? [x, y]];
}
export function createAgents(): Agent[] {
  const mk = (id: string, name: string, kind: Agent["kind"], pos: [number, number], color: string, hat: string, speed: number, seed: number): Agent => {
    // 出生就站在真道路上，路線沿道路走
    const path = roadPathFrom(pos[0], pos[1], seed);
    const start = path[0] ?? pos;
    return {
      id, name, kind, x: start[0], y: start[1], path,
      seg: 0, t: 0, speed, pause: 0, color, hat, phase: hash(seed) * 6.28, dir: 1,
    };
  };
  return [
    mk("leopard", "豹哥", "leopard", ll(23.9726, 121.6116), "#3b2358", "", 13, 11),
    mk("dragon", "薪薪", "dragon", ll(23.9733, 121.6108), "#ffd93d", "", 11, 23),
    mk("aqing", "阿晴", "aqing", ll(23.9729, 121.6122), "#ff8a3d", "", 9, 37),
    mk("r1", "阿嬤", "resident", ll(23.9759, 121.6060), "#c65d8f", "#f2e3c6", 6, 41),
    mk("r2", "小宇", "resident", ll(23.9765, 121.6109), "#4da3ff", "#223", 10, 53),
    mk("r3", "美玲", "resident", ll(23.9745, 121.6063), "#7ed957", "", 8, 67),
    mk("r4", "阿伯", "resident", ll(23.9778, 121.6140), "#8a7a5c", "#5a4a33", 6, 71),
    mk("r5", "小芬", "resident", ll(23.9735, 121.6060), "#ff6b9d", "", 9, 83),
    mk("r6", "阿哲", "resident", ll(23.9770, 121.6106), "#2ec4b6", "#fff", 10, 97),
    mk("r7", "玉蘭", "resident", ll(23.9731, 121.6135), "#b388ff", "", 7, 103),
    mk("r8", "阿凱", "resident", ll(23.9752, 121.6120), "#e2543e", "#223", 11, 113),
  ];
}
export function stepAgents(agents: Agent[], dt: number, now: number) {
  for (const ag of agents) {
    if (ag.pause > 0) { ag.pause -= dt; continue; }
    const target = ag.path[ag.seg + 1];
    if (!target) {
      // 走到路尾：接最近的真道路繼續走；接不上就沿原路折返，永遠在路上、不瞬移
      const next = roadPathFrom(ag.x, ag.y, Math.floor(now / 1000) + ag.id.length * 17);
      const head = next[0];
      ag.path = head && Math.hypot(head[0] - ag.x, head[1] - ag.y) < 46 && next.length >= 3
        ? next
        : [...ag.path].reverse();
      ag.seg = 0; ag.pause = 1 + hash(now + ag.phase) * 3;
      continue;
    }
    if (!pointInPoly(target[0], target[1], ISLAND_POLY)) {
      ag.path = [...ag.path].reverse(); ag.seg = 0; ag.pause = 1.2; continue;
    }
    const dx = target[0] - ag.x, dy = target[1] - ag.y;
    const dist = Math.hypot(dx, dy);
    const step = ag.speed * dt;
    if (dist <= step) { ag.x = target[0]; ag.y = target[1]; ag.seg++; }
    else { ag.x += (dx / dist) * step; ag.y += (dy / dist) * step; ag.dir = dx >= 0 ? 1 : -1; }
  }
}

export interface Car { road: (typeof ROADS)[number]; seg: number; t: number; speed: number; color: string; dir: 1 | -1 }
export function createCars(): Car[] {
  const big = ROADS.filter((r) => r.w >= 6 && r.pts.filter(([x, y]) => pointInPoly(x, y, ISLAND_POLY)).length >= 3);
  const colors = ["#e2543e", "#f2f2f2", "#4da3ff", "#ffd93d", "#9aa5ad", "#2ec4b6"];
  return Array.from({ length: 12 }, (_, i) => {
    const road = big[Math.floor(hash(i * 41 + 3) * big.length) % big.length] ?? big[0];
    return { road: road as (typeof ROADS)[number], seg: Math.floor(hash(i * 7) * 2), t: hash(i * 13), speed: 26 + hash(i * 19) * 14, color: colors[i % colors.length] ?? "#fff", dir: 1 as const };
  }).filter((c) => c.road);
}
export function carPos(car: Car, dt: number): [number, number, number] {
  // 沿真道路 polyline 行駛，路尾掉頭往返，不瞬移、不切西瓜
  car.t += dt;
  let guard = 0;
  while (guard++ < 8) {
    const a = car.road.pts[car.seg];
    const b = car.road.pts[car.seg + car.dir];
    if (!a || !b || !pointInPoly(b[0], b[1], ISLAND_POLY)) {
      car.dir = car.dir === 1 ? -1 : 1;
      car.seg = Math.max(0, Math.min(car.road.pts.length - 1, car.seg + car.dir));
      car.t = 0;
      continue;
    }
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const cur = car.t * car.speed;
    if (cur >= len) {
      car.seg += car.dir;
      car.t = len > 0 ? (cur - len) / car.speed : 0;
      if (car.seg <= 0 || car.seg >= car.road.pts.length - 1) {
        car.dir = car.dir === 1 ? -1 : 1;
        car.seg = Math.max(0, Math.min(car.road.pts.length - 1, car.seg));
      }
      continue;
    }
    const f = len === 0 ? 0 : cur / len;
    return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, Math.atan2(b[0] - a[0], b[1] - a[1])];
  }
  const end = car.road.pts[car.seg] ?? [0, 0];
  return [end[0], end[1], 0];
}

/** 救援車路線：沿離目標最近的真道路接近，回傳道路頂點序列（起點在路上） */
export function rescueRoadPath(wx: number, wy: number): [number, number][] {
  let bestRoad: (typeof WALK_ROADS)[number] | null = null;
  let bestIdx = 0; let bestD = Infinity;
  for (const r of WALK_ROADS) {
    for (let i = 0; i < r.pts.length; i++) {
      const pt = r.pts[i] ?? [0, 0];
      const d = Math.hypot(pt[0] - wx, pt[1] - wy);
      if (d < bestD) { bestD = d; bestRoad = r; bestIdx = i; }
    }
  }
  if (!bestRoad) return [[wx, wy]];
  // 從路的一端沿路開到離目標最近的頂點（至少經過 6 個頂點才有行駛感）
  const fromStart = bestRoad.pts.slice(0, bestIdx + 1);
  const fromEnd = bestRoad.pts.slice(bestIdx).reverse();
  const path = fromStart.length >= 6 ? fromStart
    : fromEnd.length >= 6 ? fromEnd
    : (fromStart.length >= fromEnd.length ? fromStart : fromEnd);
  return path.length >= 2 ? path : [path[0] ?? [wx, wy], [wx, wy]];
}

// ---------------- 角色繪製 ----------------
export interface CharHit { x: number; y: number; r: number; agent: Agent }
export function drawAgents(
  ctx: CanvasRenderingContext2D, cam: Camera, w: number, h: number,
  agents: Agent[], t: number, outfits: string[], speakerId: string | null, speech: string,
  speechAlpha = 1,
): CharHit[] {
  const aRad = (cam.yaw * Math.PI) / 180;
  const sorted = [...agents].sort((m, n) => (n.x * Math.sin(aRad) + n.y * Math.cos(aRad)) - (m.x * Math.sin(aRad) + m.y * Math.cos(aRad)));
  const hits: CharHit[] = [];
  for (const ag of sorted) {
    const [sx, sy] = project(ag.x, ag.y, 0, cam, w, h);
    if (sx < -60 || sx > w + 60 || sy < -80 || sy > h + 60) continue;
    // 微縮比例：角色跟建物同尺度，遠看是島上小人不是巨人
    const human = ag.kind === "aqing" || ag.kind === "resident";
    const s = Math.max(0.2, Math.min(1.25, cam.scale * 0.66)) * (human ? 0.74 : 1.14);
    const moving = ag.pause <= 0;
    const bob = moving ? Math.abs(Math.sin(t * 7 + ag.phase)) * 3.2 * s : Math.sin(t * 1.8 + ag.phase) * 1.1 * s;
    // 影子
    ctx.fillStyle = "rgba(30,25,15,0.28)";
    ctx.beginPath(); ctx.ellipse(sx, sy + 2, 13 * s, 4.6 * s, 0, 0, Math.PI * 2); ctx.fill();
    ctx.save();
    ctx.translate(sx, sy - bob);
    ctx.scale(ag.dir * s, s);
    if (ag.kind === "leopard") drawLeopard(ctx, t, outfits);
    else if (ag.kind === "dragon") drawDragon(ctx, t, outfits);
    else {
      const persona = npcPersona(ag.id);
      if (persona) drawHumanNpc(ctx, persona, t, {
        walking: moving, waving: !moving || speakerId === ag.id,
        speaking: speakerId === ag.id && Boolean(speech), phase: ag.phase,
      });
    }
    ctx.restore();
    // 名牌不常駐：只有被點到說話、且拉近街道時才短暫出現小名牌
    if (speakerId === ag.id && !speech && cam.scale >= 0.8) {
      ctx.font = `700 10px "PingFang TC","Microsoft JhengHei",sans-serif`;
      ctx.textAlign = "center"; ctx.textBaseline = "middle";
      const tw = ctx.measureText(ag.name).width + 10;
      const ny = Math.max(20, sy - bob - (human ? 104 : 52) * s);
      const nx = Math.max(tw / 2 + 6, Math.min(w - tw / 2 - 6, sx));
      ctx.globalAlpha = 0.85;
      ctx.fillStyle = "rgba(16,20,36,0.8)";
      roundRect(ctx, nx - tw / 2, ny - 8, tw, 16, 8); ctx.fill();
      ctx.fillStyle = "#ffe9c4"; ctx.fillText(ag.name, nx, ny + 0.5);
      ctx.globalAlpha = 1;
    }
    if (speakerId === ag.id && speech && speechAlpha > 0.02) {
      ctx.save(); ctx.globalAlpha = speechAlpha;
      ctx.font = `600 11.5px "PingFang TC","Microsoft JhengHei",sans-serif`;
      const tw = Math.min(196, ctx.measureText(speech).width + 18);
      const bx = Math.max(tw / 2 + 8, Math.min(w - tw / 2 - 8, sx));
      const by = Math.max(30, sy - bob - (human ? 126 : 78) * s);
      ctx.fillStyle = "rgba(255,250,238,0.96)";
      if (ag.kind === "resident") {
        // 思考泡泡：雲朵輪廓 + 兩顆小圓點連到頭頂
        const r = 13;
        ctx.beginPath();
        ctx.arc(bx - tw / 2 + r, by, r, Math.PI * 0.5, Math.PI * 1.5);
        ctx.arc(bx - tw / 4, by - r + 3, r * 0.82, Math.PI, Math.PI * 1.9);
        ctx.arc(bx + tw / 4, by - r + 3, r * 0.82, Math.PI * 1.1, Math.PI * 2);
        ctx.arc(bx + tw / 2 - r, by, r, Math.PI * 1.5, Math.PI * 0.5);
        ctx.closePath(); ctx.fill();
        ctx.beginPath(); ctx.arc(bx - 4, by + 19, 4.2, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.arc(bx - 8, by + 27, 2.6, 0, Math.PI * 2); ctx.fill();
      } else {
        // 對話泡泡：圓角矩形 + 尾巴
        roundRect(ctx, bx - tw / 2, by - 13, tw, 26, 10); ctx.fill();
        ctx.beginPath(); ctx.moveTo(bx - 5, by + 12); ctx.lineTo(bx + 5, by + 12); ctx.lineTo(bx, by + 19); ctx.closePath(); ctx.fill();
      }
      ctx.fillStyle = "#3a2c1c"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.fillText(speech, bx, by + 0.5, tw - 12);
      ctx.restore();
    }
    hits.push({ x: sx, y: sy - (human ? 44 : 24) * s, r: Math.max(23, 34 * s), agent: ag });
  }
  return hits;
}

function drawLeopard(ctx: CanvasRenderingContext2D, t: number, outfits: string[]) {
  // 豹哥：深紫黑雲豹、大塊雲斑、金眼、青領巾、護目鏡推額頭
  const wag = Math.sin(t * 3.2) * 4;
  ctx.strokeStyle = "#2c1a45"; ctx.lineWidth = 5; ctx.lineCap = "round";
  ctx.beginPath(); ctx.moveTo(-11, -14); ctx.quadraticCurveTo(-24, -10 + wag, -26, -24 + wag); ctx.stroke();
  // 腿
  ctx.fillStyle = "#33204f";
  roundRect(ctx, -9, -14, 7, 14, 3); ctx.fill();
  roundRect(ctx, 3, -14, 7, 14, 3); ctx.fill();
  // 身體
  ctx.fillStyle = "#3b2358";
  ctx.beginPath(); ctx.ellipse(0, -24, 14, 15, 0, 0, Math.PI * 2); ctx.fill();
  // 雲斑 + 紫光皺紋
  ctx.fillStyle = "#241338";
  for (const [x, y, r] of [[-7, -30, 4.5], [6, -20, 5], [-3, -16, 3.6], [8, -32, 3.4]] as [number, number, number][]) {
    ctx.beginPath(); ctx.ellipse(x, y, r, r * 0.72, 0.4, 0, Math.PI * 2); ctx.fill();
  }
  ctx.strokeStyle = "rgba(178,120,255,0.75)"; ctx.lineWidth = 1.3;
  ctx.beginPath(); ctx.moveTo(-10, -26); ctx.quadraticCurveTo(-4, -23, 2, -27); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(-6, -18); ctx.quadraticCurveTo(0, -15, 7, -19); ctx.stroke();
  // 披風（換裝）
  if (outfits.includes("leopard-cape")) {
    ctx.fillStyle = "rgba(120,60,200,0.85)";
    ctx.beginPath(); ctx.moveTo(-12, -36); ctx.quadraticCurveTo(-26, -18, -18, -2); ctx.lineTo(-6, -8); ctx.quadraticCurveTo(-12, -22, -8, -34); ctx.closePath(); ctx.fill();
  }
  // 手臂抱胸裝酷
  ctx.strokeStyle = "#33204f"; ctx.lineWidth = 6;
  ctx.beginPath(); ctx.moveTo(-12, -30); ctx.lineTo(8, -22); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(12, -30); ctx.lineTo(-8, -21); ctx.stroke();
  // 青領巾
  ctx.fillStyle = "#2ec4b6";
  ctx.beginPath(); ctx.ellipse(0, -38, 11, 5, 0, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.moveTo(7, -36); ctx.quadraticCurveTo(16 + wag * 0.5, -28, 13, -18); ctx.lineTo(7, -22); ctx.closePath(); ctx.fill();
  if (outfits.includes("leopard-bell")) {
    ctx.fillStyle = "#ffc93d"; ctx.beginPath(); ctx.arc(0, -34, 4, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#b8860b"; ctx.beginPath(); ctx.arc(0, -33, 1.4, 0, Math.PI * 2); ctx.fill();
  }
  // 頭
  ctx.fillStyle = "#3b2358";
  ctx.beginPath(); ctx.arc(0, -48, 13, 0, Math.PI * 2); ctx.fill();
  // 耳
  for (const ex of [-9, 9]) {
    ctx.beginPath(); ctx.arc(ex, -58, 5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#6b4a9e"; ctx.beginPath(); ctx.arc(ex, -58, 2.4, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#3b2358";
  }
  ctx.fillStyle = "#241338";
  ctx.beginPath(); ctx.ellipse(-8, -52, 3.6, 2.6, 0.4, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(9, -44, 3.2, 2.4, -0.3, 0, Math.PI * 2); ctx.fill();
  // 口鼻
  ctx.fillStyle = "#54387d";
  ctx.beginPath(); ctx.ellipse(2, -42, 7, 5, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#1c0f30";
  ctx.beginPath(); ctx.ellipse(4, -44.5, 2.6, 1.8, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = "#1c0f30"; ctx.lineWidth = 1.4;
  ctx.beginPath(); ctx.moveTo(4, -42.5); ctx.quadraticCurveTo(7, -40.5, 10, -41.5); ctx.stroke();
  // 金眼（半瞇裝酷）
  for (const ex of [-5, 6]) {
    ctx.fillStyle = "#ffc93d";
    ctx.beginPath(); ctx.ellipse(ex, -50, 3.4, 2.5, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#1c0f30";
    ctx.beginPath(); ctx.ellipse(ex + 0.6, -50, 1.2, 2.1, 0, 0, Math.PI * 2); ctx.fill();
  }
  // 護目鏡推額頭
  ctx.strokeStyle = "#22303c"; ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.moveTo(-12, -56); ctx.quadraticCurveTo(0, -62, 12, -56); ctx.stroke();
  ctx.fillStyle = "rgba(120,220,255,0.85)";
  roundRect(ctx, -11, -61, 9, 6, 3); ctx.fill();
  roundRect(ctx, 2, -61, 9, 6, 3); ctx.fill();
  if (outfits.includes("crown")) drawCrown(ctx, -66);
}

function drawDragon(ctx: CanvasRenderingContext2D, t: number, outfits: string[]) {
  // 薪薪：黃奶龍、藍牛仔外套、尖角墨鏡推頭頂、雙鼓棒
  const swing = Math.sin(t * 6) * 0.5;
  ctx.strokeStyle = "#e8b93d"; ctx.lineWidth = 5; ctx.lineCap = "round";
  ctx.beginPath(); ctx.moveTo(-12, -12); ctx.quadraticCurveTo(-24, -8, -25, -18 + Math.sin(t * 4) * 3); ctx.stroke();
  // 腳
  ctx.fillStyle = "#f5c542";
  ctx.beginPath(); ctx.ellipse(-7, -2, 6, 3.4, 0, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(8, -2, 6, 3.4, 0, 0, Math.PI * 2); ctx.fill();
  // 身體
  ctx.fillStyle = "#ffd93d";
  ctx.beginPath(); ctx.ellipse(0, -20, 15, 16, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#fff3c4";
  ctx.beginPath(); ctx.ellipse(1, -16, 9, 11, 0, 0, Math.PI * 2); ctx.fill();
  // 牛仔外套
  ctx.fillStyle = "#3d6db5";
  ctx.beginPath(); ctx.ellipse(-11, -22, 6.5, 12, 0.25, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(12, -22, 6.5, 12, -0.25, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = "#2c5288"; ctx.lineWidth = 1.4;
  ctx.beginPath(); ctx.moveTo(-13, -30); ctx.lineTo(-9, -14); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(14, -30); ctx.lineTo(10, -14); ctx.stroke();
  // 圍巾（換裝）
  if (outfits.includes("dragon-scarf")) {
    ctx.fillStyle = "#e2543e";
    ctx.beginPath(); ctx.ellipse(0, -34, 12, 5, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.moveTo(-9, -32); ctx.quadraticCurveTo(-17, -24, -14, -14); ctx.lineTo(-8, -18); ctx.closePath(); ctx.fill();
  }
  // 手臂 + 鼓棒
  for (const side of [-1, 1]) {
    const hx = side * 16, hy = -24 + side * swing * 5;
    ctx.strokeStyle = "#f5c542"; ctx.lineWidth = 5.5;
    ctx.beginPath(); ctx.moveTo(side * 12, -27); ctx.lineTo(hx, hy); ctx.stroke();
    ctx.save(); ctx.translate(hx, hy); ctx.rotate(side * (0.7 + swing * 0.6));
    ctx.strokeStyle = "#c98d4b"; ctx.lineWidth = 2.6;
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -13); ctx.stroke();
    ctx.fillStyle = "#e8b93d"; ctx.beginPath(); ctx.arc(0, -14, 3, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
  // 頭
  ctx.fillStyle = "#ffd93d";
  ctx.beginPath(); ctx.arc(0, -44, 14, 0, Math.PI * 2); ctx.fill();
  // 小角
  ctx.fillStyle = "#fff3c4";
  for (const hx of [-8, 8]) {
    ctx.beginPath(); ctx.moveTo(hx - 3, -54); ctx.lineTo(hx, -63); ctx.lineTo(hx + 3.4, -54); ctx.closePath(); ctx.fill();
  }
  // 夜市帽（換裝）
  if (outfits.includes("dragon-hat")) {
    ctx.fillStyle = "#ff8a3d";
    ctx.beginPath(); ctx.ellipse(0, -55, 13, 5, 0, Math.PI, Math.PI * 2); ctx.fill();
    ctx.fillRect(-15, -56, 30, 3.4);
    ctx.fillStyle = "#fff"; ctx.font = "800 7px sans-serif"; ctx.textAlign = "center";
    ctx.fillText("東大門", 0, -56.5);
  }
  // 口鼻 + 大笑
  ctx.fillStyle = "#ffe98a";
  ctx.beginPath(); ctx.ellipse(2, -38, 8.5, 6, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#8a5a2b";
  ctx.beginPath(); ctx.ellipse(-1, -40.5, 1.5, 1.1, 0, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(5, -40.5, 1.5, 1.1, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#7a3b26";
  ctx.beginPath(); ctx.ellipse(3, -35.5, 5, 3.4, 0, 0, Math.PI); ctx.fill();
  ctx.fillStyle = "#fff"; ctx.fillRect(-1.5, -35.8, 9, 2.2);
  // 眼睛彎彎笑
  ctx.strokeStyle = "#4a3510"; ctx.lineWidth = 2.2; ctx.lineCap = "round";
  ctx.beginPath(); ctx.arc(-6, -46, 3.4, Math.PI * 1.08, Math.PI * 1.92); ctx.stroke();
  ctx.beginPath(); ctx.arc(7, -46, 3.4, Math.PI * 1.08, Math.PI * 1.92); ctx.stroke();
  // 腮紅
  ctx.fillStyle = "rgba(255,140,120,0.65)";
  ctx.beginPath(); ctx.ellipse(-10, -41, 3.4, 2.2, 0, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(13, -41, 3.4, 2.2, 0, 0, Math.PI * 2); ctx.fill();
  // 尖角墨鏡推頭頂（實心黑）
  ctx.fillStyle = "#14181f";
  ctx.beginPath();
  ctx.moveTo(-14, -56); ctx.lineTo(-3, -60); ctx.lineTo(-2, -53); ctx.lineTo(-12, -51); ctx.closePath(); ctx.fill();
  ctx.beginPath();
  ctx.moveTo(3, -60); ctx.lineTo(15, -57); ctx.lineTo(12, -51); ctx.lineTo(2, -53); ctx.closePath(); ctx.fill();
  ctx.fillRect(-3, -58.5, 6, 2.6);
  if (outfits.includes("crown")) drawCrown(ctx, -68);
}

function drawCrown(ctx: CanvasRenderingContext2D, y: number) {
  ctx.fillStyle = "#ffc93d";
  ctx.beginPath();
  ctx.moveTo(-9, y); ctx.lineTo(-9, y - 7); ctx.lineTo(-4, y - 2); ctx.lineTo(0, y - 9);
  ctx.lineTo(4, y - 2); ctx.lineTo(9, y - 7); ctx.lineTo(9, y); ctx.closePath(); ctx.fill();
  ctx.fillStyle = "#e2543e"; ctx.beginPath(); ctx.arc(0, y - 3, 2, 0, Math.PI * 2); ctx.fill();
}

// 居民台詞（依時段）
export function speechFor(ag: Agent, hour: number, seed: number): string {
  const persona = npcPersona(ag.id);
  if (persona) {
    const idx = Math.floor(hash(seed + ag.phase) * persona.lines.length) % persona.lines.length;
    return persona.lines[idx] ?? persona.lines[0] ?? "";
  }
  void hour;
  return "師父，東大門今晚好熱鬧。";
}
export const DANMAKU_LINES = [
  "東大門今晚好熱鬧🏮", "豹哥巡邏中，帥", "薪薪敲鼓啦咚咚咚", "阿晴的搖飲最好喝",
  "廣場節慶一起推進！", "北濱的海風好舒服", "戴記扁食排隊中", "湯屋蒸氣裊裊",
  "師父來巡島啦", "今晚月亮好圓", "公正包子+1", "黎明紅茶半糖",
];

// ---- 物件互動：點樹、救援車到場（沙盒式世界後果）----
export function pickTree(sx: number, sy: number, cam: Camera, w: number, h: number): { x: number; y: number } | null {
  for (const t of TREES) {
    const [px, py] = project(t.x, t.y, 6, cam, w, h);
    if (Math.hypot(sx - px, sy - py) < 20) return { x: t.x, y: t.y };
  }
  return null;
}
export function drawRescueVehicle(ctx: CanvasRenderingContext2D, sx: number, sy: number, s: number, t: number) {
  const flash = Math.sin(t * 14) > 0;
  ctx.fillStyle = "rgba(30,25,15,0.3)";
  ctx.beginPath(); ctx.ellipse(sx, sy + 3 * s, 17 * s, 5 * s, 0, 0, Math.PI * 2); ctx.fill();
  // 車身
  ctx.fillStyle = "#f7f7f2";
  roundRect(ctx, sx - 18 * s, sy - 16 * s, 36 * s, 16 * s, 3 * s); ctx.fill();
  ctx.strokeStyle = "#c0392b"; ctx.lineWidth = 1.6 * s; ctx.stroke();
  ctx.fillStyle = "#e2543e"; ctx.fillRect(sx - 18 * s, sy - 7 * s, 36 * s, 3.4 * s);
  // 紅十字
  ctx.fillStyle = "#d64533";
  ctx.fillRect(sx - 2 * s, sy - 14.5 * s, 4 * s, 10 * s);
  ctx.fillRect(sx - 5 * s, sy - 11.5 * s, 10 * s, 4 * s);
  // 車窗
  ctx.fillStyle = "rgba(140,210,255,0.95)";
  roundRect(ctx, sx + 9 * s, sy - 14.5 * s, 7 * s, 6 * s, 1.6 * s); ctx.fill();
  // 警示燈
  ctx.fillStyle = flash ? "#ff3b30" : "#7a1f1a";
  ctx.beginPath(); ctx.arc(sx - 6 * s, sy - 18 * s, 3 * s, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = flash ? "#3a6bd8" : "#bcd6ff";
  ctx.beginPath(); ctx.arc(sx + 2 * s, sy - 18 * s, 3 * s, 0, Math.PI * 2); ctx.fill();
  if (flash) {
    ctx.fillStyle = "rgba(255,70,60,0.20)";
    ctx.beginPath(); ctx.arc(sx - 2 * s, sy - 14 * s, 26 * s, 0, Math.PI * 2); ctx.fill();
  }
  // 輪
  ctx.fillStyle = "#22303c";
  for (const wx of [-11, 11]) { ctx.beginPath(); ctx.arc(sx + wx * s, sy - 1 * s, 3.6 * s, 0, Math.PI * 2); ctx.fill(); }
}
export const RESIDENT_NEWS = [
  "阿晴搖飲攤新品上市，排隊人潮到紅橋",
  "豹哥巡邏夜市，撿到錢包已送警局",
  "薪薪在北濱敲鼓，海鷗跟著節奏飛",
  "重慶市場阿嬤的菜攤今天半價",
  "小宇考上機車駕照，騎車環島一圈",
  "美玲在花崗山運動公園晨跑破紀錄",
  "天公廟前天燈祈福，居民一起許願",
  "東大門共融公園親子日，笑聲不斷",
  "阿哲的腳踏車修好了，兩潭步道出發",
  "玉蘭在北濱天主堂辦小型音樂會",
  "湯屋蒸氣正旺，泡湯記得排隊",
  "公正包子新蒸籠出爐，香氣飄整條街",
];

// ---------------- 第一視角街道（真建物量體透視，免費自寫渲染）----------------
// 上帝視角是 isometric 微縮島；第一視角站在真馬路上：同一份 OSM 建物 footprint
// 擠出量體做透視投影，招牌/路燈/車輛/行人都在真位置，碰撞沿建物牆面不穿牆。
export interface PlayerView { x: number; y: number; heading: number; pitch: number }
export interface StreetCar { x: number; y: number; color: string; heading?: number }

const BUILDING_META = BUILDINGS.map((b) => {
  let cx = 0, cy = 0, minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  for (const [x, y] of b.pts) {
    cx += x; cy += y;
    minX = Math.min(minX, x); maxX = Math.max(maxX, x);
    minY = Math.min(minY, y); maxY = Math.max(maxY, y);
  }
  return { b, cx: cx / b.pts.length, cy: cy / b.pts.length, minX, maxX, minY, maxY };
});

function pointInPoly(x: number, y: number, poly: [number, number][]): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i] ?? [0, 0]; const [xj, yj] = poly[j] ?? [0, 0];
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}
function distToSeg(px: number, py: number, ax: number, ay: number, bx: number, by: number): number {
  const dx = bx - ax, dy = by - ay;
  const len2 = dx * dx + dy * dy || 1;
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / len2));
  return Math.hypot(px - (ax + dx * t), py - (ay + dy * t));
}
/** 第一視角站立判定：島內、且不在建物裡/貼牆（不穿牆，沿牆滑動由呼叫端分軸處理） */
export function canStand(x: number, y: number): boolean {
  if (!pointInPoly(x, y, ISLAND_POLY)) return false;
  // 湯屋量體不可穿（軸對齊近似 + 邊距）
  if (Math.abs(x - BATHHOUSE_POS[0]) < 19 && Math.abs(y - BATHHOUSE_POS[1]) < 14) return false;
  for (const m of BUILDING_META) {
    if (x < m.minX - 1 || x > m.maxX + 1 || y < m.minY - 1 || y > m.maxY + 1) continue;
    if (pointInPoly(x, y, m.b.pts)) return false;
    const pts = m.b.pts;
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i] ?? [0, 0]; const c = pts[(i + 1) % pts.length] ?? a;
      if (distToSeg(x, y, a[0], a[1], c[0], c[1]) < 0.75) return false;
    }
  }
  return true;
}
/** 切到第一視角時站到最近的真馬路上，朝向沿路方向 */
export function nearestRoadPoint(x: number, y: number): { x: number; y: number; heading: number; width: number } {
  let best = { x, y, heading: 0, width: 8 }; let bestD = Infinity;
  for (const r of ROADS) {
    if (r.w < 5) continue;
    for (let i = 0; i + 1 < r.pts.length; i++) {
      const a = r.pts[i] ?? [0, 0]; const c = r.pts[i + 1] ?? a;
      const dx = c[0] - a[0], dy = c[1] - a[1];
      const len2 = dx * dx + dy * dy || 1;
      const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / len2));
      const px = a[0] + dx * t, py = a[1] + dy * t;
      const d = Math.hypot(x - px, y - py);
      if (d < bestD) { bestD = d; best = { x: px, y: py, heading: Math.atan2(dx, dy), width: r.w }; }
    }
  }
  return best;
}

/** 全島真路網取樣出生點：每 36 公尺一個，附道路朝向與寬度 */
export function roadSpawnSpots(): { x: number; y: number; heading: number; width: number }[] {
  const out: { x: number; y: number; heading: number; width: number }[] = [];
  for (const r of ROADS) {
    if (r.w < 5) continue;
    let acc = 18;
    for (let i = 1; i < r.pts.length; i++) {
      const a = r.pts[i - 1] ?? [0, 0]; const c = r.pts[i] ?? a;
      const len = Math.hypot(c[0] - a[0], c[1] - a[1]);
      if (len < 1) continue;
      let travelled = 0;
      while (acc + (len - travelled) >= 36) {
        travelled += 36 - acc; acc = 0;
        const t = travelled / len;
        const x = a[0] + (c[0] - a[0]) * t, y = a[1] + (c[1] - a[1]) * t;
        if (pointInPoly(x, y, ISLAND_POLY)) out.push({ x, y, heading: Math.atan2(c[0] - a[0], c[1] - a[1]), width: r.w });
      }
      acc += len - travelled;
    }
  }
  return out;
}

// 路燈：沿主要真道路兩側 deterministic 佈點
const LAMPS: { x: number; y: number; ax: number; ay: number; heading: number }[] = (() => {
  const out: { x: number; y: number; ax: number; ay: number; heading: number }[] = [];
  for (const r of ROADS) {
    if (r.w < 5) continue;
    let acc = 14;
    for (let i = 1; i < r.pts.length; i++) {
      const a = r.pts[i - 1] ?? [0, 0]; const c = r.pts[i] ?? a;
      const len = Math.hypot(c[0] - a[0], c[1] - a[1]);
      if (len < 1) continue;
      // 沿路段等距佈燈（長路段也每 30 公尺一盞，不只在頂點）
      let travelled = 0;
      while (acc + (len - travelled) >= 30) {
        const step = 30 - acc;
        travelled += step;
        acc = 0;
        const t = travelled / len;
        const px = a[0] + (c[0] - a[0]) * t, py = a[1] + (c[1] - a[1]) * t;
        const side = out.length % 2 === 0 ? 1 : -1;
        const nx = (-(c[1] - a[1]) / len) * side * (r.w / 2 + 1.6);
        const ny = ((c[0] - a[0]) / len) * side * (r.w / 2 + 1.6);
        const x = px + nx, y = py + ny;
        const nl = Math.hypot(nx, ny) || 1;
        if (pointInPoly(x, y, ISLAND_POLY)) {
          out.push({ x, y, ax: x - (nx / nl) * 2.4, ay: y - (ny / nl) * 2.4, heading: Math.atan2(c[0] - a[0], c[1] - a[1]) });
        }
      }
      acc += len - travelled;
    }
  }
  return out.slice(0, 900);
})();

interface CamPt { x: number; z: number; hh: number }
export function renderStreet(
  ctx: CanvasRenderingContext2D, w: number, h: number,
  player: PlayerView, phase: Phase,
  agents: Agent[], cars: StreetCar[], t: number,
) {
  const pal = PALETTES[phase];
  const eye = 1.65;
  // 長焦一點：街道兩側建物填滿畫面，不像站在空曠廣場
  const f = Math.max(340, Math.min(780, w * 0.98));
  const horizon = h * 0.5 + player.pitch;
  const sinH = Math.sin(player.heading), cosH = Math.cos(player.heading);
  const toCam = (wx: number, wy: number, hh: number): CamPt => {
    const dx = wx - player.x, dy = wy - player.y;
    return { x: dx * cosH - dy * sinH, z: dx * sinH + dy * cosH, hh };
  };
  const proj = (p: CamPt): [number, number] => [
    w / 2 + (p.x / p.z) * f,
    horizon - ((p.hh - eye) / p.z) * f,
  ];
  const clipNear = (pts: CamPt[]): CamPt[] => {
    const NEAR = 1.1;
    const out: CamPt[] = [];
    for (let i = 0; i < pts.length; i++) {
      const cur = pts[i] ?? { x: 0, z: NEAR, hh: 0 };
      const prev = pts[(i + pts.length - 1) % pts.length] ?? cur;
      const curIn = cur.z >= NEAR, prevIn = prev.z >= NEAR;
      if (curIn !== prevIn) {
        const k = (NEAR - prev.z) / ((cur.z - prev.z) || 1);
        out.push({ x: prev.x + (cur.x - prev.x) * k, z: NEAR, hh: prev.hh + (cur.hh - prev.hh) * k });
      }
      if (curIn) out.push(cur);
    }
    return out;
  };
  const fillPoly = (pts: CamPt[], color: string) => {
    const clipped = clipNear(pts);
    if (clipped.length < 3) return;
    ctx.beginPath();
    clipped.forEach((p, i) => {
      const [sx, sy] = proj(p);
      if (i === 0) ctx.moveTo(sx, sy); else ctx.lineTo(sx, sy);
    });
    ctx.closePath(); ctx.fillStyle = color; ctx.fill();
  };
  const groundPoly = (poly: [number, number][], color: string) =>
    fillPoly(poly.map(([x, y]) => toCam(x, y, 0)), color);

  // 天空
  const sky = ctx.createLinearGradient(0, 0, 0, horizon);
  if (phase === "day") { sky.addColorStop(0, "#5db9dd"); sky.addColorStop(1, "#cfeef5"); }
  else if (phase === "dusk") { sky.addColorStop(0, "#7a5a8e"); sky.addColorStop(0.7, "#e88a5a"); sky.addColorStop(1, "#ffd9a0"); }
  else { sky.addColorStop(0, "#081426"); sky.addColorStop(1, "#16324e"); }
  ctx.fillStyle = sky; ctx.fillRect(0, 0, w, Math.max(0, horizon));
  // 星 / 雲 / 日月（隨朝向移動）
  if (phase === "night") {
    ctx.fillStyle = "rgba(255,255,255,0.85)";
    for (let i = 0; i < 70; i++) {
      const sx = ((hash(i * 31) * 2 - player.heading / Math.PI) % 1 + 1) % 1 * w;
      const sy = hash(i * 47) * horizon * 0.75;
      ctx.fillRect(sx, sy, 1.6, 1.6);
    }
  }
  ctx.fillStyle = phase === "night" ? "rgba(220,232,255,0.10)" : "rgba(255,255,255,0.42)";
  for (let i = 0; i < 6; i++) {
    const cx = (((hash(i * 61) * 1.6 - player.heading / (Math.PI * 2) + t * 0.002) % 1.4) + 1.4) % 1.4 * w - w * 0.2;
    const cy = horizon * (0.16 + hash(i * 13) * 0.3);
    const r = 18 + hash(i * 7) * 22;
    ctx.beginPath();
    ctx.ellipse(cx, cy, r * 1.8, r * 0.42, 0, 0, Math.PI * 2);
    ctx.ellipse(cx - r * 0.7, cy + 5, r, r * 0.34, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  {
    // 太陽在西、月亮在東：依朝向相對方位出現
    const az = phase === "night" ? Math.PI / 2 : -Math.PI / 2;
    let rel = az - player.heading;
    rel = Math.atan2(Math.sin(rel), Math.cos(rel));
    if (Math.abs(rel) < 1.1) {
      const sx = w / 2 + Math.tan(rel) * f;
      const sy = horizon * (phase === "day" ? 0.3 : phase === "dusk" ? 0.82 : 0.28);
      const g = ctx.createRadialGradient(sx, sy, 2, sx, sy, 90);
      g.addColorStop(0, phase === "night" ? "rgba(220,232,255,0.5)" : "rgba(255,214,110,0.65)");
      g.addColorStop(1, "rgba(255,214,110,0)");
      ctx.fillStyle = g; ctx.fillRect(sx - 90, sy - 90, 180, 180);
      ctx.fillStyle = phase === "night" ? "#eef3ff" : "#ffd76e";
      ctx.beginPath(); ctx.arc(sx, sy, phase === "night" ? 15 : 21, 0, Math.PI * 2); ctx.fill();
    }
  }
  // 遠景：西邊中央山脈剪影、東邊太平洋（依朝向相對方位，不常駐擋景）
  {
    let relW = -Math.PI / 2 - player.heading;
    relW = Math.atan2(Math.sin(relW), Math.cos(relW));
    if (Math.abs(relW) < 1.25) {
      const shift = Math.tan(relW) * f * 0.55;
      ctx.fillStyle = phase === "night" ? "rgba(18,38,58,0.85)" : phase === "dusk" ? "rgba(90,70,110,0.55)" : "rgba(90,130,150,0.5)";
      ctx.beginPath();
      ctx.moveTo(-40, horizon);
      for (let i = 0; i <= 12; i++) {
        const x = -40 + (i / 12) * (w + 80);
        const peak = horizon - (26 + hash(i * 7 + 3) * 58) * (h / 760);
        ctx.lineTo(x + shift * 0.12, peak);
      }
      ctx.lineTo(w + 40, horizon); ctx.closePath(); ctx.fill();
    }
  }
  // 海面 + 地面
  ctx.fillStyle = pal.sea2; ctx.fillRect(0, Math.max(0, horizon), w, h - horizon);
  groundPoly(ISLAND_POLY, phase === "night" ? "#7d7663" : "#cfc4a4");
  for (const g of GREENS) groundPoly(g.pts, pal.green);
  for (const m of MARKETS) groundPoly(m.pts, pal.market);

  type Draw = { dist: number; draw: () => void };
  const draws: Draw[] = [];

  // 馬路：真道路寬度 ribbon + 中央標線
  for (const r of ROADS) {
    for (let i = 1; i < r.pts.length; i++) {
      const a = r.pts[i - 1] ?? [0, 0]; const c = r.pts[i] ?? a;
      const mx = (a[0] + c[0]) / 2, my = (a[1] + c[1]) / 2;
      const dist = Math.hypot(mx - player.x, my - player.y);
      if (dist > 270) continue;
      const len = Math.hypot(c[0] - a[0], c[1] - a[1]) || 1;
      const nx = (-(c[1] - a[1]) / len) * (r.w / 2), ny = ((c[0] - a[0]) / len) * (r.w / 2);
      const quad: [number, number][] = [
        [a[0] + nx, a[1] + ny], [c[0] + nx, c[1] + ny],
        [c[0] - nx, c[1] - ny], [a[0] - nx, a[1] - ny],
      ];
      draws.push({
        dist: dist + 400, // 地面永遠先畫
        draw: () => {
          if (r.w >= 6) {
            const sw = 1.8;
            const ux = nx / (r.w / 2 || 1), uy = ny / (r.w / 2 || 1);
            groundPoly([
              [a[0] + nx + ux * sw, a[1] + ny + uy * sw], [c[0] + nx + ux * sw, c[1] + ny + uy * sw],
              [c[0] - nx - ux * sw, c[1] - ny - uy * sw], [a[0] - nx - ux * sw, a[1] - ny - uy * sw],
            ], phase === "night" ? "#6f6a5e" : "#c4bba2");
          }
          groundPoly(quad, phase === "night" ? "#3f4148" : "#6e6a60");
          if (r.w >= 7 && dist < 140) {
            ctx.strokeStyle = "rgba(255,250,235,0.55)";
            ctx.lineWidth = Math.max(1, 26 / Math.max(6, dist));
            for (const [p, q] of [[quad[0], quad[1]], [quad[3], quad[2]]] as [number, number][][]) {
              if (!p || !q) continue;
              const cp = toCam(p[0], p[1], 0.02), cq = toCam(q[0], q[1], 0.02);
              if (cp.z < 1.2 || cq.z < 1.2) continue;
              const [x1, y1] = proj(cp); const [x2, y2] = proj(cq);
              ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
            }
          }
          if (r.w >= 7 && dist < 130) {
            const p1 = toCam(a[0], a[1], 0.02), p2 = toCam(c[0], c[1], 0.02);
            if (p1.z > 1.2 && p2.z > 1.2) {
              const [x1, y1] = proj(p1); const [x2, y2] = proj(p2);
              ctx.strokeStyle = phase === "night" ? "rgba(255,230,160,0.75)" : "rgba(255,248,220,0.85)";
              ctx.lineWidth = Math.max(1, 34 / Math.max(6, dist));
              ctx.setLineDash([10, 9]);
              ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
              ctx.setLineDash([]);
            }
          }
        },
      });
    }
  }

  // 建物量體
  for (const m of BUILDING_META) {
    const dist = Math.hypot(m.cx - player.x, m.cy - player.y);
    if (dist > 250) continue;
    const b = m.b;
    const hh = b.h * 1.55 + 1.4; // 量體加強，街道立面更立體
    draws.push({
      dist,
      draw: () => {
        const pts = b.pts;
        let area = 0;
        for (let i = 0; i < pts.length; i++) {
          const a = pts[i] ?? [0, 0]; const c = pts[(i + 1) % pts.length] ?? a;
          area += a[0] * c[1] - c[0] * a[1];
        }
        const sgn = area > 0 ? 1 : -1;
        for (let i = 0; i < pts.length; i++) {
          const a = pts[i] ?? [0, 0]; const c = pts[(i + 1) % pts.length] ?? a;
          const dx = c[0] - a[0], dy = c[1] - a[1];
          const nx = sgn * dy, ny = sgn * -dx;
          const nl = Math.hypot(nx, ny) || 1;
          // 只畫朝向玩家的牆
          const facing = (nx / nl) * (player.x - a[0]) + (ny / nl) * (player.y - a[1]);
          if (facing <= 0) continue;
          const sun = 0.72 + Math.max(0, (-nx / nl) * 0.6 + (ny / nl) * 0.35) * 0.38;
          const fog = Math.max(0.45, 1 - dist / 340);
          fillPoly(
            [toCam(a[0], a[1], 0), toCam(c[0], c[1], 0), toCam(c[0], c[1], hh), toCam(a[0], a[1], hh)],
            shade(b.c, sun * pal.bright * fog),
          );
          const wallLen = Math.hypot(dx, dy);
          // 立面分層：樓板線 + 女兒牆，讓量體有真建築的水平節奏
          if (dist < 150 && wallLen > 3 && facing > 3.2) {
            ctx.strokeStyle = phase === "night" ? "rgba(20,24,38,0.35)" : "rgba(90,70,50,0.28)";
            ctx.lineWidth = Math.max(0.7, 14 / Math.max(8, dist));
            for (let z = 3.2; z < hh - 0.4; z += 3.1) {
              const p1 = toCam(a[0], a[1], z), p2 = toCam(c[0], c[1], z);
              if (p1.z < 1.6 || p2.z < 1.6) continue;
              const [x1, y1] = proj(p1); const [x2, y2] = proj(p2);
              ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
            }
            // 一樓店面：玻璃櫥窗分格（夜間透暖光），騎樓街感
            if (dist < 95 && wallLen > 5) {
              const bays = Math.min(6, Math.max(1, Math.floor(wallLen / 4.2)));
              for (let bay = 0; bay < bays; bay++) {
                const u0 = bay / bays + 0.035, u1 = (bay + 1) / bays - 0.035;
                const gx0 = a[0] + dx * u0, gy0 = a[1] + dy * u0;
                const gx1 = a[0] + dx * u1, gy1 = a[1] + dy * u1;
                fillPoly(
                  [toCam(gx0, gy0, 0.22), toCam(gx1, gy1, 0.22), toCam(gx1, gy1, 2.85), toCam(gx0, gy0, 2.85)],
                  phase === "day" ? "rgba(64,104,132,0.8)" : "rgba(255,196,110,0.72)",
                );
                // 櫥窗反光斜紋
                if (phase === "day") {
                  const mx = (gx0 + gx1) / 2, my = (gy0 + gy1) / 2;
                  fillPoly(
                    [toCam(mx, my, 0.3), toCam(gx1, gy1, 0.3), toCam(gx1, gy1, 2.8), toCam(mx + dx * 0.06, my + dy * 0.06, 2.8)],
                    "rgba(210,238,250,0.35)",
                  );
                }
              }
            }
          }
          // 窗格：近距離才畫，夜間亮燈
          if (dist < 95 && b.h > 5.5 && wallLen > 4 && facing > 3.2) {
            const floors = Math.min(8, Math.floor(hh / 3.2));
            const cols = Math.min(6, Math.max(1, Math.floor(wallLen / 4.4)));
            for (let fl = 0; fl < floors; fl++) {
              for (let col = 0; col < cols; col++) {
                const lit = hash(i * 131 + fl * 17 + col * 7 + Math.round(m.cx)) > 0.58;
                if (phase !== "day" && !lit) continue;
                const u = (col + 0.5) / cols;
                const wx = a[0] + dx * u, wy = a[1] + dy * u;
                const wz = 4.7 + fl * 3.1;
                if (wz > hh - 0.8) continue;
                // 窗是貼在牆面上的四邊形，跟牆一起透視，不浮空
                const ux = dx / wallLen, uy = dy / wallLen;
                const hw2 = 0.58, hh2 = 0.72;
                fillPoly(
                  [toCam(wx - ux * (hw2 + 0.09), wy - uy * (hw2 + 0.09), wz - hh2 - 0.09),
                   toCam(wx + ux * (hw2 + 0.09), wy + uy * (hw2 + 0.09), wz - hh2 - 0.09),
                   toCam(wx + ux * (hw2 + 0.09), wy + uy * (hw2 + 0.09), wz + hh2 + 0.09),
                   toCam(wx - ux * (hw2 + 0.09), wy - uy * (hw2 + 0.09), wz + hh2 + 0.09)],
                  phase === "night" ? "rgba(28,32,50,0.9)" : "rgba(250,246,235,0.9)",
                );
                fillPoly(
                  [toCam(wx - ux * hw2, wy - uy * hw2, wz - hh2),
                   toCam(wx + ux * hw2, wy + uy * hw2, wz - hh2),
                   toCam(wx + ux * hw2, wy + uy * hw2, wz + hh2),
                   toCam(wx - ux * hw2, wy - uy * hw2, wz + hh2)],
                  phase === "day" ? "rgba(70,110,140,0.82)" : "rgba(255,214,120,0.9)",
                );
              }
            }
          }
          // 一樓店面雨棚（夜市街感）
          if (dist > 16 && dist < 70 && wallLen > 5 && facing > 5) {
            const inset = 0.95;
            const ox = (nx / nl) * inset, oy = (ny / nl) * inset;
            fillPoly(
              [toCam(a[0] + ox, a[1] + oy, 3.1), toCam(c[0] + ox, c[1] + oy, 3.1),
               toCam(c[0], c[1], 3.7), toCam(a[0], a[1], 3.7)],
              ["#b84a38", "#2e7d6b", "#38618c", "#c98a2d", "#7a4a7e"][Math.floor(hash(i * 37 + Math.round(m.cx)) * 5) % 5] ?? "#b84a38",
            );
          }
        }
        // 屋頂
        fillPoly(pts.map(([x, y]) => toCam(x, y, hh)), shade(b.c, pal.bright * 1.05));
      },
    });
  }

  // 湯屋（分層量體）+ 七門門樓
  const boxAt = (cx: number, cy: number, hw: number, hd: number, z0: number, z1: number, wall: string, roof: string) => {
    const corners: [number, number][] = [[cx - hw, cy - hd], [cx + hw, cy - hd], [cx + hw, cy + hd], [cx - hw, cy + hd]];
    for (let i = 0; i < 4; i++) {
      const a = corners[i] ?? [cx, cy]; const c = corners[(i + 1) % 4] ?? a;
      const facing = (player.x - (a[0] + c[0]) / 2) * (c[1] - a[1]) - (player.y - (a[1] + c[1]) / 2) * (c[0] - a[0]);
      if (facing <= 0) continue;
      fillPoly([toCam(a[0], a[1], z0), toCam(c[0], c[1], z0), toCam(c[0], c[1], z1), toCam(a[0], a[1], z1)], wall);
    }
    fillPoly(corners.map(([x, y]) => toCam(x, y, z1)), roof);
  };
  {
    const [bx, by] = BATHHOUSE_POS;
    const dist = Math.hypot(bx - player.x, by - player.y);
    if (dist < 320) draws.push({
      dist,
      draw: () => {
        boxAt(bx, by, 17, 12, 0, 13, "#e8d3ae", "#b83a2a");
        boxAt(bx, by, 13, 9, 13, 24, "#f3dfba", "#c64533");
        boxAt(bx, by, 8.5, 6, 24, 34, "#f7ead0", "#d64533");
        const p = toCam(bx, by, 27);
        if (p.z > 3 && dist < 170) {
          const [sx, sy] = proj(p);
          ctx.font = `800 ${Math.max(11, Math.min(22, 260 / p.z))}px "PingFang TC","Microsoft JhengHei",sans-serif`;
          ctx.textAlign = "center"; ctx.textBaseline = "middle";
          const tw = ctx.measureText("湯 屋").width + 16;
          ctx.fillStyle = "rgba(90,26,18,0.94)";
          roundRect(ctx, sx - tw / 2, sy - 12, tw, 24, 7); ctx.fill();
          ctx.strokeStyle = "#ffb347"; ctx.lineWidth = 1.6; ctx.stroke();
          ctx.fillStyle = "#ffe9c4"; ctx.fillText("湯 屋", sx, sy + 1);
        }
      },
    });
  }
  for (const door of DOORS) {
    const [gx, gy] = door.pos;
    const dist = Math.hypot(gx - player.x, gy - player.y);
    if (dist > 220) continue;
    draws.push({
      dist,
      draw: () => {
        const ang = Math.atan2(-gy, -gx) + Math.PI / 2;
        const dir: [number, number] = [Math.cos(ang), Math.sin(ang)];
        const hw = door.key === "life" ? 7 : 5.5;
        const height = door.key === "life" ? 8.5 : 7;
        for (const sgn of [-1, 1]) {
          const px = gx + dir[0] * hw * sgn, py = gy + dir[1] * hw * sgn;
          const p0 = toCam(px, py, 0), p1 = toCam(px, py, height);
          if (p0.z < 1.2) continue;
          const [x0, y0] = proj(p0); const [x1, y1] = proj(p1);
          ctx.strokeStyle = "#7a3b26";
          ctx.lineWidth = Math.max(2, 130 / p0.z);
          ctx.lineCap = "round";
          ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
        }
        const q1: [number, number] = [gx - dir[0] * (hw + 1.6), gy - dir[1] * (hw + 1.6)];
        const q2: [number, number] = [gx + dir[0] * (hw + 1.6), gy + dir[1] * (hw + 1.6)];
        const b1 = toCam(q1[0], q1[1], height), b2 = toCam(q2[0], q2[1], height);
        if (b1.z > 1.2 && b2.z > 1.2) {
          const [x1, y1] = proj(b1); const [x2, y2] = proj(b2);
          ctx.strokeStyle = "#8e2f22";
          ctx.lineWidth = Math.max(2.5, 170 / b1.z);
          ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
          if (dist > 85) return;
          const mid = toCam(gx, gy, height + 1.6);
          const [sx, sy] = proj(mid);
          ctx.font = `800 ${Math.max(11, Math.min(19, 230 / mid.z))}px "PingFang TC","Microsoft JhengHei",sans-serif`;
          ctx.textAlign = "center"; ctx.textBaseline = "middle";
          const tw = ctx.measureText(door.name).width + 14;
          ctx.fillStyle = "rgba(20,24,40,0.88)";
          roundRect(ctx, sx - tw / 2, sy - 11, tw, 22, 8); ctx.fill();
          ctx.strokeStyle = door.color; ctx.lineWidth = 1.8; ctx.stroke();
          ctx.fillStyle = "#fff3d6"; ctx.fillText(door.name, sx, sy + 1);
        }
      },
    });
  }

  // 樹 / 路燈
  for (const tr of TREES) {
    const dist = Math.hypot(tr.x - player.x, tr.y - player.y);
    if (dist > 150) continue;
    draws.push({
      dist,
      draw: () => {
        const p = toCam(tr.x, tr.y, 0);
        if (p.z < 1.4) return;
        const [sx, sy] = proj(p);
        const th = (3.6 * tr.s / p.z) * f;
        ctx.strokeStyle = "#6b4a2c"; ctx.lineWidth = Math.max(1.4, th * 0.05);
        ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(sx, sy - th * 0.55); ctx.stroke();
        ctx.fillStyle = phase === "night" ? "#2f5d33" : "#4e9a4e";
        ctx.beginPath(); ctx.arc(sx, sy - th * 0.78, Math.min(84, th * 0.3), 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = phase === "night" ? "#3a7040" : "#65b765";
        ctx.beginPath(); ctx.arc(sx - th * 0.12, sy - th * 0.9, Math.min(56, th * 0.19), 0, Math.PI * 2); ctx.fill();
      },
    });
  }
  for (const lamp of LAMPS) {
    const dist = Math.hypot(lamp.x - player.x, lamp.y - player.y);
    if (dist > 170) continue;
    draws.push({
      dist,
      draw: () => {
        const p = toCam(lamp.x, lamp.y, 0);
        const top = toCam(lamp.x, lamp.y, 5.6);
        const arm = toCam(lamp.ax, lamp.ay, 5.45);
        if (p.z < 1.4 || top.z < 1.4 || arm.z < 1.4) return;
        const [sx, sy] = proj(p);
        const [tx, ty] = proj(top);
        const [ax2, ay2] = proj(arm);
        const th = Math.max(6, sy - ty);
        ctx.strokeStyle = phase === "night" ? "#3c4654" : "#5a6570";
        ctx.lineWidth = Math.max(1.7, th * 0.03);
        ctx.lineCap = "round";
        ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(tx, ty); ctx.lineTo(ax2, ay2); ctx.stroke();
        if (phase !== "day") {
          const glowR = Math.min(72, th * 0.55);
          const g = ctx.createRadialGradient(ax2, ay2, 1, ax2, ay2, glowR);
          g.addColorStop(0, "rgba(255,196,96,0.72)");
          g.addColorStop(1, "rgba(255,196,96,0)");
          ctx.fillStyle = g;
          ctx.beginPath(); ctx.arc(ax2, ay2, glowR, 0, Math.PI * 2); ctx.fill();
          // 路面光池
          const gp = toCam(lamp.ax, lamp.ay, 0.02);
          if (gp.z > 1.4) {
            const [gx, gy] = proj(gp);
            ctx.fillStyle = "rgba(255,205,120,0.13)";
            ctx.beginPath(); ctx.ellipse(gx, gy, th * 0.5, th * 0.13, 0, 0, Math.PI * 2); ctx.fill();
          }
        }
        ctx.fillStyle = phase === "day" ? "#e8e2cc" : "#ffd98a";
        ctx.beginPath(); ctx.arc(ax2, ay2, Math.max(2.4, Math.min(7, th * 0.06)), 0, Math.PI * 2); ctx.fill();
      },
    });
  }

  // 路邊停放機車（台灣街道日常，沿真路燈位置 deterministic 佈置）
  LAMPS.forEach((lamp, li) => {
    if (hash(li * 53 + 7) > 0.42) return;
    const dist = Math.hypot(lamp.x - player.x, lamp.y - player.y);
    if (dist > 85 || dist < 8) return;
    draws.push({
      dist,
      draw: () => {
        const hd = lamp.heading;
        const fx = Math.sin(hd), fy = Math.cos(hd);
        const rx = fy, ry = -fx;
        const cx = lamp.x + rx * 0.4, cy = lamp.y + ry * 0.4;
        const pt = (along: number, side: number, z: number): CamPt =>
          toCam(cx + fx * along + rx * side, cy + fy * along + ry * side, z);
        const colors = ["#c94f42", "#3d6db5", "#e8e4da", "#2e7d6b", "#3a3f47"];
        const col = colors[li % colors.length] ?? "#c94f42";
        fillPoly([pt(0.95, 0.3, 0.02), pt(0.95, -0.3, 0.02), pt(-0.95, -0.3, 0.02), pt(-0.95, 0.3, 0.02)], "rgba(18,18,22,0.3)");
        // 車身側面 + 座墊 + 前擋
        for (const side of [0.24, -0.24]) {
          if ((side > 0 ? rx : -rx) * (player.x - cx) + (side > 0 ? ry : -ry) * (player.y - cy) <= 0) continue;
          fillPoly([pt(-0.85, side, 0.32), pt(0.55, side, 0.32), pt(0.85, side, 0.78), pt(0.45, side, 1.02), pt(-0.55, side, 0.92), pt(-0.9, side, 0.62)], col);
          fillPoly([pt(-0.72, side, 0.92), pt(0.28, side, 0.92), pt(0.34, side, 1.04), pt(-0.62, side, 1.04)], "#26282e");
        }
        for (const along of [0.72, -0.72]) {
          const p = pt(along, 0, 0.3);
          if (p.z < 2) continue;
          const [sx, sy] = proj(p);
          ctx.fillStyle = "#1d1f24";
          ctx.beginPath(); ctx.arc(sx, sy, Math.max(1.6, (0.3 / p.z) * f), 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = "#9aa3ad";
          ctx.beginPath(); ctx.arc(sx, sy, Math.max(0.8, (0.12 / p.z) * f), 0, Math.PI * 2); ctx.fill();
        }
        if (phase !== "day") {
          const p = pt(0.92, 0, 0.82);
          if (p.z > 2) {
            const [sx, sy] = proj(p);
            ctx.fillStyle = "rgba(255,242,190,0.95)";
            ctx.beginPath(); ctx.arc(sx, sy, Math.max(1.4, (0.09 / p.z) * f), 0, Math.PI * 2); ctx.fill();
          }
        }
      },
    });
  });

  // 真招牌 billboard：近距離、限量、螢幕避碰，不疊成招牌牆擋路
  const nearPois = POIS
    .map((poi) => ({ poi, dist: Math.hypot(poi.x - player.x, poi.y - player.y) }))
    .filter((i) => i.dist < 105 && i.dist > 3.5
      && ((i.poi.x - player.x) * sinH + (i.poi.y - player.y) * cosH) / i.dist > 0.04)
    .sort((m, n) => m.dist - n.dist);
  const signRects: { x: number; y: number; w: number; h: number }[] = [];
  let signCount = 0;
  for (const { poi, dist } of nearPois) {
    if (signCount >= 9) break;
    const p = toCam(poi.x, poi.y, 3.9);
    if (p.z < 2.5) continue;
    const [sx, sy] = proj(p);
    if (sx < 30 || sx > w - 30 || sy < 26 || sy > h - 30) continue;
    const label = poi.n.length > 9 ? poi.n.slice(0, 9) : poi.n;
    const fs = Math.max(10, Math.min(15, 280 / p.z));
    ctx.font = `700 ${fs}px "PingFang TC","Microsoft JhengHei",sans-serif`;
    const tw = ctx.measureText(label).width + 14;
    const rect = { x: sx - tw / 2, y: sy - fs * 0.72, w: tw, h: fs * 1.44 };
    if (signRects.some((q) => rect.x < q.x + q.w + 8 && rect.x + rect.w + 8 > q.x
      && rect.y < q.y + q.h + 7 && rect.y + rect.h + 7 > q.y)) continue;
    signRects.push(rect); signCount++;
    draws.push({
      dist: dist - 0.5,
      draw: () => {
        // 招牌支柱落到地面，招牌是街上物件不是浮字
        const gp = toCam(poi.x, poi.y, 0);
        if (gp.z > 2) {
          const [gx, gy] = proj(gp);
          ctx.strokeStyle = "rgba(60,50,40,0.55)";
          ctx.lineWidth = Math.max(1, 16 / p.z);
          ctx.beginPath(); ctx.moveTo(sx, sy + fs * 0.72); ctx.lineTo(gx, gy); ctx.stroke();
        }
        ctx.font = `700 ${fs}px "PingFang TC","Microsoft JhengHei",sans-serif`;
        ctx.textAlign = "center"; ctx.textBaseline = "middle";
        ctx.globalAlpha = Math.max(0.6, 1 - dist / 130);
        ctx.fillStyle = phase === "night" ? "rgba(26,24,40,0.92)" : "rgba(255,246,224,0.95)";
        ctx.strokeStyle = signColor(poi.k); ctx.lineWidth = 1.6;
        roundRect(ctx, rect.x, rect.y, tw, fs * 1.44, 6); ctx.fill(); ctx.stroke();
        ctx.fillStyle = phase === "night" ? "#ffe9c4" : "#3a2c1c";
        ctx.fillText(label, sx, sy + 0.5);
        ctx.globalAlpha = 1;
      },
    });
  }

  // 車輛：沿真路方向的量體（車身/車頂/車窗/輪/燈），不是平面貼紙
  for (const car of cars) {
    const dist = Math.hypot(car.x - player.x, car.y - player.y);
    if (dist > 190 || dist < 2.5) continue;
    draws.push({
      dist,
      draw: () => {
        const hd = car.heading ?? 0;
        const fx = Math.sin(hd), fy = Math.cos(hd); // 車頭方向
        const rx = fy, ry = -fx; // 車右方向
        const L = 2.15, Wd = 0.92;
        const corner = (along: number, side: number, z: number): CamPt =>
          toCam(car.x + fx * along + rx * side, car.y + fy * along + ry * side, z);
        const body = car.color;
        const dark = "rgba(24,26,32,0.92)";
        // 影子
        fillPoly([corner(L, Wd, 0.02), corner(L, -Wd, 0.02), corner(-L, -Wd, 0.02), corner(-L, Wd, 0.02)], "rgba(18,18,22,0.32)");
        // 車身四面（只畫朝向玩家者，依外法線判定）
        const faces: { pts: CamPt[]; nx: number; ny: number; col: string }[] = [
          { pts: [corner(L, Wd, 0.25), corner(L, -Wd, 0.25), corner(L, -Wd, 0.95), corner(L, Wd, 0.95)], nx: fx, ny: fy, col: body },
          { pts: [corner(-L, -Wd, 0.25), corner(-L, Wd, 0.25), corner(-L, Wd, 0.95), corner(-L, -Wd, 0.95)], nx: -fx, ny: -fy, col: body },
          { pts: [corner(-L, Wd, 0.25), corner(L, Wd, 0.25), corner(L, Wd, 0.95), corner(-L, Wd, 0.95)], nx: rx, ny: ry, col: body },
          { pts: [corner(L, -Wd, 0.25), corner(-L, -Wd, 0.25), corner(-L, -Wd, 0.95), corner(L, -Wd, 0.95)], nx: -rx, ny: -ry, col: body },
        ];
        for (const face of faces) {
          if (face.nx * (player.x - car.x) + face.ny * (player.y - car.y) <= 0) continue;
          fillPoly(face.pts, face.col);
          ctx.globalAlpha = 0.16; fillPoly(face.pts, "#000000"); ctx.globalAlpha = 1;
        }
        // 車艙（玻璃）+ 車頂
        const cab = (along: number, side: number, z: number): CamPt =>
          toCam(car.x + fx * along + rx * side, car.y + fy * along + ry * side, z);
        const glass = phase === "night" ? "rgba(40,70,105,0.95)" : "rgba(150,205,235,0.92)";
        const cabFaces: { pts: CamPt[]; nx: number; ny: number }[] = [
          { pts: [cab(0.95, 0.78, 0.95), cab(0.95, -0.78, 0.95), cab(0.55, -0.72, 1.42), cab(0.55, 0.72, 1.42)], nx: fx, ny: fy },
          { pts: [cab(-1.15, -0.78, 0.95), cab(-1.15, 0.78, 0.95), cab(-0.85, 0.72, 1.42), cab(-0.85, -0.72, 1.42)], nx: -fx, ny: -fy },
          { pts: [cab(-1.15, 0.78, 0.95), cab(0.95, 0.78, 0.95), cab(0.55, 0.72, 1.42), cab(-0.85, 0.72, 1.42)], nx: rx, ny: ry },
          { pts: [cab(0.95, -0.78, 0.95), cab(-1.15, -0.78, 0.95), cab(-0.85, -0.72, 1.42), cab(0.55, -0.72, 1.42)], nx: -rx, ny: -ry },
        ];
        for (const face of cabFaces) {
          if (face.nx * (player.x - car.x) + face.ny * (player.y - car.y) <= 0) continue;
          fillPoly(face.pts, glass);
        }
        fillPoly([cab(0.55, 0.72, 1.44), cab(0.55, -0.72, 1.44), cab(-0.85, -0.72, 1.44), cab(-0.85, 0.72, 1.44)], body);
        // 輪子 + 車燈
        for (const along of [1.35, -1.35]) for (const side of [Wd, -Wd]) {
          const p = corner(along, side, 0.32);
          if (p.z < 2) continue;
          const [sx, sy] = proj(p);
          ctx.fillStyle = dark;
          ctx.beginPath(); ctx.arc(sx, sy, Math.max(1.6, (0.32 / p.z) * f), 0, Math.PI * 2); ctx.fill();
        }
        if (phase !== "day") {
          for (const side of [0.6, -0.6]) {
            const p = corner(L + 0.03, side, 0.68);
            if (p.z < 2) continue;
            const [sx, sy] = proj(p);
            ctx.fillStyle = "rgba(255,242,190,0.98)";
            ctx.beginPath(); ctx.arc(sx, sy, Math.max(1.5, (0.11 / p.z) * f), 0, Math.PI * 2); ctx.fill();
          }
        }
      },
    });
  }

  // 行人（豹哥/薪薪/阿晴/居民沿真路走）
  for (const ag of agents) {
    const dist = Math.hypot(ag.x - player.x, ag.y - player.y);
    if (dist > 140 || dist < 1.6) continue;
    draws.push({
      dist,
      draw: () => {
        const p = toCam(ag.x, ag.y, 0);
        if (p.z < 1.6) return;
        const [sx, sy] = proj(p);
        const main = ag.kind !== "resident";
        const ph = ((main ? 1.85 : 1.68) / p.z) * f;
        const bob = ag.pause <= 0 ? Math.abs(Math.sin(t * 7 + ag.phase)) * ph * 0.03 : 0;
        ctx.fillStyle = "rgba(20,20,20,0.28)";
        ctx.beginPath(); ctx.ellipse(sx, sy + 2, ph * 0.2, ph * 0.045, 0, 0, Math.PI * 2); ctx.fill();
        const persona = npcPersona(ag.id);
        if (persona && ag.kind !== "leopard" && ag.kind !== "dragon") {
          ctx.save();
          ctx.translate(sx, sy - bob);
          const hs = ph / 104;
          ctx.scale(hs, hs);
          drawHumanNpc(ctx, persona, t, {
            walking: ag.pause <= 0, waving: ag.pause > 0 || dist < 14,
            speaking: false, phase: ag.phase,
          });
          ctx.restore();
        } else {
          // 豹哥/薪薪第一視角量體
          ctx.fillStyle = ag.color;
          ctx.beginPath();
          ctx.roundRect(sx - ph * 0.17, sy - ph * 0.72 - bob, ph * 0.34, ph * 0.52, ph * 0.12);
          ctx.fill();
          ctx.strokeStyle = ag.kind === "dragon" ? "#3a6ea8" : "#3c3a44";
          ctx.lineWidth = Math.max(1.6, ph * 0.07); ctx.lineCap = "round";
          const swing = ag.pause <= 0 ? Math.sin(t * 7 + ag.phase) * ph * 0.1 : 0;
          ctx.beginPath();
          ctx.moveTo(sx - ph * 0.07, sy - ph * 0.24 - bob); ctx.lineTo(sx - ph * 0.07 + swing, sy);
          ctx.moveTo(sx + ph * 0.07, sy - ph * 0.24 - bob); ctx.lineTo(sx + ph * 0.07 - swing, sy);
          ctx.stroke();
          const hy = sy - ph * 0.86 - bob;
          ctx.fillStyle = ag.kind === "leopard" ? "#2c1a45" : "#ffd93d";
          ctx.beginPath(); ctx.arc(sx, hy, ph * 0.145, 0, Math.PI * 2); ctx.fill();
          if (ag.kind === "leopard") {
            ctx.fillStyle = "#2c1a45";
            for (const sgn of [-1, 1]) {
              ctx.beginPath();
              ctx.moveTo(sx + sgn * ph * 0.12, hy - ph * 0.08);
              ctx.lineTo(sx + sgn * ph * 0.17, hy - ph * 0.24);
              ctx.lineTo(sx + sgn * ph * 0.03, hy - ph * 0.15);
              ctx.closePath(); ctx.fill();
            }
            ctx.fillStyle = "#ffd93d";
            for (const sgn of [-1, 1]) {
              ctx.beginPath(); ctx.arc(sx + sgn * ph * 0.055, hy, Math.max(1.2, ph * 0.02), 0, Math.PI * 2); ctx.fill();
            }
            ctx.strokeStyle = "#2ec4b6"; ctx.lineWidth = Math.max(1.6, ph * 0.045);
            ctx.beginPath(); ctx.moveTo(sx - ph * 0.13, hy + ph * 0.16); ctx.lineTo(sx + ph * 0.13, hy + ph * 0.16); ctx.stroke();
          } else {
            ctx.strokeStyle = "#111"; ctx.lineWidth = Math.max(1.8, ph * 0.05);
            ctx.beginPath(); ctx.moveTo(sx - ph * 0.13, hy - ph * 0.1); ctx.lineTo(sx + ph * 0.13, hy - ph * 0.1); ctx.stroke();
            ctx.strokeStyle = "#8a5a2b"; ctx.lineWidth = Math.max(1.4, ph * 0.035);
            for (const sgn of [-1, 1]) {
              ctx.beginPath();
              ctx.moveTo(sx + sgn * ph * 0.16, sy - ph * 0.55 - bob);
              ctx.lineTo(sx + sgn * ph * 0.3, sy - ph * 0.78 - bob + Math.sin(t * 9 + ag.phase) * ph * 0.05);
              ctx.stroke();
            }
          }
        }
      },
    });
  }

  draws.sort((m, n) => n.dist - m.dist);
  for (const d of draws) d.draw();

  // 遠景霧化（深度感）
  const fog = ctx.createLinearGradient(0, horizon - h * 0.12, 0, horizon + h * 0.1);
  fog.addColorStop(0, "rgba(200,225,240,0)");
  fog.addColorStop(0.55, phase === "night" ? "rgba(22,50,78,0.28)" : "rgba(210,235,245,0.30)");
  fog.addColorStop(1, "rgba(200,225,240,0)");
  ctx.fillStyle = fog;
  ctx.fillRect(0, horizon - h * 0.12, w, h * 0.22);
}
