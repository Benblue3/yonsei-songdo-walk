// 캠퍼스 배치 데이터 + 3D 생성
// 좌표는 네이버 위성지도 스크린샷(922x860px) 기준 픽셀 좌표. 1px ≈ 1m (운동장 트랙 크기로 검증).
// 원점은 언더우드기념도서관 중심. 이미지 y(아래) = 월드 +z(남쪽), 이미지 x = 월드 +x(동쪽).
import * as THREE from 'three';

export const ORIGIN = { x: 607, y: 455 };
const A = 32; // 캠퍼스 격자 기울기(도)
const toW = (px, py) => ({ x: px - ORIGIN.x, z: py - ORIGIN.y });

// style: louver | band | panel | vfin | brick | glass   (외벽 표현)
// kind:  track | court | soccer | baseball               (평면 시설)
// 색은 나무위키 건물 사진 기준
export const BUILDINGS = [
  // 1구역
  { id: '101', name: '언더우드기념도서관', x: 607, y: 455, w: 70, d: 62, h: 36, style: 'louver', color: '#80858c', zone: 1 },
  // 2구역
  { id: '203', name: '운동장', x: 552, y: 108, w: 185, d: 110, a: 24, kind: 'track', zone: 2 },
  { id: '205', name: '테니스장', x: 425, y: 200, w: 80, d: 40, kind: 'court', color: '#3f7f8a', zone: 2 },
  // 3구역
  { id: '301', name: '자유관B', x: 318, y: 325, w: 85, d: 66, h: 26, style: 'band', color: '#eef0ee', zone: 3 },
  { id: '302', name: '자유관A', x: 396, y: 390, w: 80, d: 62, h: 26, style: 'band', color: '#f1f2ef', zone: 3 },
  { id: '303', name: '풋살장', x: 322, y: 492, w: 44, d: 28, kind: 'court', color: '#4f8f4a', zone: 3 },
  { id: '304', name: '지혜관A', x: 250, y: 440, w: 45, d: 28, h: 10, style: 'vfin', color: '#f2f0ea', zone: 3 },
  { id: '305', name: '송도학사A', x: 160, y: 468, w: 72, d: 22, h: 30, style: 'brick', color: '#a5563b', zone: 3 },
  { id: '306', name: '송도학사B', x: 228, y: 508, w: 70, d: 22, h: 27, style: 'brick', color: '#a5563b', zone: 3 },
  { id: '307', name: '송도학사C', x: 262, y: 574, w: 70, d: 22, h: 30, style: 'brick', color: '#a5563b', zone: 3 },
  // 4구역
  { id: '401', name: '진리관A', x: 575, y: 333, w: 70, d: 50, h: 22, style: 'panel', color: '#ecedec', zone: 4 },
  { id: '402', name: '진리관B', x: 666, y: 374, w: 85, d: 52, h: 22, style: 'panel', color: '#e2e3e0', zone: 4 },
  { id: '405', name: '송도학사D', x: 705, y: 232, w: 118, d: 24, h: 40, style: 'brick', color: '#9d5037', zone: 4 },
  { id: '406', name: '송도학사E', x: 735, y: 302, w: 92, d: 22, h: 50, style: 'brick', color: '#9d5037', zone: 4 },
  { id: '407', name: '송도학사F', x: 796, y: 338, w: 52, d: 22, h: 50, style: 'brick', color: '#9d5037', zone: 4 },
  { id: '408', name: '송도학사G', x: 850, y: 355, w: 18, d: 100, h: 40, a: 4, style: 'brick', color: '#9d5037', zone: 4 },
  { id: '413', name: '지혜관C', x: 868, y: 452, w: 30, d: 20, h: 8, style: 'brick', color: '#8a4a35', zone: 4 },
  { id: '414', name: '야구장', x: 835, y: 705, w: 115, d: 115, kind: 'baseball', zone: 4 },
  { id: '415', name: '축구장', x: 780, y: 445, w: 95, d: 60, kind: 'soccer', zone: 4 },
  // 5구역
  { id: '501', name: '종합관', x: 478, y: 440, w: 55, d: 45, h: 20, style: 'panel', color: '#e8eaea', zone: 5 },
  { id: '502', name: '진리관C', x: 548, y: 520, w: 80, d: 38, h: 20, style: 'vfin', color: '#ddd9d0', zone: 5 },
  { id: '503', name: '진리관D (약학대학)', x: 645, y: 596, w: 70, d: 40, h: 20, style: 'vfin', color: '#dcd8cf', zone: 5 },
  { id: '504', name: '에스엘바이젠산학협력관', x: 730, y: 620, w: 50, d: 44, h: 22, style: 'vfin', color: '#e0ddd6', zone: 5 },
  { id: '505', name: '지혜관B', x: 520, y: 655, w: 36, d: 22, h: 9, style: 'glass', color: '#9fb7c6', roof: '#34373c', zone: 5 },
  { id: '506', name: '크리스틴채플', x: 488, y: 600, w: 45, d: 20, h: 11, style: 'glass', color: '#a9b9c4', zone: 5 },
  { id: '507', name: '농구장', x: 410, y: 548, w: 30, d: 18, kind: 'court', color: '#4f86b0', zone: 5 },
  { id: '508', name: '국제캠퍼스기념관', x: 348, y: 635, w: 34, d: 25, h: 20, style: 'glass', color: '#5b8fc4', zone: 5 },
  { id: '509', name: '파워플랜트', x: 432, y: 700, w: 55, d: 35, h: 15, style: 'brick', color: '#8e4b38', zone: 5 },
  { id: '510', name: '저에너지 친환경 실험주택', x: 488, y: 738, w: 25, d: 18, h: 8, style: 'brick', color: '#8b4a3a', zone: 5 },
  { id: '511', name: '포스코그린빌딩', x: 565, y: 805, w: 45, d: 30, h: 18, style: 'glass', color: '#5f93c7', zone: 5 },
];

