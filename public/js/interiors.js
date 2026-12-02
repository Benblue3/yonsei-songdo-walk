// 실내 공간 4곳: 치킨계단, 강의실, 세미나실 328, 기숙사 3인실.
// 캠퍼스에서 멀리 떨어진 좌표(x ≥ 4000)에 지어서 바로가기로만 들어올 수 있다.
// 벽·천장은 안쪽만 보이게 만들어 3인칭 카메라가 벽 밖에 있어도 실내가 보인다.
import * as THREE from 'three';
import { makeAvatar } from './avatar.js';

const BASE_X = 4000, GAP = 100;

// 모든 클라이언트가 같은 배치를 갖도록 고정 시드 난수
function rng(seed) {
  return () => {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const std = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.8, ...o });
const glow = (color) => new THREE.MeshBasicMaterial({ color });

function canvasTex(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}
const plankTex = (base, line, n = 8, vertical = false) => canvasTex(256, 256, (g, w, h) => {
  g.fillStyle = base; g.fillRect(0, 0, w, h);
  for (let i = 0; i < n; i++) {
    g.fillStyle = `rgba(0,0,0,${0.03 + Math.random() * 0.07})`;
    if (vertical) g.fillRect((i * w) / n, 0, w / n - 2, h); else g.fillRect(0, (i * h) / n, w, h / n - 2);
  }
  g.fillStyle = line;
  for (let i = 0; i <= n; i++) { if (vertical) g.fillRect((i * w) / n - 1, 0, 2, h); else g.fillRect(0, (i * h) / n - 1, w, 2); }
});
const windowTex = (cols = 4) => canvasTex(256, 128, (g, w, h) => {
  const grd = g.createLinearGradient(0, 0, 0, h);
  grd.addColorStop(0, '#cfe6f7'); grd.addColorStop(1, '#eef6fb');
  g.fillStyle = grd; g.fillRect(0, 0, w, h);
  g.fillStyle = '#8a9098';
  for (let i = 0; i <= cols; i++) g.fillRect((i * w) / cols - 2, 0, 4, h);
  g.fillRect(0, 0, w, 4); g.fillRect(0, h - 4, w, 4);
});
const blindsTex = () => canvasTex(128, 128, (g, w, h) => {
  g.fillStyle = '#f3f1ec'; g.fillRect(0, 0, w, h);
  g.fillStyle = 'rgba(0,0,0,0.08)';
  for (let y = 0; y < h; y += 6) g.fillRect(0, y, w, 1);
});

// ---------- 공간 생성 공통 ----------
function makeRoom(scene, index, w, d, h, opts) {
  const ox = BASE_X + index * GAP, oz = 0;
  const g = new THREE.Group();
  g.position.set(ox, 0, oz);
  scene.add(g);
  const room = {
    ...opts, w, d, h, ox, oz, g,
    colliders: [], heights: [], seats: [],
    // 로컬 → 월드
    wx: (x) => ox + x, wz: (z) => oz + z,
  };
  const floorMat = opts.floorMat || std(opts.floor || '#d8d2c4');
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(w, d), floorMat);
  floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true;
  g.add(floor);
  const ceil = new THREE.Mesh(new THREE.PlaneGeometry(w, d), opts.ceilMat || std(opts.ceil || '#f4f4f2'));
  ceil.rotation.x = Math.PI / 2; ceil.position.y = h;
  g.add(ceil);
  const wallMat = opts.wallMat || std(opts.wall || '#eeeae2');
  const walls = [
    [0, -d / 2, 0, w], [0, d / 2, Math.PI, w], [-w / 2, 0, Math.PI / 2, d], [w / 2, 0, -Math.PI / 2, d],
  ];
  for (const [x, z, r, len] of walls) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(len, h), wallMat);
    m.position.set(x, h / 2, z); m.rotation.y = r; m.receiveShadow = true;
    g.add(m);
  }
  // 벽 콜라이더 (바깥쪽으로 두껍게)
  addCol(room, 0, -d / 2 - 0.3, w / 2 + 1, 0.3);
  addCol(room, 0, d / 2 + 0.3, w / 2 + 1, 0.3);
  addCol(room, -w / 2 - 0.3, 0, 0.3, d / 2 + 1);
  addCol(room, w / 2 + 0.3, 0, 0.3, d / 2 + 1);
  return room;
}
function addCol(room, x, z, hw, hd) {
  room.colliders.push({ x: room.wx(x), z: room.wz(z), hw, hd, c: 1, s: 0 });
}
function addHeight(room, x, z, hw, hd, top) {
  room.heights.push({ x: room.wx(x), z: room.wz(z), hw, hd, top });
}
function addSeat(room, x, z, ry, seatY, extra = {}) {
  const s = { x: room.wx(x), z: room.wz(z), ry, seatY, ...extra };
  if (extra.lie) s.lie = { ...extra.lie, x: room.wx(extra.lie.x), z: room.wz(extra.lie.z) };
  room.seats.push(s);
  return s;
}
function box(parent, w, h, d, x, y, z, mat, cast = true) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  m.castShadow = cast; m.receiveShadow = true;
  parent.add(m);
  return m;
}
function wallPlane(parent, w, h, x, y, z, ry, mat) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
  m.position.set(x, y, z); m.rotation.y = ry;
  parent.add(m);
  return m;
}
function ceilingLight(parent, w, d, x, y, z) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), glow('#fffdf4'));
  m.rotation.x = Math.PI / 2; m.position.set(x, y - 0.01, z);
  parent.add(m);
}

