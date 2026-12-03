"""Hanya dipanggil setelah pemeriksaan dan browser QA selesai pada runner."""
import hashlib
import json
import os
from pathlib import Path
import subprocess

from runner import BASE, guard

workspace, root = guard()
catalog = root / "lib/i18n/traducoes/id.json"
images = {}
for name in ("deskcomm-id-app:1.132.0", "deskcomm-id-worker:1.132.0"):
    data = json.loads(subprocess.check_output(["docker", "image", "inspect", name], text=True))[0]
    images[name] = {"id": data["Id"], "size_bytes": data["Size"], "architecture": data["Architecture"]}
manifest = {"official_version": "1.132.0", "official_commit": BASE,
            "catalog_sha256": hashlib.sha256(catalog.read_bytes()).hexdigest(),
            "catalog_entries": len(json.loads(catalog.read_text())), "images": images,
            "workflow_commit": os.environ["GITHUB_SHA"],
            "workflow_run": f"https://github.com/{os.environ['GITHUB_REPOSITORY']}/actions/runs/{os.environ['GITHUB_RUN_ID']}",
            "automated_checks": "passed", "visual_review": "pending",
            "dynamic_text_review": "pending", "production_deployed": False,
            "production_approval": "required", "translation_api_used": False,
            "limitations": ["Tidak menguji WhatsApp produksi atau pairing WAHA.",
                            "Tidak memanggil AI berbayar.",
                            "Tidak mengakses database atau konfigurasi produksi.",
                            "Cakupan inventaris statis tidak membuktikan semua teks dinamis telah diterjemahkan."]}
(workspace / "tested-candidate/manifest.json").write_text(json.dumps(manifest, indent=2) + "\n")