// 0구역: 정문·서문·동문·연돌
export const GATES = [
  { id: '001', name: '정문', x: 318, y: 708 },
  { id: '002', name: '서문', x: 168, y: 172 },
  { id: '003', name: '동문', x: 885, y: 612 },
];
const YEONDOL = { x: 200, y: 200, id: 'YD', name: '연돌 (YONSEI UNIVERSITY)' };

// 길: 폭(px), 종류 pave=보도, road=차도
const seg = (x1, y1, x2, y2, w, t = 'pave') => ({ x1, y1, x2, y2, w, t });
const cross = (cx, cy, len, w) => {
  const r = ((A + 90) * Math.PI) / 180;
  const dx = (Math.cos(r) * len) / 2, dy = (Math.sin(r) * len) / 2;
  return seg(cx - dx, cy - dy, cx + dx, cy + dy, w);
};
// 중앙 보행축(서문 → 도서관 광장). 네모난 잔디밭이 두 줄로 놓인다.
export const AXIS = { x1: 168, y1: 172, x2: 548, y2: 410, w: 56 };
export const PATHS = [
  seg(AXIS.x1, AXIS.y1, AXIS.x2, AXIS.y2, AXIS.w),
  seg(650, 488, 805, 585, 24),          // 도서관 뒤 → 동쪽
  seg(805, 585, 885, 612, 14),          // → 동문
  cross(357, 357, 120, 10),             // 자유관B·A 사이
  cross(505, 300, 150, 12),             // 테니스장·진리관A 쪽
  seg(612, 380, 705, 285, 12),          // 진리관A·B 사이 → 2학사
  seg(530, 430, 318, 708, 14),          // 광장 → 농구장 → 정문
  seg(262, 296, 150, 430, 10),          // 축 → 1학사
  seg(270, 545, 720, 800, 12, 'road'),  // 남쪽 차도
  seg(690, 520, 615, 640, 12),          // 잔디광장 → 진리관D
  seg(250, 640, 318, 708, 12, 'road'),
];
// 포장 광장: 도서관 앞 광장 + 도서관 둘레
export const PLAZAS = [
  { x: 548, y: 418, w: 90, d: 80 },
  { x: 607, y: 455, w: 104, d: 96 },
];
// 도서관 동남쪽 큰 잔디광장
const BIG_LAWN = { x: 700, y: 530, w: 95, d: 80 };

export const SPAWN = (() => {
  const p = toW(528, 398);
  return { x: p.x, z: p.z, yaw: Math.atan2(p.x, p.z) }; // 도서관을 바라보게
})();

// ---------- 유틸 ----------
const rad = (deg) => (deg * Math.PI) / 180;

function makeOBB(cx, cz, hw, hd, angDeg) {
  const a = rad(angDeg);
  return { x: cx, z: cz, hw, hd, c: Math.cos(a), s: Math.sin(a) };
}
export function insideOBB(o, x, z, margin = 0) {
  const dx = x - o.x, dz = z - o.z;
  const lx = dx * o.c + dz * o.s, lz = -dx * o.s + dz * o.c;
  return Math.abs(lx) < o.hw + margin && Math.abs(lz) < o.hd + margin;
}
// 원(반지름 r)을 OBB 밖으로 밀어낸다. 수정된 {x,z} 반환
export function pushOut(o, x, z, r) {
  const dx = x - o.x, dz = z - o.z;
  let lx = dx * o.c + dz * o.s, lz = -dx * o.s + dz * o.c;
  const px = o.hw + r - Math.abs(lx), pz = o.hd + r - Math.abs(lz);
  if (px <= 0 || pz <= 0) return null;
  if (px < pz) lx = Math.sign(lx || 1) * (o.hw + r);
  else lz = Math.sign(lz || 1) * (o.hd + r);
  return { x: o.x + lx * o.c - lz * o.s, z: o.z + lx * o.s + lz * o.c };
}
// 로컬(lx,lz) → 월드 (각도 ang, 중심 c)
const local2world = (c, ang, lx, lz) => {
  const a = rad(ang), cs = Math.cos(a), sn = Math.sin(a);
  return { x: c.x + lx * cs - lz * sn, z: c.z + lx * sn + lz * cs };
};

function flat(group, w, d, color, y = 0.02) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshStandardMaterial({ color, roughness: 0.95 }));
  m.rotation.x = -Math.PI / 2;
  m.position.y = y;
  m.receiveShadow = true;
  group.add(m);
  return m;
}
function lineRect(group, w, d, y = 0.06, color = 0xffffff) {
  const l = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.PlaneGeometry(w, d)), new THREE.LineBasicMaterial({ color }));
  l.rotation.x = -Math.PI / 2;
  l.position.y = y;
  group.add(l);
}

