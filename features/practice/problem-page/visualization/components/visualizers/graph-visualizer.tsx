"use client";

import { useId } from "react";
import type { GraphSnapshotEdge, GraphSnapshotNode, VariableValue } from "@/lib/trace-types";
import type { GraphPointer } from "@/features/practice/problem-page/visualization/types";

interface GraphVisualizerProps {
  directed?: boolean;
  nodes?: GraphSnapshotNode[];
  edges?: GraphSnapshotEdge[];
  highlightedNodeIds?: string[];
  highlightedEdgeIds?: string[];
  pointers?: GraphPointer[];
}

interface Position {
  x: number;
  y: number;
}

const NODE_RADIUS = 22;
const PADDING = 32;

const POINTER_TEXT_CLASSES: Record<NonNullable<GraphPointer["color"]>, string> = {
  purple: "text-purple-500",
  emerald: "text-emerald-500",
  amber: "text-amber-500",
  rose: "text-rose-500",
  cyan: "text-cyan-500",
};

function getValueLabel(value: VariableValue | undefined): string {
  if (value === undefined) return "";
  if (value === null) return "null";
  if (typeof value === "object") {
    try {
      return JSON.stringify(value) ?? String(value);
    } catch {
      return String(value);
    }
  }
  return String(value);
}

function getNodeLabel(node: GraphSnapshotNode): string {
  const label = node.label ?? (node.value === undefined ? node.id : getValueLabel(node.value));
  return label.length > 12 ? `${label.slice(0, 11)}…` : label;
}

function getLayout(nodes: GraphSnapshotNode[]) {
  const count = nodes.length;
  const radius = count <= 1 ? 0 : Math.max(64, count * 16);
  const width = Math.max(220, radius * 2 + NODE_RADIUS * 2 + PADDING * 2);
  const height = Math.max(180, radius * 2 + NODE_RADIUS * 2 + PADDING * 2);
  const center = { x: width / 2, y: height / 2 };
  const positions = new Map<string, Position>();

  [...nodes]
    .sort((left, right) =>
      left.id.localeCompare(right.id, undefined, { numeric: true }),
    )
    .forEach((node, index) => {
      const angle =
        count <= 1 ? -Math.PI / 2 : (2 * Math.PI * index) / count - Math.PI / 2;
      positions.set(node.id, {
        x: center.x + radius * Math.cos(angle),
        y: center.y + radius * Math.sin(angle),
      });
    });

  return { positions, width, height };
}

function getEdgeGeometry(
  edge: GraphSnapshotEdge,
  from: Position,
  to: Position,
  curveOffset: number,
) {
  if (edge.from === edge.to) {
    const start = { x: from.x - 12, y: from.y - 18 };
    const end = { x: from.x + 12, y: from.y - 18 };
    const control1 = { x: from.x - 52, y: from.y - 70 };
    const control2 = { x: from.x + 52, y: from.y - 70 };
    return {
      path: `M ${start.x} ${start.y} C ${control1.x} ${control1.y}, ${control2.x} ${control2.y}, ${end.x} ${end.y}`,
      label: { x: from.x, y: from.y - 54 },
    };
  }

  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const length = Math.sqrt(dx * dx + dy * dy) || 1;
  const start = {
    x: from.x + (dx / length) * NODE_RADIUS,
    y: from.y + (dy / length) * NODE_RADIUS,
  };
  const end = {
    x: to.x - (dx / length) * NODE_RADIUS,
    y: to.y - (dy / length) * NODE_RADIUS,
  };
  const midpoint = { x: (start.x + end.x) / 2, y: (start.y + end.y) / 2 };
  const control = {
    x: midpoint.x - (dy / length) * curveOffset,
    y: midpoint.y + (dx / length) * curveOffset,
  };
  const path = curveOffset === 0
    ? `M ${start.x} ${start.y} L ${end.x} ${end.y}`
    : `M ${start.x} ${start.y} Q ${control.x} ${control.y} ${end.x} ${end.y}`;
  return {
    path,
    label: {
      x: curveOffset === 0 ? midpoint.x : (start.x + 2 * control.x + end.x) / 4,
      y: curveOffset === 0 ? midpoint.y - 5 : (start.y + 2 * control.y + end.y) / 4,
    },
  };
}

function getEdgeCurveOffsets(edges: GraphSnapshotEdge[], directed: boolean) {
  const offsets = new Map<string, number>();
  if (!directed) return offsets;

  const edgesByPair = new Map<string, GraphSnapshotEdge[]>();
  for (const edge of edges) {
    if (edge.from === edge.to) continue;
    const pair = [edge.from, edge.to].sort().join("|");
    const pairEdges = edgesByPair.get(pair) ?? [];
    pairEdges.push(edge);
    edgesByPair.set(pair, pairEdges);
  }
  for (const pairEdges of edgesByPair.values()) {
    if (pairEdges.length < 2) continue;
    const directionCounts = new Map<string, number>();
    for (const edge of pairEdges) {
      const direction = `${edge.from}->${edge.to}`;
      const index = directionCounts.get(direction) ?? 0;
      directionCounts.set(direction, index + 1);
      offsets.set(edge.id, 18 + index * 14);
    }
  }
  return offsets;
}

