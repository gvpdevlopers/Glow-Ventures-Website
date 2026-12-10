import { useEffect, useRef } from "react";

/** A few pixels of local image depth; runs only while the pointer is settling. */
export default function useSelectedWorkPointer() {
  const ref=useRef(null);
  useEffect(()=>{
    const node=ref.current;if(!node)return;
    const media=matchMedia("(hover:hover) and (pointer:fine) and (min-width:900px) and (prefers-reduced-motion:no-preference)");
    let frame=0,last=0,x=0,y=0,tx=0,ty=0;
    const draw=time=>{
      frame=0;const blend=1-Math.exp(-Math.min(time-last||16,40)/85);last=time;
      x+=(tx-x)*blend;y+=(ty-y)*blend;
      if(Math.abs(tx-x)+Math.abs(ty-y)<.015){x=tx;y=ty;}
      node.style.setProperty("--work-pointer-x",`${x.toFixed(3)}px`);node.style.setProperty("--work-pointer-y",`${y.toFixed(3)}px`);
      if(x!==tx||y!==ty)frame=requestAnimationFrame(draw);
    };
    const schedule=()=>{if(!frame){last=0;frame=requestAnimationFrame(draw);}};
    const move=e=>{
      if(!media.matches||e.pointerType!=="mouse")return;
      const box=node.getBoundingClientRect();
      tx=Math.max(-1,Math.min(1,(e.clientX-box.left)/box.width*2-1))*4;
      ty=Math.max(-1,Math.min(1,(e.clientY-box.top)/box.height*2-1))*3;schedule();
    };
    const leave=()=>{tx=ty=0;schedule();};
    const reset=()=>{cancelAnimationFrame(frame);frame=0;x=y=tx=ty=0;node.style.removeProperty("--work-pointer-x");node.style.removeProperty("--work-pointer-y");};
    node.addEventListener("pointermove",move);node.addEventListener("pointerleave",leave);media.addEventListener("change",reset);
    document.addEventListener("visibilitychange",reset);
    return()=>{reset();node.removeEventListener("pointermove",move);node.removeEventListener("pointerleave",leave);media.removeEventListener("change",reset);document.removeEventListener("visibilitychange",reset);};
  },[]);
  return ref;
}
