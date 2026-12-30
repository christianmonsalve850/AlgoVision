import contextlib
import io
from collections import deque
from collections.abc import Mapping
import time
from typing import Any, List, Optional

from tracing.recorder import TraceRecorder
from tracing.serializer import serialize_trace, serialize_value


MAX_USER_OUTPUT_BYTES = 10 * 1024

IMPORT_LIST = {
    "List": List,
}
GRAPH_TAGS = {"graph", "graph_directed", "graph_undirected"}


def _is_graph_problem(data_structures: list[str]) -> bool:
    return any(value.lower() in GRAPH_TAGS for value in data_structures)


class TreeNode:
    def __init__(self, val=0, left=None, right=None):
        self.val = val
        self.left = left
        self.right = right


class GraphNode:
    def __init__(self, val=0, neighbors=None):
        self.val = val
        self.neighbors = neighbors if neighbors is not None else []


def tree_to_level_order(root: TreeNode) -> list[Any]:
    values = []
    nodes = deque([root])
    while nodes:
        node = nodes.popleft()
        if node is None:
            values.append(None)
            continue
        values.append(node.val)
        nodes.extend((node.left, node.right))

    while values and values[-1] is None:
        values.pop()
    return values


def _normalize_actual_output(
    value: Any,
    data_structures: list[str],
    expected_output: Any = None,
) -> Any:
    if isinstance(value, TreeNode):
        return tree_to_level_order(value)
    if _is_graph_problem(data_structures):
        if value is None:
            return [] if expected_output == [] else None
        if hasattr(value, "val") and hasattr(value, "neighbors"):
            return graph_to_adjacency_list(value)
    if (
        value is None
        and expected_output == []
        and any(item.lower() == "tree" for item in data_structures)
    ):
        return []
    return value


def _execution_namespace(data_structures: list[str]) -> dict[str, Any]:
    namespace = {"__name__": "__submission__", **IMPORT_LIST}
    if any(value.lower() == "tree" for value in data_structures):
        namespace.update({"TreeNode": TreeNode, "Optional": Optional})
    if _is_graph_problem(data_structures):
        namespace.update({"Node": GraphNode, "Optional": Optional, "List": List})
    return namespace


def _build_tree(values: Any) -> TreeNode | None:
    if values is None or values == [] or (
        isinstance(values, list) and values[0] is None
    ):
        return None
    if not isinstance(values, list):
        raise ValueError("Tree input must be a level-order array")
    root = TreeNode(values[0])
    parents = [root]
    index = 1
    parent_index = 0
    while index < len(values) and parent_index < len(parents):
        parent = parents[parent_index]
        parent_index += 1
        if index < len(values) and values[index] is not None:
            parent.left = TreeNode(values[index])
            parents.append(parent.left)
        index += 1
        if index < len(values) and values[index] is not None:
            parent.right = TreeNode(values[index])
            parents.append(parent.right)
        index += 1
    return root


def _build_graph(adjacency_list: Any) -> GraphNode | None:
    if adjacency_list is None or adjacency_list == []:
        return None
    if not isinstance(adjacency_list, list):
        raise ValueError("Graph input must be an adjacency-list array")

    nodes = [GraphNode(index + 1) for index in range(len(adjacency_list))]
    for index, neighbors in enumerate(adjacency_list):
        if not isinstance(neighbors, list):
            raise ValueError("Each graph adjacency entry must be an array")
        for label in neighbors:
            if (
                not isinstance(label, int)
                or isinstance(label, bool)
                or not 1 <= label <= len(nodes)
            ):
                raise ValueError("Graph neighbor labels must be valid 1-based integers")
            nodes[index].neighbors.append(nodes[label - 1])
    return nodes[0]


def graph_to_adjacency_list(root: Any) -> list[list[int]]:
    if root is None:
        return []
    adjacency_list: list[list[int]] = []
    visited: set[int] = set()
    pending = deque([root])
    while pending:
        node = pending.popleft()
        label = node.val
        if not isinstance(label, int) or label < 1:
            raise ValueError("Graph node values must be positive integer labels")
        if label in visited:
            continue
        visited.add(label)
        while len(adjacency_list) < label:
            adjacency_list.append([])
        adjacency_list[label - 1] = [neighbor.val for neighbor in node.neighbors]
        pending.extend(neighbor for neighbor in node.neighbors if neighbor.val not in visited)
    return adjacency_list


def _prepare_inputs(inputs: dict[str, Any] | list[Any], data_structures: list[str]):
    is_graph_problem = _is_graph_problem(data_structures)
    if is_graph_problem:
        if isinstance(inputs, dict):
            return {
                key: _build_graph(value) if key == "node" else value
                for key, value in inputs.items()
            }
        if isinstance(inputs, list) and inputs:
            return [_build_graph(inputs[0]), *inputs[1:]]
        return inputs
    if not any(value.lower() == "tree" for value in data_structures):
        return inputs
    if isinstance(inputs, dict):
        return {
            key: _build_tree(value) if isinstance(value, list) else value
            for key, value in inputs.items()
        }
    if isinstance(inputs, list) and inputs:
        return [
            _build_tree(value) if isinstance(value, list) else value
            for value in inputs
        ]
    return inputs


