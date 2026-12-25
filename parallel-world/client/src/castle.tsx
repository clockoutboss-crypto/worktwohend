// 專屬開發者商標宣告: 温小玉♪(´ε｀ )偷懶一下_yhn
// 王國城堡本體：原創魔法城堡（尖塔暖窗・黃昏湖山），學電影橋段氛圍不抄任何 IP 造型名稱。
// 第一視角走過湖橋進大門 -> 走廊 -> 大廳 -> 樓梯 -> 二樓七門房間；搖桿/拖曳轉頭/不穿牆；
// 拍照存圖商標角落；居民人類樣貌走動，豹哥薪薪陪逛。地圖收進出國門，不當首屏。
import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { DOORS, type DoorKey } from "./island";

const TRADEMARK = "温小玉♪(´ε｀ )偷懶一下_yhn";
const DOOR_X = [-10.5, -7, -3.5, 0, 3.5, 7, 10.5];
const GALLERY_Y = 4.5;

interface Collider { x0: number; x1: number; z0: number; z1: number; y0: number; y1: number }

function floorY(x: number, z: number): number {
  if (z <= -26 && Math.abs(x) <= 12.6) return GALLERY_Y;
  if (Math.abs(x) <= 3.2 && z < -19.5 && z > -26) {
    return Math.min(GALLERY_Y, ((-19.5 - z) / 6.5) * GALLERY_Y);
  }
  return 0;
}
function zoneOf(x: number, z: number): string {
  if (z > 2) return "王國城堡・湖橋";
  if (z > -8) return "王國城堡・大門走廊";
  if (z > -19.5) return "王國城堡・大廳";
  if (z > -26) return Math.abs(x) <= 3.2 ? "王國城堡・樓梯" : "王國城堡・大廳";
  if (z > -32) return "王國城堡・二樓走廊";
  const i = DOOR_X.findIndex((dx) => Math.abs(x - dx) <= 1.75);
  const d = i >= 0 ? DOORS[i] : undefined;
  return d ? `王國城堡・${d.name}房間` : "王國城堡・七門房間";
}

function std(color: string, rough = 0.85, metal = 0): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal });
}
function glow(color: string, intensity = 1.6): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    color, emissive: color, emissiveIntensity: intensity, roughness: 0.4,
  });
}

