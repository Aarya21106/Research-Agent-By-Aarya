/**
 * Safely converts any value to a renderable string.
 * Gemini may return objects where strings are expected —
 * this prevents "Objects are not valid as a React child" errors.
 */
export function safeStr(value: unknown): string {
  if (value == null) return "";
  if (typeof value === "string") return value;
  if (typeof value === "number" || typeof value === "boolean") return String(value);
  if (Array.isArray(value)) return value.map(safeStr).join(", ");
  if (typeof value === "object") {
    try {
      return JSON.stringify(value);
    } catch {
      return String(value);
    }
  }
  return String(value);
}
