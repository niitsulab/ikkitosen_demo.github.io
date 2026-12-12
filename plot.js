import {metricColor} from './geometry.js';
import {makeTicks,isIntegerData} from './plot/ticks.js';

const LABELS = {
  ranking_score:'Ranking', mean_plddt:'Mean pLDDT', ptm:'pTM', iptm:'ipTM',
  overall_confidence:'Overall confidence', pore_min_A:'Pore minimum (Å)',
  pore_mean_A:'Pore mean (Å)', rmsd:'RMSD (Å)', fit_rmsd:'Fit RMSD (Å)',
  time:'Time (ps)', time_ps:'Time (ps)', time_ns:'Time (ns)', frame:'Frame', rmsf:'RMSF (Å)', rg_A:'Radius of gyration (Å)', ca_rmsd_A:'CA RMSD to frame 0 (Å)', tilt_mean_deg:'Mean helix tilt (deg)', tilt_min_deg:'Min helix tilt (deg)', tilt_max_deg:'Max helix tilt (deg)', n_hbond_inter:'Inter-peptide contacts (count)', max_cluster:'Largest cluster (peptides)', min_pair_dist_A:'Closest pair distance (Å)', area_per_lipid_A2:'Area per lipid (Å²)', box_z_A:'Box Z (Å)', hbond:'Hydrogen bonds (count)', distance:'Distance (Å)',
  pc1:'PC1', pc2:'PC2', cluster:'Cluster', residues:'Residues', atoms:'Atoms'
};
/** E5: registry metrics get a readable name (column picker); unknown keys still print as themselves */
export const setLabel = (key, text) => { if (key && text) LABELS[key] = String(text); };
/* R10.2 D02: internal snake_case names are shown as plain words; the original key stays available as a tooltip (title) on the metric buttons */
const humanize = key => { const s = String(key); return /^[a-z0-9]+(_[a-z0-9]+)+$/.test(s) ? s.replace(/_/g,' ').replace(/^./, c => c.toUpperCase()) : s; };
export const label = key => LABELS[key] || (/^pc\d+$/i.test(key) ? String(key).toUpperCase() : humanize(key));

const xml = value => String(value ?? '').replace(/[&<>"']/g, char => ({
  '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&apos;'
})[char]);
const rgb = values => 'rgb(' + values.join(',') + ')';
const seriesKey = row => {
  const system = row.system ?? row.system_id ?? row.sid;
  return String(system && typeof system === 'object' ? system.id ?? 'all' : system ?? 'all');
};
const validRange = range => Array.isArray(range) && range.length === 2
  && range.every(Number.isFinite) && range[0] < range[1];
const cssToken = (name, fallback) => {
  const value = getComputedStyle(document.body).getPropertyValue(name).trim();
  return value || fallback;
};

function markerPath(ctx, marker, x, y, radius) {
  ctx.beginPath();
  if (marker === 'triangle') {
    ctx.moveTo(x, y - radius);
    ctx.lineTo(x + radius * .95, y + radius * .8);
    ctx.lineTo(x - radius * .95, y + radius * .8);
    ctx.closePath();
  } else if (marker === 'square') {
    ctx.rect(x - radius, y - radius, radius * 2, radius * 2);
  } else {
    ctx.arc(x, y, radius, 0, Math.PI * 2);
  }
}

function markerSvg(point, marker) {
  const x = point.x, y = point.y, r = point.radius;
  const common = ' fill="' + xml(point.color) + '" opacity="' + point.alpha + '"';
  if (marker === 'triangle') {
    return '<polygon points="' + x + ',' + (y-r) + ' ' + (x+r*.95) + ',' + (y+r*.8)
      + ' ' + (x-r*.95) + ',' + (y+r*.8) + '"' + common + '/>';
  }
  if (marker === 'square') {
    return '<rect x="' + (x-r) + '" y="' + (y-r) + '" width="' + (2*r)
      + '" height="' + (2*r) + '"' + common + '/>';
  }
  return '<circle cx="' + x + '" cy="' + y + '" r="' + r + '"' + common + '/>';
}