function stoneTexture(): THREE.CanvasTexture {
  const c = document.createElement("canvas"); c.width = c.height = 256;
  const g = c.getContext("2d")!;
  g.fillStyle = "#8d8578"; g.fillRect(0, 0, 256, 256);
  const rows = 8, bh = 256 / rows;
  for (let r = 0; r < rows; r++) {
    const off = r % 2 ? 32 : 0;
    for (let x = -1; x < 5; x++) {
      const v = 118 + ((r * 37 + x * 53) % 40);
      g.fillStyle = `rgb(${v + 18},${v + 6},${v - 12})`;
      g.fillRect(x * 64 + off + 2, r * bh + 2, 60, bh - 4);
      g.fillStyle = "rgba(255,240,210,0.10)";
      g.fillRect(x * 64 + off + 2, r * bh + 2, 60, 4);
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
function woodTexture(): THREE.CanvasTexture {
  const c = document.createElement("canvas"); c.width = c.height = 256;
  const g = c.getContext("2d")!;
  g.fillStyle = "#6e4a2c"; g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 8; i++) {
    g.fillStyle = i % 2 ? "#7a5330" : "#654326";
    g.fillRect(0, i * 32, 256, 30);
    g.strokeStyle = "rgba(40,22,8,0.55)"; g.lineWidth = 2;
    g.beginPath(); g.moveTo(0, i * 32); g.lineTo(256, i * 32); g.stroke();
    g.strokeStyle = "rgba(50,30,12,0.35)"; g.lineWidth = 1;
    for (let k = 0; k < 5; k++) {
      const y = i * 32 + 5 + k * 6;
      g.beginPath(); g.moveTo(0, y);
      g.bezierCurveTo(80, y + 2, 170, y - 2, 256, y + 1); g.stroke();
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
function signTexture(title: string, sub: string, color: string): THREE.CanvasTexture {
  const c = document.createElement("canvas"); c.width = 512; c.height = 192;
  const g = c.getContext("2d")!;
  g.fillStyle = "rgba(24,16,10,0.92)";
  g.beginPath(); g.roundRect(6, 6, 500, 180, 36); g.fill();
  g.strokeStyle = color; g.lineWidth = 8;
  g.beginPath(); g.roundRect(12, 12, 488, 168, 30); g.stroke();
  g.textAlign = "center";
  g.fillStyle = "#fff3da";
  g.font = "900 74px 'PingFang TC','Microsoft JhengHei',sans-serif";
  g.fillText(title, 256, 92);
  g.fillStyle = color;
  g.font = "800 42px 'PingFang TC','Microsoft JhengHei',sans-serif";
  g.fillText(sub, 256, 152);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
function stainedTexture(hue: string): THREE.CanvasTexture {
  const c = document.createElement("canvas"); c.width = 128; c.height = 320;
  const g = c.getContext("2d")!;
  const grad = g.createLinearGradient(0, 0, 0, 320);
  grad.addColorStop(0, "#ffe9b0"); grad.addColorStop(0.55, hue); grad.addColorStop(1, "#7a4a8c");
  g.fillStyle = grad;
  g.beginPath();
  g.moveTo(6, 320); g.lineTo(6, 70); g.quadraticCurveTo(64, -30, 122, 70); g.lineTo(122, 320);
  g.closePath(); g.fill();
  g.strokeStyle = "rgba(30,20,40,0.8)"; g.lineWidth = 5;
  for (let i = 1; i < 4; i++) { g.beginPath(); g.moveTo(i * 32, 40); g.lineTo(i * 32, 320); g.stroke(); }
  for (let i = 1; i < 6; i++) { g.beginPath(); g.moveTo(0, i * 54); g.lineTo(128, i * 54); g.stroke(); }
  g.fillStyle = "rgba(255,246,200,0.95)";
  g.beginPath(); g.arc(64, 96, 24, 0, Math.PI * 2); g.fill();
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// ---- 人類居民：真人比例（頭身約 1:7）、膚色髮型衣服各異、關節走路擺臂邁步 ----
export interface NpcPersona {
  name: string; gender: "female" | "male"; pitch: number; rate: number; lines: string[];
}
interface Human {
  group: THREE.Group; head: THREE.Group; eyes: THREE.Mesh[]; umbrella: THREE.Group;
  mouth: THREE.Group; chest: THREE.Mesh; pauseUntil: number;
  armL: THREE.Group; armR: THREE.Group;
  foreL: THREE.Group; foreR: THREE.Group;
  legL: THREE.Group; legR: THREE.Group; shinL: THREE.Group; shinR: THREE.Group;
  bubble: THREE.Sprite; bubbleCanvas: HTMLCanvasElement; bubbleTex: THREE.CanvasTexture;
  persona: NpcPersona; lineIdx: number; speakUntil: number; greeted: boolean;
  path: [number, number][]; seg: number; t: number; speed: number; phase: number;
}
function drawBubble(h: Pick<Human, "bubbleCanvas" | "bubbleTex" | "persona">, text: string) {
  const g = h.bubbleCanvas.getContext("2d")!;
  g.clearRect(0, 0, 512, 240);
  g.fillStyle = "rgba(255,250,238,0.96)";
  g.beginPath(); g.roundRect(8, 8, 496, 178, 42); g.fill();
  g.beginPath(); g.moveTo(226, 184); g.lineTo(286, 184); g.lineTo(256, 230); g.closePath(); g.fill();
  g.strokeStyle = "rgba(120,84,40,0.55)"; g.lineWidth = 4;
  g.beginPath(); g.roundRect(10, 10, 492, 174, 40); g.stroke();
  g.textAlign = "center";
  g.fillStyle = "#8e2434";
  g.font = "900 34px 'PingFang TC','Microsoft JhengHei',sans-serif";
  g.fillText(h.persona.name, 256, 54);
  g.fillStyle = "#33261a";
  g.font = "800 34px 'PingFang TC','Microsoft JhengHei',sans-serif";
  // 完整台詞三行內顯示，不截斷
  const rows: string[] = [];
  for (let i = 0; i < text.length && rows.length < 3; i += 14) rows.push(text.slice(i, i + 14));
  rows.forEach((row, i) => g.fillText(row, 256, 92 + i * 36));
  h.bubbleTex.needsUpdate = true;
}
function clothTexture(base: string, female: boolean): THREE.CanvasTexture {
  const c = document.createElement("canvas"); c.width = c.height = 128;
  const g = c.getContext("2d")!;
  g.fillStyle = base; g.fillRect(0, 0, 128, 128);
  g.fillStyle = "rgba(255,255,255,0.16)";
  if (female) {
    for (let y = 10; y < 128; y += 26) for (let x = 10; x < 128; x += 26) {
      g.beginPath(); g.arc(x + ((y / 26) % 2) * 12, y, 3.4, 0, Math.PI * 2); g.fill();
    }
  } else {
    for (let x = 0; x < 128; x += 18) g.fillRect(x, 0, 5, 128);
  }
  g.fillStyle = "rgba(0,0,0,0.12)";
  for (let y = 0; y < 128; y += 4) g.fillRect(0, y, 128, 1);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(2, 2);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
function makeHuman(
  skin: string, hair: string, top: string, bottom: string,
  style: {
    female: boolean; hairStyle: "long" | "bun" | "short" | "cap" | "bob"; dress?: string; height: number;
    accessory: "bag" | "glasses" | "scarf" | "watch" | "earrings" | "cap2"; shoe: string;
  },
  persona: NpcPersona,
): Omit<Human, "path" | "seg" | "t" | "speed" | "phase" | "lineIdx" | "speakUntil" | "greeted"> {
  const group = new THREE.Group();
  group.scale.setScalar(style.height);
  const skinMat = new THREE.MeshStandardMaterial({ color: skin, roughness: 0.52 });
  const hairMat = std(hair, 0.88);
  const topMat = new THREE.MeshStandardMaterial({ map: clothTexture(top, style.female), roughness: 0.85 });
  const bottomMat = std(bottom, 0.88);
  // 軀幹：Lathe 曲線（肩→胸→腰→髖）橢圓截面，不再是木頭圓筒
  const seed = [...persona.name].reduce((a, ch) => a + ch.charCodeAt(0), 0);
  const profile: [number, number][] = [
    [0.148, 0.8], [0.162, 0.88], [0.138, 0.99], [0.142, 1.08],
    [0.172, 1.24], [0.19, 1.37], [0.175, 1.45], [0.1, 1.52],
  ];
  const torso = new THREE.Mesh(
    new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), 22), topMat);
  torso.scale.set(style.female ? 1.16 : 1.3, 1, 0.76);
  torso.castShadow = true; group.add(torso);
  const chest = new THREE.Mesh(new THREE.SphereGeometry(0.185, 18, 12), topMat);
  chest.scale.set(style.female ? 1.14 : 1.3, 0.82, 0.78); chest.position.y = 1.39; group.add(chest);
  // 外套敞開兩片 + V 領肌膚 + 拉鍊線，衣服有層次不是一塊布
  const jacketMat = new THREE.MeshStandardMaterial({ map: clothTexture(top, style.female), color: "#b9b9b9", roughness: 0.88 });
  for (const sd of [-1, 1]) {
    const panel = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.5, 0.03), jacketMat);
    panel.position.set(sd * 0.108, 1.18, 0.115); panel.rotation.y = sd * 0.42; panel.rotation.z = sd * 0.05;
    panel.castShadow = true; group.add(panel);
    const lapel = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.2, 0.03), jacketMat);
    lapel.position.set(sd * 0.085, 1.42, 0.135); lapel.rotation.y = sd * 0.5; lapel.rotation.z = sd * 0.35;
    group.add(lapel);
  }
  const vneck = new THREE.Mesh(new THREE.CircleGeometry(0.075, 3), skinMat);
  vneck.scale.set(0.85, 1.5, 1); vneck.position.set(0, 1.4, 0.148); vneck.rotation.z = Math.PI;
  group.add(vneck);
  const zipper = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.34, 0.012), std("#3a3a42", 0.45, 0.5));
  zipper.position.set(0, 1.08, 0.15); group.add(zipper);
  const hips = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.165, 0.24, 14), style.dress ? std(style.dress, 0.85) : bottomMat);
  hips.scale.set(1.22, 1, 0.82); hips.position.y = 0.84; group.add(hips);
  if (style.dress) {
    const skirt = new THREE.Mesh(new THREE.CylinderGeometry(0.165, 0.285, 0.52, 20, 1, true), std(style.dress, 0.88));
    skirt.position.y = 0.62; skirt.castShadow = true; group.add(skirt);
  }
  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.085, 0.028, 8, 16), std("#f2ead8", 0.8));
  collar.position.y = 1.47; collar.rotation.x = Math.PI / 2 - 0.25; group.add(collar);
  const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.165, 0.17, 0.07, 14), std("#4e3520", 0.7));
  belt.scale.set(1.24, 1, 0.8); belt.position.y = 0.95; group.add(belt);
  const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.055, 0.03), goldPin());
  buckle.position.set(0, 0.95, 0.145); group.add(buckle);
  for (let b = 0; b < 3; b++) {
    const btn = new THREE.Mesh(new THREE.SphereGeometry(0.016, 8, 6), std("#f2ead8", 0.4));
    btn.position.set(0, 1.34 - b * 0.14, 0.158 - b * 0.012); group.add(btn);
  }
  if (style.accessory === "bag") {
    const bag = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.28, 0.09), std("#8a5a2b", 0.8));
    bag.position.set(-0.34, 0.92, 0.02); bag.castShadow = true; group.add(bag);
    const strap = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.62, 0.02), std("#6e4520", 0.8));
    strap.position.set(-0.2, 1.24, 0.1); strap.rotation.z = 0.55; group.add(strap);
  }
  if (style.accessory === "scarf") {
    const scarf = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.045, 8, 18), std("#e8b84b", 0.9));
    scarf.position.y = 1.46; scarf.rotation.x = Math.PI / 2 - 0.2; group.add(scarf);
    const tail = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.34, 0.03), std("#d9a53e", 0.9));
    tail.position.set(0.12, 1.22, 0.15); tail.rotation.z = 0.12; group.add(tail);
  }
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.065, 0.14, 10), skinMat);
  neck.position.y = 1.52; group.add(neck);
  // 頭與五官：頭組可轉向師父、點頭、眨眼（近距離看得到臉）
  const headGroup = new THREE.Group(); headGroup.position.y = 1.52; group.add(headGroup);
  const eyes: THREE.Mesh[] = [];
  const faceW = 0.86 + (seed % 5) * 0.022; // 每人臉型寬窄不同
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.152, 28, 22), skinMat);
  head.scale.set(faceW, 1.14, 0.97); head.position.y = 0.18; head.castShadow = true; headGroup.add(head);
  const jaw = new THREE.Mesh(new THREE.SphereGeometry(0.105, 18, 14), skinMat);
  jaw.scale.set(faceW * 0.94, 0.92, 0.9); jaw.position.set(0, 0.072, 0.032); headGroup.add(jaw);
  const chin = new THREE.Mesh(new THREE.SphereGeometry(0.045, 12, 10), skinMat);
  chin.scale.set(1, 0.8, 0.9); chin.position.set(0, 0.018, 0.085); headGroup.add(chin);
  for (const sd of [-1, 1]) { // 顴骨微隆，臉有骨相不是一顆球
    const cheekbone = new THREE.Mesh(new THREE.SphereGeometry(0.05, 12, 10), skinMat);
    cheekbone.scale.set(0.9, 0.65, 0.32);
    cheekbone.position.set(sd * 0.086, 0.148, 0.088); headGroup.add(cheekbone);
  }
  for (const sd of [-1, 1]) {
    const eyeWhite = new THREE.Mesh(new THREE.SphereGeometry(0.021, 12, 10), std("#ffffff", 0.28));
    eyeWhite.scale.set(1.18, 1.02, 0.5); eyeWhite.position.set(sd * 0.054, 0.205, 0.132); headGroup.add(eyeWhite);
    const iris = new THREE.Mesh(new THREE.SphereGeometry(0.0125, 12, 10),
      std(["#3a2412", "#241610", "#4a2f18", "#2e2018"][seed % 4]!, 0.22));
    iris.position.set(sd * 0.054, 0.205, 0.148); headGroup.add(iris); eyes.push(iris);
    const glint = new THREE.Mesh(new THREE.SphereGeometry(0.005, 6, 6), std("#ffffff", 0.2));
    glint.position.set(sd * 0.054 + 0.005, 0.212, 0.158); headGroup.add(glint);
    const lid = new THREE.Mesh(new THREE.TorusGeometry(0.024, 0.005, 6, 14, Math.PI), std("#2c1c10", 0.7));
    lid.position.set(sd * 0.054, 0.222, 0.145); headGroup.add(lid);
    if (style.female) for (let l = 0; l < 3; l++) {
      const lash = new THREE.Mesh(new THREE.BoxGeometry(0.004, 0.02, 0.004), std("#1c1410", 0.7));
      lash.position.set(sd * (0.072 + l * 0.004), 0.232 - l * 0.006, 0.14);
      lash.rotation.z = sd * (0.5 + l * 0.25); headGroup.add(lash);
    }
    const brow = new THREE.Mesh(new THREE.BoxGeometry(0.058, 0.011, 0.012), hairMat);
    brow.position.set(sd * 0.056, 0.262, 0.138); brow.rotation.z = -sd * 0.1; headGroup.add(brow);
    const ear = new THREE.Mesh(new THREE.SphereGeometry(0.033, 10, 8), skinMat);
    ear.scale.set(0.45, 1.05, 0.7); ear.position.set(sd * 0.14, 0.175, 0); headGroup.add(ear);
    if (style.accessory === "earrings" || style.female) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.018, 0.005, 6, 14), goldPin());
      ring.position.set(sd * 0.148, 0.125, 0.005); ring.rotation.y = Math.PI / 2; headGroup.add(ring);
    }
    const cheek = new THREE.Mesh(new THREE.SphereGeometry(0.034, 10, 8),
      new THREE.MeshStandardMaterial({ color: "#f0a08a", roughness: 0.85, transparent: true, opacity: style.female ? 0.34 : 0.16 }));
    cheek.scale.set(1, 0.62, 0.32); cheek.position.set(sd * 0.084, 0.128, 0.118); headGroup.add(cheek);
  }
  // 鼻樑+鼻頭+鼻翼，說話時嘴會動（mouth 組由動畫驅動）
  const bridge = new THREE.Mesh(new THREE.CapsuleGeometry(0.0095, 0.04, 3, 8), skinMat);
  bridge.position.set(0, 0.185, 0.136); bridge.rotation.x = 0.22; headGroup.add(bridge);
  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.019, 12, 10), skinMat);
  nose.scale.set(1.15, 0.85, 1); nose.position.set(0, 0.142, 0.15); headGroup.add(nose);
  for (const sd of [-1, 1]) {
    const wing = new THREE.Mesh(new THREE.SphereGeometry(0.013, 8, 8), skinMat);
    wing.position.set(sd * 0.024, 0.132, 0.142); headGroup.add(wing);
  }
  const mouth = new THREE.Group(); mouth.position.set(0, 0.088, 0.13); headGroup.add(mouth);
  const lipMat = std(style.female ? "#c05a6a" : "#96604e", 0.48);
  for (const [ly, lr] of [[0.009, 0.02], [-0.007, 0.023]] as const) {
    const lip = new THREE.Mesh(new THREE.SphereGeometry(lr, 14, 10), lipMat);
    lip.scale.set(1.35, 0.45, 0.55); lip.position.set(0, ly, 0.004); mouth.add(lip);
  }
  const smile = new THREE.Mesh(new THREE.TorusGeometry(0.031, 0.0038, 6, 18, Math.PI * 0.72),
    std("#7a4038", 0.55));
  smile.position.set(0, 0.016, 0.012); smile.rotation.z = Math.PI * 1.14; mouth.add(smile);
  if (style.accessory === "glasses") {
    for (const sd of [-1, 1]) {
      const lens = new THREE.Mesh(new THREE.TorusGeometry(0.042, 0.006, 6, 20), std("#2c2c34", 0.4, 0.4));
      lens.position.set(sd * 0.056, 0.205, 0.15); headGroup.add(lens);
      const temple = new THREE.Mesh(new THREE.BoxGeometry(0.005, 0.005, 0.13), std("#2c2c34", 0.4));
      temple.position.set(sd * 0.1, 0.22, 0.08); headGroup.add(temple);
    }
    const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.006, 0.006), std("#2c2c34", 0.4));
    bridge.position.set(0, 0.215, 0.15); headGroup.add(bridge);
  }
  // 髮型：髮量層次 + 髮絲束，不再一顆光頭罩
  const hairCap = new THREE.Mesh(
    new THREE.SphereGeometry(0.163, 20, 14, 0, Math.PI * 2, 0, Math.PI * (style.hairStyle === "short" || style.hairStyle === "cap" ? 0.44 : 0.6)),
    hairMat);
  hairCap.scale.set(0.94, 1.12, 1); hairCap.position.set(0, 0.205, -0.014); headGroup.add(hairCap);
  const hairLight = new THREE.MeshStandardMaterial({
    color: new THREE.Color(hair).offsetHSL(0, 0.02, 0.13), roughness: 0.82,
  });
  for (let i = 0; i < 11; i++) {
    const a = -1.25 + i * 0.25;
    const strand = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.013 + (i % 3) * 0.0025, 0.045 + (i % 4) * 0.012, 3, 7),
      i % 3 === 1 ? hairLight : hairMat);
    strand.position.set(Math.sin(a) * 0.13, 0.29 - Math.abs(a) * 0.038, Math.cos(a) * 0.1 - 0.034);
    strand.rotation.z = -a * 0.62; strand.rotation.x = 0.72;
    headGroup.add(strand);
  }
  if (style.hairStyle !== "cap") { // 瀏海斜分髮片 + 鬢角
    for (let i = 0; i < 5; i++) {
      const fringe = new THREE.Mesh(new THREE.CapsuleGeometry(0.0125, 0.026, 3, 7),
        i % 2 ? hairLight : hairMat);
      fringe.position.set(-0.085 + i * 0.042, 0.292 - Math.abs(i - 2) * 0.008, 0.122);
      fringe.rotation.z = 0.5 - i * 0.16; fringe.rotation.x = 0.58;
      headGroup.add(fringe);
    }
    for (const sd of [-1, 1]) {
      const sideburn = new THREE.Mesh(new THREE.CapsuleGeometry(0.016, 0.05, 3, 7), hairMat);
      sideburn.position.set(sd * 0.128, 0.19, 0.055); headGroup.add(sideburn);
    }
  }
  if (style.hairStyle === "long" || style.hairStyle === "bob") {
    const back = new THREE.Mesh(new THREE.CapsuleGeometry(0.14, style.hairStyle === "long" ? 0.44 : 0.17, 4, 12), hairMat);
    back.scale.set(1.05, 1, 0.6);
    back.position.set(0, style.hairStyle === "long" ? -0.1 : 0.04, -0.105);
    back.castShadow = true; headGroup.add(back);
    for (const sd of [-1, 1]) {
      const side = new THREE.Mesh(new THREE.CapsuleGeometry(0.042, style.hairStyle === "long" ? 0.32 : 0.13, 3, 8), hairMat);
      side.position.set(sd * 0.14, style.hairStyle === "long" ? -0.02 : 0.08, 0.02); headGroup.add(side);
    }
  }
  if (style.hairStyle === "bun") {
    const bun = new THREE.Mesh(new THREE.SphereGeometry(0.085, 14, 10), hairMat);
    bun.position.set(0, 0.385, -0.07); headGroup.add(bun);
    const pin = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.24, 6), goldPin());
    pin.rotation.z = Math.PI / 2.4; pin.position.set(0, 0.385, -0.07); headGroup.add(pin);
  }
  if (style.hairStyle === "cap") {
    const capTop = new THREE.Mesh(new THREE.SphereGeometry(0.166, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.44), std(top, 0.85));
    capTop.scale.set(0.95, 1.06, 1); capTop.position.set(0, 0.22, -0.01); headGroup.add(capTop);
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.15, 0.02, 16, 1, false, -0.7, 1.4), std(top, 0.85));
    brim.position.set(0, 0.255, 0.13); headGroup.add(brim);
  }
  // 手臂：上臂+前臂肘關節；腿：大腿+小腿膝關節
  const mkArm = (sd: number) => {
    const shoulder = new THREE.Group(); shoulder.position.set(sd * 0.24, 1.42, 0);
    const deltoid = new THREE.Mesh(new THREE.SphereGeometry(0.068, 14, 12), topMat);
    deltoid.scale.set(1, 1.15, 1); deltoid.position.y = -0.03; shoulder.add(deltoid);
    const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.044, 0.27, 12), topMat);
    upper.position.y = -0.16; upper.castShadow = true; shoulder.add(upper);
    const cuff = new THREE.Mesh(new THREE.TorusGeometry(0.046, 0.014, 8, 14), jacketMat);
    cuff.position.y = -0.29; cuff.rotation.x = Math.PI / 2; shoulder.add(cuff);
    const fore = new THREE.Group(); fore.position.y = -0.3; shoulder.add(fore);
    const foreMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.043, 0.033, 0.25, 12), skinMat);
    foreMesh.position.y = -0.125; fore.add(foreMesh);
    if (style.accessory === "watch" && sd < 0) {
      const watch = new THREE.Mesh(new THREE.TorusGeometry(0.04, 0.013, 8, 16), std("#2c2c34", 0.45, 0.4));
      watch.position.y = -0.22; watch.rotation.x = Math.PI / 2; fore.add(watch);
      const dial = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.012, 14), goldPin());
      dial.position.set(0, -0.22, 0.042); dial.rotation.x = Math.PI / 2; fore.add(dial);
    }
    // 手掌 + 四指 + 拇指，揮手看得到手指不是一顆球
    const palm = new THREE.Mesh(new THREE.SphereGeometry(0.048, 12, 10), skinMat);
    palm.scale.set(0.82, 1.2, 0.5); palm.position.y = -0.3; fore.add(palm);
    for (let f = 0; f < 4; f++) {
      const finger = new THREE.Mesh(new THREE.CapsuleGeometry(0.0095, 0.038 - Math.abs(f - 1.5) * 0.007, 3, 7), skinMat);
      finger.position.set(-0.027 + f * 0.018, -0.385, 0.004);
      finger.rotation.z = (f - 1.5) * 0.09;
      fore.add(finger);
    }
    const thumb = new THREE.Mesh(new THREE.CapsuleGeometry(0.011, 0.032, 3, 7), skinMat);
    thumb.position.set(-sd * 0.042, -0.33, 0.012); thumb.rotation.z = sd * 0.7; fore.add(thumb);
    shoulder.rotation.z = sd * 0.09;
    group.add(shoulder);
    return { shoulder, fore };
  };
  const mkLeg = (sd: number) => {
    const hip = new THREE.Group(); hip.position.set(sd * 0.095, 0.8, 0);
    const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.058, 0.4, 14), style.dress ? skinMat : bottomMat);
    thigh.position.y = -0.2; thigh.castShadow = true; hip.add(thigh);
    const knee = new THREE.Mesh(new THREE.SphereGeometry(0.056, 12, 10), style.dress ? skinMat : bottomMat);
    knee.position.set(0, -0.4, 0.012); hip.add(knee);
    const shin = new THREE.Group(); shin.position.y = -0.4; hip.add(shin);
    const shinMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.04, 0.36, 14), style.dress ? skinMat : bottomMat);
    shinMesh.position.y = -0.18; shin.add(shinMesh);
    if (!style.dress) { // 褲管收口
      const hem = new THREE.Mesh(new THREE.TorusGeometry(0.045, 0.012, 8, 14), bottomMat);
      hem.position.y = -0.35; hem.rotation.x = Math.PI / 2; shin.add(hem);
    }
    const shoe = new THREE.Mesh(new THREE.SphereGeometry(0.085, 14, 10), std(style.shoe, 0.5));
    shoe.scale.set(0.62, 0.42, 1.45);
    shoe.position.set(0, -0.375, 0.045); shin.add(shoe);
    const sole = new THREE.Mesh(new THREE.BoxGeometry(0.095, 0.028, 0.24), std("#f2ead8", 0.7));
    sole.position.set(0, -0.405, 0.05); shin.add(sole);
    group.add(hip);
    return { hip, shin };
  };
  const aL = mkArm(-1), aR = mkArm(1), lL = mkLeg(-1), lR = mkLeg(1);
  // 雨傘：真下雨時戶外居民撐傘（天氣連動行為）
  const umbrella = new THREE.Group();
  const canopy = new THREE.Mesh(new THREE.ConeGeometry(0.62, 0.24, 14, 1, true),
    new THREE.MeshStandardMaterial({ color: top, roughness: 0.7, side: THREE.DoubleSide }));
  canopy.position.y = 2.12; umbrella.add(canopy);
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.85, 6), std("#2c2c34", 0.5, 0.5));
  shaft.position.set(0.18, 1.72, 0.05); shaft.rotation.z = 0.18; umbrella.add(shaft);
  umbrella.visible = false;
  group.add(umbrella);
  // 對話泡泡
  const bubbleCanvas = document.createElement("canvas");
  bubbleCanvas.width = 512; bubbleCanvas.height = 240;
  const bubbleTex = new THREE.CanvasTexture(bubbleCanvas);
  bubbleTex.colorSpace = THREE.SRGBColorSpace;
  const bubble = new THREE.Sprite(new THREE.SpriteMaterial({ map: bubbleTex, transparent: true, depthTest: false }));
  bubble.scale.set(1.62, 0.76, 1);
  bubble.position.y = 2.24;
  bubble.visible = false;
  bubble.renderOrder = 20;
  group.add(bubble);
  return {
    group, head: headGroup, eyes, umbrella, mouth, chest, pauseUntil: 0,
    armL: aL.shoulder, armR: aR.shoulder, foreL: aL.fore, foreR: aR.fore,
    legL: lL.hip, legR: lR.hip, shinL: lL.shin, shinR: lR.shin,
    bubble, bubbleCanvas, bubbleTex, persona,
  };
}
function goldPin(): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({ color: "#c9973f", roughness: 0.35, metalness: 0.75 });
}