// 검은 메쉬 의자 (InstancedMesh). list: [{x,z,ry}] 로컬 좌표
function meshChairs(parent, list, color = '#1d1f22') {
  const seatG = new THREE.BoxGeometry(0.46, 0.06, 0.44); seatG.translate(0, 0.46, 0);
  const backG = new THREE.BoxGeometry(0.46, 0.46, 0.04); backG.translate(0, 0.74, -0.21);
  const legG = new THREE.CylinderGeometry(0.012, 0.012, 0.46, 5); legG.translate(0, 0.23, 0);
  const mat = std(color, { roughness: 0.6 }), metal = std('#8b8f94', { metalness: 0.6, roughness: 0.35 });
  const seats = new THREE.InstancedMesh(seatG, mat, list.length);
  const backs = new THREE.InstancedMesh(backG, mat, list.length);
  const legs = new THREE.InstancedMesh(legG, metal, list.length * 4);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), one = new THREE.Vector3(1, 1, 1), p = new THREE.Vector3();
  list.forEach((c, i) => {
    q.setFromAxisAngle(up, c.ry);
    seats.setMatrixAt(i, m.compose(p.set(c.x, 0, c.z), q, one));
    backs.setMatrixAt(i, m);
    const cs = Math.cos(c.ry), sn = Math.sin(c.ry);
    [[-0.2, -0.18], [0.2, -0.18], [-0.2, 0.18], [0.2, 0.18]].forEach(([lx, lz], k) => {
      legs.setMatrixAt(i * 4 + k, m.compose(p.set(c.x + lx * cs + lz * sn, 0, c.z - lx * sn + lz * cs), q, one));
    });
  });
  seats.castShadow = backs.castShadow = true;
  parent.add(seats, backs, legs);
}
// 책상(상판 + 철제 다리). x,z 중심, w(가로) d(깊이)
function desk(parent, room, x, z, w, d, topMat, legMat, h = 0.74, collide = true) {
  box(parent, w, 0.04, d, x, h, z, topMat);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) box(parent, 0.04, h, 0.04, x + sx * (w / 2 - 0.05), h / 2, z + sz * (d / 2 - 0.05), legMat, false);
  if (collide) addCol(room, x, z, w / 2, d / 2);
}

