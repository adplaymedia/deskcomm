import { describe, expect, it } from "vitest";

import { nomeEmIndonesio, textoEmIndonesio } from "@/tests/helpers/nome-em-indonesio";

describe("nomes de interface nas fixtures indonésias", () => {
  it("traduz o nome exato sem aceitar um botão com outra ação", () => {
    const nome = nomeEmIndonesio(/^Salvar$/);
    expect(nome.test("Simpan")).toBe(true);
    expect(nome.test("Simpan e publicar")).toBe(false);
    expect(nome.test("Salvar")).toBe(false);
  });

  it("traduz uma contagem e preserva o dado inserido", () => {
    expect(textoEmIndonesio("3 passadas")).toBe("3 kali");
    expect(textoEmIndonesio("3")).toBe("3");
    expect(textoEmIndonesio("Nome da saída 1")).toBe("Nama keluaran 1");
    expect(textoEmIndonesio("Responsável: Maria Silva")).toBe("Penanggung jawab: Maria Silva");
    expect(textoEmIndonesio("ERP do cliente 123")).toBe("ERP do cliente 123");
  });
});
