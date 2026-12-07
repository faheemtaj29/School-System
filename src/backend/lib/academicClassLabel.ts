export function formatAcademicClassLabel(classInfo: unknown): string {
  if (!classInfo || typeof classInfo !== "object") return "Unknown class";
  const { name, section } = classInfo as { name?: unknown; section?: unknown };
  if (typeof name !== "string" || !name.trim()) return "Unknown class";
  return `${name}${typeof section === "string" && section ? `-${section}` : ""}`;
}
