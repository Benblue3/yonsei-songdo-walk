// 캠퍼스 배치 데이터 + 3D 생성
// 좌표는 네이버 위성지도 스크린샷(922x860px) 기준 픽셀 좌표. 1px ≈ 1m 로 취급한다.
// 원점은 언더우드기념도서관 중심. 이미지 y(아래) = 월드 +z(남쪽), 이미지 x = 월드 +x(동쪽).
import * as THREE from 'three';

export const ORIGIN = { x: 612, y: 450 };
const A = 33; // 캠퍼스 격자 기울기(도)
const toW = (px, py) => ({ x: px - ORIGIN.x, z: py - ORIGIN.y });

// kind: building(기본) | glass | brick | track | court | soccer | baseball
export const BUILDINGS = [
  // 1구역
  { id: '101', name: '언더우드기념도서관', x: 612, y: 450, w: 95, d: 80, h: 34, color: '#ddd5c4', zone: 1 },
  // 2구역
  { id: '203', name: '운동장', x: 552, y: 108, w: 200, d: 115, a: 30, kind: 'track', zone: 2 },
  { id: '205', name: '테니스장', x: 425, y: 205, w: 120, d: 55, kind: 'court', color: '#3d7a5a', zone: 2 },
  // 3구역
  { id: '301', name: '자유관B', x: 318, y: 328, w: 105, d: 85, h: 27, color: '#cfc6b4', zone: 3 },
  { id: '302', name: '자유관A', x: 398, y: 398, w: 100, d: 80, h: 27, color: '#d8cfbd', zone: 3 },
  { id: '303', name: '풋살장', x: 338, y: 478, w: 55, d: 32, kind: 'court', color: '#4f8f4a', zone: 3 },
  { id: '304', name: '지혜관A', x: 250, y: 440, w: 65, d: 42, h: 16, color: '#c9c0ae', zone: 3 },
  { id: '305', name: '송도학사A', x: 165, y: 468, w: 105, d: 34, h: 40, color: '#e6dfd0', zone: 3 },
  { id: '306', name: '송도학사B', x: 222, y: 515, w: 110, d: 34, h: 30, color: '#e6dfd0', zone: 3 },
  { id: '307', name: '송도학사C', x: 262, y: 575, w: 95, d: 34, h: 36, color: '#e6dfd0', zone: 3 },
  // 4구역
  { id: '401', name: '진리관A', x: 575, y: 328, w: 90, d: 70, h: 28, color: '#d4ccbb', zone: 4 },
  { id: '402', name: '진리관B', x: 665, y: 382, w: 110, d: 78, h: 28, color: '#cdc4b1', zone: 4 },
  { id: '405', name: '송도학사D', x: 705, y: 238, w: 125, d: 36, h: 45, color: '#e2dbcb', zone: 4 },
  { id: '406', name: '송도학사E', x: 745, y: 298, w: 100, d: 32, h: 52, color: '#e2dbcb', zone: 4 },
  { id: '407', name: '송도학사F', x: 795, y: 335, w: 85, d: 32, h: 52, color: '#e2dbcb', zone: 4 },
  { id: '408', name: '송도학사G', x: 852, y: 362, w: 28, d: 95, h: 40, a: 0, color: '#e2dbcb', zone: 4 },
  { id: '413', name: '지혜관C', x: 878, y: 455, w: 40, d: 28, h: 9, color: '#b9b2a4', zone: 4 },
  { id: '414', name: '야구장', x: 825, y: 700, w: 130, d: 130, kind: 'baseball', zone: 4 },
  { id: '415', name: '축구장', x: 785, y: 455, w: 100, d: 62, kind: 'soccer', zone: 4 },
  // 5구역
  { id: '501', name: '종합관', x: 478, y: 455, w: 78, d: 58, h: 24, color: '#ebe8e1', zone: 5 },
  { id: '502', name: '진리관C', x: 548, y: 523, w: 105, d: 52, h: 22, color: '#d2c9b6', zone: 5 },
  { id: '503', name: '진리관D (약학대학)', x: 642, y: 585, w: 85, d: 52, h: 22, color: '#d6cebd', zone: 5 },
  { id: '504', name: '에스엘바이젠산학협력관', x: 722, y: 628, w: 70, d: 58, h: 24, color: '#c4ccd4', zone: 5 },
  { id: '505', name: '지혜관B', x: 522, y: 648, w: 58, d: 38, h: 12, color: '#c9c0ae', zone: 5 },
  { id: '506', name: '크리스틴채플', x: 488, y: 598, w: 48, d: 28, h: 14, color: '#efece6', zone: 5 },
  { id: '507', name: '농구장', x: 410, y: 548, w: 42, d: 26, kind: 'court', color: '#5a86b8', zone: 5 },
  { id: '508', name: '국제캠퍼스기념관', x: 345, y: 640, w: 40, d: 32, h: 12, kind: 'glass', color: '#8fb4cf', zone: 5 },
  { id: '509', name: '파워플랜트', x: 438, y: 712, w: 58, d: 38, h: 12, kind: 'brick', color: '#9a5b45', zone: 5 },
  { id: '510', name: '저에너지 친환경 실험주택', x: 500, y: 760, w: 30, d: 22, h: 8, color: '#f1efe9', zone: 5 },
  { id: '511', name: '포스코그린빌딩', x: 565, y: 800, w: 58, d: 36, h: 16, kind: 'glass', color: '#7fb39a', zone: 5 },
];

