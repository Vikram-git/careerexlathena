import Fuse from "fuse.js";
import type { JobFilters, JobIndexItem, JobSort } from "./types";

const PAGE_SIZE = 10;

export function parseJobFilters(
  params: URLSearchParams | Record<string, string | string[] | undefined>,
): JobFilters {
  const get = (key: string): string => {
    if (params instanceof URLSearchParams) {
      return params.get(key) ?? "";
    }
    const v = params[key];
    return Array.isArray(v) ? (v[0] ?? "") : (v ?? "");
  };

  const experienceMin = Number(get("experienceMin") || "0");
  const experienceMax = Number(get("experienceMax") || "30");
  const postedRaw = get("posted");
  const posted =
    postedRaw === "24h" || postedRaw === "7d" || postedRaw === "30d"
      ? postedRaw
      : "";
  const sortRaw = get("sort");
  const sort: JobSort = sortRaw === "newest" ? "newest" : "relevance";
  const page = Math.max(1, Number(get("page") || "1") || 1);

  return {
    q: get("q").trim(),
    location: get("location").trim(),
    country: (get("country") || "").toUpperCase(),
    department: get("department"),
    employmentType: get("employmentType"),
    workMode: get("workMode"),
    experienceMin: Number.isFinite(experienceMin) ? experienceMin : 0,
    experienceMax: Number.isFinite(experienceMax) ? experienceMax : 30,
    posted,
    sort,
    page,
  };
}

export function filtersToSearchParams(filters: JobFilters): URLSearchParams {
  const sp = new URLSearchParams();
  if (filters.q) sp.set("q", filters.q);
  if (filters.location) sp.set("location", filters.location);
  if (filters.country) sp.set("country", filters.country);
  if (filters.department) sp.set("department", filters.department);
  if (filters.employmentType) sp.set("employmentType", filters.employmentType);
  if (filters.workMode) sp.set("workMode", filters.workMode);
  if (filters.experienceMin > 0) sp.set("experienceMin", String(filters.experienceMin));
  if (filters.experienceMax < 30) sp.set("experienceMax", String(filters.experienceMax));
  if (filters.posted) sp.set("posted", filters.posted);
  if (filters.sort !== "relevance") sp.set("sort", filters.sort);
  if (filters.page > 1) sp.set("page", String(filters.page));
  return sp;
}

function postedCutoff(posted: JobFilters["posted"]): number | null {
  if (!posted) return null;
  const now = Date.now();
  if (posted === "24h") return now - 24 * 60 * 60 * 1000;
  if (posted === "7d") return now - 7 * 24 * 60 * 60 * 1000;
  return now - 30 * 24 * 60 * 60 * 1000;
}

export function filterJobs(
  jobs: JobIndexItem[],
  filters: JobFilters,
): JobIndexItem[] {
  let list = jobs.filter((j) => j.status === "open");

  if (filters.country) {
    list = list.filter((j) => j.countryCode === filters.country);
  }
  if (filters.department) {
    list = list.filter((j) => j.department === filters.department);
  }
  if (filters.employmentType) {
    list = list.filter((j) => j.employmentType === filters.employmentType);
  }
  if (filters.workMode) {
    list = list.filter((j) => j.workMode === filters.workMode);
  }
  if (filters.location) {
    const loc = filters.location.toLowerCase();
    list = list.filter(
      (j) =>
        j.location.toLowerCase().includes(loc) ||
        j.country.toLowerCase().includes(loc),
    );
  }

  list = list.filter(
    (j) =>
      j.experienceMaxYears >= filters.experienceMin &&
      j.experienceMinYears <= filters.experienceMax,
  );

  const cutoff = postedCutoff(filters.posted);
  if (cutoff !== null) {
    list = list.filter((j) => Date.parse(j.postedAt) >= cutoff);
  }

  return list;
}

export function searchJobs(
  jobs: JobIndexItem[],
  filters: JobFilters,
): { items: JobIndexItem[]; total: number; pageSize: number } {
  const filtered = filterJobs(jobs, filters);

  let ranked = filtered;
  if (filters.q) {
    const fuse = new Fuse(filtered, {
      keys: [
        { name: "title", weight: 0.4 },
        { name: "skills", weight: 0.25 },
        { name: "department", weight: 0.15 },
        { name: "location", weight: 0.1 },
        { name: "country", weight: 0.1 },
      ],
      threshold: 0.45,
      ignoreLocation: true,
      useExtendedSearch: false,
    });
    // Tokenize so multi-word queries match across title + skills
    const tokens = filters.q.split(/\s+/).filter(Boolean);
    if (tokens.length <= 1) {
      ranked = fuse.search(filters.q).map((r) => r.item);
    } else {
      const score = new Map<string, { job: JobIndexItem; hits: number }>();
      for (const token of tokens) {
        for (const hit of fuse.search(token)) {
          const prev = score.get(hit.item.id);
          if (prev) prev.hits += 1;
          else score.set(hit.item.id, { job: hit.item, hits: 1 });
        }
      }
      ranked = [...score.values()]
        .sort((a, b) => b.hits - a.hits)
        .map((x) => x.job);
    }
  }

  if (filters.sort === "newest" || !filters.q) {
    ranked = [...ranked].sort(
      (a, b) => Date.parse(b.postedAt) - Date.parse(a.postedAt),
    );
  }

  const total = ranked.length;
  const start = (filters.page - 1) * PAGE_SIZE;
  const items = ranked.slice(start, start + PAGE_SIZE);
  return { items, total, pageSize: PAGE_SIZE };
}

export function formatPostedAgo(iso: string, now = Date.now()): string {
  const diff = Math.max(0, now - Date.parse(iso));
  const hours = Math.floor(diff / (60 * 60 * 1000));
  if (hours < 1) return "Just now";
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days === 1) return "1 day ago";
  if (days < 30) return `${days} days ago`;
  const months = Math.floor(days / 30);
  return months === 1 ? "1 month ago" : `${months} months ago`;
}

export function formatExperience(min: number, max: number): string {
  if (min === 0 && max <= 1) return "Fresher / 0–1 yrs";
  return `${min}–${max} yrs`;
}
