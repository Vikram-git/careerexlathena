import careers from "@/content/careers.json";

export type CareersContent = typeof careers;

export function getCareersContent(): CareersContent {
  return careers;
}

export function allCountries() {
  return careers.opportunities.regions.flatMap((r) =>
    r.countries.map((c) => ({ ...c, regionId: r.id, regionLabel: r.label })),
  );
}
