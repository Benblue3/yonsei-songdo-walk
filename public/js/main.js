import * as THREE from 'three';
import { buildCampus, pushOut, SPAWN, BUILDINGS, PATHS, ORIGIN } from './campus.js';
import { createEnvironment } from './environment.js';
import { makeAvatar, animateAvatar } from './avatar.js';

const $ = (id) => document.getElementById(id);

// ---------- ?뚮뜑??/ ??----------
const canvas = $('scene');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(60, 1, 0.3, 2500);
function resize() {
  renderer.setSize(innerWidth, innerHeight, false);
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
}
addEventListener('resize', resize);
resize();

const campus = buildCampus(scene);
const env = createEnvironment(scene, renderer, campus);

// ---------- ?ㅻ쾭?덉씠 (嫄대Ъ ?쇰꺼) ----------
const overlay = $('overlay');
for (const l of campus.labels) {
  l.el = document.createElement('div');
  l.el.className = 'blabel';
  l.el.textContent = l.name;
  overlay.appendChild(l.el);
}

// ---------- ?뚮젅?댁뼱 ----------
const me = { id: null, name: '', x: SPAWN.x, z: SPAWN.z, ry: SPAWN.yaw + Math.PI, moving: false, avatar: null };
const others = new Map(); // id -> {name,color,avatar,tag,x,z,ry,tx,tz,tr,moving}
let yaw = SPAWN.yaw, pitch = 0.32, dist = 9;
const keys = new Set();
const joy = { x: 0, y: 0 };

function makeTag(name) {
  const el = document.createElement('div');
  el.className = 'tag';
  const bubble = document.createElement('div'); bubble.className = 'bubble';
  const nm = document.createElement('div'); nm.className = 'nm'; nm.textContent = name;
  el.append(bubble, nm);
  overlay.appendChild(el);
  return { el, bubble, timer: 0 };
}
function say(tag, text) {
  tag.bubble.textContent = text;
  tag.el.classList.add('talking');
  clearTimeout(tag.timer);
  tag.timer = setTimeout(() => tag.el.classList.remove('talking'), 6000);
}

// ---------- ?낅젰 ----------
const chatInput = $('chatInput');
addEventListener('keydown', (e) => {
  if (document.activeElement === chatInput) {
    if (e.key === 'Escape') chatInput.blur();
    return;
  }
  if (document.activeElement?.tagName === 'INPUT') return;
  if (e.key === 'Enter' && me.id) { e.preventDefault(); chatInput.focus(); keys.clear(); return; }
  keys.add(e.code);
});
addEventListener('keyup', (e) => keys.delete(e.code));
addEventListener('blur', () => keys.clear());
document.addEventListener('visibilitychange', () => keys.clear());

let drag = null;
canvas.addEventListener('pointerdown', (e) => {
  drag = { id: e.pointerId, x: e.clientX, y: e.clientY };
  try { canvas.setPointerCapture(e.pointerId); } catch {}
  chatInput.blur();
});
canvas.addEventListener('pointermove', (e) => {
  if (!drag || drag.id !== e.pointerId) return;
  yaw -= (e.clientX - drag.x) * 0.005;
  pitch = Math.max(0.05, Math.min(1.25, pitch + (e.clientY - drag.y) * 0.004));
  drag.x = e.clientX; drag.y = e.clientY;
});
const endDrag = (e) => { if (drag?.id === e.pointerId) drag = null; };
canvas.addEventListener('pointerup', endDrag);
canvas.addEventListener('pointercancel', endDrag);
const MAX_DIST = new URLSearchParams(location.search).has('overview') ? 800 : 45; // ?overview: ?뚯뒪?몄슜 ?꾩껜 蹂닿린
canvas.addEventListener('wheel', (e) => { dist = Math.max(3, Math.min(MAX_DIST, dist * (1 + Math.sign(e.deltaY) * 0.1))); }, { passive: true });