// 외벽 텍스처(128px = 16m × 16m, 4층) + 야간 조명용 emissive 텍스처
function facade(style, base) {
  const S = 128;
  const c = document.createElement('canvas'); c.width = c.height = S;
  const e = document.createElement('canvas'); e.width = e.height = S;
  const g = c.getContext('2d'), l = e.getContext('2d');
  g.fillStyle = base; g.fillRect(0, 0, S, S);
  l.fillStyle = '#000'; l.fillRect(0, 0, S, S);
  const win = (x, y, w, h, color = '#3b4856', litP = 0.4) => {
    g.fillStyle = color; g.fillRect(x, y, w, h);
    if (Math.random() < litP) { l.fillStyle = Math.random() < 0.8 ? '#ffd79a' : '#d8ecff'; l.fillRect(x, y, w, h); }
  };
  const R = 4, rh = S / R; // 층 높이 32px = 4m
  if (style === 'band') {            // 자유관: 가로 띠창
    for (let r = 0; r < R; r++) for (let k = 0; k < 4; k++) win(k * 32, r * rh + 12, 31, 12, '#4a5a68');
  } else if (style === 'panel') {    // 진리관A·B, 종합관: 흰 패널에 불규칙한 작은 창
    for (let r = 0; r < R; r++) for (let k = 0; k < 8; k++) {
      if (Math.random() < 0.35) continue;
      win(k * 16 + 4, r * rh + 8 + (Math.random() < 0.5 ? 0 : 6), 8, 12);
    }
    g.strokeStyle = 'rgba(0,0,0,0.06)';
    for (let x = 0; x <= S; x += 16) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, S); g.stroke(); }
  } else if (style === 'vfin') {     // 진리관C·D, 바이젠관, 지혜관A: 세로로 긴 창 + 기둥
    for (let r = 0; r < R; r++) for (let k = 0; k < 8; k++) win(k * 16 + 5, r * rh + 4, 6, 25, '#45525f', 0.35);
    g.fillStyle = 'rgba(255,255,255,0.35)';
    for (let k = 0; k < 8; k++) g.fillRect(k * 16, 0, 3, S);
  } else if (style === 'brick') {    // 송도학사 등: 붉은 벽돌 + 네모 창
    for (let y = 0; y < S; y += 4) {
      g.fillStyle = `rgba(0,0,0,${0.04 + Math.random() * 0.06})`; g.fillRect(0, y, S, 1);
      for (let x = (y / 4) % 2 ? 0 : 4; x < S; x += 8) { g.fillStyle = `rgba(255,220,200,${Math.random() * 0.08})`; g.fillRect(x, y + 1, 7, 3); }
    }
    for (let r = 0; r < 5; r++) for (let k = 0; k < 6; k++) win(k * 21 + 6, r * 25.6 + 7, 10, 12, '#2f3842', 0.5);
  } else if (style === 'glass') {    // 유리 커튼월
    g.fillStyle = 'rgba(20,40,60,0.25)'; g.fillRect(0, 0, S, S);
    for (let r = 0; r < R; r++) for (let k = 0; k < 4; k++) win(k * 32 + 2, r * rh + 2, 28, 28, 'rgba(30,60,90,0.35)', 0.55);
    g.fillStyle = '#cfd6dc';
    for (let x = 0; x < S; x += 32) g.fillRect(x, 0, 2, S);
    for (let y = 0; y < S; y += rh) g.fillRect(0, y, S, 2);
  } else if (style === 'louver') {   // 도서관: 어두운 유리 + 촘촘한 세로 루버
    for (let r = 0; r < R; r++) for (let k = 0; k < 4; k++) win(k * 32, r * rh + 3, 32, 26, '#566270', 0.55);
    g.fillStyle = '#8a8f95';
    for (let x = 0; x < S; x += 6) g.fillRect(x, 0, 2, S);
  }
  const map = new THREE.CanvasTexture(c), em = new THREE.CanvasTexture(e);
  map.colorSpace = THREE.SRGBColorSpace; em.colorSpace = THREE.SRGBColorSpace;
  for (const t of [map, em]) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; }
  return { map, em };
}

// BoxGeometry의 면별 UV를 실제 크기에 맞춰 늘린다 (텍스처 1장 = 16m)
function scaledBox(w, h, d) {
  const geo = new THREE.BoxGeometry(w, h, d);
  const uv = geo.attributes.uv;
  const faceW = [d, d, w, w, w, w], faceH = [h, h, d, d, h, h]; // px, nx, py, ny, pz, nz
  for (let f = 0; f < 6; f++) for (let i = 0; i < 4; i++) {
    const k = f * 4 + i;
    uv.setXY(k, uv.getX(k) * faceW[f] / 16, uv.getY(k) * faceH[f] / 16);
  }
  return geo;
}