export function GraphVisualizer({
  directed = false,
  nodes = [],
  edges = [],
  highlightedNodeIds = [],
  highlightedEdgeIds = [],
  pointers = [],
}: GraphVisualizerProps) {
  const markerId = `graph-arrow-${useId().replace(/:/g, "")}`;
  const { positions, width, height } = getLayout(nodes);
  const edgeCurveOffsets = getEdgeCurveOffsets(edges, directed);
  const highlightedNodes = new Set(highlightedNodeIds);
  const highlightedEdges = new Set(highlightedEdgeIds);
  const pointersByNodeId = new Map<string, GraphPointer[]>();
  for (const pointer of pointers) {
    const nodePointers = pointersByNodeId.get(pointer.nodeId) ?? [];
    nodePointers.push(pointer);
    pointersByNodeId.set(pointer.nodeId, nodePointers);
  }

  if (nodes.length === 0) {
    return (
      <div className="flex h-32 w-full items-center justify-center rounded-lg border border-dashed border-border/60 text-xs font-mono text-muted-foreground">
        No graph nodes in this step
      </div>
    );
  }

  return (
    <div className="flex h-full w-full min-w-0 flex-col gap-2 overflow-auto">
      <svg
        aria-label={`${directed ? "Directed" : "Undirected"} graph snapshot`}
        className="m-auto shrink-0 text-foreground"
        height={height}
        role="img"
        viewBox={`0 0 ${width} ${height}`}
        width={width}
      >
        <defs>
          <marker
            id={`${markerId}-normal`}
            markerHeight="7"
            markerUnits="strokeWidth"
            markerWidth="7"
            orient="auto"
            refX="6"
            refY="3.5"
          >
            <path className="fill-border" d="M 0 0 L 7 3.5 L 0 7 z" />
          </marker>
          <marker
            id={`${markerId}-active`}
            markerHeight="7"
            markerUnits="strokeWidth"
            markerWidth="7"
            orient="auto"
            refX="6"
            refY="3.5"
          >
            <path className="fill-amber-500" d="M 0 0 L 7 3.5 L 0 7 z" />
          </marker>
        </defs>

        {edges.map((edge) => {
          const from = positions.get(edge.from);
          const to = positions.get(edge.to);
          if (!from || !to) return null;
          const isHighlighted = highlightedEdges.has(edge.id);
          const geometry = getEdgeGeometry(
            edge,
            from,
            to,
            edgeCurveOffsets.get(edge.id) ?? 0,
          );
          const edgeLabel = [edge.label, edge.weight].filter((part) => part !== undefined).join(" · ");

          return (
            <g key={edge.id}>
              <path
                className={isHighlighted ? "stroke-amber-500" : "stroke-border"}
                d={geometry.path}
                fill="none"
                markerEnd={
                  directed
                    ? `url(#${markerId}-${isHighlighted ? "active" : "normal"})`
                    : undefined
                }
                strokeWidth={isHighlighted ? 3 : 1.5}
              />
              {edgeLabel && (
                <text
                  className="fill-muted-foreground"
                  fontSize="10"
                  textAnchor="middle"
                  x={geometry.label.x}
                  y={geometry.label.y}
                >
                  {edgeLabel}
                </text>
              )}
            </g>
          );
        })}

        {nodes.map((node) => {
          const position = positions.get(node.id);
          if (!position) return null;
          const isHighlighted = highlightedNodes.has(node.id);
          const nodePointers = pointersByNodeId.get(node.id) ?? [];

          return (
            <g key={node.id}>
              {nodePointers.map((pointer, index) => (
                <text
                  className={POINTER_TEXT_CLASSES[pointer.color ?? "purple"]}
                  fill="currentColor"
                  fontSize="9"
                  fontWeight="600"
                  key={`${pointer.name}-${index}`}
                  textAnchor="middle"
                  x={position.x}
                  y={position.y - NODE_RADIUS - 8 - index * 13}
                >
                  {pointer.name}
                </text>
              ))}
              <circle
                className={
                  isHighlighted
                    ? "fill-amber-500/20 stroke-amber-500"
                    : node.isNew
                      ? "fill-cyan-500/10 stroke-cyan-500"
                      : "fill-background stroke-border"
                }
                cx={position.x}
                cy={position.y}
                r={NODE_RADIUS}
                strokeWidth={isHighlighted ? 3 : 1.5}
              />
              <text
                className="fill-foreground"
                dominantBaseline="middle"
                fontSize="11"
                textAnchor="middle"
                x={position.x}
                y={position.y}
              >
                {getNodeLabel(node)}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}
