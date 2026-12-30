"use client";

import { Fragment, useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import type { VariableValue } from "@/lib/trace-types";
import { ArrowRight } from "lucide-react";
import type { HashMapPointer } from "@/features/practice/problem-page/visualization/types";
import { formatValue } from "@/features/practice/problem-page/visualization/trace/variables";

const HASH_TABLE_COLUMN_THRESHOLD = 5;

const POINTER_COLORS = {
  purple: "bg-purple-500/20 text-purple-300 border-purple-500/40",
  emerald: "bg-emerald-500/20 text-emerald-300 border-emerald-500/40",
  amber: "bg-amber-500/20 text-amber-300 border-amber-500/40",
  rose: "bg-rose-500/20 text-rose-300 border-rose-500/40",
  cyan: "bg-cyan-500/20 text-cyan-300 border-cyan-500/40",
};

export interface HashTableVisualizerProps {
  /** The target hash table to render */
  entries: { key: string; value: VariableValue }[];
  /** Pointers currently pointing to hash table keys */
  pointers?: HashMapPointer[];
  /** Keep the last non-empty pointers and highlights visible until new ones are provided */
  keepPointers?: boolean;
  /** Highlighted hash table keys */
  highlightedKeys?: string[];
}

export function HashTableVisualizer({
  entries = [],
  pointers = [],
  keepPointers = false,
  highlightedKeys = [],
}: HashTableVisualizerProps) {
  const shouldSplit = entries.length > HASH_TABLE_COLUMN_THRESHOLD;
  const midpoint = Math.ceil(entries.length / 2);
  const columns = shouldSplit
    ? [entries.slice(0, midpoint), entries.slice(midpoint)]
    : [entries];
  const [lastPointers, setLastPointers] = useState<HashMapPointer[]>([]);
  const [lastHighlightedKeys, setLastHighlightedKeys] = useState<
    string[]
  >([]);

  if (keepPointers && pointers.length > 0 && pointers !== lastPointers) {
    setLastPointers(pointers);
  } else if (!keepPointers && lastPointers.length > 0) {
    setLastPointers([]);
  }

  if (
    keepPointers &&
    highlightedKeys.length > 0 &&
    highlightedKeys !== lastHighlightedKeys
  ) {
    setLastHighlightedKeys(highlightedKeys);
  } else if (!keepPointers && lastHighlightedKeys.length > 0) {
    setLastHighlightedKeys([]);
  }

  const displayedPointers =
    keepPointers && pointers.length === 0 ? lastPointers : pointers;
  const displayedHighlightedKeys =
    keepPointers && highlightedKeys.length === 0
      ? lastHighlightedKeys
      : highlightedKeys;

  const pointersByKey = useMemo(() => {
    const map = new Map<string, HashMapPointer[]>();
    const entryKeys = new Set(entries.map(({ key }) => key));
    displayedPointers.forEach((p) => {
      if (entryKeys.has(p.key)) {
        const existing = map.get(p.key) || [];
        map.set(p.key, [...existing, p]);
      }
    });
    return map;
  }, [displayedPointers, entries]);

  if (!entries || entries.length === 0) {
    return (
      <div className="flex h-32 items-center justify-center rounded-lg border border-dashed border-border/60 text-xs font-mono text-muted-foreground">
        No hash table data available
      </div>
    );
  }

  return (
    <div className="flex w-full min-w-0 flex-col items-center justify-center">
      <div
        className={`flex w-full min-w-0 max-w-full pt-8 ${
          shouldSplit ? "items-stretch gap-3" : "flex-col items-center gap-2"
        }`}
      >
        {columns.map((column, columnIndex) => (
          <Fragment key={columnIndex}>
            {shouldSplit && columnIndex === 1 && (
              <div
                aria-hidden="true"
                className="w-px shrink-0 self-stretch bg-border"
              />
            )}
            <div
              className={`flex min-w-0 flex-col items-center gap-2 ${
                shouldSplit ? "flex-1" : "w-full"
              }`}
            >
              {column.map(({ key, value }) => {
                const isHighlighted = displayedHighlightedKeys.includes(key);
                const attachedPointers = pointersByKey.get(key) || [];

                return (
                  <div
                    key={key}
                    className="relative flex w-full flex-col items-center"
                  >
                    <div className="absolute -top-6 z-10 flex w-full min-w-0 flex-col items-center gap-0.5">
                      <AnimatePresence>
                        {attachedPointers.map((pointer) => {
                          const colorStyle =
                            POINTER_COLORS[pointer.color || "cyan"];
                          return (
                            <motion.div
                              key={`${pointer.name}-${pointer.key}`}
                              initial={{ opacity: 0, y: -6, scale: 0.8 }}
                              animate={{ opacity: 1, y: 0, scale: 1 }}
                              exit={{ opacity: 0, y: -6, scale: 0.8 }}
                              transition={{ duration: 0.2 }}
                              className={`flex max-w-full items-center gap-0.5 truncate rounded px-1 py-0.2 font-mono text-[9px] font-bold uppercase shadow-xs ${colorStyle}`}
                            >
                              <span className="truncate">{pointer.name}</span>
                              <span className="text-[7px] opacity-70">↓</span>
                            </motion.div>
                          );
                        })}
                      </AnimatePresence>
                    </div>
                    <div className="flex w-full items-center justify-center gap-2">
                      <motion.div
                        layout
                        transition={{
                          type: "spring",
                          stiffness: 300,
                          damping: 25,
                        }}
                        className={`flex aspect-square min-w-0 max-w-11 flex-1 items-center justify-center rounded-md border font-mono text-[10px] font-bold text-foreground transition-colors ${
                          isHighlighted
                            ? "border-cyan-400 bg-cyan-500/20 shadow-md shadow-cyan-500/10"
                            : "border-border bg-muted hover:border-muted"
                        }`}
                      >
                        <span className="truncate">{key}</span>
                      </motion.div>
                      <ArrowRight className="size-4 font-mono text-muted-foreground" />
                      <motion.div
                        layout
                        transition={{
                          type: "spring",
                          stiffness: 300,
                          damping: 25,
                        }}
                        className={`flex aspect-square min-w-0 max-w-11 flex-1 items-center justify-center rounded-md border font-mono text-[10px] font-bold text-foreground transition-colors ${
                          isHighlighted
                            ? "border-cyan-400 bg-cyan-500/20 shadow-md shadow-cyan-500/10"
                            : "border-border bg-muted hover:border-muted"
                        }`}
                      >
                        <span className="truncate">{formatValue(value)}</span>
                      </motion.div>
                    </div>
                  </div>
                );
              })}
            </div>
          </Fragment>
        ))}
      </div>
    </div>
  );
}