// 紐⑤컮??議곗씠?ㅽ떛
const joyEl = $('joy'), knob = $('knob');
let joyId = null;
function joyMove(e) {
  const r = joyEl.getBoundingClientRect();
  let dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height / 2);
  const max = r.width / 2, len = Math.hypot(dx, dy);
  if (len > max) { dx *= max / len; dy *= max / len; }
  knob.style.transform = `translate(${dx}px, ${dy}px)`;
  joy.x = dx / max; joy.y = dy / max;
}
joyEl.addEventListener('pointerdown', (e) => { joyId = e.pointerId; try { joyEl.setPointerCapture(e.pointerId); } catch {} joyMove(e); });
joyEl.addEventListener('pointermove', (e) => { if (e.pointerId === joyId) joyMove(e); });
const joyEnd = (e) => { if (e.pointerId !== joyId) return; joyId = null; joy.x = joy.y = 0; knob.style.transform = ''; };
joyEl.addEventListener('pointerup', joyEnd);
joyEl.addEventListener('pointercancel', joyEnd);

// ---------- ?ㅽ듃?뚰겕 ----------
const socket = io({ autoConnect: false });
const logEl = $('log');

function addChat(m) {
  const line = document.createElement('div');
  if (m.system) {
    line.className = 'sys';
    line.textContent = m.text;
  } else {
    const b = document.createElement('b');
    b.textContent = m.name;
    b.style.color = m.color;
    line.append(b, document.createTextNode(': ' + m.text));
    if (m.id === me.id && me.tag) say(me.tag, m.text);
    else if (others.has(m.id)) say(others.get(m.id).tag, m.text);
  }
  logEl.appendChild(line);
  while (logEl.children.length > 80) logEl.firstChild.remove();
  logEl.scrollTop = logEl.scrollHeight;
}

function join(name) {
  return new Promise((resolve) => {
    socket.emit('join', { name }, resolve);
  });
}

socket.on('connect', async () => {
  $('net').hidden = true;
  if (!me.name) return;
  const res = await join(me.name); // ?ъ뿰寃????ㅼ떆 ?낆옣
  if (res?.ok) { me.id = res.self.id; }
});
socket.on('disconnect', () => { $('net').hidden = false; });
socket.on('chat', addChat);
socket.on('state', (list) => {
  const seen = new Set();
  for (const p of list) {
    if (p.id === me.id) continue;
    seen.add(p.id);
    let o = others.get(p.id);
    if (!o) {
      const avatar = makeAvatar(p.color);
      avatar.group.position.set(p.x, 0, p.z);
      scene.add(avatar.group);
      o = { avatar, tag: makeTag(p.name), x: p.x, z: p.z, ry: p.ry };
      others.set(p.id, o);
    }
    o.tx = p.x; o.tz = p.z; o.tr = p.ry; o.moving = p.moving;
  }
  for (const [id, o] of others) {
    if (seen.has(id)) continue;
    scene.remove(o.avatar.group);
    o.tag.el.remove();
    others.delete(id);
  }
  $('count').textContent = others.size + 1;
});

$('joinForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const name = $('nameInput').value.trim();
  if (!name) return;
  $('joinBtn').disabled = true;
  $('joinErr').textContent = '';
  if (!socket.connected) {
    socket.connect();
    await new Promise((r, j) => {
      const t = setTimeout(() => j(), 45000); // 臾대즺 ?쒕쾭媛 ?좊뱾???덉쑝硫?源⑥뼱?섎뒗 ???쒓컙??嫄몃┝
      socket.once('connect', () => { clearTimeout(t); r(); });
    }).catch(() => {});
  }
  const res = socket.connected ? await join(name) : { ok: false, error: '?쒕쾭???곌껐?섏? 紐삵뻽?댁슂. ?좎떆 ???ㅼ떆 ?쒕룄??二쇱꽭??' };
  $('joinBtn').disabled = false;
  if (!res?.ok) { $('joinErr').textContent = res?.error || '?낆옣???ㅽ뙣?덉뼱??'; return; }
  try { localStorage.setItem('ysw-name', name); } catch {}
  me.id = res.self.id;
  me.name = name;
  me.avatar = makeAvatar(res.self.color);
  scene.add(me.avatar.group);
  me.tag = makeTag(name);
  logEl.textContent = '';
  res.chat.forEach(addChat);
  $('join').remove();
  $('hud').hidden = false;
});
$('joinBtn').addEventListener('click', () => {}); // iOS ?ъ빱??蹂댁젙
try { $('nameInput').value = localStorage.getItem('ysw-name') || ''; } catch {}

