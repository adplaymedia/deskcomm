// @vitest-environment node
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import { describe, expect, it } from "vitest";

const instalador = readFileSync("hostgator-setup-kit/install.sh", "utf8");
const normalizacao = instalador.match(/case "\$\{APP_LOCALE:-\}" in[\s\S]*?\besac/)?.[0];

describe("Bahasa Indonesia na instalação", () => {
  it.each(["id", "3", "", "pt-BR", "1", "es", "2"])("aceita a escolha %j", (escolha) => {
    const resultado = spawnSync(
      "bash",
      ["-c", 'INSTALL_SH_LIB=1 source "$KIT/install.sh"; v_locale "$ESCOLHA"'],
      {
        env: { ...process.env, KIT: resolve("hostgator-setup-kit"), ESCOLHA: escolha },
        encoding: "utf8",
      },
    );
    expect(resultado.status, resultado.stderr).toBe(0);
  });

  it.each([
    ["id", "id"],
    ["3", "id"],
    ["", "id"],
    ["1", "pt-BR"],
    ["pt-BR", "pt-BR"],
    ["2", "es"],
    ["es", "es"],
  ])("grava %s como %s", (escolha, esperado) => {
    expect(normalizacao).toBeTruthy();
    const resultado = spawnSync("bash", ["-c", `${normalizacao}\nprintf '%s' "$APP_LOCALE"`], {
      env: { ...process.env, APP_LOCALE: escolha },
      encoding: "utf8",
    });
    expect(resultado.status, resultado.stderr).toBe(0);
    expect(resultado.stdout).toBe(esperado);
  });

  it("oferece Bahasa Indonesia como escolha padrão", () => {
    const campo = instalador.match(/"APP_LOCALE\|([^"\n]+)"/)?.[1]?.split("|");
    expect(campo?.[0]).toContain("3) Bahasa Indonesia");
    expect(campo?.[1]).toBe("3");
  });
});
