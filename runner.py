"""Peralatan CI tanpa API terjemahan; penulisan hanya pada checkout runner GitHub."""
import collections
import hashlib
import json
import os
from pathlib import Path
import re
import shutil
import subprocess
import sys

BASE = "9e217f0ee1b96bb4bbeb537aea0311e4a0883b07"
TOKENS = re.compile(r"\{\{?(?:[A-Za-z_][A-Za-z0-9_]*|[0-9]+)\}?\}")


def no_duplicates(pairs):
    result = {}
    for key, value in pairs:
        if key in result:
            raise ValueError("Kunci JSON duplikat; katalog ditolak.")
        result[key] = value
    return result


def read_json(path):
    return json.loads(path.read_text(encoding="utf-8"), object_pairs_hook=no_duplicates)


def inspect_catalog(sources, catalog):
    if not isinstance(catalog, dict):
        raise ValueError("Katalog harus berupa objek JSON datar.")
    missing, invalid = [], []
    for source in sources:
        value = catalog.get(source)
        if not isinstance(value, str) or not value.strip():
            missing.append(source)
            continue
        edges = lambda text: (re.match(r"^\s*", text)[0], re.search(r"\s*$", text)[0])
        urls = lambda text: collections.Counter(re.findall(r"https?://[^\s<>\"']+", text))
        if (collections.Counter(TOKENS.findall(source)) != collections.Counter(TOKENS.findall(value))
                or edges(source) != edges(value) or urls(source) != urls(value)
                or collections.Counter(re.findall(r"</?[^>]+>", source))
                != collections.Counter(re.findall(r"</?[^>]+>", value))):
            invalid.append(source)
    return missing, invalid


def guard():
    if (os.environ.get("GITHUB_ACTIONS") != "true"
            or os.environ.get("RUNNER_ENVIRONMENT") != "github-hosted"
            or os.environ.get("GITHUB_REPOSITORY") != "dinajourney/deskcomm"
            or os.environ.get("GITHUB_ACTOR") != "dinajourney"):
        raise SystemExit("Ditolak: hanya runner GitHub-hosted, akun dinajourney, repository dinajourney/deskcomm.")
    workspace = Path(os.environ["GITHUB_WORKSPACE"]).resolve()
    product = Path.cwd().resolve()
    if product != workspace / "product" or product.is_relative_to(Path("/root/deskcomm-private")):
        raise SystemExit("Ditolak: direktori ini bukan checkout pengujian eksternal.")
    commit = subprocess.check_output(["git", "rev-parse", "HEAD"], text=True).strip()
    if commit != BASE:
        raise SystemExit("Commit produk berbeda dari v1.132.0 yang disetujui.")
    return workspace, product


def replace_once(root, name, old, new):
    path = root / name
    text = path.read_text(encoding="utf-8")
    if text.count(old) != 1:
        raise ValueError("Struktur sumber berbeda: " + name)
    path.write_text(text.replace(old, new, 1), encoding="utf-8")