// ---- 豹哥：深紫黑雲豹，金眼青領巾，護目鏡耳機 ----
function makeLeopard(): { group: THREE.Group; legs: THREE.Group[]; tail: THREE.Group; head: THREE.Group } {
  const group = new THREE.Group();
  const fur = std("#2c2138", 0.75);
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.34, 0.85, 6, 14), fur);
  body.rotation.x = Math.PI / 2; body.position.y = 0.78; body.castShadow = true; group.add(body);
  // 大塊雲斑（紫光透皺紋）
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2;
    const spot = new THREE.Mesh(new THREE.SphereGeometry(0.11 + (i % 3) * 0.03, 8, 6),
      new THREE.MeshStandardMaterial({ color: "#5b3a7d", roughness: 0.6, emissive: "#3d2360", emissiveIntensity: 0.5 }));
    spot.scale.set(1, 0.35, 1);
    spot.position.set(Math.sin(a) * 0.3, 0.78 + Math.cos(a) * 0.3, -0.45 + (i % 5) * 0.24);
    group.add(spot);
  }
  const head = new THREE.Group(); head.position.set(0, 1.02, 0.72); group.add(head);
  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.3, 18, 14), fur);
  skull.castShadow = true; head.add(skull);
  const muzzle = new THREE.Mesh(new THREE.SphereGeometry(0.17, 14, 10), std("#3d2d4d", 0.7));
  muzzle.scale.set(1, 0.8, 1.1); muzzle.position.set(0, -0.08, 0.24); head.add(muzzle);
  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 8), std("#17101f", 0.4));
  nose.position.set(0, -0.02, 0.42); head.add(nose);
  for (const s of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.2, 8), fur);
    ear.position.set(s * 0.18, 0.3, -0.02); ear.rotation.z = -s * 0.25; head.add(ear);
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.045, 10, 8), glow("#ffd23d", 2.2));
    eye.position.set(s * 0.13, 0.08, 0.26); head.add(eye);
    // 耳機
    const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.07, 14), std("#1c2733", 0.5, 0.3));
    cup.rotation.z = Math.PI / 2; cup.position.set(s * 0.3, 0.12, 0); head.add(cup);
  }
  // 護目鏡推額頭
  const goggle = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.045, 8, 20), std("#8a5a2b", 0.5, 0.4));
  goggle.position.set(0, 0.24, 0.16); goggle.rotation.x = 1.1; head.add(goggle);
  // 青領巾
  const scarf = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.09, 8, 18), std("#1fa8a0", 0.85));
  scarf.position.set(0, 0.82, 0.52); scarf.rotation.x = Math.PI / 2 - 0.25; group.add(scarf);
  const scarfTail = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.42, 0.05), std("#178a83", 0.85));
  scarfTail.position.set(0.24, 0.55, 0.42); scarfTail.rotation.z = 0.2; group.add(scarfTail);
  const legs: THREE.Group[] = [];
  for (const [lx, lz] of [[-0.2, 0.42], [0.2, 0.42], [-0.2, -0.45], [0.2, -0.45]] as const) {
    const pivot = new THREE.Group(); pivot.position.set(lx, 0.66, lz);
    const leg = new THREE.Mesh(new THREE.CapsuleGeometry(0.1, 0.42, 3, 8), fur);
    leg.position.y = -0.3; leg.castShadow = true; pivot.add(leg);
    const paw = new THREE.Mesh(new THREE.SphereGeometry(0.12, 10, 8), fur);
    paw.scale.set(1, 0.6, 1.25); paw.position.set(0, -0.6, 0.05); pivot.add(paw);
    group.add(pivot); legs.push(pivot);
  }
  const tail = new THREE.Group(); tail.position.set(0, 0.92, -0.72); group.add(tail);
  const tailMesh = new THREE.Mesh(new THREE.CapsuleGeometry(0.07, 0.7, 3, 8), fur);
  tailMesh.position.set(0, 0.3, -0.18); tailMesh.rotation.x = 0.7; tail.add(tailMesh);
  return { group, legs, tail, head };
}

// ---- 薪薪：黃奶龍，牛仔外套，尖角墨鏡推頭頂，雙鼓棒 ----
function makeXinxin(): { group: THREE.Group; armL: THREE.Group; armR: THREE.Group; body: THREE.Group } {
  const group = new THREE.Group();
  const body = new THREE.Group(); group.add(body);
  const belly = new THREE.Mesh(new THREE.SphereGeometry(0.42, 20, 16), std("#ffd94d", 0.65));
  belly.scale.set(1, 1.12, 0.95); belly.position.y = 0.62; belly.castShadow = true; body.add(belly);
  const tummy = new THREE.Mesh(new THREE.SphereGeometry(0.3, 16, 12), std("#fff3c4", 0.7));
  tummy.scale.set(0.85, 1.05, 0.55); tummy.position.set(0, 0.55, 0.24); body.add(tummy);
  // 牛仔外套（敞開兩片 + 袖子）
  for (const s of [-1, 1]) {
    const panel = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.62, 0.07), std("#3d6ea5", 0.85));
    panel.position.set(s * 0.3, 0.72, 0.3); panel.rotation.y = s * 0.5; body.add(panel);
  }
  const back = new THREE.Mesh(new THREE.SphereGeometry(0.44, 16, 12, Math.PI * 0.7, Math.PI * 0.6, 0.5, 1.9),
    std("#3d6ea5", 0.85));
  back.scale.set(1, 1.12, 0.95); back.position.y = 0.62; body.add(back);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.36, 20, 16), std("#ffd94d", 0.65));
  head.position.y = 1.28; head.castShadow = true; body.add(head);
  const snout = new THREE.Mesh(new THREE.SphereGeometry(0.18, 14, 10), std("#ffe98a", 0.65));
  snout.scale.set(1.15, 0.8, 0.9); snout.position.set(0, 1.16, 0.28); body.add(snout);
  for (const s of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.045, 10, 8), std("#241a12", 0.35));
    eye.position.set(s * 0.14, 1.36, 0.32); body.add(eye);
    const cheek = new THREE.Mesh(new THREE.SphereGeometry(0.07, 10, 8),
      new THREE.MeshStandardMaterial({ color: "#ff9d7a", roughness: 0.8, transparent: true, opacity: 0.75 }));
    cheek.scale.set(1, 0.7, 0.4); cheek.position.set(s * 0.27, 1.2, 0.26); body.add(cheek);
    const horn = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.2, 8), std("#fff3c4", 0.6));
    horn.position.set(s * 0.2, 1.62, 0); horn.rotation.z = -s * 0.3; body.add(horn);
    const foot = new THREE.Mesh(new THREE.SphereGeometry(0.15, 12, 8), std("#f5c93d", 0.7));
    foot.scale.set(1, 0.55, 1.3); foot.position.set(s * 0.2, 0.08, 0.1); body.add(foot);
  }
  // 黑色實心尖角墨鏡推頭頂
  const shades = new THREE.Group(); shades.position.set(0, 1.58, 0.2); shades.rotation.x = -0.35; body.add(shades);
  for (const s of [-1, 1]) {
    const lens = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.3, 4), std("#14141c", 0.3, 0.2));
    lens.scale.set(1, 1, 0.35); lens.rotation.z = s * (Math.PI / 2 + 0.35);
    lens.position.x = s * 0.17; shades.add(lens);
  }
  const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.045, 0.04), std("#14141c", 0.3));
  shades.add(bridge);
  const mkArm = (s: number) => {
    const pivot = new THREE.Group(); pivot.position.set(s * 0.42, 0.92, 0.05);
    const sleeve = new THREE.Mesh(new THREE.CapsuleGeometry(0.1, 0.2, 3, 8), std("#3d6ea5", 0.85));
    sleeve.position.y = -0.14; pivot.add(sleeve);
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 8), std("#ffd94d", 0.65));
    hand.position.y = -0.34; pivot.add(hand);
    const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.028, 0.5, 8), std("#d9a45b", 0.6));
    stick.position.set(0, -0.42, 0.16); stick.rotation.x = 1.15; pivot.add(stick);
    const tip = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 8), std("#e8c07a", 0.6));
    tip.position.set(0, -0.52, 0.38); pivot.add(tip);
    pivot.rotation.z = s * 0.35;
    body.add(pivot);
    return pivot;
  };
  const armL = mkArm(-1), armR = mkArm(1);
  const tail = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.55, 10), std("#ffd94d", 0.65));
  tail.position.set(0, 0.32, -0.45); tail.rotation.x = -1.9; body.add(tail);
  return { group, armL, armR, body };
}

// ---- 城堡場景建構 ----
interface CastleWorld {
  humans: Human[];
  leopard: ReturnType<typeof makeLeopard>;
  xinxin: ReturnType<typeof makeXinxin>;
  colliders: Collider[];
  flames: THREE.Mesh[];
  chandeliers: THREE.Group[];
  flags: THREE.Mesh[];
  fireflies: THREE.Points;
  portal: THREE.Mesh;
}

