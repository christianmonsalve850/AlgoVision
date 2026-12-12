import React, { ReactNode } from "react";
import {
  type TraceStep,
  type VariablesMap,
  type VariableValue,
} from "@/lib/trace-types";

import type {
  ArrayPointer,
  HashMapPointer,
  Pointer,
} from "@/features/practice/problem-page/visualization/types";
import { ArrayVisualizer } from "@/features/practice/problem-page/visualization/components/visualizers/array-visualizer";
import { HashTableVisualizer } from "@/features/practice/problem-page/visualization/components/visualizers/hash-table-visualizer";

export type VisualizerType = "array" | "hashmap" | "tree" | "graph" | "unknown";

export interface ArrayVisualizerConfig {
  name: string;
  type: "array";
  props: {
    data: number[];
    pointers?: ArrayPointer[];
    keepPointers?: boolean;
    highlightedIndices?: number[];
    maxBarHeight?: number;
  };
}

export interface HashMapVisualizerConfig {
  name: string;
  type: "hashmap";
  props: {
    entries: Array<{ key: string; value: VariableValue }>;
    pointers?: HashMapPointer[];
    keepPointers?: boolean;
    highlightedKeys?: string[];
  };
}

export interface TreeVisualizerConfig {
  name: string;
  type: "tree";
  props: {
    rootKey: string;
    nodes?: VariableValue;
    highlightNodes?: string[];
    pointers?: Pointer[];
  };
}

export interface GraphVisualizerConfig {
  name: string;
  type: "graph";
  props: {
    nodes?: Array<{ id: string; label?: string }>;
    edges?: Array<{ from: string; to: string }>;
    highlightedNodes?: string[];
    pointers?: Pointer[];
  };
}

export interface UnknownVisualizerConfig {
  name: string;
  type: "unknown";
  props: {
    message: string;
  };
}

export type VisualizerConfig =
  | ArrayVisualizerConfig
  | HashMapVisualizerConfig
  | TreeVisualizerConfig
  | GraphVisualizerConfig
  | UnknownVisualizerConfig;

export interface RenderedVisualizer {
  name: string;
  type: VisualizerType;
  visualization: ReactNode;
}

export interface ArrayExpressionPointersResult {
  pointers: ArrayPointer[];
  highlightedIndices: number[];
}

export interface HashMapExpressionPointersResult {
  pointers: HashMapPointer[];
  highlightedKeys: string[];
}

export function filterUserTrace(trace: TraceStep[]): TraceStep[] {
  const IGNORED_FUNCTIONS = new Set([
    "<module>",
    "__getattr__",
    "__init__",
    "attr",
    "importlib",
  ]);

  return trace.filter((step) => {
    if (IGNORED_FUNCTIONS.has(step.function)) {
      return false;
    }

    if (step.event === "exception") {
      return false;
    }

    return true;
  });
}

export function formatValue(value: VariableValue): string {
  if (value === null) return "null";

  if (Array.isArray(value)) {
    try {
      return JSON.stringify(value);
    } catch {
      return String(value);
    }
  }

  if (typeof value === "object") {
    try {
      return JSON.stringify(value);
    } catch {
      return String(value);
    }
  }

  return String(value);
}

export function getTypeLabel(value: VariableValue): string {
  if (value === null) return "null";
  if (Array.isArray(value)) return "array";
  return typeof value;
}

export function getDisplayVariables(
  variables: VariablesMap | null | undefined,
): [string, VariableValue][] {
  if (!variables) return [];

  return Object.entries(variables).filter(
    ([key]) => key !== "self" && !key.startsWith("__"),
  ) as [string, VariableValue][];
}

export function arrayVariable(currentStep: TraceStep) {
  if (!currentStep) return null;
  const entries = getDisplayVariables(currentStep.variables);

  const found = entries.find(
    ([, v]) => Array.isArray(v) && v.every((el) => typeof el === "number"),
  );
  if (!found) return null;
  return { name: found[0], data: found[1] as number[] };
}

export function parsePythonIndices(
  expression: string,
  varName?: string,
): { variables: string[]; literals: number[] } {
  if (!expression) return { variables: [], literals: [] };

  // Captures both variable names (group 1) AND integer literals (group 2)
  const pattern = varName
    ? new RegExp(
        `${varName}\\s*\\[\\s*(?:([a-zA-Za-z_][a-zA-Z0-9_]*)|(\\d+))\\s*\\]`,
        "g",
      )
    : /\[\s*(?:([a-zA-Za-z_][a-zA-Z0-9_]*)|(\d+))\s*\]/g;

  const variables: string[] = [];
  const literals: number[] = [];
  let match: RegExpExecArray | null;

  while ((match = pattern.exec(expression)) !== null) {
    if (match[1]) {
      variables.push(match[1]); // Variable pointer (e.g. 'left', 'r')
    } else if (match[2]) {
      literals.push(parseInt(match[2], 10)); // Literal index (e.g. 0, 1)
    }
  }

  return {
    variables: Array.from(new Set(variables)),
    literals: Array.from(new Set(literals)),
  };
}

