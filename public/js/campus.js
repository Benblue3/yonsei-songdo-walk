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
  { id: '303', name: '풋살장', x: 322, y: 492, w: 28, d: 44, kind: 'court', color: '#4f8f4a', zone: 3 },
  { id: '304', name: '지혜관A', x: 250, y: 440, w: 45, d: 28, h: 10, style: 'vfin', color: '#f2f0ea', zone: 3, rooftop: true },
  { id: '305', name: '송도학사A', x: 160, y: 468, w: 72, d: 22, h: 30, style: 'brick', color: '#a5563b', zone: 3 },
  { id: '306', name: '송도학사B', x: 228, y: 508, w: 70, d: 22, h: 27, style: 'brick', color: '#a5563b', zone: 3 },
  { id: '307', name: '송도학사C', x: 262, y: 574, w: 70, d: 22, h: 30, style: 'brick', color: '#a5563b', zone: 3 },
  // 4구역
  { id: '401', name: '진리관A', x: 575, y: 333, w: 70, d: 50, h: 22, style: 'panel', color: '#ecedec', zone: 4 },
  { id: '402', name: '진리관B', x: 666, y: 374, w: 85, d: 52, h: 22, style: 'panel', color: '#e2e3e0', zone: 4 },
  // 송도2학사: 위성지도·안내도 기준으로 가운데 정원을 둘러싼 배치
  // F(북쪽 긴 동 + 북서쪽 꺾인 날개), E(남쪽 나란한 동), G(동쪽 세로 동), D(북동쪽 연결 동)
  { id: '405', name: '송도학사D', x: 808, y: 308, w: 50, d: 26, h: 30, style: 'brick', color: '#9d5037', zone: 4 },
  { id: '406', name: '송도학사E', x: 748, y: 320, w: 132, d: 22, h: 50, style: 'brick', color: '#9d5037', zone: 4 },
  { id: '407', name: '송도학사F', x: 735, y: 250, w: 150, d: 24, h: 45, style: 'brick', color: '#9d5037', zone: 4 },
  { id: '407W', name: '', x: 657, y: 238, w: 22, d: 48, h: 45, style: 'brick', color: '#9d5037', zone: 4, wing: true },
  { id: '408', name: '송도학사G', x: 844, y: 352, w: 22, d: 104, h: 40, a: 13, style: 'brick', color: '#9d5037', zone: 4 },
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
// 중앙 보행축(서문 → 도서관 광장). 위성지도처럼 가운데에 네모난 잔디밭이 한 줄로 놓인다.
export const AXIS = { x1: 168, y1: 172, x2: 572, y2: 425, w: 64 };
export const PATHS = [
  seg(AXIS.x1, AXIS.y1, AXIS.x2, AXIS.y2, AXIS.w),
  seg(650, 488, 805, 585, 24),          // 도서관 뒤 → 동쪽
  seg(805, 585, 885, 612, 14),          // → 동문
  cross(357, 357, 120, 12),             // 자유관B·A 사이
  cross(505, 300, 150, 14),             // 테니스장·진리관A 쪽
  seg(612, 380, 705, 285, 14),          // 진리관A·B 사이 → 2학사
  seg(530, 430, 318, 708, 16),          // 광장 → 농구장 → 정문
  seg(262, 296, 150, 430, 12),          // 축 → 1학사
  seg(270, 545, 720, 800, 12, 'road'),  // 남쪽 차도
  seg(690, 520, 615, 640, 12),          // 잔디광장 → 진리관D
  seg(250, 640, 318, 708, 12, 'road'),
  seg(330, 150, 700, 172, 10, 'road'),  // 북쪽 순환도로
  // 건물 사이 연결 보도 (위성지도의 포장 구간)
  seg(575, 333, 666, 374, 16),          // 진리관A → 진리관B
  seg(478, 440, 548, 520, 16),          // 종합관 → 진리관C
  seg(548, 520, 645, 596, 16),          // 진리관C → 진리관D
  seg(645, 596, 730, 620, 14),          // 진리관D → 바이젠관
  seg(607, 455, 548, 520, 18),          // 도서관 → 진리관C
  seg(396, 390, 478, 440, 14),          // 자유관A → 종합관
  seg(318, 325, 250, 440, 10),          // 자유관B → 지혜관A
  seg(250, 440, 228, 508, 10),          // 지혜관A → 1학사
  seg(322, 492, 410, 548, 12),          // 풋살장 → 농구장
  seg(410, 548, 488, 600, 12),          // 농구장 → 채플
  seg(488, 600, 520, 655, 10),          // 채플 → 지혜관B
  seg(520, 655, 488, 738, 10),          // 지혜관B → 실험주택
  seg(432, 700, 488, 738, 10),          // 파워플랜트 → 실험주택
  seg(666, 374, 730, 340, 14),          // 진리관B → 2학사E
  seg(686, 251, 797, 319, 10),          // 2학사 E·F 사이 안뜰 길
  seg(666, 374, 780, 445, 12),          // 진리관B → 축구장
  seg(780, 445, 868, 452, 10),          // 축구장 → 지혜관C
];
// 포장 광장: 도서관 둘레 + 건물 사이 중앙 광장 (그 외 건물은 둘레에 보도를 깐다)
export const PLAZAS = [
  { x: 607, y: 455, w: 104, d: 96 },
  { x: 590, y: 400, w: 150, d: 46 },   // 진리관A·B와 도서관 사이
  { x: 520, y: 470, w: 70, d: 70 },    // 종합관·진리관C·도서관 사이
];
// 도서관 동남쪽 큰 잔디광장
const BIG_LAWN = { x: 700, y: 530, w: 95, d: 80 };

export const SPAWN = (() => {
  // 보행축 끝, 도서관 광장 가장자리에서 가운데 잔디밭 옆으로 비켜 선다
  const a = toW(AXIS.x1, AXIS.y1), b = toW(AXIS.x2, AXIS.y2);
  const len = Math.hypot(b.x - a.x, b.z - a.z), ux = (b.x - a.x) / len, uz = (b.z - a.z) / len;
  const p = { x: a.x + ux * (len - 24) - uz * 14, z: a.z + uz * (len - 24) + ux * 14 };
  return { x: p.x, z: p.z, yaw: Math.atan2(p.x, p.z) }; // 도서관을 바라보게
})();

