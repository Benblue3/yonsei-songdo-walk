// 실내 공간 4곳: 치킨계단, 강의실, 세미나실 328, 기숙사 3인실.
// 캠퍼스에서 멀리 떨어진 좌표(x ≥ 4000)에 지어서 바로가기로만 들어올 수 있다.
// 벽·천장은 안쪽만 보이게 만들어 3인칭 카메라가 벽 밖에 있어도 실내가 보인다.
import * as THREE from 'three';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { makeAvatar } from './avatar.js';
import { buildAkaraka } from './akaraka.js';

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
  '자, 오늘은 1계 선형 미분방정식을 풀어볼게요.',
  'y′ + P(x)y = Q(x) 꼴, 다들 기억나죠?',
  '양변에 적분인자 e^∫P(x)dx 를 곱하면 됩니다.',
  '그러면 좌변이 (μy)′ 로 깔끔하게 묶여요.',
  '이 부분은 시험에 나옵니다. 별표 쳐 두세요.',
  '뒤에 앉은 학생들, 잘 들리나요?',
  '질문 있는 사람? …없으면 넘어갈게요.',
  '다음 주까지 연습문제 1.5절 풀어 오세요.',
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
    c.fillStyle = '#1f3a6e'; c.fillRect(0, 0, w, 64);
    c.fillStyle = '#fff'; c.font = 'bold 40px "Malgun Gothic",sans-serif'; c.fillText('공학수학1', 24, 46);
    c.font = '20px "Malgun Gothic",sans-serif'; c.textAlign = 'right'; c.fillText('Ch.1  1계 상미분방정식', w - 20, 42);
    c.textAlign = 'left'; c.fillStyle = '#222';
    c.font = 'bold 28px "Malgun Gothic",sans-serif'; c.fillText('1.5  1계 선형 미분방정식', 30, 115);
    c.font = 'italic 34px "Times New Roman",serif';
    c.fillText("y′ + P(x) y = Q(x)", 60, 175);
    c.fillText('μ(x) = e', 60, 240); c.font = 'italic 20px "Times New Roman",serif'; c.fillText('∫P(x)dx', 186, 222);
    c.font = 'italic 34px "Times New Roman",serif';
    c.fillText('y = (1/μ) [ ∫ μ Q dx + C ]', 60, 305);
    c.fillStyle = '#b03030'; c.font = 'bold 22px "Malgun Gothic",sans-serif'; c.fillText('★ 시험 범위', 470, 175);
  });  wallPlane(g, 4.2, 2.4, -0.8, 1.95, -D / 2 + 0.03, 0, new THREE.MeshBasicMaterial({ map: slide }));
  box(g, 4.4, 0.08, 0.08, -0.8, 3.2, -D / 2 + 0.06, std('#dddddd'), false);
  box(g, 3.4, 1.3, 0.03, 3.6, 1.55, -D / 2 + 0.03, std('#fbfbfb', { roughness: 0.2 }), false);
  const board = canvasTex(512, 196, (c, w, h) => {
    c.fillStyle = '#fbfbfb'; c.fillRect(0, 0, w, h);
    c.strokeStyle = '#1f4fa8'; c.fillStyle = '#1f4fa8'; c.font = 'italic 26px \x22Comic Sans MS\x22,cursive';
    c.fillText('ex) y′ + 2y = e^{-x}', 20, 44);
    c.fillText('μ = e^{2x}', 40, 90);
    c.fillText('(e^{2x} y)′ = e^{x}', 40, 136);
    c.fillStyle = '#c0392b'; c.fillText('y = e^{-x} + Ce^{-2x}', 40, 180);
  });
  wallPlane(g, 3.3, 1.22, 3.6, 1.55, -D / 2 + 0.05, 0, new THREE.MeshBasicMaterial({ map: board }));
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
    const av = makeAvatar(colors[Math.floor(r() * colors.length)], { jacket: true }); // 학생들은 과잠 차림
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

