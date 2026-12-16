import { Children, forwardRef, useEffect, useImperativeHandle, useRef, useState } from "react";
import { ArrowLeft, ArrowRight } from "lucide-react";
import "../../styles/mobile-deck.css";

/** One DOM tree: an open desktop layout and a touch-first mobile stack. */
const MobileDeck = forwardRef(function MobileDeck({ children, className = "", label = "Explore cards", desktopLayout }, forwardedRef) {
  const root = useRef(null);
  useImperativeHandle(forwardedRef, () => root.current);
  const cards = Children.toArray(children);
  const [mobile, setMobile] = useState(() => window.matchMedia("(max-width: 639px)").matches);
  const [active, setActive] = useState(0);
  const start = useRef(null);
  const swiped = useRef(false);
  const go = direction => setActive(current => (current + direction + cards.length) % cards.length);
  useEffect(() => {
    const query = window.matchMedia("(max-width: 639px)");
    const update = () => setMobile(query.matches);
    query.addEventListener("change", update);
    return () => { query.removeEventListener("change", update); };
  }, []);
  return <div ref={root} className={`mobile-deck ${className}`} data-mobile-deck={mobile}>
    {!mobile && desktopLayout ? desktopLayout(cards) : <>
    <div className="mobile-deck-viewport" role={mobile ? "region" : undefined} aria-roledescription={mobile ? "carousel" : undefined} aria-label={mobile ? label : undefined}
      onPointerDown={event => { if (!mobile || event.button !== 0) return; start.current = { x:event.clientX, y:event.clientY }; swiped.current = false; }}
      onPointerUp={event => { const point = start.current; start.current = null; if (!point) return; const dx=event.clientX-point.x, dy=event.clientY-point.y; if (Math.abs(dx)>45 && Math.abs(dx)>Math.abs(dy)*1.3) { swiped.current=true; go(dx<0 ? 1 : -1); } }}
      onPointerCancel={() => { start.current=null; }}
      onClickCapture={event => { if (swiped.current) { event.preventDefault(); event.stopPropagation(); swiped.current=false; } }}>
      {cards.map((card,index) => { const rank=(index-active+cards.length)%cards.length; return <div key={card.key ?? index} className="mobile-deck-slide" data-active={index===active} style={{ "--deck-rank":rank }} inert={mobile && index!==active ? true : undefined} aria-hidden={mobile && index!==active ? true : undefined} role={mobile ? "group" : undefined} aria-label={mobile ? `${index+1} of ${cards.length}` : undefined}>{card}</div>; })}
    </div>
    {mobile && <div className="mobile-deck-controls">
      <span className="mobile-deck-count" aria-label={`Card ${active+1} of ${cards.length}`}>0{active+1}<span> / 0{cards.length}</span></span>
      <div className="mobile-deck-dots">{cards.map((_,index)=><button key={index} type="button" aria-label={`Show card ${index+1}`} aria-current={active===index ? "true" : undefined} onClick={()=>setActive(index)}><i /></button>)}</div>
      <div className="mobile-deck-arrows"><button type="button" aria-label="Previous card" onClick={()=>go(-1)}><ArrowLeft size={16}/></button><button type="button" aria-label="Next card" onClick={()=>go(1)}><ArrowRight size={16}/></button></div>
    </div>}
    </>}
  </div>;
});
export default MobileDeck;
