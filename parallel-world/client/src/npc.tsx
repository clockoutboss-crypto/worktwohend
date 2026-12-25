// 專屬開發者商標宣告: 温小玉♪(´ε｀ )偷懶一下_yhn
// NPC 居民重新設計：學等角小鎮細緻居民風格（真人比例、五官髮型、服裝配件鞋、
// 走路擺臂邁步、停步揮手、說話嘴動），原創繪製不抄任何參考圖。
// 地圖小人、第一視角行人、正面特寫共用同一套繪製，逐人對話與聲音各異。
import { useEffect, useRef } from "react";

export type NpcGender = "female" | "male";
type HairStyle = "bun" | "long" | "bob" | "ponytail" | "short" | "cap" | "buzz" | "graybun" | "curly";
type Accessory = "tray" | "glasses" | "bag" | "watch" | "scarf" | "earrings" | "backpack" | "bracelet" | "none";

export interface NpcPersona {
  id: string; name: string; role: string; gender: NpcGender;
  voiceLabel: string; pitch: number; rate: number; volume: number; voiceSeed: number;
  skin: string; hair: string; hairStyle: HairStyle;
  top: string; top2: string; bottom: string; shoe: string;
  accessory: Accessory; dress?: string; pattern: "dots" | "stripes" | "check" | "plain";
  height: number; build: number; elder?: boolean; beard?: boolean;
  lines: string[];
}

export const NPC_PERSONAS: NpcPersona[] = [
  {
    id: "aqing", name: "阿晴", role: "夜市搖飲攤主", gender: "female",
    voiceLabel: "女聲・爽朗台灣腔", pitch: 1.22, rate: 1.04, volume: 1, voiceSeed: 0,
    skin: "#f2c49b", hair: "#33241a", hairStyle: "bun",
    top: "#ff8a3d", top2: "#fff6e0", bottom: "#3d5a80", shoe: "#c94f4f",
    accessory: "tray", pattern: "plain", height: 0.98, build: 1,
    lines: [
      "師父來啦！搖飲攤剛開，珍珠煮得剛剛好喔。",
      "半糖去冰我都記得啦，先坐一下再逛夜市。",
      "豹哥又在裝酷啦，其實他最愛我這攤的冬瓜茶。",
      "廣場節慶快到了，我們一起把燈掛滿滿，好不好？",
    ],
  },
  {
    id: "r1", name: "阿嬤", role: "重慶市場常客", gender: "female",
    voiceLabel: "女聲・慈祥台語尾音", pitch: 1.08, rate: 0.86, volume: 0.96, voiceSeed: 1,
    skin: "#e8b48c", hair: "#cfcfcf", hairStyle: "graybun",
    top: "#c65d8f", top2: "#f2e3c6", bottom: "#5c4a6e", shoe: "#6e4a2c",
    accessory: "bag", pattern: "dots", height: 0.9, build: 1.08, elder: true,
    lines: [
      "師父啊，慢慢走啦，市場的菜我都挑好了捏。",
      "公正包子要趁熱吃，涼了就沒那個味了喔。",
      "年輕人打拚也要休息，準時下班最重要啦。",
      "海邊風大，圍巾披好，別感冒了捏。",
    ],
  },
  {
    id: "r2", name: "小宇", role: "晨跑學生", gender: "male",
    voiceLabel: "男聲・活潑快嘴", pitch: 1.06, rate: 1.18, volume: 1, voiceSeed: 2,
    skin: "#f7d7b5", hair: "#1c1410", hairStyle: "cap",
    top: "#4da3ff", top2: "#ffffff", bottom: "#22304a", shoe: "#f2ead8",
    accessory: "backpack", pattern: "stripes", height: 0.96, build: 0.92,
    lines: [
      "師父早！我晨跑完要去北濱看海，一起嗎？",
      "今天步數先達標，晚餐就可以加甜點了，嘿嘿。",
      "薪薪敲鼓超有節奏，我跑步都跟著拍子走。",
      "功課寫完了啦，夜市逛一圈就回家。",
    ],
  },
  {
    id: "r3", name: "美玲", role: "黎明紅茶店員", gender: "female",
    voiceLabel: "女聲・溫柔慢語", pitch: 1.34, rate: 0.94, volume: 0.94, voiceSeed: 3,
    skin: "#f7d7b5", hair: "#4a2c18", hairStyle: "long",
    top: "#57a773", top2: "#eaf6ec", bottom: "#6e4a2c", shoe: "#7a3b2e",
    accessory: "earrings", dress: "#4a9a6b", pattern: "dots", height: 0.97, build: 0.94,
    lines: [
      "師父，下午茶來一杯黎明紅茶，慢慢喝喔。",
      "今天的茶香特別好，海風吹進店裡好舒服。",
      "戴記扁食還是老味道，我下班也要去吃。",
      "你看，燈籠亮起來了，整條街都變溫柔了。",
    ],
  },
  {
    id: "r4", name: "阿伯", role: "北濱散步老鄰居", gender: "male",
    voiceLabel: "男聲・低沉穩重", pitch: 0.68, rate: 0.84, volume: 1, voiceSeed: 4,
    skin: "#c98a5e", hair: "#9a9a9a", hairStyle: "buzz",
    top: "#8a7a5c", top2: "#e8ddc4", bottom: "#4a4033", shoe: "#3a2a1c",
    accessory: "glasses", pattern: "check", height: 0.94, build: 1.1, elder: true, beard: true,
    lines: [
      "唷，師父。海邊散步最養生，急不得。",
      "這條街我走了幾十年，磚頭都認得我。",
      "天氣好就出來走走，筋骨才不會生鏽。",
      "夜市熱鬧歸熱鬧，過馬路還是要看車。",
    ],
  },
  {
    id: "r5", name: "小芬", role: "健康門紀錄管理員", gender: "female",
    voiceLabel: "女聲・清亮有精神", pitch: 1.42, rate: 1.1, volume: 1, voiceSeed: 5,
    skin: "#f2c9a0", hair: "#6e3a1e", hairStyle: "ponytail",
    top: "#ff6b9d", top2: "#ffffff", bottom: "#33415c", shoe: "#ff8fab",
    accessory: "watch", pattern: "stripes", height: 0.95, build: 0.9,
    lines: [
      "師父，健康門記下睡眠步數，身體趨勢一看就懂！",
      "今天步數達標的話，晚餐加甜點沒問題。",
      "站起來伸個懶腰，肩頸馬上鬆一半喔。",
      "早點休息，身體才有力氣逛夜市。",
    ],
  },
  {
    id: "r6", name: "阿哲", role: "出國門行程小幫手", gender: "male",
    voiceLabel: "男聲・清楚俐落", pitch: 0.94, rate: 1.06, volume: 1, voiceSeed: 6,
    skin: "#e8b48c", hair: "#14100c", hairStyle: "short",
    top: "#2ec4b6", top2: "#e6fffb", bottom: "#2c2c34", shoe: "#f2ead8",
    accessory: "glasses", pattern: "plain", height: 1.02, build: 0.96,
    lines: [
      "師父，大阪行程我背起來了，木津市場先吃再說。",
      "出國門傳送門我檢查過了，很穩，放心走。",
      "戎橋集合別迷路，手機定位先開好喔。",
      "地圖收在出國門裡，城堡跟小鎮才是本體。",
    ],
  },
  {
    id: "r7", name: "玉蘭", role: "工作門章務助理", gender: "female",
    voiceLabel: "女聲・沉穩幹練", pitch: 1.12, rate: 0.97, volume: 0.98, voiceSeed: 7,
    skin: "#f2c9a0", hair: "#241a12", hairStyle: "bob",
    top: "#7a4a8c", top2: "#f3eaff", bottom: "#33415c", shoe: "#2c2c34",
    accessory: "scarf", pattern: "plain", height: 0.98, build: 1,
    lines: [
      "師父，工作門的章我都排好了，不急，一件一件來。",
      "報表先看異常就好，正常的我盯著。",
      "今天三件做完就下班，剩下的明天再說。",
      "文件收納好，找起來才不浪費時間。",
    ],
  },
  {
    id: "r8", name: "阿凱", role: "夜市燈飾師傅", gender: "male",
    voiceLabel: "男聲・爽朗花蓮腔", pitch: 0.84, rate: 1.12, volume: 1, voiceSeed: 8,
    skin: "#d99e73", hair: "#2c1c10", hairStyle: "curly",
    top: "#e2543e", top2: "#ffe9c4", bottom: "#274d38", shoe: "#274d38",
    accessory: "bracelet", pattern: "check", height: 1.03, build: 1.06,
    lines: [
      "師父！生活門搖飲我練到連擊了，厲害吧。",
      "夜市的燈是我一顆一顆掛的，今晚最亮。",
      "珍珠加椰果，師父的口味我記得清清楚楚。",
      "東大門的夜，交給我跟豹哥守就對了。",
    ],
  },
];

