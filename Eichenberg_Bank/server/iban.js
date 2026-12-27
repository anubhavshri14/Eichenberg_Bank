// Synthetic IBAN construction and structural checks. No external bank directory lookup.
const lengths = {
  DE: 22,
  AT: 20,
  CH: 21,
  GB: 22,
  FR: 27,
  NL: 18,
  BE: 16,
  ES: 24,
  IT: 27,
  IE: 22,
  PT: 25,
  LU: 20,
  FI: 18,
  GR: 27,
};
const formats = {
  DE: /^DE\d{20}$/,
  AT: /^AT\d{18}$/,
  GB: /^GB\d{2}[A-Z]{4}\d{14}$/,
  CH: /^CH\d{7}[A-Z0-9]{12}$/,
};
export const compact = (v) => String(v).replace(/\s/g, "").toUpperCase();
function mod97(v) {
  let r = 0;
  for (const c of v) {
    const n = c >= "A" && c <= "Z" ? String(c.charCodeAt(0) - 55) : c;
    for (const d of n) r = (r * 10 + Number(d)) % 97;
  }
  return r;
}
export function validIban(v) {
  v = compact(v);
  return (
    /^[A-Z]{2}\d{2}[A-Z0-9]+$/.test(v) &&
    lengths[v.slice(0, 2)] === v.length &&
    (!formats[v.slice(0, 2)] || formats[v.slice(0, 2)].test(v)) &&
    mod97(v.slice(4) + v.slice(0, 4)) === 1
  );
}
export function makeIban(country, bban) {
  return (
    country + String(98 - mod97(bban + country + "00")).padStart(2, "0") + bban
  );
}
export function formatIban(v) {
  return compact(v)
    .match(/.{1,4}/g)
    .join(" ");
}
export const sepaCountries = [
  "DE",
  "AT",
  "CH",
  "GB",
  "FR",
  "NL",
  "BE",
  "ES",
  "IT",
  "IE",
  "PT",
  "LU",
  "FI",
  "GR",
];