// ---------- 1. 치킨계단 (송도2학사 D동 1층) ----------
function buildChickenStairs(scene) {
  const W = 24, D = 20, H = 9;
  const room = makeRoom(scene, 0, W, D, H, {
    id: 'R1', name: '치킨계단', where: '송도2학사 D동 1층', exitTo: '405', camMax: 9,
    floor: '#e6dece', wall: '#ece6da',
    ceilMat: std('#d9b98c', { map: plankTex('#d9b98c', 'rgba(120,80,40,0.25)', 6, true) }),
    menu: [
      { type: 'dd', name: '디디치킨', desc: '홈세트 · 감자튀김 후라이드 + 떡 양념 + 파채' },
      { type: 'perilla', name: '깻잎치킨', desc: '매콤달콤 양념에 깻잎 듬뿍' },
    ],
  });
  const g = room.g;
  const r = rng(11);
  // 나무 계단식 좌석: 6단, 단마다 높이 0.45m, 깊이 1.2m. 앞(z=0)이 가장 낮다.
  const woodMat = std('#9a5232', { map: plankTex('#9a5232', 'rgba(40,15,5,0.3)', 4), roughness: 0.55 });
  const edgeMat = std('#a2552f');
  const TIERS = 6, TD = 1.2, TH = 0.45, X0 = -8, X1 = 8;
  for (let i = 0; i < TIERS; i++) {
    const top = TH * (i + 1), zc = -TD * i - TD / 2;
    box(g, X1 - X0, top, TD, 0, top / 2, zc, woodMat);
    box(g, X1 - X0, 0.03, 0.06, 0, top - 0.01, zc + TD / 2 - 0.03, edgeMat, false);
    addHeight(room, 0, zc, (X1 - X0) / 2, TD / 2, top);
    for (let x = X0 + 0.8; x < X1; x += 1.6) addSeat(room, x, -TD * i - 0.3, 0, top);
  }
  // 위층 참(landing)
  const landTop = TH * TIERS, landZ0 = -TD * TIERS;
  const landD = landZ0 + D / 2, landC = (landZ0 - D / 2) / 2;
  box(g, W, landTop, landD, 0, landTop / 2, landC, std('#e3dccb'));
  addHeight(room, 0, landC, W / 2, landD / 2 + 0.01, landTop);
  // 양옆 흰 계단 (반 단씩: 높이 0.225, 깊이 0.6)
  const stepMat = std('#ebe6da');
  for (const s of [-1, 1]) {
    const cx = s * 10, sw = 4;
    for (let j = 0; j < TIERS * 2; j++) {
      const top = (TH / 2) * (j + 1), zc = -0.6 * j - 0.3;
      box(g, sw, top, 0.6, cx, top / 2, zc, stepMat);
      addHeight(room, cx, zc, sw / 2, 0.3, top);
    }
    // 손잡이
    const rail = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, Math.hypot(TD * TIERS, landTop), 6), std('#b9bec4', { metalness: 0.7, roughness: 0.3 }));
    rail.position.set(s * 11.9, landTop / 2 + 0.9, -TD * TIERS / 2);
    rail.rotation.x = Math.atan2(-TD * TIERS, landTop);
    g.add(rail);
  }
  // 초록·연두 방석 블록
  const cushionGeo = new THREE.CylinderGeometry(0.32, 0.45, 0.34, 4, 1); cushionGeo.rotateY(Math.PI / 4);
  const greens = [std('#4fb848'), std('#c9d63b')];
  for (let i = 0; i < 16; i++) {
    const tier = Math.floor(r() * TIERS), x = X0 + 0.8 + Math.floor(r() * 10) * 1.6 + 0.8;
    if (x > X1 - 0.5) continue;
    const c = new THREE.Mesh(cushionGeo, greens[i % 2]);
    c.scale.set(1.6, 1, 0.9);
    c.position.set(x, TH * (tier + 1) + 0.17, -TD * tier - 0.75);
    c.castShadow = true;
    g.add(c);
  }
  // 앞쪽 통유리창, 오른쪽 벽 안내 화면, 천장 매입등
  wallPlane(g, W - 2, 6, 0, 3.6, D / 2 - 0.02, Math.PI, new THREE.MeshBasicMaterial({ map: windowTex(8) }));
  const tv = canvasTex(512, 288, (c, w, h) => {
    c.fillStyle = '#1e3b6e'; c.fillRect(0, 0, w, h);
    c.fillStyle = '#fff'; c.font = 'bold 40px "Malgun Gothic",sans-serif'; c.fillText('송도학사 안내', 30, 70);
    c.font = '28px "Malgun Gothic",sans-serif';
    ['· 늦은 밤 치킨계단 소음 자제', '· 다 먹은 상자는 분리수거', '· 세탁실은 D동 1층'].forEach((t, i) => c.fillText(t, 36, 130 + i * 44));
  });
  wallPlane(g, 3.4, 1.9, W / 2 - 0.03, 5.2, -1, -Math.PI / 2, new THREE.MeshBasicMaterial({ map: tv }));
  for (let x = -9; x <= 9; x += 3) for (let z = -8; z <= 8; z += 4) {
    const dl = new THREE.Mesh(new THREE.CircleGeometry(0.15, 16), glow('#fff6e0'));
    dl.rotation.x = Math.PI / 2; dl.position.set(x, H - 0.01, z); g.add(dl);
  }
  room.spawn = { x: room.wx(0), z: room.wz(5.5), yaw: 0 };
  // 음식은 내 오른쪽 옆자리에 놓인다
  room.foodSpot = (me, heightAt) => {
    const rx = -Math.cos(me.ry), rz = Math.sin(me.ry);
    const x = me.x + rx * 0.7, z = me.z + rz * 0.7;
    return { x, y: heightAt(x, z), z };
  };
  return room;
}

