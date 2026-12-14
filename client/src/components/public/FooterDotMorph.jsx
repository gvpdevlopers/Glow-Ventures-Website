import { useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { infinityPaths } from "../../assets/glow-infinity-paths";

/** Shared footer effect: morph CTA dots when present, otherwise reveal a dotted mark. */
export default function FooterDotMorph() {
  const canvasRef = useRef(null);
  useEffect(() => {
    const canvas = canvasRef.current;
    let section = document.querySelector(".main-final-cta");
    const mark = document.querySelector(".gv-footer-watermark");
    let grid = section?.querySelector(".kinetic-grid__canvas");
    if (!canvas || !mark) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    const forced = matchMedia("(forced-colors: active)");
    const shape = new Path2D(infinityPaths.join(" "));
    const targets = [];
    for (let y=64; y<1125; y+=37) for (let x=56; x<1957; x+=37) {
      if (ctx.isPointInPath(shape,x,y,"evenodd")) targets.push({ x:(x-56)/1901, y:(y-64)/1061 });
    }
    let frame=0, progress=0, last=0;
    const reset = () => { grid?.style.removeProperty("opacity"); mark.style.removeProperty("opacity"); ctx.clearRect(0,0,innerWidth,innerHeight); };
    const draw = now => {
      frame=0;
      const w=innerWidth,h=innerHeight,dpr=Math.min(devicePixelRatio||1,2);
      if (canvas.width!==Math.round(w*dpr)||canvas.height!==Math.round(h*dpr)) { canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr); }
      ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,w,h);
      if (reduced.matches||forced.matches||document.hidden) { reset();return; }
      const nextSection=document.querySelector(".main-final-cta");
      if(nextSection!==section) { grid?.style.removeProperty("opacity"); section=nextSection;grid=section?.querySelector(".kinetic-grid__canvas");progress=0; }
      const footer=mark.closest("footer").getBoundingClientRect();
      const b=mark.getBoundingClientRect();
      const a=section ? section.getBoundingClientRect() : {left:0,top:footer.top-280,bottom:footer.top,width:w,height:280};
      const travel=Math.min(h,mark.closest("footer").getBoundingClientRect().height);
      const raw=Math.max(0,Math.min(1,(h-a.bottom)/Math.max(1,travel)));
      if (raw<=0||a.bottom<-h) { progress=0;last=0;reset();return; }
      const dt=Math.min(now-last||16,48);last=now;
      progress+=(raw-progress)*(1-Math.exp(-dt/120));
      if(Math.abs(raw-progress)<.0003) progress=raw;
      const t=progress*progress*progress*(progress*(progress*6-15)+10);
      if(grid) grid.style.opacity=String(1-Math.min(1,progress*5));
      mark.style.opacity="0";
      const count=targets.length;
      const cols=Math.max(2,Math.round(Math.sqrt(count*a.width/a.height))),rows=Math.ceil(count/cols);
      for(let i=0;i<count;i++) {
        const dest=targets[i];
        const sx=a.left+(i%cols+.5)*a.width/cols,sy=a.top+(Math.floor(i/cols)+.5)*a.height/rows;
        const x=sx+(b.left+24+dest.x*b.width-sx)*t,y=sy+(b.top+dest.y*b.height-sy)*t;
        const footerTone=Math.max(0,Math.min(1,(y-a.bottom)/50));
        const color=Math.round(35+footerTone*190);
        ctx.fillStyle=`rgba(${color},${color},${color},${.10+footerTone*.23})`;
        ctx.beginPath();ctx.arc(x,y,.85+t*.9,0,Math.PI*2);ctx.fill();
      }
      if(progress!==raw) schedule();
    };
    const schedule=()=>{if(!frame)frame=requestAnimationFrame(draw);};
    const observer=new ResizeObserver(schedule);observer.observe(mark);observer.observe(mark.closest("footer"));
    const mutation=new MutationObserver(schedule);const main=document.getElementById("site-main");if(main)mutation.observe(main,{childList:true,subtree:true});
    addEventListener("scroll",schedule,{passive:true});addEventListener("resize",schedule);
    document.addEventListener("visibilitychange",schedule);reduced.addEventListener("change",schedule);forced.addEventListener("change",schedule);schedule();
    return()=>{cancelAnimationFrame(frame);observer.disconnect();mutation.disconnect();removeEventListener("scroll",schedule);removeEventListener("resize",schedule);document.removeEventListener("visibilitychange",schedule);reduced.removeEventListener("change",schedule);forced.removeEventListener("change",schedule);reset();};
  },[]);
  return createPortal(<canvas ref={canvasRef} className="home-footer-dot-morph" aria-hidden="true" style={{position:"fixed",inset:0,width:"100%",height:"100%",pointerEvents:"none",zIndex:2}} />,document.body);
}
