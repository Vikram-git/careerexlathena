"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  useTransition,
} from "react";
import { usePathname, useRouter } from "next/navigation";
import {
  filtersToSearchParams,
  searchJobs,
} from "@/lib/jobs/search";
import type { JobFilters, JobIndexItem } from "@/lib/jobs/types";
import { FilterFields, type Taxonomy } from "./FilterFields";
import { JobCard } from "./JobCard";
import { useSavedJobs } from "./useSavedJobs";
import styles from "./jobs.module.css";

type JobsSearchClientProps = {
  jobs: JobIndexItem[];
  taxonomy: Taxonomy;
  initialFilters: JobFilters;
  /** When true, renders as a section block (no page h1) on /careers. */
  embedded?: boolean;
};

function useCountUp(target: number, durationMs = 420) {
  const [value, setValue] = useState(target);
  useEffect(() => {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduce) {
      setValue(target);
      return;
    }
    const from = value;
    const start = performance.now();
    let raf = 0;
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / durationMs);
      const eased = 1 - (1 - t) ** 3;
      setValue(Math.round(from + (target - from) * eased));
      if (t < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
    // intentionally only when target changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [target, durationMs]);
  return value;
}

export function JobsSearchClient({
  jobs,
  taxonomy,
  initialFilters,
  embedded = false,
}: JobsSearchClientProps) {
  const router = useRouter();
  const pathname = usePathname();
  const [, startTransition] = useTransition();
  const [filters, setFilters] = useState<JobFilters>(initialFilters);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [searchPulse, setSearchPulse] = useState(false);
  const { toggle, isSaved } = useSavedJobs();

  const syncUrl = useCallback(
    (next: JobFilters) => {
      const sp = filtersToSearchParams(next);
      const qs = sp.toString();
      startTransition(() => {
        router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
      });
    },
    [pathname, router],
  );

  const update = useCallback(
    (patch: Partial<JobFilters>) => {
      setFilters((prev) => {
        const next = { ...prev, ...patch };
        syncUrl(next);
        return next;
      });
      setSearchPulse(true);
      window.setTimeout(() => setSearchPulse(false), 500);
    },
    [syncUrl],
  );

  const result = useMemo(() => searchJobs(jobs, filters), [jobs, filters]);
  const pageCount = Math.max(1, Math.ceil(result.total / result.pageSize));
  const animatedCount = useCountUp(result.total);
  const resultKey = useMemo(
    () =>
      [
        filters.q,
        filters.location,
        filters.country,
        filters.department,
        filters.employmentType,
        filters.workMode,
        filters.sort,
        filters.page,
      ].join("|"),
    [filters],
  );

  return (
    <div className={embedded ? styles.embedded : styles.page}>
      <div className={`exlc-reveal ${styles.heroBlock}`}>
        {embedded ? null : (
          <>
            <p className={styles.liveBadge} aria-hidden="true">
              <span className={styles.liveDot} />
              Live openings
            </p>
            <h1 className={styles.heading}>Open opportunities</h1>
          </>
        )}
        <p className={styles.sub}>
          <span className={styles.subFull}>
            Search ExlAthena roles across Kuala Lumpur, Chennai, and Mumbai.
            Filters sync to the URL — shareable and bookmarkable.
          </span>
          <span className={styles.subShort}>
            KL · Chennai · Mumbai — search and filter open roles.
          </span>
        </p>
      </div>

      <form
        className={`${styles.searchBar} ${searchPulse ? styles.searchBarPulse : ""} exlc-reveal exlc-reveal-delay-1`}
        onSubmit={(e) => {
          e.preventDefault();
          update({ page: 1 });
        }}
      >
        <div className={styles.searchSheen} aria-hidden="true" />
        <label className="exlc-sr-only" htmlFor="exlc-q">
          Keywords
        </label>
        <input
          id="exlc-q"
          className={styles.input}
          placeholder="Skill, title, or keyword"
          value={filters.q}
          onChange={(e) => update({ q: e.target.value, page: 1 })}
          enterKeyHint="search"
        />
        <label className="exlc-sr-only" htmlFor="exlc-loc-top">
          Location
        </label>
        <input
          id="exlc-loc-top"
          className={styles.input}
          placeholder="Location"
          value={filters.location}
          onChange={(e) => update({ location: e.target.value, page: 1 })}
        />
        <button type="submit" className={styles.searchBtn}>
          Search
        </button>
      </form>

      <div className={`${styles.toolbar} exlc-reveal exlc-reveal-delay-2`}>
        <p className={styles.count} aria-live="polite">
          <span className={styles.countNum}>{animatedCount}</span> job
          {result.total === 1 ? "" : "s"} found
        </p>
        <div className={styles.toolbarControls}>
          <button
            type="button"
            className={`${styles.ghostBtn} ${styles.mobileFiltersBtn}`}
            onClick={() => setSheetOpen(true)}
          >
            Filters
          </button>
          <label className={styles.sortLabel} htmlFor="exlc-sort">
            Sort
          </label>
          <select
            id="exlc-sort"
            className={`${styles.select} ${styles.sortSelect}`}
            value={filters.sort}
            onChange={(e) =>
              update({
                sort: e.target.value === "newest" ? "newest" : "relevance",
                page: 1,
              })
            }
          >
            <option value="relevance">Relevance</option>
            <option value="newest">Newest</option>
          </select>
        </div>
      </div>

      <div className={styles.layout}>
        <aside
          className={`${styles.filters} ${styles.desktopFilters} exlc-reveal exlc-reveal-delay-2`}
          aria-label="Filters"
        >
          <FilterFields
            filters={filters}
            taxonomy={taxonomy}
            onChange={update}
            onClear={() =>
              update({
                country: "",
                location: "",
                department: "",
                employmentType: "",
                workMode: "",
                posted: "",
                experienceMin: 0,
                experienceMax: 30,
                page: 1,
              })
            }
          />
        </aside>

        <div key={resultKey} className={styles.results}>
          {result.items.length === 0 ? (
            <p className={`${styles.empty} exlc-reveal`}>No jobs match these filters.</p>
          ) : (
            result.items.map((job, i) => (
              <div
                key={job.id}
                className="exlc-reveal"
                style={{ transitionDelay: `${Math.min(i, 8) * 0.05}s` }}
              >
                <JobCard
                  job={job}
                  saved={isSaved(job.slug)}
                  onToggleSave={() => toggle(job.slug)}
                />
              </div>
            ))
          )}

          {pageCount > 1 ? (
            <nav className={styles.pagination} aria-label="Pagination">
              {Array.from({ length: pageCount }, (_, i) => i + 1).map((p) => (
                <button
                  key={p}
                  type="button"
                  className={
                    p === filters.page
                      ? `${styles.pageBtn} ${styles.pageBtnActive}`
                      : styles.pageBtn
                  }
                  onClick={() => update({ page: p })}
                  aria-current={p === filters.page ? "page" : undefined}
                >
                  {p}
                </button>
              ))}
            </nav>
          ) : null}
        </div>
      </div>

      {sheetOpen ? (
        <div className={styles.sheetBackdrop} role="presentation">
          <button
            type="button"
            className="exlc-sr-only"
            onClick={() => setSheetOpen(false)}
          >
            Close filters
          </button>
          <div
            className={styles.sheet}
            role="dialog"
            aria-modal="true"
            aria-label="Filters"
            onClick={(e) => e.stopPropagation()}
          >
            <div className={styles.sheetHeader}>
              <div>
                <p className={styles.filterEyebrow}>Refine</p>
                <h2 className={styles.sheetTitle}>Filters</h2>
              </div>
              <button
                type="button"
                className={styles.ghostBtn}
                onClick={() => setSheetOpen(false)}
              >
                Done
              </button>
            </div>
            <FilterFields
              filters={filters}
              taxonomy={taxonomy}
              onChange={update}
              onClear={() =>
                update({
                  country: "",
                  location: "",
                  department: "",
                  employmentType: "",
                  workMode: "",
                  posted: "",
                  experienceMin: 0,
                  experienceMax: 30,
                  page: 1,
                })
              }
            />
          </div>
          <button
            type="button"
            aria-label="Dismiss filters"
            style={{
              position: "fixed",
              inset: 0,
              zIndex: 999,
              background: "transparent",
              border: 0,
            }}
            onClick={() => setSheetOpen(false)}
          />
        </div>
      ) : null}
    </div>
  );
}