// 도서관(원점) 로컬 좌표 → 월드 (도서관은 캠퍼스 격자 32° 기울기). 팡세 안 NPC 위치용
const libLocal = (lx, lz) => {
  const a = (32 * Math.PI) / 180;
  return { x: lx * Math.cos(a) - lz * Math.sin(a), z: lx * Math.sin(a) + lz * Math.cos(a) };
};
// NPC: 응통나무 (종합관·언기도·진리관C 사이), 열공하는 학생 (팡세, 의자 뒤 구석)
// y: 서 있는 바닥 높이, approach: 바로가기로 갈 때 서는 자리
export const NPCS = [
  {
    id: 'eungtong', name: '응통나무', where: '종합관 앞 광장', ...toW(544, 474), scale: 1.5,
    look: { longHair: true, skirt: true, guitar: true, cloth: '#e7d9c4', skirtColor: '#5b6f8f' },
    lines: [
      '안녕하세요 저는 응용통계학과에요!',
      '밴드 합주가 있어서...',
      '죄송해요... 먼저 갈게요...',
      '아, 키요? 다들 물어보시더라고요...',
      '기타 가방이 좀 무겁네요...',
      '통계 과제가 아직 남았는데...',
    ],
  },
  {
    id: 'yeolgong', name: '열공하는 학생', where: '팡세 (언기도 4층)', ...libLocal(-27.3, 12.9), y: 12, scale: 1, approach: libLocal(-29.6, 10.4),
    // 청순한 스타일: 긴 생머리, 흰 블라우스, 긴 베이지 치마, 품에 안은 책
    look: { longHair: true, skirt: true, longSkirt: true, books: true, cloth: '#f8f6f1', skirtColor: '#d9c9b5' },
    lines: [
      '이쯤되면 우유 배달이 올텐데...',
      '오늘도 열심히 공부해야징',
      '벌써 기말고사네ㅠㅠ',
      '언기도 5층 자리 남았으려나...',
      '열람실 마감이 12시니까 아직 괜찮아!',
    ],
  },
];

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
  const heights = [];       // 올라설 수 있는 면 (옥상·4층 바닥): OBB + top
  let pensee = null;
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
  buildAxisLawns(scene, blockers, benches, colliders, month);

  // 건물 / 시설
  for (const b of BUILDINGS) {
    const ang = b.a ?? A;
    const c = toW(b.x, b.y);
    const g = new THREE.Group();
    g.position.set(c.x, 0, c.z);
    g.rotation.y = -rad(ang);
    scene.add(g);
    blockers.push(makeOBB(c.x, c.z, b.w / 2 + 7, b.d / 2 + 7, ang));
    let labelY = 3;
    if (!b.kind) flat(g, b.w + 14, b.d + 14, '#cfc8ba', 0.042); // 건물 둘레 보도

    if (b.kind === 'track') {
      const oval = (rx, rz, color, y) => {
        const m = new THREE.Mesh(new THREE.CircleGeometry(1, 64), new THREE.MeshStandardMaterial({ color, roughness: 1 }));
        m.scale.set(rx, rz, 1); m.rotation.x = -Math.PI / 2; m.position.y = y; m.receiveShadow = true;
        g.add(m);
      };
      oval(b.w / 2, b.d / 2, '#b5533e', 0.03);
      oval(b.w / 2 - 11, b.d / 2 - 11, '#3f8a4a', 0.05);
      lineRect(g, b.w * 0.55, b.d * 0.6, 0.07);
      lineRect(g, 0.2, b.d * 0.6, 0.07);
      for (const s of [-1, 1]) { // 축구 골대 (경기장 양 끝, 가운데를 바라봄)
        const gx = s * b.w * 0.275;
        g.add(soccerGoal(gx, s));
        for (const z of [-3.66, 3.66]) { const p = local2world(c, ang, gx, z); colliders.push(makeOBB(p.x, p.z, 0.12, 0.12, ang)); }
      }
    } else if (b.id === '205') {
      buildTennis(g, b, c, ang, colliders);
    } else if (b.id === '303') {
      buildFutsal(g, b, c, ang, colliders);
    } else if (b.id === '507') {
      buildBasketball(g, b, c, ang, colliders);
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
      } else if (b.rooftop) {
        buildRooftop(g, b, c, ang, colliders, heights, benches);
      } else {
        const par = new THREE.Mesh(new THREE.BoxGeometry(b.w + 0.4, 1, b.d + 0.4), new THREE.MeshStandardMaterial({ color: shade(b.color, -0.08) }));
        par.position.y = b.h + 0.2;
        g.add(par);
      }
      if (b.id === '506') addSteeple(g, b);
      if (b.id === '101') { LIB_XRAY.push(side, roof); pensee = addLibraryDetails(g, b, colliders, c, ang, benches, heights); }
      const bo = makeOBB(c.x, c.z, b.w / 2, b.d / 2, ang);
      if (b.rooftop) bo.maxY = b.h - 0.5;              // 옥상 위에서는 건물 벽에 막히지 않음
      if (b.id === '101') bo.maxY = PENSEE_FLOOR - 1;  // 4층 팡세 안에서는 건물 벽에 막히지 않음
      colliders.push(bo);
      labelY = b.h + 5;
    }
    if (b.wing) continue; // 같은 건물의 날개는 라벨·바로가기 없음
    labels.push({ id: b.id, name: `${b.id} ${b.name}`, pos: new THREE.Vector3(c.x, labelY, c.z), zone: b.zone });
    targets.push({ id: b.id, name: b.name, zone: b.zone, x: c.x, z: c.z, ang, hw: b.w / 2, hd: b.d / 2, flat: !!b.kind });
    if (b.rooftop) targets.push({ id: b.id + 'R', name: `${b.name} 옥상`, zone: b.zone, x: c.x, z: c.z, ang, roofY: b.h, flat: true });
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

  for (const n of NPCS) colliders.push({ x: n.x, z: n.z, hw: 0.5, hd: 0.5, c: 1, s: 0, ...(n.y ? { minY: n.y - 1 } : {}) });

  // 벤치 (길가) → 가로등 → 나무
  const fields = BUILDINGS.filter((b) => b.kind).map((b) => { const c = toW(b.x, b.y); return makeOBB(c.x, c.z, b.w / 2 + 1, b.d / 2 + 1, b.a ?? A); });
  buildPathBenches(blockers, colliders.concat(fields), benches);
  buildBenchMeshes(scene, benches, colliders);
  // 벤치·그네 하나에 두 자리: 좌판 가운데에서 양옆으로 나눈다
  for (const b of [...benches]) {
    if (b.pod) continue; // 팡세 의자는 1인용
    const half = b.swing ? 0.42 : 0.45;
    const ox = Math.cos(b.ry) * half, oz = -Math.sin(b.ry) * half;
    benches.push({ ...b, x: b.x + ox, z: b.z + oz });
    b.x -= ox; b.z -= oz;
  }
  const lamps = buildLamps(scene, colliders.concat(fields));
  buildTrees(scene, blockers, month, colliders, benches);

  return {
    colliders,
    labels,
    benches,
    targets,
    heights,
    pensee,
    heightAt(x, z) {
      let h = 0;
      for (const o of heights) if (o.top > h && insideOBB(o, x, z)) h = o.top;
      return h;
    },
    // 팡세 의자에 앉으면 언기도 외벽(루버·유리 박스·틀·벽면)을 반투명하게
    setLibraryXray(on) {
      for (const m of LIB_XRAY) {
        if (m.userData.base === undefined) m.userData.base = { transparent: m.transparent, opacity: m.opacity, depthWrite: m.depthWrite };
        const b = m.userData.base;
        m.transparent = on || b.transparent;
        m.opacity = on ? Math.min(b.opacity, 0.15) : b.opacity;
        m.depthWrite = on ? false : b.depthWrite;
        m.needsUpdate = true;
      }
    },
    setNight(f) {
      for (const m of nightMats) m.emissiveIntensity = f * 0.9;
      lamps.set(f);
    },
  };
}