// 0구역: 정문·서문·동문·연돌
export const GATES = [
  { id: '001', name: '정문', x: 318, y: 708 },
  { id: '002', name: '서문', x: 172, y: 182 },
  { id: '003', name: '동문', x: 885, y: 612 },
];
const YEONDOL = { x: 205, y: 205 };

// 길: [x1,y1,x2,y2,폭,종류]  종류 pave=보도, road=차도
const seg = (x1, y1, x2, y2, w, t = 'pave') => ({ x1, y1, x2, y2, w, t });
const cross = (cx, cy, len, w) => {
  const r = ((A + 90) * Math.PI) / 180;
  const dx = (Math.cos(r) * len) / 2, dy = (Math.sin(r) * len) / 2;
  return seg(cx - dx, cy - dy, cx + dx, cy + dy, w);
};
export const PATHS = [
  seg(172, 170, 562, 414, 34),          // 중앙 보행축 (서문 → 도서관 광장)
  seg(662, 486, 805, 578, 22),          // 도서관 뒤 → 동쪽
  seg(805, 578, 885, 612, 14),          // → 동문
  cross(360, 352, 150, 10),             // 자유관B·A 사이
  cross(445, 425, 170, 12),             // 자유관A·종합관 사이
  cross(510, 300, 170, 12),             // 테니스장 쪽
  seg(585, 395, 700, 275, 12),          // 진리관A·B 사이 → 2학사
  seg(545, 430, 318, 708, 14),          // 광장 → 농구장 → 정문
  seg(265, 300, 150, 430, 10),          // 축 → 1학사
  seg(270, 545, 720, 800, 12, 'road'),  // 남쪽 차도
  seg(690, 520, 610, 640, 12),          // 잔디광장 → 진리관D
  seg(250, 640, 318, 708, 12, 'road'),
];
// 넓은 포장 광장: 도서관 앞 광장 + 도서관 둘레
export const PLAZAS = [
  { x: 560, y: 418, w: 120, d: 74 },
  { x: 612, y: 450, w: 130, d: 115 },
  { x: 700, y: 520, w: 70, d: 60, grass: true },
];

export const SPAWN = (() => {
  const p = toW(530, 395);
  const yaw = Math.atan2(-(0 - p.x), -(0 - p.z)); // 도서관을 바라보게
  return { x: p.x, z: p.z, yaw };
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

function flat(group, w, d, color, y = 0.02) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshStandardMaterial({ color, roughness: 0.95 }));
  m.rotation.x = -Math.PI / 2;
  m.position.y = y;
  m.receiveShadow = true;
  group.add(m);
  return m;
}
function lineRect(group, w, d, y = 0.06, color = 0xffffff) {
  const g = new THREE.EdgesGeometry(new THREE.PlaneGeometry(w, d));
  const l = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color }));
  l.rotation.x = -Math.PI / 2;
  l.position.y = y;
  group.add(l);
}

