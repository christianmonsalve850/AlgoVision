import type { AccessOperation } from "../../../access-events/types";

export function inferAccessOperation(
  expression: string,
  accessStart: number,
  accessEnd: number,
): AccessOperation {
  const before = expression.slice(0, accessStart);
  const after = expression.slice(accessEnd);
  if (/\bdel\s+$/.test(before)) return "delete";
  if (/^\s*=\s*(?!=)/.test(after)) return "write";
  if (/\bin\s+$/.test(before)) return "contains";
  return "read";
}