export const MASCOT_PERSONAS: NpcPersona[] = [
  {
    id: "leopard", name: "豹哥", role: "深紫黑雲豹・島上巡邏", gender: "male",
    voiceLabel: "男聲・低沉裝酷", pitch: 0.58, rate: 0.9, volume: 1, voiceSeed: 9,
    skin: "#3b2358", hair: "#2c1a45", hairStyle: "short",
    top: "#3b2358", top2: "#2ec4b6", bottom: "#33204f", shoe: "#241338",
    accessory: "none", pattern: "plain", height: 1, build: 1,
    lines: [
      "島上巡邏中，誰敢亂丟垃圾試試。",
      "薪薪，鼓棒收好，別敲到招牌。",
      "東大門的夜，歸我豹哥守。",
      "師父來了？…咳，我剛好路過。",
    ],
  },
  {
    id: "dragon", name: "薪薪", role: "黃奶龍・敲鼓賺薪薪", gender: "female",
    voiceLabel: "女聲・活潑嘴砲", pitch: 1.55, rate: 1.16, volume: 1, voiceSeed: 10,
    skin: "#ffd93d", hair: "#ffd93d", hairStyle: "short",
    top: "#3d6db5", top2: "#fff3c4", bottom: "#3d6db5", shoe: "#f5c542",
    accessory: "none", pattern: "plain", height: 1, build: 1,
    lines: [
      "師父師父！今天賺薪薪了嗎！",
      "咚咚咚！夜市開攤啦！",
      "豹哥裝酷，我負責可愛，分工完美。",
      "珍珠奶茶半糖去冰，謝謝阿晴姐！",
    ],
  },
];

export const ALL_NPC_PERSONAS = [...NPC_PERSONAS, ...MASCOT_PERSONAS];
export function npcPersona(id: string): NpcPersona | undefined {
  return ALL_NPC_PERSONAS.find((p) => p.id === id);
}

/** 逐人語音：男女聲線分開挑裝置聲音，每人 pitch/rate/volume 與挑聲序號不同。
 *  回傳實際使用的聲音說明（證據），無語音裝置時誠實回報。 */
