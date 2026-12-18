import { normalizeLabSlug } from "./filename";

export type Category = string | { value: string; parent?: string };

export function categoryPath(name: string, categories: Category[]) {
  const trail: string[] = [];
  while (name && !trail.includes(name)) {
    trail.unshift(name);
    const item = categories.find(item => typeof item !== "string" && item.value === name);
    name = typeof item === "object" ? item.parent ?? "" : "";
  }
  return trail.map(part => part.toLowerCase().replace(/[^a-z0-9]+/g, "-")).join("/");
}

// Mirror the published paths of entries imported with platform prefixes and IDs.
export function defaultSlug(filename: string, category: string) {
  const id = filename.replace(/\.mdx?$/i, "");
  if (category === "Baekjoon") {
    return /^(?:baekjoon-|백준-?)(\d+)(?:번)?$/.exec(id)?.[1] ?? id;
  }
  if (category === "Dreamhack") return id.replace(/^dreamhack-(?=.)/, "");
  if (category === "OverTheWire") {
    const bandit = /^(bandit|level-\d+(?:-level-\d+)?)-[a-f0-9]{10}$/.exec(id);
    if (bandit) return bandit[1] === "bandit" ? "bandit" : "bandit/" + bandit[1].replace("-level-", "-to-");
  }
  return id;
}

type LabPost = {
  category: string;
  urlSlug?: string;
  draft?: boolean;
};

export function labSlugs(filename: string, post: LabPost): string[] {
  const original = defaultSlug(filename, post.category);
  const custom = normalizeLabSlug(post.urlSlug ?? "");
  return custom && custom !== original ? [custom, original] : [original];
}

export function conflictingLabSlug(
  filename: string,
  post: LabPost,
  categories: Category[],
  others: Iterable<{ filename: string; post: LabPost }>,
): string | undefined {
  const taken = new Set<string>();
  for (const item of categories) {
    if (typeof item !== "string" && item.parent === post.category) {
      taken.add(item.value.toLowerCase().replace(/[^a-z0-9]+/g, "-"));
    }
  }
  for (const entry of others) {
    if (entry.filename === filename || entry.post.draft || entry.post.category !== post.category) continue;
    for (const slug of labSlugs(entry.filename, entry.post)) taken.add(slug);
  }
  return labSlugs(filename, post).find(slug => taken.has(slug));
}