// ---------- 경기장 ----------
const lineMat = new THREE.MeshBasicMaterial({ color: '#ffffff' });
function courtLine(g, x1, z1, x2, z2, wd = 0.08, y = 0.075) {
  const len = Math.hypot(x2 - x1, z2 - z1) + wd;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(len, wd), lineMat);
  m.rotation.x = -Math.PI / 2;
  m.rotation.z = -Math.atan2(z2 - z1, x2 - x1);
  m.position.set((x1 + x2) / 2, y, (z1 + z2) / 2);
  g.add(m);
}
function courtArc(g, cx, cz, r, start, length, wd = 0.08, y = 0.075) {
  const m = new THREE.Mesh(new THREE.RingGeometry(r - wd / 2, r + wd / 2, 48, 1, start, length), lineMat);
  m.rotation.x = -Math.PI / 2;
  m.position.set(cx, y, cz);
  g.add(m);
}
function courtRect(g, x1, z1, x2, z2, wd) {
  courtLine(g, x1, z1, x2, z1, wd); courtLine(g, x1, z2, x2, z2, wd);
  courtLine(g, x1, z1, x1, z2, wd); courtLine(g, x2, z1, x2, z2, wd);
}
function netTexture(cell = 8, color = 'rgba(30,30,30,0.9)') {
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d');
  g.strokeStyle = color; g.lineWidth = 1.2;
  for (let i = 0; i <= 64; i += cell) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, 64); g.stroke(); g.beginPath(); g.moveTo(0, i); g.lineTo(64, i); g.stroke(); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}
function chainLinkTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d');
  g.strokeStyle = 'rgba(170,176,182,0.95)'; g.lineWidth = 2;
  for (let i = -64; i <= 128; i += 16) {
    g.beginPath(); g.moveTo(i, 0); g.lineTo(i + 64, 64); g.stroke();
    g.beginPath(); g.moveTo(i + 64, 0); g.lineTo(i, 64); g.stroke();
  }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}
// 벽(로컬 x1,z1→x2,z2)을 콜라이더로 등록
function wallCollider(colliders, c, ang, x1, z1, x2, z2) {
  const p = local2world(c, ang, (x1 + x2) / 2, (z1 + z2) / 2);
  const along = Math.abs(x2 - x1) > Math.abs(z2 - z1);
  const half = Math.hypot(x2 - x1, z2 - z1) / 2;
  colliders.push(makeOBB(p.x, p.z, along ? half : 0.12, along ? 0.12 : half, ang));
}

// 테니스장: 초록 바탕에 파란 코트 3면, 정식 라인, 네트, 파란 방풍막 펜스
function buildTennis(g, b, c, ang, colliders) {
  flat(g, b.w, b.d, '#3f8a55', 0.05);
  const n = 2, gap = b.w / n;
  const netMat = new THREE.MeshBasicMaterial({ map: netTexture(6), transparent: true, side: THREE.DoubleSide, depthWrite: false });
  netMat.map.repeat.set(12, 1);
  const postMat = new THREE.MeshStandardMaterial({ color: '#2b5e3b', metalness: 0.4 });
  for (let i = 0; i < n; i++) {
    const cx = -b.w / 2 + gap * (i + 0.5);
    const cg = new THREE.Group(); cg.position.x = cx; cg.rotation.y = Math.PI / 2; g.add(cg); // 코트 긴 쪽이 로컬 x
    flat(cg, 16.5, 34, '#3d6fb6', 0.06);
    const DW = 10.97 / 2, SW = 8.23 / 2, BL = 23.77 / 2, SL = 6.4;
    courtRect(cg, -DW, -BL, DW, BL, 0.08);
    courtLine(cg, -SW, -BL, -SW, BL); courtLine(cg, SW, -BL, SW, BL);
    courtLine(cg, -SW, -SL, SW, -SL); courtLine(cg, -SW, SL, SW, SL);
    courtLine(cg, 0, -SL, 0, SL);
    courtLine(cg, 0, -BL, 0, -BL + 0.2); courtLine(cg, 0, BL, 0, BL - 0.2);
    // 네트 + 기둥
    const net = new THREE.Mesh(new THREE.PlaneGeometry(12.8, 0.95), netMat);
    net.position.set(0, 0.55, 0);
    cg.add(net);
    const tape = new THREE.Mesh(new THREE.BoxGeometry(12.8, 0.06, 0.03), new THREE.MeshStandardMaterial({ color: '#ffffff' }));
    tape.position.set(0, 1.05, 0); cg.add(tape);
    for (const s of [-1, 1]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 1.07, 8), postMat);
      post.position.set(s * 6.4, 0.53, 0); post.castShadow = true; cg.add(post);
    }
    wallCollider(colliders, c, ang, cx, -6.4, cx, 6.4);
  }
  windscreen(g, b.w, b.d, c, ang, colliders, '#2a62c9');
}
// 파란 방풍막이 붙은 펜스 (출입구 하나)
function windscreen(g, w, d, c, ang, colliders, color) {
  const meshMat = new THREE.MeshBasicMaterial({ map: chainLinkTexture(), transparent: true, side: THREE.DoubleSide, depthWrite: false });
  const screenMat = new THREE.MeshStandardMaterial({ color, side: THREE.DoubleSide, roughness: 0.8 });
  const H = 3.2;
  const wall = (x1, z1, x2, z2) => {
    const len = Math.hypot(x2 - x1, z2 - z1), r = -Math.atan2(z2 - z1, x2 - x1);
    const mt = meshMat.clone(); mt.map = meshMat.map.clone(); mt.map.repeat.set(len / 1.2, H / 1.2); mt.map.needsUpdate = true;
    const fenceMesh = new THREE.Mesh(new THREE.PlaneGeometry(len, H), mt);
    fenceMesh.position.set((x1 + x2) / 2, H / 2, (z1 + z2) / 2); fenceMesh.rotation.y = r;
    const scr = new THREE.Mesh(new THREE.PlaneGeometry(len, 1.4), screenMat);
    scr.position.set((x1 + x2) / 2, 0.75, (z1 + z2) / 2); scr.rotation.y = r;
    g.add(fenceMesh, scr);
    wallCollider(colliders, c, ang, x1, z1, x2, z2);
  };
  wall(-w / 2, -d / 2, w / 2, -d / 2);
  wall(-w / 2, -d / 2, -w / 2, d / 2);
  wall(w / 2, -d / 2, w / 2, d / 2);
  wall(-w / 2, d / 2, -2, d / 2); wall(2, d / 2, w / 2, d / 2); // 출입구
}