class UserOutputLimitExceeded(Exception):
    pass


class _LimitedOutput:
    def __init__(self, max_bytes: int) -> None:
        self.max_bytes = max_bytes
        self.bytes_written = 0

    def write(self, text: str) -> int:
        output_bytes = len(text.encode("utf-8"))
        if self.bytes_written + output_bytes > self.max_bytes:
            raise UserOutputLimitExceeded(
                f"User output exceeded the {self.max_bytes}-byte limit"
            )
        self.bytes_written += output_bytes
        return len(text)

def _same_json_value(actual: Any, expected: Any) -> bool:
    if isinstance(actual, bool) or isinstance(expected, bool):
        return type(actual) is type(expected) and actual == expected

    if isinstance(actual, (int, float)) and isinstance(expected, (int, float)):
        return actual == expected

    if isinstance(actual, list) and isinstance(expected, list):
        return len(actual) == len(expected) and all(
            _same_json_value(a, e) for a, e in zip(actual, expected)
        )

    if isinstance(actual, dict) and isinstance(expected, dict):
        return actual.keys() == expected.keys() and all(
            _same_json_value(actual[key], expected[key]) for key in actual
        )

    return type(actual) is type(expected) and actual == expected

def run_trace(
    source_code: str,
    inputs: dict[str, Any] | list[Any],
    class_name: str,
    function_name: str,
    max_trace_steps: int = 128,
    data_structures: list[str] | None = None,
    expected_output: Any = None,
) -> dict[str, Any]:
    if not isinstance(source_code, str):
        raise ValueError("sourceCode must be a string")
    if not isinstance(inputs, (dict, list)):
        raise ValueError("input must be an object or array")
    if not isinstance(class_name, str) or not class_name:
        raise ValueError("className must be a non-empty string")
    if not isinstance(function_name, str) or not function_name:
        raise ValueError("functionName must be a non-empty string")
    if not isinstance(max_trace_steps, int) or max_trace_steps < 1:
        raise ValueError("max_trace_steps must be a positive integer")

    recorder = None
    actual_output = None
    error = None
    duration = None
    data_structures = data_structures or []
    normalized_structures = {value.lower() for value in data_structures}
    graph_directions = normalized_structures & {
        "graph_directed",
        "graph_undirected",
    }
    is_graph_problem = _is_graph_problem(data_structures)
    graph_directed = "graph_directed" in graph_directions

    try:
        if is_graph_problem and len(graph_directions) != 1:
            raise ValueError(
                "Graph problems require exactly one graph direction tag "
                "(graph_directed or graph_undirected)"
            )
        inputs = _prepare_inputs(inputs, data_structures)
        compiled_code = compile(source_code, "<user_code>", "exec")
        is_tree_problem = any(
            value.lower() == "tree" for value in data_structures
        )
        recorder = TraceRecorder(
            source_code,
            max_steps=max_trace_steps,
            tree_node_type=TreeNode if is_tree_problem else None,
            graph_node_type=GraphNode if is_graph_problem else None,
            graph_directed=graph_directed,
        )
        execution_namespace = _execution_namespace(data_structures)

        with recorder, contextlib.redirect_stdout(
            _LimitedOutput(MAX_USER_OUTPUT_BYTES)
        ):
            start_time = time.perf_counter()
            try:
                exec(compiled_code, execution_namespace)
                solution_class = execution_namespace[class_name]
                if not isinstance(solution_class, type):
                    raise TypeError(f"{class_name} is not a class")

                solution = solution_class()
                function = getattr(solution, function_name)
                if not callable(function):
                    raise TypeError(f"{class_name}.{function_name} is not callable")

                actual_output = (
                    function(**inputs)
                    if isinstance(inputs, dict)
                    else function(*inputs)
                )
            finally:
                duration = (time.perf_counter() - start_time) * 1000

    except Exception as execution_error:
        error = execution_error

    result = {
        "success": error is None,
        "trace": serialize_trace(recorder.trace if recorder else []),
        "duration": duration,
    }
    if error is not None:
        result["error"] = str(error)
        result["errorDetails"] = {
            "type": type(error).__name__,
            "message": str(error),
            "line": getattr(error, "lineno", None),
        }
    else:
        result["actualOutput"] = serialize_value(
            _normalize_actual_output(
                actual_output, data_structures, expected_output
            )
        )
    return result


def run_traces(
    source_code: str,
    test_cases: list[dict[str, Any]],
    class_name: str,
    function_name: str,
    max_trace_steps: int = 1000,
    data_structures: list[str] | None = None,
) -> list[dict[str, Any]]:
    if not isinstance(test_cases, list):
        raise ValueError("testCases must be an array")

    results = []
    for index, test_case in enumerate(test_cases):
        if not isinstance(test_case, Mapping):
            raise ValueError(f"testCases[{index}] must be an object")

        result = run_trace(
            source_code=source_code,
            inputs=test_case.get("input"),
            class_name=class_name,
            function_name=function_name,
            max_trace_steps=max_trace_steps,
            data_structures=data_structures,
            expected_output=test_case.get(
                "expected_output", test_case.get("expectedOutput")
            ),
        )
        result["testCaseId"] = str(test_case.get("id", index))
        results.append(result)

    return results


