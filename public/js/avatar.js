// 모든 방문자가 쓰는 사람 모양 아바타 (옷 색만 다름). +z 방향을 바라본다.
// group(위치·방향) → pose(앉기/눕기 자세) → body·다리
import * as THREE from 'three';

const skin = new THREE.MeshStandardMaterial({ color: '#f1c9a5', roughness: 0.8 });
const pants = new THREE.MeshStandardMaterial({ color: '#2c3442', roughness: 0.9 });
const hairMat = new THREE.MeshStandardMaterial({ color: '#2a1f1a', roughness: 0.9 });
const shoeMat = new THREE.MeshStandardMaterial({ color: '#f2f2f2', roughness: 0.7 });
const eyeMat = new THREE.MeshBasicMaterial({ color: '#111111' });
const bagMat = new THREE.MeshStandardMaterial({ color: '#243b63', roughness: 0.8 });
const strapMat = new THREE.MeshStandardMaterial({ color: '#1a1d22', roughness: 0.8 });

export const HIP_Y = 0.83;
export const POSE = { STAND: 0, SIT: 1, LIE: 2 };

function mesh(geo, mat, x, y, z) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.castShadow = true;
  return m;
}

// 과잠(학과 점퍼): 남색 몸판, 검은 가죽 소매, 흰 줄무늬, 등에 YONSEI 글씨와 독수리
let jacketMats = null;
function jacketMaterials() {
  if (jacketMats) return jacketMats;
  const c = document.createElement('canvas'); c.width = 512; c.height = 256;
  const g = c.getContext('2d');
  g.fillStyle = '#1d2a4d'; g.fillRect(0, 0, 512, 256);
  g.fillStyle = '#f4f2ec';
  g.fillRect(0, 236, 512, 6); g.fillRect(0, 246, 512, 4); // 밑단 줄무늬
  g.fillRect(0, 0, 512, 8);                             // 목 줄무늬
  // 등판(u=0.5 = 캔버스 가운데)에 아치형 YONSEI
  g.font = 'bold 34px Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.lineWidth = 4; g.strokeStyle = '#0d1426';
  'YONSEI'.split('').forEach((ch, i) => {
    const t = (i - 2.5) * 0.17;
    g.save(); g.translate(256 + Math.sin(t) * 150, 150 - Math.cos(t) * 100); g.rotate(t);
    g.strokeText(ch, 0, 0); g.fillText(ch, 0, 0); g.restore();
  });
  // 독수리 (단순화한 실루엣)
  g.beginPath(); g.ellipse(256, 140, 10, 26, 0, 0, Math.PI * 2); g.fill();
  for (const s of [-1, 1]) {
    g.beginPath(); g.moveTo(256 + s * 6, 128);
    g.lineTo(256 + s * 60, 96); g.lineTo(256 + s * 52, 116); g.lineTo(256 + s * 66, 118);
    g.lineTo(256 + s * 46, 134); g.lineTo(256 + s * 56, 142); g.lineTo(256 + s * 10, 150); g.closePath(); g.fill();
  }
  g.beginPath(); g.arc(256, 110, 8, 0, Math.PI * 2); g.fill();
  g.font = 'bold 13px Georgia, serif'; g.fillText('ENGINEERING', 256, 196);
  // 왼쪽 가슴 Y 패치
  g.font = 'bold 26px Georgia, serif'; g.fillText('Y', 470, 100);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  jacketMats = {
    body: new THREE.MeshStandardMaterial({ map: tex, roughness: 0.85 }),
    sleeve: new THREE.MeshStandardMaterial({ color: '#141518', roughness: 0.45, metalness: 0.1 }),
    trim: new THREE.MeshStandardMaterial({ color: '#f4f2ec', roughness: 0.8 }),
    plain: new THREE.MeshStandardMaterial({ color: '#1d2a4d', roughness: 0.85 }),
  };
  return jacketMats;
}

