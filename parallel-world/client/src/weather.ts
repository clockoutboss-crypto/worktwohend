// 專屬開發者商標宣告: 温小玉♪(´ε｀ )偷懶一下_yhn
// 天氣圖層（學 poloo.uk/weather 台灣天氣地圖做法：縣市圖示＋溫度＋降雨、
// 圖例晴天/多雲/降雨/雷雨/霧；只學做法，不抄程式碼與素材）。
// 資料通道（2026-12-24 實測）：中央氣象署 OpenData API 無金鑰回 401，
// 本空間未持有金鑰、不冒用來源；改用免金鑰真資料：
//   主：Open-Meteo（一次請求 22 縣市＋大阪，含降雨機率）
//   備援：MET Norway locationforecast（Open-Meteo 限流/失敗時，
//         花蓮與大阪立即載入、縣市開天氣頁時分批載入；無降雨機率，
//         改顯示未來 1 小時降雨量 mm，明標不造假）。

export type WxKind =
  | "sunny" | "partly" | "cloudy" | "fog" | "drizzle"
  | "rain" | "heavyrain" | "thunder" | "snow";

export interface PlaceDef { name: string; lat: number; lon: number }
export interface PlaceWeather extends PlaceDef {
  temp: number;
  kind: WxKind;
  label: string;
  icon: string;
  /** 降雨機率 %（備援來源無此欄位時為 null，不推估） */
  pop: number | null;
  /** 未來 1 小時降雨量 mm（主來源為目前降水量） */
  precipMm: number | null;
  humidity: number | null;
  windKmh: number | null;
  isDay: boolean;
}

export const HUALIEN_PLACE: PlaceDef = { name: "花蓮・東大門", lat: 23.9748, lon: 121.6113 };
export const OSAKA_PLACE: PlaceDef = { name: "大阪・道頓堀", lat: 34.6687, lon: 135.5009 };

/** 22 縣市代表點（縣市政府所在地一帶經緯度） */
export const COUNTIES: PlaceDef[] = [
  { name: "基隆市", lat: 25.1276, lon: 121.7392 },
  { name: "臺北市", lat: 25.0330, lon: 121.5654 },
  { name: "新北市", lat: 25.0120, lon: 121.4657 },
  { name: "桃園市", lat: 24.9936, lon: 121.3010 },
  { name: "新竹市", lat: 24.8036, lon: 120.9686 },
  { name: "新竹縣", lat: 24.8387, lon: 121.0177 },
  { name: "苗栗縣", lat: 24.5649, lon: 120.8204 },
  { name: "臺中市", lat: 24.1373, lon: 120.6869 },
  { name: "彰化縣", lat: 24.0753, lon: 120.5440 },
  { name: "南投縣", lat: 23.9150, lon: 120.6839 },
  { name: "雲林縣", lat: 23.7092, lon: 120.4313 },
  { name: "嘉義市", lat: 23.4801, lon: 120.4491 },
  { name: "嘉義縣", lat: 23.4587, lon: 120.2930 },
  { name: "臺南市", lat: 22.9997, lon: 120.2270 },
  { name: "高雄市", lat: 22.6203, lon: 120.3120 },
  { name: "屏東縣", lat: 22.6690, lon: 120.4860 },
  { name: "宜蘭縣", lat: 24.7517, lon: 121.7531 },
  { name: "花蓮縣", lat: HUALIEN_PLACE.lat, lon: HUALIEN_PLACE.lon },
  { name: "臺東縣", lat: 22.7554, lon: 121.1503 },
  { name: "澎湖縣", lat: 23.5711, lon: 119.5793 },
  { name: "金門縣", lat: 24.4321, lon: 118.3171 },
  { name: "連江縣", lat: 26.1605, lon: 119.9490 },
];

export const WX_LEGEND: { kind: WxKind; icon: string; label: string }[] = [
  { kind: "sunny", icon: "☀️", label: "晴天" },
  { kind: "partly", icon: "🌤️", label: "多雲" },
  { kind: "rain", icon: "🌧️", label: "降雨" },
  { kind: "thunder", icon: "⛈️", label: "雷雨" },
  { kind: "fog", icon: "🌫️", label: "霧" },
  { kind: "snow", icon: "❄️", label: "雪" },
];