$('chatForm').addEventListener('submit', (e) => {
  e.preventDefault();
  const t = chatInput.value.trim();
  if (t) socket.emit('chat', t);
  chatInput.value = '';
  chatInput.blur();
});

// ---------- 誘몃땲留?----------
const mm = $('minimap'), mg = mm.getContext('2d');
const MM_SCALE = 0.19;
function drawMinimap() {
  const W = mm.width, H = mm.height;
  mg.clearRect(0, 0, W, H);
  const toM = (x, z) => [(x + ORIGIN.x) * MM_SCALE + 3, (z + ORIGIN.y) * MM_SCALE - 2];
  mg.lineCap = 'round';
  for (const p of PATHS) {
    mg.strokeStyle = p.t === 'road' ? 'rgba(120,120,120,0.8)' : 'rgba(220,214,200,0.75)';
    mg.lineWidth = Math.max(1, p.w * MM_SCALE);
    mg.beginPath();
    mg.moveTo(p.x1 * MM_SCALE + 3, p.y1 * MM_SCALE - 2);
    mg.lineTo(p.x2 * MM_SCALE + 3, p.y2 * MM_SCALE - 2);
    mg.stroke();
  }
  for (const b of BUILDINGS) {
    mg.save();
    mg.translate(b.x * MM_SCALE + 3, b.y * MM_SCALE - 2);
    mg.rotate(((b.a ?? 33) * Math.PI) / 180);
    mg.fillStyle = b.kind && b.kind !== 'glass' && b.kind !== 'brick' ? 'rgba(90,160,90,0.8)' : b.id === '101' ? '#ffd166' : 'rgba(235,230,220,0.9)';
    mg.fillRect((-b.w / 2) * MM_SCALE, (-b.d / 2) * MM_SCALE, b.w * MM_SCALE, b.d * MM_SCALE);
    mg.restore();
  }
  for (const o of others.values()) {
    const [x, y] = toM(o.x, o.z);
    mg.fillStyle = '#7fd3ff';
    mg.beginPath(); mg.arc(x, y, 2.6, 0, 7); mg.fill();
  }
  const [x, y] = toM(me.x, me.z);
  mg.fillStyle = '#ff5a5a';
  mg.beginPath(); mg.arc(x, y, 3.4, 0, 7); mg.fill();
  mg.strokeStyle = '#ff5a5a'; mg.lineWidth = 1.5;
  mg.beginPath(); mg.moveTo(x, y); mg.lineTo(x - Math.sin(yaw) * 9, y - Math.cos(yaw) * 9); mg.stroke();
}

// ---------- 猷⑦봽 ----------
const clock = new THREE.Clock();
const tmp = new THREE.Vector3();
let sendT = 0, mmT = 0;
const lastSent = { x: 0, z: 0, ry: 0, moving: false };
const BOUND = 520;