// 외벽 텍스처(창문) + 야간 조명용 emissive 텍스처
function facade(base, kind) {
  const S = 128;
  const c = document.createElement('canvas'); c.width = c.height = S;
  const e = document.createElement('canvas'); e.width = e.height = S;
  const g = c.getContext('2d'), l = e.getContext('2d');
  g.fillStyle = base; g.fillRect(0, 0, S, S);
  l.fillStyle = '#000'; l.fillRect(0, 0, S, S);
  const glass = kind === 'glass', brick = kind === 'brick';
  if (brick) {
    g.strokeStyle = 'rgba(0,0,0,0.18)';
    for (let y = 0; y < S; y += 8) { g.beginPath(); g.moveTo(0, y); g.lineTo(S, y); g.stroke(); }
  }
  const cols = 4, rows = 4, cw = S / cols, rh = S / rows;
  for (let r = 0; r < rows; r++) for (let k = 0; k < cols; k++) {
    if (brick && (r + k) % 3) continue;
    const x = k * cw + (glass ? 2 : 6), y = r * rh + (glass ? 2 : 9);
    const w = cw - (glass ? 4 : 12), h = rh - (glass ? 4 : 15);
    g.fillStyle = glass ? 'rgba(30,60,80,0.55)' : '#3b4856';
    g.fillRect(x, y, w, h);
    if (Math.random() < (glass ? 0.6 : 0.42)) { l.fillStyle = Math.random() < 0.8 ? '#ffd79a' : '#cfe6ff'; l.fillRect(x, y, w, h); }
  }
  const map = new THREE.CanvasTexture(c), em = new THREE.CanvasTexture(e);
  map.colorSpace = THREE.SRGBColorSpace; em.colorSpace = THREE.SRGBColorSpace;
  for (const t of [map, em]) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; }
  return { map, em };
}

// BoxGeometry의 면별 UV를 실제 크기에 맞춰 늘린다 (창문 1칸 = 4m)
function scaledBox(w, h, d) {
  const geo = new THREE.BoxGeometry(w, h, d);
  const uv = geo.attributes.uv;
  const faceW = [d, d, w, w, w, w]; // px, nx, py, ny, pz, nz
  const faceH = [h, h, d, d, h, h];
  for (let f = 0; f < 6; f++) for (let i = 0; i < 4; i++) {
    const k = f * 4 + i;
    uv.setXY(k, uv.getX(k) * faceW[f] / 16, uv.getY(k) * faceH[f] / 16);
  }
  return geo;
}