// 풋살장: 인조잔디 + 라인 + 골대, 높은 철장 케이지
function buildFutsal(g, b, c, ang, colliders) {
  flat(g, b.w, b.d, '#3e8c46', 0.05);
  const pg = new THREE.Group(); pg.rotation.y = Math.PI / 2; g.add(pg); // 경기장은 긴 쪽이 로컬 z 방향
  const L = 40 / 2, W = 20 / 2;
  courtRect(pg, -L, -W, L, W, 0.1);
  courtLine(pg, 0, -W, 0, W, 0.1);
  courtArc(pg, 0, 0, 3, 0, Math.PI * 2, 0.1);
  for (const s of [-1, 1]) {
    courtArc(pg, s * L, 0, 6, s > 0 ? Math.PI / 2 : -Math.PI / 2, Math.PI, 0.1);
    const goal = new THREE.Group();
    goal.position.set(s * (L + 0.5), 0, 0);
    const white = new THREE.MeshStandardMaterial({ color: '#ffffff' });
    for (const z of [-1.5, 1.5]) { const p = new THREE.Mesh(new THREE.BoxGeometry(0.08, 2, 0.08), white); p.position.set(-s * 0.5, 1, z); goal.add(p); }
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 3.08), white); bar.position.set(-s * 0.5, 2, 0); goal.add(bar);
    const netM = new THREE.MeshBasicMaterial({ map: netTexture(8, 'rgba(240,240,240,0.9)'), transparent: true, side: THREE.DoubleSide, depthWrite: false });
    const back = new THREE.Mesh(new THREE.PlaneGeometry(3, 2), netM); back.position.set(s * 0.5, 1, 0); back.rotation.y = Math.PI / 2;
    goal.add(back);
    pg.add(goal);
  }
  // 철장 케이지: 기둥 + 철망 벽 (높이 5m), 출입문 하나
  const H = 5;
  const meshTex = chainLinkTexture();
  const postMat = new THREE.MeshStandardMaterial({ color: '#7d8389', metalness: 0.6, roughness: 0.4 });
  const wall = (x1, z1, x2, z2) => {
    const len = Math.hypot(x2 - x1, z2 - z1), r = -Math.atan2(z2 - z1, x2 - x1);
    const tex = meshTex.clone(); tex.repeat.set(len / 1.0, H / 1.0); tex.needsUpdate = true;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(len, H), new THREE.MeshBasicMaterial({ map: tex, transparent: true, side: THREE.DoubleSide, depthWrite: false }));
    m.position.set((x1 + x2) / 2, H / 2, (z1 + z2) / 2); m.rotation.y = r;
    g.add(m);
    const n = Math.max(1, Math.round(len / 3));
    for (let i = 0; i <= n; i++) {
      const p = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, H, 6), postMat);
      p.position.set(x1 + ((x2 - x1) * i) / n, H / 2, z1 + ((z2 - z1) * i) / n); p.castShadow = true;
      g.add(p);
    }
    const top = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, len, 6), postMat);
    top.rotation.z = Math.PI / 2; top.rotation.y = r; top.position.set((x1 + x2) / 2, H, (z1 + z2) / 2);
    g.add(top);
    wallCollider(colliders, c, ang, x1, z1, x2, z2);
  };
  const w = b.w / 2, d = b.d / 2;
  wall(-w, -d, w, -d); wall(-w, -d, -w, d); wall(w, -d, w, d);
  wall(-w, d, -1.5, d); wall(1.5, d, w, d);
}

