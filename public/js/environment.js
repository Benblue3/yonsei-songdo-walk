// 송도 실제 시간·날씨 → 하늘, 해, 조명, 가로등, 비/눈. 화면 시계는 연도만 2014로 표시.
import * as THREE from 'three';

const LAT = 37.3826, LON = 126.669; // 연세대 국제캠퍼스
const WX_URL = `https://api.open-meteo.com/v1/forecast?latitude=${LAT}&longitude=${LON}` +
  '&current=temperature_2m,weather_code,cloud_cover,precipitation,wind_speed_10m' +
  '&daily=sunrise,sunset&timezone=Asia%2FSeoul&forecast_days=1';

// 테스트용: ?t=20:30 (시간 고정), ?wx=rain|snow|fog|clear (날씨 고정)
const params = new URLSearchParams(location.search);
const FORCE_T = params.get('t');
const FORCE_WX = params.get('wx');

const fmt = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Seoul', year: 'numeric', month: '2-digit', day: '2-digit',
  hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23',
});
function seoulNow() {
  const p = Object.fromEntries(fmt.formatToParts(new Date()).map((x) => [x.type, x.value]));
  let h = +p.hour, mi = +p.minute;
  if (FORCE_T && /^\d{1,2}:\d{2}$/.test(FORCE_T)) [h, mi] = FORCE_T.split(':').map(Number);
  return { mo: +p.month, d: +p.day, h, mi, s: +p.second };
}

const WX_TEXT = {
  0: '맑음', 1: '대체로 맑음', 2: '구름 조금', 3: '흐림', 45: '안개', 48: '안개',
  51: '이슬비', 53: '이슬비', 55: '이슬비', 56: '어는 이슬비', 57: '어는 이슬비',
  61: '비', 63: '비', 65: '강한 비', 66: '어는 비', 67: '어는 비',
  71: '눈', 73: '눈', 75: '많은 눈', 77: '싸락눈', 80: '소나기', 81: '소나기', 82: '강한 소나기',
  85: '눈 소나기', 86: '눈 소나기', 95: '뇌우', 96: '우박 뇌우', 99: '우박 뇌우',
};
function wxType(code) {
  if ([71, 73, 75, 77, 85, 86].includes(code)) return 'snow';
  if ((code >= 51 && code <= 67) || (code >= 80 && code <= 82) || code >= 95) return 'rain';
  if (code === 45 || code === 48) return 'fog';
  return 'clear';
}

const hm = (s) => { const [h, m] = s.slice(11, 16).split(':').map(Number); return h * 60 + m; };
function fallbackSun(mo, d) {
  // 위도 37.4° 근사: 낮 길이 12h ± 2.4h, 남중 약 12:35 KST
  const doy = Math.floor((Date.UTC(2014, mo - 1, d) - Date.UTC(2014, 0, 0)) / 864e5);
  const len = 720 + 144 * Math.sin((2 * Math.PI * (doy - 80)) / 365);
  return { rise: 755 - len / 2, set: 755 + len / 2, doy };
}

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const C = (h) => new THREE.Color(h);
const SKY = { day: C('#8ec5f2'), dusk: C('#f2a36b'), night: C('#0a1430'), overcast: C('#9aa4ae'), overcastNight: C('#151b26') };

