// 배달 음식 3D 모델. pieces는 한 입씩 사라지는 조각들.
import * as THREE from 'three';

export const FOOD_INFO = {
  dd: { name: '디디치킨', bites: 12 },
  perilla: { name: '깻잎치킨', bites: 8 },
  jeyuk: { name: '장군제육', bites: 10 },
};

const M = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.7, ...o });
const paper = M('#f6f3ec', { roughness: 0.9 });
const fried = M('#c98634', { flatShading: true });
const friedDark = M('#b06f27', { flatShading: true });
const sauced = M('#b2381a', { roughness: 0.35, flatShading: true });
const fryMat = M('#f2c14e');
const tteokMat = M('#f1e3c2', { roughness: 0.5 });
const greenOnion = M('#5aa83a'), whiteOnion = M('#eef3e2');
const leafMat = M('#3f7d2e', { side: THREE.DoubleSide, roughness: 0.6 });
const meatMat = M('#8f2f14', { roughness: 0.45 });
const onionMat = M('#efe6d2', { roughness: 0.5 });
const chiliMat = M('#3f8f2a', { roughness: 0.4 });
const garlicMat = M('#f4efe0', { roughness: 0.5 });
const lettuceMat = M('#79c04f', { side: THREE.DoubleSide, roughness: 0.6 });
const blackTray = M('#1d1d1f', { roughness: 0.4 });

const chunkGeo = new THREE.IcosahedronGeometry(0.03, 1);
const rand = (a, b) => a + Math.random() * (b - a);

// 뚜껑 없는 종이 상자
function paperBox(w, h, d) {
  const g = new THREE.Group();
  const t = 0.004;
  const add = (sw, sh, sd, x, y, z) => { const m = new THREE.Mesh(new THREE.BoxGeometry(sw, sh, sd), paper); m.position.set(x, y, z); m.castShadow = true; g.add(m); };
  add(w, t, d, 0, t / 2, 0);
  add(w, h, t, 0, h / 2, -d / 2); add(w, h, t, 0, h / 2, d / 2);
  add(t, h, d, -w / 2, h / 2, 0); add(t, h, d, w / 2, h / 2, 0);
  return g;
}
function chunk(mat, x, y, z) {
  const m = new THREE.Mesh(chunkGeo, mat);
  m.position.set(x, y, z);
  m.scale.set(rand(1, 1.4), rand(0.7, 0.9), rand(0.9, 1.2));
  m.rotation.set(rand(0, 3), rand(0, 3), rand(0, 3));
  return m;
}
function stick(mat, len, r, x, y, z) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(r, r, len), mat);
  m.position.set(x, y, z);
  m.rotation.set(rand(-0.3, 0.3), rand(0, 3.14), rand(-0.3, 0.3));
  return m;
}
// 상자 안을 cols×rows 칸으로 나눠 한 칸 = 한 입
function cells(w, d, n) {
  const cols = Math.ceil(Math.sqrt(n * (w / d))), rows = Math.ceil(n / cols), out = [];
  for (let i = 0; i < n; i++) out.push([(-w / 2) + (w / cols) * ((i % cols) + 0.5), (-d / 2) + (d / rows) * (Math.floor(i / cols) + 0.5)]);
  return out;
}

