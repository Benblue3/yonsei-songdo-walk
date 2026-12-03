// 2014, 송도 국캠 산책 - 멀티플레이 서버
// 접속자 위치/이름/채팅, 배달 음식 상태를 중계한다. DB 없음.
const path = require('path');
const http = require('http');
const express = require('express');
const { Server } = require('socket.io');

const PORT = process.env.PORT || 3000;
const MAX_PLAYERS = 20;       // 친구 10명 + 여유
const CHAT_HISTORY = 50;
const TICK_MS = 100;          // 10Hz 상태 브로드캐스트
const DELIVERY_MS = 5000;     // 배달 시간
const MAX_FOODS = 40, MAX_FOODS_PER_PLAYER = 3;
const FOOD = {
  dd: { name: '디디치킨', bites: 12 },
  perilla: { name: '깻잎치킨', bites: 8 },
  jeyuk: { name: '장군제육', bites: 10 },
};

const app = express();
// no-cache: 업데이트 후 친구들 브라우저가 옛 파일을 쓰지 않도록 항상 재검증
app.use(express.static(path.join(__dirname, 'public'), { setHeaders: (res) => res.setHeader('Cache-Control', 'no-cache') }));
app.get('/healthz', (_req, res) => res.send('ok'));

const server = http.createServer(app);
const io = new Server(server);

const players = new Map(); // id -> {id,name,color,x,y,z,ry,moving,pose}
const foods = new Map();   // id -> {id,type,x,y,z,ry,left,by,owner}
const pending = new Map(); // 플레이어별 배달 중 개수
const chatLog = [];
let foodSeq = 1;

const clean = (s, max) => String(s ?? '').replace(/[\u0000-\u001f]/g, '').trim().slice(0, max);
const num = (v, lim) => (Number.isFinite(v) ? Math.max(-lim, Math.min(lim, v)) : 0);

function randomColor() {
  const h = Math.floor(Math.random() * 360);
  return `hsl(${h}, 65%, 55%)`;
}

io.on('connection', (socket) => {
  let lastBite = 0;

  socket.on('join', (data, ack) => {
    if (players.has(socket.id)) return;
    if (players.size >= MAX_PLAYERS) {
      ack?.({ ok: false, error: '접속 인원이 가득 찼어요.' });
      return;
    }
    const name = clean(data?.name, 16) || '방문자';
    const p = { id: socket.id, name, color: randomColor(), x: 0, y: 0, z: 0, ry: 0, moving: false, pose: 0, mic: false };
    players.set(socket.id, p);
    ack?.({ ok: true, self: p, chat: chatLog, foods: [...foods.values()] });
    pushChat({ system: true, text: `${name} 님이 산책을 시작했어요.` });
  });

  socket.on('move', (d) => {
    const p = players.get(socket.id);
    if (!p || !d) return;
    p.x = num(d.x, 10000);
    p.y = num(d.y, 20);
    p.z = num(d.z, 2000);
    p.ry = num(d.ry, 100);
    p.moving = !!d.moving;
    p.pose = [0, 1, 2].includes(d.pose) ? d.pose : 0;
  });

  // 음성 대화: 마이크 상태 + WebRTC 연결 신호 중계 (음성 자체는 브라우저끼리 직접 오간다)
  socket.on('mic', (on) => {
    const p = players.get(socket.id);
    if (p) p.mic = !!on;
  });
  const RTC_KINDS = new Set(['offer', 'answer', 'o-ice', 'i-ice', 'bye']);
  socket.on('rtc', (m) => {
    if (!players.has(socket.id) || !m || !players.has(m.to) || !RTC_KINDS.has(m.kind)) return;
    if (JSON.stringify(m.data ?? null).length > 20000) return;
    io.to(m.to).emit('rtc', { from: socket.id, kind: m.kind, data: m.data });
  });

  socket.on('chat', (text) => {
    const p = players.get(socket.id);
    const t = clean(text, 200);
    if (!p || !t) return;
    pushChat({ id: p.id, name: p.name, color: p.color, text: t });
  });

  // 배달 주문: 5초 뒤 주문한 자리에 음식이 놓인다
  socket.on('food:order', (d) => {
    const p = players.get(socket.id);
    const info = FOOD[d?.type];
    if (!p || !info) return;
    const mine = [...foods.values()].filter((f) => f.owner === p.id).length + (pending.get(p.id) || 0);
    if (mine >= MAX_FOODS_PER_PLAYER || foods.size >= MAX_FOODS) {
      socket.emit('notice', '음식이 너무 많아요. 먼저 드시고 주문해 주세요!');
      return;
    }
    const spot = { x: num(d.x, 10000), y: num(d.y, 20), z: num(d.z, 2000), ry: num(d.ry, 100) };
    pending.set(p.id, (pending.get(p.id) || 0) + 1);
    pushChat({ system: true, text: `🛵 ${p.name} 님이 ${info.name}을 주문했어요. 배달 중…` });
    setTimeout(() => {
      pending.set(p.id, Math.max(0, (pending.get(p.id) || 1) - 1));
      const id = foodSeq++;
      foods.set(id, { id, type: d.type, ...spot, left: info.bites, by: p.name, owner: p.id });
      emitFoods();
      pushChat({ system: true, text: `🍽️ ${info.name} 도착! ${p.name} 님, 맛있게 드세요.` });
    }, DELIVERY_MS);
  });

  socket.on('food:bite', (id) => {
    const p = players.get(socket.id);
    const f = foods.get(id);
    const now = Date.now();
    if (!p || !f || now - lastBite < 300) return;
    lastBite = now;
    f.left -= 1;
    if (f.left <= 0) {
      foods.delete(id);
      pushChat({ system: true, text: `😋 ${p.name} 님이 ${FOOD[f.type].name}을 다 먹었어요.` });
    }
    emitFoods();
  });

  socket.on('disconnect', () => {
    const p = players.get(socket.id);
    if (!p) return;
    players.delete(socket.id);
    pending.delete(socket.id);
    pushChat({ system: true, text: `${p.name} 님이 떠났어요.` });
  });
});

function emitFoods() {
  io.emit('foods', [...foods.values()]);
}

function pushChat(msg) {
  msg.ts = Date.now();
  chatLog.push(msg);
  if (chatLog.length > CHAT_HISTORY) chatLog.shift();
  io.emit('chat', msg);
}

setInterval(() => {
  if (players.size) io.emit('state', [...players.values()]);
}, TICK_MS);

server.listen(PORT, () => console.log(`국캠 산책 서버 실행 중: http://localhost:${PORT}`));
