// Classic (non-module) script, first thing in <body>: sets the theme before the first paint (design 03 5.7).  CSP forbids inline scripts, so it is a file.
(function(){try{var p=(JSON.parse(localStorage.getItem('ikki.prefs.v1')||'{}')||{}).theme;if(p!=='light'&&p!=='dark'&&p!=='system')p='system';
var t=p==='system'?(matchMedia('(prefers-color-scheme: light)').matches?'light':'dark'):p;
document.documentElement.dataset.theme=t;document.documentElement.dataset.themePref=p;document.body.dataset.theme=t;}catch(e){document.documentElement.dataset.theme='dark';}})();
