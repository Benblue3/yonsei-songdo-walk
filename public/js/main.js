import * as THREE from 'three';
import { buildCampus, pushOut, insideOBB, SPAWN, BUILDINGS, PATHS, ORIGIN, AXIS, NPCS } from './campus.js';
import { createVoice } from './voice.js';
import { buildInteriors } from './interiors.js';
import { createEnvironment } from './environment.js';
import { makeAvatar, animateAvatar, setOutfit, POSE } from './avatar.js';
import { makeFood, FOOD_INFO } from './food.js';

const $ = (id) => document.getElementById(id);
const params = new URLSearchParams(location.search);

// ---------- 렌더러 / 씬 ----------
const canvas = $('scene');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(60, 1, 0.1, 2500);
function resize() {
  renderer.setSize(innerWidth, innerHeight, false);
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
}
addEventListener('resize', resize);
resize();

const campus = buildCampus(scene);
const interiors = buildInteriors(scene);
const env = createEnvironment(scene, renderer, campus);
const colliders = campus.colliders.concat(interiors.colliders);
const seats = campus.benches.concat(interiors.seats);
const heightAt = (x, z) => (x > 3000 ? interiors.heightAt(x, z) : campus.heightAt(x, z));

// ---------- 오버레이 (건물 라벨) ----------
const overlay = $('overlay');
for (const l of campus.labels) {
  l.el = document.createElement('div');
  l.el.className = 'blabel';
  l.el.textContent = l.name;
  overlay.appendChild(l.el);
}

// ---------- 플레이어 ----------
const me = { id: null, name: '', x: SPAWN.x, y: 0, z: SPAWN.z, ry: SPAWN.yaw + Math.PI, moving: false, pose: POSE.STAND, seat: null, avatar: null, eatT: 0 };
const others = new Map(); // id -> {avatar,tag,x,y,z,ry,tx,ty,tz,tr,moving,pose}
let yaw = SPAWN.yaw, pitch = 0.32, dist = 9;
let room = null;   // 실내 공간 (조명이 바뀜)
let place = null;  // 실내 공간 또는 팡세 (나가기 버튼·카메라 거리)
const keys = new Set();
const joy = { x: 0, y: 0 };

function makeTag(name, cls = '') {
  const el = document.createElement('div');
  el.className = 'tag ' + cls;
  const bubble = document.createElement('div'); bubble.className = 'bubble';
  const nm = document.createElement('div'); nm.className = 'nm'; nm.textContent = name;
  el.append(bubble, nm);
  overlay.appendChild(el);
  return { el, bubble, nm, timer: 0 };
}
function say(tag, text, ms = 6000) {
  tag.bubble.textContent = text;
  tag.el.classList.add('talking');
  clearTimeout(tag.timer);
  if (ms) tag.timer = setTimeout(() => tag.el.classList.remove('talking'), ms);
}

// 강의실 NPC: 교수님 이름표 + 말풍선
const npcList = interiors.rooms.flatMap((r) => r.npcs || []);
const professors = interiors.rooms.filter((r) => r.professor).map((r) => {
  const p = r.professor;
  p.tag = makeTag(p.name, 'prof');
  return p;
});

// 캠퍼스 NPC (응통나무): 유저와 구분되는 모습·크기, 가까이 가면 말을 건다
const campusNpcs = NPCS.map((n) => {
  const avatar = makeAvatar(n.look.cloth, n.look);
  avatar.group.scale.setScalar(n.scale);
  avatar.group.position.set(n.x, n.y || 0, n.z);
  scene.add(avatar.group);
  return { ...n, avatar, ry: 0, tag: makeTag(n.name, 'npc') };
});
function updateCampusNpc(n, dt, now) {
  // 가장 가까운 사람을 바라보고, 9m 안으로 오면 대사를 돌아가며 말한다
  let best = null, bd = 12;
  const cands = [...others.values()].map((o) => [o.x, o.z, o.y]);
  if (me.avatar) cands.push([me.x, me.z, me.y]);
  for (const [x, z, y] of cands) {
    const d = Math.hypot(x - n.x, z - n.z);
    if (d < bd && Math.abs(y - (n.y || 0)) < 3) { bd = d; best = [x, z]; }
  }
  if (best) n.ry = lerpAngle(n.ry, Math.atan2(best[0] - n.x, best[1] - n.z), 1 - Math.exp(-dt * 3));
  n.avatar.group.rotation.y = n.ry;
  animateAvatar(n.avatar, dt, false, false, 0);
  n.avatar.body.rotation.z = Math.sin(now / 900) * 0.03;
  const line = n.lines[Math.floor(now / 4500) % n.lines.length];
  if (best && bd < 9) { if (n.tag.bubble.textContent !== line || !n.tag.el.classList.contains('talking')) say(n.tag, line, 0); }
  else n.tag.el.classList.remove('talking');
}