function textSprite(text, opts = {}) {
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
  const nightMats = [];     // emissiveIntensity를 밤에 올릴 재질
  const blockers = [];      // 나무/가로등 배치 시 피할 영역
  const month = new Date().getMonth() + 1;

  // 바닥 잔디
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(1600, 1600),
    new THREE.MeshStandardMaterial({ color: seasonGrass(month), roughness: 1 })
  );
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
    flat(g, pl.w, pl.d, pl.grass ? '#6f9a52' : '#d3ccbd', pl.grass ? 0.05 : 0.045);
    scene.add(g);
    if (!pl.grass) blockers.push(makeOBB(c.x, c.z, pl.w / 2, pl.d / 2, A));
  }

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
      oval(b.w / 2 - 12, b.d / 2 - 12, '#3f8a4a', 0.05);
      lineRect(g, b.w * 0.55, b.d * 0.6, 0.07);
    } else if (b.kind === 'court') {
      flat(g, b.w, b.d, b.color, 0.05);
      lineRect(g, b.w - 4, b.d - 4);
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
      const tex = facade(b.color, b.kind);
      const side = new THREE.MeshStandardMaterial({
        color: '#ffffff', map: tex.map, emissive: '#ffffff', emissiveMap: tex.em, emissiveIntensity: 0,
        roughness: b.kind === 'glass' ? 0.25 : 0.85, metalness: b.kind === 'glass' ? 0.35 : 0.02,
      });
      const roof = new THREE.MeshStandardMaterial({ color: shade(b.color, -0.25), roughness: 0.95 });
      nightMats.push(side);
      const mesh = new THREE.Mesh(scaledBox(b.w, b.h, b.d), [side, side, roof, roof, side, side]);
      mesh.position.y = b.h / 2;
      mesh.castShadow = mesh.receiveShadow = true;
      g.add(mesh);
      // 옥상 테두리(파라펫)
      const par = new THREE.Mesh(new THREE.BoxGeometry(b.w + 0.6, 1.2, b.d + 0.6), new THREE.MeshStandardMaterial({ color: shade(b.color, -0.1) }));
      par.position.y = b.h + 0.1;
      par.scale.set(1, 1, 1);
      g.add(par);
      if (b.id === '506') addSteeple(g, b);
      if (b.id === '101') addLibraryDetails(g, b, scene, colliders, c);
      colliders.push(makeOBB(c.x, c.z, b.w / 2, b.d / 2, ang));
      labelY = b.h + 6;
    }
    labels.push({ id: b.id, name: `${b.id} ${b.name}`, pos: new THREE.Vector3(c.x, labelY, c.z), zone: b.zone });
  }

  // 0구역: 문 + 연돌
  for (const gt of GATES) {
    const c = toW(gt.x, gt.y);
    const g = new THREE.Group();
    g.position.set(c.x, 0, c.z);
    g.rotation.y = -rad(A + 90);
    const stone = new THREE.MeshStandardMaterial({ color: '#8f877a', roughness: 0.9 });
    for (const s of [-1, 1]) {
      const pil = new THREE.Mesh(new THREE.BoxGeometry(2, 6, 2), stone);
      pil.position.set(s * 11, 3, 0); pil.castShadow = true;
      g.add(pil);
      const p = new THREE.Vector3(s * 11, 0, 0).applyAxisAngle(new THREE.Vector3(0, 1, 0), -rad(A + 90));
      colliders.push(makeOBB(c.x + p.x, c.z + p.z, 1, 1, A + 90));
    }
    const sign = new THREE.Mesh(new THREE.BoxGeometry(24, 1.6, 0.6), [stone, stone, stone, stone,
      new THREE.MeshStandardMaterial({ map: textSprite(`연세대학교 ${gt.name}`, { w: 1024, h: 96, size: 60, bg: '#2a3f6a' }) }), stone]);
    sign.position.y = 6.4;
    g.add(sign);
    scene.add(g);
    labels.push({ id: gt.id, name: `${gt.id} ${gt.name}`, pos: new THREE.Vector3(c.x, 9, c.z), zone: 0 });
  }
  {
    const c = toW(YEONDOL.x, YEONDOL.y);
    const g = new THREE.Group();
    g.position.set(c.x, 0, c.z);
    g.rotation.y = -rad(A);
    const rock = new THREE.MeshStandardMaterial({ color: '#7b766e', roughness: 1 });
    const front = new THREE.MeshStandardMaterial({ map: textSprite('YONSEI UNIVERSITY', { w: 1024, h: 160, size: 92, bg: '#7b766e', fg: '#f6f3ec' }), roughness: 1 });
    const m = new THREE.Mesh(new THREE.BoxGeometry(10, 1.8, 1.4), [rock, rock, rock, rock, front, rock]);
    m.position.y = 0.9; m.castShadow = true;
    g.add(m);
    scene.add(g);
    colliders.push(makeOBB(c.x, c.z, 5, 0.7, A));
    labels.push({ id: 'YD', name: '연돌 (YONSEI UNIVERSITY)', pos: new THREE.Vector3(c.x, 4, c.z), zone: 0 });
  }

  // 가로등 + 나무
  const lamps = buildLamps(scene, colliders);
  buildTrees(scene, blockers, month, colliders);

  return {
    colliders,
    labels,
    setNight(f) {
      for (const m of nightMats) m.emissiveIntensity = f * 0.9;
      lamps.set(f);
    },
  };
}

function fence(g, w, d) {
  const mat = new THREE.MeshStandardMaterial({ color: '#2f4a3a', transparent: true, opacity: 0.35 });
  const h = 3;
  for (const [x, z, sx, sz] of [[0, -d / 2, w, 0.1], [0, d / 2, w, 0.1], [-w / 2, 0, 0.1, d], [w / 2, 0, 0.1, d]]) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(sx, h, sz), mat);
    m.position.set(x, h / 2, z);
    g.add(m);
  }
}

function addSteeple(g, b) {
  const mat = new THREE.MeshStandardMaterial({ color: '#f4f2ee' });
  const t = new THREE.Mesh(new THREE.BoxGeometry(4, 10, 4), mat);
  t.position.set(b.w / 2 - 4, b.h + 5, 0);
  g.add(t);
  const crossMat = new THREE.MeshStandardMaterial({ color: '#c9a45a', emissive: '#c9a45a', emissiveIntensity: 0.2 });
  const v = new THREE.Mesh(new THREE.BoxGeometry(0.4, 4, 0.4), crossMat);
  v.position.set(b.w / 2 - 4, b.h + 12, 0);
  const hz = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.4, 0.4), crossMat);
  hz.position.set(b.w / 2 - 4, b.h + 12.6, 0);
  g.add(v, hz);
}

