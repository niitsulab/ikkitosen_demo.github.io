import {api, toast, runJob, makeJobUI} from './common.js';
import {metricColor} from './geometry.js';

const SECTIONS = {selection: 'Selection', reference: 'Reference', frames: 'Frames', other: 'Other'};
const defaultColor = index => metricColor(index, 'cluster', 0, 7)
  .map(channel => Math.round(Math.max(0, Math.min(1, channel)) * 255));
const safe = fn => (...args) => Promise.resolve().then(() => fn(...args)).catch(error => {
  if (error?.name !== 'AbortError') toast(error?.message || String(error));
});
const find = (root, selector) => root.querySelector(selector);

export class AnalysisRegistry143 {
  constructor() { this.items = new Map(); }
  register(item) {
    const spec = item?.spec;
    if (!spec?.id || !spec?.name) throw Error('Invalid imported analysis');
    if (this.items.has(spec.id)) throw Error(`Analysis ID already registered: ${spec.id}`);
    this.items.set(spec.id, structuredClone(item));
  }
  get(id) { return this.items.get(id) || null; }
  list() { return [...this.items.values()]; }
}

function makeControl(param) {
  const label = document.createElement('label');
  label.className = 'soma-parameter143';
  const name = document.createElement('span');
  name.textContent = param.label;
  label.append(name);
  let input;
  if (param.type === 'enum') {
    input = document.createElement('select');
    for (const value of param.choices || []) input.add(new Option(String(value), String(value)));
  } else {
    input = document.createElement('input');
    input.type = param.type === 'boolean' ? 'checkbox' : param.type === 'integer' || param.type === 'float' ? 'number' : 'text';
    if (param.type === 'integer') input.step = '1';
    if (param.type === 'float') input.step = 'any';
    if (param.min !== undefined) input.min = String(param.min);
    if (param.max !== undefined) input.max = String(param.max);
  }
  input.dataset.param = param.key;
  input.required = !!param.required && param.type !== 'boolean';
  if (param.type === 'boolean') input.checked = !!param.default;
  else if (param.default != null) input.value = String(param.default);
  label.append(input);
  if (param.description) {
    const help = document.createElement('small');
    help.textContent = param.description;
    label.append(help);
  }
  return label;
}

export function renderParameters143(container, parameters) {
  container.replaceChildren();
  const sections = new Map();
  for (const param of parameters || []) {
    const name = param.section || 'other';
    if (!sections.has(name)) {
      const group = document.createElement('fieldset');
      group.className = 'soma-parameter-section143';
      const legend = document.createElement('legend');
      legend.textContent = SECTIONS[name] || SECTIONS.other;
      group.append(legend);
      sections.set(name, group);
      container.append(group);
    }
    sections.get(name).append(makeControl(param));
  }
}

export function readParameters143(container, parameters) {
  const values = {};
  for (const param of parameters || []) {
    const input = [...container.querySelectorAll('[data-param]')].find(el => el.dataset.param === param.key);
    if (!input) throw Error(`Missing parameter: ${param.label}`);
    const raw = input.type === 'checkbox' ? input.checked : input.value.trim();
    if (param.required && raw === '') { input.focus(); throw Error(`${param.label} is required`); }
    let value = raw;
    if (param.type === 'integer' || param.type === 'float') {
      if (raw === '' && !param.required) { values[param.key] = null; continue; }
      value = Number(raw);
      if (!Number.isFinite(value) || param.type === 'integer' && !Number.isInteger(value)) {
        input.focus(); throw Error(`${param.label} must be a valid ${param.type}`);
      }
      if (param.min !== undefined && value < param.min || param.max !== undefined && value > param.max) {
        input.focus(); throw Error(`${param.label} is outside the allowed range`);
      }
    }
    if (param.type === 'enum' && !(param.choices || []).some(choice => String(choice) === String(value))) {
      input.focus(); throw Error(`${param.label} has an invalid choice`);
    }
    values[param.key] = value;
  }
  return values;
}

function readTitle(root, fallback) {
  const input = find(root, '#somaAnalysisTitle143');
  let title = (input?.value || '').trim();
  if (!title && fallback) { title = String(fallback).slice(0, 120); if (input) input.value = title; }   // empty Title -> automatic name, never an error
  if (!title || title.length > 120) {
    input?.focus();
    throw Error('Analysis Title must be 1–120 characters');
  }
  return title;
}
function autoTitle(ctrl, kindEl) {
  const label = kindEl?.selectedOptions?.[0]?.textContent?.trim() || kindEl?.value || 'Analysis';
  const n = (ctrl.s.analysisHistory?.length || 0) + 1;
  return label + ' / ' + (ctrl.systems.length > 1 ? ctrl.systems.length + ' systems' : (ctrl.systems[0]?.name || 'system')) + ' #' + n;
}

