import createProblemNetwork from "./problemNetworkLayout";

/** One container-relative composition, with geometry shared by panels and broken paths. */
export default function ProblemServiceNetwork({ services }) {
  const { height, nodes } = createProblemNetwork(services);
  return <figure className="problem-visual" style={{ aspectRatio: `600 / ${height}` }} role="img" aria-label={`Disconnected ${services.map(service => service.label).join(", ")} efforts surround Your Brand, with broken connections and no shared direction.`}>
    <svg className="problem-connections" viewBox={`0 0 600 ${height}`} fill="none" aria-hidden="true" focusable="false">
      <g className="problem-spokes">
        {nodes.map(node => <g key={node.id}>
          <path d={node.path} pathLength="1" data-problem-line="" data-start={.38 + node.fraction * .08} data-end={.76 + node.fraction * .08}/>
          <g className="problem-ports" data-problem-reveal="visual" data-start={.48 + node.fraction * .08} data-end={.78 + node.fraction * .08}>
            <circle cx={node.end.x} cy={node.end.y} r="2.5"/>
          </g>
        </g>)}
      </g>
    </svg>
    <div className="problem-brand" data-problem-reveal="visual" data-start=".02" data-end=".28" data-y="0">
      <div className="problem-brand-surface"><span>Your<br/>Brand</span></div>
    </div>
    {nodes.map(({ id, label, lines, Icon, accent, left, top, turn, fraction, x, y }, index) => <div className="problem-provider" key={id}
      style={{ left, top, "--card-turn": `${turn}deg`, "--service-accent": accent }}
      data-problem-reveal="visual" data-start={.08 + fraction * .16} data-end={.4 + fraction * .16} data-scale=".97" data-turn={x < 300 ? -3 : 3}
      data-x={x < 300 ? -20 : 20} data-y={y < height / 2 ? -16 : 16}>
      <div className="problem-card-surface">
        <Icon aria-hidden="true" strokeWidth={1.5}/>
        <strong aria-label={label}>{(lines || [label]).map(line => <span key={line}>{line}</span>)}</strong>
        <span className="problem-service-index" aria-hidden="true">{String(index + 1).padStart(2, "0")}</span>
      </div>
    </div>)}
  </figure>;
}
