const PAIRS: Record<string, string> = { "(": ")", "[": "]", "{": "}" };

export function readDelimited(
  expression: string,
  start: number,
): { content: string; end: number } | null {
  const closing = PAIRS[expression[start]];
  if (!closing) return null;
  const stack = [closing];
  let quote: "'" | '"' | null = null;
  let escaped = false;

  for (let index = start + 1; index < expression.length; index += 1) {
    const character = expression[index];
    if (quote) {
      if (escaped) escaped = false;
      else if (character === "\\") escaped = true;
      else if (character === quote) quote = null;
      continue;
    }
    if (character === "'" || character === '"') quote = character;
    else if (PAIRS[character]) stack.push(PAIRS[character]);
    else if (character === stack[stack.length - 1]) {
      stack.pop();
      if (stack.length === 0) {
        return { content: expression.slice(start + 1, index), end: index + 1 };
      }
    }
  }
  return null;
}

export function splitArguments(expression: string): string[] {
  const parts: string[] = [];
  const stack: string[] = [];
  let quote: "'" | '"' | null = null;
  let escaped = false;
  let start = 0;

  for (let index = 0; index < expression.length; index += 1) {
    const character = expression[index];
    if (quote) {
      if (escaped) escaped = false;
      else if (character === "\\") escaped = true;
      else if (character === quote) quote = null;
      continue;
    }
    if (character === "'" || character === '"') quote = character;
    else if (PAIRS[character]) stack.push(PAIRS[character]);
    else if (character === stack[stack.length - 1]) stack.pop();
    else if (character === "," && stack.length === 0) {
      parts.push(expression.slice(start, index).trim());
      start = index + 1;
    }
  }
  const last = expression.slice(start).trim();
  if (last) parts.push(last);
  return parts;
}

function findTopLevel(expression: string, target: string): number {
  const stack: string[] = [];
  let quote: "'" | '"' | null = null;
  let escaped = false;
  for (let index = 0; index < expression.length; index += 1) {
    const character = expression[index];
    if (quote) {
      if (escaped) escaped = false;
      else if (character === "\\") escaped = true;
      else if (character === quote) quote = null;
      continue;
    }
    if (character === "'" || character === '"') quote = character;
    else if (PAIRS[character]) stack.push(PAIRS[character]);
    else if (character === stack[stack.length - 1]) stack.pop();
    else if (character === target && stack.length === 0) {
      if (target !== "=" || (expression[index - 1] !== "=" && expression[index + 1] !== "=")) {
        return index;
      }
    }
  }
  return -1;
}

export const findTopLevelAssignment = (expression: string) =>
  findTopLevel(expression, "=");
export const findTopLevelColon = (expression: string) =>
  findTopLevel(expression, ":");