function colorArray(value, index) {
  if (!/^#[0-9a-f]{6}$/i.test(value || '')) return defaultColor(index);
  return [1, 3, 5].map(i => parseInt(value.slice(i, i + 2), 16));
}
function colorHex(value) {
  if (typeof value === 'string') return value;
  return Array.isArray(value) && value.length === 3 ? '#' + value.map(x => Number(x).toString(16).padStart(2, '0')).join('') : null;
}

export function installSomaAnalysis143(ctrl) {
  const root = ctrl.root;
  const kind = find(root, '#somaAnalysisKind');
  const compute = find(root, '#runSomaAnalysis');
  const fileInput = find(root, '#analysisFile');
  if (!kind || !compute || !fileInput) return;

  const registry = new AnalysisRegistry143();
  ctrl.analysisRegistry143 = registry;
  const analysisSection = kind.closest('.section');
  const standard = find(analysisSection, '.analysis-target-box');
  const standardOptions = find(analysisSection, '.analysis-options110');
  const titleLabel = document.createElement('label');
  titleLabel.className = 'analysis-title143';
  titleLabel.textContent = 'Analysis Title';
  const titleInput = document.createElement('input');
  titleInput.id = 'somaAnalysisTitle143';
  titleInput.type = 'text';
  titleInput.maxLength = 120;
  titleInput.required = true;
  titleInput.autocomplete = 'off';
  titleInput.placeholder = 'WT_RMSF_CA';
  titleInput.value = ctrl.s.analysisTitle143 || '';
  titleLabel.append(titleInput);
  analysisSection.prepend(titleLabel);
  titleInput.addEventListener('input', () => { ctrl.s.analysisTitle143 = titleInput.value; ctrl.changed(); }, {signal: ctrl.signal});

  const dynamic = document.createElement('div');
  dynamic.id = 'somaPluginParameters143';
  dynamic.className = 'soma-plugin-parameters143';
  dynamic.hidden = true;
  const parameterFields = document.createElement('div');
  dynamic.append(parameterFields);
  const trust = document.createElement('label');
  trust.className = 'soma-plugin-trust143';
  const trustInput = document.createElement('input');
  trustInput.type = 'checkbox';
  trust.append(trustInput, document.createTextNode(' I trust this Python code and allow it to run locally'));
  dynamic.append(trust);
  standard?.after(dynamic);

  const addOption = item => {
    const value = `plugin:${item.spec.id}`;
    if (![...kind.options].some(option => option.value === value)) {
      const option = new Option(item.spec.name, value);
      option.dataset.source = 'python';
      kind.add(option);
    }
  };
  const updateForm = () => {
    const plugin = kind.value.startsWith('plugin:') ? registry.get(kind.value.slice(7)) : null;
    dynamic.hidden = !plugin;
    if (standard) standard.hidden = !!plugin;
    if (standardOptions) standardOptions.hidden = !!plugin;
    if (plugin) renderParameters143(parameterFields, plugin.spec.parameters);
    else trustInput.checked = false;
  };
  kind.addEventListener('change', updateForm, {signal: ctrl.signal});

  const showResult = ctrl.showAnalysis.bind(ctrl);
  ctrl.showAnalysis = (result, ...args) => {
    const output = showResult(result, ...args);
    const displayTitle = result?.analysis_title || result?.name || result?.kind || 'Analysis';
    const current = (ctrl.s.analysisHistory || []).find(item => item.id === result?.id);
    if (current) current.title = displayTitle;
    const history = find(root, '#somaAnalysisHistory');
    // E3 (A-3.2): the label of a history button follows its analysis id, not its position (sorting / re-rendering / equal titles cannot mix them up)
    for (const button of history?.querySelectorAll('button[data-analysis-id]') || []) {
      const item = (ctrl.s.analysisHistory || []).find(x => x.id === button.dataset.analysisId);
      if (item) {
        button.textContent = item.title || item.kind || 'Analysis';
        button.title = item.title || item.kind || 'Analysis';
      }
    }
    if (result?.systems && ctrl.analysisPlot?.setSeriesColors) {
      ctrl.analysisPlot.setSeriesColors(Object.fromEntries(result.systems.map(system => [system.id, colorHex(system.color)]).filter(([, color]) => color)));
    }
    return output;
  };

  const restore = async () => {
    const reply = await api('/api/analysis-spec143/list');
    for (const item of reply.items || []) {
      if (registry.get(item.spec?.id)) continue;
      registry.register(item);
      addOption(item);
    }
    if (ctrl.s.analysisKind143 && [...kind.options].some(option => option.value === ctrl.s.analysisKind143)) kind.value = ctrl.s.analysisKind143;
    updateForm();
  };
  const oldInit = ctrl.init.bind(ctrl);
  ctrl.init = async (...args) => { const result = await oldInit(...args); await restore(); return result; };

  const oldFileChange = fileInput.onchange;
  root.addEventListener('change', event => {
    if (event.target !== fileInput) return;
    event.stopImmediatePropagation();
    safe(async () => {
      const file = fileInput.files?.[0];
      if (!file) return;
      const code = await file.text();
      if (!code.includes('IKKITOSEN_ANALYSIS')) {
        oldFileChange?.call(fileInput, event);
        return;
      }
      if (!file.name.toLowerCase().endsWith('.py') || file.size > 512000) throw Error('Select one Python source file below 512 kB');
      const inspected = await api('/api/analysis-spec143/inspect', {code});
      const dialog = document.getElementById('dialog');
      const body = document.getElementById('dialogBody');
      body.replaceChildren();
      const heading = document.createElement('h2');
      heading.textContent = `Register ${inspected.spec.name}`;
      const description = document.createElement('p');
      description.textContent = inspected.spec.description || 'This analysis will be added to SomaTO Structure Compute.';
      const summary = document.createElement('p');
      summary.textContent = `ID: ${inspected.spec.id} · ${inspected.spec.parameters?.length || 0} parameters. Import reads metadata without running the Python code.`;
      const source = document.createElement('textarea');
      source.readOnly = true;
      source.rows = 14;
      source.value = code;
      source.className = 'full';
      const register = document.createElement('button');
      register.type = 'button';
      register.className = 'primary';
      register.textContent = 'Register analysis';
      register.onclick = safe(async () => {
        register.disabled = true;
        try {
          const item = await api('/api/analysis-spec143/register', {code});
          registry.register(item);
          addOption(item);
          kind.value = `plugin:${item.spec.id}`;
          kind.dispatchEvent(new Event('change', {bubbles: true}));
          dialog.close();
          ctrl.changed();
        } finally { register.disabled = false; }
      });
      body.append(heading, description, summary, source, register);
      dialog.showModal();
    })();
  }, {capture: true, signal: ctrl.signal});

  compute.onclick = safe(async () => {
    const title = readTitle(root, autoTitle(ctrl, kind));
    if (!ctrl.systems.length) throw Error('Load at least one System');
    ctrl.s.analysisKind143 = kind.value;
    ctrl.pause();
    ctrl.running = true;
    try {
      if (kind.value.startsWith('plugin:')) {
        const analysisId = kind.value.slice(7);
        const item = registry.get(analysisId);
        if (!item) throw Error('Imported analysis is unavailable. Import it again.');
        if (!trustInput.checked) { trustInput.focus(); throw Error('Confirm that you trust this Python code before Compute'); }
        const parameters = readParameters143(parameterFields, item.spec.parameters);
        const job = await api('/api/python', {analysis_id: analysisId, parameters, ids: ctrl.systems.map(system => system.id), mode: 'somato.structure', confirmed: true, analysis_title: title, timeout: 600});
        const result = await runJob(job, ctrl.signal, makeJobUI);
        trustInput.checked = false;
        ctrl.showAnalysis(result, true);
        ctrl.changed();
        return;
      }
      const all = [];
      const pbcs = [];           // PBC report (method, or split-frame warning for raw-coordinate built-ins) of each System's job
      const windows = [];        // E3: the `window` (time range, stride, frames) of each System's job, kept with the combined result
      let resultKind = kind.value;
      const skipped = [];
      for (const [index, system] of ctrl.systems.entries()) {
        const stride = Math.max(1, Number(find(root, '#analysisStride')?.value) || 1);
        const startText = find(root, '#analysisStart')?.value || '';
        const endText = find(root, '#analysisEnd')?.value || '';
        const start = startText === '' ? null : Number(startText);
        const end = endText === '' ? null : Number(endText);
        const selection = find(root, '#analysisSelection')?.value || 'protein';
        const fit = find(root, '#analysisFit')?.value || 'all';
        const feature = find(root, '#analysisFeature')?.value || 'all';
        let job, result;
        try {
        if (kind.value === 'rmsd') {
          job = await api('/api/somato/rmsd', {sid: system.id, fit, feature, stride, start, end, selection_text: selection, language: system.language});
        } else {
          const body = {sid: system.id, kind: kind.value, selection_text: selection, language: system.language, stride, start, end};
          if (kind.value === 'rmsf') body.fit_selection = find(root, '#somaFitAtoms110')?.value || selection;
          if (kind.value === 'distance') Object.assign(body, {group_a: find(root, '#somaDistanceA110')?.value || 'protein', group_b: find(root, '#somaDistanceB110')?.value || 'protein', axis: find(root, '#somaDistanceAxis110')?.value || 'r', minimum_image: !!find(root, '#distanceMIC110')?.checked});
          if (['pore', 'hole', 'chap'].includes(kind.value)) {
            body.axis = find(root, '[data-hole-axis]')?.value || 'z';
            body.step = Number(find(root, '[data-hole-step]')?.value || 0.5);
            const point = find(root, '[data-cpoint]')?.value?.trim();
            if (point) {
              body.cpoint = point.split(/[\s,]+/).map(Number);
              if (body.cpoint.length !== 3 || body.cpoint.some(value => !Number.isFinite(value))) throw Error('Enter a valid pore point X Y Z');
            }
          }
          job = await api('/api/somato/analyze', body);
        }
        result = await runJob(job, ctrl.signal, makeJobUI);
        } catch (error) {   // D19: a condition that was not recorded for this System is skipped; the other Systems are still shown (the shared popup names the unavailable one)
          if (/not available in the web demo/i.test(String(error?.message || error))) { skipped.push(system.name); continue; }
          throw error;
        }
        resultKind = result.kind || resultKind;
        if (result.pbc) pbcs.push({...result.pbc, source_system: result.pbc.system, system: system.id, system_name: system.name});   // r9: the recorded job's own id is provenance only; everything keyed by the public System id
        if (result.window) windows.push({...result.window, source_system: result.window.system, system: system.id, system_name: system.name});
        const rows = result.records || (result.times_ps && result.rmsd ? result.times_ps.map((time, frame) => ({frame, time, time_ps: time, rmsd: result.rmsd[frame]})) : []);
        for (const row of rows) { const raw = String(row.id ?? row.frame ?? all.length); all.push({...row, id: raw.startsWith(system.id + ':') ? raw : `${system.id}:${raw}`, system: system.id, system_name: system.name, system_index136: index}); }   // E3: the built-in RMSD rows already carry '<sid>:<frame>'
      }
      if (!all.length && skipped.length) throw Error('Not available in the web demo: this condition was not recorded for ' + skipped.join(', '));
      const systems = ctrl.systems.map((system, index) => ({id: system.id, name: system.name, color: colorArray(ctrl.s.systemColors?.[system.id], index)}));
      const combined = await api('/api/analysis143/combine', {kind: resultKind, analysis_title: title, records: all, systems, ...(windows.length ? {windows} : {}), ...(pbcs.length ? {pbc: pbcs} : {})});
      ctrl.showAnalysis(combined, true);
      ctrl.changed();
    } finally {
      ctrl.running = false;
      find(root, '#jobBox')?.classList.remove('active');
    }
  });

  // The legacy Python editor remains available for old plugins. Its Compute action
  // also needs a title before a new saved result is shown.
  document.addEventListener('click', event => {
    const button = event.target.closest?.('#pluginExecute');
    if (!button || ctrl.closed || !document.getElementById('dialog')?.open) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    safe(async () => {
      const title = readTitle(root, autoTitle(ctrl, find(root, '#somaAnalysisKind') || root.querySelector('.soma-analysis select')));
      const previous = ctrl.currentAnalysis?.id;
      const original = button.onclick;
      await original?.call(button, event);
      const id = ctrl.currentAnalysis?.id;
      if (id && id !== previous && /^[a-f0-9]{24}$/i.test(id)) {
        const result = await api(`/api/analysis/${id}/title`, {analysis_title: title});
        ctrl.showAnalysis(result, true);
      }
    })();
  }, {capture: true, signal: ctrl.signal});

  restore().catch(error => toast(error.message));
}