// ---------- 입력 ----------
const chatInput = $('chatInput');
addEventListener('keydown', (e) => {
  if (document.activeElement === chatInput) {
    if (e.key === 'Escape') chatInput.blur();
    return;
  }
  if (document.activeElement?.tagName === 'INPUT') return;
  if (e.key === 'Enter' && me.id) { e.preventDefault(); chatInput.focus(); keys.clear(); return; }
  if (me.avatar && !e.repeat) {
    const hit = currentActions.find((a) => a.key === e.code);
    if (hit) { hit.fn(); return; }
    if (e.code === 'KeyM') { toggleGo(); return; }
    if (e.code === 'Escape') { closeMenus(); return; }
  }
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
const MAX_DIST = params.has('overview') ? 800 : 45; // ?overview: 테스트용 전체 보기
canvas.addEventListener('wheel', (e) => { dist = Math.max(2, Math.min(MAX_DIST, dist * (1 + Math.sign(e.deltaY) * 0.1))); }, { passive: true });

// 모바일 조이스틱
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

// ---------- 앉기 / 눕기 ----------
function seatTaken(s) {
  for (const o of others.values()) {
    if (!o.pose) continue;
    if (Math.hypot(o.tx - s.x, o.tz - s.z) < 0.4) return true;
    if (s.lie && Math.hypot(o.tx - s.lie.x, o.tz - s.lie.z) < 0.4) return true;
  }
  return false;
}
// 가까운 자리 (수평 2.4m, 높이 차 1.3m 이내), 가까운 순
function nearSeats() {
  const out = [];
  for (const s of seats) {
    const d = Math.hypot(s.x - me.x, s.z - me.z);
    if (d < 2.4 && Math.abs(s.seatY - 0.45 - me.y) < 1.3 && !seatTaken(s)) out.push({ s, d });
  }
  return out.sort((a, b) => a.d - b.d).map((o) => o.s);
}
function sitOn(s) {
  me.seat = s; me.pose = POSE.SIT;
  me.x = s.x; me.z = s.z; me.ry = s.ry; me.y = s.seatY - 0.45;
  if (s.view) { yaw = s.ry + Math.PI; pitch = 0.05; } // 팡세: 창밖 풍경을 바라보게
  keys.clear();
}
function lieOn(s) {
  me.seat = s; me.pose = POSE.LIE;
  me.x = s.lie.x; me.z = s.lie.z; me.ry = s.lie.ry; me.y = s.lie.y;
  keys.clear();
}
function standUp() {
  const s = me.seat;
  me.seat = null; me.pose = POSE.STAND;
  if (!s) return;
  me.x = s.x + Math.sin(s.ry) * 0.9;
  me.z = s.z + Math.cos(s.ry) * 0.9;
  me.y = heightAt(me.x, me.z);
}

// ---------- 배달 음식 ----------
const foods = new Map(); // id -> {data, model, tag}
function syncFoods(list) {
  const seen = new Set();
  for (const f of list) {
    seen.add(f.id);
    let o = foods.get(f.id);
    if (!o) {
      const model = makeFood(f.type);
      model.group.position.set(f.x, f.y, f.z);
      model.group.rotation.y = f.ry;
      scene.add(model.group);
      o = { model, tag: makeTag(`${FOOD_INFO[f.type].name} · ${f.by}`, 'food') };
      foods.set(f.id, o);
    }
    o.data = f;
    o.model.setLeft(f.left);
  }
  for (const [id, o] of foods) {
    if (seen.has(id)) continue;
    scene.remove(o.model.group);
    o.tag.el.remove();
    foods.delete(id);
  }
}
function nearestFood() {
  let best = null, bd = 2.2;
  for (const o of foods.values()) {
    const d = Math.hypot(o.data.x - me.x, o.data.z - me.z);
    if (d < bd && Math.abs(o.data.y - me.y) < 1.6) { bd = d; best = o; }
  }
  return best;
}
function eat() {
  const f = nearestFood();
  if (!f || me.eatT > 0) return;
  socket.emit('food:bite', f.data.id);
  me.eatT = 0.001;
}
const orderPanel = $('orderPanel');
function openOrder() {
  if (!room?.menu) return;
  orderPanel.textContent = '';
  const h = document.createElement('div'); h.className = 'ttl'; h.textContent = '🛵 배달 주문'; orderPanel.appendChild(h);
  for (const m of room.menu) {
    const b = document.createElement('button'); b.type = 'button';
    const nm = document.createElement('b'); nm.textContent = m.name;
    const ds = document.createElement('span'); ds.textContent = m.desc;
    b.append(nm, ds);
    b.addEventListener('click', () => {
      const spot = room.foodSpot(me, heightAt);
      socket.emit('food:order', { type: m.type, x: +spot.x.toFixed(2), y: +spot.y.toFixed(2), z: +spot.z.toFixed(2), ry: +me.ry.toFixed(2) });
      orderPanel.hidden = true;
    });
    orderPanel.appendChild(b);
  }
  const close = document.createElement('button'); close.type = 'button'; close.className = 'close'; close.textContent = '닫기';
  close.addEventListener('click', () => { orderPanel.hidden = true; });
  orderPanel.appendChild(close);
  orderPanel.hidden = false;
}

// ---------- 행동 버튼 (앉기·눕기·먹기·주문·나가기) ----------
let currentActions = [];
let actionsKey = '';
const actionsEl = $('actions');
function computeActions() {
  const acts = [];
  if (me.pose !== POSE.STAND) {
    acts.push({ key: 'KeyE', hint: 'E', label: '일어나기', fn: standUp });
    if (me.pose === POSE.SIT && me.seat?.lie) acts.push({ key: 'KeyR', hint: 'R', label: '눕기', fn: () => lieOn(me.seat) });
  } else {
    const near = nearSeats();
    if (near.length) {
      if (near[0].bed) {
        // 침대가 여러 개 가까우면 각각 고를 수 있게
        const beds = near.filter((s) => s.bed).slice(0, 3);
        const keysFor = [['KeyE', 'E', 'KeyR', 'R'], ['Digit1', '1', 'Digit2', '2'], ['Digit3', '3', 'Digit4', '4']];
        beds.forEach((s, i) => {
          const [sk, sh, lk, lh] = keysFor[i];
          acts.push({ key: sk, hint: sh, label: `앉기 · ${s.bed}`, fn: () => sitOn(s) });
          acts.push({ key: lk, hint: lh, label: `눕기 · ${s.bed}`, fn: () => lieOn(s) });
        });
      } else acts.push({ key: 'KeyE', hint: 'E', label: '앉기', fn: () => sitOn(near[0]) });
    }
  }
  if (nearestFood()) acts.push({ key: 'KeyF', hint: 'F', label: '먹기', fn: eat });
  if (room?.menu) acts.push({ key: 'KeyO', hint: 'O', label: '배달 주문', fn: openOrder });
  if (place) acts.push({ key: 'KeyX', hint: 'X', label: '밖으로 나가기', fn: () => teleport(campus.targets.find((t) => t.id === place.exitTo)) });
  else if (me.y > 5 && me.x < 3000) acts.push({ key: 'KeyX', hint: 'X', label: '내려가기', fn: () => teleport(campus.targets.find((t) => t.id === '304')) });
  return acts;
}
function renderActions() {
  currentActions = computeActions();
  const k = currentActions.map((a) => a.label).join('|');
  // 휴대폰: 조이스틱 위 🖐️ 아이콘 (할 수 있는 행동이 있을 때만, 개수 표시)
  const n = currentActions.length;
  $('actToggle').hidden = n === 0;
  $('actCount').textContent = n || '';
  if (!n) document.body.classList.remove('acts-open');
  if (k === actionsKey) return;
  actionsKey = k;
  actionsEl.textContent = '';
  for (const a of currentActions) {
    const b = document.createElement('button'); b.type = 'button';
    const kb = document.createElement('kbd'); kb.textContent = a.hint;
    b.append(kb, document.createTextNode(' ' + a.label));
    b.addEventListener('click', () => {
      currentActions.find((x) => x.label === a.label)?.fn();
      b.blur();
      document.body.classList.remove('acts-open'); // 누르면 다시 접힘
    });
    actionsEl.appendChild(b);
  }
}

// ---------- 바로가기 (실내 공간 · 놀러가기 · NPC · 건물) ----------
const goPanel = $('goPanel');
const ZONES = ['0구역 · 문', '1구역 · 도서관', '2구역 · 운동장', '3구역 · 자유관·1학사', '4구역 · 진리관·2학사', '5구역 · 종합관 일대', '🚪 실내 공간 (바로가기로만 입장)'];
function goHeader(text) {
  const h = document.createElement('div');
  h.className = 'zone';
  h.textContent = text;
  goPanel.appendChild(h);
}
function goItem(num, name, onClick) {
  const btn = document.createElement('button');
  btn.type = 'button';
  const n = document.createElement('span'); n.className = 'num'; n.textContent = num;
  const nm = document.createElement('span'); nm.className = 'nm'; nm.textContent = name;
  btn.append(n, nm);
  btn.addEventListener('click', () => onClick(btn));
  goPanel.appendChild(btn);
}
{
  const targets = campus.targets
    .concat(interiors.rooms.filter((r) => !r.outdoor).map((r) => ({ id: r.id, name: `${r.name}`, sub: r.where, zone: 6, room: r })))
    .concat([{ id: 'PENSEE', name: campus.pensee.name, sub: campus.pensee.where, zone: 6, room: campus.pensee }]);
  const byZone = new Map();
  for (const t of targets) {
    if (!byZone.has(t.zone)) byZone.set(t.zone, []);
    byZone.get(t.zone).push(t);
  }
  const addZone = (z) => {
    if (!byZone.has(z)) return;
    goHeader(ZONES[z]);
    const list = z === 6 ? byZone.get(z) : byZone.get(z).sort((a, b) => a.id.localeCompare(b.id));
    for (const t of list) {
      goItem(t.room || t.id === 'YD' ? '' : t.id, t.sub ? `${t.name} · ${t.sub}` : t.name, () => { teleport(t); toggleGo(false); });
    }
  };
  addZone(6);
  // 놀러가기: 아직 기능 없음 (눌러도 변화 없음, 다음 업데이트에서 기능을 붙일 자리)
  goHeader('🎉 놀러가기');
  // 공간이 만들어진 항목만 이동, 나머지는 아직 변화 없음
  const playRooms = Object.fromEntries(interiors.rooms.filter((r) => r.outdoor).map((r) => [r.name, r]));
  for (const name of ['아카라카', '연고전', '가르텐비어', '다모토리', '미팅']) {
    const r = playRooms[name];
    goItem('', r ? `${name} · ${r.where}` : name, r ? () => { teleport({ room: r }); toggleGo(false); } : (btn) => btn.blur());
  }
  // NPC: 누르면 그 NPC 앞으로 이동
  goHeader('🧑‍🤝‍🧑 NPC');
  for (const n of campusNpcs) goItem('', `${n.name} · ${n.where}`, () => { teleport({ npc: n }); toggleGo(false); });
  for (const z of [0, 1, 2, 3, 4, 5]) addZone(z);
}
function closeMenus() {
  goPanel.hidden = orderPanel.hidden = $('voice').hidden = true;
}
function toggleGo(force) {
  const show = force === undefined ? goPanel.hidden : force;
  closeMenus();
  goPanel.hidden = !show;
}
$('goBtn').addEventListener('click', () => { toggleGo(); $('goBtn').blur(); });
$('actToggle').addEventListener('click', () => { document.body.classList.toggle('acts-open'); $('actToggle').blur(); });
// 소리·마이크 설정: 바로가기 옆 작은 아이콘을 눌러야 펼쳐진다
$('voiceBtn').addEventListener('click', () => {
  const show = $('voice').hidden;
  closeMenus();
  $('voice').hidden = !show;
  $('voiceBtn').blur();
});

function teleport(t) {
  if (!t) return;
  me.seat = null; me.pose = POSE.STAND;
  orderPanel.hidden = true;
  if (t.room) {
    const s = t.room.spawn;
    me.x = s.x; me.z = s.z; me.y = heightAt(s.x, s.z);
    yaw = s.yaw; me.ry = s.yaw + Math.PI; pitch = 0.3;
    return;
  }
  if (t.npc) { // NPC 앞에서 NPC를 바라본다
    const n = t.npc;
    const ap = n.approach || { x: n.x, z: n.z + 3 };
    me.x = ap.x; me.z = ap.z; me.y = heightAt(ap.x, ap.z);
    const dx = n.x - ap.x, dz = n.z - ap.z;
    yaw = Math.atan2(-dx, -dz); me.ry = Math.atan2(dx, dz); pitch = 0.3; dist = Math.max(dist, 8);
    return;
  }
  if (t.roofY !== undefined) { // 옥상
    me.x = t.x; me.z = t.z; me.y = t.roofY; pitch = 0.35;
    return;
  }
  let spot = { x: t.x, z: t.z };
  if (!t.flat) {
    // 건물 네 면 앞 중 막히지 않고 도서관(원점)에 가까운 곳
    const a = (t.ang * Math.PI) / 180, cs = Math.cos(a), sn = Math.sin(a);
    const cands = [[-t.hw - 10, 0], [t.hw + 10, 0], [0, -t.hd - 10], [0, t.hd + 10]].map(([lx, lz]) => ({
      x: t.x + lx * cs - lz * sn, z: t.z + lx * sn + lz * cs,
    }));
    const ok = cands.filter((p) => !colliders.some((o) => insideOBB(o, p.x, p.z, 1)));
    spot = (ok.length ? ok : cands).sort((p, q) => Math.hypot(p.x, p.z) - Math.hypot(q.x, q.z))[0];
  }
  me.x = spot.x; me.z = spot.z; me.y = 0;
  // 건물을 바라보도록 카메라를 플레이어 뒤에 둔다
  const dx = t.x - me.x, dz = t.z - me.z;
  if (Math.hypot(dx, dz) > 0.5) { yaw = Math.atan2(-dx, -dz); me.ry = Math.atan2(dx, dz); }
  pitch = 0.32; dist = Math.max(dist, 12);
}
if (params.has('debug')) window.__dbg = { me, campus, interiors, seats, teleport, view: (y, p, d) => { yaw = y; pitch = p; dist = d; } };

// ---------- 네트워크 ----------
const socket = io({ autoConnect: false });
const logEl = $('log');

// ---------- 음성 대화 (마이크 / 소리 / 볼륨) ----------
const voice = createVoice(socket);
const micBtn = $('micBtn'), sndBtn = $('sndBtn'), volIn = $('volIn');
function renderVoice() {
  micBtn.textContent = voice.micOn ? '🎙️ 마이크 켜짐' : '🎙️ 마이크 꺼짐';
  micBtn.classList.toggle('on', voice.micOn);
  $('voiceBtn').textContent = voice.soundOn ? '🔊' : '🔇';
  $('voiceBtn').classList.toggle('live', voice.micOn);
  sndBtn.textContent = voice.soundOn ? '🔊 소리 켜짐' : '🔇 소리 꺼짐';
  sndBtn.classList.toggle('on', voice.soundOn);
}
micBtn.addEventListener('click', async () => {
  micBtn.disabled = true;
  try { await voice.setMic(!voice.micOn); }
  catch { addChat({ system: true, text: '마이크를 쓸 수 없어요. 브라우저 주소창의 마이크 권한을 확인해 주세요.' }); }
  micBtn.disabled = false;
  renderVoice();
  micBtn.blur();
});
sndBtn.addEventListener('click', () => { voice.setSound(!voice.soundOn); renderVoice(); sndBtn.blur(); });
volIn.addEventListener('input', () => voice.setVolume(volIn.value / 100));
volIn.addEventListener('change', () => { try { localStorage.setItem('ysw-vol', volIn.value); } catch {} volIn.blur(); });
try { const v = localStorage.getItem('ysw-vol'); if (v !== null) { volIn.value = v; voice.setVolume(v / 100); } } catch {}
renderVoice();
let voiceT = 0;
let libXray = false; // 팡세 의자에 앉아 언기도 외벽이 반투명한 상태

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
  return new Promise((resolve) => socket.emit('join', { name }, resolve));
}

socket.on('connect', async () => {
  $('net').hidden = true;
  if (!me.name) return;
  const res = await join(me.name); // 재연결 시 다시 입장
  if (res?.ok) { me.id = res.self.id; syncFoods(res.foods || []); voice.reset(); }
});
socket.on('disconnect', () => { $('net').hidden = false; });
socket.on('chat', addChat);
socket.on('foods', syncFoods);
socket.on('notice', (t) => addChat({ system: true, text: t }));
socket.on('state', (list) => {
  const seen = new Set();
  for (const p of list) {
    if (p.id === me.id) continue;
    seen.add(p.id);
    let o = others.get(p.id);
    if (!o) {
      const avatar = makeAvatar(p.color);
      scene.add(avatar.group);
      o = { avatar, tag: makeTag(p.name), x: p.x, y: p.y, z: p.z, ry: p.ry };
      others.set(p.id, o);
    }
    // 순간이동(실내 출입)은 보간하지 않고 바로 옮긴다
    if (Math.hypot(p.x - o.x, p.z - o.z) > 30) { o.x = p.x; o.z = p.z; o.y = p.y; }
    o.tx = p.x; o.ty = p.y; o.tz = p.z; o.tr = p.ry; o.moving = p.moving; o.pose = p.pose || 0; o.mic = !!p.mic;
  }
  for (const [id, o] of others) {
    if (seen.has(id)) continue;
    scene.remove(o.avatar.group);
    o.tag.el.remove();
    others.delete(id);
  }
  $('count').textContent = others.size + 1;
  voice.setPeers([...others.keys()]);
});

$('joinForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const name = $('nameInput').value.trim();
  if (!name) return;
  $('joinBtn').disabled = true;
  $('joinErr').textContent = '';
  if (!socket.connected) {
    $('joinBtn').textContent = '서버 깨우는 중…';
    socket.connect();
    await new Promise((r, j) => {
      const t = setTimeout(() => j(), 60000); // 무료 서버가 잠들어 있으면 깨어나는 데 시간이 걸림
      socket.once('connect', () => { clearTimeout(t); r(); });
    }).catch(() => {});
  }
  const res = socket.connected ? await join(name) : { ok: false, error: '서버에 연결하지 못했어요. 잠시 후 다시 시도해 주세요.' };
  $('joinBtn').disabled = false;
  $('joinBtn').textContent = '산책 시작';
  if (!res?.ok) { $('joinErr').textContent = res?.error || '입장에 실패했어요.'; return; }
  try { localStorage.setItem('ysw-name', name); } catch {}
  me.id = res.self.id;
  me.name = name;
  me.avatar = makeAvatar(res.self.color);
  scene.add(me.avatar.group);
  me.tag = makeTag(name);
  logEl.textContent = '';
  res.chat.forEach(addChat);
  syncFoods(res.foods || []);
  $('join').remove();
  $('hud').hidden = false;
});
try { $('nameInput').value = localStorage.getItem('ysw-name') || ''; } catch {}