// 얇은 흰색 철사 옷걸이 (바닥에 눕힌 모양, 로컬 xz 평면)
function wireHanger() {
  const g = new THREE.Group();
  const mat = std('#f6f6f4', { metalness: 0.4, roughness: 0.35 });
  const pts = [[-0.21, 0], [0.21, 0], [0.025, -0.15], [0, -0.165], [-0.025, -0.15], [-0.21, 0]];
  const hook = [[0, -0.165], [0, -0.205], [0.012, -0.232], [0.032, -0.236], [0.045, -0.222], [0.046, -0.205]];
  const up = new THREE.Vector3(0, 1, 0);
  const seg = (a, b) => {
    const va = new THREE.Vector3(a[0], 0.004, a[1]), vb = new THREE.Vector3(b[0], 0.004, b[1]);
    const dir = vb.clone().sub(va), len = dir.length();
    const m = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, len, 6), mat);
    m.position.copy(va).add(vb).multiplyScalar(0.5);
    m.quaternion.setFromUnitVectors(up, dir.normalize());
    m.castShadow = true;
    g.add(m);
  };
  for (const line of [pts, hook]) for (let i = 0; i < line.length - 1; i++) seg(line[i], line[i + 1]);
  return g;
}

// ---------- 3. 세미나실 328 (송도2학사 D동 3층) ----------
function buildSeminarRoom(scene) {
  const W = 12, D = 13, H = 3;
  const room = makeRoom(scene, 2, W, D, H, {
    id: 'R3', name: '세미나실 328', where: '송도2학사 D동 3층', exitTo: '405', camMax: 9,
    floor: '#c9c9c4', wall: '#f5f5f2', ceil: '#fafafa',
    menu: [{ type: 'jeyuk', name: '장군제육', desc: '제육볶음 · 고추 · 마늘 · 쌈' }],
  });
  const g = room.g;
  // 긴 회의 테이블 (밝은 나무) + 둘러앉은 검은 메쉬 의자
  const TW = 2.6, TD = 7.4;
  const topMat = std('#dcc29b', { roughness: 0.45 }), legMat = std('#9a9ea3', { metalness: 0.5 });
  desk(g, room, 0, 0, TW, TD, topMat, legMat);
  const chairs = [];
  for (const z of [-3, -1.8, -0.6, 0.6, 1.8, 3]) {
    chairs.push({ x: -1.7, z, ry: Math.PI / 2 }, { x: 1.7, z, ry: -Math.PI / 2 });
  }
  chairs.push({ x: 0, z: -4.25, ry: 0 }, { x: 0, z: 4.25, ry: Math.PI });
  // 테이블 위에 눕혀 둔 얇은 흰색 철제 옷걸이
  const hanger = wireHanger();
  hanger.position.set(0.55, 0.765, 1.4); hanger.rotation.y = 0.6;
  g.add(hanger);
  meshChairs(g, chairs);
  for (const c of chairs) addSeat(room, c.x, c.z, c.ry, 0.49);
  // 창문, 화이트보드, 문, 호실 표지판
  wallPlane(g, D - 2, 1.8, W / 2 - 0.02, 1.7, 0, -Math.PI / 2, new THREE.MeshBasicMaterial({ map: windowTex(5) }));
  box(g, 3.2, 1.2, 0.03, 0, 1.5, -D / 2 + 0.03, std('#fbfbfb', { roughness: 0.2 }), false);
  wallPlane(g, 1.0, 2.1, -4, 1.05, D / 2 - 0.02, Math.PI, std('#b8bcc0')); // 안쪽에서만 보이는 문 (카메라를 가리지 않게)
  const plate = canvasTex(400, 300, (c, w, h) => {
    c.fillStyle = '#f2f2f0'; c.fillRect(0, 0, w, h);
    c.fillStyle = '#243b6b'; c.font = 'bold 80px "Segoe UI",sans-serif'; c.fillText('328', 30, 100);
    c.fillRect(30, 125, 340, 6);
    c.fillStyle = '#333'; c.font = '34px "Segoe UI",sans-serif'; c.fillText('Seminar Room', 30, 200);
    c.font = '32px "Malgun Gothic",sans-serif'; c.fillText('세미나실(중)', 30, 250);
  });
  wallPlane(g, 0.8, 0.6, -2.8, 1.6, D / 2 - 0.03, Math.PI, new THREE.MeshBasicMaterial({ map: plate }));
  for (let z = -3; z <= 3; z += 3) ceilingLight(g, 1.2, 0.6, 0, H, z);
  room.spawn = { x: room.wx(-4), z: room.wz(5.3), yaw: 0 };
  // 음식은 테이블 위, 내 자리에서 가장 가까운 곳
  room.foodSpot = (me) => {
    const lx = Math.max(-TW / 2 + 0.3, Math.min(TW / 2 - 0.3, me.x - room.ox));
    const lz = Math.max(-TD / 2 + 0.3, Math.min(TD / 2 - 0.3, me.z - room.oz));
    return { x: room.wx(lx), y: 0.76, z: room.wz(lz) };
  };
  return room;
}