export function arrayExpressionPointers(
  currentStep: TraceStep,
  varName: string,
): ArrayExpressionPointersResult {
  if (!currentStep?.expression) {
    return { pointers: [], highlightedIndices: [] };
  }

  const { variables, literals } = parsePythonIndices(
    currentStep.expression,
    varName,
  );

  const pointers: ArrayPointer[] = variables
    .map((name) => {
      const value = currentStep.variables?.[name];
      if (typeof value !== "number" || Number.isNaN(value)) {
        return null;
      }
      return {
        name,
        index: value,
      };
    })
    .filter((pointer): pointer is ArrayPointer => pointer !== null);

  const pointerIndices = pointers.map((p) => p.index);
  const highlightedIndices = Array.from(
    new Set([...pointerIndices, ...literals]),
  );

  return {
    pointers,
    highlightedIndices,
  };
}

/**
 * Reads a balanced Python delimiter group while respecting quoted strings.
 * Example: extracts `items[i]` from the brackets in `table[items[i]]`.
 */
function readPythonDelimited(
  expression: string,
  start: number,
): { content: string; end: number } | null {
  const pairs: Record<string, string> = { "(": ")", "[": "]", "{": "}" };
  const first = expression[start];
  if (!pairs[first]) return null;

  const stack = [pairs[first]];
  let quote: "'" | '"' | null = null;
  let escaped = false;

  for (let index = start + 1; index < expression.length; index += 1) {
    const character = expression[index];

    if (quote) {
      if (escaped) {
        escaped = false;
      } else if (character === "\\") {
        escaped = true;
      } else if (character === quote) {
        quote = null;
      }
      continue;
    }

    if (character === "'" || character === '"') {
      quote = character;
    } else if (pairs[character]) {
      stack.push(pairs[character]);
    } else if (character === stack[stack.length - 1]) {
      stack.pop();
      if (stack.length === 0) {
        return {
          content: expression.slice(start + 1, index),
          end: index + 1,
        };
      }
    }
  }

  return null;
}

/**
 * Splits Python arguments on commas outside nested groups and strings.
 * Example: `key, fallback(x, y)` becomes two arguments.
 */
function splitPythonArguments(expression: string): string[] {
  const parts: string[] = [];
  let start = 0;
  let quote: "'" | '"' | null = null;
  let escaped = false;
  const stack: string[] = [];
  const closingFor: Record<string, string> = {
    "(": ")",
    "[": "]",
    "{": "}",
  };

  for (let index = 0; index < expression.length; index += 1) {
    const character = expression[index];

    if (quote) {
      if (escaped) {
        escaped = false;
      } else if (character === "\\") {
        escaped = true;
      } else if (character === quote) {
        quote = null;
      }
      continue;
    }

    if (character === "'" || character === '"') {
      quote = character;
    } else if (closingFor[character]) {
      stack.push(closingFor[character]);
    } else if (character === stack[stack.length - 1]) {
      stack.pop();
    } else if (character === "," && stack.length === 0) {
      parts.push(expression.slice(start, index).trim());
      start = index + 1;
    }
  }

  const last = expression.slice(start).trim();
  if (last) parts.push(last);
  return parts;
}

/**
 * Decodes a quoted Python string and its common escape sequences.
 * Example: `'it\'s'` becomes `it's`.
 */
function decodePythonStringLiteral(expression: string): string | null {
  const quote = expression[0];
  if (
    (quote !== "'" && quote !== '"') ||
    expression[expression.length - 1] !== quote
  ) {
    return null;
  }

  let decoded = "";
  for (let index = 1; index < expression.length - 1; index += 1) {
    const character = expression[index];
    if (character !== "\\") {
      decoded += character;
      continue;
    }

    index += 1;
    const escaped = expression[index];
    const escapeValues: Record<string, string> = {
      "0": "\0",
      a: "\x07",
      b: "\b",
      f: "\f",
      n: "\n",
      r: "\r",
      t: "\t",
      v: "\x0b",
      "\\": "\\",
      "'": "'",
      '"': '"',
    };
    decoded += escapeValues[escaped] ?? escaped;
  }

  return decoded;
}