function kindInfo(kind: WxKind, isDay: boolean): { label: string; icon: string } {
  switch (kind) {
    case "sunny": return { label: isDay ? "晴天" : "晴朗夜空", icon: isDay ? "☀️" : "🌙" };
    case "partly": return { label: "晴時多雲", icon: isDay ? "🌤️" : "🌥️" };
    case "cloudy": return { label: "多雲", icon: "☁️" };
    case "fog": return { label: "霧", icon: "🌫️" };
    case "drizzle": return { label: "毛毛雨", icon: "🌦️" };
    case "rain": return { label: "降雨", icon: "🌧️" };
    case "heavyrain": return { label: "大雨", icon: "🌧️" };
    case "thunder": return { label: "雷雨", icon: "⛈️" };
    case "snow": return { label: "降雪", icon: "❄️" };
  }
}

/** WMO weather_code -> 種類 */
function kindFromWmo(code: number): WxKind {
  if (code === 0) return "sunny";
  if (code === 1 || code === 2) return "partly";
  if (code === 3) return "cloudy";
  if (code === 45 || code === 48) return "fog";
  if (code >= 51 && code <= 57) return "drizzle";
  if (code === 61 || code === 63 || code === 80 || code === 81) return "rain";
  if (code === 65 || code === 66 || code === 67 || code === 82) return "heavyrain";
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) return "snow";
  if (code >= 95) return "thunder";
  return "cloudy";
}

/** MET Norway symbol_code -> 種類 */
function kindFromMet(symbol: string): WxKind {
  const s = symbol.replace(/_(day|night|polartwilight)$/, "");
  if (s.includes("thunder")) return "thunder";
  if (s.includes("snow") || s.includes("sleet")) return "snow";
  if (s === "fog") return "fog";
  if (s === "clearsky") return "sunny";
  if (s === "fair" || s === "partlycloudy") return "partly";
  if (s === "cloudy") return "cloudy";
  if (s.startsWith("lightrain") || s === "lightrainshowers") return "drizzle";
  if (s.startsWith("heavyrain")) return "heavyrain";
  if (s.includes("rain")) return "rain";
  return "cloudy";
}

async function fetchJson(url: string, timeoutMs = 9000): Promise<unknown> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(url, { signal: ctrl.signal });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return (await res.json()) as unknown;
  } finally {
    clearTimeout(timer);
  }
}

function num(v: unknown): number | null {
  return typeof v === "number" && Number.isFinite(v) ? v : null;
}
function rec(v: unknown): Record<string, unknown> {
  return v !== null && typeof v === "object" ? (v as Record<string, unknown>) : {};
}

export interface WeatherBundle {
  hualien: PlaceWeather;
  osaka: PlaceWeather;
  /** null = 縣市尚未載入（備援來源分批載入） */
  counties: PlaceWeather[] | null;
  source: string;
  updatedAt: number;
}

/** 主來源：Open-Meteo 一次請求全部地點（含降雨機率） */
async function fetchOpenMeteo(): Promise<WeatherBundle> {
  const places = [...COUNTIES, OSAKA_PLACE];
  const lats = places.map((p) => p.lat).join(",");
  const lons = places.map((p) => p.lon).join(",");
  const url =
    `https://api.open-meteo.com/v1/forecast?latitude=${lats}&longitude=${lons}` +
    `&current=temperature_2m,relative_humidity_2m,weather_code,precipitation,is_day,wind_speed_10m` +
    `&hourly=precipitation_probability&forecast_days=2&timezone=Asia%2FTaipei`;
  const data = await fetchJson(url);
  const list = Array.isArray(data) ? data : [data];
  if (list.length < places.length) throw new Error("天氣資料不完整");
  const parsed = places.map((place, i): PlaceWeather => {
    const item = rec(list[i]);
    const cur = rec(item.current);
    const hourly = rec(item.hourly);
    const times = Array.isArray(hourly.time) ? hourly.time : [];
    const pops = Array.isArray(hourly.precipitation_probability)
      ? hourly.precipitation_probability : [];
    // 取最接近目前時刻的降雨機率（hourly 時間為 Asia/Taipei 牆鐘）
    const nowTaipei = new Intl.DateTimeFormat("sv-SE", {
      timeZone: "Asia/Taipei", year: "numeric", month: "2-digit", day: "2-digit",
      hour: "2-digit", minute: "2-digit", hour12: false,
    }).format(new Date()).replace(" ", "T");
    let bestIdx = 0; let bestDiff = Infinity;
    times.forEach((t, idx) => {
      if (typeof t !== "string") return;
      const diff = Math.abs(Date.parse(t) - Date.parse(nowTaipei));
      if (diff < bestDiff) { bestDiff = diff; bestIdx = idx; }
    });
    const temp = num(cur.temperature_2m);
    if (temp === null) throw new Error("天氣溫度缺失");
    const isDay = num(cur.is_day) !== 0;
    const kind = kindFromWmo(num(cur.weather_code) ?? 3);
    const info = kindInfo(kind, isDay);
    return {
      ...place, temp, kind, label: info.label, icon: info.icon, isDay,
      pop: num(pops[bestIdx]),
      precipMm: num(cur.precipitation),
      humidity: num(cur.relative_humidity_2m),
      windKmh: num(cur.wind_speed_10m),
    };
  });
  const osaka = parsed[parsed.length - 1];
  const counties = parsed.slice(0, COUNTIES.length);
  const hualienCounty = counties.find((c) => c.name === "花蓮縣");
  if (!osaka || !hualienCounty) throw new Error("天氣地點缺失");
  return {
    hualien: { ...hualienCounty, name: HUALIEN_PLACE.name },
    osaka, counties,
    source: "Open-Meteo 即時預報",
    updatedAt: Date.now(),
  };
}