// 도서관 앞: Y-플라자 선큰 계단 입구, 흔들의자, 꽃밭
function addLibraryDetails(g, b, scene, colliders, center) {
  // 정면 = 광장 쪽(로컬 -x 방향, 북서)
  const fx = -b.w / 2 - 16;
  const sunk = new THREE.Mesh(new THREE.PlaneGeometry(14, 30), new THREE.MeshStandardMaterial({ color: '#77736b' }));
  sunk.rotation.x = -Math.PI / 2; sunk.position.set(fx, 0.06, 0);
  g.add(sunk);
  const steps = new THREE.MeshStandardMaterial({ color: '#9a958b' });
  for (let i = 0; i < 6; i++) {
    const s = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.05, 28), steps);
    s.position.set(fx - 6 + i * 2, 0.08, 0);
    g.add(s);
  }
  const rail = new THREE.MeshStandardMaterial({ color: '#c0c4c8', metalness: 0.6, roughness: 0.4 });
  for (const [x, z, sx, sz] of [[fx, -15, 14, 0.15], [fx, 15, 14, 0.15], [fx + 7, 0, 0.15, 30]]) {
    const r = new THREE.Mesh(new THREE.BoxGeometry(sx, 1.1, sz), rail);
    r.position.set(x, 0.55, z);
    g.add(r);
  }
  const ang = A;
  const a = rad(ang), cs = Math.cos(a), sn = Math.sin(a);
  const toWorld = (lx, lz) => ({ x: center.x + lx * cs - lz * sn, z: center.z + lx * sn + lz * cs });
  { const p = toWorld(fx, 0); colliders.push(makeOBB(p.x, p.z, 7, 15, ang)); }

  const lbl = textSprite('Y-PLAZA ↓', { w: 512, h: 96, size: 52, bg: '#1f3a6e' });
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(6, 1.1), new THREE.MeshBasicMaterial({ map: lbl }));
  sign.position.set(fx - 8, 2.6, 0); sign.rotation.y = -Math.PI / 2;
  const post = new THREE.Mesh(new THREE.BoxGeometry(0.2, 2.6, 0.2), rail);
  post.position.set(fx - 8, 1.3, 0);
  g.add(sign, post);

  // 흔들의자 + 꽃밭
  const swingPos = [[fx - 14, -22], [fx - 14, 22]];
  const frameMat = new THREE.MeshStandardMaterial({ color: '#f2efe8' });
  const seatMat = new THREE.MeshStandardMaterial({ color: '#8a5a3c' });
  for (const [sx, sz] of swingPos) {
    const sw = new THREE.Group();
    sw.position.set(sx, 0, sz);
    for (const dz of [-1.4, 1.4]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.15, 2.6, 0.15), frameMat);
      leg.position.set(0, 1.3, dz); sw.add(leg);
    }
    const top = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.15, 3), frameMat);
    top.position.y = 2.6; sw.add(top);
    const seat = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.12, 2.2), seatMat);
    seat.position.y = 0.6; seat.castShadow = true; sw.add(seat);
    const back = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.7, 2.2), seatMat);
    back.position.set(0.32, 0.95, 0); sw.add(back);
    sw.userData.seat = seat;
    g.add(sw);
    // 꽃밭 원
    const bed = new THREE.Mesh(new THREE.RingGeometry(2.4, 5, 32), new THREE.MeshStandardMaterial({ color: '#5b4632' }));
    bed.rotation.x = -Math.PI / 2; bed.position.set(sx, 0.07, sz);
    g.add(bed);
    const flowers = new THREE.InstancedMesh(new THREE.SphereGeometry(0.22, 6, 5), new THREE.MeshStandardMaterial({ color: '#ffffff' }), 90);
    const m4 = new THREE.Matrix4(), col = new THREE.Color();
    const palette = ['#ff6f91', '#ffc75f', '#f9f871', '#ff9671', '#d65db1', '#ffffff'];
    for (let i = 0; i < 90; i++) {
      const r = 2.6 + Math.random() * 2.2, t = Math.random() * Math.PI * 2;
      m4.makeTranslation(sx + Math.cos(t) * r, 0.3, sz + Math.sin(t) * r);
      flowers.setMatrixAt(i, m4);
      flowers.setColorAt(i, col.set(palette[i % palette.length]));
    }
    g.add(flowers);
    const p = toWorld(sx, sz);
    colliders.push(makeOBB(p.x, p.z, 0.5, 1.5, ang));
  }
}