$('chatForm').addEventListener('submit', (e) => {
  e.preventDefault();
  const t = chatInput.value.trim();
  if (t) socket.emit('chat', t);
  chatInput.value = '';
  chatInput.blur();
});

// ---------- 미니맵 ----------
const mm = $('minimap'), mg = mm.getContext('2d');
// 언기도–서문 보행축이 수평(서문 왼쪽, 언기도 오른쪽)이 되도록 지도를 돌린다
const MM = { cx: 520, cy: 440, s: 0.205, rot: -Math.atan2(AXIS.y2 - AXIS.y1, AXIS.x2 - AXIS.x1) };
function drawMinimap() {
  const W = mm.width, H = mm.height, px = 1 / MM.s;
  mg.setTransform(1, 0, 0, 1, 0, 0);
  mg.clearRect(0, 0, W, H);
  mg.translate(W / 2, H / 2); mg.rotate(MM.rot); mg.scale(MM.s, MM.s); mg.translate(-MM.cx, -MM.cy);
  mg.lineCap = 'round';
  for (const p of PATHS) {
    mg.strokeStyle = p.t === 'road' ? 'rgba(120,120,120,0.8)' : 'rgba(220,214,200,0.75)';
    mg.lineWidth = Math.max(px, p.w);
    mg.beginPath(); mg.moveTo(p.x1, p.y1); mg.lineTo(p.x2, p.y2); mg.stroke();
  }
  for (const b of BUILDINGS) {
    mg.save();
    mg.translate(b.x, b.y);
    mg.rotate(((b.a ?? 32) * Math.PI) / 180);
    mg.fillStyle = b.kind ? 'rgba(90,160,90,0.8)' : b.id === '101' ? '#ffd166' : 'rgba(235,230,220,0.9)';
    mg.fillRect(-b.w / 2, -b.d / 2, b.w, b.d);
    mg.restore();
  }
  const dot = (x, z, r, c) => {
    mg.fillStyle = c;
    mg.beginPath(); mg.arc(x + ORIGIN.x, z + ORIGIN.y, r * px, 0, 7); mg.fill();
  };
  for (const o of others.values()) if (o.x < 3000) dot(o.x, o.z, 2.6, '#7fd3ff');
  for (const n of campusNpcs) dot(n.x, n.z, 2.4, '#ffb4d9');
  dot(me.x, me.z, 3.4, '#ff5a5a');
  const x = me.x + ORIGIN.x, y = me.z + ORIGIN.y;
  mg.strokeStyle = '#ff5a5a'; mg.lineWidth = 1.5 * px;
  mg.beginPath(); mg.moveTo(x, y); mg.lineTo(x - Math.sin(yaw) * 9 * px, y - Math.cos(yaw) * 9 * px); mg.stroke();
  mg.setTransform(1, 0, 0, 1, 0, 0);
}

