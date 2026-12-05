import { useId } from "react";
import createProblemNetwork from "./problemNetworkLayout";

function SolidBrand() {
  const id = useId().replace(/:/g, "");
  return <div className="problem-brand" data-problem-reveal="visual" data-start=".12" data-end=".45" data-scale=".85" data-turn="-3">
    <div className="problem-brand-surface">
      <svg viewBox="0 0 300 310" fill="none" aria-hidden="true" focusable="false">
        <defs>
          <linearGradient id={`${id}-face`} x1="40" y1="25" x2="260" y2="270" gradientUnits="userSpaceOnUse"><stop stopColor="#595959"/><stop offset=".45" stopColor="#303030"/><stop offset="1" stopColor="#1b1b1b"/></linearGradient>
          <linearGradient id={`${id}-edge`} x1="35" y1="70" x2="260" y2="285" gradientUnits="userSpaceOnUse"><stop stopColor="#444"/><stop offset="1" stopColor="#141414"/></linearGradient>
        </defs>
        <path d="M43 38H257Q277 38 277 59V251Q277 279 250 279H50Q23 279 23 252V60Q23 38 43 38Z" fill={`url(#${id}-edge)`}/>
        <rect x="23" y="22" width="254" height="243" rx="29" fill={`url(#${id}-face)`} stroke="#777" strokeOpacity=".6"/>
        <path d="M52 23H246Q276 23 276 53" stroke="#fff" strokeOpacity=".22"/>
        <path d="M24 230V54Q24 23 54 23" stroke="#fff" strokeOpacity=".12"/>
      </svg>
      <span>Your<br/>Brand</span>
    </div>
  </div>;
}

/** Adding a service only requires another data item; cards and connectors share geometry. */
export default function ProblemServiceNetwork({ services }) {
  const { height, nodes } = createProblemNetwork(services);
  return <figure className="problem-visual" style={{ aspectRatio: `600 / ${height}` }} role="img" aria-label={`${services.map(service => service.label).join(", ")} connected around Your Brand.`}>
    <svg className="problem-connections" viewBox={`0 0 600 ${height}`} fill="none" aria-hidden="true" focusable="false">
      <g className="problem-orbits" data-problem-reveal="visual" data-start=".58" data-end=".92" data-y="0">
        <ellipse cx="300" cy={height / 2} rx="245" ry={height / 2 - 55}/><ellipse cx="300" cy={height / 2} rx="278" ry={height / 2 - 22}/>
      </g>
      <g className="problem-spokes">
        {nodes.map(node => <g key={node.id}>
          <path d={node.path} pathLength="1" data-problem-line="" data-start={.62 + node.fraction * .08} data-end={.86 + node.fraction * .08}/>
          <g className="problem-ports" data-problem-reveal="visual" data-start={.62 + node.fraction * .08} data-end={.86 + node.fraction * .08}>
            <circle cx={node.start.x} cy={node.start.y} r="3"/><circle cx={node.end.x} cy={node.end.y} r="3"/>
          </g>
        </g>)}
      </g>
    </svg>
    <SolidBrand/>
    {nodes.map(({ id, label, lines, Icon, accent, left, top, turn, fraction, x, y }) => <div className="problem-provider" key={id}
      style={{ left, top, "--card-turn": `${turn}deg`, "--service-accent": accent }}
      data-problem-reveal="visual" data-start={.24 + fraction * .12} data-end={.58 + fraction * .12}
      data-x={x < 300 ? -10 : 10} data-y={y < height / 2 ? -8 : 8}>
      <div className="problem-card-surface"><Icon aria-hidden="true" strokeWidth={1.5}/><strong aria-label={label}>{(lines || [label]).map(line => <span key={line}>{line}</span>)}</strong></div>
    </div>)}
  </figure>;
}
