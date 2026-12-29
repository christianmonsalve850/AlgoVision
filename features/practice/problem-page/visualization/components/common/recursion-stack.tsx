import type { TreeSnapshotFrame } from "@/lib/trace-types";

interface RecursionStackProps {
  frames: TreeSnapshotFrame[];
}

export function RecursionStack({ frames }: RecursionStackProps) {
  if (frames.length === 0) return null;

  return (
    <div className="flex shrink-0 items-center gap-2 overflow-hidden rounded-md border border-border bg-muted/20 px-2 py-1.5">
      <span className="shrink-0 font-mono text-[9px] font-semibold uppercase tracking-wide text-muted-foreground">
        Call stack
      </span>
      <div aria-label="Recursion call stack" className="flex min-w-0 items-center gap-1 overflow-x-auto">
        {frames.map((frame, index) => (
          <div className="flex shrink-0 items-center gap-1" key={frame.id}>
            {index > 0 && <span aria-hidden="true" className="text-muted-foreground/60">›</span>}
            <div
              className={`flex items-center gap-2 rounded-md border px-2 py-1 font-mono text-[10px] ${
                frame.isActive
                  ? "border-amber-500/70 bg-amber-500/10 text-foreground"
                  : "border-border bg-background text-muted-foreground"
              }`}
            >
              <span>{frame.arguments}</span>
              {frame.isReturning && (
                <span className="rounded bg-emerald-500/15 px-1 py-0.5 text-[9px] font-semibold uppercase text-emerald-600">
                  return
                </span>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
