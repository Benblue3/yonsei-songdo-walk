// 2014, 송도 국캠 산책 - 멀티플레이 서버
// 접속자 위치/이름/채팅만 중계한다. DB 없음.
const path = require('path');
const http = require('http');
const express = require('express');
const { Server } = require('socket.io');

const PORT = process.env.PORT || 3000;
const MAX_PLAYERS = 20;       // 친구 10명 + 여유
const CHAT_HISTORY = 50;
const TICK_MS = 100;          // 10Hz 상태 브로드캐스트

const app = express();
// no-cache: 업데이트 후 친구들 브라우저가 옛 파일을 쓰지 않도록 항상 재검증
app.use(express.static(path.join(__dirname, 'public'), { setHeaders: (res) => res.setHeader('Cache-Control', 'no-cache') }));
app.get('/healthz', (_req, res) => res.send('ok'));

const server = http.createServer(app);
const io = new Server(server);

const players = new Map(); // id -> {id,name,color,x,z,ry,moving}
const chatLog = [];

const clean = (s, max) => String(s ?? '').replace(/[\u0000-\u001f]/g, '').trim().slice(0, max);
const num = (v, lim) => (Number.isFinite(v) ? Math.max(-lim, Math.min(lim, v)) : 0);

function randomColor() {
  const h = Math.floor(Math.random() * 360);
  return `hsl(${h}, 65%, 55%)`;
}

io.on('connection', (socket) => {
  socket.on('join', (data, ack) => {
    if (players.has(socket.id)) return;
    if (players.size >= MAX_PLAYERS) {
      ack?.({ ok: false, error: '접속 인원이 가득 찼어요.' });
      return;
    }
    const name = clean(data?.name, 16) || '방문자';
    const p = { id: socket.id, name, color: randomColor(), x: 0, z: 0, ry: 0, moving: false, sit: 0 };
    players.set(socket.id, p);
    ack?.({ ok: true, self: p, chat: chatLog });
    pushChat({ system: true, text: `${name} 님이 산책을 시작했어요.` });
  });

  socket.on('move', (d) => {
    const p = players.get(socket.id);
    if (!p || !d) return;
    p.x = num(d.x, 2000);
    p.z = num(d.z, 2000);
    p.ry = num(d.ry, 100);
    p.moving = !!d.moving;
    p.sit = Math.max(0, Math.min(2, Number(d.sit) || 0)); // 앉은 의자 높이(0 = 서 있음)
  });

  socket.on('chat', (text) => {
    const p = players.get(socket.id);
    const t = clean(text, 200);
    if (!p || !t) return;
    pushChat({ id: p.id, name: p.name, color: p.color, text: t });
  });

  socket.on('disconnect', () => {
    const p = players.get(socket.id);
    if (!p) return;
    players.delete(socket.id);
    pushChat({ system: true, text: `${p.name} 님이 떠났어요.` });
  });
});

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