export function makeFood(type) {
  const group = new THREE.Group();
  const pieces = [];
  const W = 0.2, H = 0.06, Dp = 0.15;
  if (type === 'dd') {
    // 디디치킨 홈세트: ① 감자튀김+후라이드 ② 떡+양념 ③ 파채 치킨, 치킨무
    const kinds = ['fries', 'tteok', 'pa'];
    kinds.forEach((k, bi) => {
      const bx = (bi - 1) * (W + 0.02);
      const b = paperBox(W, H, Dp); b.position.x = bx; group.add(b);
      for (const [cx, cz] of cells(W - 0.03, Dp - 0.03, 4)) {
        const p = new THREE.Group(); p.position.set(bx + cx, 0.02, cz);
        if (k === 'fries') {
          p.add(chunk(fried, 0, 0.012, 0), chunk(friedDark, 0.02, 0.02, 0.01));
          for (let i = 0; i < 5; i++) p.add(stick(fryMat, 0.07, 0.008, rand(-0.02, 0.02), 0.03 + i * 0.004, rand(-0.02, 0.02)));
        } else if (k === 'tteok') {
          p.add(chunk(sauced, 0, 0.012, 0), chunk(sauced, 0.018, 0.02, -0.01));
          for (let i = 0; i < 2; i++) { const t = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.05, 8), tteokMat); t.rotation.set(Math.PI / 2, 0, rand(0, 3)); t.position.set(rand(-0.02, 0.02), 0.03, rand(-0.02, 0.02)); p.add(t); }
          p.add(stick(greenOnion, 0.04, 0.004, 0, 0.04, 0));
        } else {
          p.add(chunk(fried, 0, 0.012, 0), chunk(fried, -0.018, 0.018, 0.01));
          for (let i = 0; i < 10; i++) p.add(stick(i % 3 ? greenOnion : whiteOnion, 0.07, 0.003, rand(-0.02, 0.02), 0.035 + rand(0, 0.01), rand(-0.02, 0.02)));
        }
        group.add(p); pieces.push(p);
      }
    });
    const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.03, 0.05, 16), paper);
    cup.position.set(0, 0.025, -Dp / 2 - 0.06); group.add(cup);
    const mu = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.01, 16), M('#f2efc8'));
    mu.position.set(0, 0.045, -Dp / 2 - 0.06); group.add(mu);
  } else if (type === 'perilla') {
    // 깻잎치킨: 양념 치킨 위에 깻잎
    const b = paperBox(0.26, 0.07, 0.18); group.add(b);
    for (const [cx, cz] of cells(0.22, 0.14, 8)) {
      const p = new THREE.Group(); p.position.set(cx, 0.02, cz);
      p.add(chunk(sauced, 0, 0.012, 0), chunk(sauced, 0.015, 0.022, 0.008));
      for (let i = 0; i < 3; i++) {
        const leaf = new THREE.Mesh(new THREE.PlaneGeometry(0.03, 0.03), leafMat);
        leaf.rotation.set(-Math.PI / 2 + rand(-0.4, 0.4), 0, rand(0, 3)); leaf.position.set(rand(-0.015, 0.015), 0.04 + i * 0.002, rand(-0.015, 0.015));
        p.add(leaf);
      }
      group.add(p); pieces.push(p);
    }
  } else if (type === 'jeyuk') {
    // 장군제육: 검은 용기 제육볶음 + 고추 + 마늘 + 쌈 채소, 공깃밥
    const tray = new THREE.Group(); group.add(tray);
    const base = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.012, 0.17), blackTray); base.position.y = 0.006; tray.add(base);
    for (const [sx, sy, sz, x, z] of [[0.24, 0.045, 0.006, 0, -0.085], [0.24, 0.045, 0.006, 0, 0.085], [0.006, 0.045, 0.17, -0.12, 0], [0.006, 0.045, 0.17, 0.12, 0]]) {
      const w = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), blackTray); w.position.set(x, 0.022, z); tray.add(w);
    }
    for (const [cx, cz] of cells(0.2, 0.13, 6)) {
      const p = new THREE.Group(); p.position.set(cx, 0.015, cz);
      for (let i = 0; i < 4; i++) {
        const strip = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.007, 0.018), meatMat);
        strip.position.set(rand(-0.015, 0.015), 0.005 + i * 0.006, rand(-0.015, 0.015)); strip.rotation.set(rand(-0.3, 0.3), rand(0, 3), rand(-0.2, 0.2));
        p.add(strip);
      }
      const on = new THREE.Mesh(new THREE.TorusGeometry(0.012, 0.003, 4, 8, Math.PI), onionMat);
      on.rotation.set(Math.PI / 2, 0, rand(0, 3)); on.position.y = 0.03; p.add(on);
      group.add(p); pieces.push(p);
    }
    // 고추·마늘 반찬 접시
    const dish = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.04, 0.015, 20), M('#ffffff', { roughness: 0.3 }));
    dish.position.set(0.18, 0.008, -0.05); group.add(dish);
    const chili = new THREE.Group(); chili.position.set(0.18, 0.02, -0.06);
    for (const dz of [-0.012, 0.012]) { const c = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.004, 0.07, 8), chiliMat); c.rotation.set(Math.PI / 2, 0, 0.3); c.position.z = dz; chili.add(c); }
    const garlic = new THREE.Group(); garlic.position.set(0.18, 0.02, -0.02);
    for (let i = 0; i < 4; i++) { const g = new THREE.Mesh(new THREE.SphereGeometry(0.008, 8, 6), garlicMat); g.position.set(rand(-0.02, 0.02), 0, rand(-0.01, 0.01)); garlic.add(g); }
    group.add(chili, garlic);
    // 쌈 채소
    const lettuce = [];
    for (let i = 0; i < 2; i++) {
      const p = new THREE.Group(); p.position.set(0.18, 0.005 + i * 0.006, 0.07);
      const leaf = new THREE.Mesh(new THREE.CircleGeometry(0.045, 10), lettuceMat);
      leaf.rotation.set(-Math.PI / 2, 0, rand(0, 3)); leaf.scale.set(1, 1.3, 1); p.add(leaf);
      group.add(p); lettuce.push(p);
    }
    pieces.push(...lettuce, garlic, chili);
    // 공깃밥
    const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.032, 0.045, 20), M('#e9e9e9', { roughness: 0.3 }));
    bowl.position.set(-0.19, 0.022, 0.03);
    const rice = new THREE.Mesh(new THREE.SphereGeometry(0.043, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), M('#ffffff', { roughness: 0.9 }));
    rice.position.set(-0.19, 0.04, 0.03); rice.scale.y = 0.5;
    group.add(bowl, rice);
  }
  group.scale.setScalar(1.6); // 화면에서 잘 보이도록 약간 크게
  group.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  return {
    group,
    pieces,
    setLeft(n) { pieces.forEach((p, i) => { p.visible = i < n; }); },
  };
}