function buildCastle(scene: THREE.Scene): CastleWorld {
  const colliders: Collider[] = [];
  const stoneTex = stoneTexture(); stoneTex.repeat.set(3, 2);
  const stone = new THREE.MeshStandardMaterial({ map: stoneTex, roughness: 0.92 });
  const stoneDark = std("#6f675c", 0.95);
  const slate = std("#2e3350", 0.8);
  const slate2 = std("#3a3f63", 0.8);
  const woodTex = woodTexture();
  const wood = new THREE.MeshStandardMaterial({ map: woodTex, roughness: 0.85 });
  const woodDark = std("#4e3520", 0.85);
  const gold = std("#c9973f", 0.35, 0.75);
  const warmWin = glow("#ffb45e", 1.35);
  const warmWin2 = glow("#ffd98a", 1.15);

  const box = (
    mat: THREE.Material, x: number, y: number, z: number,
    sx: number, sy: number, sz: number, collide = false,
  ): THREE.Mesh => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), mat);
    m.position.set(x, y, z);
    m.castShadow = Math.max(sx, sy, sz) > 1.4; m.receiveShadow = true;
    scene.add(m);
    if (collide) {
      colliders.push({
        x0: x - sx / 2, x1: x + sx / 2, z0: z - sz / 2, z1: z + sz / 2,
        y0: y - sy / 2, y1: y + sy / 2,
      });
    }
    return m;
  };
  const cyl = (
    mat: THREE.Material, x: number, y: number, z: number,
    rTop: number, rBot: number, h: number, seg = 18,
  ): THREE.Mesh => {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(rTop, rBot, h, seg), mat);
    m.position.set(x, y, z);
    m.castShadow = true; m.receiveShadow = true;
    scene.add(m);
    return m;
  };
  const cone = (mat: THREE.Material, x: number, y: number, z: number, r: number, h: number, seg = 18) => {
    const m = new THREE.Mesh(new THREE.ConeGeometry(r, h, seg), mat);
    m.position.set(x, y, z); m.castShadow = true;
    scene.add(m);
    return m;
  };
  const windowPlane = (x: number, y: number, z: number, w = 0.85, h = 1.5, ry = 0, mat: THREE.Material = warmWin) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
    m.position.set(x, y, z); m.rotation.y = ry;
    scene.add(m);
    const frame = new THREE.Mesh(new THREE.BoxGeometry(w + 0.16, h + 0.16, 0.06), stoneDark);
    frame.position.set(x, y, z); frame.rotation.y = ry;
    frame.translateZ(-0.045);
    scene.add(frame);
    return m;
  };
  const tower = (x: number, z: number, r: number, h: number, spireH: number) => {
    cyl(stone, x, h / 2, z, r * 0.92, r, h, 20);
    cyl(stoneDark, x, h + 0.35, z, r * 1.12, r * 1.05, 0.7, 20);
    cone(slate, x, h + 0.7 + spireH / 2, z, r * 1.18, spireH, 20);
    const finial = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 8), gold);
    finial.position.set(x, h + 0.7 + spireH + 0.15, z); scene.add(finial);
    for (let lvl = 0; lvl < Math.floor(h / 4.2); lvl++) {
      for (const a of [-0.55, 0, 0.55]) {
        const wx = x + Math.sin(a) * (r * 0.95 + 0.03);
        const wz = z + Math.cos(a) * (r * 0.95 + 0.03);
        windowPlane(wx, 3.4 + lvl * 4.2, wz, 0.7, 1.25, a, lvl % 2 ? warmWin2 : warmWin);
      }
    }
    colliders.push({ x0: x - r, x1: x + r, z0: z - r, z1: z + r, y0: 0, y1: h });
  };

  // ===== 天空黃昏 / 星星 / 月亮 / 霧 =====
  scene.fog = new THREE.Fog(0x39406e, 90, 320);
  const sky = new THREE.Mesh(
    new THREE.SphereGeometry(420, 24, 16),
    new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false,
      vertexShader: "varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }",
      fragmentShader: `varying vec3 vP;
        void main(){
          float h = normalize(vP).y;
          vec3 top = vec3(0.10,0.14,0.34);
          vec3 mid = vec3(0.42,0.32,0.55);
          vec3 hor = vec3(0.98,0.58,0.38);
          vec3 c = h > 0.28 ? mix(mid, top, smoothstep(0.28,0.75,h))
                             : mix(hor, mid, smoothstep(-0.04,0.28,h));
          gl_FragColor = vec4(c,1.0);
        }`,
    }),
  );
  scene.add(sky);
  const starGeo = new THREE.BufferGeometry();
  const starPos: number[] = [];
  for (let i = 0; i < 700; i++) {
    const a = Math.random() * Math.PI * 2, e = 0.25 + Math.random() * 1.2, r = 400;
    starPos.push(Math.cos(a) * Math.cos(e) * r, Math.sin(e) * r, Math.sin(a) * Math.cos(e) * r);
  }
  starGeo.setAttribute("position", new THREE.Float32BufferAttribute(starPos, 3));
  scene.add(new THREE.Points(starGeo, new THREE.PointsMaterial({
    color: 0xfff6dd, size: 1.6, sizeAttenuation: false, transparent: true, opacity: 0.85, fog: false,
  })));
  const moon = new THREE.Mesh(new THREE.CircleGeometry(14, 32),
    new THREE.MeshBasicMaterial({ color: 0xfff2cf, fog: false }));
  moon.position.set(-150, 150, -330); moon.lookAt(0, 10, 40); scene.add(moon);

  // ===== 湖 / 岸 / 山 =====
  const lake = new THREE.Mesh(new THREE.PlaneGeometry(700, 340),
    new THREE.MeshStandardMaterial({ color: "#1d4a68", roughness: 0.18, metalness: 0.35 }));
  lake.rotation.x = -Math.PI / 2; lake.position.set(0, -0.55, 95); lake.receiveShadow = true;
  scene.add(lake);
  const shore = new THREE.Mesh(new THREE.PlaneGeometry(340, 190), std("#33513a", 1));
  shore.rotation.x = -Math.PI / 2; shore.position.set(0, -0.06, -70); shore.receiveShadow = true;
  scene.add(shore);
  const rockMat = std("#5b6480", 1);
  const snowMat = std("#e8ecf5", 0.9);
  const mountain = (x: number, z: number, r: number, h: number) => {
    cone(rockMat, x, h / 2 - 2, z, r, h, 7);
    cone(snowMat, x, h - h * 0.16 - 2, z, r * 0.34, h * 0.34, 7);
  };
  mountain(-120, -150, 85, 95); mountain(-35, -175, 100, 120); mountain(60, -165, 95, 105);
  mountain(140, -140, 80, 85); mountain(-175, -60, 75, 80); mountain(180, -55, 78, 82);
  mountain(-160, 60, 70, 62); mountain(165, 70, 72, 66);
  // 松樹林
  const trunkMat = std("#4a3421", 0.95);
  const pineMat = std("#274d38", 0.95);
  const pineMat2 = std("#2f5c40", 0.95);
  for (let i = 0; i < 90; i++) {
    const side = i % 2 ? 1 : -1;
    const x = side * (30 + Math.random() * 85);
    const z = 26 - Math.random() * 130;
    const s = 0.8 + Math.random() * 1.1;
    cyl(trunkMat, x, 0.9 * s, z, 0.16 * s, 0.22 * s, 1.8 * s, 7);
    cone(i % 3 ? pineMat : pineMat2, x, (1.8 + 1.6) * s, z, 1.5 * s, 3.4 * s, 9);
    cone(i % 3 ? pineMat2 : pineMat, x, (1.8 + 3.1) * s, z, 1.05 * s, 2.6 * s, 9);
  }

  // ===== 湖橋（師父走進城堡的路）=====
  box(stone, 0, -0.35, 23, 7.4, 0.7, 46);
  box(stoneDark, 0, 0.03, 23, 6.4, 0.08, 46);
  for (const s of [-1, 1]) {
    box(stone, s * 3.45, 0.55, 23, 0.45, 1.1, 46, true);
    box(stoneDark, s * 3.45, 1.18, 23, 0.62, 0.16, 46);
    for (let i = 0; i < 6; i++) {
      const z = 4 + i * 8;
      cyl(stoneDark, s * 3.45, 1.9, z, 0.09, 0.11, 1.5, 8);
      const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.24, 12, 10), glow("#ffb45e", 2.6));
      lamp.position.set(s * 3.45, 2.85, z); scene.add(lamp);
      cone(slate, s * 3.45, 3.25, z, 0.42, 0.45, 8);
    }
    for (let i = 0; i < 5; i++) cyl(stoneDark, s * 2.6, -2.2, 6 + i * 9, 0.7, 0.85, 3.6, 10);
  }
  // 橋頭石獅座（原創守橋獸：圓耳石像）
  for (const s of [-1, 1]) {
    box(stoneDark, s * 4.6, 0.6, 2.5, 1.3, 1.2, 1.3, true);
    const beast = new THREE.Mesh(new THREE.SphereGeometry(0.62, 14, 12), stone);
    beast.scale.set(1, 1.15, 1); beast.position.set(s * 4.6, 1.85, 2.5);
    beast.castShadow = true; scene.add(beast);
    for (const e of [-1, 1]) {
      const ear = new THREE.Mesh(new THREE.SphereGeometry(0.2, 10, 8), stone);
      ear.position.set(s * 4.6 + e * 0.42, 2.45, 2.5); scene.add(ear);
    }
    const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 8), glow("#ffd23d", 2));
    eyeL.position.set(s * 4.6 - 0.22, 1.95, 3.08); scene.add(eyeL);
    const eyeR = eyeL.clone(); eyeR.position.x = s * 4.6 + 0.22; scene.add(eyeR);
  }

  // ===== 城堡主體外觀 =====
  // 前牆（大門開口 x -2.3..2.3, 高 5.2）
  box(stone, -7.65, 7, 0, 10.7, 14, 1.2, true);
  box(stone, 7.65, 7, 0, 10.7, 14, 1.2, true);
  box(stone, 0, 9.6, 0, 4.6, 8.8, 1.2, true);
  // 側牆與後牆
  box(stone, -13, 7, -21, 1.2, 14, 43.2, true);
  box(stone, 13, 7, -21, 1.2, 14, 43.2, true);
  box(stone, 0, 7, -42.4, 27.2, 14, 1.2, true);
  // 主屋頂（陡坡雙面）
  for (const s of [-1, 1]) {
    const roof = box(slate, s * 7.4, 17.6, -21, 16.5, 0.5, 45);
    roof.rotation.z = -s * 0.62;
  }
  box(slate2, 0, 21.6, -21, 1.2, 0.8, 45);
  // 前山牆三角
  const gableShape = new THREE.Shape();
  gableShape.moveTo(-13, 14); gableShape.lineTo(13, 14); gableShape.lineTo(0, 21.8); gableShape.closePath();
  const gable = new THREE.Mesh(new THREE.ExtrudeGeometry(gableShape, { depth: 1, bevelEnabled: false }), stone);
  gable.position.z = -0.5; gable.castShadow = true; scene.add(gable);
  // 玫瑰窗（大門上方，金色圓窗）
  const rose = new THREE.Mesh(new THREE.CircleGeometry(2.1, 28), glow("#ffca7a", 2.2));
  rose.position.set(0, 11.4, 0.68); scene.add(rose);
  const roseRing = new THREE.Mesh(new THREE.TorusGeometry(2.1, 0.18, 10, 32), gold);
  roseRing.position.copy(rose.position); scene.add(roseRing);
  for (let i = 0; i < 8; i++) {
    const spoke = box(gold, 0, 11.4, 0.7, 0.14, 4.1, 0.08);
    spoke.rotation.z = (i / 8) * Math.PI;
  }
  // 前牆暖窗
  for (const wx of [-10.5, -7.5, -4.8, 4.8, 7.5, 10.5]) {
    windowPlane(wx, 4.6, 0.66, 1.05, 2.1);
    windowPlane(wx, 8.6, 0.66, 0.95, 1.8, 0, warmWin2);
    windowPlane(wx, 12.2, 0.66, 0.8, 1.4);
  }
  // 大門門框 + 開啟的木門 + 燈籠
  box(stoneDark, -2.65, 2.6, 0.3, 0.7, 5.2, 1.5, true);
  box(stoneDark, 2.65, 2.6, 0.3, 0.7, 5.2, 1.5, true);
  box(stoneDark, 0, 5.55, 0.3, 6, 0.7, 1.5, true);
  const arch = new THREE.Mesh(new THREE.TorusGeometry(2.3, 0.32, 10, 24, Math.PI), gold);
  arch.position.set(0, 5.2, 0.75); scene.add(arch);
  for (const s of [-1, 1]) {
    const doorPivot = new THREE.Group();
    doorPivot.position.set(s * 2.3, 0, 0.1);
    const leaf = new THREE.Mesh(new THREE.BoxGeometry(2.25, 5.1, 0.16), wood);
    leaf.position.set(-s * 1.12, 2.55, 0); leaf.castShadow = true;
    doorPivot.add(leaf);
    for (const hy of [1.1, 2.6, 4.1]) {
      const band = new THREE.Mesh(new THREE.BoxGeometry(2.25, 0.22, 0.2), std("#2c2c34", 0.5, 0.6));
      band.position.set(-s * 1.12, hy, 0); doorPivot.add(band);
    }
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.045, 8, 18), gold);
    ring.position.set(-s * 0.35, 2.5, 0.16); doorPivot.add(ring);
    doorPivot.rotation.y = s * 1.95; // 大門敞開迎師父
    scene.add(doorPivot);
    const lantern = new THREE.Mesh(new THREE.SphereGeometry(0.3, 12, 10), glow("#ffb45e", 2.8));
    lantern.scale.y = 1.25; lantern.position.set(s * 3.6, 4.4, 1.1); scene.add(lantern);
    cyl(std("#2c2c34", 0.5, 0.6), s * 3.6, 5.15, 1.1, 0.035, 0.035, 0.7, 6);
  }
  // 兩翼 + 塔群
  for (const s of [-1, 1]) {
    box(stone, s * 19, 5.5, -17, 11, 11, 27, true);
    for (const rs of [-1, 1]) {
      const roof = box(slate2, s * 19 + rs * 3.1, 13.1, -17, 7.6, 0.45, 28.5);
      roof.rotation.z = -rs * 0.6;
    }
    for (const wx of [15.8, 19, 22.2]) {
      windowPlane(s * wx, 3.8, -3.44, 0.95, 1.8);
      windowPlane(s * wx, 7.6, -3.44, 0.85, 1.5, 0, warmWin2);
    }
    tower(s * 25.5, -3, 4.1, 21, 9);
    tower(s * 25.5, -31, 3.6, 18, 8);
    tower(s * 6.4, 1.6, 2.1, 16.5, 7);
    tower(s * 13.5, -41, 3.2, 17, 7.5);
  }
  tower(0, -39, 5.2, 30, 12); // 中央高塔
  tower(-9, -24, 2.6, 24, 8.5);
  tower(10, -28, 2.4, 22, 8);
  // 旗幟
  const flags: THREE.Mesh[] = [];
  for (const [fx, fy, fz, fc] of [
    [0, 43.4, -39, "#e8452c"], [-25.5, 31.4, -3, "#2ec4b6"], [25.5, 31.4, -3, "#ffc93d"],
    [-6.4, 24.9, 1.6, "#ff6b9d"], [6.4, 24.9, 1.6, "#4da3ff"],
  ] as const) {
    cyl(woodDark, fx, fy - 1.1, fz, 0.05, 0.05, 2.4, 6);
    const flag = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 0.85, 8, 1),
      new THREE.MeshStandardMaterial({ color: fc, side: THREE.DoubleSide, roughness: 0.85 }));
    flag.position.set(fx + 0.98, fy - 0.35, fz);
    scene.add(flag); flags.push(flag);
  }

  // ===== 室內：地板 / 天花板 =====
  const hallFloor = box(wood, 0, -0.09, -21, 25.4, 0.18, 42.6);
  hallFloor.receiveShadow = true;
  box(woodDark, 0, 10.15, -21, 25.4, 0.3, 42.6); // 大廳挑高天花
  // 紅毯：大門一路鋪上樓梯
  const carpet = std("#8e2434", 0.95);
  box(carpet, 0, 0.035, -10, 3.4, 0.07, 21);
  box(gold, -1.78, 0.04, -10, 0.16, 0.075, 21);
  box(gold, 1.78, 0.04, -10, 0.16, 0.075, 21);

  // ===== 大門走廊（z -8..0，兩側拱柱與壁燈）=====
  for (const s of [-1, 1]) {
    box(stone, s * 4.7, 3.4, -4, 0.7, 6.8, 8.4, true);
    for (let i = 0; i < 3; i++) {
      const z = -1.6 - i * 2.6;
      cyl(stoneDark, s * 4.15, 2.6, z, 0.34, 0.4, 5.2, 12);
      box(gold, s * 4.15, 5.35, z, 0.95, 0.3, 0.95);
      const sconce = new THREE.Mesh(new THREE.SphereGeometry(0.17, 10, 8), glow("#ffb45e", 2.6));
      sconce.position.set(s * 3.95, 3.6, z - 1.3); scene.add(sconce);
    }
    // 走廊掛毯
    const tapestry = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 3.4),
      std(s < 0 ? "#5b2a6e" : "#1f5c5c", 0.95));
    tapestry.position.set(s * 4.32, 3.5, -4.2); tapestry.rotation.y = s < 0 ? Math.PI / 2 : -Math.PI / 2;
    scene.add(tapestry);
    const emblem = new THREE.Mesh(new THREE.CircleGeometry(0.55, 20), glow("#ffd98a", 0.9));
    emblem.position.set(s * 4.3, 3.9, -4.2); emblem.rotation.y = tapestry.rotation.y;
    scene.add(emblem);
  }
  box(woodDark, 0, 6.95, -4, 10.2, 0.35, 8.6); // 走廊天花
  // 走廊盡頭拱門框（進大廳）
  box(stoneDark, -4.7, 3.4, -8.2, 0.9, 6.8, 0.7, true);
  box(stoneDark, 4.7, 3.4, -8.2, 0.9, 6.8, 0.7, true);
  box(stoneDark, 0, 6.9, -8.2, 10.4, 0.8, 0.7, true);

  // ===== 大廳（z -26..-8）：長桌、彩窗、旗幟、壁爐、吊燈 =====
  const stainedA = new THREE.MeshBasicMaterial({ map: stainedTexture("#e8734a"), transparent: true });
  const stainedB = new THREE.MeshBasicMaterial({ map: stainedTexture("#4a90d9"), transparent: true });
  for (const s of [-1, 1]) {
    for (let i = 0; i < 3; i++) {
      const z = -11.5 - i * 5.4;
      const win = new THREE.Mesh(new THREE.PlaneGeometry(2.3, 5.6), i % 2 ? stainedB : stainedA);
      win.position.set(s * 12.35, 5.2, z);
      win.rotation.y = s < 0 ? Math.PI / 2 : -Math.PI / 2;
      scene.add(win);
      box(stoneDark, s * 12.42, 2.25, z, 0.18, 0.35, 2.7);
    }
    // 牆邊旗幟
    for (let i = 0; i < 2; i++) {
      const z = -14.2 - i * 5.4;
      const banner = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 4.2),
        std(["#8e2434", "#1f5c5c", "#5b2a6e", "#b06a1e"][(i + (s > 0 ? 2 : 0)) % 4] ?? "#8e2434", 0.95));
      banner.position.set(s * 12.3, 5.6, z);
      banner.rotation.y = s < 0 ? Math.PI / 2 : -Math.PI / 2;
      scene.add(banner);
      const crest = new THREE.Mesh(new THREE.CircleGeometry(0.42, 18), glow("#ffd98a", 0.8));
      crest.position.set(s * 12.27, 6.6, z); crest.rotation.y = banner.rotation.y;
      scene.add(crest);
    }
    // 長桌 + 長椅 + 餐具
    box(wood, s * 6.2, 0.78, -16.5, 2.2, 0.16, 11, true);
    for (const dz of [-5, 0, 5]) box(woodDark, s * 6.2, 0.35, -16.5 + dz, 1.8, 0.7, 0.35);
    box(wood, s * 4.55, 0.48, -16.5, 0.5, 0.12, 10.6, true);
    box(wood, s * 7.85, 0.48, -16.5, 0.5, 0.12, 10.6, true);
    for (let i = 0; i < 6; i++) {
      const z = -11.8 - i * 1.85;
      for (const dx of [-0.6, 0.6]) {
        cyl(std("#f2ead8", 0.4), s * 6.2 + dx, 0.9, z, 0.21, 0.16, 0.05, 14);
        cyl(gold, s * 6.2 + dx * 0.4, 1.02, z + 0.42, 0.07, 0.045, 0.2, 10);
      }
      const candle = cyl(std("#fff6e0", 0.6), s * 6.2, 1.05, z + 0.9, 0.045, 0.05, 0.34, 8);
      candle.castShadow = false;
      const flame = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 8), glow("#ffb45e", 3));
      flame.scale.y = 1.7; flame.position.set(s * 6.2, 1.32, z + 0.9); scene.add(flame);
    }
  }
  // 吊燈
  const chandeliers: THREE.Group[] = [];
  for (const cz of [-12, -17, -22]) {
    const ch = new THREE.Group(); ch.position.set(0, 10, cz);
    const chain = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 2.6, 6), std("#2c2c34", 0.5, 0.6));
    chain.position.y = -1.3; ch.add(chain);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(1.25, 0.09, 10, 28), gold);
    ring.rotation.x = Math.PI / 2; ring.position.y = -2.7; ch.add(ring);
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      const cx = Math.cos(a) * 1.25, czz = Math.sin(a) * 1.25;
      const candle = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.05, 0.36, 8), std("#fff6e0", 0.6));
      candle.position.set(cx, -2.45, czz); ch.add(candle);
      const flame = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 8), glow("#ffc46b", 3.2));
      flame.scale.y = 1.7; flame.position.set(cx, -2.18, czz); ch.add(flame);
    }
    scene.add(ch); chandeliers.push(ch);
  }
  // 壁爐（西牆）+ 火光
  const flames: THREE.Mesh[] = [];
  box(stoneDark, -12.1, 1.7, -17, 0.9, 3.4, 3.6, true);
  box(std("#1c1410", 1), -11.6, 1.05, -17, 0.25, 1.9, 2.2);
  box(woodDark, -11.95, 3.55, -17, 1.1, 0.28, 4.1);
  for (let i = 0; i < 5; i++) {
    const flame = new THREE.Mesh(new THREE.ConeGeometry(0.3 - i * 0.035, 1.15, 8),
      glow(i % 2 ? "#ff8a3d" : "#ffc46b", 2.8));
    flame.position.set(-11.45, 0.75, -17.7 + i * 0.36);
    scene.add(flame); flames.push(flame);
  }
  for (const dz of [-0.5, 0.1, 0.6]) {
    const log = cyl(woodDark, -11.45, 0.28, -17 + dz, 0.11, 0.11, 1.3, 8);
    log.rotation.x = Math.PI / 2;
  }
  // 大廳角落書架 + 地球儀
  for (const s of [-1, 1]) {
    box(woodDark, s * 11.7, 2.1, -9.6, 1.1, 4.2, 3.4, true);
    const bookColors = ["#c94f4f", "#4f7ac9", "#57a773", "#e0a83e", "#8a5fb0", "#d97642"];
    for (let shelf = 0; shelf < 4; shelf++) {
      for (let b = 0; b < 9; b++) {
        const book = box(std(bookColors[(shelf * 3 + b + (s > 0 ? 2 : 0)) % 6] ?? "#c94f4f", 0.85),
          s * 11.08, 0.75 + shelf * 0.95, -10.95 + b * 0.34, 0.16, 0.72, 0.26);
        book.castShadow = false;
      }
    }
  }

  // ===== 樓梯（大廳盡頭上二樓）+ 欄杆 =====
  const steps = 14;
  for (let i = 0; i < steps; i++) {
    const z = -19.5 - (i + 0.5) * (6.5 / steps);
    const y = ((i + 1) / steps) * GALLERY_Y;
    box(stone, 0, y / 2, z, 6.4, y, 6.5 / steps + 0.06);
    box(carpet, 0, y + 0.03, z, 3.4, 0.06, 6.5 / steps + 0.04);
  }
  for (const s of [-1, 1]) {
    colliders.push({ x0: s > 0 ? 3.2 : -3.65, x1: s > 0 ? 3.65 : -3.2, z0: -26, z1: -19.4, y0: 0, y1: 6 });
    for (let i = 0; i <= 6; i++) {
      const z = -19.7 - i * 1.02;
      const y = ((-19.5 - z) / 6.5) * GALLERY_Y;
      cyl(gold, s * 3.35, y + 0.55, z, 0.055, 0.055, 1.1, 8);
      const ball = new THREE.Mesh(new THREE.SphereGeometry(0.1, 10, 8), gold);
      ball.position.set(s * 3.35, y + 1.15, z); scene.add(ball);
    }
    const rail = box(woodDark, s * 3.35, GALLERY_Y / 2 + 1.12, -22.75, 0.14, 0.14, 7.6);
    rail.rotation.x = Math.atan2(GALLERY_Y, 6.5);
    // 樓梯口石像座燈
    box(stoneDark, s * 4.3, 0.7, -19.2, 0.9, 1.4, 0.9, true);
    const orb = new THREE.Mesh(new THREE.SphereGeometry(0.34, 14, 12), glow("#ffd98a", 2.4));
    orb.position.set(s * 4.3, 1.85, -19.2); scene.add(orb);
  }
  // 樓梯下方兩側牆（擋住鑽進樓梯底）
  box(stone, -8.1, GALLERY_Y / 2, -26, 9.8, GALLERY_Y, 0.8, true);
  box(stone, 8.1, GALLERY_Y / 2, -26, 9.8, GALLERY_Y, 0.8, true);

  // ===== 二樓走廊（z -32..-26）+ 欄杆俯瞰大廳 =====
  box(wood, 0, GALLERY_Y - 0.09, -29, 25.4, 0.18, 6.2);
  box(carpet, 0, GALLERY_Y + 0.035, -29.4, 21, 0.07, 2.6);
  for (const s of [-1, 1]) {
    colliders.push({ x0: s > 0 ? 3.25 : -12.6, x1: s > 0 ? 12.6 : -3.25, z0: -26.35, z1: -25.95, y0: GALLERY_Y, y1: GALLERY_Y + 1.2 });
    box(woodDark, s * 7.95, GALLERY_Y + 1.05, -26.15, 9.3, 0.14, 0.16);
    for (let i = 0; i < 12; i++) {
      cyl(gold, s * (3.6 + i * 0.78), GALLERY_Y + 0.52, -26.15, 0.045, 0.045, 1.05, 7);
    }
  }
  // 二樓彩窗（後牆上方透光）
  for (const wx of [-8.75, -1.75, 5.25]) {
    const win = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 2.6), stainedB);
    win.position.set(wx, 8.6, -31.9); scene.add(win);
  }

  // ===== 七門房間（z -40..-32）=====
  // 門牆：門洞寬 1.7 高 3.1（y 4.5..7.6）
  const wallSegs: [number, number][] = [];
  let cursor = -12.6;
  for (const dx of DOOR_X) { wallSegs.push([cursor, dx - 0.85]); cursor = dx + 0.85; }
  wallSegs.push([cursor, 12.6]);
  for (const [a, b] of wallSegs) {
    if (b - a < 0.05) continue;
    box(stone, (a + b) / 2, (GALLERY_Y + 10) / 2, -32, b - a, 10 - GALLERY_Y, 0.7, true);
  }
  for (const dx of DOOR_X) {
    box(stone, dx, (7.6 + 10) / 2, -32, 1.7, 10 - 7.6, 0.7, true);
  }
  box(wood, 0, GALLERY_Y - 0.09, -36, 25.4, 0.18, 8.4); // 房間地板
  // 房間隔牆
  for (let i = 0; i < 6; i++) {
    const px = (DOOR_X[i]! + DOOR_X[i + 1]!) / 2;
    box(stone, px, (GALLERY_Y + 10) / 2, -36, 0.45, 10 - GALLERY_Y, 8.4, true);
  }
  let portal: THREE.Mesh | null = null;
  DOORS.forEach((door, i) => {
    const dx = DOOR_X[i]!;
    const doorColor = std(door.color, 0.7);
    // 門框 + 敞開的彩門
    box(gold, dx - 0.95, GALLERY_Y + 1.6, -31.95, 0.22, 3.3, 0.3);
    box(gold, dx + 0.95, GALLERY_Y + 1.6, -31.95, 0.22, 3.3, 0.3);
    box(gold, dx, GALLERY_Y + 3.3, -31.95, 2.15, 0.24, 0.3);
    const pivot = new THREE.Group(); pivot.position.set(dx - 0.85, GALLERY_Y, -32);
    const leaf = new THREE.Mesh(new THREE.BoxGeometry(1.68, 3.08, 0.12), doorColor);
    leaf.position.set(0.84, 1.54, 0); leaf.castShadow = true; pivot.add(leaf);
    const inset = new THREE.Mesh(new THREE.BoxGeometry(1.25, 2.2, 0.05), woodDark);
    inset.position.set(0.84, 1.7, 0.09); pivot.add(inset);
    const knob = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 8), gold);
    knob.position.set(1.5, 1.5, 0.14); pivot.add(knob);
    pivot.rotation.y = -1.85;
    scene.add(pivot);
    // 門牌
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(2.5, 0.94),
      new THREE.MeshBasicMaterial({ map: signTexture(door.name, door.sub, door.color), transparent: true }));
    sign.position.set(dx, GALLERY_Y + 3.95, -31.6);
    scene.add(sign);
    // 房內地毯 + 牆色 + 吊燈
    box(std(door.color, 0.95), dx, GALLERY_Y + 0.035, -36, 2.7, 0.07, 6.8);
    const backPanel = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 4.6), std(door.color, 0.95));
    backPanel.position.set(dx, GALLERY_Y + 2.6, -41.75); scene.add(backPanel);
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.24, 12, 10), glow("#ffd98a", 2.4));
    lamp.position.set(dx, 9.1, -36); scene.add(lamp);
    cyl(std("#2c2c34", 0.5, 0.6), dx, 9.65, -36, 0.03, 0.03, 0.8, 6);
    // 各門主題陳設
    const cz = -38.6;
    if (door.key === "life") {
      box(wood, dx, GALLERY_Y + 0.55, cz, 2.6, 1.1, 0.9, true);
      box(std("#ff8a3d", 0.8), dx, GALLERY_Y + 2.5, cz, 2.9, 0.14, 1.3);
      for (const px of [-1.25, 1.25]) cyl(woodDark, dx + px, GALLERY_Y + 1.8, cz, 0.06, 0.06, 1.5, 8);
      for (let k = 0; k < 5; k++) {
        cyl(std(["#ffb45e", "#ff6b9d", "#7ed957", "#4da3ff", "#c39bff"][k]!, 0.4),
          dx - 0.9 + k * 0.45, GALLERY_Y + 1.32, cz, 0.13, 0.1, 0.42, 10);
      }
    } else if (door.key === "work") {
      box(wood, dx, GALLERY_Y + 0.45, cz, 2.4, 0.9, 1, true);
      box(std("#f2ead8", 0.7), dx - 0.4, GALLERY_Y + 0.95, cz, 0.9, 0.06, 0.65);
      cyl(std("#c0392b", 0.6), dx + 0.55, GALLERY_Y + 1.05, cz, 0.16, 0.16, 0.14, 14);
      cyl(woodDark, dx + 0.55, GALLERY_Y + 1.22, cz, 0.07, 0.09, 0.22, 10);
      for (let k = 0; k < 4; k++) box(std("#dfe7f2", 0.8), dx + 0.95, GALLERY_Y + 0.25 + k * 0.16, cz + 0.2, 0.6, 0.13, 0.45);
    } else if (door.key === "travel") {
      // 傳送門環：地圖收在出國門，穿門去東大門島
      portal = new THREE.Mesh(new THREE.TorusGeometry(1.25, 0.13, 12, 40), glow("#2ec4b6", 2.6));
      portal.position.set(dx, GALLERY_Y + 1.75, -40.6);
      scene.add(portal);
      const disc = new THREE.Mesh(new THREE.CircleGeometry(1.18, 36),
        new THREE.MeshBasicMaterial({ color: "#9ff5e8", transparent: true, opacity: 0.4, side: THREE.DoubleSide }));
      disc.position.copy(portal.position); scene.add(disc);
      const globe = new THREE.Mesh(new THREE.SphereGeometry(0.5, 20, 14), std("#3d7ac9", 0.5));
      globe.position.set(dx - 1.05, GALLERY_Y + 1.15, cz + 0.6); globe.castShadow = true; scene.add(globe);
      for (let k = 0; k < 7; k++) {
        const land = new THREE.Mesh(new THREE.SphereGeometry(0.16 + (k % 3) * 0.05, 8, 6), std("#57a773", 0.7));
        const a = k * 0.95, e = Math.sin(k * 1.7) * 0.7;
        land.scale.set(1, 0.45, 1);
        land.position.set(
          dx - 1.05 + Math.cos(a) * Math.cos(e) * 0.47,
          GALLERY_Y + 1.15 + Math.sin(e) * 0.47,
          cz + 0.6 + Math.sin(a) * Math.cos(e) * 0.47);
        scene.add(land);
      }
      cyl(woodDark, dx - 1.05, GALLERY_Y + 0.4, cz + 0.6, 0.09, 0.14, 0.8, 10);
      box(wood, dx + 1, GALLERY_Y + 0.45, cz + 0.6, 1.1, 0.9, 0.8, true);
    } else if (door.key === "save") {
      const pig = new THREE.Mesh(new THREE.SphereGeometry(0.85, 20, 16), std("#ffb7c9", 0.55));
      pig.scale.set(1, 0.92, 1.1); pig.position.set(dx, GALLERY_Y + 0.95, cz);
      pig.castShadow = true; scene.add(pig);
      const snout = cyl(std("#ff8fab", 0.55), dx, GALLERY_Y + 0.9, cz + 0.92, 0.3, 0.3, 0.22, 16);
      snout.rotation.x = Math.PI / 2;
      for (const s of [-1, 1]) {
        cone(std("#ff8fab", 0.6), dx + s * 0.45, GALLERY_Y + 1.72, cz + 0.25, 0.2, 0.4, 8);
        const eye = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 8), std("#241a12", 0.4));
        eye.position.set(dx + s * 0.34, GALLERY_Y + 1.2, cz + 0.78); scene.add(eye);
        cyl(std("#ff8fab", 0.6), dx + s * 0.45, GALLERY_Y + 0.22, cz + 0.45, 0.14, 0.16, 0.45, 10);
        cyl(std("#ff8fab", 0.6), dx + s * 0.45, GALLERY_Y + 0.22, cz - 0.45, 0.14, 0.16, 0.45, 10);
      }
      box(std("#3a2c1c", 0.6), dx, GALLERY_Y + 1.78, cz, 0.5, 0.07, 0.12);
      for (let k = 0; k < 6; k++) {
        const coin = cyl(gold, dx - 0.9 + (k % 3) * 0.4, GALLERY_Y + 0.06 + Math.floor(k / 3) * 0.09, cz + 1.25, 0.17, 0.17, 0.07, 16);
        coin.castShadow = false;
      }
      colliders.push({ x0: dx - 0.9, x1: dx + 0.9, z0: cz - 0.95, z1: cz + 0.95, y0: GALLERY_Y, y1: GALLERY_Y + 1.9 });
    } else if (door.key === "health") {
      cyl(stone, dx, GALLERY_Y + 0.4, cz, 1.15, 1.3, 0.8, 20);
      const water = cyl(new THREE.MeshStandardMaterial({ color: "#5fc9e8", roughness: 0.15, metalness: 0.2 }),
        dx, GALLERY_Y + 0.82, cz, 1.02, 1.02, 0.06, 20);
      water.castShadow = false;
      cyl(stoneDark, dx, GALLERY_Y + 1.15, cz, 0.16, 0.24, 0.9, 12);
      const drop = new THREE.Mesh(new THREE.SphereGeometry(0.2, 12, 10), glow("#8fe3ff", 1.8));
      drop.scale.y = 1.5; drop.position.set(dx, GALLERY_Y + 1.95, cz); scene.add(drop);
      colliders.push({ x0: dx - 1.25, x1: dx + 1.25, z0: cz - 1.25, z1: cz + 1.25, y0: GALLERY_Y, y1: GALLERY_Y + 1 });
    } else if (door.key === "thanks") {
      box(wood, dx, GALLERY_Y + 0.45, cz, 2.2, 0.9, 0.9, true);
      for (let k = 0; k < 5; k++) {
        const lx = dx - 1 + k * 0.5, ly = GALLERY_Y + 2 + (k % 2) * 0.55;
        const lantern = new THREE.Mesh(new THREE.SphereGeometry(0.26, 12, 10),
          glow(["#ff6b9d", "#ffb45e", "#ffdf9e", "#ff8fab", "#ffc46b"][k]!, 2.2));
        lantern.scale.y = 1.2; lantern.position.set(lx, ly, cz + (k % 2 ? 0.5 : -0.2));
        scene.add(lantern);
        cyl(std("#2c2c34", 0.6), lx, ly + 0.75, lantern.position.z, 0.02, 0.02, 0.9, 5);
      }
    } else {
      // 心靈門茶室
      box(woodDark, dx, GALLERY_Y + 0.28, cz, 1.9, 0.14, 1.1, true);
      for (const px of [-0.8, 0.8]) box(woodDark, dx + px, GALLERY_Y + 0.12, cz, 0.14, 0.24, 0.9);
      const pot = new THREE.Mesh(new THREE.SphereGeometry(0.24, 14, 10), std("#3a3f4a", 0.45, 0.5));
      pot.scale.y = 0.82; pot.position.set(dx, GALLERY_Y + 0.55, cz); scene.add(pot);
      for (const px of [-0.55, 0.55]) cyl(std("#f2ead8", 0.4), dx + px, GALLERY_Y + 0.42, cz + 0.25, 0.1, 0.07, 0.12, 12);
      for (const [px, pz] of [[-0.85, 1.05], [0.85, 1.05], [0, -1.05]] as const) {
        cyl(std("#b388ff", 0.95), dx + px, GALLERY_Y + 0.13, cz + pz, 0.42, 0.46, 0.26, 16);
      }
      const bonsaiTrunk = cyl(woodDark, dx + 1.15, GALLERY_Y + 0.5, cz - 0.7, 0.07, 0.11, 0.7, 8);
      bonsaiTrunk.rotation.z = 0.25;
      const bonsai = new THREE.Mesh(new THREE.SphereGeometry(0.42, 12, 10), std("#2f7a4d", 0.95));
      bonsai.scale.set(1.25, 0.7, 1); bonsai.position.set(dx + 1.3, GALLERY_Y + 1.05, cz - 0.7);
      scene.add(bonsai);
    }
  });

  // ===== 燈光 =====
  scene.add(new THREE.HemisphereLight(0x8fa3d9, 0x3a2c22, 0.85));
  const sun = new THREE.DirectionalLight(0xffb37a, 1.9);
  sun.position.set(-55, 42, 85);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.camera.left = -70; sun.shadow.camera.right = 70;
  sun.shadow.camera.top = 70; sun.shadow.camera.bottom = -70;
  sun.shadow.camera.far = 260;
  sun.shadow.bias = -0.0006;
  scene.add(sun);
  const hallLight = new THREE.PointLight(0xffc98a, 260, 46, 1.9);
  hallLight.position.set(0, 7.6, -16); scene.add(hallLight);
  const corridorLight = new THREE.PointLight(0xffc98a, 90, 24, 1.9);
  corridorLight.position.set(0, 5.2, -4); scene.add(corridorLight);
  const galleryLight = new THREE.PointLight(0xffd9a0, 170, 40, 1.9);
  galleryLight.position.set(0, 8.8, -29); scene.add(galleryLight);
  const fireLight = new THREE.PointLight(0xff8a4d, 60, 17, 1.9);
  fireLight.position.set(-10.6, 1.6, -17); scene.add(fireLight);
  const gateLight = new THREE.PointLight(0xffb45e, 70, 34, 1.9);
  gateLight.position.set(0, 5, 7); scene.add(gateLight);

  // 螢火蟲 / 魔法光點
  const ffGeo = new THREE.BufferGeometry();
  const ffPos: number[] = [];
  for (let i = 0; i < 160; i++) {
    ffPos.push((Math.random() - 0.5) * 90, 0.5 + Math.random() * 7, 44 - Math.random() * 95);
  }
  ffGeo.setAttribute("position", new THREE.Float32BufferAttribute(ffPos, 3));
  const fireflies = new THREE.Points(ffGeo, new THREE.PointsMaterial({
    color: 0xffe9a8, size: 0.14, transparent: true, opacity: 0.9,
  }));
  scene.add(fireflies);

  // ===== 居民人類走動（橋 / 走廊 / 大廳 / 二樓）=====
  const personas: NpcPersona[] = [
    { name: "阿晴", gender: "female", pitch: 1.25, rate: 1.02, lines: ["師父來啦，城堡今晚燈火最美！", "湖橋的風好舒服，拍照記得找我入鏡。", "大廳長桌有熱茶，先暖暖手再逛。"] },
    { name: "老陳", gender: "male", pitch: 0.72, rate: 0.88, lines: ["唷，師父，橋我剛掃過，穩得很。", "這城堡我守了大半輩子，磚頭都認得我。", "走慢點，黃昏的湖面最值得看。"] },
    { name: "小葵", gender: "female", pitch: 1.45, rate: 1.14, lines: ["師父師父！二樓七扇門都亮著燈喔！", "我剛在謝謝門放了天燈，許願準時下班！", "薪薪的鼓聲在大廳有回音，超好聽！"] },
    { name: "阿哲", gender: "male", pitch: 0.95, rate: 1.06, lines: ["師父，出國門傳送門我檢查過了，很穩。", "大阪行程我背起來了，木津市場先吃再說。", "地圖收在出國門裡，城堡才是本體。"] },
    { name: "玉蘭姐", gender: "female", pitch: 1.05, rate: 0.94, lines: ["師父，工作門的章我都排好了，不急。", "報表先看異常就好，正常的我盯著。", "樓梯扶手擦亮了，上二樓小心腳步。"] },
    { name: "大雄", gender: "male", pitch: 0.82, rate: 0.97, lines: ["師父，存錢門的小豬又胖了一圈。", "投一枚幣，換裝獎勵就近一點。", "豹哥剛巡完橋，帥到居民都回頭。"] },
    { name: "小芬", gender: "female", pitch: 1.35, rate: 1.08, lines: ["師父，健康門記睡眠步數，趨勢一看就懂！", "今天步數達標的話，晚餐加甜點。", "大廳吊燈晃起來像星星，好療癒。"] },
    { name: "阿凱", gender: "male", pitch: 1.02, rate: 1.18, lines: ["師父！生活門搖飲我練到連擊了！", "珍珠加椰果，師父的口味我記得。", "夜市攤的燈是我一顆一顆掛的。"] },
    { name: "靜香", gender: "female", pitch: 1.15, rate: 0.9, lines: ["師父，心靈門茶室剛泡好茶。", "呼吸慢一點，城堡的時間也慢下來。", "玫瑰窗的光落在紅毯上，像電影。"] },
  ];
  const looks: {
    skin: string; hair: string; top: string; bottom: string;
    female: boolean; hairStyle: "long" | "bun" | "short" | "cap" | "bob"; dress?: string; height: number;
    accessory: "bag" | "glasses" | "scarf" | "watch" | "earrings" | "cap2"; shoe: string;
  }[] = [
    { skin: "#f2c9a0", hair: "#2c1c10", top: "#c94f4f", bottom: "#33415c", female: true, hairStyle: "long", dress: "#a83a4a", height: 0.97, accessory: "bag", shoe: "#7a3b2e" },
    { skin: "#d99e73", hair: "#8a8a8a", top: "#4a5a6a", bottom: "#3a3428", female: false, hairStyle: "short", height: 0.94, accessory: "glasses", shoe: "#3a2a1c" },
    { skin: "#f7d7b5", hair: "#6e4a2c", top: "#e0a83e", bottom: "#5b2a6e", female: true, hairStyle: "bob", dress: "#e8b84b", height: 0.92, accessory: "scarf", shoe: "#c94f4f" },
    { skin: "#e8b48c", hair: "#14100c", top: "#2e7d6b", bottom: "#2c2c34", female: false, hairStyle: "cap", height: 1.02, accessory: "cap2", shoe: "#f2ead8" },
    { skin: "#f2c9a0", hair: "#241a12", top: "#7a4a8c", bottom: "#33415c", female: true, hairStyle: "bun", height: 0.98, accessory: "glasses", shoe: "#2c2c34" },
    { skin: "#c98a5e", hair: "#14100c", top: "#d97642", bottom: "#274d38", female: false, hairStyle: "short", height: 1.05, accessory: "watch", shoe: "#274d38" },
    { skin: "#f7d7b5", hair: "#3a2415", top: "#57a773", bottom: "#6e4a2c", female: true, hairStyle: "long", dress: "#4a9a6b", height: 0.95, accessory: "earrings", shoe: "#57a773" },
    { skin: "#e8b48c", hair: "#5c3a1e", top: "#4f7ac9", bottom: "#1f3a5c", female: false, hairStyle: "short", height: 1.0, accessory: "bag", shoe: "#4f7ac9" },
    { skin: "#f2c9a0", hair: "#1c1410", top: "#b388ff", bottom: "#4a3a5c", female: true, hairStyle: "bob", dress: "#8a6fc9", height: 0.96, accessory: "scarf", shoe: "#5b2a6e" },
  ];
  const paths: [number, number][][] = [
    [[-1.6, 30], [-1.6, 6], [1.6, 6], [1.6, 30]],
    [[2, 26], [2, 3], [-2, 3], [-2, 26]],
    [[0, -2], [0, -9], [-3, -13], [-3, -21], [3, -21], [3, -13], [0, -9]],
    [[-9.5, -10], [-9.5, -23], [9.5, -23], [9.5, -10]],
    [[9.5, -12], [9.5, -22], [-9.5, -22], [-9.5, -12]],
    [[-2.6, -6], [2.6, -6], [2.6, -14], [-2.6, -14]],
    [[-10, -29.5], [10, -29.5], [10, -27.6], [-10, -27.6]],
    [[8, -27.6], [-8, -27.6], [-8, -30.8], [8, -30.8]],
    [[-10.5, -34], [-10.5, -29], [3.5, -29], [3.5, -34], [3.5, -29], [-10.5, -29]],
  ];
  const humans: Human[] = looks.map((look, i) => {
    const h = makeHuman(look.skin, look.hair, look.top, look.bottom, look, personas[i]!);
    scene.add(h.group);
    return {
      ...h, path: paths[i]!, seg: i % (paths[i]!.length), t: (i * 0.37) % 1,
      speed: 0.85 + (i % 4) * 0.14, phase: i * 1.7, lineIdx: 0, speakUntil: 0, greeted: false,
    };
  });

  const leopard = makeLeopard(); scene.add(leopard.group);
  const xinxin = makeXinxin(); scene.add(xinxin.group);

  return {
    humans, leopard, xinxin, colliders, flames, chandeliers, flags, fireflies,
    portal: portal ?? new THREE.Mesh(),
  };
}