export function speakNpc(persona: NpcPersona, line: string): string {
  try {
    const synth = window.speechSynthesis;
    if (!synth) return "這台裝置沒有語音合成，只顯示台詞。";
    synth.cancel();
    const utter = new SpeechSynthesisUtterance(line);
    utter.lang = "zh-TW";
    utter.pitch = persona.pitch;
    utter.rate = persona.rate;
    utter.volume = persona.volume;
    const all = synth.getVoices();
    const zh = [
      ...all.filter((v) => v.lang.toLowerCase() === "zh-tw"),
      ...all.filter((v) => v.lang.toLowerCase().startsWith("zh") && v.lang.toLowerCase() !== "zh-tw"),
    ];
    const femaleHint = /female|woman|mei|ting|ya|hui|yuki|sin-ji|meijia|hsiao|yating/i;
    const maleHint = /male|man|yun|kang|zhi|wei|li-mu|yunyang|yunjian/i;
    const hint = persona.gender === "female" ? femaleHint : maleHint;
    const matched = zh.filter((v) => hint.test(v.name));
    const pool = matched.length ? matched : zh;
    const picked = pool.length ? pool[persona.voiceSeed % pool.length] : undefined;
    if (picked) utter.voice = picked;
    synth.speak(utter);
    return picked
      ? `正在用「${picked.name}」說話・音高 ${persona.pitch}・語速 ${persona.rate}`
      : `裝置沒有中文聲音，用預設聲線・音高 ${persona.pitch}・語速 ${persona.rate}`;
  } catch {
    return "語音啟動失敗，只顯示台詞。";
  }
}
export function stopNpcSpeech() {
  try { window.speechSynthesis?.cancel(); } catch { /* 略過 */ }
}

// ---------------- 細緻居民繪製（原點在腳底中央，單位約 100 高）----------------
function limb(
  ctx: CanvasRenderingContext2D,
  x0: number, y0: number, x1: number, y1: number, x2: number, y2: number,
  w0: number, w1: number, color: string,
) {
  ctx.strokeStyle = color; ctx.lineCap = "round"; ctx.lineJoin = "round";
  ctx.lineWidth = w0;
  ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
  ctx.lineWidth = w1;
  ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
}
function shade(hex: string, f: number): string {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.min(255, Math.round(((n >> 16) & 255) * f));
  const g = Math.min(255, Math.round(((n >> 8) & 255) * f));
  const b = Math.min(255, Math.round((n & 255) * f));
  return `rgb(${r},${g},${b})`;
}

export interface NpcDrawOpts {
  walking: boolean; waving: boolean; speaking: boolean; phase: number;
}

