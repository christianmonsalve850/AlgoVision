import copy
import sys
from types import FrameType, TracebackType
from typing import Any

from tracing.analyzer import StaticAnalyzer


class TraceRecorder:
    def __init__(
        self,
        source_code: str,
        max_steps: int = 1000,
        tree_node_type: type[Any] | None = None,
        graph_node_type: type[Any] | None = None,
        graph_directed: bool = False,
    ) -> None:
        analysis = StaticAnalyzer.analyze(source_code)
        self.expression_map: dict[int, str] = analysis["expression_map"]
        self.line_metadata: dict[int, dict[str, Any]] = analysis["line_metadata"]
        self.source_lines = source_code.splitlines()
        self.max_steps = max_steps
        self.trace: list[dict[str, Any]] = []
        self.call_depth = 0
        self._previous_trace = None
        self._tree_node_type = tree_node_type
        self._graph_node_type = graph_node_type
        self._graph_directed = graph_directed
        self._structure_node_types = tuple(
            node_type
            for node_type in (tree_node_type, graph_node_type)
            if node_type is not None
        )
        self._tree_node_ids: dict[int, tuple[Any, str]] = {}
        self._next_tree_node_id = 1
        self._frame_ids: dict[int, tuple[FrameType, str]] = {}
        self._next_frame_id = 1
        self._frame_arguments: dict[str, str] = {}
        self._seen_tree_node_ids: set[str] = set()
        self._graph_node_ids: dict[int, tuple[Any, str]] = {}
        self._next_graph_node_id = 1
        self._seen_graph_node_ids: set[str] = set()

    def __enter__(self) -> "TraceRecorder":
        self._previous_trace = sys.gettrace()
        sys.settrace(self._trace)
        return self

    def __exit__(
        self,
        exception_type: type[BaseException] | None,
        exception: BaseException | None,
        traceback: TracebackType | None,
    ) -> bool:
        sys.settrace(self._previous_trace)
        return False

    def _trace(
        self,
        frame: FrameType,
        event: str,
        argument: Any,
    ):
        if frame.f_code.co_filename != "<user_code>":
            return None

        if len(self.trace) >= self.max_steps:
            sys.settrace(None)
            return None

        line_number = frame.f_lineno
        expression = self.expression_map.get(
            line_number,
            self.source_lines[line_number - 1].strip()
            if 0 < line_number <= len(self.source_lines)
            else "",
        )

        if self._should_skip_class_definition(frame, event, expression):
            return self._trace

        tree_snapshot = self._capture_tree_snapshot(
            frame,
            return_value=argument if event == "return" else None,
            is_returning=event == "return",
        )
        graph_snapshot = self._capture_graph_snapshot(
            frame,
            return_value=argument if event == "return" else None,
            is_returning=event == "return",
        )
        variables = self._capture_variables(frame)
        # A call event belongs to a new frame. Syncing the previous step here
        # would replace the caller's variables and structure snapshot with the
        # callee's locals, which is especially visible during recursion.
        if event != "call":
            self._sync_last_step_variables(
                variables,
                tree_snapshot if event != "return" else None,
                graph_snapshot if event != "return" else None,
            )

        if event == "line":
            self._record_line_event(
                frame, expression, variables, tree_snapshot, graph_snapshot
            )
        elif event == "call":
            if expression or frame.f_code.co_name != "<module>":
                self.call_depth += 1
                self._emit_event(
                    "call",
                    frame,
                    expression,
                    variables,
                    tree_snapshot=tree_snapshot,
                    graph_snapshot=graph_snapshot,
                )
        elif event == "return":
            if frame.f_code.co_name != "<module>":
                self._emit_event(
                    "return",
                    frame,
                    expression,
                    variables,
                    {"return_value": self._copy_variable_value(argument)},
                    tree_snapshot,
                    graph_snapshot,
                )
            self.call_depth = max(0, self.call_depth - 1)
        elif event == "exception":
            exception_class, exception, _ = argument
            self._emit_event(
                "exception",
                frame,
                expression,
                variables,
                {
                    "exception": {
                        "type": exception_class.__name__,
                        "message": str(exception),
                    }
                },
                tree_snapshot,
                graph_snapshot,
            )

        return self._trace

    def _record_line_event(
        self,
        frame: FrameType,
        expression: str,
        variables: dict[str, Any],
        tree_snapshot: dict[str, Any] | None,
        graph_snapshot: dict[str, Any] | None,
    ) -> None:
        metadata = self.line_metadata.get(frame.f_lineno)
        if metadata is not None:
            line_type = metadata.get("type")
            if line_type in {"assignment", "mutation", "loop"}:
                extra_payload = (
                    {"target": metadata.get("target")}
                    if line_type in {"assignment", "mutation"}
                    else None
                )
                self._emit_event(
                    line_type,
                    frame,
                    expression,
                    variables,
                    extra_payload,
                    tree_snapshot,
                    graph_snapshot,
                )
            return

        if (
            not expression
            or expression.startswith("#")
            or self._looks_like_assignment(expression)
            or self._is_duplicate_line_event(frame, variables)
        ):
            return

        if not expression.startswith("def "):
            self._emit_event(
                "line",
                frame,
                expression,
                variables,
                tree_snapshot=tree_snapshot,
                graph_snapshot=graph_snapshot,
            )

    def _emit_event(
        self,
        event_type: str,
        frame: FrameType,
        expression: str,
        variables: dict[str, Any],
        extra_payload: dict[str, Any] | None = None,
        tree_snapshot: dict[str, Any] | None = None,
        graph_snapshot: dict[str, Any] | None = None,
    ) -> None:
        step = {
            "step": len(self.trace) + 1,
            "event": event_type,
            "line": frame.f_lineno - 1,
            "expression": expression,
            "function": frame.f_code.co_name,
            "call_depth": self.call_depth,
            "variables": variables,
            "changedVariables": [],
        }
        if extra_payload:
            step.update(extra_payload)
        if tree_snapshot is not None:
            step["treeSnapshot"] = tree_snapshot
        if graph_snapshot is not None:
            step["graphSnapshot"] = graph_snapshot
        self.trace.append(step)

    def _get_tree_node_id(self, node: Any) -> str:
        identity = id(node)
        existing = self._tree_node_ids.get(identity)
        if existing is not None and existing[0] is node:
            return existing[1]

        node_id = f"node-{self._next_tree_node_id}"
        self._next_tree_node_id += 1
        self._tree_node_ids[identity] = (node, node_id)
        return node_id

    def _capture_tree_snapshot(
        self,
        frame: FrameType,
        return_value: Any = None,
        is_returning: bool = False,
    ) -> dict[str, Any] | None:
        tree_node_type = self._tree_node_type
        if tree_node_type is None:
            return None

        stack = []
        current = frame
        while current is not None:
            if (
                current.f_code.co_filename == "<user_code>"
                and current.f_code.co_name != "<module>"
            ):
                stack.append(current)
            current = current.f_back
        stack.reverse()

        frames: list[dict[str, Any]] = []
        tree_values: list[tuple[str, Any, str, bool, bool]] = []
        for stack_frame in stack:
            frame_id = self._get_frame_id(stack_frame)
            is_active = stack_frame is frame
            frames.append(
                {
                    "id": frame_id,
                    "function": stack_frame.f_code.co_name,
                    "arguments": self._get_frame_arguments(stack_frame, frame_id),
                    "isActive": is_active,
                    "isReturning": is_active and is_returning,
                }
            )
            parameter_count = (
                stack_frame.f_code.co_argcount + stack_frame.f_code.co_kwonlyargcount
            )
            parameter_names = set(stack_frame.f_code.co_varnames[:parameter_count])
            for name, value in stack_frame.f_locals.items():
                if isinstance(value, tree_node_type):
                    tree_values.append(
                        (name, value, frame_id, name in parameter_names, is_active)
                    )
        if isinstance(return_value, tree_node_type):
            tree_values.append(
                ("return", return_value, self._get_frame_id(frame), False, True)
            )
        roots = [
            {
                "variable": name,
                "rootId": self._get_tree_node_id(value),
                "isParameter": is_parameter,
                "frameId": frame_id,
                "isActive": is_active,
            }
            for name, value, frame_id, is_parameter, is_active in tree_values
        ]
        nodes_by_id: dict[str, dict[str, Any]] = {}
        edges_by_id: dict[str, dict[str, str]] = {}
        pending = [value for _, value, _, _, _ in tree_values]

        while pending:
            node = pending.pop()
            node_id = self._get_tree_node_id(node)
            if node_id in nodes_by_id:
                continue

            is_new = node_id not in self._seen_tree_node_ids
            nodes_by_id[node_id] = {
                "id": node_id,
                "value": self._copy_variable_value(node.val),
                "isNew": is_new,
            }
            self._seen_tree_node_ids.add(node_id)
            for label in ("left", "right"):
                child = getattr(node, label, None)
                if not isinstance(child, tree_node_type):
                    continue
                edge_id = f"{node_id}:{label}"
                edges_by_id[edge_id] = {
                    "id": edge_id,
                    "from": node_id,
                    "to": self._get_tree_node_id(child),
                    "label": label,
                }
                pending.append(child)

        return {
            "roots": roots,
            "nodes": list(nodes_by_id.values()),
            "edges": list(edges_by_id.values()),
            "frames": frames,
        }

    def _get_graph_node_id(self, node: Any) -> str:
        identity = id(node)
        existing = self._graph_node_ids.get(identity)
        if existing is not None and existing[0] is node:
            return existing[1]

        node_id = f"graph-node-{self._next_graph_node_id}"
        self._next_graph_node_id += 1
        self._graph_node_ids[identity] = (node, node_id)
        return node_id

    def _capture_graph_snapshot(
        self,
        frame: FrameType,
        return_value: Any = None,
        is_returning: bool = False,
    ) -> dict[str, Any] | None:
        graph_node_type = self._graph_node_type
        if graph_node_type is None:
            return None

        stack = []
        current = frame
        while current is not None:
            if (
                current.f_code.co_filename == "<user_code>"
                and current.f_code.co_name != "<module>"
            ):
                stack.append(current)
            current = current.f_back
        stack.reverse()

        frames: list[dict[str, Any]] = []
        graph_values: list[tuple[str, Any, str, bool, bool]] = []
        for stack_frame in stack:
            frame_id = self._get_frame_id(stack_frame)
            is_active = stack_frame is frame
            frames.append(
                {
                    "id": frame_id,
                    "function": stack_frame.f_code.co_name,
                    "arguments": self._get_frame_arguments(stack_frame, frame_id),
                    "isActive": is_active,
                    "isReturning": is_active and is_returning,
                }
            )
            parameter_count = (
                stack_frame.f_code.co_argcount + stack_frame.f_code.co_kwonlyargcount
            )
            parameter_names = set(stack_frame.f_code.co_varnames[:parameter_count])
            for name, value in stack_frame.f_locals.items():
                graph_nodes = self._collect_graph_nodes(value, graph_node_type, set())
                seen_node_ids: set[int] = set()
                for graph_node in graph_nodes:
                    if id(graph_node) in seen_node_ids:
                        continue
                    seen_node_ids.add(id(graph_node))
                    graph_values.append(
                        (name, graph_node, frame_id, name in parameter_names, is_active)
                    )
        if isinstance(return_value, graph_node_type):
            graph_values.append(
                ("return", return_value, self._get_frame_id(frame), False, True)
            )

        roots = [
            {
                "variable": name,
                "rootId": self._get_graph_node_id(value),
                "isParameter": is_parameter,
                "frameId": frame_id,
                "isActive": is_active,
            }
            for name, value, frame_id, is_parameter, is_active in graph_values
        ]
        nodes_by_id: dict[str, dict[str, Any]] = {}
        edges_by_id: dict[str, dict[str, Any]] = {}
        pending = [value for _, value, _, _, _ in graph_values]
        seen_connections: set[frozenset[str]] = set()

        while pending:
            node = pending.pop()
            node_id = self._get_graph_node_id(node)
            if node_id in nodes_by_id:
                continue

            nodes_by_id[node_id] = {
                "id": node_id,
                "label": str(node.val),
                "value": self._copy_variable_value(node.val),
                "isNew": node_id not in self._seen_graph_node_ids,
            }
            self._seen_graph_node_ids.add(node_id)
            for neighbor in node.neighbors:
                if not isinstance(neighbor, graph_node_type):
                    continue
                neighbor_id = self._get_graph_node_id(neighbor)
                edge_from, edge_to = node_id, neighbor_id
                if not self._graph_directed:
                    connection = frozenset((node_id, neighbor_id))
                    if connection in seen_connections:
                        continue
                    seen_connections.add(connection)
                    edge_from, edge_to = sorted((node_id, neighbor_id))
                edge_id = f"{edge_from}->{edge_to}"
                edges_by_id[edge_id] = {
                    "id": edge_id,
                    "from": edge_from,
                    "to": edge_to,
                }
                pending.append(neighbor)

        return {
            "directed": self._graph_directed,
            "roots": roots,
            "nodes": list(nodes_by_id.values()),
            "edges": list(edges_by_id.values()),
            "frames": frames,
        }

    def _collect_graph_nodes(
        self,
        value: Any,
        graph_node_type: type[Any],
        seen_containers: set[int],
    ) -> list[Any]:
        if isinstance(value, graph_node_type):
            return [value]
        if not isinstance(value, (dict, list, tuple, set, frozenset)):
            return []

        identity = id(value)
        if identity in seen_containers:
            return []
        seen_containers.add(identity)
        children = value.values() if isinstance(value, dict) else value
        return [
            graph_node
            for child in children
            for graph_node in self._collect_graph_nodes(
                child, graph_node_type, seen_containers
            )
        ]

    def _get_frame_id(self, frame: FrameType) -> str:
        identity = id(frame)
        existing = self._frame_ids.get(identity)
        if existing is not None and existing[0] is frame:
            return existing[1]
        frame_id = f"frame-{self._next_frame_id}"
        self._next_frame_id += 1
        self._frame_ids[identity] = (frame, frame_id)
        return frame_id

    def _get_frame_arguments(self, frame: FrameType, frame_id: str) -> str:
        existing = self._frame_arguments.get(frame_id)
        if existing is not None:
            return existing

        code = frame.f_code
        parameter_count = code.co_argcount + code.co_kwonlyargcount
        parameter_names = code.co_varnames[:parameter_count]
        arguments = []
        for name in parameter_names:
            if name == "self" or name not in frame.f_locals:
                continue
            value = frame.f_locals[name]
            if isinstance(value, self._structure_node_types):
                value = None if value is None else value.val
            arguments.append(str(value))
        label = f"{code.co_name}({', '.join(arguments)})"
        self._frame_arguments[frame_id] = label
        return label

    def _sync_last_step_variables(
        self,
        variables: dict[str, Any],
        tree_snapshot: dict[str, Any] | None,
        graph_snapshot: dict[str, Any] | None,
    ) -> None:
        if not self.trace:
            return

        previous_step = self.trace[-1]
        # A return step describes the frame at the moment it exits. The next
        # event belongs to its caller, so syncing it would pair the return
        # expression with the caller's variables and call stack.
        if previous_step["event"] == "return":
            return

        previous_variables = previous_step["variables"]
        changed_variables = [
            name
            for name, value in variables.items()
            if name != "self" and previous_variables.get(name) != value
        ]
        previous_step["variables"] = variables
        previous_step["changedVariables"] = changed_variables
        if tree_snapshot is not None:
            previous_snapshot = previous_step.get("treeSnapshot")
            first_seen_ids = {
                node["id"]
                for node in (previous_snapshot or {}).get("nodes", [])
                if node.get("isNew")
            }
            previous_tree_snapshot = copy.deepcopy(tree_snapshot)
            for node in previous_tree_snapshot["nodes"]:
                if node["id"] in first_seen_ids:
                    node["isNew"] = True
            previous_step["treeSnapshot"] = previous_tree_snapshot
        if graph_snapshot is not None:
            previous_snapshot = previous_step.get("graphSnapshot")
            first_seen_ids = {
                node["id"]
                for node in (previous_snapshot or {}).get("nodes", [])
                if node.get("isNew")
            }
            previous_graph_snapshot = copy.deepcopy(graph_snapshot)
            for node in previous_graph_snapshot["nodes"]:
                if node["id"] in first_seen_ids:
                    node["isNew"] = True
            previous_step["graphSnapshot"] = previous_graph_snapshot

    def _is_duplicate_line_event(
        self,
        frame: FrameType,
        variables: dict[str, Any],
    ) -> bool:
        if not self.trace:
            return False

        last_step = self.trace[-1]
        return (
            last_step["event"] == "line"
            and last_step["function"] == frame.f_code.co_name
            and last_step["line"] == frame.f_lineno - 1
            and last_step["variables"] == variables
        )

    @staticmethod
    def _looks_like_assignment(expression: str) -> bool:
        stripped = expression.strip()
        if stripped.startswith(
            (
                "if ",
                "for ",
                "while ",
                "return ",
                "class ",
                "def ",
                "elif ",
                "try:",
                "except",
                "with ",
            )
        ):
            return False
        if any(token in stripped for token in ("==", "!=", "<=", ">=", " is ", " in ")):
            return False
        return "=" in stripped

    @staticmethod
    def _should_skip_class_definition(
        frame: FrameType,
        event: str,
        expression: str,
    ) -> bool:
        if not expression.strip().startswith("class "):
            return False
        return event == "line" or (
            event == "call" and frame.f_code.co_name != "<module>"
        )

    @classmethod
    def _capture_variables(cls, frame: FrameType) -> dict[str, Any]:
        variables = {}
        for name, value in dict(frame.f_locals).items():
            if name.startswith("__"):
                continue
            if "Proxy" in type(value).__name__ or "frame" in type(value).__name__:
                continue
            variables[name] = cls._copy_variable_value(value)
        return variables

    @staticmethod
    def _copy_variable_value(value: Any) -> Any:
        try:
            return copy.deepcopy(value)
        except Exception:
            try:
                if isinstance(value, dict):
                    return dict(value)
                if isinstance(value, list):
                    return list(value)
                if isinstance(value, set):
                    return set(value)
                return copy.copy(value)
            except Exception:
                return str(value)