/**
 * Resolves literals, variables, and nested indexing from the trace snapshot.
 * Example: with `items = ["a", "b"]` and `i = 1`, `items[i]` resolves to `"b"`.
 */
function resolvePythonValue(
  expression: string,
  variables: VariablesMap,
  depth = 0,
): VariableValue {
  const valueExpression = expression.trim();
  if (!valueExpression || depth > 10) return undefined;

  const stringValue = decodePythonStringLiteral(valueExpression);
  if (stringValue !== null) return stringValue;

  if (/^-?(?:\d+(?:\.\d*)?|\.\d+)$/.test(valueExpression)) {
    return Number(valueExpression);
  }

  const identifierMatch = valueExpression.match(
    /^[a-zA-Z_][a-zA-Z0-9_]*$/,
  );
  if (identifierMatch) {
    return variables[identifierMatch[0]];
  }

  if (valueExpression.startsWith("(") && valueExpression.endsWith(")")) {
    const delimited = readPythonDelimited(valueExpression, 0);
    if (delimited?.end === valueExpression.length) {
      return resolvePythonValue(
        delimited.content,
        variables,
        depth + 1,
      );
    }
  }

  if (valueExpression.endsWith("]")) {
    const stack: number[] = [];
    let quote: "'" | '"' | null = null;
    let escaped = false;
    let openingIndex = -1;

    for (let index = 0; index < valueExpression.length; index += 1) {
      const character = valueExpression[index];
      if (quote) {
        if (escaped) escaped = false;
        else if (character === "\\") escaped = true;
        else if (character === quote) quote = null;
        continue;
      }
      if (character === "'" || character === '"') quote = character;
      else if (character === "[") stack.push(index);
      else if (character === "]") {
        openingIndex = stack.pop() ?? -1;
      }
    }

    if (openingIndex > 0) {
      const base = resolvePythonValue(
        valueExpression.slice(0, openingIndex),
        variables,
        depth + 1,
      );
      const indexValue = resolvePythonValue(
        valueExpression.slice(openingIndex + 1, -1),
        variables,
        depth + 1,
      );
      if (Array.isArray(base) && typeof indexValue === "number") {
        return base[indexValue];
      }
      if (
        base !== null &&
        typeof base === "object" &&
        !Array.isArray(base) &&
        (typeof indexValue === "string" || typeof indexValue === "number")
      ) {
        return base[String(indexValue)];
      }
    }
  }

  return undefined;
}

/**
 * Converts a key expression to a string key and optional pointer label.
 * Example: `key` with `key = "name"` yields key `"name"` and label `key`.
 */
function resolveHashMapKey(
  expression: string,
  variables: VariablesMap,
): { key: string; pointerName?: string } | null {
  const keyExpression = expression.trim();
  if (!keyExpression) return null;

  const literalString = decodePythonStringLiteral(keyExpression);
  if (literalString !== null) return { key: literalString };

  const literalNumber = keyExpression.match(
    /^-?(?:\d+(?:\.\d*)?|\.\d+)$/,
  );
  if (literalNumber) return { key: String(Number(keyExpression)) };

  const value = resolvePythonValue(keyExpression, variables);
  if (typeof value !== "string" && typeof value !== "number") return null;

  return {
    key: String(value),
    pointerName: keyExpression,
  };
}

/**
 * Finds an assignment `=` outside strings and nested groups.
 * Example: finds `=` in `name = call(x=1)`, not the nested argument's `=`.
 */
function findTopLevelAssignment(expression: string): number {
  let quote: "'" | '"' | null = null;
  let escaped = false;
  const stack: string[] = [];
  const closingFor: Record<string, string> = {
    "(": ")",
    "[": "]",
    "{": "}",
  };

  for (let index = 0; index < expression.length; index += 1) {
    const character = expression[index];
    if (quote) {
      if (escaped) escaped = false;
      else if (character === "\\") escaped = true;
      else if (character === quote) quote = null;
      continue;
    }
    if (character === "'" || character === '"') quote = character;
    else if (closingFor[character]) stack.push(closingFor[character]);
    else if (character === stack[stack.length - 1]) stack.pop();
    else if (
      character === "=" &&
      stack.length === 0 &&
      expression[index - 1] !== "=" &&
      expression[index + 1] !== "="
    ) {
      return index;
    }
  }
  return -1;
}

/**
 * Finds a mapping-entry `:` outside strings and nested groups.
 * Example: finds the separator in `"name": call(x, y)`.
 */
