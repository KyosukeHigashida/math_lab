import { titleRow } from "./drawing.js";
import { boundaryMarkup, setupBoundary } from "./boundary-view.js";
import { freeMarkup, setupFree } from "./free-view.js";
import { proofMarkup, setupProof } from "./proof-view.js";
import { weightMarkup, setupWeight } from "./weight-view.js";

const titles=["観察","重みの発見","自由実験","証明","境界と定数"];

export function mountStudio(root,{math,events,reveal}) {
  const observation=root.querySelector(".lb-art");
  const studio=document.createElement("div");
  studio.className="lb-studio";
  studio.innerHTML=`<nav class="lbs-tabs" aria-label="実験の段階">${titles.map((title,i)=>
    `<button type="button" data-stage="${i}" aria-pressed="${i===0}">${title}</button>`).join("")}</nav>
    ${[titleRow(1,"観察","observed-area")+'<p class="lbs-support lbs-instruction">格子点だけで面積を測れるか調べます。頂点を横に動かし、面積と、内側・輪郭の二種類の点の数を見比べてください。</p>',weightMarkup(),freeMarkup(),proofMarkup(),boundaryMarkup()].map((markup,i)=>
      `<section class="lbs-panel" data-panel="${i}" aria-label="${titles[i]}" ${i ? "hidden" : ""}>${markup}</section>`).join("")}`;
  root.prepend(studio);
  const panel=n=>studio.querySelector(`[data-panel="${n}"]`);
  panel(0).append(observation);
  const on=(element,type,handler)=>element.addEventListener(type,handler,{signal:events.signal});
  const weight=setupWeight(panel(1),{on,reveal});
  const free=setupFree(panel(2),{on});
  const proof=setupProof(panel(3),{math,on,getOutline:free.getOutline});
  const boundary=setupBoundary(panel(4),{on});
  const tabs=[...studio.querySelectorAll("[data-stage]")];
  let selected=0;
  for (const [next,tab] of tabs.entries()) on(tab,"click",()=>{
    if (selected===next) return;
    if (selected===3) proof.stop();
    panel(selected).hidden=true;
    tabs[selected].setAttribute("aria-pressed","false");
    selected=next;
    panel(next).hidden=false;
    tab.setAttribute("aria-pressed","true");
    if (next===3) proof.sync();
    void math.render(panel(next));
  });
  return {destroy(){weight.destroy();free.destroy();proof.stop();boundary.destroy();}};
}