function textTexture(text, opts = {}) {
  const c = document.createElement('canvas');
  c.width = opts.w || 512; c.height = opts.h || 128;
  const g = c.getContext('2d');
  g.fillStyle = opts.bg || '#5c5a55'; g.fillRect(0, 0, c.width, c.height);
  g.fillStyle = opts.fg || '#f3f0ea';
  g.font = `bold ${opts.size || 56}px "Pretendard","Malgun Gothic",sans-serif`;
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(text, c.width / 2, c.height / 2);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// ---------- 생성 ----------
export function buildCampus(scene) {
  const colliders = [];
  const labels = [];
  const nightMats = [];     // 밤에 창문 불을 켤 재질
  const blockers = [];      // 나무/벤치 배치 시 피할 영역
  const benches = [];       // {x,z,ry} 앉는 위치
  const targets = [];       // 바로가기 목록 {id,name,zone,x,z,ang,hw,hd}
  const month = new Date().getMonth() + 1;

  // 바닥 잔디
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(1600, 1600), new THREE.MeshStandardMaterial({ color: seasonGrass(month), roughness: 1 }));
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  scene.add(ground);

  // 길
  const paveMat = new THREE.MeshStandardMaterial({ color: '#cbc4b5', roughness: 0.9 });
  const roadMat = new THREE.MeshStandardMaterial({ color: '#56585c', roughness: 0.9 });
  for (const p of PATHS) {
    const a = toW(p.x1, p.y1), b = toW(p.x2, p.y2);
    const len = Math.hypot(b.x - a.x, b.z - a.z);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(len, p.w), p.t === 'road' ? roadMat : paveMat);
    m.rotation.x = -Math.PI / 2;
    m.rotation.z = -Math.atan2(b.z - a.z, b.x - a.x);
    m.position.set((a.x + b.x) / 2, p.t === 'road' ? 0.03 : 0.04, (a.z + b.z) / 2);
    m.receiveShadow = true;
    scene.add(m);
  }
  for (const pl of PLAZAS) {
    const c = toW(pl.x, pl.y);
    const g = new THREE.Group();
    g.position.set(c.x, 0, c.z);
    g.rotation.y = -rad(A);
    flat(g, pl.w, pl.d, '#d3ccbd', 0.045);
    scene.add(g);
    blockers.push(makeOBB(c.x, c.z, pl.w / 2, pl.d / 2, A));
  }
  {
    const c = toW(BIG_LAWN.x, BIG_LAWN.y);
    const g = new THREE.Group();
    g.position.set(c.x, 0, c.z); g.rotation.y = -rad(A);
    flat(g, BIG_LAWN.w, BIG_LAWN.d, '#6f9a52', 0.05);
    scene.add(g);
  }
  buildAxisLawns(scene, blockers, benches, month);

  // 건물 / 시설
  for (const b of BUILDINGS) {
    const ang = b.a ?? A;
    const c = toW(b.x, b.y);
    const g = new THREE.Group();
    g.position.set(c.x, 0, c.z);
    g.rotation.y = -rad(ang);
    scene.add(g);
    blockers.push(makeOBB(c.x, c.z, b.w / 2 + 3, b.d / 2 + 3, ang));
    let labelY = 3;

    if (b.kind === 'track') {
      const oval = (rx, rz, color, y) => {
        const m = new THREE.Mesh(new THREE.CircleGeometry(1, 64), new THREE.MeshStandardMaterial({ color, roughness: 1 }));
        m.scale.set(rx, rz, 1); m.rotation.x = -Math.PI / 2; m.position.y = y; m.receiveShadow = true;
        g.add(m);
      };
      oval(b.w / 2, b.d / 2, '#b5533e', 0.03);
      oval(b.w / 2 - 11, b.d / 2 - 11, '#3f8a4a', 0.05);
      lineRect(g, b.w * 0.55, b.d * 0.6, 0.07);
    } else if (b.kind === 'court') {
      flat(g, b.w, b.d, b.color, 0.05);
      lineRect(g, b.w - 3, b.d - 3);
      fence(g, b.w, b.d);
    } else if (b.kind === 'soccer') {
      flat(g, b.w, b.d, '#4a8c45', 0.05);
      lineRect(g, b.w - 4, b.d - 4);
      lineRect(g, 0.2, b.d - 4);
    } else if (b.kind === 'baseball') {
      flat(g, b.w, b.d, '#4f8d48', 0.05);
      const dia = new THREE.Mesh(new THREE.PlaneGeometry(b.w * 0.45, b.w * 0.45), new THREE.MeshStandardMaterial({ color: '#b98a5a' }));
      dia.rotation.x = -Math.PI / 2; dia.rotation.z = Math.PI / 4; dia.position.set(0, 0.06, b.d * 0.12);
      g.add(dia);
      fence(g, b.w, b.d);
    } else {
      const tex = facade(b.style, b.color);
      const glass = b.style === 'glass' || b.style === 'louver';
      const side = new THREE.MeshStandardMaterial({
        color: '#ffffff', map: tex.map, emissive: '#ffffff', emissiveMap: tex.em, emissiveIntensity: 0,
        roughness: glass ? 0.35 : 0.85, metalness: 0.02,
      });
      const roof = new THREE.MeshStandardMaterial({ color: b.roof || '#8f9296', roughness: 0.95 });
      nightMats.push(side);
      const mesh = new THREE.Mesh(scaledBox(b.w, b.h, b.d), [side, side, roof, roof, side, side]);
      mesh.position.y = b.h / 2;
      mesh.castShadow = mesh.receiveShadow = true;
      g.add(mesh);
      if (b.roof) { // 지혜관B: 어두운 지붕이 튀어나옴
        const slab = new THREE.Mesh(new THREE.BoxGeometry(b.w + 6, 0.8, b.d + 6), roof);
        slab.position.y = b.h + 0.4; slab.castShadow = true;
        g.add(slab);
      } else {
        const par = new THREE.Mesh(new THREE.BoxGeometry(b.w + 0.4, 1, b.d + 0.4), new THREE.MeshStandardMaterial({ color: shade(b.color, -0.08) }));
        par.position.y = b.h + 0.2;
        g.add(par);
      }
      if (b.id === '506') addSteeple(g, b);
      if (b.id === '101') addLibraryDetails(g, b, colliders, c, ang, benches);
      colliders.push(makeOBB(c.x, c.z, b.w / 2, b.d / 2, ang));
      labelY = b.h + 5;
    }
    labels.push({ id: b.id, name: `${b.id} ${b.name}`, pos: new THREE.Vector3(c.x, labelY, c.z), zone: b.zone });
    targets.push({ id: b.id, name: b.name, zone: b.zone, x: c.x, z: c.z, ang, hw: b.w / 2, hd: b.d / 2, flat: !!b.kind });
  }

  // 0구역: 문 + 연돌
  const stone = new THREE.MeshStandardMaterial({ color: '#8f877a', roughness: 0.9 });
  for (const gt of GATES) {
    const c = toW(gt.x, gt.y);
    const g = new THREE.Group();
    g.position.set(c.x, 0, c.z);
    g.rotation.y = -rad(A + 90);
    for (const s of [-1, 1]) {
      const pil = new THREE.Mesh(new THREE.BoxGeometry(2, 6, 2), stone);
      pil.position.set(s * 11, 3, 0); pil.castShadow = true;
      g.add(pil);
      const p = local2world(c, A + 90, s * 11, 0);
      colliders.push(makeOBB(p.x, p.z, 1, 1, A + 90));
    }
    const signMat = new THREE.MeshStandardMaterial({ map: textTexture(`연세대학교 ${gt.name}`, { w: 1024, h: 96, size: 60, bg: '#2a3f6a' }) });
    const sign = new THREE.Mesh(new THREE.BoxGeometry(24, 1.6, 0.6), [stone, stone, stone, stone, signMat, signMat]);
    sign.position.y = 6.4;
    g.add(sign);
    scene.add(g);
    labels.push({ id: gt.id, name: `${gt.id} ${gt.name}`, pos: new THREE.Vector3(c.x, 9, c.z), zone: 0 });
    targets.push({ id: gt.id, name: gt.name, zone: 0, x: c.x, z: c.z, ang: A + 90, hw: 1, hd: 1, flat: true });
  }
  {
    const c = toW(YEONDOL.x, YEONDOL.y);
    const g = new THREE.Group();
    g.position.set(c.x, 0, c.z);
    g.rotation.y = -rad(A);
    const front = new THREE.MeshStandardMaterial({ map: textTexture('YONSEI UNIVERSITY', { w: 1024, h: 160, size: 92, bg: '#7b766e', fg: '#f6f3ec' }), roughness: 1 });
    const m = new THREE.Mesh(new THREE.BoxGeometry(10, 1.8, 1.4), [stone, stone, stone, stone, front, front]);
    m.position.y = 0.9; m.castShadow = true;
    g.add(m);
    scene.add(g);
    colliders.push(makeOBB(c.x, c.z, 5, 0.7, A));
    labels.push({ id: YEONDOL.id, name: YEONDOL.name, pos: new THREE.Vector3(c.x, 4, c.z), zone: 0 });
    targets.push({ id: YEONDOL.id, name: '연돌', zone: 0, x: c.x, z: c.z, ang: A, hw: 5, hd: 0.7, flat: false });
  }

  // 벤치 (길가) → 가로등 → 나무
  buildPathBenches(blockers, colliders, benches);
  buildBenchMeshes(scene, benches, colliders);
  const lamps = buildLamps(scene, colliders);
  buildTrees(scene, blockers, month, colliders, benches);

  return {
    colliders,
    labels,
    benches,
    targets,
    setNight(f) {
      for (const m of nightMats) m.emissiveIntensity = f * 0.9;
      lamps.set(f);
    },
  };
}

