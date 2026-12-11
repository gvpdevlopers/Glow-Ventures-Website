import { useLayoutEffect } from "react";

const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
const smooth=v=>v*v*(3-2*v);

/** Local liquid composition: reversible reveal, bounded springs, no per-frame React updates. */
export default function useProblemBubbles(ref) {
  useLayoutEffect(()=>{
    const root=ref.current;if(!root)return;
    const brand=root.querySelector(".problem-brand");
    const reduced=matchMedia("(prefers-reduced-motion: reduce)");
    const mobile=matchMedia("(max-width:599px)");
    const staticScene=()=>reduced.matches||mobile.matches||root.dataset.motionPaused==="true";
    const fine=matchMedia("(hover:hover) and (pointer:fine)");
    const nodes=[...root.querySelectorAll(".problem-bubble")].map((el,i)=>({el,i,x:+el.dataset.x,y:+el.dataset.y,r:+el.dataset.radius,fromX:+el.dataset.fromX,fromY:+el.dataset.fromY,dx:0,dy:0,vx:0,vy:0}));
    let frame=0,last=0,visible=false,dirty=true,drag=null,pointer=null,hover=null;
    let entry=1,entryTarget=1,settle=0,settleTarget=0,lightX=0,lightY=0;
    const measure=()=>{
      const box=root.getBoundingClientRect();
      entryTarget=Math.min(clamp((innerHeight*.94-box.top)/(innerHeight*.52)),clamp(box.bottom/(innerHeight*.3)));
      // Keep the fragmented state visible on entry; align only as the scene approaches the centre.
      settleTarget=drag?settle:smooth(clamp((innerHeight*.72-box.top)/Math.min(innerHeight*.48,box.height*.65)));
      dirty=false;
    };
    const schedule=()=>{if(!frame&&visible&&!document.hidden&&!staticScene())frame=requestAnimationFrame(draw);};
    const draw=time=>{
      frame=0;if(!visible||document.hidden||staticScene())return;
      if(dirty)measure();
      const dt=Math.min(time-last||16,32)/16;last=time;
      const blend=1-Math.exp(-dt*16/155);
      entry+=(entryTarget-entry)*blend;settle+=(settleTarget-settle)*blend;
      let moving=Math.abs(entryTarget-entry)+Math.abs(settleTarget-settle)>.0002;
      const lx=pointer?(pointer.x-300)/300*5:0,ly=pointer?(pointer.y-290)/300*4:0;
      lightX+=(lx-lightX)*blend;lightY+=(ly-lightY)*blend;
      root.style.setProperty("--liquid-light-x",`${lightX.toFixed(3)}px`);root.style.setProperty("--liquid-light-y",`${lightY.toFixed(3)}px`);
      if(Math.abs(lx-lightX)+Math.abs(ly-lightY)>.02)moving=true;
      root.style.setProperty("--problem-coordination",settle.toFixed(4));
      root.dataset.coordinated=String(settle>.9);
      const anchor=smooth(clamp(entry/.36));
      brand.style.opacity=String(anchor);brand.style.scale=String((.90+.10*settle)*anchor);
      const points=nodes.map(n=>{
        const phase=smooth(clamp((entry-.1-n.i*.035)/.57));
        let tx=0,ty=0;
        if(drag?.node===n){tx=drag.tx;ty=drag.ty;}
        else {
          if(pointer){
            const dx=n.fromX+(n.x-n.fromX)*settle+n.dx-pointer.x,dy=n.fromY+(n.y-n.fromY)*settle+n.dy-pointer.y,d=Math.hypot(dx,dy)||1;
            const force=Math.pow(clamp(1-d/205),2)*22;
            tx=dx/d*force;ty=dy/d*force;
          }
          if(hover&&hover!==n){
            const dx=n.x-hover.x,dy=n.y-hover.y,d=Math.hypot(dx,dy)||1;
            const force=clamp(1-d/300)*18;tx+=dx/d*force;ty+=dy/d*force;
          }
        }
        n.vx=(n.vx+(tx-n.dx)*.035*dt)*Math.pow(.69,dt);n.vy=(n.vy+(ty-n.dy)*.035*dt)*Math.pow(.69,dt);
        n.dx+=n.vx*dt;n.dy+=n.vy*dt;
        if(Math.abs(tx-n.dx)+Math.abs(ty-n.dy)+Math.abs(n.vx)+Math.abs(n.vy)<.025){n.dx=tx;n.dy=ty;n.vx=n.vy=0;}
        else moving=true;
        n.el.style.opacity=String(phase);n.el.style.scale=String(.97+.03*phase);
        return {n,x:n.fromX+(n.x-n.fromX)*settle+n.dx,y:n.fromY+(n.y-n.fromY)*settle+n.dy+(1-phase)*12};
      });
      // Conservative circular envelopes protect the labels inside irregular silhouettes.
      for(let pass=0;pass<10;pass++)for(const p of points){
        let dx=p.x-300,dy=p.y-290,d=Math.hypot(dx,dy)||1,min=p.n.r+110;
        if(d<min){p.x=300+dx/d*min;p.y=290+dy/d*min;}
        for(const q of points){
          if(q.n.i<=p.n.i)continue;dx=q.x-p.x;dy=q.y-p.y;d=Math.hypot(dx,dy)||1;min=p.n.r+q.n.r+20;
          if(d<min){const push=(min-d)/2;p.x-=dx/d*push;p.y-=dy/d*push;q.x+=dx/d*push;q.y+=dy/d*push;}
        }
        p.x=clamp(p.x,p.n.r+8,592-p.n.r);p.y=clamp(p.y,p.n.r+8,652-p.n.r);
      }
      points.forEach(p=>p.n.el.style.transform=`translate(-50%,-50%) translate3d(${(p.x-p.n.x)/6}cqw,${(p.y-p.n.y)/6}cqw,0)`);
      if(moving)schedule();
    };
    const scroll=()=>{dirty=true;schedule();};
    const up=()=>{
      if(!drag)return;const {node,id}=drag;drag=null;hover=null;pointer=null;node.el.removeAttribute("data-dragging");
      if(node.el.hasPointerCapture(id))node.el.releasePointerCapture(id);scroll();
    };
    const reset=()=>{
      up();cancelAnimationFrame(frame);frame=0;last=0;pointer=hover=null;lightX=lightY=0;
      nodes.forEach(n=>{n.dx=n.dy=n.vx=n.vy=0;for(const prop of ["transform","opacity","scale"])n.el.style.removeProperty(prop);});
      brand.style.removeProperty("opacity");brand.style.removeProperty("scale");
      root.style.removeProperty("--liquid-light-x");root.style.removeProperty("--liquid-light-y");root.style.removeProperty("--problem-coordination");
      root.dataset.motion=String(!staticScene()&&!document.hidden);
      if(!staticScene()){dirty=true;measure();entry=entryTarget;settle=settleTarget;schedule();}
    };
    const move=e=>{
      if(staticScene()||!fine.matches||e.pointerType!=="mouse")return;
      const box=root.getBoundingClientRect(),ratio=600/box.width;
      pointer={x:(e.clientX-box.left)*ratio,y:(e.clientY-box.top)*ratio};
      if(drag){drag.tx=clamp(drag.dx+(e.clientX-drag.x)*ratio,-48,48);drag.ty=clamp(drag.dy+(e.clientY-drag.y)*ratio,-48,48);}
      else hover=nodes.find(n=>n.el.contains(e.target))||null;
      schedule();
    };
    const down=e=>{
      if(staticScene()||!fine.matches||e.pointerType!=="mouse"||e.button!==0)return;
      const node=nodes.find(n=>n.el.contains(e.target));if(!node)return;
      e.preventDefault();drag={node,id:e.pointerId,x:e.clientX,y:e.clientY,dx:node.dx,dy:node.dy,tx:node.dx,ty:node.dy};
      hover=null;node.el.dataset.dragging="true";node.el.setPointerCapture(e.pointerId);
    };
    const leave=()=>{if(!drag){pointer=hover=null;schedule();}};
    const observer=new IntersectionObserver(([record])=>{
      visible=record.isIntersecting;root.dataset.visible=String(visible);last=0;
      if(visible)scroll();else{up();cancelAnimationFrame(frame);frame=0;pointer=hover=null;}
    });
    observer.observe(root);reset();
    root.addEventListener("problem-motion-change",reset);
    const events=[["pointermove",move],["pointerleave",leave],["pointerdown",down],["pointerup",up],["pointercancel",up],["lostpointercapture",up]];
    events.forEach(([event,handler])=>root.addEventListener(event,handler));
    window.addEventListener("scroll",scroll,{passive:true});window.addEventListener("resize",scroll);
    document.addEventListener("visibilitychange",reset);
    [reduced,mobile,fine].forEach(media=>media.addEventListener("change",reset));
    return()=>{root.removeEventListener("problem-motion-change",reset);observer.disconnect();up();cancelAnimationFrame(frame);events.forEach(([event,handler])=>root.removeEventListener(event,handler));window.removeEventListener("scroll",scroll);window.removeEventListener("resize",scroll);document.removeEventListener("visibilitychange",reset);[reduced,mobile,fine].forEach(media=>media.removeEventListener("change",reset));};
  },[ref]);
}