def run_submission(
    source_code: str,
    test_cases: list[dict[str, Any]],
    class_name: str,
    function_name: str,
    data_structures: list[str] | None = None,
) -> dict[str, Any]:
    """Execute a class-based Python solution against named or positional inputs."""
    # Check that inputs are valid
    if not isinstance(source_code, str):
        raise ValueError("sourceCode must be a string")
    if not isinstance(test_cases, list) or not test_cases:
        raise ValueError("testCases must be a non-empty array")
    if not isinstance(class_name, str) or not class_name:
        raise ValueError("className must be a non-empty string")
    if not isinstance(function_name, str) or not function_name:
        raise ValueError("functionName must be a non-empty string")

    prepared_cases = []
    for index, test_case in enumerate(test_cases):
        if not isinstance(test_case, Mapping):
            raise ValueError(f"testCases[{index}] must be an object")

        inputs = test_case.get("input")
        if not isinstance(inputs, (dict, list)):
            raise ValueError(f"testCases[{index}].input must be an object or array")

        if "expected_output" in test_case:
            expected_output = test_case["expected_output"]
        elif "expectedOutput" in test_case:
            expected_output = test_case["expectedOutput"]
        else:
            raise ValueError(
                f"testCases[{index}] is missing expected_output/expectedOutput"
            )

        prepared_cases.append(
            (test_case.get("id", str(index)), inputs, expected_output)
        )

    try:
        compiled_code = compile(source_code, "<submission>", "exec")
        compile_error = None
    except Exception as error:
        compiled_code = None
        compile_error = error

    # Run code and compare output to expected output
    results = []
    for test_case_id, inputs, expected_output in prepared_cases:
        captured_stdout = io.StringIO()
        try:
            if compile_error is not None:
                raise compile_error

            namespace: dict[str, Any] = {
                **_execution_namespace(data_structures or []),
            }
            with contextlib.redirect_stdout(captured_stdout):
                exec(compiled_code, namespace)

                solution_class = namespace[class_name]
                if not isinstance(solution_class, type):
                    raise TypeError(f"{class_name} is not a class")

                solution = solution_class()
                function = getattr(solution, function_name)
                if not callable(function):
                    raise TypeError(f"{class_name}.{function_name} is not callable")

                actual_output = (
                    function(**_prepare_inputs(inputs, data_structures or []))
                    if isinstance(inputs, dict)
                    else function(*_prepare_inputs(inputs, data_structures or []))
                )
                actual_output = _normalize_actual_output(
                    actual_output, data_structures or [], expected_output
                )

            passed = _same_json_value(actual_output, expected_output)
            result = {
                "testCaseId": test_case_id,
                "status": "passed" if passed else "failed",
                "passed": passed,
                "actualOutput": actual_output,
                "expectedOutput": expected_output,
                "stdout": captured_stdout.getvalue(),
            }
        except Exception as error:
            result = {
                "testCaseId": test_case_id,
                "status": "error",
                "passed": False,
                "actualOutput": None,
                "expectedOutput": expected_output,
                "error": str(error),
                "errorType": type(error).__name__,
                "stdout": captured_stdout.getvalue(),
            }

        results.append(result)

    if any(result["status"] == "error" for result in results):
        verdict = "runtime_error"
    elif all(result["passed"] for result in results):
        verdict = "accepted"
    else:
        verdict = "wrong_answer"

    return {
        "status": "completed",
        "verdict": verdict,
        "passed": sum(result["passed"] for result in results),
        "total": len(results),
        "results": results,
    }


def run_single_test(
    source_code: str,
    test_case: dict[str, Any],
    class_name: str,
    function_name: str,
    data_structures: list[str] | None = None,
) -> dict[str, Any]:
    """Execute one custom test case without returning suite grading details."""
    if not isinstance(test_case, Mapping):
        raise ValueError("testCase must be an object")

    input_value = test_case.get("input")
    if not isinstance(input_value, (dict, list)):
        raise ValueError("testCase.input must be an object or array")
    if "expectedOutput" not in test_case:
        raise ValueError("testCase is missing expectedOutput")

    result = run_submission(
        source_code=source_code,
        test_cases=[
            {
                "input": input_value,
                "expected_output": test_case["expectedOutput"],
            }
        ],
        class_name=class_name,
        function_name=function_name,
        data_structures=data_structures,
    )["results"][0]

    response = {
        "status": result["status"],
        "correct": result["passed"],
        "stdout": result["stdout"],
    }
    if result["status"] == "error":
        response["error"] = result["error"]
        response["errorType"] = result["errorType"]
    else:
        response["actualOutput"] = result["actualOutput"]

    return response