// 실내 출입 시 HUD 전환
// 배경음악: 유튜브 공식 플레이어 (규정상 최소 200x200, 재생 중에는 숨기지 않음 → 접으면 정지)
let musicFolded = false;
function startMusic(id) {
  const music = $('music'), wrap = $('ytWrap');
  if (music.dataset.video !== id) {
    wrap.textContent = '';
    const f = document.createElement('iframe');
    f.src = `https://www.youtube.com/embed/${id}?autoplay=1&loop=1&playlist=${id}&playsinline=1&rel=0`;
    f.allow = 'autoplay; encrypted-media; picture-in-picture';
    f.title = '배경음악';
    wrap.appendChild(f);
    music.dataset.video = id;
  }
  music.hidden = false;
  $('musicChip').hidden = true;
}
function stopMusic() {
  $('ytWrap').textContent = '';
  delete $('music').dataset.video;
  $('music').hidden = true;
}
$('musicFold').addEventListener('click', () => { musicFolded = true; stopMusic(); $('musicChip').hidden = false; });
$('musicChip').addEventListener('click', () => { musicFolded = false; if (room?.youtube) startMusic(room.youtube); $('musicChip').blur(); });

function onRoomChange() {
  env.setIndoor(!!room && !room.outdoor); // 아카라카는 야외라 실제 하늘·날씨
  // 아카라카: 유튜브 공식 플레이어로 배경음악 재생 (들어오면 재생, 나가면 정지)
  if (room?.youtube) { if (!musicFolded) startMusic(room.youtube); else $('musicChip').hidden = false; }
  else { stopMusic(); musicFolded = false; $('musicChip').hidden = true; }
  $('minimap').hidden = !!place;
  const chip = $('roomChip');
  chip.hidden = !place;
  if (place) chip.textContent = `🚪 ${place.name} · ${place.where}`;
  orderPanel.hidden = true;
}
function updatePlace() {
  const r = interiors.roomAt(me.x, me.z);
  const p = r || (campus.pensee.contains(me.x, me.y, me.z) ? campus.pensee : null);
  if (r !== room || p !== place) { room = r; place = p; onRoomChange(); }
}

