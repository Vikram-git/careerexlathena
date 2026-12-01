"use client";

import type { JobFilters } from "@/lib/jobs/types";
import styles from "./jobs.module.css";

export type Taxonomy = {
  departments: string[];
  employmentTypes: Array<{ id: string; label: string }>;
  workModes: Array<{ id: string; label: string }>;
  regions: Array<{
    id: string;
    label: string;
    countries: Array<{ code: string; name: string }>;
  }>;
};

type FilterFieldsProps = {
  filters: JobFilters;
  taxonomy: Taxonomy;
  onChange: (patch: Partial<JobFilters>) => void;
  onClear?: () => void;
};

function hasActiveFilters(filters: JobFilters) {
  return Boolean(
    filters.country ||
      filters.location ||
      filters.department ||
      filters.employmentType ||
      filters.workMode ||
      filters.posted ||
      filters.experienceMin > 0 ||
      filters.experienceMax < 30,
  );
}

export function FilterFields({
  filters,
  taxonomy,
  onChange,
  onClear,
}: FilterFieldsProps) {
  const countries = taxonomy.regions.flatMap((r) => r.countries);
  const active = hasActiveFilters(filters);

  return (
    <div className={styles.filterPanel}>
      <div className={styles.filterPanelHead}>
        <div>
          <p className={styles.filterEyebrow}>Refine</p>
          <h2 className={styles.filtersTitle}>Filters</h2>
        </div>
        {onClear && active ? (
          <button type="button" className={styles.filterClear} onClick={onClear}>
            Clear all
          </button>
        ) : null}
      </div>

      <div className={styles.filterGroup}>
        <span className={styles.filterLabel}>Experience</span>
        <div className={styles.rangeRow}>
          <span className={styles.rangeValue}>{filters.experienceMin} yrs</span>
          <span className={styles.rangeValue}>{filters.experienceMax} yrs</span>
        </div>
        <div className={styles.rangeStack}>
          <label className="exlc-sr-only" htmlFor="exlc-exp-min">
            Minimum experience
          </label>
          <input
            id="exlc-exp-min"
            className={styles.rangeInput}
            type="range"
            min={0}
            max={30}
            value={filters.experienceMin}
            onChange={(e) =>
              onChange({
                experienceMin: Math.min(Number(e.target.value), filters.experienceMax),
                page: 1,
              })
            }
          />
          <label className="exlc-sr-only" htmlFor="exlc-exp-max">
            Maximum experience
          </label>
          <input
            id="exlc-exp-max"
            className={styles.rangeInput}
            type="range"
            min={0}
            max={30}
            value={filters.experienceMax}
            onChange={(e) =>
              onChange({
                experienceMax: Math.max(Number(e.target.value), filters.experienceMin),
                page: 1,
              })
            }
          />
        </div>
      </div>

      <div className={styles.filterDivider} />

      <div className={styles.filterGroup}>
        <label className={styles.filterLabel} htmlFor="exlc-filter-country">
          Country
        </label>
        <select
          id="exlc-filter-country"
          className={styles.filterSelect}
          value={filters.country}
          onChange={(e) => onChange({ country: e.target.value, page: 1 })}
        >
          <option value="">All countries</option>
          {countries.map((c) => (
            <option key={c.code} value={c.code}>
              {c.name}
            </option>
          ))}
        </select>
      </div>

      <div className={styles.filterGroup}>
        <label className={styles.filterLabel} htmlFor="exlc-filter-location">
          Location
        </label>
        <input
          id="exlc-filter-location"
          className={styles.filterInput}
          value={filters.location}
          placeholder="City or region"
          onChange={(e) => onChange({ location: e.target.value, page: 1 })}
        />
      </div>

      <div className={styles.filterGroup}>
        <label className={styles.filterLabel} htmlFor="exlc-filter-dept">
          Department
        </label>
        <select
          id="exlc-filter-dept"
          className={styles.filterSelect}
          value={filters.department}
          onChange={(e) => onChange({ department: e.target.value, page: 1 })}
        >
          <option value="">All departments</option>
          {taxonomy.departments.map((d) => (
            <option key={d} value={d}>
              {d}
            </option>
          ))}
        </select>
      </div>

      <div className={styles.filterDivider} />

      <div className={styles.filterGroup}>
        <span className={styles.filterLabel}>Employment type</span>
        <div className={styles.chipRow} role="group" aria-label="Employment type">
          <button
            type="button"
            className={
              !filters.employmentType
                ? `${styles.filterChip} ${styles.filterChipActive}`
                : styles.filterChip
            }
            onClick={() => onChange({ employmentType: "", page: 1 })}
          >
            All
          </button>
          {taxonomy.employmentTypes.map((t) => (
            <button
              key={t.id}
              type="button"
              className={
                filters.employmentType === t.id
                  ? `${styles.filterChip} ${styles.filterChipActive}`
                  : styles.filterChip
              }
              aria-pressed={filters.employmentType === t.id}
              onClick={() =>
                onChange({
                  employmentType: filters.employmentType === t.id ? "" : t.id,
                  page: 1,
                })
              }
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      <div className={styles.filterGroup}>
        <span className={styles.filterLabel}>Work mode</span>
        <div className={styles.chipRow} role="group" aria-label="Work mode">
          <button
            type="button"
            className={
              !filters.workMode
                ? `${styles.filterChip} ${styles.filterChipActive}`
                : styles.filterChip
            }
            onClick={() => onChange({ workMode: "", page: 1 })}
          >
            All
          </button>
          {taxonomy.workModes.map((m) => (
            <button
              key={m.id}
              type="button"
              className={
                filters.workMode === m.id
                  ? `${styles.filterChip} ${styles.filterChipActive}`
                  : styles.filterChip
              }
              aria-pressed={filters.workMode === m.id}
              onClick={() =>
                onChange({
                  workMode: filters.workMode === m.id ? "" : m.id,
                  page: 1,
                })
              }
            >
              {m.label}
            </button>
          ))}
        </div>
      </div>

      <div className={styles.filterGroup}>
        <span className={styles.filterLabel}>Posted</span>
        <div className={styles.chipRow} role="group" aria-label="Posted date">
          {(
            [
              { id: "", label: "Any time" },
              { id: "24h", label: "24h" },
              { id: "7d", label: "7 days" },
              { id: "30d", label: "30 days" },
            ] as const
          ).map((p) => (
            <button
              key={p.id || "any"}
              type="button"
              className={
                filters.posted === p.id
                  ? `${styles.filterChip} ${styles.filterChipActive}`
                  : styles.filterChip
              }
              aria-pressed={filters.posted === p.id}
              onClick={() =>
                onChange({
                  posted: p.id as JobFilters["posted"],
                  page: 1,
                })
              }
            >
              {p.label}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
