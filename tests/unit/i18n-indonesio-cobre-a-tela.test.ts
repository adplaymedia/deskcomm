import { readFileSync } from "node:fs";

import { describe, expect, it } from "vitest";

import { DICIONARIO, traduzir } from "@/lib/i18n/dicionario";
import { IDIOMA_PADRAO } from "@/lib/i18n/idiomas";
import { NAV_CATALOG } from "@/lib/navigation/catalogo";

import { AREAS_DE_PRODUTO, varrerChavesDeI18n } from "./helpers/chave-dinamica";

const catalogo = JSON.parse(readFileSync("lib/i18n/traducoes/id.json", "utf8")) as Record<
  string,
  string
>;
const ingles = JSON.parse(readFileSync("lib/i18n/traducoes/en.json", "utf8")) as Record<
  string,
  string
>;

describe("Bahasa Indonesia na interface inteira", () => {
  it("é o idioma padrão e traduz as telas principais", () => {
    expect(IDIOMA_PADRAO).toBe("id");
    expect(traduzir("Salvar", "id")).toBe("Simpan");
    expect(traduzir("Cancelar", "id")).toBe("Batal");
  });

  it("cobre o dicionário, o catálogo de referência, as chamadas e o menu", () => {
    const varredura = varrerChavesDeI18n(AREAS_DE_PRODUTO);
    const chaves = new Set([
      ...Object.keys(DICIONARIO),
      ...Object.keys(ingles),
      ...varredura.chaves.keys(),
    ]);
    for (const item of NAV_CATALOG) {
      for (const campo of ["label", "description", "section"] as const) {
        const valor = (item as unknown as Record<string, unknown>)[campo];
        if (typeof valor === "string") chaves.add(valor);
      }
    }
    expect(chaves.size).toBeGreaterThan(10_000);
    expect([...chaves].filter((chave) => !catalogo[chave]?.trim())).toEqual([]);
  });

  it("usa kamu em vez de Anda", () => {
    expect(Object.entries(catalogo).filter(([, texto]) => /\bAnda\b/.test(texto))).toEqual([]);
  });
});