function findTopLevelColon(expression: string): number {
  let quote: "'" | '"' | null = null;
  let escaped = false;
  const stack: string[] = [];
  const closingFor: Record<string, string> = {
    "(": ")",
    "[": "]",
    "{": "}",
  };

  for (let index = 0; index < expression.length; index += 1) {
    const character = expression[index];
    if (quote) {
      if (escaped) escaped = false;
      else if (character === "\\") escaped = true;
      else if (character === quote) quote = null;
      continue;
    }
    if (character === "'" || character === '"') quote = character;
    else if (closingFor[character]) stack.push(closingFor[character]);
    else if (character === stack[stack.length - 1]) stack.pop();
    else if (character === ":" && stack.length === 0) return index;
  }
  return -1;
}

/**
 * Finds accessed or constructed keys and variable-based pointer badges.
 * Example: `table[items[i]]` highlights the key resolved from `items[i]`.
 */
export function hashMapExpressionPointers(
  currentStep: TraceStep,
  varName: string,
): HashMapExpressionPointersResult {
  if (!currentStep?.expression) {
    return { pointers: [], highlightedKeys: [] };
  }

  const expression = currentStep.expression;
  const variables = currentStep.variables ?? {};
  const escapedVarName = varName.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const pointers: HashMapPointer[] = [];
  const highlightedKeys = new Set<string>();

  /**
   * Adds a resolved key and, when applicable, a pointer for its expression.
   * Example: `key` with value `"id"` highlights `"id"` and adds pointer `key`.
   */
  const addKey = (keyExpression: string) => {
    const resolved = resolveHashMapKey(keyExpression, variables);
    if (!resolved) return;

    highlightedKeys.add(resolved.key);
    if (
      resolved.pointerName &&
      !pointers.some(
        (pointer) =>
          pointer.name === resolved.pointerName &&
          pointer.key === resolved.key,
      )
    ) {
      pointers.push({
        name: resolved.pointerName,
        key: resolved.key,
      });
    }
  };

  /**
   * Reads and splits the arguments of a call starting at its opening `(`.
   * Example: `table.get(key, None)` returns `key` and `None`.
   */
  const readCallArguments = (openParenIndex: number) => {
    const call = readPythonDelimited(expression, openParenIndex);
    return call ? splitPythonArguments(call.content) : null;
  };

  const accessPattern = new RegExp(
    `\\b${escapedVarName}\\b\\s*(\\[|\\.\\s*get\\s*\\()`,
    "g",
  );
  let match: RegExpExecArray | null;
  while ((match = accessPattern.exec(expression)) !== null) {
    const opener = match.index + match[0].lastIndexOf(
      match[1].startsWith("[") ? "[" : "(",
    );
    if (match[1].startsWith("[")) {
      const access = readPythonDelimited(expression, opener);
      if (access) addKey(access.content);
    } else {
      const args = readCallArguments(opener);
      if (args?.length) addKey(args[0]);
    }
  }

  const classGetPattern = /\bdict\s*\.\s*get\s*\(/g;
  while ((match = classGetPattern.exec(expression)) !== null) {
    const openParenIndex = match.index + match[0].lastIndexOf("(");
    const args = readCallArguments(openParenIndex);
    if (args && args.length >= 2 && args[0].trim() === varName) {
      addKey(args[1]);
    }
  }

  const constructorPattern = new RegExp(
    `\\b${escapedVarName}\\b\\s*=\\s*dict\\s*\\(`,
  );
  const constructorMatch = constructorPattern.exec(expression);
  if (constructorMatch) {
    const openParenIndex =
      constructorMatch.index + constructorMatch[0].lastIndexOf("(");
    const args = readCallArguments(openParenIndex) ?? [];
    for (const [argumentIndex, argument] of args.entries()) {
      const assignmentIndex = findTopLevelAssignment(argument);
      if (assignmentIndex >= 0) {
        const keyword = argument.slice(0, assignmentIndex).trim();
        if (/^[a-zA-Z_][a-zA-Z0-9_]*$/.test(keyword)) {
          highlightedKeys.add(keyword);
        }
        continue;
      }

      const source = argument.trim();
      const sourceValue = resolvePythonValue(source, variables);
      if (
        sourceValue !== null &&
        typeof sourceValue === "object" &&
        !Array.isArray(sourceValue)
      ) {
        Object.keys(sourceValue).forEach((key) => highlightedKeys.add(key));
      } else if (
        source.startsWith("{") &&
        source.endsWith("}")
      ) {
        const literal = readPythonDelimited(source, 0);
        if (literal) {
          for (const pair of splitPythonArguments(literal.content)) {
            const keySeparator = findTopLevelColon(pair);
            if (keySeparator >= 0) {
              const resolvedKey = resolveHashMapKey(
                pair.slice(0, keySeparator),
                variables,
              );
              if (resolvedKey) highlightedKeys.add(resolvedKey.key);
            }
          }
        }
      } else if (argumentIndex === 0 && source.startsWith("[") && source.endsWith("]")) {
        const pairs = readPythonDelimited(source, 0);
        if (pairs) {
          for (const pair of splitPythonArguments(pairs.content)) {
            const tuple = pair.trim();
            if (!tuple.startsWith("(") || !tuple.endsWith(")")) continue;
            const tupleContent = readPythonDelimited(tuple, 0);
            const firstElement = tupleContent
              ? splitPythonArguments(tupleContent.content)[0]
              : undefined;
            if (firstElement) {
              const resolvedKey = resolveHashMapKey(firstElement, variables);
              if (resolvedKey) highlightedKeys.add(resolvedKey.key);
            }
          }
        }
      }
    }
  }

  return {
    pointers,
    highlightedKeys: Array.from(highlightedKeys),
  };
}

export function getVisualizers(currentStep: TraceStep): VisualizerConfig[] {
  const displayVars = getDisplayVariables(currentStep.variables);
  const visualizers: VisualizerConfig[] = [];

  // 1. Array Visualizers
  const arrayCandidates = displayVars.filter(
    ([, v]) => Array.isArray(v) && v.every((el) => typeof el === "number"),
  );

  if (arrayCandidates.length > 0) {
    arrayCandidates.forEach(([varName, varValue]) => {
      const { pointers, highlightedIndices } = arrayExpressionPointers(
        currentStep,
        varName,
      );

      visualizers.push({
        name: varName,
        type: "array",
        props: {
          data: varValue as number[],
          pointers,
          keepPointers: true,
          highlightedIndices,
        },
      });
    });
  }

  // 2. Hashmap Visualizers
  const objectCandidates = displayVars.filter(
    ([, v]) => v !== null && typeof v === "object" && !Array.isArray(v),
  );

  if (objectCandidates.length > 0) {
    objectCandidates.forEach(([varName, varValue]) => {
      const { pointers, highlightedKeys } = hashMapExpressionPointers(
        currentStep,
        varName,
      );

      visualizers.push({
        name: varName,
        type: "hashmap",
        props: {
          entries: Object.entries(
            varValue as Record<string, VariableValue>,
          ).map(([key, value]) => ({ key, value })),
          pointers,
          keepPointers: true,
          highlightedKeys,
        },
      });
    });
  }

  // 3. Tree Visualizer
  const expression = (currentStep.expression ?? "").toLowerCase();
  if (/(\b(root|left|right|parent|child|node|tree)\b)/.test(expression)) {
    const pointers = undefined;
    visualizers.push({
      name: displayVars[0]?.[0] ?? "tree",
      type: "tree",
      props: {
        rootKey: displayVars[0]?.[0] ?? "root",
        nodes: displayVars[0]?.[1],
        highlightNodes: [],
        pointers,
      },
    });
  }

  // 4. Graph Visualizer
  if (
    /(\b(graph|adj|neighbors|edges|vertex|vertices|node)\b)/.test(expression)
  ) {
    const pointers = undefined;
    visualizers.push({
      name: "graph",
      type: "graph",
      props: {
        nodes: [],
        edges: [],
        highlightedNodes: [],
        pointers,
      },
    });
  }

  // Fallback if no matching structure was inferred
  if (visualizers.length === 0) {
    visualizers.push({
      name: "unknown",
      type: "unknown",
      props: {
        message: "Unable to infer a visualizer for this trace step.",
      },
    });
  }

  return visualizers;
}

export function returnVisualizer(
  currentStep: TraceStep,
  arrayModes: Record<string, "cells" | "bars">,
): RenderedVisualizer[] {
  const visualizers: VisualizerConfig[] = getVisualizers(currentStep);

  return visualizers
    .map((visualizer): RenderedVisualizer | null => {
      switch (visualizer.type) {
        case "array":    
          return {
            name: visualizer.name,
            type: visualizer.type,
            visualization: React.createElement(
              ArrayVisualizer,
              {
                ...visualizer.props,
                mode: arrayModes[visualizer.name] ?? "cells",
              },
            ),
          };
        case "hashmap":
          return {
            name: visualizer.name,
            type: visualizer.type,
            visualization: React.createElement(
              HashTableVisualizer,
              {
                ...visualizer.props,
              }
            )
          }
        case "tree":
        case "graph":
        case "unknown":
        default:
          return null;
      }
    })
    .filter((v): v is RenderedVisualizer => v !== null);
}