export function drawHumanNpc(
  ctx: CanvasRenderingContext2D, p: NpcPersona, t: number, opts: NpcDrawOpts,
) {
  const gait = opts.walking ? Math.sin(t * 7.2 + opts.phase) : 0;
  const gait2 = opts.walking ? Math.cos(t * 7.2 + opts.phase) : 0;
  const bob = opts.walking ? Math.abs(Math.sin(t * 7.2 + opts.phase)) * 1.6 : Math.sin(t * 1.9 + opts.phase) * 0.5;
  const sway = opts.walking ? gait * 1.1 : Math.sin(t * 1.4 + opts.phase) * 0.4;
  const B = p.build;
  ctx.save();
  ctx.scale(p.height, p.height);
  ctx.translate(sway * 0.4, -bob);

  // ---- 腿：髖→膝→踝，走路邁步、膝蓋彎曲、鞋跟鞋尖 ----
  const legSwing = gait * 7.5;
  const drawLeg = (side: -1 | 1, swing: number, lift: number) => {
    const hipX = side * 4.6 * B, hipY = -46;
    const kneeX = hipX + swing * 0.55, kneeY = -25 - lift * 2.2;
    const ankX = hipX + swing, ankY = -3.4 - lift * 3.4;
    const legColor = p.dress ? p.skin : p.bottom;
    limb(ctx, hipX, hipY, kneeX, kneeY, ankX, ankY, 7.4 * B, 5.6 * B, legColor);
    if (!p.dress) { // 褲管收口
      ctx.strokeStyle = shade(p.bottom, 0.78); ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.moveTo(ankX - 2.8, ankY - 2.4); ctx.lineTo(ankX + 2.8, ankY - 2.4); ctx.stroke();
    }
    // 鞋：鞋面+鞋底+鞋尖朝前
    ctx.fillStyle = p.shoe;
    ctx.beginPath();
    ctx.ellipse(ankX + 1.8, ankY + 0.6, 5.2, 2.7, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#f6efe2";
    ctx.beginPath(); ctx.ellipse(ankX + 1.8, ankY + 2.6, 5.4, 1.25, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = "rgba(255,255,255,0.75)"; ctx.lineWidth = 0.9;
    ctx.beginPath(); ctx.moveTo(ankX - 0.6, ankY - 1.2); ctx.lineTo(ankX + 2.4, ankY - 0.4); ctx.stroke();
  };
  drawLeg(-1, legSwing, Math.max(0, gait2));
  drawLeg(1, -legSwing, Math.max(0, -gait2));

  // ---- 裙裝 ----
  if (p.dress) {
    ctx.fillStyle = p.dress;
    ctx.beginPath();
    ctx.moveTo(-7.6 * B, -52); ctx.lineTo(7.6 * B, -52);
    ctx.quadraticCurveTo(13.5 * B, -34, 12.6 * B, -27.5);
    ctx.quadraticCurveTo(0, -24.2, -12.6 * B, -27.5);
    ctx.quadraticCurveTo(-13.5 * B, -34, -7.6 * B, -52);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = shade(p.dress, 0.8);
    ctx.beginPath();
    ctx.moveTo(0, -52); ctx.lineTo(7.6 * B, -52);
    ctx.quadraticCurveTo(13.5 * B, -34, 12.6 * B, -27.5);
    ctx.quadraticCurveTo(6, -25.6, 0, -25.2);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = "rgba(255,255,255,0.4)"; ctx.lineWidth = 1;
    for (const fx of [-7, -3.5, 3.5, 7]) {
      ctx.beginPath(); ctx.moveTo(fx * B * 0.7, -50);
      ctx.quadraticCurveTo(fx * B * 1.25, -38, fx * B * 1.35, -28.4); ctx.stroke();
    }
  }

  // ---- 後髮（在軀幹後，不遮衣服）----
  if (p.hairStyle === "long" || p.hairStyle === "bob") {
    ctx.fillStyle = p.hair;
    const len = p.hairStyle === "long" ? -46 : -58;
    ctx.beginPath();
    ctx.moveTo(-8.8, -93);
    ctx.quadraticCurveTo(-11.4, -72, -9.6, len);
    ctx.quadraticCurveTo(0, len + 4.5, 9.6, len);
    ctx.quadraticCurveTo(11.4, -72, 8.8, -93);
    ctx.quadraticCurveTo(0, -100, -8.8, -93);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = shade(p.hair, 1.45); ctx.lineWidth = 1; ctx.lineCap = "round";
    for (const hx of [-6.5, -3, 3, 6.5]) {
      ctx.beginPath(); ctx.moveTo(hx, -88);
      ctx.quadraticCurveTo(hx * 1.18, -70, hx * 1.1, len + 3); ctx.stroke();
    }
  }
  if (p.hairStyle === "ponytail") {
    ctx.strokeStyle = p.hair; ctx.lineCap = "round"; ctx.lineWidth = 5.6;
    const swayTail = Math.sin(t * (opts.walking ? 7.2 : 2.2) + opts.phase) * 2.6;
    ctx.beginPath(); ctx.moveTo(5.4, -95.5);
    ctx.quadraticCurveTo(13 + swayTail, -84, 11.5 + swayTail, -66); ctx.stroke();
  }

  // ---- 背包（在軀幹後）----
  if (p.accessory === "backpack") {
    ctx.fillStyle = "#e2543e";
    ctx.beginPath(); ctx.roundRect(-13.5 * B, -70, 6.5, 17, 3); ctx.fill();
    ctx.fillStyle = "#b53a28";
    ctx.beginPath(); ctx.roundRect(-13.5 * B, -70, 6.5, 6, 3); ctx.fill();
  }

  // ---- 軀幹：肩→胸→腰→髖曲線，外套敞開+內搭+紋理 ----
  const shW = 10.6 * B, waistW = 7.4 * B, hipW = 9 * B;
  const torsoPath = () => {
    ctx.beginPath();
    ctx.moveTo(-shW, -72);
    ctx.quadraticCurveTo(-shW - 0.6, -60, -waistW, -53);
    ctx.quadraticCurveTo(-hipW, -48.5, -hipW + 0.6, -44.5);
    ctx.lineTo(hipW - 0.6, -44.5);
    ctx.quadraticCurveTo(hipW, -48.5, waistW, -53);
    ctx.quadraticCurveTo(shW + 0.6, -60, shW, -72);
    ctx.quadraticCurveTo(0, -76.5, -shW, -72);
    ctx.closePath();
  };
  torsoPath(); ctx.fillStyle = p.top; ctx.fill();
  ctx.save(); torsoPath(); ctx.clip();
  // 右側陰影（等角光影）
  ctx.fillStyle = "rgba(30,20,40,0.16)";
  ctx.fillRect(2.5, -78, shW, 36);
  // 服裝紋理
  if (p.pattern === "dots") {
    ctx.fillStyle = "rgba(255,255,255,0.5)";
    for (let y = -72; y < -45; y += 6) for (let x = -10; x < 11; x += 6) {
      ctx.beginPath(); ctx.arc(x + ((y / 6) % 2) * 3, y, 1.05, 0, Math.PI * 2); ctx.fill();
    }
  } else if (p.pattern === "stripes") {
    ctx.fillStyle = "rgba(255,255,255,0.42)";
    for (let y = -74; y < -44; y += 7) ctx.fillRect(-shW - 1, y, shW * 2 + 2, 2.1);
  } else if (p.pattern === "check") {
    ctx.strokeStyle = "rgba(255,255,255,0.34)"; ctx.lineWidth = 1.1;
    for (let x = -12; x < 13; x += 5.5) { ctx.beginPath(); ctx.moveTo(x, -78); ctx.lineTo(x, -43); ctx.stroke(); }
    for (let y = -75; y < -43; y += 5.5) { ctx.beginPath(); ctx.moveTo(-shW - 1, y); ctx.lineTo(shW + 1, y); ctx.stroke(); }
  }
  // 內搭 V 領
  ctx.fillStyle = p.top2;
  ctx.beginPath();
  ctx.moveTo(-4.6, -75.5); ctx.lineTo(4.6, -75.5); ctx.lineTo(1.6, -58); ctx.lineTo(-1.6, -58);
  ctx.closePath(); ctx.fill();
  ctx.restore();
  // 外套翻領+拉鍊+鈕扣+口袋
  for (const sd of [-1, 1] as const) {
    ctx.fillStyle = shade(p.top, 0.84);
    ctx.beginPath();
    ctx.moveTo(sd * 4.4, -75.4); ctx.lineTo(sd * 8.6 * B, -71);
    ctx.lineTo(sd * 5.2, -63); ctx.lineTo(sd * 2.4, -69.5);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = "rgba(40,26,16,0.35)"; ctx.lineWidth = 0.9;
    ctx.beginPath(); ctx.roundRect(sd * 6.4 * B - 2.6, -51.5, 5.2, 4.2, 1.2); ctx.stroke();
  }
  ctx.strokeStyle = "rgba(40,26,16,0.5)"; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(0, -58); ctx.lineTo(0, -45.5); ctx.stroke();
  ctx.fillStyle = "#f6efe2";
  for (const by of [-55, -50.5, -46.5]) {
    ctx.beginPath(); ctx.arc(0, by, 1.05, 0, Math.PI * 2); ctx.fill();
  }
  // 腰帶+皮帶扣
  ctx.fillStyle = "#4e3520";
  ctx.beginPath(); ctx.roundRect(-hipW + 0.4, -47.6, hipW * 2 - 0.8, 3.4, 1.6); ctx.fill();
  ctx.fillStyle = "#c9973f";
  ctx.beginPath(); ctx.roundRect(-2.2, -47.3, 4.4, 2.9, 0.9); ctx.fill();
  // 圍裙（阿晴）
  if (p.accessory === "tray") {
    ctx.fillStyle = "#fff6e0";
    ctx.beginPath();
    ctx.moveTo(-6.4, -66); ctx.lineTo(6.4, -66); ctx.lineTo(8, -45); ctx.lineTo(-8, -45);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = "#e2543e"; ctx.fillRect(-6.4, -66, 12.8, 2.6);
    ctx.strokeStyle = "rgba(180,120,70,0.55)"; ctx.lineWidth = 0.9;
    ctx.beginPath(); ctx.roundRect(-3.4, -54, 6.8, 5.4, 1.4); ctx.stroke();
  }
  // 斜背包
  if (p.accessory === "bag") {
    ctx.strokeStyle = "#6e4520"; ctx.lineWidth = 2.2;
    ctx.beginPath(); ctx.moveTo(8 * B, -72); ctx.lineTo(-10.5 * B, -50); ctx.stroke();
    ctx.fillStyle = "#8a5a2b";
    ctx.beginPath(); ctx.roundRect(-16 * B, -54, 9.5, 11, 2.4); ctx.fill();
    ctx.fillStyle = "#6e4520";
    ctx.beginPath(); ctx.roundRect(-16 * B, -54, 9.5, 4.4, 2.2); ctx.fill();
    ctx.fillStyle = "#c9973f";
    ctx.beginPath(); ctx.arc(-11.2 * B, -49.4, 1.3, 0, Math.PI * 2); ctx.fill();
  }
  // 圍巾
  if (p.accessory === "scarf") {
    ctx.fillStyle = "#e8b84b";
    ctx.beginPath(); ctx.ellipse(0, -73.5, 7.6, 3.4, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#d9a53e";
    ctx.beginPath(); ctx.roundRect(3.4, -73, 4.6, 13, 2); ctx.fill();
    ctx.strokeStyle = "#b9822e"; ctx.lineWidth = 0.9;
    for (let i = 0; i < 3; i++) {
      ctx.beginPath(); ctx.moveTo(4.2 + i * 1.4, -60); ctx.lineTo(4.2 + i * 1.4, -57.6); ctx.stroke();
    }
  }

  // ---- 手臂：肩→肘→手，走路擺臂、停步揮手、手指 ----
  const armSwing = gait * 6.4;
  const drawHand = (hx: number, hy: number, spread: number) => {
    ctx.fillStyle = p.skin;
    ctx.beginPath(); ctx.ellipse(hx, hy, 2.5, 3.1, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = p.skin; ctx.lineCap = "round"; ctx.lineWidth = 1.25;
    for (let f = 0; f < 4; f++) {
      const fx = hx - 1.9 + f * 1.28;
      ctx.beginPath(); ctx.moveTo(fx, hy + 2.2);
      ctx.lineTo(fx + (f - 1.5) * spread, hy + 5.4 - Math.abs(f - 1.5) * 0.7); ctx.stroke();
    }
  };
  const drawArm = (side: -1 | 1, swing: number, wave: boolean) => {
    const shX = side * (shW - 0.6), shY = -70.5;
    let elX: number, elY: number, haX: number, haY: number;
    if (wave) {
      const wob = Math.sin(t * 8.5 + opts.phase) * 3.4;
      elX = shX + side * 6.4; elY = -76;
      haX = elX + side * 2.2 + wob; haY = -90.5;
    } else if (p.accessory === "tray" && side === 1) {
      elX = shX + 5.6; elY = -60; haX = shX + 10.6; haY = -61.5 + Math.sin(t * 2.4) * 0.8;
    } else {
      elX = shX + side * 2.6 + swing * 0.45; elY = -58.5;
      haX = elX + side * 1.1 + swing; haY = -47.5;
    }
    limb(ctx, shX, shY, elX, elY, haX, haY, 6.6 * B, 4.9 * B, p.top);
    // 前臂膚色（袖口以下）
    const fx = elX + (haX - elX) * 0.42, fy = elY + (haY - elY) * 0.42;
    ctx.strokeStyle = p.skin; ctx.lineCap = "round"; ctx.lineWidth = 4.3 * B;
    ctx.beginPath(); ctx.moveTo(fx, fy); ctx.lineTo(haX, haY); ctx.stroke();
    if (p.accessory === "watch" && side === -1) {
      ctx.strokeStyle = "#2c2c34"; ctx.lineWidth = 2.6;
      ctx.beginPath(); ctx.moveTo(haX - 1.6, haY - 4.6); ctx.lineTo(haX + 1.8, haY - 3.8); ctx.stroke();
      ctx.fillStyle = "#c9973f";
      ctx.beginPath(); ctx.arc(haX + 0.4, haY - 4.6, 1.7, 0, Math.PI * 2); ctx.fill();
    }
    if (p.accessory === "bracelet" && side === 1 && !wave) {
      ctx.strokeStyle = "#c9973f"; ctx.lineWidth = 1.8;
      ctx.beginPath(); ctx.moveTo(haX - 1.8, haY - 4.2); ctx.lineTo(haX + 1.8, haY - 3.6); ctx.stroke();
    }
    drawHand(haX, haY + (wave ? -2.6 : 1.6), wave ? 0.85 : 0.28);
    return { haX, haY };
  };
  drawArm(-1, -armSwing, false);
  const rightHand = drawArm(1, armSwing, opts.waving);
  // 托盤+搖飲（阿晴，揮手時不端）
  if (p.accessory === "tray" && !opts.waving) {
    const tx = rightHand.haX + 1.5, ty = rightHand.haY - 2.4;
    ctx.fillStyle = "#9aa5ad";
    ctx.beginPath(); ctx.ellipse(tx, ty, 8.6, 2.3, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#ffb347";
    ctx.beginPath(); ctx.roundRect(tx - 3.4, ty - 10.5, 6.8, 10, 1.6); ctx.fill();
    ctx.fillStyle = "#5c3a1e";
    for (const [px, py] of [[-1.8, -2.2], [0.6, -1.6], [2, -2.6]] as const) {
      ctx.beginPath(); ctx.arc(tx + px, ty + py, 1.15, 0, Math.PI * 2); ctx.fill();
    }
    ctx.strokeStyle = "#e2543e"; ctx.lineWidth = 1.9; ctx.lineCap = "round";
    ctx.beginPath(); ctx.moveTo(tx + 1.2, ty - 10.5); ctx.lineTo(tx + 3.6, ty - 16); ctx.stroke();
  }

  // ---- 脖子與頭：五官、髮型、表情 ----
  ctx.fillStyle = shade(p.skin, 0.92);
  ctx.beginPath(); ctx.roundRect(-3, -80.5, 6, 7.5, 2.6); ctx.fill();
  const headTilt = opts.waving ? Math.sin(t * 2.6 + opts.phase) * 0.045 : gait * 0.02;
  ctx.save();
  ctx.translate(0, -80);
  ctx.rotate(headTilt);
  // 臉型：額頭→顴骨→下巴
  ctx.fillStyle = p.skin;
  ctx.beginPath();
  ctx.moveTo(0, -17.6);
  ctx.quadraticCurveTo(8.4, -17.2, 8.2, -8.5);
  ctx.quadraticCurveTo(8, -1.5, 4.6, 2.6);
  ctx.quadraticCurveTo(0, 5.4, -4.6, 2.6);
  ctx.quadraticCurveTo(-8, -1.5, -8.2, -8.5);
  ctx.quadraticCurveTo(-8.4, -17.2, 0, -17.6);
  ctx.closePath(); ctx.fill();
  // 耳朵+耳環
  for (const sd of [-1, 1] as const) {
    ctx.fillStyle = p.skin;
    ctx.beginPath(); ctx.ellipse(sd * 8.2, -6.4, 1.9, 2.9, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = "rgba(160,100,70,0.55)"; ctx.lineWidth = 0.8;
    ctx.beginPath(); ctx.arc(sd * 8.2, -6.4, 1.1, -1.1, 1.1); ctx.stroke();
    if (p.accessory === "earrings" || p.gender === "female") {
      ctx.strokeStyle = "#c9973f"; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.arc(sd * 8.4, -2.2, 1.55, 0, Math.PI * 2); ctx.stroke();
    }
  }
  // 腮紅
  ctx.fillStyle = p.gender === "female" ? "rgba(240,140,120,0.42)" : "rgba(240,140,120,0.2)";
  for (const sd of [-1, 1] as const) {
    ctx.beginPath(); ctx.ellipse(sd * 5.1, -2.7, 2.3, 1.45, 0, 0, Math.PI * 2); ctx.fill();
  }
  // 眉毛
  ctx.strokeStyle = shade(p.hair === "#cfcfcf" || p.hair === "#9a9a9a" ? "#8a8a8a" : p.hair, 0.95);
  ctx.lineCap = "round"; ctx.lineWidth = p.gender === "female" ? 1.15 : 1.55;
  for (const sd of [-1, 1] as const) {
    ctx.beginPath();
    ctx.moveTo(sd * 1.7, -10.6);
    ctx.quadraticCurveTo(sd * 3.9, -11.7, sd * 5.9, -10.7);
    ctx.stroke();
  }
  // 眼睛：眼白、虹膜、瞳孔、高光、眼瞼、睫毛、眨眼
  const blink = (t * 0.42 + opts.phase) % 3.9 > 3.76 ? 0.14 : 1;
  for (const sd of [-1, 1] as const) {
    const ex = sd * 3.75, ey = -8.1;
    ctx.fillStyle = "#ffffff";
    ctx.beginPath(); ctx.ellipse(ex, ey, 1.85, 1.55 * blink, 0, 0, Math.PI * 2); ctx.fill();
    if (blink > 0.5) {
      ctx.fillStyle = "#3a2412";
      ctx.beginPath(); ctx.arc(ex, ey + 0.12, 0.98, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#17100a";
      ctx.beginPath(); ctx.arc(ex, ey + 0.12, 0.5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#ffffff";
      ctx.beginPath(); ctx.arc(ex + 0.34, ey - 0.3, 0.3, 0, Math.PI * 2); ctx.fill();
    }
    ctx.strokeStyle = "#2c1c10"; ctx.lineWidth = 0.85;
    ctx.beginPath(); ctx.arc(ex, ey - 0.25, 1.95, Math.PI * 1.12, Math.PI * 1.88); ctx.stroke();
    if (p.gender === "female") {
      ctx.lineWidth = 0.75;
      for (let l = 0; l < 3; l++) {
        ctx.beginPath();
        ctx.moveTo(ex + sd * (1.25 + l * 0.42), ey - 1.25 + l * 0.34);
        ctx.lineTo(ex + sd * (1.95 + l * 0.5), ey - 2 + l * 0.4);
        ctx.stroke();
      }
    }
    if (p.elder) { // 眼角細紋
      ctx.strokeStyle = "rgba(150,95,65,0.6)"; ctx.lineWidth = 0.65;
      ctx.beginPath(); ctx.moveTo(ex + sd * 2.1, ey + 0.4); ctx.lineTo(ex + sd * 3.1, ey + 0.9); ctx.stroke();
    }
  }
  // 鼻樑、鼻頭、鼻翼
  ctx.strokeStyle = "rgba(165,105,72,0.75)"; ctx.lineWidth = 0.95; ctx.lineCap = "round";
  ctx.beginPath(); ctx.moveTo(0.35, -8.2); ctx.quadraticCurveTo(0.95, -5.4, 0.25, -4.1); ctx.stroke();
  ctx.fillStyle = shade(p.skin, 0.94);
  ctx.beginPath(); ctx.ellipse(0, -3.85, 1.55, 1.05, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "rgba(120,72,48,0.8)";
  for (const sd of [-1, 1] as const) {
    ctx.beginPath(); ctx.arc(sd * 0.82, -3.55, 0.34, 0, Math.PI * 2); ctx.fill();
  }
  // 鬍子（阿伯）
  if (p.beard) {
    ctx.fillStyle = "rgba(190,190,190,0.92)";
    ctx.beginPath();
    ctx.moveTo(-5.6, -2.4);
    ctx.quadraticCurveTo(-5.2, 3.8, 0, 6.4);
    ctx.quadraticCurveTo(5.2, 3.8, 5.6, -2.4);
    ctx.quadraticCurveTo(2.8, -0.6, 0, -0.9);
    ctx.quadraticCurveTo(-2.8, -0.6, -5.6, -2.4);
    ctx.closePath(); ctx.fill();
  }
  // 嘴唇：說話開合
  const mouthOpen = opts.speaking ? 0.55 + Math.abs(Math.sin(t * 10.5 + opts.phase)) * 1.5 : 0.32;
  ctx.fillStyle = p.gender === "female" ? "#c05a6a" : "#96604e";
  ctx.beginPath(); ctx.ellipse(0, -0.55, 2.35, 0.72 + mouthOpen * 0.42, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#6e342e";
  ctx.beginPath(); ctx.ellipse(0, -0.42, 1.55, mouthOpen * 0.62, 0, 0, Math.PI * 2); ctx.fill();
  if (opts.speaking && mouthOpen > 1.15) {
    ctx.fillStyle = "#ffffff";
    ctx.beginPath(); ctx.roundRect(-1.35, -1.15, 2.7, 0.85, 0.4); ctx.fill();
  }
  ctx.strokeStyle = "rgba(122,64,56,0.85)"; ctx.lineWidth = 0.8;
  ctx.beginPath(); ctx.arc(0, -1.15, 2.75, Math.PI * 0.18, Math.PI * 0.82); ctx.stroke();
  // 眼鏡
  if (p.accessory === "glasses") {
    ctx.strokeStyle = "#2c2c34"; ctx.lineWidth = 1.05;
    for (const sd of [-1, 1] as const) {
      ctx.beginPath(); ctx.roundRect(sd * 3.75 - 2.75, -10.4, 5.5, 4.7, 1.7); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(sd * 6.5, -9.3); ctx.lineTo(sd * 8.3, -8.4); ctx.stroke();
    }
    ctx.beginPath(); ctx.moveTo(-1, -9.2); ctx.lineTo(1, -9.2); ctx.stroke();
  }
  // ---- 髮型（前髮、髮絲、包頭、帽子）----
  const hairLight = shade(p.hair.startsWith("#") ? p.hair : "#3a2c22", 1.45);
  if (p.hairStyle === "cap") {
    ctx.fillStyle = "#22304a";
    ctx.beginPath(); ctx.arc(0, -12.6, 8.9, Math.PI * 0.98, Math.PI * 2.02); ctx.fill();
    ctx.fillStyle = "#e2543e";
    ctx.beginPath(); ctx.ellipse(1.2, -12.9, 10.6, 2.5, 0.03, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#ffffff";
    ctx.beginPath(); ctx.arc(0, -16.4, 2.1, 0, Math.PI * 2); ctx.fill();
  } else if (p.hairStyle === "buzz") {
    ctx.fillStyle = p.hair;
    ctx.beginPath(); ctx.arc(0, -11.4, 8.55, Math.PI * 1.02, Math.PI * 1.98); ctx.fill();
  } else {
    ctx.fillStyle = p.hair;
    ctx.beginPath();
    ctx.moveTo(-8.7, -10.5);
    ctx.quadraticCurveTo(-8.9, -18.6, 0, -19.3);
    ctx.quadraticCurveTo(8.9, -18.6, 8.7, -10.5);
    ctx.quadraticCurveTo(6.4, -14.6, 3.2, -13.7);
    ctx.quadraticCurveTo(0.4, -15.2, -3.4, -13.9);
    ctx.quadraticCurveTo(-6.6, -14.8, -8.7, -10.5);
    ctx.closePath(); ctx.fill();
    // 髮絲束
    ctx.strokeStyle = hairLight; ctx.lineWidth = 1; ctx.lineCap = "round";
    for (let i = 0; i < 7; i++) {
      const x = -6.6 + i * 2.2;
      ctx.beginPath(); ctx.moveTo(x, -17.6 + Math.abs(i - 3) * 0.55);
      ctx.quadraticCurveTo(x + 1.1, -15.2, x + 0.4, -13.2); ctx.stroke();
    }
    // 鬢角
    ctx.fillStyle = p.hair;
    for (const sd of [-1, 1] as const) {
      ctx.beginPath(); ctx.roundRect(sd * 8.1 - 1.05, -11.6, 2.1, p.gender === "female" ? 7.5 : 4.6, 1); ctx.fill();
    }
  }
  if (p.hairStyle === "bun" || p.hairStyle === "graybun") {
    ctx.fillStyle = p.hair;
    ctx.beginPath(); ctx.arc(0, -20.6, 4.7, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = hairLight; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.arc(0, -20.6, 3.2, Math.PI * 1.1, Math.PI * 1.75); ctx.stroke();
    ctx.strokeStyle = "#c9973f"; ctx.lineWidth = 1.5; ctx.lineCap = "round";
    ctx.beginPath(); ctx.moveTo(-5.6, -22.4); ctx.lineTo(5.6, -18.9); ctx.stroke();
    ctx.fillStyle = "#e2543e";
    ctx.beginPath(); ctx.arc(5.9, -18.7, 1.55, 0, Math.PI * 2); ctx.fill();
  }
  if (p.hairStyle === "ponytail") {
    ctx.fillStyle = "#ff6b9d";
    ctx.beginPath(); ctx.arc(5.4, -15.5, 1.9, 0, Math.PI * 2); ctx.fill();
  }
  if (p.hairStyle === "curly") {
    ctx.fillStyle = p.hair;
    for (const [cx, cy, r] of [[-6.4, -15.8, 3.4], [-2.6, -18.2, 3.8], [1.8, -18.6, 3.9], [6, -16.4, 3.5], [8, -12.6, 2.9], [-8.1, -12.4, 2.9]] as const) {
      ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill();
    }
  }
  ctx.restore(); // head
  ctx.restore(); // body
}

/** 正面特寫：等角小鎮場景打底，居民走路擺臂+揮手+說話嘴動（逐位證據畫面） */
export function NpcPortrait({
  persona, speaking, animate = true, className,
}: {
  persona: NpcPersona; speaking: boolean; animate?: boolean; className?: string;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  const speakingRef = useRef(speaking);
  speakingRef.current = speaking;
  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const W = 260, H = 310, dpr = 2;
    canvas.width = W * dpr; canvas.height = H * dpr;
    let raf = 0;
    const draw = (now: number) => {
      const t = now / 1000;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      // 天空
      const sky = ctx.createLinearGradient(0, 0, 0, H);
      sky.addColorStop(0, "#8fd0e8"); sky.addColorStop(0.55, "#cdeef2"); sky.addColorStop(1, "#fdf3d8");
      ctx.fillStyle = sky; ctx.fillRect(0, 0, W, H);
      // 太陽與雲
      ctx.fillStyle = "#ffd93d";
      ctx.beginPath(); ctx.arc(222, 42, 19, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "rgba(255,255,255,0.92)";
      for (const [cx, cy] of [[52, 44], [150, 30]] as const) {
        ctx.beginPath();
        ctx.ellipse(cx, cy, 27, 11, 0, 0, Math.PI * 2);
        ctx.ellipse(cx + 18, cy + 3, 20, 9, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      // 等角小鎮屋舍（原創簡化量體）
      const house = (x: number, y: number, w: number, h: number, wall: string, roof: string) => {
        ctx.fillStyle = shade(wall, 0.82);
        ctx.beginPath();
        ctx.moveTo(x + w, y); ctx.lineTo(x + w + 13, y - 9); ctx.lineTo(x + w + 13, y + h - 9); ctx.lineTo(x + w, y + h);
        ctx.closePath(); ctx.fill();
        ctx.fillStyle = wall; ctx.fillRect(x, y, w, h);
        ctx.fillStyle = roof;
        ctx.beginPath();
        ctx.moveTo(x - 5, y + 2); ctx.lineTo(x + w / 2 + 6, y - h * 0.42); ctx.lineTo(x + w + 18, y - 7);
        ctx.lineTo(x + w + 5, y + 2); ctx.closePath(); ctx.fill();
        ctx.fillStyle = "#fff3c4";
        ctx.fillRect(x + w * 0.16, y + h * 0.24, w * 0.24, h * 0.3);
        ctx.fillRect(x + w * 0.58, y + h * 0.24, w * 0.24, h * 0.3);
        ctx.fillStyle = "#6e4a2c";
        ctx.fillRect(x + w * 0.4, y + h * 0.58, w * 0.22, h * 0.42);
      };
      house(8, 128, 58, 62, "#f6d8a8", "#c94f4f");
      house(188, 118, 52, 72, "#cfe4f2", "#3d6db5");
      house(96, 104, 44, 48, "#f2e3c6", "#57a773");
      // 樹
      for (const [tx, ty] of [[82, 196], [196, 202]] as const) {
        ctx.fillStyle = "#6e4a2c"; ctx.fillRect(tx - 3, ty - 26, 6, 28);
        ctx.fillStyle = "#3e9a5c";
        ctx.beginPath(); ctx.arc(tx, ty - 42, 21, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "#57b877";
        ctx.beginPath(); ctx.arc(tx - 11, ty - 32, 14, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.arc(tx + 12, ty - 33, 13, 0, Math.PI * 2); ctx.fill();
      }
      // 等角地面與街道
      ctx.fillStyle = "#8fd07a";
      ctx.beginPath();
      ctx.moveTo(0, 208); ctx.lineTo(W / 2, 178); ctx.lineTo(W, 208); ctx.lineTo(W, H); ctx.lineTo(0, H);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = "#e8ddc4";
      ctx.beginPath();
      ctx.moveTo(88, H); ctx.lineTo(122, 196); ctx.lineTo(150, 196); ctx.lineTo(196, H);
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = "rgba(255,255,255,0.85)"; ctx.lineWidth = 3; ctx.setLineDash([9, 9]);
      ctx.beginPath(); ctx.moveTo(140, H); ctx.lineTo(136, 200); ctx.stroke();
      ctx.setLineDash([]);
      // 影子
      ctx.fillStyle = "rgba(40,60,30,0.28)";
      ctx.beginPath(); ctx.ellipse(W / 2 + 4, 292, 46, 10, 0, 0, Math.PI * 2); ctx.fill();
      // 居民正面特寫
      ctx.save();
      ctx.translate(W / 2, 290);
      ctx.scale(2.02, 2.02);
      drawHumanNpc(ctx, persona, t, {
        walking: true, waving: true, speaking: speakingRef.current, phase: persona.voiceSeed * 1.37,
      });
      ctx.restore();
      if (animate) raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, [persona, animate]);
  return (
    <canvas
      ref={ref}
      role="img"
      aria-label={`${persona.name}正面特寫：${persona.role}，走路擺臂揮手說話`}
      className={className}
      style={{ width: "100%", height: "auto", display: "block" }}
    />
  );
}
