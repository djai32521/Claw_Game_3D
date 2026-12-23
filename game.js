/* 3D 인형뽑기 — Three.js 크레인 게임 엔진
 * 기계(캐비닛·유리·네온) · 인형(구 물리: 중력·바닥·벽·서로 밀기) · 집게(이동·하강·잡기·미끄러짐·배출) · 카메라 2시점 · WebAudio 효과음 */
import * as THREE from "three";

export const BOX = { hx: 2.6, hz: 1.9, top: 5 };
export const CHUTE = { x0: -2.6, x1: -1.45, z0: 0.75, z1: 1.9 };
const HOME = { x: -2.02, z: 1.32 }, CLAW_Y = 4.25, SPEED = 1.15, DROP_V = 1.7, TIME = 15;
export const PALETTE = { pink: "#f9a8d4", sky: "#7dd3fc", mint: "#86efac", lemon: "#fde047", lilac: "#c4b5fd", peach: "#fdba74", white: "#f8fafc", brown: "#b08968", gray: "#a1a1aa", red: "#f87171", navy: "#3b4a8c", orange: "#fb923c" };
export const KINDS = ["bear", "cat", "bunny", "duck", "slime", "star", "ghost", "dino", "penguin", "frog"];
export const POINTS = { common: 10, rare: 30, legendary: 100 };
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

/* ---------- 효과음 ---------- */
export class Sfx {
  constructor() { this.muted = localStorage.getItem("cg.mute") === "1"; }
  ensure() { if (this.ctx || this.muted) return; try { this.ctx = new AudioContext(); this.m = this.ctx.createGain(); this.m.gain.value = 0.45; this.m.connect(this.ctx.destination); } catch {} }
  setMuted(v) { this.muted = v; localStorage.setItem("cg.mute", v ? "1" : "0"); if (this.m) this.m.gain.value = v ? 0 : 0.45; if (!v) this.ensure(); }
  tone(f, d = 0.12, type = "square", vol = 0.15, slide = 0) {
    if (!this.ctx || this.muted) return; const c = this.ctx, o = c.createOscillator(), g = c.createGain(), t = c.currentTime;
    o.type = type; o.frequency.setValueAtTime(f, t); if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, f + slide), t + d);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + d); o.connect(g).connect(this.m); o.start(t); o.stop(t + d);
  }
  coin() { this.tone(988, 0.08); setTimeout(() => this.tone(1319, 0.25), 80); }
  move() { this.tone(180, 0.05, "sawtooth", 0.03); }
  drop() { this.tone(520, 0.6, "triangle", 0.12, -380); }
  grab() { this.tone(240, 0.1, "square", 0.1); }
  lift() { this.tone(260, 0.7, "triangle", 0.08, 260); }
  miss() { this.tone(330, 0.18, "sawtooth", 0.1); setTimeout(() => this.tone(220, 0.35, "sawtooth", 0.1), 160); }
  win() { [523, 659, 784, 1047, 1319].forEach((f, i) => setTimeout(() => this.tone(f, 0.18, "square", 0.12), i * 90)); }
}

/* ---------- 텍스처 ---------- */
function canvasTex(w, h, draw) { const c = document.createElement("canvas"); c.width = w; c.height = h; draw(c.getContext("2d"), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; }
const signTex = (text, sub) => canvasTex(1024, 256, (g, w, h) => {
  const gr = g.createLinearGradient(0, 0, w, 0); gr.addColorStop(0, "#db2777"); gr.addColorStop(1, "#7c3aed"); g.fillStyle = gr; g.fillRect(0, 0, w, h);
  g.fillStyle = "rgba(255,255,255,.12)"; for (let i = 0; i < w; i += 40) g.fillRect(i, 0, 18, h);
  g.fillStyle = "#fff"; g.textAlign = "center"; g.textBaseline = "middle"; g.shadowColor = "#fff0f6"; g.shadowBlur = 24;
  g.font = "900 96px system-ui,sans-serif"; g.fillText(text.slice(0, 18), w / 2, sub ? 105 : h / 2);
  if (sub) { g.shadowBlur = 0; g.font = "700 40px system-ui,sans-serif"; g.fillText(sub.slice(0, 40), w / 2, 196); }
});
const floorTex = () => canvasTex(256, 256, (g, w, h) => { g.fillStyle = "#3b1d5e"; g.fillRect(0, 0, w, h); g.fillStyle = "#4c2a78"; for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) if ((x + y) % 2) g.fillRect(x * 32, y * 32, 32, 32); });
const faceTex = (kind) => canvasTex(128, 128, (g) => {
  g.fillStyle = "#1f1f2e"; g.beginPath(); g.arc(44, 58, 9, 0, 7); g.arc(84, 58, 9, 0, 7); g.fill();
  g.fillStyle = "#fff"; g.beginPath(); g.arc(47, 55, 3, 0, 7); g.arc(87, 55, 3, 0, 7); g.fill();
  if (kind === "duck" || kind === "penguin") { g.fillStyle = "#fb923c"; g.beginPath(); g.ellipse(64, 78, 14, 8, 0, 0, 7); g.fill(); }
  else { g.strokeStyle = "#1f1f2e"; g.lineWidth = 4; g.lineCap = "round"; g.beginPath(); g.arc(58, 74, 6, 0.2, Math.PI - 0.2); g.stroke(); g.beginPath(); g.arc(70, 74, 6, 0.2, Math.PI - 0.2); g.stroke(); }
  g.fillStyle = "rgba(244,114,182,.55)"; g.beginPath(); g.ellipse(30, 76, 9, 6, 0, 0, 7); g.ellipse(98, 76, 9, 6, 0, 0, 7); g.fill();
});
const faceCache = {};