/** 備援來源：MET Norway 單地點（無降雨機率，顯示降雨量） */
async function fetchMetPlace(place: PlaceDef): Promise<PlaceWeather> {
  const url =
    `https://api.met.no/weatherapi/locationforecast/2.0/compact` +
    `?lat=${place.lat.toFixed(4)}&lon=${place.lon.toFixed(4)}`;
  const data = rec(await fetchJson(url));
  const props = rec(data.properties);
  const series = Array.isArray(props.timeseries) ? props.timeseries : [];
  const first = rec(series[0]);
  const d = rec(first.data);
  const instant = rec(rec(d.instant).details);
  const next1 = rec(d.next_1_hours);
  const symbol = rec(next1.summary).symbol_code;
  const temp = num(instant.air_temperature);
  if (temp === null || typeof symbol !== "string") throw new Error("備援天氣缺失");
  const isDay = !symbol.endsWith("_night");
  const kind = kindFromMet(symbol);
  const info = kindInfo(kind, isDay);
  const windMs = num(instant.wind_speed);
  return {
    ...place, temp, kind, label: info.label, icon: info.icon, isDay,
    pop: null,
    precipMm: num(rec(next1.details).precipitation_amount),
    humidity: num(instant.relative_humidity),
    windKmh: windMs === null ? null : windMs * 3.6,
  };
}

/** 載入天氣：主來源失敗自動切備援（花蓮＋大阪先行，縣市分批） */
export async function fetchWeather(): Promise<WeatherBundle> {
  try {
    return await fetchOpenMeteo();
  } catch {
    const [hualien, osaka] = await Promise.all([
      fetchMetPlace(HUALIEN_PLACE),
      fetchMetPlace(OSAKA_PLACE),
    ]);
    return {
      hualien, osaka, counties: null,
      source: "MET Norway（備援來源）",
      updatedAt: Date.now(),
    };
  }
}

/** 備援模式下分批載入 22 縣市（每批 6 個，避免一次塞爆網路） */
export async function fetchCountiesMet(
  onProgress: (done: number, total: number) => void,
): Promise<PlaceWeather[]> {
  const out: PlaceWeather[] = [];
  for (let i = 0; i < COUNTIES.length; i += 6) {
    const batch = COUNTIES.slice(i, i + 6);
    const results = await Promise.allSettled(batch.map((p) => fetchMetPlace(p)));
    results.forEach((r, j) => {
      const place = batch[j];
      if (r.status === "fulfilled") out.push(r.value);
      else if (place) {
        // 單一縣市載不到：保留位置明標，不造假溫度
        out.push({
          ...place, temp: NaN, kind: "cloudy", label: "載不到", icon: "❔",
          pop: null, precipMm: null, humidity: null, windKmh: null, isDay: true,
        });
      }
    });
    onProgress(Math.min(i + 6, COUNTIES.length), COUNTIES.length);
  }
  // 依 COUNTIES 原順序排列
  return COUNTIES.map((c) => out.find((o) => o.name === c.name)).filter(
    (o): o is PlaceWeather => Boolean(o),
  );
}
