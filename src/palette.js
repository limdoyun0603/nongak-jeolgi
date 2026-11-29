// 절기 색. 계절 기준색 네 개(data/colors.json)를 받아 24절기 각각의 색을 만든다.
// 기준색은 그 계절의 한가운데 절기(춘분, 하지, 추분, 동지)에 놓고, 사이 절기는 OKLab 색 공간에서 고르게 나눈다.
// OKLab은 사람 눈에 고르게 보이도록 만든 색 공간이라, 그냥 RGB로 섞을 때보다 중간색이 탁해지지 않는다.
// "검은색"은 따로 고르지 않고, 그 절기 색의 밝기만 낮춰 만든다(밤, 밝은 바탕 위의 글자와 사람).
import { TERMS } from './jeolgi.js';

const FALLBACK = ['#A9C46C', '#4E7F3E', '#B48A4A', '#E8EAE6'];

const toLin = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const toSrgb = (c) => (c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055);

export function hexToLab(hex) {
  const [r, g, b] = [1, 3, 5].map((i) => toLin(parseInt(hex.slice(i, i + 2), 16) / 255));
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s];
}

export function labToRgb([L, a, b]) {
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s]
    .map((c) => Math.round(255 * Math.min(1, Math.max(0, toSrgb(Math.max(0, c))))));
}

export const lerpLab = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
export const rgbToHex = (c) => '#' + c.map((v) => v.toString(16).padStart(2, '0')).join('').toUpperCase();

// 밝기만 바꾼 같은 색. L은 0(검정)~1(흰색).
export const withL = (lab, L) => [L, lab[1] * Math.min(1, L / Math.max(lab[0], 0.01)), lab[2] * Math.min(1, L / Math.max(lab[0], 0.01))];

let anchors = FALLBACK.map(hexToLab);
let colors = build(anchors);

function build(an) {
  // 절기 번호 0=춘분 … 23=경칩. 기준색은 0, 6, 12, 18번에 놓인다.
  return TERMS.map((_, i) => {
    const k = Math.floor(i / 6), t = (i % 6) / 6;
    return lerpLab(an[k], an[(k + 1) % 4], t);
  });
}

export async function loadPalette(url = 'data/colors.json') {
  try {
    const j = await (await fetch(url)).json();
    const order = ['춘분', '하지', '추분', '동지'];
    const hex = order.map((t, i) => j.anchors.find((a) => a.term === t)?.color ?? FALLBACK[i]);
    anchors = hex.map(hexToLab);
    colors = build(anchors);
  } catch { /* 파일이 없으면 임시 색 */ }
}

// 절기 번호의 고유색(OKLab)
export const termColor = (index) => colors[index];
export const paletteHex = () => colors.map((c, i) => ({ name: TERMS[i].name, hex: rgbToHex(labToRgb(c)) }));

// 지금 시각의 색. 한 절기 동안은 그 절기 색을 지키고, 끝나기 전 마지막 하루 동안 다음 절기 색으로 넘어간다.
export function colorAt(term) {
  const a = colors[term.current.index], b = colors[term.next.index];
  const left = term.next.at - (term.current.at + (term.next.at - term.current.at) * term.progress);
  const t = Math.min(1, Math.max(0, 1 - left / 86400000));
  const s = t * t * (3 - 2 * t);
  return lerpLab(a, b, s);
}