/* ---------- 인형 모델 ---------- */
function plush(def) {
  const g = new THREE.Group(), col = PALETTE[def.color] || def.color || "#f9a8d4", r = def.r;
  const m = new THREE.MeshStandardMaterial({ color: col, roughness: 0.95 }), m2 = new THREE.MeshStandardMaterial({ color: new THREE.Color(col).offsetHSL(0, -0.1, 0.12), roughness: 0.95 });
  const add = (geo, mm, x, y, z, s = [1, 1, 1]) => { const o = new THREE.Mesh(geo, mm); o.position.set(x * r, y * r, z * r); o.scale.set(...s); g.add(o); return o; };
  const k = def.kind;
  const body = k === "slime" ? add(new THREE.SphereGeometry(r, 24, 16), m, 0, -0.1, 0, [1.1, 0.8, 1.1]) : k === "star" ? null : add(new THREE.SphereGeometry(r, 24, 16), m, 0, 0, 0, k === "ghost" ? [0.95, 1.08, 0.95] : [1, 0.95, 1]);
  if (k === "star") {
    const sh = new THREE.Shape(); for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2 + Math.PI / 2, rr = i % 2 ? r * 0.5 : r * 1.12; i ? sh.lineTo(Math.cos(a) * rr, Math.sin(a) * rr) : sh.moveTo(Math.cos(a) * rr, Math.sin(a) * rr); }
    const s = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: r * 0.7, bevelEnabled: true, bevelSize: r * 0.15, bevelThickness: r * 0.15, bevelSegments: 3 }), m); s.position.z = -r * 0.35; g.add(s);
  }
  if (k === "bear" || k === "cat" || k === "bunny" || k === "dino" || k === "frog") {
    const ear = k === "cat" ? new THREE.ConeGeometry(r * 0.3, r * 0.45, 8) : k === "bunny" ? new THREE.CapsuleGeometry(r * 0.14, r * 0.7, 4, 8) : new THREE.SphereGeometry(r * 0.26, 12, 10);
    const y = k === "bunny" ? 1.15 : k === "frog" ? 0.78 : 0.85, x = k === "frog" ? 0.42 : 0.55;
    if (k === "dino") { for (let i = 0; i < 4; i++) add(new THREE.ConeGeometry(r * 0.15, r * 0.3, 6), m2, 0, 0.98 - i * 0.05, -0.2 - i * 0.32).rotation.x = -0.4 - i * 0.35; }
    else { add(ear, k === "frog" ? m : m, -x, y, 0).rotation.z = 0.25; add(ear, m, x, y, 0).rotation.z = -0.25; }
  }
  if (k === "duck") add(new THREE.SphereGeometry(r * 0.3, 12, 10), m, 0.55, 0.1, -0.3, [1, 0.6, 1.4]), add(new THREE.SphereGeometry(r * 0.3, 12, 10), m, -0.55, 0.1, -0.3, [1, 0.6, 1.4]);
  if (k === "penguin") add(new THREE.SphereGeometry(r * 0.75, 16, 12), new THREE.MeshStandardMaterial({ color: "#f8fafc", roughness: 0.95 }), 0, -0.1, 0.35, [1, 1.05, 0.6]);
  if (k !== "slime" && k !== "star") add(new THREE.SphereGeometry(r * 0.42, 14, 10), m2, 0, -0.15, 0.75, [1, 0.8, 0.6]);
  const ft = faceCache[k] || (faceCache[k] = faceTex(k));
  const face = new THREE.Mesh(new THREE.PlaneGeometry(r * 1.2, r * 1.2), new THREE.MeshBasicMaterial({ map: ft, transparent: true, depthWrite: false }));
  face.position.set(0, k === "slime" ? -0.05 * r : 0.12 * r, (k === "star" ? 0.55 : 1.0) * r + 0.01); g.add(face);
  if (def.rarity === "legendary") { const halo = new THREE.Mesh(new THREE.TorusGeometry(r * 0.55, r * 0.06, 8, 24), new THREE.MeshBasicMaterial({ color: "#fde047" })); halo.position.y = r * 1.35; halo.rotation.x = Math.PI / 2; g.add(halo); }
  else if (def.rarity === "rare") { const b = new THREE.Mesh(new THREE.SphereGeometry(r * 0.16, 10, 8), new THREE.MeshBasicMaterial({ color: "#a78bfa" })); b.position.set(0.5 * r, 0.75 * r, 0.6 * r); g.add(b); }
  return g;
}