// 아카라카 응원 티셔츠: 로열 블루 바탕, 등에 아치형 흰 YONSEI(파란 테두리)와 날개를 치켜든 흰 독수리
let teeMats = null;
function drawEagle(g, cx, cy) {
  g.fillStyle = '#ffffff';
  g.strokeStyle = '#1748b8'; g.lineWidth = 1.6;
  // 날개: V자로 치켜든 깃털 다발 (왼쪽 날개가 더 높이, 끝이 위를 향함)
  for (const s of [-1, 1]) {
    const bx = cx + s * 6, by = cy + 4;
    for (let k = 0; k < 7; k++) {
      const ang = s > 0 ? 40 + k * 7 : 140 - k * 7;          // 바깥(낮은 각)에서 위(높은 각)로 부채꼴 (도)
      const rad = (ang * Math.PI) / 180, len = 50 + k * 4;    // 위로 갈수록 긴 깃털 → V자로 치켜든 날개
      const tx = bx + Math.cos(rad) * len, ty = by - Math.sin(rad) * len;
      const nx = -Math.sin(rad) * 6, ny = -Math.cos(rad) * 6;
      g.beginPath();
      g.moveTo(bx + nx, by + ny);
      g.quadraticCurveTo((bx + tx) / 2 + nx * 1.6, (by + ty) / 2 + ny * 1.6, tx, ty);
      g.quadraticCurveTo((bx + tx) / 2 - nx * 1.6, (by + ty) / 2 - ny * 1.6, bx - nx, by - ny);
      g.closePath(); g.fill(); g.stroke();
    }
    // 날개 안쪽 덮깃
    g.beginPath();
    g.ellipse(cx + s * 20, cy - 14, 22, 11, s * -0.75, 0, Math.PI * 2);
    g.fill();
  }
  // 몸통: 왼쪽 아래로 내려오는 방향
  g.beginPath(); g.ellipse(cx - 4, cy + 20, 13, 30, 0.45, 0, Math.PI * 2); g.fill();
  // 머리와 부리 (왼쪽 아래를 봄)
  g.beginPath(); g.arc(cx - 20, cy + 42, 10, 0, Math.PI * 2); g.fill();
  g.beginPath(); g.moveTo(cx - 27, cy + 38); g.lineTo(cx - 40, cy + 46); g.lineTo(cx - 26, cy + 49); g.closePath(); g.fill();
  g.fillStyle = '#1748b8'; g.beginPath(); g.arc(cx - 22, cy + 40, 1.8, 0, Math.PI * 2); g.fill();
  // 앞으로 내민 발톱
  g.strokeStyle = '#ffffff'; g.lineWidth = 3; g.lineCap = 'round';
  for (const [dx, dy] of [[6, 50], [12, 46]]) {
    g.beginPath(); g.moveTo(cx + 2, cy + 36); g.lineTo(cx + dx, cy + dy); g.lineTo(cx + dx - 5, cy + dy + 4); g.stroke();
  }
  // 깃털 결
  g.strokeStyle = 'rgba(23,72,184,0.6)'; g.lineWidth = 1.2;
  for (let k = 0; k < 4; k++) { g.beginPath(); g.moveTo(cx - 12 + k * 3, cy + 2 + k * 9); g.lineTo(cx + 4 + k * 2, cy + 6 + k * 9); g.stroke(); }
}
function akarakaTee() {
  if (teeMats) return teeMats;
  const c = document.createElement('canvas'); c.width = 512; c.height = 256;
  const g = c.getContext('2d');
  g.fillStyle = '#1748b8'; g.fillRect(0, 0, 512, 256);
  g.fillStyle = '#ffffff'; g.fillRect(0, 0, 512, 7);                 // 흰 목둘레
  g.fillStyle = '#1748b8'; g.fillRect(0, 2, 512, 2);
  // 등판(u=0.5 = 가운데)에 아치형 YONSEI: 흰 글자 + 파란 테두리
  g.font = 'bold 38px Georgia, "Times New Roman", serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  'YONSEI'.split('').forEach((ch, i) => {
    const t = (i - 2.5) * 0.115; // 등판 안에 들어오게 좁게
    g.save(); g.translate(256 + Math.sin(t) * 230, 262 - Math.cos(t) * 205); g.rotate(t);
    g.lineWidth = 6; g.strokeStyle = '#ffffff'; g.strokeText(ch, 0, 0);
    g.lineWidth = 2.5; g.strokeStyle = '#1748b8'; g.strokeText(ch, 0, 0);
    g.fillStyle = '#ffffff'; g.fillText(ch, 0, 0);
    g.restore();
  });
  drawEagle(g, 256, 150);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  const plain = new THREE.MeshStandardMaterial({ color: '#1748b8', roughness: 0.85 });
  teeMats = {
    // 원기둥 몸통: [옆면, 윗면, 아랫면] — 그림은 옆면에만 (목 부분 윗면에 비치지 않게)
    body: [new THREE.MeshStandardMaterial({ map: tex, roughness: 0.85 }), plain, plain],
    sleeve: plain,
  };
  return teeMats;
}
// 장소에 따라 옷을 갈아입힌다 (null이면 원래 옷)
export function setOutfit(a, outfit) {
  if ((a.outfit || null) === (outfit || null)) return;
  if (!a.baseMats) a.baseMats = { torso: a.torso.material, armL: a.armL.children[0].material, armR: a.armR.children[0].material };
  if (outfit === 'akaraka') {
    const t = akarakaTee();
    a.torso.material = t.body;
    // 반팔: 팔은 피부색, 어깨 쪽에만 짧은 파란 소매
    a.armL.children[0].material = a.armR.children[0].material = skin;
    if (!a.shortSleeves) {
      a.shortSleeves = [a.armL, a.armR].map((arm) => {
        const sl = mesh(new THREE.CylinderGeometry(0.085, 0.08, 0.24, 10), t.sleeve, 0, -0.1, 0);
        arm.add(sl);
        return sl;
      });
    }
    for (const sl of a.shortSleeves) sl.visible = true;
  } else {
    a.torso.material = a.baseMats.torso;
    a.armL.children[0].material = a.baseMats.armL;
    a.armR.children[0].material = a.baseMats.armR;
    if (a.shortSleeves) for (const sl of a.shortSleeves) sl.visible = false;
  }
  a.outfit = outfit || null;
}

