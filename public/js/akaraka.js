// 아카라카 (신촌 노천극장): 계단식 반원 객석의 파란 옷 관중(3~5명씩 어깨동무하고 좌우로 흔들며 응원),
// 무대 앞 응원단장·응원단, 무대 뒤 밴드·코러스. 바로가기 → 놀러가기 → 아카라카로만 들어온다.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { makeAvatar, animateAvatar } from './avatar.js';

const OX = 7000, OZ = 0;                       // 캠퍼스·다른 실내 공간과 카메라 시야가 겹치지 않게 멀리
const R0 = 12, TD = 1.7, TH = 0.5, NT = 20;     // 객석: 시작 반지름, 단 깊이, 단 높이, 단 수
const R1 = R0 + NT * TD, RMAX = R1 + 5, PHI = 1.75; // 객석 끝, 걸을 수 있는 최대 반지름, 객석 반각(±100°)
const STAGE = { hw: 12, z0: -17.6, z1: -2, h: 1.4 };
const WALL_Z = STAGE.z0 + 0.3; // 무대 뒤 벽

// 노천극장 셸 천장: 뒤 벽 위(v=0)에서 시작해 앞(v=1)으로 넓고 높게 펼쳐지는 면. u: 좌(-1)~우(1)
function canopyPoint(u, v) {
  const hw = 12.6 + (22 - 12.6) * Math.pow(v, 0.9);
  const z = (WALL_Z - 0.3) + (-0.5 - (WALL_Z - 0.3)) * v + 0.9 * v * (1 - u * u);
  const y = 8.4 + 6.6 * Math.pow(v, 1.6);
  return new THREE.Vector3(u * hw, y, z);
}
const THRUST = { hw: 1.5, z0: -2, z1: 4 };
const AISLES = [-1.15, -0.4, 0.4, 1.15];        // 계단 통로 방향(rad)
const BPM = 120;

function rng(seed) {
  return () => {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const std = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.8, ...o });
function canvasTex(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
function box(parent, w, h, d, x, y, z, mat, cast = true) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z); m.castShadow = cast; m.receiveShadow = true;
  parent.add(m);
  return m;
}