function autoRange(rows, key, robust = false) {
  let low = Infinity, high = -Infinity;
  if (robust) {                     // E5: optional 1-99 percentile range; values are not changed, only the axis window
    const v = rows.map(row => row[key]).filter(Number.isFinite).sort((a, b) => a - b);
    if (v.length >= 3) { low = v[Math.floor(.01 * (v.length - 1))]; high = v[Math.ceil(.99 * (v.length - 1))]; }
  }
  if (!Number.isFinite(low)) for (const row of rows) {
    low = Math.min(low, row[key]);
    high = Math.max(high, row[key]);
  }
  if (!Number.isFinite(low)) return [0, 1];
  const delta = high - low || Math.max(1, Math.abs(low) * .1);
  return [low - delta * .06, high + delta * .06];
}

export class Distribution {
  constructor(canvas, pick, filter) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    const onFs = () => { if (!canvas.isConnected) window.removeEventListener('ikki-fontscale', onFs); else this.draw(); };
    window.addEventListener('ikki-fontscale', onFs);
    this.pick = pick;
    this.filter = filter;
    this.rows = [];
    this.axes = [];
    this.visible = new Set();
    this.selected = new Set();
    this.selectionColorOnly = false;
    this.seriesColors = {};
    this.settings = {
      marker:'circle', markerSize:3.2, lineVisible:false, lineWidth:1.5,
      legendVisible:false, xRange:null, yRange:null, robust:false
    };
    this.abort = new AbortController();
    this.observer = new ResizeObserver(() => this.draw());
    this.observer.observe(canvas);
    const signal = this.abort.signal;
    // R10.2 D08: wheel = zoom around the cursor, Shift+drag = pan. State lives in this instance only (each plot has its own range).
    canvas.addEventListener('wheel', event => { if (this.zoomAt(event.clientX, event.clientY, event.deltaY)) event.preventDefault(); }, {signal, passive:false});
    canvas.addEventListener('pointermove', event => { if (this.panning) this.panTo(event.clientX, event.clientY); }, {signal});
    const endPan = () => { this.panning = null; };
    canvas.addEventListener('pointerup', endPan, {signal});
    canvas.addEventListener('pointercancel', endPan, {signal});
    canvas.addEventListener('pointerdown', event => {
      if (!event.shiftKey || event.button !== 0 || !this.extent || !this.axes.length) return;
      event.stopImmediatePropagation();
      this.panStart(event.clientX, event.clientY);
      canvas.setPointerCapture?.(event.pointerId);
    }, {signal});
    canvas.addEventListener('pointerdown', event => {
      const rect = canvas.getBoundingClientRect();
      this.start = [event.clientX - rect.left, event.clientY - rect.top];
      this.end = this.start;
      canvas.setPointerCapture?.(event.pointerId);
    }, {signal});
    canvas.addEventListener('pointermove', event => {
      const rect = canvas.getBoundingClientRect();
      const point = [event.clientX - rect.left, event.clientY - rect.top];
      if (this.start) {
        this.end = point;
        this.draw();
      } else {
        const closest = this.closest(point);
        canvas.title = ''; /* R10.2 D11: no hover popup over the data points; values are shown in the Analysis view / Selected values table */
        canvas.style.cursor = closest ? 'pointer' : '';
      }
    }, {signal});
    canvas.addEventListener('pointerup', () => {
      if (!this.start) return;
      const first = this.start, last = this.end;
      this.start = null;
      this.end = null;
      if (Math.hypot(first[0]-last[0], first[1]-last[1]) < 6) {
        const closest = this.closest(last);
        if (closest) this.pick(closest.row.id);
      } else if (this.extent) {
        const bounds = {};
        this.axes.forEach((key, index) => {
          const values = [first, last].map(point => index === 0
            ? this.extent.x[0] + (point[0]-this.pad.l)/this.pw*(this.extent.x[1]-this.extent.x[0])
            : this.extent.y[1] - (point[1]-this.pad.t)/this.ph*(this.extent.y[1]-this.extent.y[0]));
          bounds[key] = [Math.min(...values), Math.max(...values)];
        });
        this.filter(bounds);
      }
      this.draw();
    }, {signal});
  }

  set(rows, axes, visible, selected, color, identityColor = null) {
    this.rows = rows;
    this.axes = axes;
    this.visible = new Set(visible);
    this.selected = new Set(selected);
    this.color = color;
    this.identityColor = identityColor;
    this.draw();
  }

  setSelectionColorOnly(enabled = true) {
    this.selectionColorOnly = !!enabled;
    this.draw();
  }

  setSeriesColors(colors) {
    this.seriesColors = colors && typeof colors === 'object' ? {...colors} : {};
    this.draw();
  }

  /** R10.2 D08: zoom about a screen point (CSS px); false when the point is outside the plot area */
  zoomAt(clientX, clientY, deltaY) {
    if (!this.extent || !this.axes.length || !this.pw) return false;
    const rect = this.canvas.getBoundingClientRect(), px = clientX-rect.left, py = clientY-rect.top;
    if (px < this.pad.l || px > this.pad.l+this.pw || py < this.pad.t || py > this.pad.t+this.ph) return false;
    const f = deltaY < 0 ? .8 : 1.25, ex = this.extent.x, ey = this.extent.y;
    const xv = ex[0]+(px-this.pad.l)/this.pw*(ex[1]-ex[0]);
    const settings = {xRange:[xv-(xv-ex[0])*f, xv+(ex[1]-xv)*f]};
    if (this.axes.length === 2) { const yv = ey[1]-(py-this.pad.t)/this.ph*(ey[1]-ey[0]); settings.yRange = [yv-(yv-ey[0])*f, yv+(ey[1]-yv)*f]; }
    try { this.configure(settings); } catch { return false; }
    return true;
  }
  panStart(clientX, clientY) { if (this.extent && this.axes.length) this.panning = {x:clientX, y:clientY, ex:[...this.extent.x], ey:[...this.extent.y]}; }
  panTo(clientX, clientY) {
    const p = this.panning; if (!p || !this.pw) return;
    const dx = clientX-p.x, dy = clientY-p.y, sx = dx/this.pw*(p.ex[1]-p.ex[0]);
    const settings = {xRange:[p.ex[0]-sx, p.ex[1]-sx]};
    if (this.axes.length === 2) { const sy = dy/this.ph*(p.ey[1]-p.ey[0]); settings.yRange = [p.ey[0]+sy, p.ey[1]+sy]; }
    try { this.configure(settings); } catch {}
  }
  panEnd() { this.panning = null; }

  configure(settings) {
    const next = {...this.settings, ...settings};
    if (!['circle','triangle','square'].includes(next.marker)) throw Error('Invalid graph marker');
    if (!Number.isFinite(next.markerSize) || next.markerSize < 1 || next.markerSize > 12) throw Error('Invalid marker size');
    if (!Number.isFinite(next.lineWidth) || next.lineWidth < .25 || next.lineWidth > 8) throw Error('Invalid line width');
    if (next.xRange !== null && !validRange(next.xRange)) throw Error('Invalid X range');
    if (next.yRange !== null && !validRange(next.yRange)) throw Error('Invalid Y range');
    next.robust = !!next.robust;
    this.settings = next;
    this.draw();
  }

  closest(point) {
    let best = null, distance = 13;
    for (const item of this.points || []) {
      const current = Math.hypot(item.x-point[0], item.y-point[1]);
      if (current < distance) { best = item; distance = current; }
    }
    return best;
  }

  makeState(width, height) {
    const light = document.body.dataset.theme === 'light';
    const foreground = light ? '#33465c' : '#b7c7d9';
    const background = cssToken('--soft', light ? '#ffffff' : '#0d1521');
    const grid = light ? '#c4d0dc' : '#35465b';
    const axes = [...this.axes];
    const rows = this.rows.filter(row => axes.every(key => Number.isFinite(row[key])));
    const groups = new Map();
    for (const row of rows) {
      const key = seriesKey(row);
      if (!groups.has(key)) groups.set(key, {
        key,
        label:String(row.system_name ?? row.system?.name ?? row.system ?? row.system_id ?? 'All data'),
        points:[]
      });
    }
    const legend = this.settings.legendVisible && groups.size > 0;
    const pad = {l:58, r:legend ? 145 : 20, t:17, b:31};
    const plotWidth = width - pad.l - pad.r;
    const plotHeight = height - pad.t - pad.b;
    const extent = {
      x:validRange(this.settings.xRange) ? [...this.settings.xRange] : autoRange(rows, axes[0], this.settings.robust),
      y:axes.length === 2
        ? (validRange(this.settings.yRange) ? [...this.settings.yRange] : autoRange(rows, axes[1], this.settings.robust))
        : [0,1]
    };
    const x = value => pad.l + (value-extent.x[0])/(extent.x[1]-extent.x[0])*plotWidth;
    const y = value => pad.t + plotHeight - (value-extent.y[0])/(extent.y[1]-extent.y[0])*plotHeight;
    const values = rows.map(row => row[this.color]).filter(Number.isFinite);
    const low = values.length ? Math.min(...values) : 0;
    const high = values.length ? Math.max(...values) : 1;
    const bins = new Map(), points = [];
    const neutral = light ? [112,126,142] : [91,105,123];
    /* D19: time-series min/max envelope. One pixel column per series keeps its lowest, highest, first and last record (plus every picked record), so a 20000-frame
       trace is drawn as at most ~4 points per column without losing any extreme; zoom/resize recompute it from the full rows. 2-D scatter plots are never thinned. */
    const inRange = row => { const px = x(row[axes[0]]), py = y(row[axes[1]]); return px >= pad.l && px <= pad.l+plotWidth && py >= pad.t && py <= pad.t+plotHeight; };
    const eligible = axes.length === 2 && /^(time|time_ps|time_ns|frame)$/.test(axes[0]) && !this.settings.noDecimate && rows.length > 4*Math.max(1,plotWidth);
    let order = rows.map((_, i) => i), inView = rows.length;
    if (eligible) {
      const col = new Map(), keep = new Set(); inView = 0;
      rows.forEach((row, i) => {
        if (!inRange(row)) return;
        inView++;
        if (this.selected.has(row.id)) { keep.add(i); return; }
        const k = seriesKey(row)+'|'+Math.floor(x(row[axes[0]])), v = row[axes[1]], b = col.get(k);
        if (!b) col.set(k, {lo:i, hi:i, first:i, last:i});
        else { if (v < rows[b.lo][axes[1]]) b.lo = i; if (v > rows[b.hi][axes[1]]) b.hi = i; b.last = i; }
      });
      for (const b of col.values()) { keep.add(b.lo); keep.add(b.hi); keep.add(b.first); keep.add(b.last); }
      order = [...keep].sort((p, q) => p-q);
    }
    order.forEach(index => {
      const row = rows[index];
      const px = x(row[axes[0]]);
      let py;
      if (axes.length === 2) py = y(row[axes[1]]);
      else {
        const bin = Math.floor((px-pad.l)/8), count = bins.get(bin) || 0;
        bins.set(bin, count+1);
        py = pad.t + plotHeight*.8 - (count % Math.max(1,Math.floor(plotHeight/10)))*8;
      }
      if (px < pad.l || px > pad.l+plotWidth
        || (axes.length === 2 && (py < pad.t || py > pad.t+plotHeight))) return;
      const picked = this.selected.has(row.id);
      const identityIndex = Number.isInteger(row.system_index136) ? row.system_index136 : index;
      const fallback = metricColor(identityIndex,'cluster',0,7).map(value => Math.round(value*255));
      const metric = metricColor(
        this.color === 'identity' ? identityIndex : row[this.color],
        this.color === 'identity' ? 'cluster' : this.color, low, high
      ).map(value => Math.round(value*255));
      const custom = this.seriesColors[seriesKey(row)];
      const chosen = this.selectionColorOnly
        ? (picked ? (this.identityColor ? this.identityColor(row.id) : fallback) : neutral)
        : (picked && this.identityColor ? this.identityColor(row.id) : metric);
      const color = typeof custom === 'string' && /^#[0-9a-f]{6}$/i.test(custom)
        ? custom : rgb(chosen);
      const alpha = picked ? 1 : this.selected.size
        ? (this.visible.has(row.id) ? .50 : .16)
        : (this.visible.has(row.id) ? .92 : .22);
      const point = {
        x:px, y:py, row, color, alpha, picked,
        radius:picked ? this.settings.markerSize*1.47 : this.settings.markerSize,
        series:seriesKey(row)
      };
      points.push(point);
      groups.get(point.series).points.push(point);
    });
    return {
      width,height,light,background,foreground,grid,axes,extent,pad,rowCount:rows.length,
      ticks:{x:makeTicks(extent.x[0],extent.x[1],{target:Math.max(2,Math.min(8,Math.round(plotWidth/70))),integer:isIntegerData(rows,axes[0])}),
             y:axes.length===2?makeTicks(extent.y[0],extent.y[1],{target:Math.max(2,Math.min(8,Math.round(plotHeight/36))),integer:isIntegerData(rows,axes[1])}):[]},
      plotWidth,plotHeight,points,groups:[...groups.values()],
      decimation:{eligible, original:rows.length, inView, rendered:points.length},
      settings:{...this.settings}
    };
  }

  draw() {
    const canvas = this.canvas, rect = canvas.getBoundingClientRect();
    const width = rect.width, height = rect.height;
    if (width < 5 || height < 5) return;
    const dpr = Math.min(devicePixelRatio || 1, 2);
    canvas.width = Math.round(width*dpr);
    canvas.height = Math.round(height*dpr);
    const ctx = this.ctx;
    ctx.setTransform(dpr,0,0,dpr,0,0);
    const t0 = performance.now();
    const state = this.makeState(width,height);
    this.decimation = {...state.decimation, stateMs:performance.now()-t0, plotWidth:state.plotWidth, plotHeight:state.plotHeight};
    this.state = state;
    this.pad = state.pad;
    this.pw = state.plotWidth;
    this.ph = state.plotHeight;
    this.extent = state.extent;
    this.points = state.points.map(point => ({x:point.x,y:point.y,row:point.row}));
    ctx.fillStyle = state.background;
    ctx.fillRect(0,0,width,height);
    if (!state.axes.length || state.plotWidth <= 0 || state.plotHeight <= 0) return;
    ctx.font = Math.round(11*(parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--ui-font-scale'))||1)*10)/10 + 'px system-ui'; /* D01: canvas text follows Font Scale */
    ctx.fillStyle = state.foreground;
    ctx.strokeStyle = state.grid;
    const tx = v => state.pad.l+(v-state.extent.x[0])/(state.extent.x[1]-state.extent.x[0])*state.plotWidth;
    const ty = v => state.pad.t+(state.extent.y[1]-v)/(state.extent.y[1]-state.extent.y[0])*state.plotHeight;
    for (const t of state.ticks.x) {
      const px=tx(t.v);
      ctx.beginPath(); ctx.moveTo(px,state.pad.t); ctx.lineTo(px,height-state.pad.b); ctx.stroke();
      ctx.textAlign='center';
      ctx.fillText(t.label,px,height-17);
    }
    if (state.axes.length===2) for (const t of state.ticks.y) {
      const py=ty(t.v);
      ctx.beginPath(); ctx.moveTo(state.pad.l,py); ctx.lineTo(width-state.pad.r,py); ctx.stroke();
      ctx.textAlign='right';
      ctx.fillText(t.label,state.pad.l-7,py+3);
    }
    ctx.textAlign='center';
    ctx.fillText(label(state.axes[0]) + (state.settings.robust && !validRange(state.settings.xRange) ? ' (robust)' : ''),width/2,height-3);
    if (state.axes.length===2) {
      ctx.save(); ctx.translate(11,height/2); ctx.rotate(-Math.PI/2);
      ctx.fillText(label(state.axes[1]) + (state.settings.robust && !validRange(state.settings.yRange) ? ' (robust)' : ''),0,0); ctx.restore();
    }
    if (state.settings.lineVisible && state.axes.length===2) {
      for (const group of state.groups) {
        const points = [...group.points].sort((a,b)=>a.x-b.x);
        if (points.length<2) continue;
        ctx.beginPath(); ctx.moveTo(points[0].x,points[0].y);
        for (const point of points.slice(1)) ctx.lineTo(point.x,point.y);
        ctx.strokeStyle=points[0].color; ctx.lineWidth=state.settings.lineWidth;
        ctx.globalAlpha=Math.min(...points.map(point=>point.alpha));
        ctx.stroke();
      }
      ctx.globalAlpha=1;
    }
    for (const point of state.points) {
      ctx.globalAlpha=point.alpha; ctx.fillStyle=point.color;
      markerPath(ctx,state.settings.marker,point.x,point.y,point.radius);
      ctx.fill();
      if (point.picked) {
        ctx.globalAlpha=1; ctx.strokeStyle=point.color; ctx.lineWidth=1.9;
        ctx.beginPath(); ctx.arc(point.x,point.y,point.radius+3,0,2*Math.PI); ctx.stroke();
      }
    }
    ctx.globalAlpha=1;
    if (!state.points.length) {
      ctx.fillStyle=state.foreground;
      ctx.fillText(state.rowCount
        ? 'No data in the selected axis range'
        : 'No numeric results in the chosen variables',width/2,height/2);
    }
    if (state.settings.legendVisible) {
      ctx.font = Math.round(11*(parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--ui-font-scale'))||1)*10)/10 + 'px system-ui';
      state.groups.slice(0,10).forEach((group,index)=>{
        const py=state.pad.t+13+index*16;
        ctx.fillStyle=group.points[0]?.color||state.foreground;
        ctx.fillRect(width-state.pad.r+10,py-8,9,9);
        ctx.fillStyle=state.foreground; ctx.textAlign='left';
        ctx.fillText(group.label.slice(0,20),width-state.pad.r+25,py);
      });
    }
    this.onDraw?.({shown: state.points.length, finite: state.rowCount, total: this.rows.length, axes: state.axes}); // E5: count readout (axis bar)
    if (this.start && this.end) {
      ctx.fillStyle='#8799dd33'; ctx.strokeStyle='#a4b7f0';
      ctx.fillRect(this.start[0],this.start[1],this.end[0]-this.start[0],this.end[1]-this.start[1]);
      ctx.strokeRect(this.start[0],this.start[1],this.end[0]-this.start[0],this.end[1]-this.start[1]);
    }
  }

  serializeSVG() {
    this.draw();
    const s = this.state;
    if (!s?.axes.length || !s.rowCount) throw Error('No numeric graph data');
    const out = ['<svg xmlns="http://www.w3.org/2000/svg" width="' + s.width
      + '" height="' + s.height + '" viewBox="0 0 ' + s.width + ' ' + s.height + '">'];
    out.push('<rect width="100%" height="100%" fill="' + xml(s.background) + '"/>');
    out.push('<g stroke="' + xml(s.grid) + '" stroke-width="1">');
    const tx = v => s.pad.l+(v-s.extent.x[0])/(s.extent.x[1]-s.extent.x[0])*s.plotWidth;
    const ty = v => s.pad.t+(s.extent.y[1]-v)/(s.extent.y[1]-s.extent.y[0])*s.plotHeight;
    for (const t of s.ticks.x) {
      const px=tx(t.v);
      out.push('<line x1="' + px + '" y1="' + s.pad.t + '" x2="' + px + '" y2="' + (s.height-s.pad.b) + '"/>');
    }
    if (s.axes.length===2) for (const t of s.ticks.y) {
      const py=ty(t.v);
      out.push('<line x1="' + s.pad.l + '" y1="' + py + '" x2="' + (s.width-s.pad.r) + '" y2="' + py + '"/>');
    }
    out.push('</g><g fill="' + xml(s.foreground) + '" font-family="system-ui" font-size="11">');
    for (const t of s.ticks.x) out.push('<text x="' + tx(t.v) + '" y="' + (s.height-17) + '" text-anchor="middle">' + t.label + '</text>');
    if (s.axes.length===2) for (const t of s.ticks.y) out.push('<text x="' + (s.pad.l-7) + '" y="' + (ty(t.v)+3) + '" text-anchor="end">' + t.label + '</text>');
    out.push('<text x="' + (s.width/2) + '" y="' + (s.height-3)
      + '" text-anchor="middle">' + xml(label(s.axes[0])) + '</text>');
    if (s.axes.length===2) out.push('<text transform="translate(11 ' + (s.height/2)
      + ') rotate(-90)" text-anchor="middle">' + xml(label(s.axes[1])) + '</text>');
    out.push('</g>');
    if (s.settings.lineVisible && s.axes.length===2) {
      for (const group of s.groups) {
        const points=[...group.points].sort((a,b)=>a.x-b.x);
        if (points.length<2) continue;
        const opacity=Math.min(...points.map(point=>point.alpha));
        out.push('<polyline fill="none" stroke="' + xml(points[0].color)
          + '" stroke-width="' + s.settings.lineWidth + '" opacity="' + opacity
          + '" points="' + points.map(point=>point.x+','+point.y).join(' ') + '"/>');
      }
    }
    for (const point of s.points) {
      out.push(markerSvg(point,s.settings.marker));
      if (point.picked) out.push('<circle cx="' + point.x + '" cy="' + point.y + '" r="'
        + (point.radius+3) + '" fill="none" stroke="' + xml(point.color) + '" stroke-width="1.9"/>');
    }
    if (!s.points.length) out.push('<text x="' + (s.width/2) + '" y="' + (s.height/2)
      + '" text-anchor="middle" fill="' + xml(s.foreground)
      + '" font-family="system-ui" font-size="11">No data in the selected axis range</text>');
    if (s.settings.legendVisible) {
      s.groups.slice(0,10).forEach((group,index)=>{
        const py=s.pad.t+13+index*16;
        out.push('<rect x="' + (s.width-s.pad.r+10) + '" y="' + (py-8)
          + '" width="9" height="9" fill="' + xml(group.points[0]?.color||s.foreground) + '"/>');
        out.push('<text x="' + (s.width-s.pad.r+25) + '" y="' + py + '" fill="'
          + xml(s.foreground) + '" font-family="system-ui" font-size="11">'
          + xml(group.label.slice(0,20)) + '</text>');
      });
    }
    out.push('</svg>');
    return out.join('');
  }

  async exportPNG(scale=2) {
    if (!Number.isFinite(scale) || scale<1 || scale>4) throw Error('Invalid PNG scale');
    const svg=this.serializeSVG();
    const source=new Blob([svg],{type:'image/svg+xml'});
    const url=URL.createObjectURL(source), image=new Image();
    try {
      await new Promise((resolve,reject)=>{
        image.onload=resolve;
        image.onerror=()=>reject(Error('Graph PNG rendering failed'));
        image.src=url;
      });
      const canvas=document.createElement('canvas');
      canvas.width=Math.round(this.state.width*scale);
      canvas.height=Math.round(this.state.height*scale);
      canvas.getContext('2d').drawImage(image,0,0,canvas.width,canvas.height);
      return await new Promise((resolve,reject)=>canvas.toBlob(
        blob=>blob?resolve(blob):reject(Error('Graph PNG encoding failed')), 'image/png'
      ));
    } finally {
      URL.revokeObjectURL(url);
    }
  }

  dispose() {
    this.observer.disconnect();
    this.abort.abort();
    this.rows=[];
    this.points=[];
  }
}
