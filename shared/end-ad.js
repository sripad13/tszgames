// One ad beside the results at the end of a game. Used by Roost, Crosstown and Quickfire; new games should use it too.
//   import { showEndAd, clearEndAd } from '../shared/end-ad.js';
//   showEndAd(overlay)   after the results are on screen: puts a fresh ad into the overlay, next to its card
//   clearEndAd()         when the player moves on
// The page needs the AdSense tag from the SITE TAGS block. If no ad comes back, the space closes up.
const CLIENT = 'ca-pub-5258499980991150', SLOT = '1466607799';
let box = null, watch = null;
const css = `.end-ad{flex:none;width:300px;box-sizing:content-box;padding:4px 10px 10px;border-radius:12px;background:#0e1014e6;color:#b9bec9;font:500 13px/20px "Azetica","Arial Narrow",system-ui,sans-serif;text-align:center}.end-ad[hidden]{display:none!important}.end-ad ins{display:block;width:300px;height:250px;overflow:hidden;background:#1a1d24}.has-end-ad{gap:20px;flex-wrap:nowrap}
@media(orientation:portrait) and (max-width:760px){.has-end-ad{flex-direction:column!important;align-items:center!important;justify-content:flex-end!important}.has-end-ad>:not(.end-ad){max-height:calc(100dvh - 350px)!important;overflow:auto}.has-end-ad .end-ad{order:-1}}`;
export function clearEndAd() { watch?.disconnect(); watch = null; box?.parentNode?.classList.remove('has-end-ad'); box?.remove(); box = null; }
export function showEndAd(host) {
  clearEndAd(); if (!document.getElementById('end-ad-css')) { const s = document.createElement('style'); s.id = 'end-ad-css'; s.textContent = css; document.head.append(s); }
  box = document.createElement('aside'); box.className = 'end-ad'; box.setAttribute('aria-label', 'Advertisement'); box.innerHTML = `Advertisement<ins class="adsbygoogle" data-ad-client="${CLIENT}" data-ad-slot="${SLOT}"></ins>`;
  host.append(box); host.classList.add('has-end-ad'); const ins = box.querySelector('ins'), mine = box, close = () => { if (box === mine) clearEndAd(); };
  watch = new MutationObserver(() => { if (ins.dataset.adStatus === 'unfilled') close(); }); watch.observe(ins, { attributes: true, attributeFilter: ['data-ad-status'] });
  try { (window.adsbygoogle = window.adsbygoogle || []).push({}); } catch { close(); }
  setTimeout(() => { if (!ins.dataset.adsbygoogleStatus && !ins.dataset.adStatus) close(); }, 9000); // blocked or offline
}