// 농구장: 초록 바탕 + 파란 코트, 정식 라인, 양쪽 골대
function buildBasketball(g, b, c, ang, colliders) {
  flat(g, b.w, b.d, '#4f8a6a', 0.05);
  flat(g, 28, 15, '#6a9fd8', 0.06);
  const L = 14, W = 7.5;
  courtRect(g, -L, -W, L, W, 0.08);
  courtLine(g, 0, -W, 0, W);
  courtArc(g, 0, 0, 1.8, 0, Math.PI * 2);
  const paint = new THREE.MeshBasicMaterial({ color: '#3f78b8' });
  for (const s of [-1, 1]) {
    const bx = s * L;
    const key = new THREE.Mesh(new THREE.PlaneGeometry(5.8, 4.9), paint);
    key.rotation.x = -Math.PI / 2; key.position.set(bx - s * 2.9, 0.07, 0); g.add(key);
    courtRect(g, bx, -2.45, bx - s * 5.8, 2.45, 0.08);
    courtArc(g, bx - s * 5.8, 0, 1.8, s > 0 ? Math.PI / 2 : -Math.PI / 2, Math.PI);
    // 3점 라인: 코너 직선 + 호
    const hx = bx - s * 1.575;
    courtLine(g, bx, -6.6, bx - s * 2.99, -6.6); courtLine(g, bx, 6.6, bx - s * 2.99, 6.6);
    const th = Math.acos(6.6 / 6.75);
    courtArc(g, hx, 0, 6.75, (s > 0 ? Math.PI : 0) - (Math.PI / 2 - th), Math.PI - 2 * th);
    // 골대: 파란 기둥, 흰 백보드, 주황 림, 흰 그물
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.12, 3.6, 10), new THREE.MeshStandardMaterial({ color: '#1f5fbf' }));
    pole.position.set(bx + s * 1.1, 1.8, 0); pole.castShadow = true; g.add(pole);
    const arm = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.1, 0.1), pole.material);
    arm.position.set(bx - s * 0.05, 3.45, 0); g.add(arm);
    const board = new THREE.Mesh(new THREE.BoxGeometry(0.05, 1.05, 1.8), new THREE.MeshStandardMaterial({ color: '#ffffff' }));
    board.position.set(bx - s * 1.2, 3.4, 0); g.add(board);
    const sq = new THREE.Mesh(new THREE.PlaneGeometry(0.59, 0.45), new THREE.MeshBasicMaterial({ color: '#d33', side: THREE.DoubleSide }));
    sq.rotation.y = Math.PI / 2; sq.position.set(bx - s * 1.23, 3.3, 0); g.add(sq);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.23, 0.02, 6, 20), new THREE.MeshStandardMaterial({ color: '#f26a1b' }));
    rim.rotation.x = Math.PI / 2; rim.position.set(hx, 3.05, 0); g.add(rim);
    const net = new THREE.Mesh(new THREE.CylinderGeometry(0.23, 0.15, 0.4, 12, 1, true), new THREE.MeshBasicMaterial({ color: '#ffffff', wireframe: true }));
    net.position.set(hx, 2.83, 0); g.add(net);
    const p = local2world(c, ang, bx + s * 1.1, 0);
    colliders.push(makeOBB(p.x, p.z, 0.15, 0.15, ang));
  }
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
function addLibraryDetails(g, b, colliders, center, ang, benches, heights) {
  // 세로 루버 (4면 둘레, 1.6m 간격)
  const finMat = new THREE.MeshStandardMaterial({ color: '#7b8087', roughness: 0.6, metalness: 0.05 });
  LIB_XRAY.push(finMat);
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
  const boxMat = new THREE.MeshStandardMaterial({ color: '#9fb6c8', roughness: 0.15, metalness: 0.2, transparent: true, opacity: 0.3, depthWrite: false });
  const frameMat = new THREE.MeshStandardMaterial({ color: '#d8dadc', roughness: 0.5 });
  LIB_XRAY.push(boxMat, frameMat);
  const gb = new THREE.Mesh(new THREE.BoxGeometry(3, 16, 22), boxMat);
  gb.position.set(fx0 - 1.6, b.h - 12, 0); // 4층 팡세 눈높이를 가리지 않게 조금 위로
  g.add(gb);
  for (const [y, z, sy, sz] of [[b.h - 3.6, 0, 0.8, 23], [b.h - 20.4, 0, 0.8, 23], [b.h - 12, -11.4, 17.6, 0.8], [b.h - 12, 11.4, 17.6, 0.8]]) {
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

  // 광장 벤치: 선큰 입구 양옆, 광장을 바라보게
  for (const sz of [-30, 30]) for (const sx of [fx - 2, fx - 30]) {
    const p = local2world(center, ang, sx, sz);
    benches.push({ x: p.x, z: p.z, ry: worldYaw(ang, 0, -Math.sign(sz)) });
  }
  return buildPensee(g, b, colliders, center, ang, benches, heights);
}

// 축구 골대 (x: 골라인 위치, s: 골대 뒤쪽 방향 부호)
function soccerGoal(x, s, W = 7.32, H = 2.44, D = 1.8) {
  const goal = new THREE.Group();
  goal.position.x = x;
  const white = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.4 });
  for (const z of [-W / 2, W / 2]) {
    const p = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, H, 8), white);
    p.position.set(0, H / 2, z); p.castShadow = true; goal.add(p);
    const r = new THREE.Mesh(new THREE.BoxGeometry(D, 0.04, 0.04), white);
    r.position.set(s * D / 2, 0.02, z); goal.add(r);
  }
  const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, W, 8), white);
  bar.rotation.x = Math.PI / 2; bar.position.set(0, H, 0); bar.castShadow = true; goal.add(bar);
  const net = (w, h, rep) => {
    const t = netTexture(8, 'rgba(240,240,240,0.85)'); t.repeat.set(rep[0], rep[1]);
    return new THREE.MeshBasicMaterial({ map: t, transparent: true, side: THREE.DoubleSide, depthWrite: false });
  };
  const back = new THREE.Mesh(new THREE.PlaneGeometry(W, H), net(W, H, [W / 0.6, H / 0.6]));
  back.rotation.y = Math.PI / 2; back.position.set(s * D, H / 2, 0); goal.add(back);
  const top = new THREE.Mesh(new THREE.PlaneGeometry(D, W), net(D, W, [D / 0.6, W / 0.6]));
  top.rotation.x = -Math.PI / 2; top.position.set(s * D / 2, H, 0); goal.add(top);
  for (const z of [-W / 2, W / 2]) {
    const side = new THREE.Mesh(new THREE.PlaneGeometry(D, H), net(D, H, [D / 0.6, H / 0.6]));
    side.position.set(s * D / 2, H / 2, z); goal.add(side);
  }
  return goal;
}

// 지혜관A 옥상: 데크, 난간, 계단실, 화분, 벤치 4개 (바로가기로만 올라옴)
function buildRooftop(g, b, c, ang, colliders, heights, benches) {
  const H = b.h, hw = b.w / 2, hd = b.d / 2;
  flat(g, b.w - 0.3, b.d - 0.3, '#a9adaf', H + 0.02);
  const deck = new THREE.Mesh(new THREE.PlaneGeometry(b.w * 0.55, b.d * 0.6), new THREE.MeshStandardMaterial({ color: '#b08b62', roughness: 0.8 }));
  deck.rotation.x = -Math.PI / 2; deck.position.set(-hw * 0.2, H + 0.03, 0); deck.receiveShadow = true; g.add(deck);
  const parMat = new THREE.MeshStandardMaterial({ color: shade(b.color, -0.08) });
  for (const [x, z, sx, sz] of [[0, -hd, b.w + 0.4, 0.25], [0, hd, b.w + 0.4, 0.25], [-hw, 0, 0.25, b.d], [hw, 0, 0.25, b.d]]) {
    const w = new THREE.Mesh(new THREE.BoxGeometry(sx, 1.15, sz), parMat);
    w.position.set(x, H + 0.55, z); w.castShadow = true; g.add(w);
    const p = local2world(c, ang, x, z);
    const o = makeOBB(p.x, p.z, sx / 2, sz / 2, ang); o.minY = H - 0.5;
    colliders.push(o);
  }
  heights.push({ ...makeOBB(c.x, c.z, hw - 0.1, hd - 0.1, ang), top: H });
  // 계단실
  const stair = new THREE.Mesh(new THREE.BoxGeometry(6, 3, 5), new THREE.MeshStandardMaterial({ color: shade(b.color, -0.04) }));
  stair.position.set(hw - 4, H + 1.5, -hd + 3.5); stair.castShadow = true; g.add(stair);
  const door = new THREE.Mesh(new THREE.PlaneGeometry(1, 2.1), new THREE.MeshStandardMaterial({ color: '#6c7378' }));
  door.position.set(hw - 7.01, H + 1.05, -hd + 3.5); door.rotation.y = -Math.PI / 2; g.add(door);
  { const p = local2world(c, ang, hw - 4, -hd + 3.5); const o = makeOBB(p.x, p.z, 3, 2.5, ang); o.minY = H - 0.5; colliders.push(o); }
  // 화분 + 작은 나무
  for (const [x, z] of [[hw - 4, hd - 3], [-hw + 3, hd - 3], [-hw + 3, -hd + 3]]) {
    const pot = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.6, 1.4), new THREE.MeshStandardMaterial({ color: '#8a8e91' }));
    pot.position.set(x, H + 0.3, z); g.add(pot);
    const tree = new THREE.Mesh(new THREE.IcosahedronGeometry(0.8, 1), new THREE.MeshStandardMaterial({ color: '#5e9e48', flatShading: true }));
    tree.position.set(x, H + 1.4, z); tree.castShadow = true; g.add(tree);
    const p = local2world(c, ang, x, z); const o = makeOBB(p.x, p.z, 0.7, 0.7, ang); o.minY = H - 0.5; colliders.push(o);
  }
  // 벤치: 데크 양쪽에서 가운데를 바라봄
  for (const x of [-hw * 0.45, hw * 0.05]) for (const s of [-1, 1]) {
    const p = local2world(c, ang, x, s * (hd - 4));
    benches.push({ x: p.x, z: p.z, y0: H, ry: worldYaw(ang, 0, -s) });
  }
}

