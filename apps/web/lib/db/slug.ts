export function slugifyOrganizationName(name: string): string {
  const slug = name
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
  return slug === "" ? "organization" : slug;
}

export function organizationSlug(name: string, id: string): string {
  return `${slugifyOrganizationName(name)}-${id.slice(-6)}`;
}
