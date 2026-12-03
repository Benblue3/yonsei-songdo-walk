// 음성 대화: 브라우저끼리 WebRTC로 직접 연결. 서버(socket.io)는 연결 신호만 중계한다.
// 마이크를 켠 사람이 다른 모든 접속자에게 단방향 연결(내 목소리 → 상대)을 하나씩 만든다.
// 그래서 마이크를 끈 사람도 소리는 들을 수 있다.
const ICE = { iceServers: [{ urls: 'stun:stun.l.google.com:19302' }, { urls: 'stun:stun1.l.google.com:19302' }] };

export function createVoice(socket) {
  let stream = null;
  let soundOn = true, volume = 0.8;
  let peers = new Set();
  const outPcs = new Map();  // peerId -> RTCPeerConnection (내 마이크를 보냄)
  const inPcs = new Map();   // peerId -> { pc, audio, ready, queue }
  const outReady = new Map(); // peerId -> { ready, queue } (상대 응답을 받았는지)
  const earlyIce = new Map(); // offer보다 먼저 도착한 ICE 후보
  const analysers = new Map();
  let actx = null;

  const ctx = () => {
    if (!actx) actx = new (window.AudioContext || window.webkitAudioContext)();
    if (actx.state === 'suspended') actx.resume().catch(() => {});
    return actx;
  };
  function analyse(id, ms) {
    try {
      const src = ctx().createMediaStreamSource(ms);
      const an = ctx().createAnalyser(); an.fftSize = 512;
      src.connect(an);
      analysers.set(id, an);
    } catch {}
  }
  const send = (to, kind, data) => socket.emit('rtc', { to, kind, data });
  const applyVol = (audio) => { audio.muted = !soundOn; audio.volume = volume; };

  async function call(id) {
    if (!stream || outPcs.has(id)) return;
    const pc = new RTCPeerConnection(ICE);
    outPcs.set(id, pc);
    outReady.set(id, { ready: false, queue: [] });
    stream.getTracks().forEach((t) => pc.addTrack(t, stream));
    pc.onicecandidate = (e) => e.candidate && send(id, 'o-ice', e.candidate);
    pc.onconnectionstatechange = () => { if (pc.connectionState === 'failed') hangOut(id, true); };
    try {
      await pc.setLocalDescription(await pc.createOffer());
      send(id, 'offer', pc.localDescription);
    } catch { hangOut(id, false); }
  }
  function hangOut(id, notify = true) {
    const pc = outPcs.get(id);
    if (!pc) return;
    pc.close(); outPcs.delete(id); outReady.delete(id);
    if (notify) send(id, 'bye');
  }
  function dropIn(id) {
    const r = inPcs.get(id);
    if (!r) return;
    r.pc.close(); r.audio.srcObject = null; r.audio.remove();
    inPcs.delete(id); analysers.delete(id);
  }

  socket.on('rtc', async ({ from, kind, data }) => {
    try {
      if (kind === 'offer') {
        dropIn(from);
        const pc = new RTCPeerConnection(ICE);
        const audio = document.createElement('audio');
        audio.autoplay = true; audio.playsInline = true;
        document.body.appendChild(audio);
        const rec = { pc, audio, ready: false, queue: earlyIce.get(from) || [] };
        earlyIce.delete(from);
        inPcs.set(from, rec);
        pc.ontrack = (e) => {
          audio.srcObject = e.streams[0];
          applyVol(audio);
          audio.play().catch(() => {});
          analyse(from, e.streams[0]);
        };
        pc.onicecandidate = (e) => e.candidate && send(from, 'i-ice', e.candidate);
        await pc.setRemoteDescription(data);
        await pc.setLocalDescription(await pc.createAnswer());
        send(from, 'answer', pc.localDescription);
        rec.ready = true;
        for (const c of rec.queue) pc.addIceCandidate(c).catch(() => {});
        rec.queue = [];
      } else if (kind === 'answer') {
        const pc = outPcs.get(from), st = outReady.get(from);
        if (!pc || !st) return;
        await pc.setRemoteDescription(data);
        st.ready = true;
        for (const c of st.queue) pc.addIceCandidate(c).catch(() => {});
        st.queue = [];
      } else if (kind === 'o-ice') {
        const r = inPcs.get(from);
        if (!r) { if (!earlyIce.has(from)) earlyIce.set(from, []); earlyIce.get(from).push(data); }
        else if (!r.ready) r.queue.push(data);
        else r.pc.addIceCandidate(data).catch(() => {});
      } else if (kind === 'i-ice') {
        const pc = outPcs.get(from), st = outReady.get(from);
        if (!pc || !st) return;
        if (!st.ready) st.queue.push(data); else pc.addIceCandidate(data).catch(() => {});
      } else if (kind === 'bye') {
        dropIn(from);
      }
    } catch (e) {
      console.warn('음성 연결 오류', e);
    }
  });

  return {
    get micOn() { return !!stream; },
    get soundOn() { return soundOn; },
    get volume() { return volume; },
    // 마이크 켜기/끄기. 켤 때 브라우저가 마이크 권한을 묻는다.
    async setMic(on) {
      ctx();
      if (on && !stream) {
        stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
        analyse('me', stream);
        for (const id of peers) call(id);
      } else if (!on && stream) {
        for (const id of [...outPcs.keys()]) hangOut(id);
        stream.getTracks().forEach((t) => t.stop());
        stream = null;
        analysers.delete('me');
      }
      socket.emit('mic', !!stream);
    },
    setSound(on) {
      ctx();
      soundOn = on;
      for (const r of inPcs.values()) applyVol(r.audio);
    },
    setVolume(v) {
      volume = Math.max(0, Math.min(1, v));
      for (const r of inPcs.values()) applyVol(r.audio);
    },
    // 접속자 목록이 바뀔 때마다 호출: 새 사람에게 연결, 떠난 사람 정리
    setPeers(ids) {
      peers = new Set(ids);
      if (stream) for (const id of peers) if (!outPcs.has(id)) call(id);
      for (const id of [...outPcs.keys()]) if (!peers.has(id)) hangOut(id, false);
      for (const id of [...inPcs.keys()]) if (!peers.has(id)) dropIn(id);
    },
    // 0~1 말소리 크기 (말하는 중 표시용)
    level(id) {
      const an = analysers.get(id);
      if (!an) return 0;
      const d = new Uint8Array(an.fftSize);
      an.getByteTimeDomainData(d);
      let s = 0;
      for (const v of d) { const x = (v - 128) / 128; s += x * x; }
      return Math.sqrt(s / d.length);
    },
    // 재접속으로 내 id가 바뀌면 기존 연결을 모두 정리
    reset() {
      for (const id of [...outPcs.keys()]) hangOut(id, false);
      for (const id of [...inPcs.keys()]) dropIn(id);
      if (stream) socket.emit('mic', true);
    },
  };
}