export function createEnvironment(scene, renderer, campus) {
  const hemi = new THREE.HemisphereLight('#dfefff', '#6b6a55', 0.6);
  const sun = new THREE.DirectionalLight('#fff4e0', 2);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -90, right: 90, top: 90, bottom: -90, near: 1, far: 600 });
  sun.shadow.bias = -0.0005;
  const moon = new THREE.DirectionalLight('#9fb4ff', 0.2);
  scene.add(hemi, sun, sun.target, moon, moon.target);
  scene.fog = new THREE.Fog(SKY.day, 200, 1100);
  scene.background = SKY.day.clone();

  // 별
  const starGeo = new THREE.BufferGeometry();
  const sp = [];
  for (let i = 0; i < 1500; i++) {
    const t = Math.random() * Math.PI * 2, u = Math.random() * 0.95 + 0.05;
    const r = 1000, y = u * r, rr = Math.sqrt(r * r - y * y);
    sp.push(Math.cos(t) * rr, y, Math.sin(t) * rr);
  }
  starGeo.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3));
  const starMat = new THREE.PointsMaterial({ color: '#ffffff', size: 2, sizeAttenuation: false, transparent: true, opacity: 0, fog: false });
  const stars = new THREE.Points(starGeo, starMat);
  scene.add(stars);

  // 비/눈
  const N = 6000, BOX = 110, HGT = 60;
  const pGeo = new THREE.BufferGeometry();
  const pPos = new Float32Array(N * 3);
  for (let i = 0; i < N; i++) { pPos[i * 3] = (Math.random() - 0.5) * BOX; pPos[i * 3 + 1] = Math.random() * HGT; pPos[i * 3 + 2] = (Math.random() - 0.5) * BOX; }
  pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3));
  const pMat = new THREE.PointsMaterial({ color: '#b8c6dc', size: 0.12, transparent: true, opacity: 0.7, depthWrite: false });
  const precip = new THREE.Points(pGeo, pMat);
  precip.frustumCulled = false;
  precip.visible = false;
  scene.add(precip);

  const wx = { code: 0, temp: null, cloud: 20, precip: 0, wind: 0, rise: null, set: null, loaded: false };
  async function loadWeather() {
    try {
      const r = await fetch(WX_URL);
      const j = await r.json();
      Object.assign(wx, {
        code: j.current.weather_code, temp: j.current.temperature_2m, cloud: j.current.cloud_cover,
        precip: j.current.precipitation, wind: j.current.wind_speed_10m,
        rise: hm(j.daily.sunrise[0]), set: hm(j.daily.sunset[0]), loaded: true,
      });
    } catch (e) {
      console.warn('날씨 불러오기 실패', e);
    }
  }
  loadWeather();
  setInterval(loadWeather, 10 * 60 * 1000);

  const dateEl = document.getElementById('date'), timeEl = document.getElementById('time'), wxEl = document.getElementById('weather');
  const DAYS = ['일', '월', '화', '수', '목', '금', '토'];
  let hudT = 1, precipType = null;
  const col = new THREE.Color();

  let indoor = false;
  const INDOOR_BG = new THREE.Color('#1b1d21');
  return {
    setIndoor(v) { indoor = v; },
    night: 0, // 0 = 낮, 1 = 밤 (야외 공간 조명용)
    update(dt, px, pz) {
      if (indoor) {
        // 실내: 하늘·비·별 없이 천장 조명처럼 위에서 고르게 비춘다 (시계는 계속 갱신)
        scene.background.copy(INDOOR_BG);
        scene.fog.near = 400; scene.fog.far = 2000;
        sun.position.set(px + 6, 22, pz + 16);
        sun.target.position.set(px, 0, pz);
        sun.intensity = 1.5; sun.color.set('#fff6ea'); sun.castShadow = true;
        hemi.intensity = 1.05; hemi.color.set('#ffffff'); hemi.groundColor.set('#b9b0a0');
        moon.intensity = 0;
        starMat.opacity = 0;
        precip.visible = false;
        renderer.toneMappingExposure = 1;
      }
      const now = seoulNow();
      const fb = fallbackSun(now.mo, now.d);
      const rise = wx.rise ?? fb.rise, set = wx.set ?? fb.set;
      const m = now.h * 60 + now.mi + now.s / 60;

      let code = wx.code, cloud = wx.cloud / 100;
      if (FORCE_WX) { code = { rain: 63, snow: 73, fog: 45, clear: 0 }[FORCE_WX] ?? code; cloud = FORCE_WX === 'clear' ? 0.1 : 0.9; }
      const type = wxType(code);
      const wet = type === 'rain' || type === 'snow';
      const gray = clamp01(cloud * 0.7 + (wet ? 0.3 : 0));

      // 낮/밤 계수
      const dayF = Math.min(clamp01((m - (rise - 25)) / 50), clamp01((set + 25 - m) / 50));
      const night = 1 - dayF;
      this.night = night;
      const duskF = Math.max(0, 1 - Math.min(Math.abs(m - set), Math.abs(m - rise)) / 50) * (1 - gray * 0.8);

      if (!indoor) {
      hemi.groundColor.set('#6b6a55');
      // 하늘색
      col.copy(SKY.night).lerp(SKY.day, dayF);
      col.lerp(SKY.dusk, duskF * 0.55);
      const overcast = SKY.overcastNight.clone().lerp(SKY.overcast, dayF);
      col.lerp(overcast, gray * 0.85);
      scene.background.copy(col);
      scene.fog.color.copy(col);
      const [near, far] = type === 'fog' ? [8, 140] : wet ? [50, 420] : [200, 1100];
      scene.fog.near += (near - scene.fog.near) * Math.min(1, dt * 2);
      scene.fog.far += (far - scene.fog.far) * Math.min(1, dt * 2);

      // 해 위치: 동(+x)에서 떠서 남(+z)을 지나 서(-x)로
      const t = clamp01((m - rise) / (set - rise));
      const maxEl = (90 - LAT + 23.44 * Math.sin((2 * Math.PI * (fb.doy - 81)) / 365)) * Math.PI / 180;
      const el = Math.max(0.05, Math.sin(Math.PI * t) * maxEl);
      const az = Math.PI * t;
      const R = 300;
      sun.position.set(px + Math.cos(az) * R * Math.cos(el), Math.sin(el) * R, pz + Math.sin(az) * 0.6 * R * Math.cos(el));
      sun.target.position.set(px, 0, pz);
      sun.intensity = dayF * 2.6 * (1 - gray * 0.75);
      sun.color.set('#fff4e0').lerp(SKY.dusk, duskF * 0.6);
      sun.castShadow = sun.intensity > 0.3;
      hemi.intensity = 0.18 + 0.75 * dayF;
      hemi.color.set('#dfefff').lerp(C('#3a4a7a'), night);
      moon.position.set(px - 120, 200, pz - 80);
      moon.target.position.set(px, 0, pz);
      moon.intensity = 0.35 * night * (1 - gray * 0.6);
      renderer.toneMappingExposure = 1 + night * 0.35;

      starMat.opacity = clamp01(night * 1.2 - 0.2) * (1 - gray);
      stars.position.set(px, 0, pz);

      // 가로등: 해 지기 직전부터
      campus.setNight(clamp01(night * 1.3 + gray * 0.15 * (wet ? 1 : 0)));

      // 비/눈
      if (wet) {
        if (precipType !== type) {
          precipType = type;
          pMat.size = type === 'snow' ? 0.28 : 0.1;
          pMat.color.set(type === 'snow' ? '#ffffff' : '#b8c6dc');
        }
        precip.visible = true;
        precip.position.set(px, 0, pz);
        const amt = FORCE_WX ? 1 : clamp01(0.3 + wx.precip / 4);
        pGeo.setDrawRange(0, Math.floor(N * amt));
        const vy = type === 'snow' ? 2.2 : 26;
        const time = performance.now() / 1000;
        for (let i = 0; i < N; i++) {
          let y = pPos[i * 3 + 1] - vy * dt;
          if (y < 0) y += HGT;
          pPos[i * 3 + 1] = y;
          if (type === 'snow') pPos[i * 3] += Math.sin(time + i) * 0.4 * dt;
        }
        pGeo.attributes.position.needsUpdate = true;
      } else precip.visible = false;

      }

      // HUD 시계 (연도만 2014)
      hudT += dt;
      if (hudT > 0.5) {
        hudT = 0;
        const dow = new Date(Date.UTC(2014, now.mo - 1, now.d)).getUTCDay();
        dateEl.textContent = `2014년 ${now.mo}월 ${now.d}일 (${DAYS[dow]})`;
        timeEl.textContent = `${String(now.h).padStart(2, '0')}:${String(now.mi).padStart(2, '0')}`;
        const temp = wx.temp != null ? ` · ${Math.round(wx.temp)}°C` : '';
        wxEl.textContent = wx.loaded || FORCE_WX ? `송도 · ${WX_TEXT[code] ?? '—'}${temp}` : '송도 날씨 불러오는 중…';
      }
    },
  };
}