def prepare(mode):
    workspace, root = guard()
    report = root / "translation-report"
    sources = read_json(report / "sources.json")
    catalog = read_json(workspace / "delivery/localization/id/id.json")
    missing, invalid = inspect_catalog(sources, catalog)
    identical = [key for key in sources if catalog.get(key) == key]
    coverage = {"known_source_strings": len(sources), "nonempty_catalog_entries": len(sources) - len(missing),
                "missing_entries": len(missing), "invalid_entries": len(invalid),
                "identical_to_portuguese_entries": len(identical),
                "mode": mode, "translation_api_used": False, "production_deployed": False,
                "catalog_complete_for_known_inventory": not missing and not invalid,
                "semantic_review": "pending", "browser_tests": "not_run"}
    (report / "coverage.json").write_text(json.dumps(coverage, indent=2) + "\n")
    (report / "translation-template.json").write_text(json.dumps(
        {key: catalog.get(key, "") for key in sources}, ensure_ascii=False, indent=2) + "\n")
    (report / "missing-keys.json").write_text(json.dumps(missing, ensure_ascii=False, indent=2) + "\n")
    (report / "invalid-keys.json").write_text(json.dumps(invalid, ensure_ascii=False, indent=2) + "\n")
    (report / "unchanged-source-keys.json").write_text(json.dumps(identical, ensure_ascii=False, indent=2) + "\n")
    print(json.dumps(coverage))
    with open(os.environ["GITHUB_STEP_SUMMARY"], "a", encoding="utf-8") as summary:
        summary.write(f"## Deskcomm Indonesia — {mode}\n\n"
                      f"Teks dikenal: **{len(sources)}**; belum diterjemahkan: **{len(missing)}**; "
                      f"format tidak valid: **{len(invalid)}**.\n\n"
                      "Mode inventory hanya membuat inventaris, bukan menerjemahkan atau membangun image. "
                      "Build hanya boleh berjalan dengan katalog lengkap. Review makna dan tampilan tetap diperlukan. "
                      "Tidak ada deployment produksi.\n")
    if mode == "inventory":
        return
    if mode != "build-and-test":
        raise ValueError("Mode tidak dikenal.")
    if missing or invalid:
        raise SystemExit("BUILD DITAHAN: lengkapi localization/id/id.json dari artifact inventaris terlebih dahulu.")

    assets = workspace / "delivery/localization/id"
    subprocess.run(["git", "apply", "--check", str(assets / "bootstrap.patch")], check=True)
    subprocess.run(["git", "apply", str(assets / "bootstrap.patch")], check=True)
    (root / "lib/i18n/traducoes/id.json").write_text(json.dumps(catalog, ensure_ascii=False, indent=2) + "\n")
    registry = root / "lib/i18n/registro.ts"
    text, count = re.subn(r'(codigo: "id",[\s\S]*?nivel: )"em_construcao"',
                          r'\1"completo"', registry.read_text(), count=1)
    if count != 1:
        raise ValueError("Registro locale Indonesia berbeda dari patch yang disetujui.")
    registry.write_text(text)
    replace_once(root, "lib/i18n/catalogos.ts", 'import type { Idioma } from "./idiomas";',
                 'import type { Idioma } from "./idiomas";\n\n'
                 '// JSON di luar inferensi bentuk besar TypeScript.\n'
                 '// eslint-disable-next-line @typescript-eslint/no-require-imports\n'
                 'const indonesia: Readonly<Record<string, string>> = require("./traducoes/id.json");')
    replace_once(root, "lib/i18n/catalogos.ts", '= {};', '= { id: indonesia };')
    replace_once(root, "lib/i18n/datas.ts", 'import { es, ptBR }', 'import { es, id, ptBR }')
    replace_once(root, "lib/i18n/datas.ts", '  "pt-BR": ptBR,', '  "pt-BR": ptBR,\n  id,')
    replace_once(root, "lib/i18n/idiomas.ts", '  return (IDIOMAS as readonly string[]).includes(bruto ?? "")',
                 '  if (/^id(?:-[a-z0-9]+)*$/i.test(bruto?.trim() ?? "")) return "id";\n'
                 '  return (IDIOMAS as readonly string[]).includes(bruto ?? "")')
    replace_once(root, "lib/followup/portabilidade.ts", '  es: z.locales.es,', '  es: z.locales.es,\n  id: z.locales.id,')
    replace_once(root, "lib/prospecting/idioma.ts", '  es: "espanhol",', '  es: "espanhol",\n  id: "Bahasa Indonesia",')
    replace_once(root, "lib/prospecting/provedor-scavio.ts", '  es: "en",', '  es: "en",\n  id: "di",')
    replace_once(root, "tests/unit/catalogo-de-idioma-tem-forma.test.ts", 'import { enUS, tr, zhCN }', 'import { enUS, id, tr, zhCN }')
    replace_once(root, "tests/unit/catalogo-de-idioma-tem-forma.test.ts", '{ "zh-CN": zhCN, en: enUS, tr };',
                 '{ "zh-CN": zhCN, en: enUS, tr, id };')
    replace_once(root, "tests/unit/i18n-telas-principais-tem-regua.test.ts", '.toEqual(["pt-BR", "es"]);',
                 '.toEqual(["pt-BR", "es", "id"]);')
    replace_once(root, "tests/unit/i18n-turco-em-construcao.test.ts", 'expect(IDIOMAS_COM_CATALOGO).toEqual([]);',
                 'expect(IDIOMAS_COM_CATALOGO).toEqual(["id"]);')
    replace_once(root, "experiments/indonesio/playwright.config.ts", 'trace: "retain-on-failure",', 'trace: "off",')
    changes = root / ".changes"
    changes.mkdir(exist_ok=True)
    (changes / "bahasa-indonesia-manual.md").write_text(
        "Ativa Bahasa Indonesia com catálogo revisado, locale de datas e preservação de português e espanhol.\n")
    output = workspace / "candidate-source"
    output.mkdir(exist_ok=True)
    subprocess.run(["git", "add", "-N", "lib/i18n", "tests/unit/indonesio-pronto.test.ts",
                    "experiments/indonesio", ".changes/bahasa-indonesia-manual.md"], check=True)
    patch = subprocess.check_output(["git", "diff", "--binary"])
    (output / "candidate.patch").write_bytes(patch)
    (output / "SHA256SUMS").write_text(hashlib.sha256(patch).hexdigest() + "  candidate.patch\n")
    shutil.copy2(report / "inventory.json", output / "inventory.json")


def test_env():
    _, root = guard()
    path = root / ".env.e2e"
    lines = path.read_text().splitlines()
    # Hanya environment pengujian yang baru dibuat pada runner.
    values = dict(line.split("=", 1) for line in lines if "=" in line and not line.startswith("#"))
    from urllib.parse import urlsplit
    host = urlsplit(values.get("NEXT_PUBLIC_SUPABASE_URL", "").strip('"')).hostname
    if host not in ("localhost", "127.0.0.1"):
        raise SystemExit("Ditolak: database pengujian harus loopback, bukan Supabase Cloud.")
    overrides = {"NEXT_PUBLIC_APP_URL": "http://127.0.0.1:3001",
                 "NEXT_PUBLIC_ADMIN_URL": "http://127.0.0.1:3001", "SENTRY_DSN": "off",
                 "UPSTASH_REDIS_REST_URL": "http://127.0.0.1:3998",
                 "UPSTASH_REDIS_REST_TOKEN": "e2e-placeholder-nao-e-segredo"}
    kept = [line for line in lines if line.split("=", 1)[0] not in overrides]
    path.write_text("\n".join(kept + [f"{k}={v}" for k, v in overrides.items()]) + "\n")
    path.chmod(0o600)
    shutil.copy2(path, root / ".env.local")


def main():
    command = sys.argv[1]
    if command == "prepare":
        prepare(sys.argv[2])
    elif command == "guard":
        guard()
    elif command == "test-env":
        test_env()
    else:
        raise SystemExit("Perintah tidak dikenal.")


if __name__ == "__main__":
    main()