function fence(g, w, d) {
  const mat = new THREE.MeshStandardMaterial({ color: '#2f4a3a', transparent: true, opacity: 0.35 });
  for (const [x, z, sx, sz] of [[0, -d / 2, w, 0.1], [0, d / 2, w, 0.1], [-w / 2, 0, 0.1, d], [w / 2, 0, 0.1, d]]) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(sx, 3, sz), mat);
    m.position.set(x, 1.5, z);
    g.add(m);
  }
}

function addSteeple(g, b) {
  const mat = new THREE.MeshStandardMaterial({ color: '#a8a8a6' });
  for (const s of [-1, 1]) { // 사진 속 회색 석재 기둥
    const p = new THREE.Mesh(new THREE.BoxGeometry(2, b.h + 4, 2.4), mat);
    p.position.set(s * 6, (b.h + 4) / 2, b.d / 2 + 0.6); p.castShadow = true;
    g.add(p);
  }
  const crossMat = new THREE.MeshStandardMaterial({ color: '#c9a45a', emissive: '#c9a45a', emissiveIntensity: 0.2 });
  const v = new THREE.Mesh(new THREE.BoxGeometry(0.3, 3, 0.3), crossMat);
  v.position.set(0, b.h + 2.5, b.d / 2 + 0.6);
  const hz = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.3, 0.3), crossMat);
  hz.position.set(0, b.h + 3, b.d / 2 + 0.6);
  g.add(v, hz);
}