// ---- 城堡第一視角元件 ----
export function Castle({
  onOpenDoor, onGoIsland, onOpenDispatch, onOpenModules, toast, paused, weatherKind, quakeAlert,
}: {
  onOpenDoor: (key: DoorKey) => void;
  onGoIsland: () => void;
  onOpenDispatch: () => void;
  onOpenModules: () => void;
  toast: (text: string) => void;
  paused: boolean;
  /** 真天氣種類（花蓮即時）：下雨戶外居民撐傘快走；null=未載入/連動關閉 */
  weatherKind: string | null;
  /** 近 24 小時 M4+ 地震警示文字（USGS 真資料）；null=無 */
  quakeAlert: string | null;
}) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const apiRef = useRef<{
    photo: () => void; reset: () => void;
    go: (dest: "hall" | "gallery" | "out") => void;
    greet: () => void; talk: (name: string, line: string) => void;
  } | null>(null);
  const pausedRef = useRef(paused); pausedRef.current = paused;
  const weatherRef = useRef(weatherKind); weatherRef.current = weatherKind;
  const quakeRef = useRef(quakeAlert); quakeRef.current = quakeAlert;
  const [zone, setZone] = useState("王國城堡・湖橋");
  const [nearDoor, setNearDoor] = useState<DoorKey | null>(null);
  const [nearNpc, setNearNpc] = useState<NpcPersona | null>(null);
  const nearNpcRef = useRef<NpcPersona | null>(null);
  const speakLineRef = useRef(0);
  const [hint, setHint] = useState(true);
  const [flash, setFlash] = useState(false);
  const [photoUrl, setPhotoUrl] = useState<string | null>(null);
  const [joyKnob, setJoyKnob] = useState({ x: 0, y: 0 });
  const joyRef = useRef({ x: 0, y: 0 });
  const zoneRef = useRef(zone);
  const nearRef = useRef<DoorKey | null>(null);

  useEffect(() => {
    try {
      window.speechSynthesis?.getVoices();
      window.speechSynthesis?.addEventListener?.("voiceschanged", () => window.speechSynthesis?.getVoices());
    } catch { /* 無語音裝置略過 */ }
    const t = setTimeout(() => setHint(false), 5200);
    return () => clearTimeout(t);
  }, []);

  useEffect(() => {
    const wrap = wrapRef.current;
    if (!wrap) return;
    const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
    renderer.setPixelRatio(Math.min(1.35, window.devicePixelRatio || 1));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.domElement.setAttribute("aria-label", "王國城堡第一視角，搖桿走路，拖曳轉頭，走進大門逛城堡拍照");
    renderer.domElement.style.touchAction = "none";
    wrap.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(64, 1, 0.1, 900);
    camera.rotation.order = "YXZ";
    const world = buildCastle(scene);
    // 第一視角補光：居民正面不背光，臉與服裝看得清
    const fillLight = new THREE.PointLight(0xffe2c4, 7, 11, 1.8);
    scene.add(fillLight);

    const player = { x: 0, z: 43.5, yaw: 0, pitch: 0.1, vx: 0, vz: 0 };
    // 一鍵導覽：點「走進大廳/上二樓」自動沿紅毯走，搖桿/拖曳/按鍵隨時接手
    const auto = { pts: [] as [number, number][], i: 0 };
    let greetUntil = 0; // 打招呼特寫時夥伴退到身後，不擋居民正面
    const keys = new Set<string>();
    const resize = () => {
      const w = wrap.clientWidth || 390, h = wrap.clientHeight || 700;
      renderer.setSize(w, h);
      camera.aspect = w / h;
      camera.fov = w < h ? 68 : 58;
      camera.updateProjectionMatrix();
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(wrap);

    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
      keys.add(e.key.toLowerCase());
    };
    const onKeyUp = (e: KeyboardEvent) => keys.delete(e.key.toLowerCase());
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);

    // 拖曳轉頭（搖桿與按鈕不搶）
    let lookId: number | null = null, lastX = 0, lastY = 0;
    const el = renderer.domElement;
    const onPointerDown = (e: PointerEvent) => {
      auto.pts = [];
      lookId = e.pointerId; lastX = e.clientX; lastY = e.clientY;
      el.setPointerCapture(e.pointerId);
    };
    const onPointerMove = (e: PointerEvent) => {
      if (lookId !== e.pointerId) return;
      player.yaw -= (e.clientX - lastX) * 0.0042;
      player.pitch = Math.max(-1.15, Math.min(1.25, player.pitch - (e.clientY - lastY) * 0.0038));
      lastX = e.clientX; lastY = e.clientY;
    };
    const onPointerUp = (e: PointerEvent) => { if (lookId === e.pointerId) lookId = null; };
    el.addEventListener("pointerdown", onPointerDown);
    el.addEventListener("pointermove", onPointerMove);
    el.addEventListener("pointerup", onPointerUp);
    el.addEventListener("pointercancel", onPointerUp);

    const collides = (x: number, z: number, feetY: number): boolean => {
      const r = 0.45;
      for (const c of world.colliders) {
        if (feetY >= c.y1 - 0.35 || feetY + 1.7 <= c.y0) continue;
        if (x > c.x0 - r && x < c.x1 + r && z > c.z0 - r && z < c.z1 + r) return true;
      }
      // 世界邊界：橋外是湖、城堡外是草地，別走太遠迷路
      if (z > 1.5 && Math.abs(x) > 3.1) return true;
      if (z > 45 || z < -41.6 || Math.abs(x) > 12.1 && z < 1.5) return true;
      return false;
    };

    apiRef.current = {
      reset: () => {
        auto.pts = [];
        player.x = 0; player.z = 43.5; player.yaw = 0; player.pitch = 0.1;
        player.vx = 0; player.vz = 0;
      },
      go: (dest) => {
        if (dest === "hall") {
          auto.pts = player.z < -32
            ? [[DOOR_X.reduce((best, dx) => Math.abs(dx - player.x) < Math.abs(best - player.x) ? dx : best, 0), -29], [0, -29], [0, -22.75], [0, -15]]
            : [[0, Math.min(player.z, 20)], [0, 4], [0, -4], [0, -14]];
        } else if (dest === "gallery") {
          auto.pts = [[0, -16], [0, -22.75], [0, -29.2]];
        } else {
          auto.pts = [[0, -10], [0, 0], [0, 18], [0, 37]];
        }
        auto.i = 0;
      },
      greet: () => {
        // 到最近居民正面打招呼：居民停步面向師父、揮手冒泡，近距離看臉與服裝
        let best: Human | null = null; let bestD = Infinity;
        for (const h of world.humans) {
          const d = Math.hypot(h.group.position.x - player.x, h.group.position.z - player.z)
            + Math.abs(h.group.position.y - floorY(player.x, player.z)) * 3;
          if (d < bestD) { bestD = d; best = h; }
        }
        if (!best) return;
        const hx = best.group.position.x, hz = best.group.position.z;
        const face = best.group.rotation.y;
        player.x = hx + Math.sin(face) * 3.35;
        player.z = hz + Math.cos(face) * 3.35;
        player.yaw = Math.atan2(-(hx - player.x), -(hz - player.z));
        player.pitch = -0.04;
        player.vx = 0; player.vz = 0;
        auto.pts = [];
        greetUntil = performance.now() + 12000;
        best.pauseUntil = performance.now() + 9000;
        best.speakUntil = performance.now() + 5200;
        best.greeted = true;
        drawBubble(best, best.persona.lines[best.lineIdx % best.persona.lines.length] ?? "");
        best.lineIdx++;
        best.bubble.visible = true;
        nearNpcRef.current = best.persona;
        setNearNpc(best.persona);
      },
      talk: (name, line) => {
        const h = world.humans.find((x) => x.persona.name === name);
        if (!h) return;
        h.pauseUntil = performance.now() + 7000;
        h.speakUntil = performance.now() + 5200;
        drawBubble(h, line);
        h.bubble.visible = true;
      },
      photo: () => {
        renderer.render(scene, camera);
        const src = renderer.domElement;
        const scale = Math.min(1, 1200 / src.width);
        const out = document.createElement("canvas");
        out.width = Math.round(src.width * scale);
        out.height = Math.round(src.height * scale);
        const g = out.getContext("2d");
        if (!g) return;
        g.drawImage(src, 0, 0, out.width, out.height);
        const fs = Math.max(17, Math.round(out.width * 0.032));
        g.font = `800 ${fs}px 'PingFang TC','Microsoft JhengHei',sans-serif`;
        g.shadowColor = "rgba(0,0,0,0.75)"; g.shadowBlur = 8; g.shadowOffsetY = 2;
        g.fillStyle = "rgba(255,248,234,0.96)";
        g.textAlign = "right";
        g.fillText(TRADEMARK, out.width - fs * 0.7, out.height - fs * 0.75);
        g.textAlign = "left";
        g.fillStyle = "rgba(255,233,196,0.95)";
        g.fillText(zoneRef.current, fs * 0.7, out.height - fs * 0.75);
        setPhotoUrl(out.toDataURL("image/png"));
        setFlash(true);
        setTimeout(() => setFlash(false), 180);
        try { navigator.vibrate?.(18); } catch { /* 略過 */ }
      },
    };

    // 陪逛夥伴位置（豹哥左、薪薪右）
    const leoPos = new THREE.Vector3(-1.45, 0, 40.1);
    const xinPos = new THREE.Vector3(1.45, 0, 40.1);
    let raf = 0;
    let last = performance.now();
    let elapsed = 0;
    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      // 開門/派發/模組面板或頁面隱藏時完全停渲染，主執行緒留給面板操作不卡頓
      if (pausedRef.current || document.hidden) { last = now; return; }
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      elapsed += dt;
      const t = elapsed;

      // 移動（分軸碰撞滑牆，不穿牆）
      let fwd = -joyRef.current.y, strafe = joyRef.current.x;
      if (!pausedRef.current) {
        if (keys.has("w") || keys.has("arrowup")) fwd += 1;
        if (keys.has("s") || keys.has("arrowdown")) fwd -= 1;
        if (keys.has("d") || keys.has("arrowright")) strafe += 1;
        if (keys.has("a") || keys.has("arrowleft")) strafe -= 1;
      } else { fwd = 0; strafe = 0; }
      if (auto.pts.length && !pausedRef.current) {
        if (Math.hypot(joyRef.current.x, joyRef.current.y) > 0.15 || keys.size) {
          auto.pts = [];
        } else {
          const wp = auto.pts[auto.i];
          if (!wp) auto.pts = [];
          else {
            const dx = wp[0] - player.x, dz = wp[1] - player.z;
            if (Math.hypot(dx, dz) < 1.15) {
              auto.i++;
              if (auto.i >= auto.pts.length) { auto.pts = []; player.vx = 0; player.vz = 0; }
            }
            else {
              const want = Math.atan2(-dx, -dz);
              let diff = want - player.yaw;
              while (diff > Math.PI) diff -= Math.PI * 2;
              while (diff < -Math.PI) diff += Math.PI * 2;
              player.yaw += diff * Math.min(1, dt * 4.5);
              player.pitch += (0.02 - player.pitch) * Math.min(1, dt * 3);
              const distWp = Math.hypot(dx, dz);
              fwd = Math.abs(diff) < 0.7 ? Math.min(1, 0.35 + distWp / 6) : 0.2;
              strafe = 0;
            }
          }
        }
      }
      const mag = Math.hypot(fwd, strafe);
      if (mag > 1) { fwd /= mag; strafe /= mag; }
      const speed = auto.pts.length ? 7.2 : keys.has("shift") ? 8.2 : 5.1;
      const fx = -Math.sin(player.yaw), fz = -Math.cos(player.yaw);
      const rx = Math.cos(player.yaw), rz = -Math.sin(player.yaw);
      const tvx = (fx * fwd + rx * strafe) * speed;
      const tvz = (fz * fwd + rz * strafe) * speed;
      const blend = 1 - Math.exp(-dt * 9);
      player.vx += (tvx - player.vx) * blend;
      player.vz += (tvz - player.vz) * blend;
      const feetY = floorY(player.x, player.z);
      const steps = Math.max(1, Math.ceil(Math.hypot(player.vx, player.vz) * dt / 0.18));
      for (let i = 0; i < steps; i++) {
        const mx = (player.vx * dt) / steps, mz = (player.vz * dt) / steps;
        if (!collides(player.x + mx, player.z, floorY(player.x + mx, player.z))) player.x += mx;
        if (!collides(player.x, player.z + mz, floorY(player.x, player.z + mz))) player.z += mz;
      }
      const moving = Math.hypot(player.vx, player.vz) > 0.4;
      const bob = moving ? Math.sin(t * 9.5) * 0.045 : Math.sin(t * 1.6) * 0.012;
      camera.position.set(player.x, floorY(player.x, player.z) + 1.68 + bob, player.z);
      fillLight.position.set(player.x, floorY(player.x, player.z) + 2.1, player.z);
      camera.rotation.y = player.yaw;
      camera.rotation.x = player.pitch;
      void feetY;

      // 區域與近門提示
      const zLabel = zoneOf(player.x, player.z);
      if (zLabel !== zoneRef.current) { zoneRef.current = zLabel; setZone(zLabel); }
      let near: DoorKey | null = null;
      if (player.z < -26) {
        let best = 3.4;
        DOORS.forEach((door, i) => {
          const d = Math.hypot(player.x - DOOR_X[i]!, player.z + 34.2);
          if (d < best) { best = d; near = door.key; }
        });
      }
      if (near !== nearRef.current) { nearRef.current = near; setNearDoor(near); }

      // 居民走動 + 揮手；真天氣/地震連動行為（雨天撐傘快走、地震停步確認安全）
      const raining = ["rain", "heavyrain", "thunder", "drizzle"].includes(weatherRef.current ?? "");
      const quaking = Boolean(quakeRef.current);
      for (const h of world.humans) {
        const a = h.path[h.seg]!;
        const b = h.path[(h.seg + 1) % h.path.length]!;
        const segLen = Math.max(0.01, Math.hypot(b[0] - a[0], b[1] - a[1]));
        const outdoor = a[1] > 2;
        h.umbrella.visible = raining && outdoor;
        const speedMul = quaking || now < h.pauseUntil ? 0 : raining && outdoor ? 1.45 : 1;
        h.t += (h.speed * speedMul * dt) / segLen;
        if (h.t >= 1) { h.t = 0; h.seg = (h.seg + 1) % h.path.length; }
        const na = h.path[h.seg]!;
        const nb = h.path[(h.seg + 1) % h.path.length]!;
        const hx = na[0] + (nb[0] - na[0]) * h.t;
        const hz = na[1] + (nb[1] - na[1]) * h.t;
        h.group.position.set(hx, floorY(hx, hz) + Math.abs(Math.sin(t * 5.2 + h.phase)) * 0.045 * speedMul, hz);
        const distPre = Math.hypot(hx - player.x, hz - player.z);
        const faceYaw = distPre < 4.2 || quaking
          ? Math.atan2(player.x - hx, player.z - hz)
          : Math.atan2(nb[0] - na[0], nb[1] - na[1]);
        let yawDiff = faceYaw - h.group.rotation.y;
        while (yawDiff > Math.PI) yawDiff -= Math.PI * 2;
        while (yawDiff < -Math.PI) yawDiff += Math.PI * 2;
        h.group.rotation.y += yawDiff * Math.min(1, dt * 5);
        h.head.rotation.x = distPre < 4.2 ? Math.sin(t * 2.2 + h.phase) * 0.07 : Math.sin(t * 1.3 + h.phase) * 0.04;
        h.head.rotation.y = Math.sin(t * 0.7 + h.phase) * (distPre < 4.2 ? 0.06 : 0.22);
        const blink = (t * 0.45 + h.phase) % 3.7 > 3.58 ? 0.12 : 1;
        for (const eye of h.eyes) eye.scale.y = blink;
        // 呼吸起伏 + 走路身體微晃 + 說話嘴巴開合，不再是木頭人
        const breath = 1 + Math.sin(t * 1.9 + h.phase) * 0.022;
        h.chest.scale.set(h.chest.scale.x, 0.82 * breath, 0.78 * breath);
        h.group.rotation.z = Math.sin(t * 5.2 + h.phase) * 0.018 * speedMul;
        h.head.rotation.z = Math.sin(t * 1.1 + h.phase) * 0.045;
        const speaking = h.bubble.visible && now < h.speakUntil;
        h.mouth.scale.y = speaking ? 1 + Math.abs(Math.sin(t * 11 + h.phase)) * 0.85 : 1;
        h.mouth.scale.x = speaking ? 0.92 : 1;
        const swing = Math.sin(t * 5.2 + h.phase) * 0.52 * speedMul;
        const distP = Math.hypot(hx - player.x, hz - player.z)
          + Math.abs(floorY(hx, hz) - floorY(player.x, player.z)) * 2;
        h.legL.rotation.x = swing; h.legR.rotation.x = -swing;
        h.shinL.rotation.x = Math.max(0, -Math.cos(t * 5.2 + h.phase)) * 0.75;
        h.shinR.rotation.x = Math.max(0, Math.cos(t * 5.2 + h.phase)) * 0.75;
        h.armL.rotation.x = -swing * 0.8;
        h.foreL.rotation.x = -0.35 - Math.max(0, swing) * 0.5;
        if (distP < 3.8) {
          h.armR.rotation.z = -2.45 + Math.sin(t * 7 + h.phase) * 0.4;
          h.armR.rotation.x = 0;
          h.foreR.rotation.x = -0.25 + Math.sin(t * 7 + h.phase) * 0.55;
          if (now > h.speakUntil) {
            h.speakUntil = now + 4200;
            const line = quaking
              ? "剛有地震消息，先確認安全，師父別慌。"
              : raining && hz > 2
                ? "下雨了，師父傘拿好，橋面慢慢走。"
                : !h.greeted
                  ? h.persona.lines[0] ?? ""
                  : h.persona.lines[h.lineIdx % h.persona.lines.length] ?? "";
            h.greeted = true;
            drawBubble(h, line);
            h.lineIdx++;
          }
          h.bubble.visible = true;
          if (nearNpcRef.current?.name !== h.persona.name) {
            nearNpcRef.current = h.persona;
            setNearNpc(h.persona);
          }
        } else {
          h.armR.rotation.z = 0.09;
          h.armR.rotation.x = swing * 0.8;
          h.foreR.rotation.x = -0.35 - Math.max(0, -swing) * 0.5;
          h.bubble.visible = false;
          if (distP > 7) h.greeted = false;
          if (nearNpcRef.current?.name === h.persona.name) {
            nearNpcRef.current = null;
            setNearNpc(null);
          }
        }
      }

      // 豹哥薪薪陪逛（左右跟隨，太遠瞬移回身邊）
      const follow = (
        pos: THREE.Vector3, side: number, group: THREE.Group,
      ): number => {
        const greeting = now < greetUntil;
        const tx = player.x + rx * side * (greeting ? 1.7 : 1.45) + fx * (greeting ? -2.4 : 3.4);
        const tz = player.z + rz * side * (greeting ? 1.7 : 1.45) + fz * (greeting ? -2.4 : 3.4);
        if (Math.hypot(tx - pos.x, tz - pos.z) > 14) { pos.x = tx; pos.z = tz; }
        const k = 1 - Math.exp(-dt * 3.2);
        const ox = pos.x, oz = pos.z;
        pos.x += (tx - pos.x) * k;
        pos.z += (tz - pos.z) * k;
        pos.y += (floorY(pos.x, pos.z) - pos.y) * Math.min(1, dt * 6);
        group.position.copy(pos);
        const mvx = pos.x - ox, mvz = pos.z - oz;
        const mv = Math.hypot(mvx, mvz);
        if (mv > 0.004) group.rotation.y = Math.atan2(mvx, mvz);
        return mv / Math.max(dt, 0.001);
      };
      const leoSpeed = follow(leoPos, -1, world.leopard.group);
      const xinSpeed = follow(xinPos, 1, world.xinxin.group);
      const trot = Math.sin(t * 10) * Math.min(1, leoSpeed / 3) * 0.6;
      world.leopard.legs[0]!.rotation.x = trot;
      world.leopard.legs[3]!.rotation.x = trot;
      world.leopard.legs[1]!.rotation.x = -trot;
      world.leopard.legs[2]!.rotation.x = -trot;
      world.leopard.tail.rotation.y = Math.sin(t * 2.6) * 0.4;
      world.leopard.head.rotation.y = Math.sin(t * 0.9) * 0.18;
      world.leopard.group.position.y += Math.abs(Math.sin(t * 10)) * 0.03 * Math.min(1, leoSpeed / 3);
      const xinBob = Math.abs(Math.sin(t * (xinSpeed > 0.4 ? 9 : 2.4))) * (xinSpeed > 0.4 ? 0.09 : 0.03);
      world.xinxin.body.position.y = xinBob;
      world.xinxin.body.rotation.z = Math.sin(t * (xinSpeed > 0.4 ? 9 : 2.4)) * 0.06;
      const drum = Math.sin(t * 6.5) * 0.5;
      world.xinxin.armL.rotation.x = -0.7 + drum;
      world.xinxin.armR.rotation.x = -0.7 - drum;

      // 火焰 / 吊燈 / 旗幟 / 螢火 / 傳送門
      world.flames.forEach((f, i) => {
        f.scale.set(1 + Math.sin(t * 11 + i * 2.1) * 0.18, 1 + Math.sin(t * 13 + i * 1.7) * 0.28, 1);
      });
      world.chandeliers.forEach((ch, i) => {
        const amp = quakeRef.current ? 0.11 : 0.02;
        ch.rotation.z = Math.sin(t * (quakeRef.current ? 2.6 : 0.8) + i * 2) * amp;
        ch.rotation.x = Math.cos(t * (quakeRef.current ? 2.2 : 0.65) + i) * amp * 0.8;
      });
      for (const flag of world.flags) {
        const posAttr = flag.geometry.getAttribute("position") as THREE.BufferAttribute;
        for (let i = 0; i < posAttr.count; i++) {
          const x = posAttr.getX(i);
          posAttr.setZ(i, Math.sin(t * 5 + x * 2.4) * 0.09 * (x + 0.95));
        }
        posAttr.needsUpdate = true;
      }
      world.fireflies.rotation.y = t * 0.012;
      world.fireflies.position.y = Math.sin(t * 0.7) * 0.35;
      world.portal.rotation.z = t * 0.7;
      const ps = 1 + Math.sin(t * 2.4) * 0.05;
      world.portal.scale.set(ps, ps, 1);

      renderer.render(scene, camera);
    };
    raf = requestAnimationFrame(frame);

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      el.removeEventListener("pointerdown", onPointerDown);
      el.removeEventListener("pointermove", onPointerMove);
      el.removeEventListener("pointerup", onPointerUp);
      el.removeEventListener("pointercancel", onPointerUp);
      scene.traverse((obj) => {
        if (obj instanceof THREE.Mesh || obj instanceof THREE.Points) {
          obj.geometry.dispose();
          const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
          for (const m of mats) {
            const mm = m as THREE.MeshStandardMaterial;
            mm.map?.dispose();
            m.dispose();
          }
        }
      });
      renderer.dispose();
      wrap.removeChild(renderer.domElement);
      apiRef.current = null;
    };
  }, []);

  const nearDef = nearDoor ? DOORS.find((d) => d.key === nearDoor) : undefined;

  // 逐人語音：男女聲線不同、每人 pitch/rate/台詞個性化（裝置語音合成，非固定模板）
  const speakNpc = (persona: NpcPersona) => {
    const line = persona.lines[speakLineRef.current % persona.lines.length] ?? "";
    speakLineRef.current++;
    apiRef.current?.talk(persona.name, line);
    toast(`${persona.name}：「${line}」`);
    try {
      const synth = window.speechSynthesis;
      if (!synth) return;
      synth.cancel();
      const utter = new SpeechSynthesisUtterance(line);
      utter.lang = "zh-TW";
      utter.pitch = persona.pitch;
      utter.rate = persona.rate;
      const all = synth.getVoices();
      const voices = [...all.filter((v) => v.lang.toLowerCase() === "zh-tw"),
        ...all.filter((v) => v.lang.toLowerCase().startsWith("zh") && v.lang.toLowerCase() !== "zh-tw")];
      const femaleHint = /female|woman|mei|ting|ya|hui|yuki|sin-ji|meijia/i;
      const maleHint = /male|man|yun|kang|zhi|wei|li-mu/i;
      const picked = voices.find((v) => (persona.gender === "female" ? femaleHint : maleHint).test(v.name))
        ?? voices[persona.gender === "female" ? 0 : Math.min(1, voices.length - 1)];
      if (picked) utter.voice = picked;
      synth.speak(utter);
    } catch { /* 無語音裝置時只顯示台詞 */ }
  };

  const joyHandlers = {
    onPointerDown: (e: React.PointerEvent<HTMLDivElement>) => {
      e.stopPropagation();
      (e.target as HTMLElement).setPointerCapture(e.pointerId);
      moveJoy(e);
    },
    onPointerMove: (e: React.PointerEvent<HTMLDivElement>) => {
      if (e.buttons === 0) return;
      moveJoy(e);
    },
    onPointerUp: () => { joyRef.current = { x: 0, y: 0 }; setJoyKnob({ x: 0, y: 0 }); },
    onPointerCancel: () => { joyRef.current = { x: 0, y: 0 }; setJoyKnob({ x: 0, y: 0 }); },
  };
  const moveJoy = (e: React.PointerEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const dx = e.clientX - (rect.left + rect.width / 2);
    const dy = e.clientY - (rect.top + rect.height / 2);
    const m = Math.hypot(dx, dy) || 1;
    const cl = Math.min(m, 38);
    joyRef.current = { x: (dx / m) * (cl / 38), y: (dy / m) * (cl / 38) };
    setJoyKnob({ x: (dx / m) * cl, y: (dy / m) * cl });
  };

  const downloadPhoto = () => {
    if (!photoUrl) return;
    const a = document.createElement("a");
    a.href = photoUrl;
    a.download = `王國城堡-${zone.replace("王國城堡・", "")}.png`;
    a.click();
    toast("城堡照片已下載，商標在右下角");
  };
  const sharePhoto = async () => {
    if (!photoUrl) return;
    try {
      const blob = await (await fetch(photoUrl)).blob();
      const file = new File([blob], "王國城堡.png", { type: "image/png" });
      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file], title: "師父的平行時空・王國城堡" });
        return;
      }
    } catch { /* 改下載 */ }
    downloadPhoto();
  };

  return (
    <div className="absolute inset-0 overflow-hidden bg-[#1d2a52]">
      <div ref={wrapRef} className="absolute inset-0" />
      {flash && <div aria-hidden className="pointer-events-none absolute inset-0 z-40 bg-white/85" />}

      {/* 區域小標：淡入淡出不擋景 */}
      <p className="pointer-events-none absolute left-3 top-safe z-20 mt-2 rounded-full bg-[rgba(16,20,40,0.42)] px-3 py-1 text-[12px] font-extrabold text-amber-100 backdrop-blur-md">
        🏰 {zone}
      </p>
      <p className="pointer-events-none absolute bottom-safe-offset-1 right-3 z-20 text-[10px] font-bold text-white/80 drop-shadow">
        {TRADEMARK}
      </p>
      {hint && (
        <p className="anim-pop pointer-events-none absolute inset-x-0 top-[16%] z-20 mx-auto w-fit max-w-[92%] rounded-full bg-[rgba(16,20,40,0.55)] px-4 py-2 text-center text-[13.5px] font-extrabold text-amber-50 backdrop-blur-md">
          搖桿走路・拖曳轉頭・走過湖橋進大門逛城堡
        </p>
      )}

      {/* 搖桿 */}
      <div
        role="application"
        aria-label="城堡走路搖桿，推住往前走"
        className="absolute bottom-safe-offset-10 left-4 z-30 flex h-[104px] w-[104px] touch-none items-center justify-center rounded-full border border-white/25 bg-[rgba(16,20,40,0.28)] backdrop-blur-[2px]"
        {...joyHandlers}
      >
        <span aria-hidden className="pointer-events-none absolute text-[10px] font-extrabold text-white/60" style={{ top: 7 }}>走</span>
        <span aria-hidden
          className="pointer-events-none block h-11 w-11 rounded-full bg-white/30 ring-1 ring-white/45"
          style={{ transform: `translate(${joyKnob.x}px, ${joyKnob.y}px)` }} />
      </div>

      {/* 右側動作：拍照 / 回大門 */}
      <div className="absolute bottom-safe-offset-10 right-4 z-30 flex flex-col items-center gap-2.5">
        <button type="button" aria-label="拍照，存下目前城堡畫面"
          onClick={() => apiRef.current?.photo()}
          className="flex h-16 w-16 items-center justify-center rounded-full border-[3px] border-white/85 bg-[rgba(16,20,40,0.35)] text-[26px] shadow-xl backdrop-blur-md active:scale-95">
          📷
        </button>
        <button type="button" aria-label="到居民身邊打招呼，看正面臉與服裝"
          onClick={() => { apiRef.current?.greet(); toast("居民停下來跟師父打招呼了"); }}
          className="flex h-11 w-11 items-center justify-center rounded-full bg-[rgba(16,20,40,0.5)] text-[17px] shadow-lg backdrop-blur-md active:scale-95">
          👋
        </button>
        <button type="button" aria-label="開啟模組入口導覽"
          onClick={onOpenModules}
          className="flex h-11 w-11 items-center justify-center rounded-full bg-[rgba(16,20,40,0.5)] text-[17px] shadow-lg backdrop-blur-md active:scale-95">
          🧭
        </button>
        <button type="button" aria-label="開啟派發房派任務看成果"
          onClick={onOpenDispatch}
          className="flex h-11 w-11 items-center justify-center rounded-full bg-[rgba(16,20,40,0.5)] text-[17px] shadow-lg backdrop-blur-md active:scale-95">
          📋
        </button>
        <button type="button" aria-label="回到湖橋看城堡全景"
          onClick={() => { apiRef.current?.reset(); toast("回到湖橋，城堡全景"); }}
          className="flex h-11 w-11 items-center justify-center rounded-full bg-[rgba(16,20,40,0.5)] text-[17px] shadow-lg backdrop-blur-md active:scale-95">
          🏰
        </button>
      </div>

      {nearNpc && !photoUrl && (
        <button type="button" aria-label={`跟${nearNpc.name}說話`}
          onClick={() => speakNpc(nearNpc)}
          style={{ bottom: "14.2rem" }}
          className="anim-pop absolute inset-x-0 z-30 mx-auto w-fit rounded-full bg-[rgba(255,250,238,0.94)] px-5 py-2.5 text-[14.5px] font-extrabold text-[#8e2434] shadow-xl active:scale-95">
          💬 跟{nearNpc.name}說話
        </button>
      )}

      {/* 一鍵導覽：點了沿紅毯走進去，不用一直推搖桿 */}
      {!photoUrl && (
        <div style={{ bottom: "11rem" }} className="absolute inset-x-0 z-20 mx-auto flex w-fit max-w-[94%] flex-wrap items-center justify-center gap-2">
          {(zone.includes("湖橋") || zone.includes("走廊")) && (
            <button type="button" aria-label="走進城堡大廳"
              onClick={() => apiRef.current?.go("hall")}
              className="rounded-full bg-[rgba(142,36,52,0.88)] px-5 py-2.5 text-[14.5px] font-extrabold text-white shadow-xl backdrop-blur-md active:scale-95">
              🚶 走進大廳
            </button>
          )}
          {zone.includes("大廳") && (
            <>
              <button type="button" aria-label="上樓梯到二樓七門"
                onClick={() => apiRef.current?.go("gallery")}
                className="rounded-full bg-[rgba(142,36,52,0.88)] px-5 py-2.5 text-[14.5px] font-extrabold text-white shadow-xl backdrop-blur-md active:scale-95">
                🪜 上二樓七門
              </button>
              <button type="button" aria-label="走出城堡回湖橋"
                onClick={() => apiRef.current?.go("out")}
                className="rounded-full bg-[rgba(16,20,40,0.62)] px-4 py-2.5 text-[14px] font-extrabold text-amber-100 shadow-lg backdrop-blur-md active:scale-95">
                🌉 出城堡
              </button>
            </>
          )}
          {(zone.includes("樓梯") || zone.includes("二樓") || zone.includes("房間")) && (
            <button type="button" aria-label="下樓回大廳"
              onClick={() => apiRef.current?.go("hall")}
              className="rounded-full bg-[rgba(16,20,40,0.62)] px-4 py-2.5 text-[14px] font-extrabold text-amber-100 shadow-lg backdrop-blur-md active:scale-95">
              ⬇ 回大廳
            </button>
          )}
        </div>
      )}

      {/* 近門提示：進玩法 / 出國門傳送地圖 */}
      {nearDef && !photoUrl && (
        <div className="anim-pop absolute inset-x-0 bottom-safe-offset-36 z-30 mx-auto flex w-fit max-w-[94%] flex-wrap items-center justify-center gap-2">
          <button type="button" aria-label={`進入${nearDef.name}玩法`}
            onClick={() => onOpenDoor(nearDef.key)}
            className="rounded-full px-5 py-3 text-[15px] font-extrabold text-white shadow-xl active:scale-95"
            style={{ background: nearDef.color }}>
            🚪 {nearDef.name}・{nearDef.sub}
          </button>
          {nearDef.key === "work" && (
            <button type="button" aria-label="進入派發房派任務看成果"
              onClick={onOpenDispatch}
              className="rounded-full bg-[rgba(16,20,40,0.88)] px-5 py-3 text-[15px] font-extrabold text-amber-100 shadow-xl backdrop-blur-md active:scale-95">
              📋 派發房
            </button>
          )}
          {nearDef.key === "travel" && (
            <button type="button" aria-label="穿過傳送門去東大門島地圖"
              onClick={onGoIsland}
              className="rounded-full bg-[rgba(16,20,40,0.82)] px-5 py-3 text-[15px] font-extrabold text-teal-100 shadow-xl backdrop-blur-md active:scale-95">
              🌀 東大門島地圖
            </button>
          )}
        </div>
      )}

      {/* 照片預覽：存圖 / 分享 */}
      {photoUrl && (
        <div className="absolute inset-0 z-50 flex items-end justify-center bg-black/55 p-3 sm:items-center"
          role="dialog" aria-label="城堡照片預覽">
          <div className="anim-pop w-full max-w-[440px] rounded-3xl bg-[#fff8ea] p-3 shadow-2xl">
            <div className="flex items-center justify-between px-1 pb-2">
              <h2 className="text-[16px] font-extrabold text-[#3a2c1c]">📷 {zone}</h2>
              <button type="button" aria-label="關閉照片預覽" onClick={() => setPhotoUrl(null)}
                className="flex h-9 w-9 items-center justify-center rounded-full bg-black/[0.06] text-[15px] font-extrabold text-[#3a2c1c]">
                ✕
              </button>
            </div>
            <img src={photoUrl} alt={`${zone}照片，右下角有商標`} className="max-h-[52vh] w-full rounded-2xl object-cover" />
            <div className="flex gap-2 pt-3">
              <button type="button" aria-label="下載城堡照片" onClick={downloadPhoto}
                className="flex-1 rounded-full bg-[#8e2434] py-3 text-[15px] font-extrabold text-white active:scale-95">
                ⬇️ 存照片
              </button>
              <button type="button" aria-label="分享城堡照片" onClick={() => void sharePhoto()}
                className="flex-1 rounded-full bg-[rgba(16,20,40,0.88)] py-3 text-[15px] font-extrabold text-white active:scale-95">
                分享
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
