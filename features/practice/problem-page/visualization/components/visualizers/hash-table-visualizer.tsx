import { Fragment } from "react";
import { motion } from "framer-motion";
import { VariableValue } from "@/lib/trace-types";
import { ArrowRight } from "lucide-react";

const HASH_TABLE_COLUMN_THRESHOLD = 5;

export interface HashTableVisualizerProps {
  /** The target hash table to render */
  entries: Array<{ key: string; value: VariableValue }>;
}

export function HashTableVisualizer({ entries }: HashTableVisualizerProps) {
  const shouldSplit = entries.length > HASH_TABLE_COLUMN_THRESHOLD;
  const midpoint = Math.ceil(entries.length / 2);
  const columns = shouldSplit
    ? [entries.slice(0, midpoint), entries.slice(midpoint)]
    : [entries];

  return (
    <div className="flex w-full min-w-0 flex-col items-center justify-center">
      <div
        className={`flex w-full min-w-0 max-w-full pt-8 ${
          shouldSplit
            ? "items-stretch gap-3"
            : "flex-col items-center gap-2"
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
              {column.map(({ key, value }) => (
                <div
                  key={key}
                  className="flex w-full items-center justify-center gap-2"
                >
                  <motion.div
                    layout
                    transition={{ type: "spring", stiffness: 300, damping: 25 }}
                    className="flex aspect-square min-w-0 max-w-11 flex-1 items-center justify-center rounded-md border border-border bg-muted font-mono text-[10px] font-bold text-foreground transition-colors hover:border-muted"
                  >
                    <span className="truncate">{key}</span>
                  </motion.div>
                  <ArrowRight className="size-4 font-mono text-muted-foreground" />
                  <motion.div
                    layout
                    transition={{ type: "spring", stiffness: 300, damping: 25 }}
                    className="flex aspect-square min-w-0 max-w-11 flex-1 items-center justify-center rounded-md border border-border bg-muted font-mono text-[10px] font-bold text-foreground transition-colors hover:border-muted"
                  >
                    <span className="truncate">{String(value)}</span>
                  </motion.div>
                </div>
              ))}
            </div>
          </Fragment>
        ))}
      </div>
    </div>
  );
}