/* ---------- 게임 ---------- */
export class ClawGame {
  constructor(el, hooks) {
    this.el = el; this.hooks = hooks; this.keys = {}; this.sfx = new Sfx(); this.view = 0;
    const r = this.renderer = new THREE.WebGLRenderer({ antialias: true }); r.setPixelRatio(Math.min(devicePixelRatio, 1.5)); r.toneMapping = THREE.ACESFilmicToneMapping; r.domElement.className = "gl"; el.prepend(r.domElement);
    const s = this.scene = new THREE.Scene(); s.background = new THREE.Color("#140a24"); s.fog = new THREE.Fog("#140a24", 14, 30);
    this.camera = new THREE.PerspectiveCamera(42, 1, 0.1, 100);
    s.add(new THREE.HemisphereLight("#ffe4f3", "#2a1747", 1.1));
    const key = new THREE.DirectionalLight("#ffffff", 1.6); key.position.set(3, 9, 6); s.add(key);
    const pl = new THREE.PointLight("#f0abfc", 18, 12, 1.5); pl.position.set(0, 4.6, 0); s.add(pl);
    this.buildMachine();
    this.claw = this.buildClaw();
    this.prizes = []; this.won = []; this.rnd = Math.random; this.last = performance.now(); this.acc = 0; this.clock = 0;
    this.resize(); new ResizeObserver(() => this.resize()).observe(el);
    const loop = (t) => { const dt = Math.min(0.05, (t - this.last) / 1000); this.last = t; this.frame(dt); requestAnimationFrame(loop); };
    requestAnimationFrame(loop);
  }
  resize() { const w = this.el.clientWidth || 800, h = this.el.clientHeight || 600; this.renderer.setSize(w, h, false); this.camera.aspect = w / h; this.camera.updateProjectionMatrix(); this.portrait = h > w * 1.1; }