// 관중이 좌우로 흔들리는 동작은 GPU에서: 그룹 중심(aPivot)을 기준으로 무대 쪽 축(aAxis)을 따라 기울인다
const sway = { uTime: { value: 0 }, uAmp: { value: 0.05 } }; // 아주 작게 좌우로
function swayMaterial(mat) {
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uTime = sway.uTime;
    sh.uniforms.uAmp = sway.uAmp;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>
attribute vec3 aPivot;
attribute vec3 aAxis;
attribute float aPhase;
attribute float aJump;
uniform float uTime;
uniform float uAmp;
vec3 swayRot(vec3 v, vec3 k, float a) { float c = cos(a), s = sin(a); return v * c + cross(k, v) * s + k * dot(k, v) * (1.0 - c); }`)
      .replace('#include <project_vertex>', `vec4 mvPosition = vec4(transformed, 1.0);
#ifdef USE_INSTANCING
mvPosition = instanceMatrix * mvPosition;
#endif
float swayA = uAmp * sin(uTime * 0.5 + aPhase); // 0.5배속
mvPosition.xyz = aPivot + swayRot(mvPosition.xyz - aPivot, aAxis, swayA);
// 무리마다 약 8초에 한 번, 1초쯤 제자리에서 통통 뛴다 (aJump로 시작 시점을 흩어 놓음)
float jumping = step(aJump, 0.2) * step(0.88, fract(uTime * 0.04 + aJump * 5.0)); // 무리 5개 중 1개만 뛴다
mvPosition.y += jumping * 0.32 * abs(sin(uTime * 2.0 + aPhase));
mvPosition = modelViewMatrix * mvPosition;
gl_Position = projectionMatrix * mvPosition;`);
  };
  return mat;
}

function buildCrowd(g) {
  const r = rng(2014);
  const people = []; // {x,y,z,ry,color}
  const groups = []; // {members:[idx], pivot, axis, phase}
  const stageC = { x: 0, z: -8 };
  const blues = ['#1f4fbf', '#2a63d4', '#1b44a8', '#3570e0', '#2457c9', '#f4f6fa'];
  const pushGroup = (ids) => {
    if (!ids.length) return;
    let cx = 0, cz = 0;
    for (const i of ids) { cx += people[i].x; cz += people[i].z; }
    cx /= ids.length; cz /= ids.length;
    const fx = stageC.x - cx, fz = stageC.z - cz, fl = Math.hypot(fx, fz) || 1;
    groups.push({ ids, pivot: [cx, people[ids[0]].y, cz], axis: [fx / fl, 0, fz / fl], phase: (r() - 0.5) * 0.35, jump: r() });
  };
  const addPerson = (x, y, z) => {
    const c = r() < 0.06 ? blues[5] : blues[Math.floor(r() * 5)];
    people.push({ x, y, z, ry: Math.atan2(stageC.x - x, stageC.z - z), color: c });
    return people.length - 1;
  };
  // 계단식 객석: 단마다 호를 따라 사람을 놓고, 연속한 3~5명을 한 무리로 묶는다
  for (let i = 0; i < NT; i++) {
    const rr = R0 + i * TD + TD * 0.55, y = (i + 1) * TH;
    const n = Math.floor((2 * PHI * rr) / 0.68);
    let cur = [], want = 3 + Math.floor(r() * 3);
    for (let k = 0; k < n; k++) {
      const phi = -PHI + ((k + 0.5) / n) * 2 * PHI;
      const inAisle = AISLES.some((a) => Math.abs(phi - a) * rr < 0.8);
      if (inAisle || r() < 0.05) { pushGroup(cur); cur = []; continue; }
      cur.push(addPerson(Math.sin(phi) * rr, y, Math.cos(phi) * rr));
      if (cur.length >= want) { pushGroup(cur); cur = []; want = 3 + Math.floor(r() * 3); }
    }
    pushGroup(cur);
  }
  // 무대 앞 스탠딩 구역
  for (let z = -0.6; z < R0 - 1; z += 0.75) {
    const half = Math.sqrt(Math.max(0, (R0 - 1) ** 2 - z * z));
    let cur = [], want = 3 + Math.floor(r() * 3);
    for (let x = -half; x <= half; x += 0.66) {
      const onThrust = Math.abs(x) < THRUST.hw + 0.8 && z < THRUST.z1 + 0.8;
      if (onThrust || r() < 0.06) { pushGroup(cur); cur = []; continue; }
      cur.push(addPerson(x, 0, z));
      if (cur.length >= want) { pushGroup(cur); cur = []; want = 3 + Math.floor(r() * 3); }
    }
    pushGroup(cur);
  }

  const N = people.length;
  const pivot = new Float32Array(N * 3), axis = new Float32Array(N * 3), phase = new Float32Array(N);
  const jump = new Float32Array(N);
  for (const gr of groups) for (const i of gr.ids) { pivot.set(gr.pivot, i * 3); axis.set(gr.axis, i * 3); phase[i] = gr.phase; jump[i] = gr.jump; }
  const withSway = (geo, p = pivot, a = axis, ph = phase, j = jump) => {
    geo.setAttribute('aPivot', new THREE.InstancedBufferAttribute(p, 3));
    geo.setAttribute('aAxis', new THREE.InstancedBufferAttribute(a, 3));
    geo.setAttribute('aPhase', new THREE.InstancedBufferAttribute(ph, 1));
    geo.setAttribute('aJump', new THREE.InstancedBufferAttribute(j, 1));
    return geo;
  };
  const torsoG = withSway(new THREE.CylinderGeometry(0.25, 0.21, 0.64, 10).translate(0, 1.13, 0));
  const legsG = withSway(new THREE.BoxGeometry(0.36, 0.82, 0.2).translate(0, 0.41, 0));
  const headG = withSway(new THREE.SphereGeometry(0.2, 12, 9).translate(0, 1.63, 0));
  // 머리카락: 정수리 + 뒤통수(무대를 바라보는 관중을 뒤에서 보면 머리카락이 보이게)
  const hairG = withSway(mergeGeometries([
    new THREE.SphereGeometry(0.215, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.5),
    new THREE.SphereGeometry(0.212, 12, 8, Math.PI, Math.PI, 0, Math.PI * 0.78),
  ]).translate(0, 1.66, -0.015));
  const meshes = [
    new THREE.InstancedMesh(torsoG, swayMaterial(std('#ffffff')), N),
    new THREE.InstancedMesh(legsG, swayMaterial(std('#2c3442')), N),
    new THREE.InstancedMesh(headG, swayMaterial(std('#f1c9a5')), N),
    new THREE.InstancedMesh(hairG, swayMaterial(std('#241a15')), N),
  ];
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), one = new THREE.Vector3(1, 1, 1), up = new THREE.Vector3(0, 1, 0), p = new THREE.Vector3(), col = new THREE.Color();
  people.forEach((pp, i) => {
    m4.compose(p.set(pp.x, pp.y, pp.z), q.setFromAxisAngle(up, pp.ry), one);
    for (const m of meshes) m.setMatrixAt(i, m4);
    meshes[0].setColorAt(i, col.set(pp.color));
  });
  // 어깨동무: 무리마다 어깨 높이로 이어진 팔(파란 소매)
  const multi = groups.filter((gr) => gr.ids.length > 1);
  const bp = new Float32Array(multi.length * 3), ba = new Float32Array(multi.length * 3), bph = new Float32Array(multi.length), bj = new Float32Array(multi.length);
  multi.forEach((gr, k) => { bp.set(gr.pivot, k * 3); ba.set(gr.axis, k * 3); bph[k] = gr.phase; bj[k] = gr.jump; });
  const bars = new THREE.InstancedMesh(withSway(new THREE.BoxGeometry(1, 0.1, 0.12), bp, ba, bph, bj), swayMaterial(std('#2a5bd0')), multi.length);
  multi.forEach((gr, k) => {
    const a = people[gr.ids[0]], b = people[gr.ids[gr.ids.length - 1]];
    const len = Math.hypot(b.x - a.x, b.z - a.z) + 0.4;
    const ry = Math.atan2(gr.axis[0], gr.axis[2]);
    m4.compose(p.set((a.x + b.x) / 2, gr.pivot[1] + 1.42, (a.z + b.z) / 2), q.setFromAxisAngle(up, ry), new THREE.Vector3(len, 1, 1));
    bars.setMatrixAt(k, m4);
  });
  for (const m of [...meshes, bars]) { m.frustumCulled = false; m.receiveShadow = true; g.add(m); }
  return N;
}

function buildVenue(g) {
  const r = rng(77);
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(600, 600), std('#4f7a44', { roughness: 1 }));
  ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; g.add(ground);
  const pitTex = canvasTex(1024, 1024, (c, w, h) => { // 무대 앞 동심원 무늬 포장
    c.fillStyle = '#cdc7bc'; c.fillRect(0, 0, w, h);
    c.strokeStyle = '#a9a398';
    for (let rr = 40; rr < 512; rr += 62) { c.lineWidth = rr % 124 < 62 ? 10 : 5; c.beginPath(); c.arc(512, 512, rr, 0, Math.PI * 2); c.stroke(); }
    c.lineWidth = 3; c.strokeStyle = 'rgba(120,112,100,0.5)';
    for (let k = 0; k < 48; k++) { const a = (k / 48) * Math.PI * 2; c.beginPath(); c.moveTo(512 + Math.cos(a) * 60, 512 + Math.sin(a) * 60); c.lineTo(512 + Math.cos(a) * 512, 512 + Math.sin(a) * 512); c.stroke(); }
  });
  const pit = new THREE.Mesh(new THREE.CircleGeometry(R0, 64), std('#ffffff', { map: pitTex }));
  pit.rotation.x = -Math.PI / 2; pit.position.y = 0.01; pit.receiveShadow = true; g.add(pit);
  // 계단식 객석 (콘크리트 단 + 단 앞면)
  const topMat = std('#bdb8ae'), riserMat = std('#9d998f', { side: THREE.DoubleSide });
  for (let i = 0; i < NT; i++) {
    const rin = R0 + i * TD, top = (i + 1) * TH;
    const ring = new THREE.Mesh(new THREE.RingGeometry(rin, rin + TD, 72, 1, -PHI - Math.PI / 2, 2 * PHI), topMat);
    ring.rotation.x = -Math.PI / 2; ring.position.y = top; ring.receiveShadow = true; g.add(ring);
    const riser = new THREE.Mesh(new THREE.CylinderGeometry(rin, rin, TH, 72, 1, true, -PHI, 2 * PHI), riserMat);
    riser.position.y = top - TH / 2; g.add(riser);
  }
  const walk = new THREE.Mesh(new THREE.RingGeometry(R1, RMAX + 1.5, 72, 1, -PHI - Math.PI / 2, 2 * PHI), std('#cfcac0'));
  walk.rotation.x = -Math.PI / 2; walk.position.y = NT * TH; g.add(walk);
  const backRiser = new THREE.Mesh(new THREE.CylinderGeometry(RMAX + 1.5, RMAX + 1.5, NT * TH, 72, 1, true, -PHI, 2 * PHI), riserMat);
  backRiser.position.y = (NT * TH) / 2; g.add(backRiser);
  // 객석 맨 위 파란 가림막 + 계단 통로 표시
  const blue = std('#1f4fbf', { side: THREE.DoubleSide });
  const rim = new THREE.Mesh(new THREE.CylinderGeometry(RMAX + 1.4, RMAX + 1.4, 1.2, 72, 1, true, -PHI, 2 * PHI), blue);
  rim.position.y = NT * TH + 0.6; g.add(rim);
  const pitWall = new THREE.Mesh(new THREE.CylinderGeometry(R0 - 0.1, R0 - 0.1, 1.0, 72, 1, true, -PHI, 2 * PHI), blue);
  pitWall.position.y = 0.5; g.add(pitWall);
  const aisleMat = std('#e4e0d8');
  for (const a of AISLES) for (let i = 0; i < NT; i++) {
    const rr = R0 + i * TD + TD / 2;
    const s = box(g, 1.1, 0.02, TD - 0.1, Math.sin(a) * rr, (i + 1) * TH + 0.01, Math.cos(a) * rr, aisleMat, false);
    s.rotation.y = a;
  }
  // 객석 양 끝 옆벽 (계단 모양 단면)
  const sideMat = std('#a9a59c', { side: THREE.DoubleSide });
  for (const s of [-1, 1]) {
    const shape = new THREE.Shape();
    shape.moveTo(R0, 0);
    for (let i = 0; i < NT; i++) { shape.lineTo(R0 + i * TD, (i + 1) * TH); shape.lineTo(R0 + (i + 1) * TD, (i + 1) * TH); }
    shape.lineTo(RMAX + 1.5, NT * TH); shape.lineTo(RMAX + 1.5, 0); shape.lineTo(R0, 0);
    const wall = new THREE.Mesh(new THREE.ShapeGeometry(shape), sideMat);
    wall.rotation.y = s * PHI - Math.PI / 2;
    g.add(wall);
  }
  // 주변 숲 + 멀리 건물
  const trunk = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.25, 0.35, 4, 6), std('#5e4532'), 160);
  const crown = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(3.2, 1), std('#3f7a3a', { flatShading: true }), 160);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3(), p = new THREE.Vector3(), col = new THREE.Color();
  let nt = 0;
  for (let k = 0; k < 160; k++) {
    const a = r() * Math.PI * 2, rr = RMAX + 8 + r() * 40;
    if (Math.cos(a) < -0.2 && rr < 70) continue; // 무대 뒤는 비워 둔다
    const i = nt++;
    const s = 0.8 + r() * 0.9, x = Math.sin(a) * rr, z = Math.cos(a) * rr, base = rr < RMAX + 20 ? NT * TH * 0.3 : 0;
    trunk.setMatrixAt(i, m4.compose(p.set(x, base + 2 * s, z), q.identity(), sc.set(s, s, s)));
    crown.setMatrixAt(i, m4.compose(p.set(x, base + 6 * s, z), q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), r() * 6), sc.set(s, s * 1.2, s)));
    crown.setColorAt(i, col.set(['#3f7a3a', '#4c8a43', '#356b31'][i % 3]));
  }
  trunk.count = crown.count = nt;
  g.add(trunk, crown);
  for (let i = 0; i < 9; i++) {
    const a = -1.2 + i * 0.3 + Math.PI, rr = 120 + r() * 40;
    box(g, 20 + r() * 20, 14 + r() * 20, 16, Math.sin(a) * rr, 12, Math.cos(a) * rr, std(['#c9c6be', '#b7b9bc', '#d5d0c4'][i % 3]), false);
  }
}

function buildStage(g, performers) {
  const deckMat = std('#c9c3b8'), dark = std('#22252a'), stone = std('#b3afa8', { roughness: 0.9 });
  const sc = (STAGE.z0 + STAGE.z1) / 2;
  box(g, STAGE.hw * 2, STAGE.h, STAGE.z1 - STAGE.z0, 0, STAGE.h / 2, sc, deckMat);
  box(g, THRUST.hw * 2, STAGE.h, THRUST.z1 - THRUST.z0, 0, STAGE.h / 2, (THRUST.z0 + THRUST.z1) / 2, deckMat);
  box(g, STAGE.hw * 2, 0.35, 0.7, 0, 0.175, STAGE.z1 + 0.35, stone);   // 무대 앞 낮은 화강암 단
  const skirt = std('#1f4fbf', { emissive: '#1f4fbf', emissiveIntensity: 0.3 });
  box(g, STAGE.hw * 2, 0.25, 0.05, 0, STAGE.h - 0.2, STAGE.z1 + 0.03, skirt, false);
  // 밴드·코러스 단 (뒤쪽)
  box(g, 20, 0.5, 3.6, 0, STAGE.h + 0.25, -12.8, dark);
  box(g, 20, 1.0, 2.2, 0, STAGE.h + 0.5, -15.2, dark);

  // ── 노천극장의 상징: 무대 뒤 흰 패널 벽 + 위로 펼쳐진 셸 천장 ──
  const panelTex = canvasTex(256, 256, (c, w, h) => {
    c.fillStyle = '#f1f0ec'; c.fillRect(0, 0, w, h);
    c.fillStyle = 'rgba(0,0,0,0.08)'; for (let x = 0; x <= w; x += 64) c.fillRect(x, 0, 2, h);
    c.fillStyle = 'rgba(0,0,0,0.05)'; c.fillRect(0, h * 0.45, w, 2);
    c.fillStyle = '#2f5fae'; c.fillRect(0, h - 10, w, 10);               // 패널 아래 파란 줄
  });
  panelTex.wrapS = THREE.RepeatWrapping;
  const wallPanel = (x1, z1, x2, z2, hgt) => {
    const len = Math.hypot(x2 - x1, z2 - z1);
    const tex = panelTex.clone(); tex.repeat.set(len / 4, 1); tex.needsUpdate = true;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(len, hgt), std('#ffffff', { map: tex, side: THREE.DoubleSide, roughness: 0.6 }));
    m.position.set((x1 + x2) / 2, STAGE.h + hgt / 2, (z1 + z2) / 2);
    m.rotation.y = -Math.atan2(z2 - z1, x2 - x1);
    m.castShadow = true; m.receiveShadow = true;
    g.add(m);
  };
  wallPanel(-6, WALL_Z, 6, WALL_Z, 6.9);                                  // 가운데 벽
  const wing = [[6, WALL_Z, 6.4], [8.2, WALL_Z + 0.7, 5.8], [10.2, WALL_Z + 1.9, 5.1], [12, WALL_Z + 3.5]];
  for (const sgn of [-1, 1]) for (let k = 0; k < 3; k++) {             // 양옆으로 꺾이며 앞으로 나오는 날개 패널
    const [x1, z1, hgt] = wing[k], [x2, z2] = wing[k + 1];
    wallPanel(sgn * x1, z1, sgn * x2, z2, hgt);
  }
  for (const sgn of [-1, 1]) box(g, 2.4, 3.4, 2.8, sgn * 13.6, 1.7, WALL_Z + 4.6, stone); // 양 끝 화강암 받침

  // 셸 천장 (아랫면 흰 패널 + 방사형 회색 보 + 청록색 테두리)
  const NU = 28, NV = 14, pos = [], uvs = [], idx = [];
  for (let j = 0; j <= NV; j++) for (let i = 0; i <= NU; i++) {
    const p = canopyPoint(-1 + (2 * i) / NU, j / NV);
    pos.push(p.x, p.y, p.z); uvs.push(i / NU * 6, j / NV * 3);
  }
  for (let j = 0; j < NV; j++) for (let i = 0; i < NU; i++) {
    const a = j * (NU + 1) + i, b = a + 1, c = a + NU + 1, d = c + 1;
    idx.push(a, c, b, b, c, d);
  }
  const shellGeo = new THREE.BufferGeometry();
  shellGeo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  shellGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  shellGeo.setIndex(idx); shellGeo.computeVertexNormals();
  const ceilTex = canvasTex(128, 128, (c, w, h) => {
    c.fillStyle = '#ecebe6'; c.fillRect(0, 0, w, h);
    c.strokeStyle = 'rgba(0,0,0,0.1)'; c.lineWidth = 1;
    for (let x = 0; x <= w; x += 16) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, h); c.stroke(); }
    for (let y = 0; y <= h; y += 16) { c.beginPath(); c.moveTo(0, y); c.lineTo(w, y); c.stroke(); }
  });
  ceilTex.wrapS = ceilTex.wrapT = THREE.RepeatWrapping;
  const shell = new THREE.Mesh(shellGeo, std('#ffffff', { map: ceilTex, side: THREE.DoubleSide, roughness: 0.7 }));
  shell.castShadow = true; shell.receiveShadow = true;
  g.add(shell);
  const beamMat = std('#9f9d97', { roughness: 0.6 });
  const beam = (p1, p2, t = 0.18) => {
    const d = p2.clone().sub(p1), len = d.length();
    const m = new THREE.Mesh(new THREE.BoxGeometry(t, t, len), beamMat);
    m.position.copy(p1).add(p2).multiplyScalar(0.5);
    m.lookAt(p2.clone().add(g.position));
    g.add(m);
  };
  const under = (u, v) => canopyPoint(u, v).add(new THREE.Vector3(0, -0.12, 0));
  for (const u of [-1, -0.62, -0.28, 0.28, 0.62, 1]) for (let k = 0; k < 6; k++) beam(under(u * 0.55 + u * 0.45 * (k / 6), k / 6), under(u * 0.55 + u * 0.45 * ((k + 1) / 6), (k + 1) / 6));
  for (let k = 0; k < 8; k++) beam(under(0, k / 8), under(0, (k + 1) / 8));
  for (const v of [0.35, 0.7]) for (let k = 0; k < 12; k++) beam(under(-1 + k / 6, v), under(-1 + (k + 1) / 6, v), 0.12);
  for (const [u, v] of [[-0.4, 0.45], [0.4, 0.45], [-0.25, 0.72], [0.25, 0.72]]) {   // 조명 걸이대
    const p = under(u, v); box(g, 5, 0.25, 0.3, p.x, p.y - 0.9, p.z, dark, false);
  }
  const teal = std('#4f9a8e', { side: THREE.DoubleSide, roughness: 0.5 });
  const rim = (pts) => { // 가장자리 띠 (두께 0.7)
    const v = [], ix = [];
    pts.forEach((p, i) => { v.push(p.x, p.y + 0.15, p.z, p.x, p.y - 0.55, p.z); if (i) { const a = (i - 1) * 2; ix.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } });
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); geo.setIndex(ix); geo.computeVertexNormals();
    g.add(new THREE.Mesh(geo, teal));
  };
  rim(Array.from({ length: 29 }, (_, i) => canopyPoint(-1 + i / 14, 1)));
  for (const u of [-1, 1]) rim(Array.from({ length: 15 }, (_, i) => canopyPoint(u, i / 14)));
  for (const x of [-9, -5, -1.5, 1.5, 5, 9]) box(g, 0.25, 1.4, 0.6, x, 9.1, WALL_Z - 0.5, std('#f4f4f2'), false); // 지붕 뒤 흰 핀

  // LED 대형 화면 (벽 앞) + 앞 트러스에 보조 화면·현수막
  const screenTex = canvasTex(1024, 360, (c, w, h) => {
    const grd = c.createLinearGradient(0, 0, w, h);
    grd.addColorStop(0, '#0b2a6b'); grd.addColorStop(1, '#2f6fe0');
    c.fillStyle = grd; c.fillRect(0, 0, w, h);
    c.fillStyle = '#ffffff'; c.textAlign = 'center';
    c.font = 'bold 150px Georgia, serif'; c.fillText('AKARAKA', w / 2, 200);
    c.font = '44px "Malgun Gothic",sans-serif'; c.fillText('2014 YONSEI · 아카라카를 온누리에', w / 2, 290);
  });
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(11, 4), new THREE.MeshBasicMaterial({ map: screenTex }));
  screen.position.set(0, 5.4, WALL_Z + 0.15); g.add(screen);
  for (const s of [-1, 1]) {
    const side = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 2.1), new THREE.MeshBasicMaterial({ map: screenTex }));
    side.position.set(s * 10.4, 7.6, -4.15); g.add(side);
  }
  const header = canvasTex(1024, 96, (c, w, h) => {
    c.fillStyle = '#1f4fbf'; c.fillRect(0, 0, w, h);
    c.fillStyle = '#fff'; c.font = 'bold 60px Georgia, serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText('YONSEI AKARAKA', w / 2, h / 2 + 4);
  });
  const hdr = new THREE.Mesh(new THREE.PlaneGeometry(10, 0.9), new THREE.MeshBasicMaterial({ map: header }));
  hdr.position.set(0, 9.2, -3.7); g.add(hdr);
  // 앞 트러스, 스피커
  const metal = std('#8d939a', { metalness: 0.6, roughness: 0.35 });
  for (const s of [-1, 1]) {
    box(g, 0.4, 10, 0.4, s * 12.6, 5, -4, metal);
    for (let k = 0; k < 4; k++) box(g, 1.4, 1.1, 1.1, s * 13.8, STAGE.h + 0.55 + k * 1.15, -4.5, dark);
  }
  box(g, 25.6, 0.5, 0.5, 0, 10, -4, metal);

  // 조명: 위에서 내려오며 좌우로 움직이는 빛줄기
  const beams = [];
  ['#5aa0ff', '#ffffff', '#b07dff', '#5aa0ff', '#ffffff', '#b07dff'].forEach((c, i) => {
    const cone = new THREE.Mesh(new THREE.ConeGeometry(2.2, 9.5, 24, 1, true), new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0.16, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
    cone.geometry.translate(0, -4.75, 0);
    const pivot = new THREE.Group();
    pivot.position.set(-10 + i * 4, 9.7, -4.2); pivot.add(cone); g.add(pivot);
    beams.push({ pivot, cone, phase: i * 0.9 });
  });

  // 악기
  const drumMat = std('#c23b3b', { roughness: 0.4 }), chrome = std('#c9ccd0', { metalness: 0.8, roughness: 0.25 }), brass = std('#d4a93c', { metalness: 0.7, roughness: 0.3 });
  const by = STAGE.h + 0.5; // 밴드 단 높이
  const bass = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, 0.4, 20), drumMat);
  bass.rotation.x = Math.PI / 2; bass.position.set(0, by + 0.38, -12.1); g.add(bass);
  for (const [x, z, rr] of [[-0.55, -12.3, 0.2], [0.5, -12.4, 0.18], [0.3, -12.0, 0.17]]) {
    const t = new THREE.Mesh(new THREE.CylinderGeometry(rr, rr, 0.2, 16), drumMat); t.position.set(x, by + 0.75, z); g.add(t);
  }
  for (const [x, z] of [[-0.9, -12.0], [0.95, -12.2]]) {
    box(g, 0.03, 1.1, 0.03, x, by + 0.55, z, chrome, false);
    const cy = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.01, 20), brass); cy.position.set(x, by + 1.12, z); g.add(cy);
  }
  box(g, 1.2, 0.08, 0.34, -6.5, by + 0.95, -12.2, dark);                    // 키보드
  for (const s of [-1, 1]) box(g, 0.04, 0.95, 0.04, -6.5 + s * 0.45, by + 0.47, -12.2, chrome, false);
  for (const x of [-1.6, 1.6, -4.5, 4.5]) box(g, 0.03, 1.6, 0.03, x, STAGE.h + 0.8, -3.4, chrome, false); // 응원단 마이크 스탠드

  // ── 공연자 ──
  const add = (color, opts, x, y, z, role, extra = {}) => {
    const av = makeAvatar(color, opts);
    av.group.position.set(x, y, z);
    av.group.scale.setScalar(extra.scale || 1);
    g.add(av.group);
    performers.push({ av, role, x, y, z, ...extra });
    return av;
  };
  const guitar = (av, color) => {
    const gt = new THREE.Group();
    gt.position.set(0.05, 1.0, 0.24); gt.rotation.z = -0.5;
    gt.add(new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.42, 0.07), std(color, { roughness: 0.35 })));
    const neck = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.6, 0.04), std('#3a2a1e'));
    neck.position.y = 0.5; gt.add(neck);
    av.body.add(gt);
  };
  // 응원단장 (돌출 무대 끝) + 응원단 (무대 앞줄, 흰색·파란색 단복)
  add('#14307a', {}, 0, STAGE.h, 3.2, 'leader', { scale: 1.08 });
  [-7.5, -5, -2.5, 2.5, 5, 7.5].forEach((x, i) => {
    const girl = i % 2 === 1;
    add(i % 2 ? '#f4f4f4' : '#1f4fbf', girl ? { longHair: true, skirt: true, skirtColor: '#1f4fbf' } : {}, x, STAGE.h, -3.0, 'cheer', { delay: 0 });
  });
  // 밴드: 드럼(앉음), 기타, 베이스, 키보드
  add('#2b2b2b', {}, 0, by, -12.9, 'drum');
  guitar(add('#3b3b3b', {}, -3.2, by, -12.4, 'guitar'), '#b5352b');
  guitar(add('#3b4d6b', {}, 3.2, by, -12.4, 'guitar'), '#151515');
  add('#5a3b6b', { longHair: true }, -6.5, by, -12.9, 'keys');
  // 코러스: 뒤 높은 단에 흰 옷
  for (const x of [-9, -7.6, -6.2, 6.2, 7.6, 9]) add('#f2f2f2', x > 0 ? { longHair: true, skirt: true, skirtColor: '#1c1c1c' } : {}, x, STAGE.h + 1.0, -15.2, 'chorus');
  return beams;
}

// 축제 조명: 객석 위 조명탑 4개, 무대·객석을 비추는 스포트라이트, 공연장 전체를 밝히는 빛, 전구 장식
function buildFestivalLights(g) {
  const lights = new THREE.Group();
  lights.visible = false;
  g.add(lights);
  const hemi = new THREE.HemisphereLight('#cfdcff', '#fff4e0', 0);
  lights.add(hemi);
  const spots = [];
  const spot = (color, from, to, angle) => {
    const s = new THREE.SpotLight(color, 0, 0, angle, 0.5, 0);
    s.position.set(...from); s.target.position.set(...to);
    lights.add(s, s.target);
    spots.push(s);
  };
  // 조명탑 (객석 양옆 위) → 무대와 객석
  const towerMat = std('#8d939a', { metalness: 0.6, roughness: 0.35 });
  const panel = new THREE.MeshBasicMaterial({ color: '#fffbe8' });
  for (const [phi, aim] of [[-1.45, [0, 3, -8]], [1.45, [0, 3, -8]], [-0.75, [0, 6, 28]], [0.75, [0, 6, 28]]]) {
    const rr = RMAX + 3, x = Math.sin(phi) * rr, z = Math.cos(phi) * rr, base = NT * TH;
    box(g, 0.5, 18, 0.5, x, base + 9, z, towerMat);
    const head = box(g, 3.2, 1.6, 0.4, x, base + 18.5, z, panel, false);
    head.rotation.y = Math.atan2(aim[0] - x, aim[2] - z); // 조명판이 비추는 쪽을 향하게
    spot('#ffffff', [x, base + 18.5, z], aim, 0.55);
  }
  spot('#dfe8ff', [0, 11, -6], [0, 4, 30], 0.9);   // 무대 천장 아래에서 객석으로
  spot('#fff1dc', [0, 14, 10], [0, 1.4, -8], 0.5);  // 객석 쪽에서 무대로
  // 전구 장식: 객석 맨 위 가림막과 지붕 아치를 따라
  const bulbMat = new THREE.MeshBasicMaterial({ color: '#ffe9b0' });
  const pts = [];
  for (let a = -PHI; a <= PHI; a += 1.4 / (RMAX + 1.4)) pts.push([Math.sin(a) * (RMAX + 1.4), NT * TH + 1.3, Math.cos(a) * (RMAX + 1.4)]);
  for (let a = -PHI; a <= PHI; a += 1.2 / R0) pts.push([Math.sin(a) * (R0 - 0.1), 1.05, Math.cos(a) * (R0 - 0.1)]);
  for (let u = -1; u <= 1.001; u += 0.035) { const p = canopyPoint(u, 1); pts.push([p.x, p.y - 0.65, p.z]); } // 셸 천장 앞 가장자리
  const bulbs = new THREE.InstancedMesh(new THREE.SphereGeometry(0.12, 6, 5), bulbMat, pts.length);
  const m4 = new THREE.Matrix4();
  pts.forEach((p, i) => bulbs.setMatrixAt(i, m4.makeTranslation(p[0], p[1], p[2])));
  bulbs.frustumCulled = false;
  g.add(bulbs);
  return { lights, hemi, spots, bulbMat };
}

export function buildAkaraka(scene) {
  const g = new THREE.Group();
  g.position.set(OX, 0, OZ);
  scene.add(g);
  buildVenue(g);
  const crowd = buildCrowd(g);
  const performers = [];
  const beams = buildStage(g, performers);
  const { lights, hemi, spots, bulbMat } = buildFestivalLights(g);
  let night = 0;
  const W = 2 * (RMAX + 10);
  const local = (x, z) => ({ x: x - OX, z: z - OZ });
  return {
    id: 'R5', name: '아카라카', where: '신촌 노천극장', exitTo: '101', camMax: 45, outdoor: true, h: 100, outfit: 'akaraka',
    youtube: 'bnXrhfh12g0', crowd,
    ox: OX, oz: OZ, w: W, d: W, colliders: [], heights: [], seats: [],
    spawn: { x: OX, z: OZ + R1 + 2.5, yaw: 0 }, // 객석 맨 위 통로에서 무대를 내려다보며 시작
    // 걸을 수 있는 높이: 무대(올라갈 수 없음), 계단식 객석, 맨 위 통로
    heightFn(wx, wz) {
      const { x, z } = local(wx, wz);
      if (Math.abs(x) < STAGE.hw && z > STAGE.z0 && z < STAGE.z1) return STAGE.h;
      if (Math.abs(x) < THRUST.hw && z > THRUST.z0 && z < THRUST.z1) return STAGE.h;
      const rr = Math.hypot(x, z), phi = Math.atan2(x, z);
      if (Math.abs(phi) <= PHI && rr >= R0) {
        if (rr < R1) return (Math.floor((rr - R0) / TD) + 1) * TH;
        return NT * TH;
      }
      return 0;
    },
    // 공연장 밖으로 나가지 않게
    clamp(wx, wz) {
      let { x, z } = local(wx, wz);
      const rr = Math.hypot(x, z);
      if (rr > RMAX) { x *= RMAX / rr; z *= RMAX / rr; }
      if (z < STAGE.z0 - 2) z = STAGE.z0 - 2;
      return { x: x + OX, z: z + OZ };
    },
    // 밤 조명: 어두울수록 공연장 전체 조명·조명탑·전구 장식을 밝힌다 (공연장 안에 있을 때만 켬)
    setLighting(n, active) {
      night = n;
      lights.visible = active;
      hemi.intensity = 0.35 + 1.25 * n;
      for (const s of spots) s.intensity = 0.6 + 3.2 * n;
      bulbMat.color.set('#ffe9b0').multiplyScalar(0.55 + 0.45 * n);
    },
    updateNpcs(dt, now) {
      const t = now / 1000, w = (BPM / 60) * Math.PI; // 한 박에 한쪽으로
      sway.uTime.value = ((now / 1000) % 3600) * w; // 1시간마다 되감음: 큰 값은 GPU 정밀도 때문에 멈춘 것처럼 보임
      const beat = t * w * 2;
      for (const p of performers) {
        const a = p.av;
        animateAvatar(a, dt, false, false, p.role === 'drum' ? 1 : 0);
        if (p.role === 'leader' || p.role === 'cheer') {
          // 응원 동작: 4박 단위로 팔 위로 → 옆으로 → 앞으로 찌르기 → 박수
          const bar = Math.floor(beat / (Math.PI * 2)) % 4, s = Math.abs(Math.sin(beat / 2));
          const amp = p.role === 'leader' ? 1.15 : 1;
          if (bar === 0) { a.armL.rotation.x = a.armR.rotation.x = -2.9 * s * amp; a.armL.rotation.z = a.armR.rotation.z = 0; }
          else if (bar === 1) { a.armL.rotation.x = a.armR.rotation.x = 0; a.armL.rotation.z = -1.5 * s * amp; a.armR.rotation.z = 1.5 * s * amp; }
          else if (bar === 2) { a.armL.rotation.x = -1.6 * s * amp; a.armR.rotation.x = -1.6 * (1 - s) * amp; a.armL.rotation.z = a.armR.rotation.z = 0; }
          else { a.armL.rotation.x = a.armR.rotation.x = -1.2; a.armL.rotation.z = 0.5 * s; a.armR.rotation.z = -0.5 * s; }
          a.group.position.y = p.y + (p.role === 'leader' ? 0.18 : 0.08) * Math.abs(Math.sin(beat));
          a.legL.rotation.x = 0.25 * Math.sin(beat); a.legR.rotation.x = -0.25 * Math.sin(beat);
        } else if (p.role === 'drum') {
          a.armL.rotation.x = -1.0 - 0.5 * Math.abs(Math.sin(beat * 2));
          a.armR.rotation.x = -1.0 - 0.5 * Math.abs(Math.cos(beat * 2));
        } else if (p.role === 'guitar') {
          a.body.rotation.x = 0.06 * Math.sin(beat);
          a.armR.rotation.x = -0.7 + 0.25 * Math.sin(beat * 4); a.armL.rotation.x = -1.1; a.armL.rotation.z = 0.5;
        } else if (p.role === 'keys') {
          a.armL.rotation.x = a.armR.rotation.x = -0.9 + 0.1 * Math.sin(beat * 3);
        } else if (p.role === 'chorus') {
          a.body.rotation.z = 0.08 * Math.sin(t * w);
          a.armL.rotation.x = a.armR.rotation.x = -0.3;
        }
      }
      for (const b of beams) {
        b.cone.material.opacity = 0.14 + 0.22 * night;
        b.pivot.rotation.z = 0.5 * Math.sin(t * 0.9 + b.phase);
        b.pivot.rotation.x = 0.35 + 0.2 * Math.sin(t * 0.6 + b.phase);
      }
    },
  };
}