// 도서관: 세로 루버, 정면 유리 박스, Y-플라자 선큰 입구, 흔들의자·꽃밭, 광장 벤치
function addLibraryDetails(g, b, colliders, center, ang, benches) {
  // 세로 루버 (4면 둘레, 1.6m 간격)
  const finMat = new THREE.MeshStandardMaterial({ color: '#7b8087', roughness: 0.6, metalness: 0.05 });
  const finGeo = new THREE.BoxGeometry(0.22, b.h - 2, 0.9);
  const fins = [];
  for (let x = -b.w / 2 + 0.8; x < b.w / 2; x += 1.6) { fins.push([x, -b.d / 2 - 0.45, Math.PI / 2], [x, b.d / 2 + 0.45, Math.PI / 2]); }
  for (let z = -b.d / 2 + 0.8; z < b.d / 2; z += 1.6) { fins.push([-b.w / 2 - 0.45, z, 0], [b.w / 2 + 0.45, z, 0]); }
  const inst = new THREE.InstancedMesh(finGeo, finMat, fins.length);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), one = new THREE.Vector3(1, 1, 1);
  fins.forEach(([x, z, r], i) => inst.setMatrixAt(i, m4.compose(new THREE.Vector3(x, (b.h - 2) / 2 + 2, z), q.setFromAxisAngle(up, r), one)));
  inst.castShadow = true;
  g.add(inst);

  // 정면(-x, 광장 쪽): 루버 앞으로 튀어나온 큰 유리 박스 + 흰 프레임
  const fx0 = -b.w / 2;
  const boxMat = new THREE.MeshStandardMaterial({ color: '#7e9bb3', roughness: 0.15, metalness: 0.5, transparent: true, opacity: 0.85 });
  const frameMat = new THREE.MeshStandardMaterial({ color: '#d8dadc', roughness: 0.5 });
  const gb = new THREE.Mesh(new THREE.BoxGeometry(3, 16, 22), boxMat);
  gb.position.set(fx0 - 1.6, b.h - 14, 0);
  g.add(gb);
  for (const [y, z, sy, sz] of [[b.h - 5.6, 0, 0.8, 23], [b.h - 22.4, 0, 0.8, 23], [b.h - 14, -11.4, 17.6, 0.8], [b.h - 14, 11.4, 17.6, 0.8]]) {
    const f = new THREE.Mesh(new THREE.BoxGeometry(3.4, sy, sz), frameMat);
    f.position.set(fx0 - 1.6, y, z);
    g.add(f);
  }

  // Y-플라자 선큰 계단 입구
  const fx = fx0 - 14;
  const sunk = new THREE.Mesh(new THREE.PlaneGeometry(12, 26), new THREE.MeshStandardMaterial({ color: '#77736b' }));
  sunk.rotation.x = -Math.PI / 2; sunk.position.set(fx, 0.06, 0);
  g.add(sunk);
  const stepMat = new THREE.MeshStandardMaterial({ color: '#9a958b' });
  for (let i = 0; i < 5; i++) {
    const s = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.05, 24), stepMat);
    s.position.set(fx - 5 + i * 2, 0.08, 0);
    g.add(s);
  }
  const rail = new THREE.MeshStandardMaterial({ color: '#c0c4c8', metalness: 0.6, roughness: 0.4 });
  for (const [x, z, sx, sz] of [[fx, -13, 12, 0.15], [fx, 13, 12, 0.15], [fx + 6, 0, 0.15, 26]]) {
    const r = new THREE.Mesh(new THREE.BoxGeometry(sx, 1.1, sz), rail);
    r.position.set(x, 0.55, z);
    g.add(r);
  }
  { const p = local2world(center, ang, fx, 0); colliders.push(makeOBB(p.x, p.z, 6, 13, ang)); }
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(5, 0.9), new THREE.MeshBasicMaterial({ map: textTexture('Y-PLAZA ↓', { w: 512, h: 96, size: 52, bg: '#1f3a6e' }) }));
  sign.position.set(fx + 6.2, 1.5, 9); sign.rotation.y = -Math.PI / 2;
  g.add(sign);

  // 흔들의자 + 꽃밭 (흰 울타리)
  const frameW = new THREE.MeshStandardMaterial({ color: '#f2efe8' });
  const seatMat = new THREE.MeshStandardMaterial({ color: '#8a5a3c' });
  const palette = ['#ff6f91', '#ffc75f', '#f9f871', '#ff9671', '#d65db1', '#ffffff'];
  for (const [sx, sz] of [[fx - 16, -24], [fx - 16, 24]]) {
    const sw = new THREE.Group();
    sw.position.set(sx, 0, sz);
    for (const dz of [-1.4, 1.4]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.15, 2.6, 0.15), frameW);
      leg.position.set(0, 1.3, dz); sw.add(leg);
    }
    const top = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.15, 3), frameW);
    top.position.y = 2.6; sw.add(top);
    const seat = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.12, 2.2), seatMat);
    seat.position.y = 0.5; seat.castShadow = true; sw.add(seat);
    const back = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.7, 2.2), seatMat);
    back.position.set(0.32, 0.85, 0); sw.add(back);
    g.add(sw);
    const bed = new THREE.Mesh(new THREE.RingGeometry(2.4, 5, 32), new THREE.MeshStandardMaterial({ color: '#5b4632' }));
    bed.rotation.x = -Math.PI / 2; bed.position.set(sx, 0.07, sz);
    g.add(bed);
    const flowers = new THREE.InstancedMesh(new THREE.SphereGeometry(0.22, 6, 5), new THREE.MeshStandardMaterial({ color: '#ffffff' }), 90);
    const col = new THREE.Color();
    for (let i = 0; i < 90; i++) {
      const r = 2.6 + Math.random() * 2.2, t = Math.random() * Math.PI * 2;
      flowers.setMatrixAt(i, m4.makeTranslation(sx + Math.cos(t) * r, 0.3, sz + Math.sin(t) * r));
      flowers.setColorAt(i, col.set(palette[i % palette.length]));
    }
    g.add(flowers);
    const ringFence = new THREE.Mesh(new THREE.TorusGeometry(5.2, 0.05, 4, 40), frameW);
    ringFence.rotation.x = Math.PI / 2; ringFence.position.set(sx, 0.5, sz);
    g.add(ringFence);
    // 흔들의자에도 앉을 수 있다 (등받이가 +x 쪽 → -x 방향을 바라봄)
    const p = local2world(center, ang, sx - 0.05, sz);
    benches.push({ x: p.x, z: p.z, ry: worldYaw(ang, -1, 0), seatY: 0.56, swing: true });
  }

  // 광장 벤치: 선큰 입구 양옆, 광장을 바라보게
  for (const sz of [-30, 30]) for (const sx of [fx - 2, fx - 30]) {
    const p = local2world(center, ang, sx, sz);
    benches.push({ x: p.x, z: p.z, ry: worldYaw(ang, 0, -Math.sign(sz)) });
  }
}

// 로컬 방향(dx,dz)을 바라보는 아바타 ry (아바타는 +z가 정면)
function worldYaw(ang, dx, dz) {
  const a = rad(ang), cs = Math.cos(a), sn = Math.sin(a);
  return Math.atan2(dx * cs - dz * sn, dx * sn + dz * cs);
}

// 서문 → 도서관 보행축의 네모난 잔디밭 (두 줄) + 사이사이 벤치
function buildAxisLawns(scene, blockers, benches, month) {
  const a = toW(AXIS.x1, AXIS.y1), b = toW(AXIS.x2, AXIS.y2);
  const len = Math.hypot(b.x - a.x, b.z - a.z);
  const ux = (b.x - a.x) / len, uz = (b.z - a.z) / len;
  const nx = -uz, nz = ux;
  const ang = (Math.atan2(uz, ux) * 180) / Math.PI;
  const SIZE = 11, OFF = 15, STEP = 26;
  const lawnMat = new THREE.MeshStandardMaterial({ color: shade(seasonGrass(month), 0.05), roughness: 1 });
  const curbMat = new THREE.MeshStandardMaterial({ color: '#e3ded3', roughness: 0.8 });
  const lawnGeo = new THREE.PlaneGeometry(SIZE, SIZE); lawnGeo.rotateX(-Math.PI / 2);
  const curbGeo = new THREE.EdgesGeometry(new THREE.BoxGeometry(SIZE, 0.01, SIZE));
  let i = 0;
  for (let t = 22; t < len - 16; t += STEP, i++) {
    for (const s of [-1, 1]) {
      const x = a.x + ux * t + nx * OFF * s, z = a.z + uz * t + nz * OFF * s;
      const g = new THREE.Group();
      g.position.set(x, 0, z);
      g.rotation.y = -rad(ang);
      const lawn = new THREE.Mesh(lawnGeo, lawnMat);
      lawn.position.y = 0.1; lawn.receiveShadow = true;
      const curb = new THREE.LineSegments(curbGeo, new THREE.LineBasicMaterial({ color: '#f0ece3' }));
      curb.position.y = 0.11;
      const edge = new THREE.Mesh(new THREE.BoxGeometry(SIZE + 0.5, 0.12, SIZE + 0.5), curbMat);
      edge.position.y = 0.03;
      g.add(edge, lawn, curb);
      scene.add(g);
      // 잔디밭 안쪽 가장자리에 벤치(축 중앙을 바라봄) - 하나 걸러 하나
      if (i % 2 === 0) {
        const bo = OFF - SIZE / 2 - 1.1;
        benches.push({ x: a.x + ux * t + nx * bo * s, z: a.z + uz * t + nz * bo * s, ry: Math.atan2(-nx * s, -nz * s) });
      }
    }
  }
  blockers.push({ axisLawns: true, a, ux, uz, nx, nz, len, OFF, SIZE });
}