function stepPlayer(dt) {
  let fx = 0, fz = 0;
  if (keys.has('KeyW') || keys.has('ArrowUp')) fz += 1;
  if (keys.has('KeyS') || keys.has('ArrowDown')) fz -= 1;
  if (keys.has('KeyD') || keys.has('ArrowRight')) fx += 1;
  if (keys.has('KeyA') || keys.has('ArrowLeft')) fx -= 1;
  fx += joy.x; fz -= joy.y;
  const mag = Math.min(1, Math.hypot(fx, fz));
  me.moving = mag > 0.1;
  if (me.moving) {
    const run = keys.has('ShiftLeft') || keys.has('ShiftRight') || mag > 0.95 && joyId !== null;
    const speed = (run ? 9 : 4.5) * mag;
    // 移대찓??湲곗? ???ㅻⅨ履?    const fwdX = -Math.sin(yaw), fwdZ = -Math.cos(yaw);
    const rgtX = -fwdZ, rgtZ = fwdX;
    let dx = fwdX * fz + rgtX * fx, dz = fwdZ * fz + rgtZ * fx;
    const l = Math.hypot(dx, dz); dx /= l; dz /= l;
    me.x += dx * speed * dt; me.z += dz * speed * dt;
    const target = Math.atan2(dx, dz);
    me.ry = lerpAngle(me.ry, target, 1 - Math.exp(-dt * 12));
    for (const o of campus.colliders) {
      if (Math.abs(o.x - me.x) > 160 || Math.abs(o.z - me.z) > 160) continue;
      const p = pushOut(o, me.x, me.z, 0.45);
      if (p) { me.x = p.x; me.z = p.z; }
    }
    me.x = Math.max(-BOUND, Math.min(BOUND, me.x));
    me.z = Math.max(-BOUND, Math.min(BOUND, me.z));
  }
  me.avatar.group.position.set(me.x, 0, me.z);
  me.avatar.group.rotation.y = me.ry;
  animateAvatar(me.avatar, dt, me.moving, keys.has('ShiftLeft') || keys.has('ShiftRight'));
}

function lerpAngle(a, b, t) {
  let d = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (d < -Math.PI) d += Math.PI * 2;
  return a + d * t;
}

function placeOverlay(el, pos, maxDist) {
  tmp.copy(pos).project(camera);
  const d = camera.position.distanceTo(pos);
  if (tmp.z > 1 || d > maxDist || Math.abs(tmp.x) > 1.1 || Math.abs(tmp.y) > 1.1) { el.style.display = 'none'; return; }
  el.style.display = '';
  const x = (tmp.x * 0.5 + 0.5) * innerWidth, y = (-tmp.y * 0.5 + 0.5) * innerHeight;
  el.style.transform = `translate(${x}px, ${y}px) translate(-50%, -100%)`;
  el.style.left = '0'; el.style.top = '0';
  return d;
}

function tick() {
  const dt = Math.min(clock.getDelta(), 0.1);
  if (me.avatar) {
    stepPlayer(dt);
    sendT += dt;
    if (sendT > 0.1) {
      sendT = 0;
      if (Math.abs(lastSent.x - me.x) + Math.abs(lastSent.z - me.z) + Math.abs(lastSent.ry - me.ry) > 0.01 || lastSent.moving !== me.moving) {
        socket.emit('move', { x: +me.x.toFixed(2), z: +me.z.toFixed(2), ry: +me.ry.toFixed(3), moving: me.moving });
        Object.assign(lastSent, { x: me.x, z: me.z, ry: me.ry, moving: me.moving });
      }
    }
  }
  const k = 1 - Math.exp(-dt * 10);
  for (const o of others.values()) {
    o.x += (o.tx - o.x) * k; o.z += (o.tz - o.z) * k;
    o.ry = lerpAngle(o.ry, o.tr, k);
    o.avatar.group.position.set(o.x, 0, o.z);
    o.avatar.group.rotation.y = o.ry;
    animateAvatar(o.avatar, dt, o.moving, false);
  }

  // 移대찓??(3?몄묶)
  const tx = me.x, tz = me.z, ty = 1.5;
  camera.position.set(
    tx + Math.sin(yaw) * Math.cos(pitch) * dist,
    ty + Math.sin(pitch) * dist,
    tz + Math.cos(yaw) * Math.cos(pitch) * dist
  );
  camera.lookAt(tx, ty, tz);

  env.update(dt, me.x, me.z);

  // ?ㅻ쾭?덉씠
  if (me.tag) placeOverlay(me.tag.el, tmp.set(me.x, 2.15, me.z).clone(), 200);
  for (const o of others.values()) placeOverlay(o.tag.el, new THREE.Vector3(o.x, 2.15, o.z), 120);
  for (const l of campus.labels) placeOverlay(l.el, l.pos, 230);

  mmT += dt;
  if (mmT > 0.2 && me.avatar) { mmT = 0; drawMinimap(); }

  renderer.render(scene, camera);
  requestAnimationFrame(tick);
}
requestAnimationFrame(tick);