export function makeAvatar(color, opts = {}) {
  const jm = opts.jacket ? jacketMaterials() : null;
  const cloth = jm ? jm.body : new THREE.MeshStandardMaterial({ color: new THREE.Color(color), roughness: 0.85 });
  const torsoMat = jm ? [jm.body, jm.plain, jm.plain] : cloth; // 무늬는 옆면에만
  const sleeve = jm ? jm.sleeve : cloth;
  const group = new THREE.Group();
  const pose = new THREE.Group();
  const body = new THREE.Group();
  group.add(pose);
  pose.add(body);

  const torso = mesh(new THREE.CylinderGeometry(0.25, 0.21, 0.62, 12), torsoMat, 0, 1.13, 0);
  body.add(torso);
  body.add(mesh(new THREE.SphereGeometry(0.2, 16, 12), skin, 0, 1.63, 0));
  body.add(mesh(new THREE.SphereGeometry(0.215, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.55), hairMat, 0, 1.65, -0.015));
  for (const s of [-1, 1]) body.add(mesh(new THREE.SphereGeometry(0.025, 6, 6), eyeMat, s * 0.07, 1.65, 0.185));

  // 책가방 (강의실에서만 보임)
  const backpack = new THREE.Group();
  backpack.add(mesh(new THREE.BoxGeometry(0.36, 0.44, 0.17), bagMat, 0, 1.15, -0.31));
  backpack.add(mesh(new THREE.BoxGeometry(0.28, 0.16, 0.06), bagMat, 0, 1.03, -0.42));
  for (const s of [-1, 1]) backpack.add(mesh(new THREE.BoxGeometry(0.05, 0.5, 0.03), strapMat, s * 0.13, 1.18, 0.2));
  backpack.visible = false;
  body.add(backpack);

  const limb = (x, y, len, r, mat, parent) => {
    const pivot = new THREE.Group();
    pivot.position.set(x, y, 0);
    pivot.add(mesh(new THREE.CylinderGeometry(r, r * 0.9, len, 8), mat, 0, -len / 2, 0));
    parent.add(pivot);
    return pivot;
  };
  const armL = limb(-0.31, 1.4, 0.6, 0.065, sleeve, body);
  const armR = limb(0.31, 1.4, 0.6, 0.065, sleeve, body);
  if (jm) { // 흰 소맷단·깃
    for (const a of [armL, armR]) a.add(mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.05, 8), jm.trim, 0, -0.57, 0));
    const collar = mesh(new THREE.TorusGeometry(0.13, 0.025, 6, 16), jm.trim, 0, 1.44, 0);
    collar.rotation.x = Math.PI / 2;
    body.add(collar);
  }
  for (const a of [armL, armR]) a.add(mesh(new THREE.SphereGeometry(0.06, 8, 6), skin, 0, -0.63, 0));
  // NPC 꾸미기: 긴 머리, 치마, 등에 멘 기타 가방
  if (opts.longHair) {
    body.add(mesh(new THREE.BoxGeometry(0.4, 0.62, 0.13), hairMat, 0, 1.4, -0.14));
    for (const s of [-1, 1]) body.add(mesh(new THREE.BoxGeometry(0.07, 0.42, 0.16), hairMat, s * 0.19, 1.5, -0.02));
    body.add(mesh(new THREE.BoxGeometry(0.3, 0.07, 0.08), hairMat, 0, 1.78, 0.14)); // 앞머리
  }
  if (opts.skirt) {
    const long = !!opts.longSkirt; // 발목까지 오는 긴 치마
    const skirt = mesh(new THREE.CylinderGeometry(0.22, long ? 0.34 : 0.36, long ? 0.66 : 0.42, 16, 1, true),
      new THREE.MeshStandardMaterial({ color: opts.skirtColor || '#5b6f8f', roughness: 0.85, side: THREE.DoubleSide }), 0, long ? 0.56 : 0.68, 0);
    pose.add(skirt);
  }
  if (opts.guitar) {
    const bag = new THREE.MeshStandardMaterial({ color: '#1b1c1f', roughness: 0.7 });
    const gig = new THREE.Group();
    gig.position.set(0.04, 1.0, -0.36); gig.rotation.z = 0.28;
    gig.add(mesh(new THREE.BoxGeometry(0.38, 0.62, 0.12), bag, 0, -0.1, 0));
    gig.add(mesh(new THREE.BoxGeometry(0.11, 0.6, 0.08), bag, 0, 0.5, 0));
    gig.add(mesh(new THREE.BoxGeometry(0.16, 0.16, 0.09), bag, 0, 0.85, 0));
    body.add(gig);
    for (const s of [-1, 1]) body.add(mesh(new THREE.BoxGeometry(0.05, 0.5, 0.03), strapMat, s * 0.13, 1.18, 0.2));
  }

  if (opts.books) { // 품에 안은 책 두 권
    const books = new THREE.Group();
    books.position.set(0, 1.02, 0.3); books.rotation.x = -0.25;
    books.add(mesh(new THREE.BoxGeometry(0.27, 0.035, 0.2), new THREE.MeshStandardMaterial({ color: '#2f4f7f' }), 0, 0, 0));
    books.add(mesh(new THREE.BoxGeometry(0.24, 0.03, 0.18), new THREE.MeshStandardMaterial({ color: '#b5524a' }), 0.01, 0.033, 0));
    body.add(books);
  }

  const legL = limb(-0.11, HIP_Y, 0.78, 0.085, pants, pose);
  const legR = limb(0.11, HIP_Y, 0.78, 0.085, pants, pose);
  for (const l of [legL, legR]) l.add(mesh(new THREE.BoxGeometry(0.15, 0.08, 0.26), shoeMat, 0, -0.8, 0.04));

  return { group, pose, body, torso, backpack, armL, armR, legL, legR, phase: 0, amp: 0, hold: !!opts.books, outfit: null, baseMats: null };
}