// 다른 길가 벤치
function buildPathBenches(blockers, colliders, benches) {
  for (const p of PATHS.slice(1)) {
    if (p.t === 'road') continue;
    const a = toW(p.x1, p.y1), b = toW(p.x2, p.y2);
    const len = Math.hypot(b.x - a.x, b.z - a.z);
    const ux = (b.x - a.x) / len, uz = (b.z - a.z) / len;
    const nx = -uz, nz = ux;
    for (let t = 18; t < len - 10; t += 40) {
      const s = (Math.round(t / 40) % 2) ? 1 : -1;
      const off = p.w / 2 + 1.4;
      const x = a.x + ux * t + nx * off * s, z = a.z + uz * t + nz * off * s;
      if (colliders.some((o) => insideOBB(o, x, z, 2))) continue;
      benches.push({ x, z, ry: Math.atan2(-nx * s, -nz * s) });
    }
  }
}

// 벤치 메시 (나무 좌판 + 등받이 + 금속 다리)
function buildBenchMeshes(scene, benches, colliders) {
  const list = benches.filter((b) => !b.swing);
  const wood = new THREE.MeshStandardMaterial({ color: '#9b6a43', roughness: 0.8 });
  const metal = new THREE.MeshStandardMaterial({ color: '#3a3d41', metalness: 0.6, roughness: 0.4 });
  const seatG = new THREE.BoxGeometry(1.9, 0.07, 0.5); seatG.translate(0, 0.45, 0);
  const backG = new THREE.BoxGeometry(1.9, 0.45, 0.06); backG.translate(0, 0.75, -0.25);
  const legG = new THREE.BoxGeometry(0.07, 0.45, 0.5); legG.translate(0, 0.225, 0);
  const seats = new THREE.InstancedMesh(seatG, wood, list.length);
  const backs = new THREE.InstancedMesh(backG, wood, list.length);
  const legs = new THREE.InstancedMesh(legG, metal, list.length * 2);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), one = new THREE.Vector3(1, 1, 1), p = new THREE.Vector3();
  list.forEach((b, i) => {
    b.seatY = 0.49;
    q.setFromAxisAngle(up, b.ry);
    seats.setMatrixAt(i, m.compose(p.set(b.x, 0, b.z), q, one));
    backs.setMatrixAt(i, m);
    const cs = Math.cos(b.ry), sn = Math.sin(b.ry);
    for (const [k, lx] of [[0, -0.85], [1, 0.85]]) legs.setMatrixAt(i * 2 + k, m.compose(p.set(b.x + lx * cs, 0, b.z - lx * sn), q, one));
    colliders.push({ x: b.x, z: b.z, hw: 0.95, hd: 0.3, c: Math.cos(-b.ry), s: Math.sin(-b.ry), bench: true });
  });
  seats.castShadow = backs.castShadow = true;
  scene.add(seats, backs, legs);
}

