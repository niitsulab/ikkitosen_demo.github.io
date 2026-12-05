// SomaTO keyboard bindings (design 03 5.3 / 2.3).  Registered once at boot (core/boot.js UNITS); the single document listener in core/keys.js
// ignores typing, IME composition, open dialogs and slider / separator / tab widgets, and lets Space / Enter on a focused button click it.
import * as keys from '../core/keys.js';
const tl=(c,fn)=>c?.timelineApi&&fn(c.timelineApi);
const when=c=>!!c?.timelineApi?.enabled?.();
export function install(){
  const bind=(k,label,run)=>keys.bind({keys:k,scope:'somato',label,when,run:c=>tl(c,run)});
  bind(' ','Timeline: play / pause',a=>a.togglePlay());
  bind('ArrowLeft','Timeline: previous frame',a=>a.step(-1));
  bind('ArrowRight','Timeline: next frame',a=>a.step(1));
  bind('Shift+ArrowLeft','Timeline: back 10 frames',a=>a.step(-10));
  bind('Shift+ArrowRight','Timeline: forward 10 frames',a=>a.step(10));
  bind('Home','Timeline: first frame',a=>a.toStart());
  bind('End','Timeline: last frame',a=>a.toEnd());
}
