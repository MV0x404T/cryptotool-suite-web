import { useEffect, useState } from 'react';
import type { FlowNode } from '../../algorithms/types';
import { useAnim } from '../context';
import { Svg, cv } from './primitives';

const NH = 50;

/** Block diagram with glowing data-flow pulses travelling along the arrows. */
export function FlowChart({ nodes, edges, width = 900, height }: { nodes: FlowNode[]; edges: [string, string][]; width?: number; height: number }) {
  const { dur } = useAnim();
  const [active, setActive] = useState(0);
  useEffect(() => {
    const id = setInterval(() => setActive((a) => (a + 1) % nodes.length), Math.max(350, dur * 2.4));
    return () => clearInterval(id);
  }, [nodes.length, dur]);

  const byId = new Map(nodes.map((n) => [n.id, n]));
  const paths = edges.map(([a, b]) => {
    const A = byId.get(a)!;
    const B = byId.get(b)!;
    const aw = A.w ?? 100;
    const bw = B.w ?? 100;
    if (B.x - A.x >= (aw + bw) / 2 + 10) {
      const x1 = A.x + aw / 2; const x2 = B.x - bw / 2; const mx = (x1 + x2) / 2;
      return `M${x1},${A.y} C${mx},${A.y} ${mx},${B.y} ${x2},${B.y}`;
    }
    if (B.y >= A.y) {
      const y1 = A.y + NH / 2; const y2 = B.y - NH / 2; const my = (y1 + y2) / 2;
      return `M${A.x},${y1} C${A.x},${my} ${B.x},${my} ${B.x},${y2}`;
    }
    const y1 = A.y - NH / 2; const y2 = B.y + NH / 2; const my = (y1 + y2) / 2;
    return `M${A.x},${y1} C${A.x},${my} ${B.x},${my} ${B.x},${y2}`;
  });

  return (
    <Svg w={width} h={height}>
      <defs>
        <marker id="arrowhead" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
          <path d="M0,0 L10,5 L0,10 z" style={{ fill: 'var(--a1)' }} />
        </marker>
      </defs>
      {paths.map((d, i) => (
        <g key={i}>
          <path d={d} className="flow-base" markerEnd="url(#arrowhead)" />
          <path d={d} pathLength={100} className="flow-pulse" style={cv({ animationDelay: `${(i % 5) * -0.7}s` })} />
        </g>
      ))}
      {nodes.map((n, i) => {
        const w = n.w ?? 100;
        const c = (n.tone ?? 'a1').replace('a', 'c');
        return (
          <g key={n.id} className={`flow-node ${c} ${i === active ? 'on' : ''}`} transform={`translate(${n.x - w / 2},${n.y - NH / 2})`}>
            <rect width={w} height={NH} rx={12} />
            <text x={w / 2} y={22} textAnchor="middle" className="svt svt-ink svt-b svt-sans" style={{ fontSize: 13 }}>{n.label}</text>
            {n.sub && <text x={w / 2} y={39} textAnchor="middle" className="svt" style={{ fontSize: 10.5 }}>{n.sub}</text>}
          </g>
        );
      })}
    </Svg>
  );
}