// 가로등: 길을 따라 양옆에 배치. 밤에 전구와 바닥 빛 웅덩이를 켠다.
function buildLamps(scene, solid) {
  const pts = [];
  const spacing = 24;
  for (const p of PATHS) {
    const a = toW(p.x1, p.y1), b = toW(p.x2, p.y2);
    const len = Math.hypot(b.x - a.x, b.z - a.z);
    const ux = (b.x - a.x) / len, uz = (b.z - a.z) / len;
    const nx = -uz, nz = ux;
    for (let t = spacing / 2; t < len; t += spacing) {
      for (const s of [-1, 1]) {
        const off = p.w / 2 + 0.8;
        const x = a.x + ux * t + nx * off * s, z = a.z + uz * t + nz * off * s;
        if (solid.some((o) => insideOBB(o, x, z, 1))) continue;
        pts.push([x, z]);
      }
    }
  }
  const c0 = toW(548, 418);
  for (let i = 0; i < 8; i++) { const t = (i / 8) * Math.PI * 2; pts.push([c0.x + Math.cos(t) * 40, c0.z + Math.sin(t) * 30]); }

  const n = pts.length;
  const poleMat = new THREE.MeshStandardMaterial({ color: '#3b3f44', metalness: 0.5, roughness: 0.5 });
  const bulbMat = new THREE.MeshStandardMaterial({ color: '#fff6dd', emissive: '#ffd58a', emissiveIntensity: 0 });
  const poles = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.09, 0.12, 5, 6), poleMat, n);
  const bulbs = new THREE.InstancedMesh(new THREE.SphereGeometry(0.35, 10, 8), bulbMat, n);
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d');
  const grd = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  grd.addColorStop(0, 'rgba(255,214,150,1)'); grd.addColorStop(0.5, 'rgba(255,200,130,0.35)'); grd.addColorStop(1, 'rgba(255,190,120,0)');
  g.fillStyle = grd; g.fillRect(0, 0, 128, 128);
  const glowTex = new THREE.CanvasTexture(c);
  const poolMat = new THREE.MeshBasicMaterial({ map: glowTex, color: '#ffc27a', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
  const poolGeo = new THREE.PlaneGeometry(14, 14); poolGeo.rotateX(-Math.PI / 2);
  const pools = new THREE.InstancedMesh(poolGeo, poolMat, n);
  const glowMat = new THREE.SpriteMaterial({ map: glowTex, color: '#ffd08a', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
  const glows = new THREE.Group();
  const m = new THREE.Matrix4();
  pts.forEach(([x, z], i) => {
    poles.setMatrixAt(i, m.makeTranslation(x, 2.5, z));
    bulbs.setMatrixAt(i, m.makeTranslation(x, 5.1, z));
    pools.setMatrixAt(i, m.makeTranslation(x, 0.1 + (i % 7) * 0.002, z));
    const sp = new THREE.Sprite(glowMat); sp.position.set(x, 5.1, z); sp.scale.set(2.6, 2.6, 1);
    glows.add(sp);
  });
  poles.castShadow = true;
  scene.add(poles, bulbs, pools, glows);
  return {
    set(f) {
      bulbMat.emissiveIntensity = f * 2.2;
      poolMat.opacity = f * 0.55;
      glowMat.opacity = f * 0.9;
    },
  };
}

function buildTrees(scene, blockers, month, colliders, benches) {
  const pts = [];
  const onPath = (x, z, margin) => PATHS.some((p) => {
    const a = toW(p.x1, p.y1), b = toW(p.x2, p.y2);
    const vx = b.x - a.x, vz = b.z - a.z, L2 = vx * vx + vz * vz;
    const t = Math.max(0, Math.min(1, ((x - a.x) * vx + (z - a.z) * vz) / L2));
    return Math.hypot(a.x + vx * t - x, a.z + vz * t - z) < p.w / 2 + margin;
  });
  const boxes = blockers.filter((o) => !o.axisLawns);
  const nearBench = (x, z) => benches.some((b) => Math.abs(b.x - x) < 3 && Math.abs(b.z - z) < 3);
  const free = (x, z) => !boxes.some((o) => insideOBB(o, x, z, 2)) && !onPath(x, z, 1.5) && !nearBench(x, z);
  // 보행축 잔디밭 한가운데 나무 (하나 걸러)
  const ax = blockers.find((o) => o.axisLawns);
  if (ax) {
    let i = 0;
    for (let t = 22; t < ax.len - 16; t += 26, i++) {
      if (i % 2) continue;
      for (const s of [-1, 1]) pts.push([ax.a.x + ax.ux * t + ax.nx * ax.OFF * s, ax.a.z + ax.uz * t + ax.nz * ax.OFF * s, 1.1]);
    }
  }
  // 길가 가로수
  for (const p of PATHS) {
    if (p.t === 'road' && Math.random() < 0.3) continue;
    const a = toW(p.x1, p.y1), b = toW(p.x2, p.y2);
    const len = Math.hypot(b.x - a.x, b.z - a.z);
    const ux = (b.x - a.x) / len, uz = (b.z - a.z) / len;
    for (let t = 0; t < len; t += 11) for (const s of [-1, 1]) {
      const off = p.w / 2 + 4;
      const x = a.x + ux * t - uz * off * s, z = a.z + uz * t + ux * off * s;
      if (free(x, z)) pts.push([x, z, 0.9 + Math.random() * 0.4]);
    }
  }
  // 캠퍼스 곳곳
  let tries = 0;
  while (pts.length < 560 && tries++ < 8000) {
    const x = -470 + Math.random() * 760, z = -400 + Math.random() * 760;
    if (free(x, z)) pts.push([x, z, 0.7 + Math.random() * 0.7]);
  }
  const n = pts.length;
  const trunk = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.18, 0.28, 3, 6), new THREE.MeshStandardMaterial({ color: '#6b4f3a' }), n);
  const bare = month === 12 || month <= 2;
  const crownGeo = bare ? new THREE.IcosahedronGeometry(2.2, 0) : new THREE.IcosahedronGeometry(2.6, 1);
  const crownMat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 1, flatShading: true, transparent: bare, opacity: bare ? 0.55 : 1 });
  const crown = new THREE.InstancedMesh(crownGeo, crownMat, n);
  const palette = seasonLeaves(month);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3(), pos = new THREE.Vector3(), col = new THREE.Color(), up = new THREE.Vector3(0, 1, 0);
  pts.forEach(([x, z, s], i) => {
    trunk.setMatrixAt(i, m.compose(pos.set(x, 1.5 * s, z), q.identity(), sc.set(s, s, s)));
    crown.setMatrixAt(i, m.compose(pos.set(x, 4.6 * s, z), q.setFromAxisAngle(up, Math.random() * 6), sc.set(s, s * 1.1, s)));
    crown.setColorAt(i, col.set(palette[i % palette.length]));
    colliders.push({ x, z, hw: 0.3, hd: 0.3, c: 1, s: 0 });
  });
  trunk.castShadow = crown.castShadow = true;
  scene.add(trunk, crown);
}

function seasonGrass(m) {
  if (m === 12 || m <= 2) return '#8d8a63';
  if (m >= 10) return '#7d8f4e';
  if (m <= 4) return '#7fa24f';
  return '#5f9a45';
}
function seasonLeaves(m) {
  if (m === 12 || m <= 2) return ['#7a6650', '#6e5c49', '#857058'];
  if (m <= 4) return ['#f7c6d9', '#a9d37a', '#f2b5cc', '#9fcd6f'];
  if (m >= 10) return ['#d9822b', '#c9502f', '#e8b33e', '#a8692a'];
  return ['#4f8f3f', '#5e9e48', '#447f36', '#6aa852'];
}
function shade(hex, amt) {
  const c = new THREE.Color(hex);
  const hsl = {}; c.getHSL(hsl);
  c.setHSL(hsl.h, hsl.s, Math.max(0, Math.min(1, hsl.l + amt)));
  return c;
}