// ---------- 4. 기숙사 3인실 (송도2학사) ----------
// 사진 기준: 오른쪽 벽 = 2층 침대 + 흰 3칸 옷장 + 책상 1개, 왼쪽 벽 = 수납장 위 1인 침대 + 책상 2개(큰 칸막이 선반),
// 현관 맞은편 벽 가운데에 창문. 책상에는 크림색 플라스틱 의자.
function buildDormRoom(scene) {
  const W = 6.0, D = 8.4, H = 2.6;
  const room = makeRoom(scene, 3, W, D, H, {
    id: 'R4', name: '기숙사 3인실', where: '송도2학사', exitTo: '406', camMax: 7,
    floorMat: std('#c9a272', { map: plankTex('#c9a272', 'rgba(90,60,25,0.2)', 6, true), roughness: 0.6 }),
    wall: '#d9d6d0', ceil: '#f7f6f2',
  });
  const g = room.g;
  const hD = D / 2, hW = W / 2;
  const wood = std('#e3cfae', { roughness: 0.6 });         // 밝은 원목 무늬
  const white = std('#f3f1ec', { roughness: 0.5 });
  const top = std('#f7f6f2', { roughness: 0.4 });           // 흰 책상 상판
  const silver = std('#c3c7cc', { metalness: 0.7, roughness: 0.3 });

  // 현관: 타일, 민트색 문, 신발, 왼쪽 화장실 문
  const tile = new THREE.Mesh(new THREE.PlaneGeometry(3.0, 0.9), std('#dcd7cb'));
  tile.rotation.x = -Math.PI / 2; tile.position.set(0, 0.005, -hD + 0.45); g.add(tile);
  wallPlane(g, 1.0, 2.1, 0, 1.05, -hD + 0.02, 0, std('#a8dcd4', { roughness: 0.3 })); // 안쪽에서만 보이는 문 (카메라를 가리지 않게)
  box(g, 0.04, 0.04, 0.16, 0.35, 1.0, -hD + 0.1, std('#888c90', { metalness: 0.7 }), false);
  for (const x of [-0.18, 0.02]) box(g, 0.1, 0.06, 0.26, x, 0.03, -hD + 0.6, std('#d9cdb6'), false);
  // 현관 앞 양옆에 침대와 같은 폭(BW)의 공간: 왼쪽 = 화장실(내부 없음), 오른쪽 = 거울이 있는 작은 공간
  // 두 공간의 안쪽 벽은 침대 안쪽 라인(x = ±(hW - BW))에 맞춘다
  const EZ0 = -hD, EZ1 = -1.75, EZC = (EZ0 + EZ1) / 2, ED = EZ1 - EZ0; // 현관 쪽 구간 (침대 앞까지)
  const IX = hW - 1.5;                                                   // 침대 안쪽 라인 |x|
  const partMat = std('#dcd8d1');
  // 왼쪽: 화장실 덩어리 + 침대 안쪽 라인 벽에 난 문
  box(g, hW - IX, H - 0.01, ED, -(hW + IX) / 2, (H - 0.01) / 2, EZC, partMat, false);
  addCol(room, -(hW + IX) / 2, EZC, (hW - IX) / 2, ED / 2);
  const DZ = EZC + 0.15;
  wallPlane(g, 0.85, 2.05, -IX + 0.01, 1.025, DZ, Math.PI / 2, std('#d8c3a1', { roughness: 0.6 }));
  for (const dz of [-0.47, 0.47]) box(g, 0.05, 2.15, 0.07, -IX + 0.02, 1.075, DZ + dz, wood, false);
  box(g, 0.05, 0.07, 1.01, -IX + 0.02, 2.12, DZ, wood, false);
  box(g, 0.06, 0.03, 0.14, -IX + 0.06, 1.0, DZ + 0.3, silver, false);
  const wcTex = canvasTex(128, 128, (c, w, h) => {
    c.fillStyle = '#f4f2ec'; c.fillRect(0, 0, w, h);
    c.fillStyle = '#4a5a6a'; c.font = 'bold 44px "Malgun Gothic",sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText('WC', 64, 66);
  });
  wallPlane(g, 0.18, 0.18, -IX + 0.02, 1.6, DZ, Math.PI / 2, new THREE.MeshBasicMaterial({ map: wcTex }));
  // 오른쪽: 침대 안쪽 라인 벽에 문틀만 있는 입구 → 안쪽(방 바깥 벽)에 상반신 거울
  const OZ = EZC + 0.15, OW = 0.9;                        // 입구 중심·폭
  const segs = [[EZ0, OZ - OW / 2], [OZ + OW / 2, EZ1]];
  for (const [z0, z1] of segs) {
    box(g, 0.1, H - 0.01, z1 - z0, IX, (H - 0.01) / 2, (z0 + z1) / 2, partMat, false);
    addCol(room, IX, (z0 + z1) / 2, 0.06, (z1 - z0) / 2);
  }
  box(g, 0.1, H - 2.12, OW, IX, (H + 2.1) / 2, OZ, partMat, false);   // 입구 위 벽
  for (const dz of [-OW / 2, OW / 2]) box(g, 0.14, 2.12, 0.05, IX, 1.06, OZ + dz, wood, false);
  box(g, 0.14, 0.05, OW + 0.05, IX, 2.12, OZ, wood, false);
  box(g, hW - IX, H - 0.01, 0.1, (hW + IX) / 2, (H - 0.01) / 2, EZ1 - 0.05, partMat, false); // 침대 쪽 뒷벽
  addCol(room, (hW + IX) / 2, EZ1 - 0.05, (hW - IX) / 2, 0.06);
  // 거울: 공간에 들어와서 오른쪽 벽(침대 쪽 뒷벽)에, 벽 폭을 가득 채우는 가로로 긴 상반신 거울
  const MX0 = IX + 0.05, MX1 = hW, MW = MX1 - MX0, MXC = (MX0 + MX1) / 2, MZ = EZ1 - 0.105;
  const mirror = new Reflector(new THREE.PlaneGeometry(MW, 0.8), { textureWidth: 1024, textureHeight: 576, color: 0xc4ccd0, clipBias: 0.003 });
  mirror.position.set(MXC, 1.5, MZ); mirror.rotation.y = Math.PI;      // 공간 안쪽(-z, 현관 쪽)을 바라봄
  g.add(mirror);
  for (const dy of [-0.415, 0.415]) box(g, MW, 0.03, 0.02, MXC, 1.5 + dy, MZ - 0.005, white, false);
  box(g, MW, 0.025, 0.12, MXC, 1.03, MZ - 0.06, wood, false);           // 거울 아래 긴 선반
  const nookLight = new THREE.Mesh(new THREE.CircleGeometry(0.12, 16), glow('#fffaf0'));
  nookLight.rotation.x = Math.PI / 2; nookLight.position.set((hW + IX) / 2, H - 0.01, EZC); g.add(nookLight);

  // 매트리스 (육각 누빔 무늬)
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
  const BZ0 = -1.7, BZ1 = 0.3, BZC = (BZ0 + BZ1) / 2, BL = BZ1 - BZ0;
  const BW = 1.5; // 침대 폭: 두 명이 나란히 앉거나 누울 수 있게
  const bedAt = (x, y) => {
    box(g, BW, 0.18, BL, x, y - 0.2, BZC, wood);                  // 원목 프레임
    box(g, BW - 0.05, 0.16, BL - 0.05, x, y - 0.08, BZC, mattress);
  };
  // 침대마다 두 자리: 통로 쪽 모서리에 나란히 앉고, 매트리스 양쪽 반에 나란히 눕는다
  const bedSeats = (xBed, side, y, name) => { // side: 침대가 붙은 벽 쪽 부호
    const xa = xBed - side * (BW / 2 + 0.05), ry = -side * Math.PI / 2;
    [[BZC + 0.45, xBed - side * 0.35, '①'], [BZC - 0.45, xBed + side * 0.35, '②']].forEach(([z, lx, n]) =>
      addSeat(room, xa, z, ry, y, { bed: `${name} ${n}`, lie: { x: lx, z: BZC, y: y + 0.02, ry: Math.PI } }));
  };
  const ladder = (x, yTop, z) => {
    for (const dz of [-0.2, 0.2]) box(g, 0.035, yTop + 0.4, 0.035, x, (yTop + 0.4) / 2, z + dz, silver, false);
    for (let y = 0.3; y < yTop; y += 0.3) box(g, 0.03, 0.03, 0.4, x, y, z, silver, false);
  };
  const rails = (x, y, side) => { // 위 침대 난간 (사다리 쪽은 비움)
    box(g, 0.035, 0.035, BL - 0.6, x + side * (BW / 2 - 0.02), y + 0.35, BZC + 0.3, silver, false);
    for (const z of [BZ0 + 0.6, BZ1 - 0.05]) box(g, 0.035, 0.38, 0.035, x + side * (BW / 2 - 0.02), y + 0.17, z, silver, false);
  };

  // ── 오른쪽 벽: 2층 침대 (사다리는 현관 쪽 끝) ──
  const RX = hW - BW / 2;
  box(g, BW, 2.0, 0.05, RX, 1.0, BZ1 + 0.02, wood);                   // 옷장 쪽 원목 끝판
  for (const z of [BZ0]) for (const sx of [-1, 1]) box(g, 0.05, 1.95, 0.05, RX + sx * (BW / 2 - 0.02), 0.975, z, silver, false);
  bedAt(RX, 0.45); bedAt(RX, 1.62);
  rails(RX, 1.62, -1);
  ladder(RX - BW / 2, 1.62, BZ0 + 0.3);
  addCol(room, RX, BZC, BW / 2, BL / 2);
  bedSeats(RX, 1, 0.45, '아래 침대');
  bedSeats(RX, 1, 1.62, '위 침대');

  // 흰 3칸 옷장 (원목 받침, 작은 사각 손잡이)
  const WZ0 = BZ1 + 0.05, WZ1 = WZ0 + 1.5;
  box(g, 0.6, 2.2, 1.5, hW - 0.3, 1.15, (WZ0 + WZ1) / 2, white);
  box(g, 0.6, 0.1, 1.5, hW - 0.3, 0.05, (WZ0 + WZ1) / 2, wood);
  for (let k = 0; k < 3; k++) {
    const z = WZ0 + 0.25 + k * 0.5;
    if (k) box(g, 0.005, 2.1, 0.006, hW - 0.601, 1.15, WZ0 + k * 0.5, std('#d9d6cf'), false);
    box(g, 0.02, 0.07, 0.07, hW - 0.61, 1.25, z, std('#d0d0d0'), false);
  }
  addCol(room, hW - 0.3, (WZ0 + WZ1) / 2, 0.3, 0.75);

  // 책상 + 칸막이 선반 + 선반 아래 조명 (sideX: 벽 쪽 부호, z0~z1 구간, cols: 위 선반 칸 수)
  const deskUnit = (side, z0, z1, cols) => {
    const wx = side * (hW - 0.3), len = z1 - z0, zc = (z0 + z1) / 2;
    box(g, 0.6, 0.04, len, wx, 0.74, zc, top);
    for (const z of [z0 + 0.02, z1 - 0.02]) box(g, 0.6, 0.74, 0.03, wx, 0.37, z, wood, false);
    box(g, 0.03, 0.74, len, side * (hW - 0.02), 0.37, zc, wood, false);
    box(g, 0.03, 1.3, len, side * (hW - 0.03), 1.42, zc, wood, false);          // 뒤판
    box(g, 0.32, 0.03, len, side * (hW - 0.17), 1.38, zc, white, false);         // 아래 선반(흰색)
    const lamp = box(g, 0.04, 0.02, len * 0.6, side * (hW - 0.2), 1.36, zc, glow('#fffbe8'), false);
    lamp.castShadow = false;
    for (const y of [1.72, 2.05]) box(g, 0.32, 0.03, len, side * (hW - 0.17), y, zc, wood, false);
    for (let k = 0; k <= cols; k++) box(g, 0.32, 0.67, 0.03, side * (hW - 0.17), 1.72, z0 + (len * k) / cols, wood, false);
    addCol(room, wx, zc, 0.3, len / 2);
  };
  deskUnit(1, WZ1 + 0.03, WZ1 + 1.45, 2);

  // ── 왼쪽 벽: 수납장 위 1인 침대 (사다리는 현관 쪽 끝) ──
  const LX = -hW + BW / 2;
  box(g, BW, 1.25, BL - 0.55, LX, 0.625, BZC - 0.27, white);
  for (let i = 0; i < 3; i++) {
    const y = 0.25 + i * 0.4;
    box(g, 0.01, 0.34, BL - 0.65, LX + BW / 2 + 0.005, y, BZC - 0.27, std('#f8f7f3'), false);
    box(g, 0.03, 0.04, 0.14, LX + BW / 2 + 0.02, y + 0.1, BZC - 0.27, silver, false);
  }
  box(g, BW, 1.25, 0.53, LX, 0.625, BZ1 - 0.27, wood);                        // 끝쪽 원목 수납
  box(g, BW, 1.9, 0.05, LX, 0.95, BZ1 + 0.02, wood);                           // 책상 쪽 원목 끝판
  bedAt(LX, 1.45);
  rails(LX, 1.45, 1);
  ladder(LX + BW / 2, 1.45, BZ0 + 0.3);
  addCol(room, LX, BZC, BW / 2, BL / 2);
  bedSeats(LX, -1, 1.45, '1인 침대');

  // 책상 2개 나란히 + 4칸 선반
  deskUnit(-1, BZ1 + 0.05, BZ1 + 2.85, 4);
  box(g, 0.6, 0.74, 0.03, -hW + 0.3, 0.37, BZ1 + 1.45, wood, false);          // 가운데 칸막이

  // 크림색 플라스틱 의자 3개 (책상을 바라봄)
  const shell = std('#e8e3d3', { roughness: 0.45 }), seatPad = std('#2d3036'), legM = std('#b5b9be', { metalness: 0.6 });
  const chairs = [
    { x: hW - 1.05, z: WZ1 + 0.74, ry: Math.PI / 2 },
    { x: -hW + 1.05, z: BZ1 + 0.75, ry: -Math.PI / 2 },
    { x: -hW + 1.05, z: BZ1 + 2.15, ry: -Math.PI / 2 },
  ];
  for (const c of chairs) {
    const cg = new THREE.Group();
    cg.position.set(c.x, 0, c.z); cg.rotation.y = c.ry; g.add(cg);
    box(cg, 0.46, 0.05, 0.44, 0, 0.46, 0, seatPad);
    const back = box(cg, 0.46, 0.42, 0.04, 0, 0.75, -0.23, shell);
    back.rotation.x = -0.12;
    for (const [lx, lz] of [[-0.2, -0.18], [0.2, -0.18], [-0.2, 0.18], [0.2, 0.18]]) box(cg, 0.025, 0.45, 0.025, lx, 0.225, lz, legM, false);
    addSeat(room, c.x, c.z, c.ry, 0.48);
  }

  // 현관 맞은편 벽 가운데 창문 (짙은 회색 3분할 창틀) + 롤블라인드 상자, 천장 에어컨·원형등
  const winTex = canvasTex(256, 200, (c, w, h) => {
    const grd = c.createLinearGradient(0, 0, 0, h);
    grd.addColorStop(0, '#9fc3e0'); grd.addColorStop(1, '#d8e7f2');
    c.fillStyle = grd; c.fillRect(0, 0, w, h);
    c.fillStyle = '#7a8a96'; c.fillRect(0, h * 0.72, w, h * 0.28);          // 건너편 건물
    c.fillStyle = '#4a4f55';
    c.fillRect(0, 0, w, 8); c.fillRect(0, h - 8, w, 8); c.fillRect(0, 0, 8, h); c.fillRect(w - 8, 0, 8, h);
    c.fillRect(w / 3 - 4, 0, 8, h); c.fillRect((2 * w) / 3 - 4, 0, 8, h);
  });
  wallPlane(g, 1.9, 1.5, 0, 1.6, hD - 0.02, Math.PI, new THREE.MeshBasicMaterial({ map: winTex }));
  box(g, 2.0, 0.12, 0.12, 0, 2.43, hD - 0.08, std('#eeeeec'), false);
  box(g, 0.9, 0.06, 0.6, 0, H - 0.03, hD - 1.1, std('#eaeaea'), false);
  const cl = new THREE.Mesh(new THREE.CircleGeometry(0.25, 24), glow('#fffaf0'));
  cl.rotation.x = Math.PI / 2; cl.position.set(0, H - 0.01, -0.4); g.add(cl);

  room.spawn = { x: room.wx(0), z: room.wz(-2.7), yaw: Math.PI };
  return room;
}

export function buildInteriors(scene) {
  const rooms = [buildChickenStairs(scene), buildLectureRoom(scene), buildSeminarRoom(scene), buildDormRoom(scene), buildAkaraka(scene)];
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
      for (const r of rooms) if (r.heightFn && Math.abs(x - r.ox) < r.w / 2 && Math.abs(z - r.oz) < r.d / 2) h = Math.max(h, r.heightFn(x, z));
      return h;
    },
    update(dt, now) {
      for (const r of rooms) r.updateNpcs?.(dt, now);
    },
  };
}
