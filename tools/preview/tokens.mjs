// Builds the US CODE colour ramps in OKLCH (color-expert skill: perceptually even lightness,
// chroma pulled into gamut rather than clipped, roles derived from contrast targets).
// Brand anchors stay exact: ground #F2F2F2, ink #1F1E1C, maroon #582123.
//   node tokens.mjs   -> prints the :root block for assets/uscode-tokens.css and the checks
import { oklch, formatHex, clampChroma, wcagContrast } from 'culori';
import { APCAcontrast, sRGBtoY } from 'apca-w3';

const BG = '#F2F2F2', INK = '#1F1E1C', MAROON = '#582123';
const steps = [50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950];
// even lightness ladder from paper to near-black
const L = { 50: 0.975, 100: 0.952, 200: 0.905, 300: 0.85, 400: 0.76, 500: 0.64, 600: 0.535, 700: 0.445, 800: 0.36, 900: 0.275, 950: 0.215 };

const ink = oklch(INK), bg = oklch(BG), mar = oklch(MAROON);
const hueN = ink.h; // neutrals lean the ink's warm hue
const neutral = Object.fromEntries(steps.map((s) => {
  // chroma: the ink's faint warmth, a touch more in the middle
  const c = 0.004 + 0.003 * Math.sin(Math.PI * (1 - L[s]));
  return [s, formatHex(clampChroma({ mode: 'oklch', l: L[s], c, h: hueN }, 'oklch'))];
}));
// maroon: same hue; chroma peaks around the brand step and falls toward white and black
const accentL = { ...L, 600: 0.48, 700: mar.l, 800: 0.27, 900: 0.215, 950: 0.165 };
const accent = Object.fromEntries(steps.map((s) => {
  const t = accentL[s];
  const c = mar.c * Math.min(1, Math.max(0.12, 1 - Math.abs(t - mar.l) * (t > mar.l ? 1.35 : 1.6)));
  return [s, s === 700 ? MAROON.toLowerCase() : formatHex(clampChroma({ mode: 'oklch', l: t, c, h: mar.h }, 'oklch'))];
}));

const lc = (fg, b) => Math.abs(APCAcontrast(sRGBtoY(rgb(fg)), sRGBtoY(rgb(b))));
function rgb(h) { const n = parseInt(h.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }
// roles from targets: muted text must hold 7:1 (body copy) on the ground and on the surface;
// subtle (labels 13px and up, never body) must hold 4.5:1
const SURFACE = neutral[100];
const pick = (min) => steps.slice().reverse().find((s) => wcagContrast(neutral[s], BG) >= min && wcagContrast(neutral[s], SURFACE) >= min && wcagContrast(neutral[s], neutral[50]) >= min);
const darkest = (min) => steps.find((s) => wcagContrast(neutral[s], BG) >= min && wcagContrast(neutral[s], SURFACE) >= min);
// solve the lightness that meets a target on the paler of ground and surface (a touch over, never under)
const solve = (target) => { let lo = 0.2, hi = 0.8; for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2; const hx = formatHex({ mode: 'oklch', l: m, c: 0.006, h: hueN }); const r = Math.min(wcagContrast(hx, BG), wcagContrast(hx, neutral[50])); if (r >= target) lo = m; else hi = m; } return formatHex({ mode: 'oklch', l: lo, c: 0.006, h: hueN }); };
const muted = solve(7.3);
const subtle = solve(4.8);

const out = [];
out.push('  /* Reference ramps: OKLCH, even lightness (tools/preview/tokens.mjs). 700 is the brand maroon. */');
out.push('  ' + steps.map((s) => `--ref-neutral-${s}: ${neutral[s]};`).join(' '));
out.push('  ' + steps.map((s) => `--ref-maroon-${s}: ${accent[s]};`).join(' '));
console.log(out.join('\n'));
console.log('\nchecks');
for (const s of steps) console.log(`neutral-${s} ${neutral[s]} L${oklch(neutral[s]).l.toFixed(3)}  on bg ${wcagContrast(neutral[s], BG).toFixed(2)}:1 Lc ${lc(neutral[s], BG).toFixed(0)}   |  maroon-${s} ${accent[s]} L${oklch(accent[s]).l.toFixed(3)} C${oklch(accent[s]).c.toFixed(3)}  on bg ${wcagContrast(accent[s], BG).toFixed(2)}:1  bg on it ${wcagContrast(BG, accent[s]).toFixed(2)}:1`);
console.log(`\nmuted (7:1) = ${muted}  on bg ${wcagContrast(muted, BG).toFixed(2)}:1 Lc ${lc(muted, BG).toFixed(0)}; on surface ${wcagContrast(muted, SURFACE).toFixed(2)}:1`);
console.log(`subtle (4.5:1) = ${subtle}  on bg ${wcagContrast(subtle, BG).toFixed(2)}:1 Lc ${lc(subtle, BG).toFixed(0)}`);
console.log(`ink on bg ${wcagContrast(INK, BG).toFixed(2)}:1 Lc ${lc(INK, BG).toFixed(0)}; bg on maroon ${wcagContrast(BG, MAROON).toFixed(2)}:1 Lc ${lc(BG, MAROON).toFixed(0)}`);
console.log(`maroon-200 text on maroon ${wcagContrast(accent[200], MAROON).toFixed(2)}:1 Lc ${lc(accent[200], MAROON).toFixed(0)}; maroon-100 on maroon ${wcagContrast(accent[100], MAROON).toFixed(2)}:1`);
console.log('bg', bg, 'ink', ink, 'maroon', mar);
