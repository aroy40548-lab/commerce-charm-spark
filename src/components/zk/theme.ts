/** Light / night theme of the storefront. Saved per device; follows the phone's setting until the shopper picks one. */
export const THEME_KEY = "zankyo-store-theme";

/**
 * Runs in <head> before the first paint: theme, lighter effects on weak phones, and the intro.
 * The admin panel keeps its own look. When the opening motion plays is set in Admin → Edit Store (the "zk-intro" meta tag);
 * it never plays on pages where people are busy (checkout, account, sign in, Social). Other loads only fade in.
 * It also never plays while the store is closed: those pages have nothing that takes the red cover away again.
 * Someone who pressed "Skip intro" gets the site straight away for 24 hours (see Intro.tsx).
 * The router can run head scripts again when moving between pages; it must only ever run once, at the first load.
 */
export const HEAD_SCRIPT = `(function(){try{if(window.__zkHead)return;window.__zkHead=1;var d=document.documentElement,p=location.pathname;if(p==="/admin"||p.indexOf("/admin/")===0||location.hostname.indexOf("admin.")===0){d.dataset.zk="admin";return}
var t=localStorage.getItem("${THEME_KEY}")||(matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light");d.dataset.theme=t;if(t==="dark")d.classList.add("dark");
var n=navigator;if((n.deviceMemory&&n.deviceMemory<=2)||(n.connection&&n.connection.saveData)||matchMedia("(max-width:900px)").matches||matchMedia("(hover:none)").matches)d.classList.add("zk-lite");
var g=document.querySelector("meta[name=zk-launch]");if(g&&g.content==="1"&&!/^\\/(main|auth|about|terms|privacy|returns)(\\/|$)/.test(p))d.dataset.launch="1";
if(!(g&&g.content==="1")&&!/^\\/(prebook|main|test100|checkout|account|auth|order-success|social|reels|u|p|tag|search)(\\/|$)/.test(p)&&location.search.indexOf("edit=1")<0&&!matchMedia("(prefers-reduced-motion:reduce)").matches){
var q=document.querySelector("meta[name=zk-intro]"),c=((q&&q.content)||"always|1|30").split("|"),L=0,V=0,play=true;try{L=+localStorage.getItem("zk_intro_at")||0;V=sessionStorage.getItem("zk_intro")}catch(e){}
if(c[0]==="off")play=false;else if(c[0]==="visit")play=!V;else if(c[0]==="first")play=!L;else if(c[0]==="hours")play=Date.now()-L>=c[1]*36e5;else if(c[0]==="random")play=Math.random()*100<+c[2];
try{if(Date.now()<(+localStorage.getItem("zk_intro_skip")||0))play=false}catch(e){}
if(play)try{localStorage.setItem("zk_intro_at",Date.now());sessionStorage.setItem("zk_intro","1")}catch(e){}
d.dataset.intro=play?"full":"fast";d.classList.add("zk-intro","zk-hold");setTimeout(function(){d.classList.remove("zk-intro","zk-hold");if(!window.__zkR)d.classList.remove("zk-rv")},9500)}}catch(e){}})()`;

function apply(dark: boolean) {
  const d = document.documentElement;
  d.dataset["theme"] = dark ? "dark" : "light";
  d.classList.toggle("dark", dark);
}

/** Switches the theme; the new one opens as a circle from the pressed button where the browser supports it. */
export function switchTheme(dark: boolean, from: HTMLElement) {
  try { localStorage.setItem(THEME_KEY, dark ? "dark" : "light"); } catch { /* private mode */ }
  if (!("startViewTransition" in document) || window.matchMedia("(prefers-reduced-motion: reduce)").matches) { apply(dark); return; }
  const b = from.getBoundingClientRect();
  const x = b.left + b.width / 2, y = b.top + b.height / 2;
  const r = Math.hypot(Math.max(x, window.innerWidth - x), Math.max(y, window.innerHeight - y));
  document.startViewTransition(() => apply(dark)).ready.then(
    () => document.documentElement.animate(
      { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${r}px at ${x}px ${y}px)`] },
      { duration: 620, easing: "cubic-bezier(.7,0,.2,1)", pseudoElement: "::view-transition-new(root)" },
    ),
    () => undefined,
  );
}