// ── 팡세: 언더우드기념도서관 4층 창가의 계란형 사색 소파 ──
// 도서관 건물 안(정면 유리 쪽)에 실제 높이로 지어서, 앉으면 창밖으로 보행축과 서문이 보인다.
const PENSEE_FLOOR = 12;
const LIB_XRAY = []; // 팡세 의자에 앉으면 반투명해지는 언기도 외벽 재질
function makePod(num) {
  const g = new THREE.Group();
  const R = 0.85, CY = 0.95, HOLE = 0.85;
  const white = new THREE.MeshStandardMaterial({ color: '#f4f3ef', roughness: 0.12, metalness: 0.05 });
  const shellGeo = new THREE.SphereGeometry(R, 40, 28, 0, Math.PI * 2, HOLE, Math.PI - HOLE);
  shellGeo.rotateX(Math.PI / 2); // 구멍이 +z(앞)를 향하게
  const shell = new THREE.Mesh(shellGeo, white);
  shell.position.y = CY; shell.castShadow = true; g.add(shell);
  const innerGeo = new THREE.SphereGeometry(R - 0.07, 40, 28, 0, Math.PI * 2, HOLE + 0.04, Math.PI - HOLE - 0.04);
  innerGeo.rotateX(Math.PI / 2);
  const olive = new THREE.MeshStandardMaterial({ color: '#a4a750', roughness: 0.95, side: THREE.BackSide });
  const inner = new THREE.Mesh(innerGeo, olive); inner.position.y = CY; g.add(inner);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(R * Math.sin(HOLE) - 0.03, 0.085, 12, 48), new THREE.MeshStandardMaterial({ color: '#a4a750', roughness: 0.95 }));
  rim.position.set(0, CY, R * Math.cos(HOLE) - 0.02); g.add(rim);
  const leather = new THREE.MeshStandardMaterial({ color: '#5e6165', roughness: 0.45 });
  const seat = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.14, 0.75), leather);
  seat.position.set(0, CY - 0.48, 0.02); g.add(seat);
  for (const s of [-1, 1]) {
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.2, 0.5), leather);
    arm.position.set(s * 0.46, CY - 0.32, -0.02); g.add(arm);
  }
  const back = new THREE.Mesh(new THREE.SphereGeometry(0.42, 20, 14), leather);
  back.scale.set(1, 1, 0.45); back.position.set(0, CY + 0.02, -0.55); g.add(back);
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.3, 0.2, 20), white);
  base.position.y = 0.1; g.add(base);
  // 등 뒤 번호
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const x = c.getContext('2d');
  x.fillStyle = '#55575a'; x.font = '96px Georgia, serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
  x.fillText(String(num), 64, 70);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const label = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.42), new THREE.MeshBasicMaterial({ map: t, transparent: true }));
  label.position.set(0, CY + 0.2, -R - 0.006); label.rotation.y = Math.PI; g.add(label);
  return g;
}
function whiteStool() {
  const g = new THREE.Group();
  const m = new THREE.MeshStandardMaterial({ color: '#f4f3ef', roughness: 0.3 });
  const top = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.04, 0.32), m); top.position.y = 0.46;
  const leg = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.5, 0.3), m); leg.position.set(0.04, 0.23, 0); leg.rotation.z = 0.35;
  const foot = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.03, 0.3), m); foot.position.y = 0.015;
  g.add(top, leg, foot);
  g.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  return g;
}
function buildPensee(g, b, colliders, center, ang, benches, heights) {
  const FL = PENSEE_FLOOR, FH = 4, ZH = 14;
  const X0 = -b.w / 2 + 0.4, X1 = -b.w / 2 + 9; // 정면 유리(X0) ~ 안쪽 벽(X1)
  const mid = (X0 + X1) / 2, len = X1 - X0;
  const carpetTex = (() => {
    const c = document.createElement('canvas'); c.width = c.height = 128;
    const x = c.getContext('2d');
    x.fillStyle = '#8d8792'; x.fillRect(0, 0, 128, 128);
    for (let i = 0; i < 900; i++) { x.fillStyle = `rgba(${Math.random() < 0.5 ? '255,255,255' : '40,30,50'},0.08)`; x.fillRect(Math.random() * 128, Math.random() * 128, 2, 2); }
    x.strokeStyle = 'rgba(60,50,70,0.25)'; for (let i = 0; i <= 128; i += 64) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i, 128); x.stroke(); x.beginPath(); x.moveTo(0, i); x.lineTo(128, i); x.stroke(); }
    const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(len / 2, ZH); t.colorSpace = THREE.SRGBColorSpace;
    return t;
  })();
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(len, ZH * 2), new THREE.MeshStandardMaterial({ map: carpetTex, roughness: 1 }));
  floor.rotation.x = -Math.PI / 2; floor.position.set(mid, FL + 0.01, 0); g.add(floor);
  const ceil = new THREE.Mesh(new THREE.PlaneGeometry(len, ZH * 2), new THREE.MeshStandardMaterial({ color: '#ecebe7' }));
  ceil.rotation.x = Math.PI / 2; ceil.position.set(mid, FL + FH, 0); g.add(ceil);
  const wallMat = new THREE.MeshStandardMaterial({ color: '#e4e2dc' });
  const back = new THREE.Mesh(new THREE.PlaneGeometry(ZH * 2, FH), wallMat);
  back.position.set(X1, FL + FH / 2, 0); back.rotation.y = -Math.PI / 2; g.add(back);
  for (const s of [-1, 1]) {
    const w = new THREE.Mesh(new THREE.PlaneGeometry(len, FH), wallMat);
    w.position.set(mid, FL + FH / 2, s * ZH); w.rotation.y = s > 0 ? Math.PI : 0; g.add(w);
  }
  // 창가: 흰 원기둥 멀리언, 반쯤 내린 롤블라인드, 아주 옅은 유리
  const colMat = new THREE.MeshStandardMaterial({ color: '#eeede9', roughness: 0.4 });
  for (let z = -ZH + 1; z <= ZH - 1; z += 2.2) {
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, FH, 10), colMat);
    col.position.set(X0 + 0.12, FL + FH / 2, z); g.add(col);
  }
  const blind = new THREE.Mesh(new THREE.PlaneGeometry(ZH * 2, 0.9), new THREE.MeshStandardMaterial({ color: '#e9e6df', transparent: true, opacity: 0.92, side: THREE.DoubleSide }));
  blind.position.set(X0 + 0.25, FL + FH - 0.45, 0); blind.rotation.y = Math.PI / 2; g.add(blind);
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(ZH * 2, FH), new THREE.MeshBasicMaterial({ color: '#d8e8f0', transparent: true, opacity: 0.08, side: THREE.DoubleSide, depthWrite: false }));
  glass.position.set(X0, FL + FH / 2, 0); glass.rotation.y = Math.PI / 2; g.add(glass);
  for (let z = -ZH + 3; z < ZH; z += 4) {
    const dl = new THREE.Mesh(new THREE.CircleGeometry(0.14, 16), new THREE.MeshBasicMaterial({ color: '#fff6e0' }));
    dl.rotation.x = Math.PI / 2; dl.position.set(mid + 1.5, FL + FH - 0.01, z); g.add(dl);
  }
  // 바닥 높이 + 벽 (4층에 있을 때만 막음)
  { const p = local2world(center, ang, mid, 0); heights.push({ ...makeOBB(p.x, p.z, len / 2, ZH, ang), top: FL }); }
  for (const [x, z, hx, hz] of [[X0 - 0.05, 0, 0.1, ZH], [X1, 0, 0.12, ZH], [mid, -ZH, len / 2, 0.12], [mid, ZH, len / 2, 0.12]]) {
    const p = local2world(center, ang, x, z); const o = makeOBB(p.x, p.z, hx, hz, ang); o.minY = FL - 1; colliders.push(o);
  }
  // 계란형 의자 5개: 창(서문 쪽 보행축)을 바라봄. 창과 의자 사이에 서서 의자 안쪽을 볼 수 있게 창에서 3.4m 뒤에 둔다
  const POD_X = 3.4;
  const facing = worldYaw(ang, -1, 0);
  [-8, -4, 0, 4, 8].forEach((z, i) => {
    const pod = makePod(i + 1);
    pod.position.set(X0 + POD_X, FL, z); pod.rotation.y = -Math.PI / 2; // 로컬 +z(구멍) → -x(창)
    g.add(pod);
    const p = local2world(center, ang, X0 + POD_X - 0.08, z);
    benches.push({ x: p.x, z: p.z, ry: facing, seatY: FL + 0.54, pod: true, view: true });
    const pc = local2world(center, ang, X0 + POD_X, z);
    const o = makeOBB(pc.x, pc.z, 0.8, 0.8, ang); o.minY = FL - 1; colliders.push(o);
  });
  for (const z of [-6, -2, 2, 6]) {
    const st = whiteStool(); st.position.set(X0 + POD_X - 0.6, FL, z); st.rotation.y = Math.PI / 2; g.add(st);
  }
  const sp = local2world(center, ang, X1 - 2, 0);
  const area = makeOBB(local2world(center, ang, mid, 0).x, local2world(center, ang, mid, 0).z, len / 2, ZH, ang);
  return {
    id: 'PENSEE', name: '팡세', where: '언기도 4층', exitTo: '101', camMax: 6,
    spawn: { x: sp.x, z: sp.z, y: FL, yaw: Math.atan2(-Math.sin(facing), -Math.cos(facing)) },
    contains: (x, y, z) => y > FL - 1.5 && insideOBB(area, x, z, 0.5),
  };
}

