// 논: 하늘에서 내려다본 들판. 바탕 형태는 아직 정하지 않았고, 지금은 절기 고유색 한 가지를
// 밝기만 조금씩 달리해 논배미·모줄·논두렁의 결로 깐다(색은 src/palette.js).
//
// 화면 한가운데가 기준점이다. 판굿도 그 점을 중심으로 돌고, 절기 이름 두 글자도 그 점을 사이에 두고 좌우 대칭으로 선다.
// 상쇠가 그 한가운데를 지날 때마다 이름이 한자 ↔ 한글로 바뀐다(기본은 한자). 바뀌는 모습은 아직 정하지 않아 지금은 단순히 겹쳐 바뀐다.
import { place } from './common.js';
import { colorAt, withL, labToRgb } from '../palette.js';
import { lunarDate } from '../lunar.js';

function rng(seed) {
  return () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

// 결정적인 논배미 배치(모든 접속자가 같은 들판을 본다)
function layout(W, H) {
  const r = rng(1975);
  const S = Math.max(0.7, Math.min(W, H) / 800);
  const D = Math.hypot(W, H) / 2 + 60;
  const plots = [], roads = [];
  let x = -D, col = 0;
  while (x < D) {
    const w = (150 + r() * 120) * S;
    if (col % 4 === 3) { roads.push([x, x + 16 * S]); x += 16 * S; }
    let y = -D - r() * 80 * S;
    while (y < D) {
      const h = (70 + r() * 70) * S;
      const j = () => (r() - 0.5) * 7 * S;
      plots.push({ x0: x, x1: x + w, y0: y, y1: y + h, c: [[x + j(), y + j()], [x + w + j(), y + j()], [x + w + j(), y + h + j()], [x + j(), y + h + j()]],
        dL: (r() - 0.5) * 0.05, tilt: r() * Math.PI, along: w > h });
      y += h;
    }
    x += w; col++;
  }
  return { W, H, S, D, plots, roads, angle: -0.13 };
}

const css = (lab, a = 1) => `rgba(${labToRgb(lab).join(',')},${a})`;

let geo = null, field = null, grainTile = null;
function grain() {
  if (grainTile) return grainTile;
  grainTile = document.createElement('canvas'); grainTile.width = grainTile.height = 160;
  const g = grainTile.getContext('2d'), img = g.createImageData(160, 160), r = rng(7);
  for (let i = 0; i < img.data.length; i += 4) { const v = r() * 255; img.data[i] = img.data[i + 1] = img.data[i + 2] = v; img.data[i + 3] = 255; }
  g.putImageData(img, 0, 0);
  return grainTile;
}

// 절기색 하나로 들판을 그린다. 밝기만 달리한다.
function paintField(W, H, lab) {
  if (!geo || geo.W !== W || geo.H !== H) geo = layout(W, H);
  if (!field) field = document.createElement('canvas');
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  field.width = W * dpr; field.height = H * dpr;
  const c = field.getContext('2d');
  c.setTransform(dpr, 0, 0, dpr, 0, 0);
  const { S } = geo;
  const L = lab[0];
  const tone = (d) => withL(lab, Math.min(0.99, Math.max(0.05, L + d)));
  c.translate(W / 2, H / 2); c.rotate(geo.angle);
  c.fillStyle = css(tone(0.05)); c.fillRect(-geo.D, -geo.D, geo.D * 2, geo.D * 2); // 논두렁

  const sp = 5.2 * S;
  for (const p of geo.plots) {
    c.save();
    c.beginPath(); p.c.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.closePath(); c.clip();
    const inset = 4.2 * S;
    c.beginPath(); c.rect(p.x0 + inset, p.y0 + inset, p.x1 - p.x0 - inset * 2, p.y1 - p.y0 - inset * 2); c.clip();
    c.fillStyle = css(tone(p.dL)); c.fillRect(p.x0, p.y0, p.x1 - p.x0, p.y1 - p.y0);
    const gx = Math.cos(p.tilt) * (p.x1 - p.x0) / 2, gy = Math.sin(p.tilt) * (p.y1 - p.y0) / 2;
    const mx = (p.x0 + p.x1) / 2, my = (p.y0 + p.y1) / 2;
    const gr = c.createLinearGradient(mx - gx, my - gy, mx + gx, my + gy);
    gr.addColorStop(0, 'rgba(255,255,255,0.06)'); gr.addColorStop(1, 'rgba(0,0,0,0.05)');
    c.fillStyle = gr; c.fillRect(p.x0, p.y0, p.x1 - p.x0, p.y1 - p.y0);
    // 모줄
    c.strokeStyle = css(tone(p.dL - 0.045), 0.6); c.lineWidth = sp * 0.35;
    c.beginPath();
    if (p.along) for (let y = p.y0 + sp; y < p.y1; y += sp) { c.moveTo(p.x0, y); c.lineTo(p.x1, y); }
    else for (let x = p.x0 + sp; x < p.x1; x += sp) { c.moveTo(x, p.y0); c.lineTo(x, p.y1); }
    c.stroke();
    c.restore();
  }
  c.strokeStyle = css(tone(-0.12), 0.25); c.lineWidth = 1;
  for (const p of geo.plots) { c.beginPath(); p.c.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.closePath(); c.stroke(); }
  geo.roads.forEach(([a, b]) => { c.fillStyle = css(tone(0.09)); c.fillRect(a, -geo.D, b - a, geo.D * 2); });
  c.setTransform(dpr, 0, 0, dpr, 0, 0);
  c.globalAlpha = 0.06; c.fillStyle = c.createPattern(grain(), 'repeat'); c.fillRect(0, 0, W, H); c.globalAlpha = 1;
}

const FADE = 900; // 한자 ↔ 한글이 바뀌는 데 걸리는 시간(가상 ms). 임시.

export function draw(ctx, f, mem) {
  const { W, H } = f;
  const lab = colorAt(f.term);
  const key = labToRgb(lab).join(',');
  const m = (mem.non ??= { key: '', W: 0, H: 0, stamps: [], last: [], dates: null });
  if (m.key !== key || m.W !== W || m.H !== H) { paintField(W, H, lab); m.key = key; m.W = W; m.H = H; }
  ctx.drawImage(field, 0, 0, W, H);

  // 밝은 바탕(겨울 흰색 등) 위에서는 사람과 글자를 같은 색의 어두운 쪽으로
  const night = 1 - f.light;
  const seenL = lab[0] * (1 - night * 0.8) + 0.12 * night * 0.8; // 밤 덮개를 씌운 뒤 보이는 밝기
  const light = seenL > 0.72;
  const ink = light ? withL(lab, 0.24) : withL(lab, 0.985);
  const shade = withL(lab, Math.max(0.05, lab[0] - 0.22));

  // 밤: 들판만 같은 색의 어두운 쪽으로 덮는다(겨울이면 흰색이 검은색으로). 사람과 글자는 그 위에 또렷하게.
  if (night > 0.01) { ctx.fillStyle = css(withL(lab, 0.12), night * 0.8); ctx.fillRect(0, 0, W, H); }

  // 판: 화면 한가운데를 중심으로
  const cx = W / 2, cy = H / 2;
  const { pts, scale } = place(f, cx, cy, 0.5);
  const S = Math.max(1, scale);
  pts.forEach((p, i) => {
    const l = m.last[i];
    if (l && Math.hypot(l.x - p.x, l.y - p.y) > 80) m.last[i] = null;
    if (!m.last[i] || Math.hypot(m.last[i].x - p.x, m.last[i].y - p.y) > 7 * S) {
      const side = (m.last[i]?.side ?? 1) * -1;
      m.stamps.push({ x: p.x, y: p.y, a: p.heading, side, t: f.tNow });
      m.last[i] = { x: p.x, y: p.y, side };
    }
  });
  while (m.stamps.length && (m.stamps.length > 3000 || f.tNow - m.stamps[0].t > 30000)) m.stamps.shift();
  m.stamps.forEach((s) => {
    ctx.fillStyle = css(shade, (1 - (f.tNow - s.t) / 30000) * 0.35);
    ctx.save(); ctx.translate(s.x, s.y); ctx.rotate(s.a ?? 0);
    ctx.beginPath(); ctx.ellipse(0, s.side * 1.6 * S, 2.4 * S, 1.2 * S, 0, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  });
  const a = f.sun.az * Math.PI / 180;
  const len = f.sun.alt > 1 ? Math.min(14, 3.5 / Math.tan(Math.max(f.sun.alt, 8) * Math.PI / 180)) * S : 0;
  const r = Math.max(2.6, 3 * scale);
  if (len) pts.forEach((p) => { ctx.fillStyle = css(shade, 0.5 * f.light * p.alpha); ctx.beginPath(); ctx.ellipse(p.x - Math.sin(a) * len, p.y + Math.cos(a) * len, r, r * 0.8, a, 0, Math.PI * 2); ctx.fill(); });
  pts.forEach((p, i) => {
    ctx.fillStyle = css(ink, p.alpha);
    ctx.beginPath(); ctx.arc(p.x, p.y, i === 0 ? r * 1.25 : r, 0, Math.PI * 2); ctx.fill();
    if (i === 0) { ctx.strokeStyle = css(ink, p.alpha * 0.9); ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(p.x, p.y, r * 2.1, 0, Math.PI * 2); ctx.stroke(); }
  });

  const textInk = ink;

  if (!f.fontsReady) return;
  const t = f.term.current;
  if (!m.dates || m.dates.at !== t.at) {
    const d = new Date(t.at + 9 * 3600000), l = lunarDate(t.at);
    m.dates = { at: t.at, text: `양력 ${d.getUTCMonth() + 1}월 ${d.getUTCDate()}일    음력 ${l.leap ? '윤' : ''}${l.month}월 ${l.day}일` };
  }

  // 절기 이름: 기본 한자, 상쇠가 가운데를 지날 때마다 바뀐다
  const n = f.passes.count;
  const hanjaNow = n % 2 === 0;
  const k = Math.min(1, f.passes.since / FADE);
  const size = Math.round(Math.max(56, Math.min(W * 0.12, H * 0.15)));
  const half = size * 0.62; // 가운데에서 각 글자 중심까지
  ctx.save();
  ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
  ctx.shadowColor = light ? 'rgba(255,255,255,0.35)' : 'rgba(0,0,0,0.4)';
  ctx.shadowBlur = size * 0.16;
  const word = (hanja, alpha) => {
    if (alpha <= 0.001) return;
    const chars = [...(hanja ? t.hanja : t.name)];
    ctx.font = hanja ? `700 ${size}px Hanja700, serif` : `700 ${size}px GowunBatang, serif`;
    const mt = ctx.measureText(chars.join(''));
    const base = cy + (mt.actualBoundingBoxAscent - mt.actualBoundingBoxDescent) / 2; // 글자 덩어리의 세로 가운데를 화면 가운데에
    ctx.fillStyle = css(textInk, alpha);
    ctx.fillText(chars[0], cx - half, base);
    ctx.fillText(chars[1], cx + half, base);
  };
  word(hanjaNow, k);
  word(!hanjaNow, 1 - k);

  // 날짜: 아주 작게, 장식처럼
  ctx.shadowBlur = 0;
  const small = Math.max(10, Math.round(size * 0.1));
  ctx.font = `400 ${small}px GowunBatang, serif`;
  ctx.letterSpacing = `${(small * 0.18).toFixed(1)}px`;
  ctx.fillStyle = css(textInk, 0.62);
  ctx.fillText(m.dates.text, cx + small * 0.09, cy + size * 0.5 + small * 2.6);
  ctx.restore();
}
