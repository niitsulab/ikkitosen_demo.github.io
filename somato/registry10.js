// R10.2 D19: the separate "Analysis registry" selector (Metric + a long Condition list) was removed. The ~60 recorded SomaTO analysis conditions
// (public manifest notes.somato_analyze2) are reached through the ordinary Analysis settings (Analysis type, Selection, Fit definition, Frame range,
// Compute all Systems); the demo adapter (demo_fetch.js) resolves those settings to the recorded result, and a condition that was never recorded
// opens the shared "Not available in the web demo" popup. Kept as a no-op so existing imports stay valid.
export function installRegistry10(ctrl){return ctrl;}
