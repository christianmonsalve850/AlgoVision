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
        self._tree_node_ids: dict[int, tuple[Any, str]] = {}
        self._next_tree_node_id = 1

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
        )
        variables = self._capture_variables(frame)
        self._sync_last_step_variables(variables, tree_snapshot)

        if event == "line":
            self._record_line_event(frame, expression, variables, tree_snapshot)
        elif event == "call":
            if expression or frame.f_code.co_name != "<module>":
                self.call_depth += 1
                self._emit_event(
                    "call", frame, expression, variables, tree_snapshot=tree_snapshot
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
            )

        return self._trace

    def _record_line_event(
        self,
        frame: FrameType,
        expression: str,
        variables: dict[str, Any],
        tree_snapshot: dict[str, Any] | None,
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
                "line", frame, expression, variables, tree_snapshot=tree_snapshot
            )

    def _emit_event(
        self,
        event_type: str,
        frame: FrameType,
        expression: str,
        variables: dict[str, Any],
        extra_payload: dict[str, Any] | None = None,
        tree_snapshot: dict[str, Any] | None = None,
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
    ) -> dict[str, Any] | None:
        tree_node_type = self._tree_node_type
        if tree_node_type is None:
            return None

        tree_values = [
            (name, value)
            for name, value in frame.f_locals.items()
            if isinstance(value, tree_node_type)
        ]
        if isinstance(return_value, tree_node_type):
            tree_values.append(("return", return_value))
        parameter_count = (
            frame.f_code.co_argcount + frame.f_code.co_kwonlyargcount
        )
        parameter_names = set(frame.f_code.co_varnames[:parameter_count])
        roots = [
            {
                "variable": name,
                "rootId": self._get_tree_node_id(value),
                "isParameter": name in parameter_names,
            }
            for name, value in tree_values
        ]
        nodes_by_id: dict[str, dict[str, Any]] = {}
        edges_by_id: dict[str, dict[str, str]] = {}
        pending = [value for _, value in tree_values]

        while pending:
            node = pending.pop()
            node_id = self._get_tree_node_id(node)
            if node_id in nodes_by_id:
                continue

            nodes_by_id[node_id] = {
                "id": node_id,
                "value": self._copy_variable_value(node.val),
            }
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
        }

    def _sync_last_step_variables(
        self,
        variables: dict[str, Any],
        tree_snapshot: dict[str, Any] | None,
    ) -> None:
        if not self.trace:
            return

        previous_step = self.trace[-1]
        previous_variables = previous_step["variables"]
        changed_variables = [
            name
            for name, value in variables.items()
            if name != "self" and previous_variables.get(name) != value
        ]
        previous_step["variables"] = variables
        previous_step["changedVariables"] = changed_variables
        if tree_snapshot is not None:
            previous_step["treeSnapshot"] = tree_snapshot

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