// 가로등: 길을 따라 양옆에 배치. 밤에 전구와 바닥 빛 웅덩이를 켠다.
function buildLamps(scene, solid) {
  const pts = [];
  const spacing = 22;
  for (const p of PATHS) {
    const a = toW(p.x1, p.y1), b = toW(p.x2, p.y2);
    const len = Math.hypot(b.x - a.x, b.z - a.z);
    const ux = (b.x - a.x) / len, uz = (b.z - a.z) / len;
    const nx = -uz, nz = ux;
    for (let t = spacing / 2; t < len; t += spacing) {
      for (const s of [-1, 1]) {
        const off = p.w / 2 + 1.2;
        const x = a.x + ux * t + nx * off * s, z = a.z + uz * t + nz * off * s;
        if (solid.some((o) => insideOBB(o, x, z, 1))) continue;
        pts.push([x, z]);
      }
    }
  }
  // 도서관 앞 광장 둘레
  for (let i = 0; i < 8; i++) {
    const t = (i / 8) * Math.PI * 2;
    const c = toW(548, 410);
    pts.push([c.x + Math.cos(t) * 34, c.z + Math.sin(t) * 22]);
  }

  const n = pts.length;
  const poleMat = new THREE.MeshStandardMaterial({ color: '#3b3f44', metalness: 0.5, roughness: 0.5 });
  const bulbMat = new THREE.MeshStandardMaterial({ color: '#fff6dd', emissive: '#ffd58a', emissiveIntensity: 0 });
  const poles = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.09, 0.12, 5, 6), poleMat, n);
  const bulbs = new THREE.InstancedMesh(new THREE.SphereGeometry(0.35, 10, 8), bulbMat, n);
  // 바닥 빛 웅덩이
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d');
  const grd = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  grd.addColorStop(0, 'rgba(255,214,150,1)'); grd.addColorStop(0.5, 'rgba(255,200,130,0.35)'); grd.addColorStop(1, 'rgba(255,190,120,0)');
  g.fillStyle = grd; g.fillRect(0, 0, 128, 128);
  const poolMat = new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), color: '#ffc27a', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
  const poolGeo = new THREE.PlaneGeometry(14, 14); poolGeo.rotateX(-Math.PI / 2);
  const pools = new THREE.InstancedMesh(poolGeo, poolMat, n);
  const glowMat = new THREE.SpriteMaterial({ map: poolMat.map, color: '#ffd08a', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
  const glows = new THREE.Group();
  const m = new THREE.Matrix4();
  pts.forEach(([x, z], i) => {
    m.makeTranslation(x, 2.5, z); poles.setMatrixAt(i, m);
    m.makeTranslation(x, 5.1, z); bulbs.setMatrixAt(i, m);
    m.makeTranslation(x, 0.08 + (i % 7) * 0.002, z); pools.setMatrixAt(i, m);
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

function buildTrees(scene, blockers, month, colliders) {
  const pts = [];
  const onPath = (x, z, margin) => PATHS.some((p) => {
    const a = toW(p.x1, p.y1), b = toW(p.x2, p.y2);
    const vx = b.x - a.x, vz = b.z - a.z, L2 = vx * vx + vz * vz;
    const t = Math.max(0, Math.min(1, ((x - a.x) * vx + (z - a.z) * vz) / L2));
    return Math.hypot(a.x + vx * t - x, a.z + vz * t - z) < p.w / 2 + margin;
  });
  const free = (x, z) => !blockers.some((o) => insideOBB(o, x, z, 2)) && !onPath(x, z, 1.5);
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
  while (pts.length < 520 && tries++ < 6000) {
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
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3(), pos = new THREE.Vector3(), col = new THREE.Color();
  pts.forEach(([x, z, s], i) => {
    m.compose(pos.set(x, 1.5 * s, z), q.identity(), sc.set(s, s, s)); trunk.setMatrixAt(i, m);
    m.compose(pos.set(x, 3 * s + 1.6 * s, z), q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.random() * 6), sc.set(s, s * 1.1, s));
    crown.setMatrixAt(i, m);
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
