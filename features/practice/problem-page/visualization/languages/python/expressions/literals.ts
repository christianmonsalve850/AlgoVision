export function decodeStringLiteral(expression: string): string | null {
  const quote = expression[0];
  if ((quote !== "'" && quote !== '"') || expression.at(-1) !== quote) {
    return null;
  }
  const escapes: Record<string, string> = {
    "0": "\0", a: "\x07", b: "\b", f: "\f", n: "\n", r: "\r",
    t: "\t", v: "\x0b", "\\": "\\", "'": "'", '"': '"',
  };
  let decoded = "";
  for (let index = 1; index < expression.length - 1; index += 1) {
    const character = expression[index];
    if (character !== "\\") decoded += character;
    else {
      index += 1;
      decoded += escapes[expression[index]] ?? expression[index];
    }
  }
  return decoded;
}

export function parseNumericLiteral(expression: string): number | null {
  if (!/^-?(?:\d+(?:\.\d*)?|\.\d+)$/.test(expression.trim())) return null;
  return Number(expression);
}