// ---------- 2. 강의실 (자유관A) ----------
const LECTURE_LINES = [
  '자, 오늘은 한국의 전통 건축에 대해 이야기해 볼게요.',
  '한옥 지붕의 처마 곡선, 다들 본 적 있죠?',
  '처마는 여름엔 햇빛을 막고, 겨울엔 햇빛을 들여요.',
  '온돌은 바닥 전체를 데우는 아주 똑똑한 난방이에요.',
  '이 부분은 시험에 나옵니다. 별표 쳐 두세요.',
  '뒤에 앉은 학생들, 잘 들리나요?',
  '질문 있는 사람? …없으면 넘어갈게요.',
  '다음 주까지 감상문 한 장 써 오세요.',
];
function buildLectureRoom(scene) {
  const W = 14, D = 16, H = 3.3;
  const room = makeRoom(scene, 1, W, D, H, {
    id: 'R2', name: '강의실', where: '자유관A', exitTo: '302', camMax: 6, bag: true,
    floor: '#b7babd', wall: '#e3e6e8', ceil: '#f2f2f0',
  });
  const g = room.g;
  const r = rng(7);
  // 앞면: 스크린(슬라이드), 화이트보드, 교탁, 스피커
  const slide = canvasTex(640, 360, (c, w, h) => {
    c.fillStyle = '#fbfaf6'; c.fillRect(0, 0, w, h);
    c.fillStyle = '#2f6b3a'; c.fillRect(0, h - 120, w, 120);
    c.fillStyle = '#5b3a24'; // 한옥 지붕 실루엣
    c.beginPath(); c.moveTo(110, 250); c.quadraticCurveTo(320, 170, 530, 250); c.lineTo(500, 262); c.quadraticCurveTo(320, 200, 140, 262); c.fill();
    c.fillStyle = '#e8dcc4'; c.fillRect(170, 262, 300, 70);
    c.fillStyle = '#7a4b2a'; for (let x = 190; x < 460; x += 55) c.fillRect(x, 262, 10, 70);
    c.fillStyle = '#7a1f1f'; c.font = 'bold 54px "Malgun Gothic",sans-serif'; c.textAlign = 'center';
    c.fillText('한국의 전통 건축', w / 2, 80);
    c.fillStyle = '#333'; c.font = '26px "Malgun Gothic",sans-serif';
    c.fillText('처마 · 온돌 · 마루', w / 2, 125);
  });
  wallPlane(g, 4.2, 2.4, -0.8, 1.95, -D / 2 + 0.03, 0, new THREE.MeshBasicMaterial({ map: slide }));
  box(g, 4.4, 0.08, 0.08, -0.8, 3.2, -D / 2 + 0.06, std('#dddddd'), false);
  box(g, 3.4, 1.3, 0.03, 3.6, 1.55, -D / 2 + 0.03, std('#fbfbfb', { roughness: 0.2 }), false);
  box(g, 3.5, 0.06, 0.1, 3.6, 0.88, -D / 2 + 0.06, std('#9a9ea3'), false);
  const emblem = canvasTex(256, 320, (c, w, h) => {
    c.fillStyle = '#d6d8da'; c.fillRect(0, 0, w, h);
    c.fillStyle = '#1f3a6e'; c.beginPath(); c.arc(w / 2, 110, 70, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#fff'; c.font = 'bold 72px serif'; c.textAlign = 'center'; c.fillText('Y', w / 2, 136);
  });
  const lectern = box(g, 0.75, 1.15, 0.6, 5.3, 0.575, -6.2, std('#d6d8da'));
  wallPlane(g, 0.7, 0.9, 5.3, 0.6, -5.89, 0, new THREE.MeshBasicMaterial({ map: emblem }));
  box(g, 0.8, 0.04, 0.7, 5.3, 1.17, -6.2, std('#2b2d30'), false);
  addCol(room, 5.3, -6.2, 0.38, 0.3);
  for (const x of [-6.4, 6.4]) box(g, 0.35, 0.5, 0.3, x, 2.7, -D / 2 + 0.2, std('#2d2f33'));
  // 천장: 형광등 패널, 빔프로젝터, 에어컨
  for (let x = -4.5; x <= 4.5; x += 4.5) for (let z = -5; z <= 6; z += 3.6) ceilingLight(g, 1.4, 0.55, x, H, z);
  box(g, 0.5, 0.18, 0.4, -0.8, H - 0.45, -2.5, std('#f0f0f0'), false);
  box(g, 0.06, 0.35, 0.06, -0.8, H - 0.18, -2.5, std('#cccccc'), false);
  box(g, 0.9, 0.08, 0.9, 2.5, H - 0.04, 1, std('#e8e8e8'), false);
  // 왼쪽 창 (블라인드)
  wallPlane(g, 10, 1.9, -W / 2 + 0.02, 1.9, 0, Math.PI / 2, new THREE.MeshBasicMaterial({ map: blindsTex() }));
  // 책상(2인 1조) 3열 × 6줄, 의자
  const topMat = std('#e3c48f', { roughness: 0.5 }), legMat = std('#8b8f94', { metalness: 0.5 });
  const chairs = [], spots = [];
  for (const cx of [-4.6, 0, 4.6]) for (let row = 0; row < 6; row++) {
    const z = -4.4 + row * 2;
    desk(g, room, cx, z, 2.4, 0.5, topMat, legMat);
    for (const sx of [-0.6, 0.6]) { chairs.push({ x: cx + sx, z: z + 0.55, ry: Math.PI }); spots.push({ x: cx + sx, z: z + 0.55, tz: z }); }
  }
  meshChairs(g, chairs);
  // 학생 NPC (고정 시드라 모두에게 같은 자리) — 빈자리는 앉을 수 있다
  room.npcs = [];
  const colors = ['#3b5b92', '#8a3b3b', '#3f7a4a', '#c27c2c', '#6b4c9a', '#2f2f2f', '#d9d4c7', '#a83f6e', '#4a8fa8'];
  const laptopMat = std('#b9bcc0', { metalness: 0.4 });
  spots.forEach((s, i) => {
    if (r() < 0.32) { addSeat(room, s.x, s.z, Math.PI, 0.47); return; }
    const av = makeAvatar(colors[Math.floor(r() * colors.length)]);
    av.group.position.set(room.wx(s.x), 0.47 - 0.45, room.wz(s.z));
    av.group.rotation.y = Math.PI;
    av.backpack.visible = false;
    scene.add(av.group);
    room.npcs.push({ avatar: av, pose: 1, phase: r() * 10 });
    if (r() < 0.3) { // 노트북
      box(g, 0.32, 0.02, 0.22, s.x, 0.77, s.tz, laptopMat, false);
      const scr = box(g, 0.32, 0.22, 0.01, s.x, 0.88, s.tz - 0.1, laptopMat, false);
      scr.rotation.x = -0.25;
    }
  });
  // 교수님 NPC
  const prof = makeAvatar('#2f3542');
  prof.backpack.visible = false;
  scene.add(prof.group);
  room.professor = { avatar: prof, name: '교수님', lines: LECTURE_LINES, x: 0, z: -6.4, ry: 0, moving: false };
  room.updateNpcs = (dt, now) => {
    const t = now / 1000;
    const p = room.professor;
    const nx = 1.2 + Math.sin(t / 6) * 2.6;
    p.moving = Math.abs(Math.cos(t / 6)) > 0.35;
    p.ry = p.moving ? (Math.cos(t / 6) > 0 ? Math.PI / 2 : -Math.PI / 2) : 0;
    p.x = nx;
    prof.group.position.set(room.wx(p.x), 0, room.wz(-6.4));
    prof.group.rotation.y += ((p.ry - prof.group.rotation.y) * Math.min(1, dt * 6));
    p.line = LECTURE_LINES[Math.floor(now / 6500) % LECTURE_LINES.length];
  };
  room.spawn = { x: room.wx(-2.3), z: room.wz(6.9), yaw: 0 };
  return room;
}

// ---------- 3. 세미나실 328 (송도2학사 D동 3층) ----------
function buildSeminarRoom(scene) {
  const W = 9, D = 11, H = 3;
  const room = makeRoom(scene, 2, W, D, H, {
    id: 'R3', name: '세미나실 328', where: '송도2학사 D동 3층', exitTo: '405', camMax: 5,
    floor: '#c9c9c4', wall: '#f5f5f2', ceil: '#fafafa',
    menu: [{ type: 'jeyuk', name: '장군제육', desc: '제육볶음 · 고추 · 마늘 · 쌈' }],
  });
  const g = room.g;
  // 긴 회의 테이블 (밝은 나무) + 둘러앉은 검은 메쉬 의자
  const TW = 2.2, TD = 6.0;
  const topMat = std('#dcc29b', { roughness: 0.45 }), legMat = std('#9a9ea3', { metalness: 0.5 });
  desk(g, room, 0, 0, TW, TD, topMat, legMat);
  const chairs = [];
  for (const z of [-2.4, -1.2, 0, 1.2, 2.4]) {
    chairs.push({ x: -1.5, z, ry: Math.PI / 2 }, { x: 1.5, z, ry: -Math.PI / 2 });
  }
  chairs.push({ x: 0, z: -3.55, ry: 0 }, { x: 0, z: 3.55, ry: Math.PI });
  meshChairs(g, chairs);
  for (const c of chairs) addSeat(room, c.x, c.z, c.ry, 0.49);
  // 창문, 화이트보드, 문, 호실 표지판
  wallPlane(g, D - 2, 1.8, W / 2 - 0.02, 1.7, 0, -Math.PI / 2, new THREE.MeshBasicMaterial({ map: windowTex(5) }));
  box(g, 3.2, 1.2, 0.03, 0, 1.5, -D / 2 + 0.03, std('#fbfbfb', { roughness: 0.2 }), false);
  box(g, 1.0, 2.1, 0.05, -2.8, 1.05, D / 2 - 0.03, std('#b8bcc0'), false);
  const plate = canvasTex(400, 300, (c, w, h) => {
    c.fillStyle = '#f2f2f0'; c.fillRect(0, 0, w, h);
    c.fillStyle = '#243b6b'; c.font = 'bold 80px "Segoe UI",sans-serif'; c.fillText('328', 30, 100);
    c.fillRect(30, 125, 340, 6);
    c.fillStyle = '#333'; c.font = '34px "Segoe UI",sans-serif'; c.fillText('Seminar Room', 30, 200);
    c.font = '32px "Malgun Gothic",sans-serif'; c.fillText('세미나실(중)', 30, 250);
  });
  wallPlane(g, 0.8, 0.6, -1.6, 1.6, D / 2 - 0.03, Math.PI, new THREE.MeshBasicMaterial({ map: plate }));
  for (let z = -3; z <= 3; z += 3) ceilingLight(g, 1.2, 0.6, 0, H, z);
  room.spawn = { x: room.wx(-2.8), z: room.wz(4.3), yaw: 0 };
  // 음식은 테이블 위, 내 자리에서 가장 가까운 곳
  room.foodSpot = (me) => {
    const lx = Math.max(-TW / 2 + 0.3, Math.min(TW / 2 - 0.3, me.x - room.ox));
    const lz = Math.max(-TD / 2 + 0.3, Math.min(TD / 2 - 0.3, me.z - room.oz));
    return { x: room.wx(lx), y: 0.76, z: room.wz(lz) };
  };
  return room;
}

// ---------- 4. 기숙사 3인실 (송도2학사) ----------
// 사진: 왼쪽 2층 침대, 오른쪽 수납장 위 침대(로프트), 끝에 현관문.
// 실제 가구 배치 자료를 찾지 못해 창가에 책상 3개, 현관 쪽에 옷장을 두는 일반적인 3인실 배치로 구성.
function buildDormRoom(scene) {
  const W = 4.6, D = 7.6, H = 2.6;
  const room = makeRoom(scene, 3, W, D, H, {
    id: 'R4', name: '기숙사 3인실', where: '송도2학사', exitTo: '406', camMax: 3.2,
    floorMat: std('#c8924f', { map: plankTex('#c8924f', 'rgba(80,45,15,0.25)', 10, true), roughness: 0.6 }),
    wall: '#e7ddcf', ceil: '#f7f6f2',
  });
  const g = room.g;
  const hD = D / 2, hW = W / 2;
  // 현관: 타일, 민트색 문, 신발
  const tile = new THREE.Mesh(new THREE.PlaneGeometry(W, 0.9), std('#dcd7cb'));
  tile.rotation.x = -Math.PI / 2; tile.position.set(0, 0.005, -hD + 0.45); g.add(tile);
  box(g, 1.0, 2.1, 0.05, 0, 1.05, -hD + 0.03, std('#a8dcd4', { roughness: 0.3 }), false);
  box(g, 0.04, 0.04, 0.16, 0.35, 1.0, -hD + 0.1, std('#888c90', { metalness: 0.7 }), false);
  for (const x of [-0.18, 0.02]) box(g, 0.1, 0.06, 0.26, x, 0.03, -hD + 0.6, std('#d9cdb6'), false);

  const wood = std('#d9c09a', { roughness: 0.6 }), white = std('#f3f1ec', { roughness: 0.5 });
  const silver = std('#c3c7cc', { metalness: 0.7, roughness: 0.3 });
  const mattressTex = canvasTex(128, 128, (c, w, h) => {
    c.fillStyle = '#f7f7f5'; c.fillRect(0, 0, w, h);
    c.strokeStyle = 'rgba(0,0,0,0.12)'; c.lineWidth = 2;
    for (let y = 0; y < h + 16; y += 22) for (let x = 0; x < w + 16; x += 26) {
      c.beginPath();
      for (let k = 0; k < 6; k++) { const a = (k / 6) * Math.PI * 2; c.lineTo(x + ((y / 22) % 2) * 13 + Math.cos(a) * 11, y + Math.sin(a) * 11); }
      c.closePath(); c.stroke();
    }
  });
  const mattress = std('#ffffff', { map: mattressTex });
  const BZ0 = -2.85, BZ1 = -0.85, BZC = (BZ0 + BZ1) / 2, BL = BZ1 - BZ0;
  const bedAt = (x, top) => {
    box(g, 1.0, 0.05, BL, x, top - 0.2, BZC, wood);
    box(g, 0.95, 0.16, BL - 0.05, x, top - 0.08, BZC, mattress);
  };
  const ladder = (x, yTop, z) => {
    for (const dz of [-0.2, 0.2]) box(g, 0.035, yTop, 0.035, x, yTop / 2, z + dz, silver, false);
    for (let y = 0.3; y < yTop; y += 0.3) box(g, 0.03, 0.03, 0.4, x, y, z, silver, false);
  };
  const rails = (x, top, side) => { // 침대 위 난간 (사다리 자리는 비움)
    box(g, 0.035, 0.035, BL - 0.5, x + side * 0.48, top + 0.35, BZC - 0.25, silver, false);
    for (const z of [BZ0 + 0.05, BZ1 - 0.55]) box(g, 0.035, 0.38, 0.035, x + side * 0.48, top + 0.17, z, silver, false);
  };
  // 왼쪽: 2층 침대
  const LX = -hW + 0.5;
  for (const sx of [-1, 1]) for (const z of [BZ0, BZ1]) box(g, 0.05, 1.95, 0.05, LX + sx * 0.48, 0.975, z, silver, false);
  bedAt(LX, 0.45); bedAt(LX, 1.62);
  rails(LX, 1.62, 1);
  ladder(LX + 0.5, 1.62, BZ1 - 0.3);
  addCol(room, LX, BZC, 0.5, BL / 2);
  addSeat(room, LX + 0.55, BZC, Math.PI / 2, 0.45, { bed: '아래 침대', lie: { x: LX, z: BZC, y: 0.47, ry: 0 } });
  addSeat(room, LX + 0.55, BZC - 0.6, Math.PI / 2, 1.62, { bed: '위 침대', lie: { x: LX, z: BZC, y: 1.64, ry: 0 } });
  // 오른쪽: 수납장 위 로프트 침대 (서랍 + 은색 손잡이)
  const RX = hW - 0.5;
  box(g, 1.0, 1.25, BL - 0.6, RX, 0.625, BZC + 0.3, white);
  for (let i = 0; i < 3; i++) {
    const y = 0.25 + i * 0.4;
    box(g, 0.01, 0.34, BL - 0.7, RX - 0.505, y, BZC + 0.3, std('#f8f7f3'), false);
    box(g, 0.03, 0.04, 0.14, RX - 0.52, y + 0.1, BZC + 0.3, silver, false);
  }
  box(g, 1.0, 1.25, 0.58, RX, 0.625, BZ0 + 0.29, white); // 끝쪽 오픈 선반
  for (const y of [0.42, 0.84]) box(g, 0.96, 0.03, 0.5, RX - 0.02, y, BZ0 + 0.29, std('#e9e6df'), false);
  bedAt(RX, 1.45);
  rails(RX, 1.45, -1);
  ladder(RX - 0.5, 1.45, BZ1 - 0.3);
  addCol(room, RX, BZC, 0.5, BL / 2);
  addSeat(room, RX - 0.55, BZC, -Math.PI / 2, 1.45, { bed: '로프트 침대', lie: { x: RX, z: BZC, y: 1.47, ry: 0 } });
  // 옷장 (왼쪽 2칸, 오른쪽 1칸 + 책장)
  const wardrobe = (x, z, wdt, side) => {
    box(g, 0.6, 2.1, wdt, x, 1.05, z, wood);
    box(g, 0.01, 1.9, 0.005, x - side * 0.301, 1.05, z, std('#b9a47f'), false);
    for (const dz of [-0.06, 0.06]) box(g, 0.03, 0.25, 0.025, x - side * 0.315, 1.1, z + dz, silver, false);
    addCol(room, x, z, 0.3, wdt / 2);
  };
  wardrobe(-hW + 0.3, -0.45, 0.6, -1); wardrobe(-hW + 0.3, 0.15, 0.6, -1);
  wardrobe(hW - 0.3, -0.45, 0.6, 1);
  box(g, 0.35, 1.8, 0.6, hW - 0.175, 0.9, 0.15, wood);
  for (const y of [0.4, 0.8, 1.2, 1.6]) box(g, 0.33, 0.25, 0.04, hW - 0.17, y + 0.14, 0.15 - 0.2 + (y * 7 % 3) * 0.1, std(['#3b5b92', '#a83f3f', '#d8b24a'][Math.round(y * 5) % 3]), false);
  addCol(room, hW - 0.175, 0.15, 0.18, 0.3);
  // 책상 3개 + 위쪽 선반 + 스탠드, 바퀴 의자
  const deskMat = std('#d9c09a', { roughness: 0.5 }), legMat = std('#a7abb0', { metalness: 0.5 });
  const lamp = (x, z) => {
    box(g, 0.12, 0.02, 0.12, x, 0.77, z, std('#2c2e31'), false);
    box(g, 0.02, 0.4, 0.02, x, 0.97, z, std('#2c2e31'), false);
    const head = box(g, 0.16, 0.05, 0.08, x, 1.17, z + 0.05, std('#2c2e31'), false);
    head.material = std('#2c2e31', { emissive: '#ffe7b0', emissiveIntensity: 0.15 });
  };
  const desks = [
    { x: 0, z: hD - 0.32, w: 1.2, d: 0.6, chair: { x: 0, z: hD - 0.95, ry: 0 }, shelf: 'back' },
    { x: -hW + 0.32, z: 1.65, w: 0.6, d: 1.2, chair: { x: -hW + 0.95, z: 1.65, ry: -Math.PI / 2 }, shelf: 'left' },
    { x: hW - 0.32, z: 1.65, w: 0.6, d: 1.2, chair: { x: hW - 0.95, z: 1.65, ry: Math.PI / 2 }, shelf: 'right' },
  ];
  const chairMat = std('#3d5468', { roughness: 0.7 });
  for (const dk of desks) {
    desk(g, room, dk.x, dk.z, dk.w, dk.d, deskMat, legMat);
    // 책상 위 선반(책 몇 권)
    const sw = dk.shelf === 'back' ? dk.w : dk.d;
    const sh = box(g, dk.shelf === 'back' ? dk.w : 0.28, 0.03, dk.shelf === 'back' ? 0.28 : dk.d, dk.x + (dk.shelf === 'left' ? -0.16 : dk.shelf === 'right' ? 0.16 : 0), 1.35, dk.z + (dk.shelf === 'back' ? 0.16 : 0), deskMat, false);
    for (let i = 0; i < 4; i++) {
      const off = -sw / 2 + 0.1 + i * 0.07;
      box(g, dk.shelf === 'back' ? 0.05 : 0.2, 0.24, dk.shelf === 'back' ? 0.2 : 0.05,
        sh.position.x + (dk.shelf === 'back' ? off : 0), 1.48, sh.position.z + (dk.shelf === 'back' ? 0 : off),
        std(['#3b5b92', '#c9a04a', '#7a3b3b', '#3f7a4a'][i]), false);
    }
    lamp(dk.x + (dk.shelf === 'back' ? 0.4 : 0), dk.z + (dk.shelf === 'back' ? 0.1 : -0.4));
    // 사무용 의자
    const c = dk.chair, cg = new THREE.Group();
    cg.position.set(c.x, 0, c.z); cg.rotation.y = c.ry; g.add(cg);
    box(cg, 0.46, 0.07, 0.44, 0, 0.47, 0, chairMat);
    box(cg, 0.44, 0.5, 0.05, 0, 0.78, -0.22, chairMat);
    box(cg, 0.04, 0.4, 0.04, 0, 0.25, 0, legMat, false);
    for (let k = 0; k < 5; k++) { const a = (k / 5) * Math.PI * 2; box(cg, 0.3, 0.03, 0.03, Math.cos(a) * 0.15, 0.05, Math.sin(a) * 0.15, legMat, false).rotation.y = -a; }
    addSeat(room, c.x, c.z, c.ry, 0.5);
  }
  // 창문(블라인드), 천장 원형등
  wallPlane(g, 2.6, 1.3, 0, 1.75, hD - 0.02, Math.PI, new THREE.MeshBasicMaterial({ map: blindsTex() }));
  const cl = new THREE.Mesh(new THREE.CircleGeometry(0.22, 24), glow('#fffaf0'));
  cl.rotation.x = Math.PI / 2; cl.position.set(0, H - 0.01, -0.5); g.add(cl);
  room.spawn = { x: room.wx(0), z: room.wz(-2.3), yaw: Math.PI };
  return room;
}

export function buildInteriors(scene) {
  const rooms = [buildChickenStairs(scene), buildLectureRoom(scene), buildSeminarRoom(scene), buildDormRoom(scene)];
  const colliders = rooms.flatMap((r) => r.colliders);
  const heights = rooms.flatMap((r) => r.heights);
  const seats = rooms.flatMap((r) => r.seats);
  return {
    rooms, colliders, heights, seats,
    roomAt(x, z) {
      for (const r of rooms) if (Math.abs(x - r.ox) < r.w / 2 + 1 && Math.abs(z - r.oz) < r.d / 2 + 1) return r;
      return null;
    },
    heightAt(x, z) {
      let h = 0;
      for (const o of heights) if (Math.abs(x - o.x) <= o.hw && Math.abs(z - o.z) <= o.hd && o.top > h) h = o.top;
      return h;
    },
    update(dt, now) {
      for (const r of rooms) r.updateNpcs?.(dt, now);
    },
  };
}