// pose: 0 서기/걷기, 1 앉기(엉덩이가 발 기준 0.45m 위), 2 눕기. eat: 0~1 먹는 동작 진행도
export function animateAvatar(a, dt, moving, run, pose = 0, eat = 0) {
  a.pose.rotation.x = 0;
  a.pose.position.set(0, 0, 0);
  if (pose === 1) {
    a.amp = 0;
    a.legL.rotation.x = a.legR.rotation.x = -Math.PI / 2 + 0.15;
    a.armL.rotation.x = a.armR.rotation.x = -0.35;
    a.body.position.y = 0;
    a.pose.position.y = 0.45 - HIP_Y + 0.06;
  } else if (pose === 2) {
    a.amp = 0;
    a.legL.rotation.x = a.legR.rotation.x = 0;
    a.armL.rotation.x = a.armR.rotation.x = 0;
    a.body.position.y = 0;
    a.pose.rotation.x = -Math.PI / 2;          // 등을 대고 눕는다 (머리가 -z 쪽)
    a.pose.position.set(0, 0.24, 0.92);
  } else {
    a.amp += ((moving ? 1 : 0) - a.amp) * Math.min(1, dt * 8);
    a.phase += dt * (run ? 13 : 8) * a.amp;
    const s = Math.sin(a.phase) * (run ? 0.8 : 0.55) * a.amp;
    a.legL.rotation.x = s;
    a.legR.rotation.x = -s;
    a.armL.rotation.x = -s * 0.8;
    a.armR.rotation.x = s * 0.8;
    a.body.position.y = Math.abs(Math.cos(a.phase)) * 0.04 * a.amp;
  }
  if (a.hold && pose === 0) { // 책을 품에 안은 팔
    a.armL.rotation.x = a.armR.rotation.x = -0.8;
    a.armL.rotation.z = 0.45; a.armR.rotation.z = -0.45;
  }
  if (eat > 0) a.armR.rotation.x = -2.5 * Math.sin(eat * Math.PI); // 음식을 입으로
}
