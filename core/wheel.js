// E6 (design 03 8.2): one place that turns a WheelEvent into pixels.  Mice report lines (Firefox: deltaMode 1) or pages, trackpads report pixels,
// and a pinch gesture arrives as ctrl+wheel with tiny deltas; without this a zoom is ~16x too slow on Firefox/Windows and far too fast on a trackpad.
const LINE=16, PAGE=800, CAP=240;
export function normalizeWheel(e,pageSize=PAGE){
  const k=e.deltaMode===1?LINE:e.deltaMode===2?pageSize:1;
  let dx=(e.deltaX||0)*k, dy=(e.deltaY||0)*k;
  if(e.ctrlKey){ dx*=8; dy*=8; }                                   // pinch-to-zoom
  const cap=v=>Math.max(-CAP,Math.min(CAP,v));                    // one notch of a free-spinning wheel must not jump the whole range
  return {dx:cap(dx),dy:cap(dy)};
}
