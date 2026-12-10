import { useRef } from "react";
import { infinityPaths, infinityViewBox } from "../../../assets/glow-infinity-paths";
import useProblemBubbles from "./useProblemBubbles";

const silhouettes = [
  ["43% 57% 61% 39% / 46% 42% 58% 54%", -8, 1.06, .96],
  ["60% 40% 46% 54% / 53% 58% 42% 47%", 10, 1.03, .98],
  ["46% 54% 39% 61% / 61% 47% 53% 39%", -12, 1.02, 1.02],
  ["57% 43% 58% 42% / 40% 59% 41% 60%", 8, 1.06, .95],
  ["39% 61% 54% 46% / 51% 40% 60% 49%", 7, 1.05, .98],
  ["53% 47% 42% 58% / 59% 54% 46% 41%", -9, 1.02, 1.01],
];
// Static/reduced-motion arrangement, followed by each capability's fragmented origin.
const positions = [[210,100,64,160,90],[475,160,62,495,115],[85,285,62,75,245],[515,365,58,515,425],[150,470,60,110,520],[390,535,64,450,530]];

export default function ProblemServiceNetwork({ services }) {
  const ref = useRef(null);
  useProblemBubbles(ref);
  return <figure ref={ref} className="problem-visual" aria-label="Six capabilities move from separate efforts towards a shared direction around Your Brand">
    <div className="problem-brand"><div className="problem-brand-surface"><i className="problem-brand-gloss" aria-hidden="true"/>
      <svg viewBox={infinityViewBox} aria-hidden="true"><path d={infinityPaths.join(" ")} fill="currentColor" fillRule="evenodd"/></svg>
      <span>Your<br/>Brand</span>
    </div></div>
    {services.map(({id,label,lines,Icon},i) => {
      const [x,y,r,fromX,fromY] = positions[i % positions.length];
      const [shape,turn,sx,sy] = silhouettes[i % silhouettes.length];
      return <div key={id} className="problem-bubble" data-x={x} data-y={y} data-radius={r} data-from-x={fromX} data-from-y={fromY}
        style={{left:`${x/6}%`,top:`${y/6.6}%`,width:`${r/3}%`,"--liquid-shape":shape,"--shape-turn":`${turn}deg`,"--shape-x":sx,"--shape-y":sy,"--float-x":`${i%2 ? -2 : 2}px`,"--float-y":`${2.5+i%3*.6}px`,"--float-duration":`${9+i*.8}s`,"--float-delay":`${-i*1.3}s`}}>
        <div className="problem-bubble-float"><div className="problem-bubble-surface"><span className="problem-liquid-skin" aria-hidden="true"/>
          <Icon aria-hidden="true" strokeWidth={1.4}/>
          <strong aria-label={label}>{(lines || [label]).map(line=><span key={line}>{line}</span>)}</strong>
        </div></div>
      </div>;
    })}
  </figure>;
}