// ---------- 루프 ----------
const clock = new THREE.Clock();
const tmp = new THREE.Vector3();
const headPos = new THREE.Vector3();
let sendT = 0, mmT = 0;
const lastSent = { x: 0, y: 0, z: 0, ry: 0, moving: false, pose: 0 };
const BOUND = 520;
const STEP_UP = 0.55;

function stepPlayer(dt) {
  let fx = 0, fz = 0;
  if (keys.has('KeyW') || keys.has('ArrowUp')) fz += 1;
  if (keys.has('KeyS') || keys.has('ArrowDown')) fz -= 1;
  if (keys.has('KeyD') || keys.has('ArrowRight')) fx += 1;
  if (keys.has('KeyA') || keys.has('ArrowLeft')) fx -= 1;
  fx += joy.x; fz -= joy.y;
  const mag = Math.min(1, Math.hypot(fx, fz));
  const run = keys.has('ShiftLeft') || keys.has('ShiftRight') || (joyId !== null && mag > 0.95);
  me.moving = mag > 0.1;
  if (me.pose !== POSE.STAND && me.moving) standUp();
  if (me.pose !== POSE.STAND) me.moving = false;
  if (me.moving) {
    const speed = (run ? 9 : 4.5) * mag * (place ? 0.6 : 1);
    // 카메라 기준 앞/오른쪽 방향
    const fwdX = -Math.sin(yaw), fwdZ = -Math.cos(yaw);
    const rgtX = -fwdZ, rgtZ = fwdX;
    let dx = fwdX * fz + rgtX * fx, dz = fwdZ * fz + rgtZ * fx;
    const l = Math.hypot(dx, dz); dx /= l; dz /= l;
    const sx = dx * speed * dt, sz = dz * speed * dt;
    // 계단: 한 번에 STEP_UP 이하로만 올라갈 수 있다 (축별로 따로 시도해 벽을 따라 미끄러지게)
    const canStep = (x, z) => heightAt(x, z) - me.y <= STEP_UP;
    if (canStep(me.x + sx, me.z + sz)) { me.x += sx; me.z += sz; }
    else if (canStep(me.x + sx, me.z)) me.x += sx;
    else if (canStep(me.x, me.z + sz)) me.z += sz;
    me.ry = lerpAngle(me.ry, Math.atan2(dx, dz), 1 - Math.exp(-dt * 12));
    for (const o of colliders) {
      if (Math.abs(o.x - me.x) > 160 || Math.abs(o.z - me.z) > 160) continue;
      if (o.minY !== undefined && me.y < o.minY) continue;  // 옥상·4층에서만 막는 벽
      if (o.maxY !== undefined && me.y >= o.maxY) continue; // 위층에 있으면 건물 외벽 무시
      const p = pushOut(o, me.x, me.z, place ? 0.3 : 0.45);
      if (p) { me.x = p.x; me.z = p.z; }
    }
    if (place?.clamp) { const c = place.clamp(me.x, me.z); me.x = c.x; me.z = c.z; } // 공연장 경계
    if (me.x < 3000) {
      me.x = Math.max(-BOUND, Math.min(BOUND, me.x));
      me.z = Math.max(-BOUND, Math.min(BOUND, me.z));
    }
  }
  if (me.pose === POSE.STAND) {
    // 내려갈 때는 부드럽게 떨어진다
    const h = heightAt(me.x, me.z);
    me.y = h > me.y ? h : Math.max(h, me.y - dt * 6);
  }
  if (me.eatT > 0) { me.eatT += dt / 0.7; if (me.eatT >= 1) me.eatT = 0; }
  me.avatar.group.position.set(me.x, me.y, me.z);
  me.avatar.group.rotation.y = me.ry;
  me.avatar.backpack.visible = !!room?.bag;
  setOutfit(me.avatar, room?.outfit); // 아카라카: 응원 티셔츠
  animateAvatar(me.avatar, dt, me.moving, run, me.pose, me.eatT);
}