// 로컬 방향(dx,dz)을 바라보는 아바타 ry (아바타는 +z가 정면)
function worldYaw(ang, dx, dz) {
  const a = rad(ang), cs = Math.cos(a), sn = Math.sin(a);
  return Math.atan2(dx * cs - dz * sn, dx * sn + dz * cs);
}

// 서문 → 도서관 보행축: 가운데 한 줄로 놓인 네모난 잔디밭 + 양옆 벤치.
// 도서관에서 두 번째 자리는 잔디밭 대신 흔들의자 꽃밭 정원(흰 울타리).
function buildAxisLawns(scene, blockers, benches, colliders, month) {
  const a = toW(AXIS.x1, AXIS.y1), b = toW(AXIS.x2, AXIS.y2);
  const len = Math.hypot(b.x - a.x, b.z - a.z);
  const ux = (b.x - a.x) / len, uz = (b.z - a.z) / len;
  const nx = -uz, nz = ux;
  const ang = (Math.atan2(uz, ux) * 180) / Math.PI;
  const SIZE = 16, STEP = 46;
  const lawnMat = new THREE.MeshStandardMaterial({ color: shade(seasonGrass(month), 0.05), roughness: 1 });
  const curbMat = new THREE.MeshStandardMaterial({ color: '#e3ded3', roughness: 0.8 });
  const lawnGeo = new THREE.PlaneGeometry(SIZE, SIZE); lawnGeo.rotateX(-Math.PI / 2);
  const trees = [];
  let k = 0;
  for (let t = len - 44; t >= 24; t -= STEP, k++) {
    const cx = a.x + ux * t, cz = a.z + uz * t;
    if (k === 1) {
      buildSwingGarden(scene, { x: cx, z: cz }, ang, benches, colliders, blockers);
    } else {
      const g = new THREE.Group();
      g.position.set(cx, 0, cz);
      g.rotation.y = -rad(ang);
      const lawn = new THREE.Mesh(lawnGeo, lawnMat);
      lawn.position.y = 0.1; lawn.receiveShadow = true;
      const edge = new THREE.Mesh(new THREE.BoxGeometry(SIZE + 0.6, 0.12, SIZE + 0.6), curbMat);
      edge.position.y = 0.03;
      g.add(edge, lawn);
      scene.add(g);
      // 잔디밭 양옆 벤치 (잔디밭을 바라봄)
      for (const s of [-1, 1]) {
        const bo = SIZE / 2 + 1.6;
        benches.push({ x: cx + nx * bo * s, z: cz + nz * bo * s, ry: Math.atan2(-nx * s, -nz * s) });
      }
    }
  }
  // 보행축 양쪽 가로수 열
  for (let t = 14; t < len - 10; t += 11) for (const s of [-1, 1]) trees.push([a.x + ux * t + nx * 22 * s, a.z + uz * t + nz * 22 * s, 1]);
  blockers.push({ axisLawns: true, trees });
}

