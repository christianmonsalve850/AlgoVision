# Normalized access events

Language adapters translate source expressions into `AccessEvent` values. The
event records the structure variable, operation, accessed index or key, and an
optional source variable name for a pointer label. Structure interpreters then
combine those events with the trace snapshot to produce visualizer props.

Keep parsing and language syntax out of structure interpreters, and keep React
components out of both layers. The current visualization pipeline remains in
`../utils.ts` until each structure is migrated to consume these events.