function lerpAngle(a, b, t) {
  let d = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (d < -Math.PI) d += Math.PI * 2;
  return a + d * t;
}

function placeOverlay(el, pos, maxDist) {
  const d = camera.position.distanceTo(pos);
  tmp.copy(pos).project(camera);
  if (tmp.z > 1 || d > maxDist || Math.abs(tmp.x) > 1.1 || Math.abs(tmp.y) > 1.1) { el.style.display = 'none'; return; }
  el.style.display = '';
  const x = (tmp.x * 0.5 + 0.5) * innerWidth, y = (-tmp.y * 0.5 + 0.5) * innerHeight;
  el.style.transform = `translate(${x}px, ${y}px) translate(-50%, -100%)`;
}
// 아바타 머리 위 위치 (자세에 따라)
function headOf(x, y, z, pose) {
  return headPos.set(x, y + (pose === POSE.LIE ? 0.75 : pose === POSE.SIT ? 1.75 : 2.15), z);
}

function tick() {
  const dt = Math.min(clock.getDelta(), 0.1);
  const now = Date.now();
  if (me.avatar) {
    updatePlace();
    stepPlayer(dt);
    updatePlace();
    sendT += dt;
    if (sendT > 0.1) {
      sendT = 0;
      const moved = Math.abs(lastSent.x - me.x) + Math.abs(lastSent.z - me.z) + Math.abs(lastSent.y - me.y) + Math.abs(lastSent.ry - me.ry) > 0.01;
      if (moved || lastSent.moving !== me.moving || lastSent.pose !== me.pose) {
        socket.emit('move', { x: +me.x.toFixed(2), y: +me.y.toFixed(2), z: +me.z.toFixed(2), ry: +me.ry.toFixed(3), moving: me.moving, pose: me.pose });
        Object.assign(lastSent, { x: me.x, y: me.y, z: me.z, ry: me.ry, moving: me.moving, pose: me.pose });
      }
    }
    renderActions();
  }
  const k = 1 - Math.exp(-dt * 10);
  for (const o of others.values()) {
    o.x += (o.tx - o.x) * k; o.y += (o.ty - o.y) * k; o.z += (o.tz - o.z) * k;
    o.ry = lerpAngle(o.ry, o.tr, k);
    o.avatar.group.position.set(o.x, o.y, o.z);
    o.avatar.group.rotation.y = o.ry;
    const oRoom = interiors.roomAt(o.x, o.z);
    o.avatar.backpack.visible = !!oRoom?.bag;
    setOutfit(o.avatar, oRoom?.outfit);
    animateAvatar(o.avatar, dt, o.moving, false, o.pose);
  }
  // 실내 NPC
  for (const r of interiors.rooms) r.setLighting?.(env.night, r === room); // 아카라카 밤 조명
  interiors.update(dt, now);
  for (const n of npcList) animateAvatar(n.avatar, dt, false, false, n.pose);
  for (const n of campusNpcs) updateCampusNpc(n, dt, now);
  for (const p of professors) {
    animateAvatar(p.avatar, dt, p.moving, false, 0);
    if (p.tag.bubble.textContent !== p.line) say(p.tag, p.line, 0);
  }

  // 3인칭 카메라 (실내에서는 가까이)
  // 팡세 의자에 앉으면 1인칭: 의자 안 눈높이에서 창밖을 본다
  const fp = !!me.seat?.view;
  if (fp !== libXray) { libXray = fp; campus.setLibraryXray(fp); }
  if (me.avatar) me.avatar.group.visible = !fp;
  const d = fp ? 0.05 : place ? Math.min(dist, place.camMax) : dist;
  const ty = me.y + (fp ? 1.3 : me.pose === POSE.LIE ? 0.6 : 1.5);
  camera.position.set(
    me.x + Math.sin(yaw) * Math.cos(pitch) * d,
    ty + Math.sin(pitch) * d,
    me.z + Math.cos(yaw) * Math.cos(pitch) * d
  );
  if (room && room.h > 4) camera.position.y = Math.min(camera.position.y, room.h - 0.15); // 높은 방만 천장 아래로
  camera.lookAt(me.x, ty, me.z);

  env.update(dt, me.x, me.z);

  // 이름표·말풍선·라벨
  if (me.tag) { if (fp) me.tag.el.style.display = 'none'; else placeOverlay(me.tag.el, headOf(me.x, me.y, me.z, me.pose), 200); }
  for (const o of others.values()) placeOverlay(o.tag.el, headOf(o.x, o.y, o.z, o.pose), 120);
  for (const p of professors) placeOverlay(p.tag.el, p.avatar.group.position.clone().setY(2.15), 40);
  for (const o of foods.values()) placeOverlay(o.tag.el, tmp.set(o.data.x, o.data.y + 0.45, o.data.z).clone(), 14);
  for (const l of campus.labels) placeOverlay(l.el, l.pos, place ? 0 : 230);
  for (const n of campusNpcs) placeOverlay(n.tag.el, headPos.set(n.x, (n.y || 0) + 2.2 * n.scale, n.z), 60);

  mmT += dt;
  if (mmT > 0.2 && me.avatar && !place) { mmT = 0; drawMinimap(); }

  // 음성: 마이크 아이콘 + 말하는 중 표시
  voiceT += dt;
  if (voiceT > 0.1 && me.tag) {
    voiceT = 0;
    me.tag.el.classList.toggle('mic', voice.micOn);
    me.tag.el.classList.toggle('speaking', voice.micOn && voice.level('me') > 0.04);
    for (const [id, o] of others) {
      o.tag.el.classList.toggle('mic', !!o.mic);
      o.tag.el.classList.toggle('speaking', voice.level(id) > 0.04);
    }
  }

  renderer.render(scene, camera);
  requestAnimationFrame(tick);
}
requestAnimationFrame(tick);
