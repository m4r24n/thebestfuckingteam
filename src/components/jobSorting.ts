export type JobSort = "default" | "published" | "relevance" | "company_size";

export type JobSortMetadata = {
  created_at: string;
  applied_at: string | null;
  published_on: string | null;
  relevance: number | null;
  company_employees: number | null;
};

export const relevanceLabels: Record<number, string> = {
  3: "Sehr passend",
  2: "Passend mit Einschränkung",
  1: "Niedrige Priorität",
};

function descending<T extends string | number>(a: T | null | undefined, b: T | null | undefined): number {
  if (a == null) return b == null ? 0 : 1;
  if (b == null) return -1;
  return a === b ? 0 : a > b ? -1 : 1;
}

export function sortJobs<T extends JobSortMetadata>(jobs: T[], sort: JobSort, applied: boolean): T[] {
  return [...jobs].sort((a, b) => {
    const standard = () => (applied ? descending(a.applied_at, b.applied_at) : 0) ||
      descending(a.created_at, b.created_at);
    if (sort === "published") return descending(a.published_on, b.published_on) || standard();
    if (sort === "relevance") return descending(a.relevance, b.relevance) || descending(a.published_on, b.published_on) || standard();
    if (sort === "company_size") return descending(a.company_employees, b.company_employees) || descending(a.published_on, b.published_on) || standard();
    return standard();
  });
}

export function isJobSort(value: string | null): value is JobSort {
  return value === "default" || value === "published" || value === "relevance" || value === "company_size";
}
