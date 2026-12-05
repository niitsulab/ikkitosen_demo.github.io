// E6: axis ticks that never repeat a label.  Pure functions (unit-tested with node).
// Old behaviour: six evenly spaced positions labelled with toPrecision(3) -> integer data 133..135 printed "133 134 134 134 134 135".
// Now: tick positions are "nice" multiples of a round step inside the axis window; the label has just enough decimals to be distinct;
// integer-valued data never gets a fractional step.
const NICE = [1, 2, 2.5, 5, 10];
const clean = v => Number(v.toPrecision(12));
export function niceStep(range, target = 6, integer = false) {
  const raw = range / Math.max(1, target - 1);
  if (!(raw > 0) || !Number.isFinite(raw)) return 1;
  const pow = Math.pow(10, Math.floor(Math.log10(raw)));
  let step = pow * (NICE.find(n => n * pow >= raw * 0.999) ?? 10);
  if (integer) { step = Math.max(1, Math.round(step)); if (step % 1) step = Math.ceil(step); }
  return clean(step);
}
export function formatTick(v, decimals) {
  const a = Math.abs(v);
  if (a !== 0 && (a >= 1e9 || a < 1e-4)) return Number(v).toExponential(Math.max(0, Math.min(10, decimals)));
  const s = Number(v).toFixed(Math.max(0, Math.min(10, decimals)));
  return /^-0(\.0*)?$/.test(s) ? s.slice(1) : s;
}
/** [{v,label}], increasing, all inside [lo,hi], labels pairwise distinct. */
export function makeTicks(lo, hi, {target = 6, integer = false} = {}) {
  if (!Number.isFinite(lo) || !Number.isFinite(hi) || hi <= lo) return [{v: lo, label: formatTick(lo, 0)}];
  const step = niceStep(hi - lo, target, integer);
  const out = [];
  for (let k = Math.ceil(lo / step - 1e-9), v; (v = clean(k * step)) <= hi + step * 1e-9; k++) out.push(v);
  if (!out.length) out.push(clean((lo + hi) / 2));
  let decimals = step >= 1 ? 0 : Math.max(0, -Math.floor(Math.log10(step) + 1e-9));
  if (!Number.isInteger(clean(step * Math.pow(10, decimals)))) decimals++;        // 2.5 -> one more decimal
  let labels;
  for (;; decimals++) {
    labels = out.map(v => formatTick(v, decimals));
    if (new Set(labels).size === labels.length || decimals >= 10) break;
  }
  return out.map((v, i) => ({v, label: labels[i]}));
}
/** true when every finite value of `key` in rows is an integer (such an axis must not show 133.4) */
export const isIntegerData = (rows, key) => { let seen = false; for (const r of rows) { const v = r[key]; if (!Number.isFinite(v)) continue; if (!Number.isInteger(v)) return false; seen = true; } return seen; };
