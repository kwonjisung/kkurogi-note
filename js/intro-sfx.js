// 인트로 효과음 — 파일 없이 Web Audio로 직접 만든 귀여운 소리 (뚝딱·드르륵·쾅·찰칵·슝·짠)
// 브라우저는 사용자가 누르기 전엔 소리를 막을 수 있어서, 막히면 인트로 구석의 '소리 켜기' 버튼으로 켠다.
// 끄고 켠 설정은 이 기기에 기억(kk_sound).
export function makeSfx() {
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  let on = true;
  try { on = localStorage.getItem('kk_sound') !== '0'; } catch (e) {}
  const ctx = new AC();
  const master = ctx.createGain(); master.gain.value = 0.55; master.connect(ctx.destination);
  let noiseBuf = null;
  const noise = () => {
    if (noiseBuf) return noiseBuf;
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 0.5, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    return noiseBuf;
  };
  const ok = () => on && ctx.state === 'running';
  const env = (g, t, a, peak, dec) => { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + dec); };
  // 음 하나 (주파수가 f0 → f1 로 미끄러짐)
  const tone = (type, f0, f1, dur, vol, delay = 0) => {
    const t = ctx.currentTime + delay, o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t + dur);
    env(g, t, 0.004, vol, dur); o.connect(g).connect(master); o.start(t); o.stop(t + dur + 0.05);
  };
  // 짧은 잡음 (필터로 소리 색깔을 바꿈)
  const burst = (dur, vol, ftype, freq, q = 1, delay = 0) => {
    const t = ctx.currentTime + delay, s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    s.buffer = noise(); f.type = ftype; f.frequency.value = freq; f.Q.value = q;
    env(g, t, 0.002, vol, dur); s.connect(f).connect(g).connect(master); s.start(t, Math.random() * 0.3); s.stop(t + dur + 0.05);
  };
  const jit = v => v * (0.9 + Math.random() * 0.2);

  const sfx = {
    get on() { return on; },
    get blocked() { return ctx.state !== 'running'; },
    async unlock() { try { await ctx.resume(); } catch (e) {} return ctx.state === 'running'; },
    toggle() { on = !on; try { localStorage.setItem('kk_sound', on ? '1' : '0'); } catch (e) {} if (on) ctx.resume().catch(() => {}); return on; },
    close() { try { ctx.close(); } catch (e) {} },
    // 망치 톡: 나무 두드리는 통통한 소리
    tok(v = 1) { if (!ok()) return; const f = jit(720); tone('triangle', f, f * 0.45, 0.07, 0.32 * v); burst(0.025, 0.12 * v, 'bandpass', 2400, 2); },
    // 뚝딱!: 낮은 '뚝' + 높은 '딱'
    ttukttak() { if (!ok()) return; tone('triangle', jit(520), 240, 0.08, 0.35); burst(0.02, 0.1, 'bandpass', 1800, 2);
      tone('square', jit(1150), 700, 0.06, 0.14, 0.11); burst(0.02, 0.12, 'bandpass', 3200, 3, 0.11); },
    // 드르륵: 위잉거리는 짧은 드릴
    drill(dur = 0.16, v = 1) { if (!ok()) return; const t = ctx.currentTime, o = ctx.createOscillator(), lfo = ctx.createOscillator(), lg = ctx.createGain(), f = ctx.createBiquadFilter(), g = ctx.createGain();
      o.type = 'sawtooth'; o.frequency.setValueAtTime(jit(150), t); o.frequency.linearRampToValueAtTime(jit(190), t + dur);
      lfo.frequency.value = 38; lg.gain.value = 0.5; f.type = 'lowpass'; f.frequency.value = 1500;
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.11 * v, t + 0.02); g.gain.setValueAtTime(0.11 * v, t + dur - 0.03); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      const am = ctx.createGain(); am.gain.value = 0.5; lfo.connect(lg).connect(am.gain);
      o.connect(f).connect(am).connect(g).connect(master); o.start(t); lfo.start(t); o.stop(t + dur + 0.02); lfo.stop(t + dur + 0.02); },
    // 쿵: 드릴이 바닥에 떨어지는 소리 (묵직 + 플라스틱 달그락)
    thud() { if (!ok()) return; tone('sine', 130, 50, 0.16, 0.5); burst(0.06, 0.2, 'lowpass', 700); tone('triangle', 900, 500, 0.04, 0.12, 0.09); burst(0.02, 0.1, 'bandpass', 2500, 3, 0.16); },
    // 슥: 붓질 (부드러운 쓱 소리)
    brush() { if (!ok()) return; burst(0.09, 0.09, 'bandpass', jit(3500), 0.7); },
    // 쾅: 벽 뚫는 묵직한 소리
    bang() { if (!ok()) return; tone('sine', 160, 55, 0.18, 0.5); burst(0.12, 0.22, 'lowpass', 900); },
    // 찰칵: 셔터 두 번 딸깍
    click() { if (!ok()) return; burst(0.018, 0.25, 'highpass', 3000); burst(0.03, 0.18, 'bandpass', 1600, 3, 0.06); },
    // 슝: 위로 솟는 소리
    whoosh() { if (!ok()) return; tone('sine', 260, 1500, 0.5, 0.18); burst(0.45, 0.1, 'bandpass', 1200, 0.8); },
    // 짠~: 반짝이는 두 음
    chime() { if (!ok()) return; tone('sine', 1319, 1300, 0.35, 0.16); tone('sine', 1760, 1740, 0.45, 0.14, 0.09); tone('triangle', 2637, 2600, 0.3, 0.05, 0.09); },
    // 끝 제목: 띠링
    ding() { if (!ok()) return; tone('sine', 988, 980, 0.3, 0.14); tone('sine', 1319, 1310, 0.5, 0.14, 0.12); }
  };
  return sfx;
}