// 언기도 앞 흔들의자 정원: 흰 울타리, 줄무늬 꽃밭, 가운데 길 끝의 나무 그네 정자
function buildSwingGarden(scene, c, ang, benches, colliders, blockers) {
  const L = 30, W = 22; // 축 방향 길이, 폭
  const g = new THREE.Group();
  g.position.set(c.x, 0, c.z);
  g.rotation.y = -rad(ang);
  scene.add(g);
  blockers.push(makeOBB(c.x, c.z, L / 2 + 1, W / 2 + 1, ang));

  flat(g, L, W, '#cbbd9c', 0.06);                     // 자갈 바닥
  flat(g, L, 3, '#ddd3bb', 0.065);                    // 가운데 길
  // 줄무늬 꽃밭 (길 양쪽, 길과 나란한 색 띠)
  const bands = ['#e0414f', '#e86fb0', '#9b6fd6', '#f08a2c', '#f5c93a'];
  const soil = new THREE.MeshStandardMaterial({ color: '#5b4632', roughness: 1 });
  const per = [];
  for (const s of [-1, 1]) {
    const bed = new THREE.Mesh(new THREE.BoxGeometry(L - 3, 0.25, 7.6), soil);
    bed.position.set(0, 0.12, s * 6.1);
    g.add(bed);
    for (let x = -L / 2 + 2; x <= L / 2 - 2; x += 0.55) for (let z = 2.6; z <= 9.6; z += 0.55) {
      const band = Math.floor(((z - 2.4) / 7.4) * bands.length);
      per.push([x + (Math.random() - 0.5) * 0.2, s * z, bands[Math.min(bands.length - 1, band)]]);
    }
    const p = local2world(c, ang, 0, s * 6.1);
    colliders.push(makeOBB(p.x, p.z, (L - 3) / 2, 3.8, ang));
  }
  const flowers = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.15, 0), new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.8 }), per.length);
  const m4 = new THREE.Matrix4(), col = new THREE.Color();
  per.forEach(([x, z, cc], i) => {
    flowers.setMatrixAt(i, m4.makeTranslation(x, 0.38 + Math.random() * 0.08, z));
    flowers.setColorAt(i, col.set(cc));
  });
  g.add(flowers);

  // 흰 울타리 (양 끝 가운데는 출입구)
  const white = new THREE.MeshStandardMaterial({ color: '#f6f4ef', roughness: 0.6 });
  const pickets = [];
  const edge = (x1, z1, x2, z2) => {
    const n = Math.max(1, Math.round(Math.hypot(x2 - x1, z2 - z1) / 0.35));
    for (let i = 0; i <= n; i++) pickets.push([x1 + ((x2 - x1) * i) / n, z1 + ((z2 - z1) * i) / n]);
    const len = Math.hypot(x2 - x1, z2 - z1);
    for (const y of [0.35, 0.75]) {
      const r = new THREE.Mesh(new THREE.BoxGeometry(len, 0.07, 0.05), white);
      r.position.set((x1 + x2) / 2, y, (z1 + z2) / 2);
      r.rotation.y = -Math.atan2(z2 - z1, x2 - x1);
      g.add(r);
    }
    const p = local2world(c, ang, (x1 + x2) / 2, (z1 + z2) / 2);
    const along = Math.abs(x2 - x1) > Math.abs(z2 - z1);
    colliders.push(makeOBB(p.x, p.z, along ? len / 2 : 0.1, along ? 0.1 : len / 2, ang));
  };
  edge(-L / 2, -W / 2, L / 2, -W / 2);
  edge(-L / 2, W / 2, L / 2, W / 2);
  for (const x of [-L / 2, L / 2]) { edge(x, -W / 2, x, -1.6); edge(x, 1.6, x, W / 2); }
  const pk = new THREE.InstancedMesh(new THREE.BoxGeometry(0.08, 0.95, 0.04), white, pickets.length);
  pickets.forEach(([x, z], i) => pk.setMatrixAt(i, m4.makeTranslation(x, 0.47, z)));
  g.add(pk);

  // 나무 그네 정자 (가운데 길 위, 도서관 쪽을 바라봄)
  const wood = new THREE.MeshStandardMaterial({ color: '#7a4a2a', roughness: 0.8 });
  const roofMat = new THREE.MeshStandardMaterial({ color: '#5e3a22', roughness: 0.8 });
  const PX = 1.3, PZ = 1.5;
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.18, 2.6, 0.18), wood);
    post.position.set(sx * PX, 1.3, sz * PZ); post.castShadow = true;
    g.add(post);
    const p = local2world(c, ang, sx * PX, sz * PZ);
    colliders.push(makeOBB(p.x, p.z, 0.12, 0.12, ang));
  }
  for (const sx of [-1, 1]) {
    const beam = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.16, PZ * 2 + 0.4), wood);
    beam.position.set(sx * PX, 2.62, 0); g.add(beam);
  }
  const cross = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.12, PZ * 2 + 0.4), wood);
  cross.position.set(0, 2.62, 0); g.add(cross);
  for (const s of [-1, 1]) { // 박공 지붕
    const r = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.08, PZ * 2 + 0.9), roofMat);
    r.position.set(s * 0.78, 3.0, 0); r.rotation.z = s * -0.45; r.castShadow = true;
    g.add(r);
  }
  const seat = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.08, 1.7), wood);
  seat.position.set(0, 0.5, 0); seat.castShadow = true;
  const back = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.55, 1.7), wood);
  back.position.set(-0.27, 0.8, 0);
  g.add(seat, back);
  const chainMat = new THREE.MeshStandardMaterial({ color: '#9a9a9a', metalness: 0.6, roughness: 0.4 });
  for (const sz of [-0.8, 0.8]) {
    const ch = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 2.1, 4), chainMat);
    ch.position.set(0, 1.58, sz); g.add(ch);
  }
  benches.push({ ...local2world(c, ang, 0.03, 0), ry: worldYaw(ang, 1, 0), seatY: 0.54, swing: true });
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
  const list = benches.filter((b) => !b.swing && !b.pod);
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
    b.seatY = (b.y0 || 0) + 0.49;
    q.setFromAxisAngle(up, b.ry);
    seats.setMatrixAt(i, m.compose(p.set(b.x, b.y0 || 0, b.z), q, one));
    backs.setMatrixAt(i, m);
    const cs = Math.cos(b.ry), sn = Math.sin(b.ry);
    for (const [k, lx] of [[0, -0.85], [1, 0.85]]) legs.setMatrixAt(i * 2 + k, m.compose(p.set(b.x + lx * cs, b.y0 || 0, b.z - lx * sn), q, one));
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
  // 보행축 양쪽 가로수 열
  const ax = blockers.find((o) => o.axisLawns);
  if (ax) for (const t of ax.trees) if (!boxes.some((o) => insideOBB(o, t[0], t[1], 1))) pts.push(t);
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
