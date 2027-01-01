# Visualization architecture

Trace visualization is organized as a pipeline:

```text
TraceStep → language adapter → AccessEvent[] → structure interpreters
          → visualizer configs → React visualizer components
```

## Module layout

```text
visualization/
  access-events/       Shared normalized event contract for structure access
  components/
    common/            Trace controls, variable state, and the visualization panel
    visualizers/       React components that draw data structures
  languages/
    adapter.ts         Contract for language-specific trace adapters
    python/
      expressions/     Python delimiter, literal, and expression parsing
      structures/
        array/          Python array access extraction
        graph/          Python graph access extraction
        hashmap/        Python mapping access extraction
        tree/           Python tree access extraction
    javascript/        Reserved for a future language adapter
  structures/
    interpreter.ts     Contract for structure-specific event interpreters
    array/              Array event interpretation and visualizer config creation
    graph/              Graph access interpretation and visualizer config creation
    hashmap/            Hash map event interpretation and visualizer config creation
    tree/               Tree snapshot interpretation and visualizer config creation
  registry/             Select adapters/interpreters and render visualizer configs
  trace/                Language-independent trace filtering and variable formatting
```

### Folder responsibilities

- **`access-events/`** defines the language-neutral event shape: which structure
  was accessed, the operation, and its index or key. It contains no parsing or UI.
- **`components/common/`** contains the shared execution trace panel, step and
  playback controls, placeholder, and variable display. These components
  coordinate the visualization UI without interpreting source syntax.
- **`components/visualizers/`** contains the React renderers for individual
  structures, plus their view-specific controls. They receive prepared data,
  pointers, and highlights as props.
- **`languages/`** translates source-language expressions into normalized
  access events. `adapter.ts` defines the adapter contract. Each language folder
  owns parsing rules for that language; Python’s `expressions/` holds reusable
  expression readers and value resolution, while `structures/array/` and
  `structures/hashmap/` extract accesses for those structures.
- **`structures/`** interprets normalized events alongside a trace snapshot and
  creates the props/config needed by a structure visualizer. Its interpreter
  contract is in `interpreter.ts`; each structure has its own implementation.
- **`registry/`** connects the selected language adapter and structure
  interpreters, builds the visualizer configs, and maps supported configs to
  React components.
- **`trace/`** holds language- and structure-independent helpers for filtering
  trace steps and displaying variable values.

The pipeline currently supports Python array and hash map access events.
Language selection is centralized in the registry; when trace steps carry an
explicit language identifier, route to the matching adapter there. Add a
structure by implementing an interpreter and registering it; add a language by
implementing its adapter and syntax-specific extraction modules.

## Tree snapshots

For tree-tagged Python problems, every emitted trace step includes a full
`treeSnapshot`:

```ts
{
  roots: [{ variable: "root", rootId: "node-1", isParameter: true }],
  nodes: [
    { id: "node-1", value: 8 },
    { id: "node-2", value: 4 }
  ],
  edges: [{ id: "node-1:left", from: "node-1", to: "node-2", label: "left" }]
}
```

`roots` maps each local variable holding a `TreeNode` to its node ID and marks
function parameters. `nodes` and `edges` contain the complete reachable
structure for that step. Node IDs stay stable for one testcase trace and values
are copied when the snapshot is captured, so later mutations do not rewrite
earlier steps. Tree roots are grouped by variable and rendered in separate
canvases, so edges stay inside the tree rooted by that variable. Roots from
recursive frames appear as pointers in the canvas whose reachable structure
contains them. A returned node is included as a `return` reference and joins
the `merged` canvas when that variable exists. Node identity stays consistent
between canvases, while each canvas draws only its own reachable edges.

## Graph snapshots

Graph trace steps can include a `graphSnapshot` with a `directed` flag, roots,
nodes, and edges. `directed` applies to every edge in the snapshot. Each edge is
stored once, including an undirected connection, and `from` and `to` provide its
endpoints. Nodes have stable IDs and may include a display `label` and copied
`value`. Edges may include a display `label` and numeric `weight`. Roots map
variables and frames to node IDs, following the same reference fields used by
tree snapshots. `frames` can record the active call stack using the existing
`CallStackFrame` shape. `isNew` marks nodes introduced in that snapshot.
Graph problems use exactly one `graph_directed` or `graph_undirected` data
structure tag to declare the snapshot's direction.
