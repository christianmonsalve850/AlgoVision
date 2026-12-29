"use client";

import type { TreeSnapshot } from "@/lib/trace-types";
import type { TreePointer } from "@/features/practice/problem-page/visualization/types";

interface TreeVisualizerProps {
  snapshot: TreeSnapshot;
  pointers: TreePointer[];
  highlightedNodeIds: string[];
  highlightedEdgeIds: string[];
}

interface NodePosition {
  x: number;
  y: number;
}

const NODE_RADIUS = 18;
const HORIZONTAL_GAP = 40;
const VERTICAL_GAP = 65;
const PADDING = 20;

const POINTER_TEXT_CLASSES: Record<NonNullable<TreePointer["color"]>, string> = {
  purple: "text-purple-500",
  emerald: "text-emerald-500",
  amber: "text-amber-500",
  rose: "text-rose-500",
  cyan: "text-cyan-500",
};

function getValueLabel(value: unknown): string {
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

function getLayout(snapshot: TreeSnapshot) {
  const nodesById = new Map(snapshot.nodes.map((node) => [node.id, node]));
  const edgesBySourceAndLabel = new Map(
    snapshot.edges.map((edge) => [`${edge.from}:${edge.label}`, edge]),
  );
  const incomingNodeIds = new Set(snapshot.edges.map((edge) => edge.to));
  const positions = new Map<string, NodePosition>();
  const visiting = new Set<string>();
  let nextX = PADDING;
  let maxDepth = 0;

  const place = (nodeId: string, depth: number) => {
    if (!nodesById.has(nodeId) || positions.has(nodeId) || visiting.has(nodeId)) {
      return;
    }

    visiting.add(nodeId);
    const left = edgesBySourceAndLabel.get(`${nodeId}:left`);
    const right = edgesBySourceAndLabel.get(`${nodeId}:right`);
    if (left) place(left.to, depth + 1);

    positions.set(nodeId, {
      x: nextX,
      y: PADDING + depth * VERTICAL_GAP + 24,
    });
    nextX += HORIZONTAL_GAP;
    maxDepth = Math.max(maxDepth, depth);

    if (right) place(right.to, depth + 1);
    visiting.delete(nodeId);
  };

  const structuralRoots = snapshot.nodes
    .filter((node) => !incomingNodeIds.has(node.id))
    .map((node) => node.id);
  const pointerRoots = snapshot.roots.map((root) => root.rootId);
  const rootIds = [...new Set([...structuralRoots, ...pointerRoots])];

  for (const rootId of rootIds) {
    const placedNodeCount = positions.size;
    place(rootId, 0);
    if (positions.size > placedNodeCount) nextX += HORIZONTAL_GAP / 2;
  }
  for (const node of snapshot.nodes) {
    if (!positions.has(node.id)) place(node.id, 0);
  }

  const nodesByDepth = [...positions.entries()].sort(
    ([, first], [, second]) => second.y - first.y,
  );
  for (const [nodeId, position] of nodesByDepth) {
    const left = edgesBySourceAndLabel.get(`${nodeId}:left`);
    const right = edgesBySourceAndLabel.get(`${nodeId}:right`);
    const leftPosition = left ? positions.get(left.to) : undefined;
    const rightPosition = right ? positions.get(right.to) : undefined;

    if (leftPosition && rightPosition) {
      position.x = (leftPosition.x + rightPosition.x) / 2;
    } else if (leftPosition) {
      position.x = leftPosition.x + HORIZONTAL_GAP;
    } else if (rightPosition) {
      position.x = rightPosition.x - HORIZONTAL_GAP;
    }
  }

  let minX = Number.POSITIVE_INFINITY;
  let maxX = Number.NEGATIVE_INFINITY;
  for (const position of positions.values()) {
    minX = Math.min(minX, position.x);
    maxX = Math.max(maxX, position.x);
  }
  const width = positions.size > 0
    ? Math.max(180, maxX - minX + PADDING * 2)
    : 180;
  const horizontalOffset = positions.size > 0
    ? (width - (maxX - minX)) / 2 - minX
    : 0;
  for (const position of positions.values()) {
    position.x += horizontalOffset;
  }

  return {
    nodesById,
    positions,
    width,
    height: Math.max(132, PADDING * 2 + 44 + maxDepth * VERTICAL_GAP),
  };
}

export function TreeVisualizer({
  snapshot,
  pointers,
  highlightedNodeIds,
  highlightedEdgeIds,
}: TreeVisualizerProps) {
  if (snapshot.nodes.length === 0) {
    return (
      <div className="flex h-32 w-full items-center justify-center rounded-lg border border-dashed border-border/60 text-xs font-mono text-muted-foreground">
        No tree nodes in this step
      </div>
    );
  }

  const { nodesById, positions, width, height } = getLayout(snapshot);
  const pointersByNodeId = new Map<string, TreePointer[]>();
  for (const pointer of pointers) {
    const nodePointers = pointersByNodeId.get(pointer.nodeId) ?? [];
    nodePointers.push(pointer);
    pointersByNodeId.set(pointer.nodeId, nodePointers);
  }
  const highlightedNodes = new Set(highlightedNodeIds);
  const highlightedEdges = new Set(highlightedEdgeIds);

  return (
    <div className="flex h-full w-full min-w-0 flex-col gap-2 overflow-auto">
      <svg
        aria-label="Binary tree snapshot"
        className="m-auto shrink-0 text-foreground"
        height={height}
        role="img"
        viewBox={`0 0 ${width} ${height}`}
        width={width}
      >
        {snapshot.edges.map((edge) => {
          const from = positions.get(edge.from);
          const to = positions.get(edge.to);
          if (!from || !to) return null;
          const isHighlighted = highlightedEdges.has(edge.id);
          const middleX = (from.x + to.x) / 2;
          const middleY = (from.y + to.y) / 2;

          return (
            <g key={edge.id}>
              <line
                className={isHighlighted ? "stroke-amber-500" : "stroke-border"}
                strokeWidth={isHighlighted ? 3 : 1.5}
                x1={from.x}
                x2={to.x}
                y1={from.y}
                y2={to.y}
              />
              <text
                className="fill-muted-foreground"
                fontSize="10"
                textAnchor="middle"
                x={middleX + (edge.label === "left" ? -9 : 9)}
                y={middleY - 4}
              >
                {edge.label}
              </text>
            </g>
          );
        })}

        {snapshot.nodes.map((node) => {
          const position = positions.get(node.id);
          if (!position) return null;

          const isHighlighted = highlightedNodes.has(node.id);
          const nodePointers = pointersByNodeId.get(node.id) ?? [];
          return (
            <g key={node.id}>
              {nodePointers.map((pointer, index) => {
                const labelWidth = pointer.name.length * 6 + 8;
                const labelY = position.y - NODE_RADIUS - 7 - index * 15;
                const labelX = position.x - labelWidth / 2;
                return (
                  <g
                    className={POINTER_TEXT_CLASSES[pointer.color ?? "purple"]}
                    key={pointer.name}
                  >
                    <circle
                      className="fill-current"
                      r="2"
                      cx={labelX + 3}
                      cy={labelY - 3}
                    />
                    <text
                      fill="currentColor"
                      fontSize="9"
                      fontWeight="600"
                      textAnchor="start"
                      x={labelX + 8}
                      y={labelY}
                    >
                      {pointer.name}
                    </text>
                  </g>
                );
              })}
              <circle
                className={
                  isHighlighted
                    ? "fill-amber-500/20 stroke-amber-500"
                    : node.isNew
                      ? "fill-cyan-500/10 stroke-cyan-500"
                      : "fill-background stroke-border"
                }
                r={NODE_RADIUS}
                strokeWidth={isHighlighted ? 3 : 1.5}
                cx={position.x}
                cy={position.y}
              />
              <text
                className="fill-foreground"
                dominantBaseline="middle"
                fontSize="12"
                textAnchor="middle"
                x={position.x}
                y={position.y}
              >
                {getValueLabel(nodesById.get(node.id)?.value)}
              </text>
              {node.isNew && (
                <g>
                  <rect
                    className="fill-cyan-500/15 stroke-cyan-500"
                    height="13"
                    rx="4"
                    strokeWidth="0.75"
                    width="30"
                    x={position.x - 15}
                    y={position.y + NODE_RADIUS + 4}
                  />
                  <text
                    className="fill-cyan-700"
                    dominantBaseline="middle"
                    fontSize="8"
                    fontWeight="700"
                    textAnchor="middle"
                    x={position.x}
                    y={position.y + NODE_RADIUS + 10.5}
                  >
                    NEW
                  </text>
                </g>
              )}
            </g>
          );
        })}
      </svg>
      <div className="flex shrink-0 flex-wrap items-center gap-x-3 gap-y-1 px-1 font-mono text-[9px] text-muted-foreground">
        <span className="inline-flex items-center gap-1"><i className="size-2 rounded-full bg-cyan-500" />new node</span>
      </div>
    </div>
  );
}
