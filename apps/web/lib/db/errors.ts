export function isUniqueViolation(error: unknown): boolean {
  if (typeof error !== "object" || error === null) return false;
  if ("code" in error && error.code === "23505") return true;
  if ("cause" in error) return isUniqueViolation(error.cause);
  return false;
}

export function uniqueViolationConstraint(error: unknown): string | null {
  if (typeof error !== "object" || error === null) return null;
  if ("constraint" in error && typeof error.constraint === "string") {
    return error.constraint;
  }
  if ("cause" in error) return uniqueViolationConstraint(error.cause);
  return null;
}
