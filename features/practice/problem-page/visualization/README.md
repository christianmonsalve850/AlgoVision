# Visualization architecture

Trace visualization is organized as a pipeline:

```text
TraceStep → language adapter → AccessEvent[] → structure interpreters
          → visualizer configs → React visualizer components
```

## Planned module layout

```text
visualization/
  access-events/       Shared normalized event contract
  languages/
    adapter.ts         Adapter interface
    python/
      expressions/     Python token, literal, and expression parsing
      structures/
        array/         Python array access extraction
        hashmap/       Python mapping access extraction
    javascript/        Future language adapter
  structures/
    interpreter.ts     Structure interpreter interface
    array/             Array event interpretation and visualization config
    hashmap/           Hash map event interpretation and visualization config
  registry/            Select adapter/interpreters and build renderable configs
  components/          Shared panels and structure visualizer components
```

Language modules should report what source syntax accessed, without deciding
how that access is displayed. Structure interpreters should consume normalized
events and trace values, without parsing source syntax or importing React.
Components should only render the configs they receive.

The pipeline currently supports Python array and hash map access events.
Language selection is centralized in the registry; when trace steps carry an
explicit language identifier, route to the matching adapter there. Add each
structure by implementing an interpreter and registering it, without adding
language parsing or React rendering to the trace helpers.
