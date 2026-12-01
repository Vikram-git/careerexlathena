import {
  getCountries,
  getCountryCallingCode,
  parsePhoneNumberFromString,
  type CountryCode,
} from "libphonenumber-js";

export type DialOption = {
  country: CountryCode;
  callingCode: string;
  label: string;
};

const PRIORITY: CountryCode[] = [
  "US",
  "IN",
  "GB",
  "CA",
  "AU",
  "IE",
  "PH",
  "MX",
  "ZA",
  "RO",
  "BG",
  "CZ",
  "CO",
];

export function dialOptions(): DialOption[] {
  const all = getCountries().map((country) => ({
    country,
    callingCode: getCountryCallingCode(country),
    label: `${country} (+${getCountryCallingCode(country)})`,
  }));
  const prioritySet = new Set(PRIORITY);
  const top = PRIORITY.map((c) => all.find((x) => x.country === c)!).filter(
    Boolean,
  );
  const rest = all
    .filter((x) => !prioritySet.has(x.country))
    .sort((a, b) => a.country.localeCompare(b.country));
  return [...top, ...rest];
}

export function toE164(
  country: string,
  national: string,
): { e164: string } | { error: string } {
  const parsed = parsePhoneNumberFromString(national, country as CountryCode);
  if (!parsed || !parsed.isValid()) {
    return { error: "Enter a valid mobile number" };
  }
  return { e164: parsed.format("E.164") };
}
