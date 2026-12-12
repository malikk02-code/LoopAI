import { useMemo, useState } from "react";
import type { QuestionNode, StatementNode } from "../types/learnloop";
import { getGraphNodeLabel, getShortNodeBadge } from "../lib/ideaLabels";

interface IdeaGraphProps {
  statements: StatementNode[];
  questions: QuestionNode[];
  highlightedId: string | null;
  onSelectNode: (id: string | null) => void;
}

interface PositionedNode {
  id: string;
  label: string;
  kind: "statement" | "question";
  x: number;
  y: number;
  degree: number;
}

interface GraphEdge {
  key: string;
  from: string;
  to: string;
}

function extractInlineLinks(text: string): string[] {
  const matches = text.matchAll(/\[\[([A-Za-z0-9-_]+)\]\]/g);
  return Array.from(matches, (m) => m[1]);
}

export function IdeaGraph({
  statements,
  questions,
  highlightedId,
  onSelectNode,
}: IdeaGraphProps) {
  const [hoveredId, setHoveredId] = useState<string | null>(null);

  const { nodes, edges, adjacency } = useMemo(() => {
    const width = 760;
    const height = 200;

    const allIds = new Set<string>([
      ...statements.map((s) => s.id),
      ...questions.map((q) => q.id),
    ]);

    const edgeSet = new Map<string, GraphEdge>();
    const adj = new Map<string, Set<string>>();

    for (const id of allIds) {
      adj.set(id, new Set());
    }

    const addEdge = (a: string, b: string) => {
      if (a === b || !allIds.has(a) || !allIds.has(b)) return;
      const sorted = a < b ? `${a}--${b}` : `${b}--${a}`;
      if (!edgeSet.has(sorted)) {
        edgeSet.set(sorted, { key: sorted, from: a, to: b });
      }
      adj.get(a)?.add(b);
      adj.get(b)?.add(a);
    };

    for (const s of statements) {
      for (const target of [...s.links, ...extractInlineLinks(s.content)]) {
        addEdge(s.id, target.replace(/[\[\]]/g, ""));
      }
    }

    for (const q of questions) {
      for (const target of [...q.links, ...extractInlineLinks(q.context)]) {
        addEdge(q.id, target.replace(/[\[\]]/g, ""));
      }
    }

    const positioned: PositionedNode[] = [];

    const sCount = statements.length;
    statements.forEach((s, idx) => {
      const t = sCount === 1 ? 0.5 : idx / (sCount - 1);
      const x = 120 + t * (width - 240);
      const y = 62 - Math.sin(t * Math.PI) * 14 + (idx % 2 === 0 ? 0 : 12);
      positioned.push({
        id: s.id,
        label: s.title,
        kind: "statement",
        x,
        y,
        degree: adj.get(s.id)?.size ?? 0,
      });
    });

    const qCount = questions.length;
    questions.forEach((q, idx) => {
      const t = qCount === 1 ? 0.5 : idx / (qCount - 1);
      const x = 150 + t * (width - 300);
      const y = height - 56 + Math.sin(t * Math.PI) * 14 - (idx % 2 === 0 ? 10 : 0);
      positioned.push({
        id: q.id,
        label: q.question,
        kind: "question",
        x,
        y,
        degree: adj.get(q.id)?.size ?? 0,
      });
    });

    return {
      nodes: positioned,
      edges: Array.from(edgeSet.values()),
      adjacency: adj,
    };
  }, [statements, questions]);

  const nodeMap = useMemo(() => {
    const map = new Map<string, PositionedNode>();
    for (const n of nodes) map.set(n.id, n);
    return map;
  }, [nodes]);

  const activeFocusId = hoveredId ?? highlightedId;
  const focusedNeighbors = activeFocusId ? adjacency.get(activeFocusId) : undefined;
  const activeNode = activeFocusId ? nodeMap.get(activeFocusId) : undefined;

  return (
    <section
      aria-label="Graf koneksi ide Obsidian"
      className="overflow-hidden rounded-xl border border-slate-200/90 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)]"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-4 py-2.5 text-xs">
        <span className="font-semibold text-slate-900">Peta Hubungan Ide</span>
        <div className="flex items-center gap-3.5 text-slate-500">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-emerald-600" aria-hidden="true" />
            Pernyataan
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-indigo-600" aria-hidden="true" />
            Pertanyaan
          </span>
          {highlightedId && (
            <button
              type="button"
              onClick={() => onSelectNode(null)}
              className="font-medium text-indigo-600 hover:text-indigo-800"
            >
              Tampilkan Semua
            </button>
          )}
        </div>
      </div>

      <div className="overflow-x-auto bg-[#FAFBFD] px-2 py-1">
        <svg
          viewBox="0 0 760 200"
          className="h-[175px] w-full min-w-[460px] select-none"
          role="img"
          aria-label="Graf koneksi antara Pernyataan dan Pertanyaan"
          onClick={() => onSelectNode(null)}
        >
          <defs>
            <pattern
              id="light-graph-dots"
              width="20"
              height="20"
              patternUnits="userSpaceOnUse"
            >
              <circle cx="1.5" cy="1.5" r="1" fill="#CBD5E1" fillOpacity="0.65" />
            </pattern>
          </defs>
          <rect width="760" height="200" fill="url(#light-graph-dots)" />

          {edges.map((edge) => {
            const fromNode = nodeMap.get(edge.from);
            const toNode = nodeMap.get(edge.to);
            if (!fromNode || !toNode) return null;

            const isConnected =
              activeFocusId !== null &&
              (edge.from === activeFocusId || edge.to === activeFocusId);
            const isDimmed = activeFocusId !== null && !isConnected;
            const midX = (fromNode.x + toNode.x) / 2;
            const midY = (fromNode.y + toNode.y) / 2 - 12;

            return (
              <path
                key={edge.key}
                d={`M ${fromNode.x} ${fromNode.y} Q ${midX} ${midY} ${toNode.x} ${toNode.y}`}
                fill="none"
                stroke={isConnected ? "#4F46E5" : "#CBD5E1"}
                strokeWidth={isConnected ? 1.9 : 1.25}
                strokeOpacity={isDimmed ? 0.25 : 0.95}
              />
            );
          })}

          {nodes.map((node) => {
            const isSelected = highlightedId === node.id;
            const isFocused = activeFocusId === node.id;
            const isNeighbor = focusedNeighbors?.has(node.id) ?? false;
            const isDimmed = activeFocusId !== null && !isFocused && !isNeighbor;

            const radius = Math.min(11, 7 + node.degree);
            const fill =
              node.kind === "statement"
                ? isFocused || isSelected
                  ? "#059669"
                  : "#10B981"
                : isFocused || isSelected
                ? "#4338CA"
                : "#6366F1";

            return (
              <g
                key={node.id}
                transform={`translate(${node.x}, ${node.y})`}
                className="cursor-pointer transition-opacity duration-150"
                style={{ opacity: isDimmed ? 0.3 : 1 }}
                onMouseEnter={() => setHoveredId(node.id)}
                onMouseLeave={() => setHoveredId(null)}
                onClick={(e) => {
                  e.stopPropagation();
                  onSelectNode(isSelected ? null : node.id);
                }}
              >
                {(isSelected || isFocused) && (
                  <circle
                    r={radius + 5}
                    fill="none"
                    stroke={node.kind === "statement" ? "#059669" : "#4F46E5"}
                    strokeWidth={1.5}
                    strokeOpacity={0.45}
                  />
                )}
                <circle r={radius} fill={fill} stroke="#FFFFFF" strokeWidth={2} />
                <text
                  y={node.kind === "statement" ? -radius - 7 : radius + 15}
                  textAnchor="middle"
                  className="fill-slate-700 text-[11px] font-medium"
                >
                  {getGraphNodeLabel(node.id)}
                </text>
              </g>
            );
          })}
        </svg>
      </div>

      {activeNode && (
        <div className="flex items-center gap-2 border-t border-slate-200 px-4 py-2 text-xs text-slate-700">
          <span className="font-semibold text-indigo-700 shrink-0">
            {getShortNodeBadge(activeNode.id)}
          </span>
          <span className="text-slate-300" aria-hidden="true">·</span>
          <span className="truncate">{activeNode.label}</span>
        </div>
      )}
    </section>
  );
}
