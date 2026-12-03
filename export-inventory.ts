/** Inventaris statis pada runner GitHub; tidak memanggil layanan terjemahan. */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { DICIONARIO } from "../../lib/i18n/dicionario";
import { NAV_CATALOG } from "../../lib/navigation/catalogo";
import { AREAS_DE_PRODUTO, varrerChavesDeI18n } from "../../tests/unit/helpers/chave-dinamica";

const english = JSON.parse(readFileSync("lib/i18n/traducoes/en.json", "utf8")) as Record<string, string>;
const scan = varrerChavesDeI18n(AREAS_DE_PRODUTO);
const keys = new Set([...Object.keys(DICIONARIO), ...Object.keys(english), ...scan.chaves.keys()]);
for (const item of NAV_CATALOG) {
  for (const field of ["label", "description", "section"] as const) {
    const value = (item as unknown as Record<string, unknown>)[field];
    if (typeof value === "string") keys.add(value);
  }
}
const sources = [...keys].sort();
if (sources.length < 10_000) throw new Error("Inventaris terlalu kecil; proses ditahan untuk diperiksa.");
mkdirSync("translation-report", { recursive: true });
writeFileSync("translation-report/sources.json", JSON.stringify(sources, null, 2) + "\n");
writeFileSync("translation-report/dynamic-sites.json", JSON.stringify(scan.naoResolvidos, null, 2) + "\n");
writeFileSync("translation-report/source-locations.json", JSON.stringify(Object.fromEntries(scan.chaves), null, 2) + "\n");
writeFileSync("translation-report/inventory.json", JSON.stringify({
  official_version: "1.132.0",
  official_commit: "9e217f0ee1b96bb4bbeb537aea0311e4a0883b07",
  known_source_strings: sources.length,
  dictionary_strings: Object.keys(DICIONARIO).length,
  unresolved_dynamic_sites: scan.naoResolvidos.length,
  source_sha256: createHash("sha256").update(JSON.stringify(sources)).digest("hex"),
  semantic_review: "pending",
  production_deployed: false,
}, null, 2) + "\n");
process.stdout.write(`Inventaris: ${sources.length} teks; ${scan.naoResolvidos.length} lokasi dinamis memerlukan tinjauan.\n`);