  buildMachine() {
    const s = this.scene, B = BOX, frame = new THREE.MeshStandardMaterial({ color: "#ec4899", roughness: 0.35, metalness: 0.3 }), white = new THREE.MeshStandardMaterial({ color: "#fdf2f8", roughness: 0.5 });
    const add = (geo, m, x, y, z) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); s.add(o); return o; };
    // 바닥(인형 구덩이) + 받침대
    const ft = floorTex(); ft.wrapS = ft.wrapT = THREE.RepeatWrapping; ft.repeat.set(2, 1.5);
    add(new THREE.BoxGeometry(B.hx * 2, 0.2, B.hz * 2), new THREE.MeshStandardMaterial({ map: ft, roughness: 0.9 }), 0, -0.1, 0);
    add(new THREE.BoxGeometry(B.hx * 2 + 0.6, 2.2, B.hz * 2 + 0.6), frame, 0, -1.3, 0);
    add(new THREE.BoxGeometry(B.hx * 2 + 0.7, 0.12, B.hz * 2 + 0.7), white, 0, -0.18, 0);
    // 배출구(구멍) + 투명 가림막
    const cw = CHUTE.x1 - CHUTE.x0, cd = CHUTE.z1 - CHUTE.z0, cx = (CHUTE.x0 + CHUTE.x1) / 2, cz = (CHUTE.z0 + CHUTE.z1) / 2;
    add(new THREE.BoxGeometry(cw, 0.22, cd), new THREE.MeshStandardMaterial({ color: "#0b0614" }), cx, -0.08, cz);
    const glassW = new THREE.MeshStandardMaterial({ color: "#e0f2fe", transparent: true, opacity: 0.28, roughness: 0.1 });
    add(new THREE.BoxGeometry(0.06, 0.7, cd), glassW, CHUTE.x1, 0.35, cz); add(new THREE.BoxGeometry(cw, 0.7, 0.06), glassW, cx, 0.35, CHUTE.z0);
    const ring = add(new THREE.BoxGeometry(cw, 0.04, cd), new THREE.MeshBasicMaterial({ color: "#fde047", wireframe: true }), cx, 0.72, cz);
    this.chuteRing = ring;
    // 배출 문(앞면)
    this.door = add(new THREE.BoxGeometry(1.0, 0.8, 0.08), new THREE.MeshStandardMaterial({ color: "#1f0b33", emissive: "#7c3aed", emissiveIntensity: 0.4 }), cx, -1.0, B.hz + 0.32);
    // 기둥 + 지붕 + 사인
    for (const x of [-B.hx - 0.15, B.hx + 0.15]) for (const z of [-B.hz - 0.15, B.hz + 0.15]) add(new THREE.BoxGeometry(0.3, B.top + 0.3, 0.3), frame, x, B.top / 2, z);
    add(new THREE.BoxGeometry(B.hx * 2 + 0.6, 0.5, B.hz * 2 + 0.6), frame, 0, B.top + 0.25, 0);
    this.sign = add(new THREE.BoxGeometry(B.hx * 2 + 0.6, 1.2, 0.15), new THREE.MeshBasicMaterial({ color: "#fff" }), 0, B.top + 1.1, B.hz + 0.25);
    // 유리(뒤·옆) — 앞은 비워 둠(시야)
    const glass = new THREE.MeshStandardMaterial({ color: "#c4b5fd", transparent: true, opacity: 0.12, roughness: 0.05, side: THREE.DoubleSide, depthWrite: false });
    add(new THREE.PlaneGeometry(B.hx * 2, B.top), glass, 0, B.top / 2, -B.hz);
    const sg = new THREE.PlaneGeometry(B.hz * 2, B.top); add(sg, glass, -B.hx, B.top / 2, 0).rotation.y = Math.PI / 2; add(sg, glass, B.hx, B.top / 2, 0).rotation.y = Math.PI / 2;
    // 뒷벽 네온 패턴
    const back = add(new THREE.PlaneGeometry(B.hx * 2, B.top), new THREE.MeshBasicMaterial({ map: canvasTex(512, 512, (g, w, h) => { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, "#3b0764"); gr.addColorStop(1, "#831843"); g.fillStyle = gr; g.fillRect(0, 0, w, h); g.fillStyle = "rgba(255,255,255,.18)"; for (let i = 0; i < 26; i++) { g.beginPath(); g.arc(Math.random() * w, Math.random() * h, 3 + Math.random() * 8, 0, 7); g.fill(); } g.strokeStyle = "#f0abfc"; g.lineWidth = 6; g.strokeRect(14, 14, w - 28, h - 28); }) }), 0, B.top / 2, -B.hz - 0.02);
    // 레일(갠트리)
    const rail = new THREE.MeshStandardMaterial({ color: "#d4d4d8", metalness: 0.8, roughness: 0.3 });
    for (const z of [-B.hz + 0.1, B.hz - 0.1]) add(new THREE.BoxGeometry(B.hx * 2, 0.1, 0.1), rail, 0, CLAW_Y + 0.55, z);
    this.bridge = add(new THREE.BoxGeometry(0.16, 0.12, B.hz * 2), rail, 0, CLAW_Y + 0.5, 0);
    // 방 바닥·벽(분위기)
    add(new THREE.PlaneGeometry(40, 40), new THREE.MeshStandardMaterial({ color: "#1e1033", roughness: 1 }), 0, -2.4, 0).rotation.x = -Math.PI / 2;
    // 마커(집게 아래 레이저 점)
    this.marker = add(new THREE.RingGeometry(0.12, 0.2, 24), new THREE.MeshBasicMaterial({ color: "#f43f5e", transparent: true, opacity: 0.85, depthWrite: false }), 0, 0.02, 0);
    this.marker.rotation.x = -Math.PI / 2;
  }
  setSign(text, sub) { this.sign.material = new THREE.MeshBasicMaterial({ map: signTex(text, sub) }); }
  buildClaw() {
    const g = new THREE.Group(), metal = new THREE.MeshStandardMaterial({ color: "#e5e7eb", metalness: 0.9, roughness: 0.25 }), gold = new THREE.MeshStandardMaterial({ color: "#fbbf24", metalness: 0.8, roughness: 0.3 });
    const cart = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.22, 0.42), gold); g.add(cart);
    const cable = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 1, 6), metal); g.add(cable);
    const head = new THREE.Group(); g.add(head);
    head.add(new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.26, 0.28, 16), gold));
    const prongs = [];
    for (let i = 0; i < 3; i++) {
      const piv = new THREE.Group(); piv.rotation.y = (i / 3) * Math.PI * 2; head.add(piv);
      const arm = new THREE.Group(); arm.position.set(0, -0.12, 0.2); piv.add(arm);
      const a1 = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.5, 0.05), metal); a1.position.set(0, -0.25, 0.08); a1.rotation.x = 0.35; arm.add(a1);
      const a2 = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.42, 0.05), metal); a2.position.set(0, -0.62, 0.06); a2.rotation.x = -0.45; arm.add(a2);
      const tip = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 6), gold); tip.position.set(0, -0.82, -0.04); arm.add(tip);
      prongs.push(arm);
    }
    this.scene.add(g);
    Object.assign(this, { clawG: g, cable, head, prongs });
    return { x: HOME.x, z: HOME.z, y: CLAW_Y, open: 1, state: "idle", hold: null, t: 0 };
  }

  /* ----- 인형 배치 ----- */
  load(machine, seed = 1) {
    for (const p of this.prizes) this.scene.remove(p.g);
    this.prizes = []; this.machine = machine;
    this.setSign(machine.name, machine.tagline);
    let a = seed * 9973 + 7; const rnd = () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    const defs = machine.prizes; let n = 0;
    const count = 22;
    for (let i = 0; i < count; i++) {
      const d = defs[i % defs.length];
      const r = d.rarity === "legendary" ? 0.5 : d.rarity === "rare" ? 0.46 : 0.42 + rnd() * 0.06;
      const def = { ...d, r };
      const g = plush(def); this.scene.add(g);
      let x, z; do { x = -B().hx + 0.5 + rnd() * (B().hx * 2 - 1); z = -B().hz + 0.5 + rnd() * (B().hz * 2 - 1); } while (inChute(x, z, 0.6));
      const p = { id: n++, def, g, r, pos: new THREE.Vector3(x, 0.6 + rnd() * 3.5, z), vel: new THREE.Vector3(), rot: rnd() * 6.28, spin: 0, held: false, gone: false };
      g.rotation.y = p.rot; this.prizes.push(p);
    }
    for (let i = 0; i < 900; i++) this.physics(1 / 120);
    this.prizes.forEach((p) => p.vel.set(0, 0, 0));
    Object.assign(this.claw, { x: HOME.x, z: HOME.z, y: CLAW_Y, open: 1, state: "idle", hold: null, t: 0 });
    this.sync();
  }

  /* ----- 진행 ----- */
  newSession(credits) { this.credits = credits; this.score = 0; this.won = []; this.attempts = 0; this.misses = 0; this.slips = 0; this.nearMiss = 0; this.over = false; this.claw.state = "idle"; this.emit(); }
  insertCoin() {
    if (this.claw.state !== "idle" || this.credits <= 0) return false;
    this.credits--; this.attempts++; this.claw.state = "move"; this.claw.t = TIME; this.sfx.ensure(); this.sfx.coin(); this.emit(); this.hooks.event?.("coin"); return true;
  }
  drop() { if (this.claw.state === "move") { this.claw.state = "down"; this.sfx.drop(); this.emit(); } }

  frame(dt) {
    this.clock += dt; this.acc += dt; const st = 1 / 120;
    while (this.acc >= st) { this.acc -= st; this.update(st); }
    this.sync(); this.cameraUpdate(dt);
    this.renderer.render(this.scene, this.camera);
  }
  update(dt) {
    const c = this.claw, k = this.keys;
    if (c.state === "move") {
      let dx = (k.ArrowRight || k.KeyD || k.right ? 1 : 0) - (k.ArrowLeft || k.KeyA || k.left ? 1 : 0);
      let dz = (k.ArrowDown || k.KeyS || k.down ? 1 : 0) - (k.ArrowUp || k.KeyW || k.up ? 1 : 0);
      if (this.view === 1) [dx, dz] = [dz, -dx];   // 옆 시점: 화면 기준으로 회전
      if (dx || dz) { const l = Math.hypot(dx, dz); c.x += (dx / l) * SPEED * dt; c.z += (dz / l) * SPEED * dt; if ((this.clock * 8) % 1 < 0.08) this.sfx.move(); }
      c.x = clamp(c.x, -BOX.hx + 0.3, BOX.hx - 0.3); c.z = clamp(c.z, -BOX.hz + 0.3, BOX.hz - 0.3);
      c.t -= dt; if (c.t <= 0) this.drop();
    } else if (c.state === "down") {
      c.y -= DROP_V * dt;
      const tipY = c.y - 1.0;
      const under = this.prizes.filter((p) => !p.gone && Math.hypot(p.pos.x - c.x, p.pos.z - c.z) < p.r * 0.9);
      const topY = Math.max(0.05, ...under.map((p) => p.pos.y + p.r * 0.35));
      if (tipY <= topY) { c.state = "close"; c.t = 0.55; this.sfx.grab(); }
    } else if (c.state === "close") {
      c.open = Math.max(0, c.open - dt / 0.5); c.t -= dt;
      if (c.t <= 0) { this.tryGrab(); c.state = "up"; this.sfx.lift(); }
    } else if (c.state === "up") {
      c.y = Math.min(CLAW_Y, c.y + DROP_V * 0.8 * dt);
      this.slipCheck(dt);
      if (c.y >= CLAW_Y) c.state = "return";
    } else if (c.state === "return") {
      const dx = HOME.x - c.x, dz = HOME.z - c.z, d = Math.hypot(dx, dz);
      if (d < 0.02) { c.state = "release"; c.t = 1.5; }
      else { const s = Math.min(d, SPEED * 1.1 * dt); c.x += (dx / d) * s; c.z += (dz / d) * s; }
      this.slipCheck(dt);
    } else if (c.state === "release") {
      c.open = Math.min(1, c.open + dt / 0.4); c.t -= dt;
      if (c.hold && c.open > 0.5) this.letGo(false);
      if (c.t <= 0) { c.state = "idle"; c.y = CLAW_Y; this.afterAttempt(); }
    }
    if (c.state !== "close" && c.state !== "up" && c.state !== "return" && c.state !== "release" && c.state !== "down") c.open = Math.min(1, c.open + dt * 2);
    if (c.hold) { const p = c.hold; p.pos.set(c.x, c.y - 0.8 - p.r * 0.2, c.z); p.vel.set(0, 0, 0); }
    this.physics(dt);
    this.checkChute();
    this.emitT = (this.emitT || 0) + dt; if (this.emitT > 0.1) { this.emitT = 0; this.emit(); }
  }
  tryGrab() {
    const c = this.claw; let best = null, bd = 1e9;
    for (const p of this.prizes) { if (p.gone) continue; const d = Math.hypot(p.pos.x - c.x, p.pos.z - c.z), dy = c.y - 1.0 - (p.pos.y + p.r * 0.35); if (d < p.r + 0.3 && dy < 0.6 && d < bd) { bd = d; best = p; } }
    this.lastOffset = best ? bd / best.r : null;
    if (!best) { this.result = "air"; return; }
    const diff = clamp(+best.def.difficulty || 0.4, 0.05, 0.95);
    const align = clamp(1 - bd / (best.r * 1.05), 0, 1);
    const chance = clamp(0.15 + align * 0.95 - diff * 0.35, 0.03, 0.97);
    this.lastChance = chance;
    if (this.rnd() < chance) { c.hold = best; best.held = true; best.slipRisk = clamp((1 - align) * 0.7 + diff * 0.35, 0.02, 0.8); this.result = "hold"; this.hooks.event?.("grab", best.def); }
    else { this.result = "miss"; const dx = best.pos.x - c.x || 0.1, dz = best.pos.z - c.z || 0.1, l = Math.hypot(dx, dz); best.vel.set((dx / l) * 1.4, 1.2, (dz / l) * 1.4); if (align > 0.35) this.nearMiss++; }
  }
  slipCheck(dt) { const c = this.claw; if (!c.hold) return; if (this.rnd() < c.hold.slipRisk * dt * 0.3) { this.slips++; this.letGo(true); this.result = "slip"; this.hooks.event?.("slip"); this.sfx.miss(); } }
  letGo(slip) { const c = this.claw, p = c.hold; if (!p) return; p.held = false; p.vel.set(slip ? (this.rnd() - 0.5) * 0.8 : 0, -0.5, slip ? (this.rnd() - 0.5) * 0.8 : 0); p.spin = (this.rnd() - 0.5) * 6; c.hold = null; }
  afterAttempt() {
    if (this.pendingWin) { this.pendingWin = false; } else if (this.result !== "win") { this.misses++; if (this.result !== "slip") this.sfx.miss(); this.hooks.event?.(this.result === "air" ? "miss" : this.result === "slip" ? "slipEnd" : "miss"); }
    this.result = null;
    if (this.credits <= 0 && !this.prizes.some((p) => !p.gone && p.pos.y < -0.2)) { this.over = true; this.hooks.over?.(this.summary()); }
    this.emit();
  }
  checkChute() {
    for (const p of this.prizes) {
      if (p.gone || p.held) continue;
      if (inChute(p.pos.x, p.pos.z, 0) && p.pos.y < -0.25) {
        p.gone = true; this.scene.remove(p.g); this.score += POINTS[p.def.rarity] || 10; this.won.push(p.def);
        this.result = "win"; this.sfx.win(); this.hooks.event?.("win", p.def); this.hooks.won?.(p.def);
      }
    }
  }
  summary() { return { score: this.score, won: this.won.map((d) => ({ name: d.name, rarity: d.rarity, kind: d.kind })), attempts: this.attempts, misses: this.misses, slips: this.slips, nearMiss: this.nearMiss, machine: this.machine?.name }; }

  physics(dt) {
    const ps = this.prizes.filter((p) => !p.gone && !p.held), g = -9.8;
    for (const p of ps) {
      p.vel.y += g * dt; p.pos.addScaledVector(p.vel, dt); p.rot += p.spin * dt; p.spin *= 0.98;
      const overHole = inChute(p.pos.x, p.pos.z, -p.r * 0.1);
      if (!overHole && p.pos.y < p.r * 0.85) { p.pos.y = p.r * 0.85; if (p.vel.y < 0) p.vel.y *= -0.2; p.vel.x *= 0.9; p.vel.z *= 0.9; }
      if (overHole && p.pos.y < -0.2) { p.vel.x *= 0.5; p.vel.z *= 0.5; }
      if (p.pos.y < -1.6) { p.pos.y = -1.6; p.vel.set(0, 0, 0); }
      // 벽
      const lim = (v, lo, hi, axis) => { if (v < lo) { p.pos[axis] = lo; p.vel[axis] = Math.abs(p.vel[axis]) * 0.3; } else if (v > hi) { p.pos[axis] = hi; p.vel[axis] = -Math.abs(p.vel[axis]) * 0.3; } };
      if (p.pos.y > -0.1) { lim(p.pos.x, -BOX.hx + p.r * 0.8, BOX.hx - p.r * 0.8, "x"); lim(p.pos.z, -BOX.hz + p.r * 0.8, BOX.hz - p.r * 0.8, "z"); }
      // 배출구 가림막(구덩이 쪽에서 굴러 들어가지 않게, 낮은 높이에서만)
      if (p.pos.y < 0.7 + p.r * 0.5 && p.pos.y > -0.1) {
        const inX = p.pos.x < CHUTE.x1 + p.r * 0.7, inZ = p.pos.z > CHUTE.z0 - p.r * 0.7;
        if (inX && inZ && !inChute(p.pos.x, p.pos.z, -p.r * 0.2)) {
          const ox = CHUTE.x1 + p.r * 0.7 - p.pos.x, oz = p.pos.z - (CHUTE.z0 - p.r * 0.7);
          if (ox < oz) { p.pos.x = CHUTE.x1 + p.r * 0.7; p.vel.x = Math.abs(p.vel.x) * 0.3; } else { p.pos.z = CHUTE.z0 - p.r * 0.7; p.vel.z = -Math.abs(p.vel.z) * 0.3; }
        }
      }
    }
    // 인형끼리
    for (let i = 0; i < ps.length; i++) for (let j = i + 1; j < ps.length; j++) {
      const a = ps[i], b = ps[j], dx = b.pos.x - a.pos.x, dy = b.pos.y - a.pos.y, dz = b.pos.z - a.pos.z, d2 = dx * dx + dy * dy + dz * dz, rr = (a.r + b.r) * 0.82;
      if (d2 < rr * rr && d2 > 1e-6) {
        const d = Math.sqrt(d2), o = (rr - d) / 2, nx = dx / d, ny = dy / d, nz = dz / d;
        a.pos.x -= nx * o; a.pos.y -= ny * o; a.pos.z -= nz * o; b.pos.x += nx * o; b.pos.y += ny * o; b.pos.z += nz * o;
        const rv = (b.vel.x - a.vel.x) * nx + (b.vel.y - a.vel.y) * ny + (b.vel.z - a.vel.z) * nz;
        if (rv < 0) { const im = rv * 0.6; a.vel.x += nx * im; a.vel.y += ny * im; a.vel.z += nz * im; b.vel.x -= nx * im; b.vel.y -= ny * im; b.vel.z -= nz * im; }
        a.vel.multiplyScalar(0.995); b.vel.multiplyScalar(0.995);
      }
    }
    // 집게 하강 중엔 집게 팁이 인형을 살짝 밀어냄
    const c = this.claw;
    if (c.state === "down" || c.state === "close") for (const p of ps) { const dx = p.pos.x - c.x, dz = p.pos.z - c.z, d = Math.hypot(dx, dz); if (d < p.r + 0.15 && d > p.r * 0.9 && Math.abs(p.pos.y - (c.y - 0.9)) < p.r) { p.pos.x += (dx / d) * 0.004; p.pos.z += (dz / d) * 0.004; } }
  }

  /* ----- 그리기 ----- */
  sync() {
    const c = this.claw;
    this.clawG.position.set(c.x, CLAW_Y + 0.4, c.z); this.bridge.position.x = c.x;
    const len = CLAW_Y + 0.4 - c.y; this.cable.scale.y = Math.max(0.01, len); this.cable.position.y = -len / 2;
    this.head.position.y = -len - 0.12;
    const open = c.hold ? 0.25 : c.open;
    this.prongs.forEach((a) => (a.rotation.x = -0.15 - open * 0.55 + (c.hold ? 0.12 : 0)));
    this.head.rotation.y = c.state === "move" ? Math.sin(this.clock * 3) * 0.05 : 0;
    for (const p of this.prizes) if (!p.gone) { p.g.position.copy(p.pos); p.g.rotation.y = p.rot; }
    this.marker.position.set(c.x, 0.03 + Math.max(0, ...this.prizes.filter((p) => !p.gone && !p.held && Math.hypot(p.pos.x - c.x, p.pos.z - c.z) < p.r).map((p) => p.pos.y + p.r * 0.9)), c.z);
    this.marker.visible = c.state === "move";
    this.chuteRing.material.color.set(Math.sin(this.clock * 6) > 0 ? "#fde047" : "#f472b6");
  }
  setView(v) { this.view = v; }
  cameraUpdate(dt) {
    const cam = this.camera, c = this.claw, far = this.portrait ? 1.55 : 1;
    let tx, ty, tz, lx, ly, lz;
    if (this.view === 0) { tx = c.x * 0.15; ty = 5.4 * (this.portrait ? 1.2 : 1); tz = 12.6 * far; lx = c.x * 0.1; ly = 2.45; lz = 0; }
    else { tx = 11.5 * far; ty = 5.2 * (this.portrait ? 1.2 : 1); tz = c.z * 0.2; lx = 0; ly = 2.2; lz = c.z * 0.1; }
    const k = this.camInit ? Math.min(1, dt * 4) : 1; this.camInit = true;
    cam.position.x += (tx - cam.position.x) * k; cam.position.y += (ty - cam.position.y) * k; cam.position.z += (tz - cam.position.z) * k;
    this.look = this.look || new THREE.Vector3(lx, ly, lz); this.look.x += (lx - this.look.x) * k; this.look.y += (ly - this.look.y) * k; this.look.z += (lz - this.look.z) * k;
    cam.lookAt(this.look);
  }
  emit() { this.hooks.hud?.({ credits: this.credits, score: this.score, won: this.won.length, time: Math.max(0, this.claw.t), state: this.claw.state }); }
}
const B = () => BOX;
function inChute(x, z, m) { return x > CHUTE.x0 - m && x < CHUTE.x1 + m && z > CHUTE.z0 - m && z < CHUTE.z1 + m; }
export const CLAW = { HOME, SPEED };
