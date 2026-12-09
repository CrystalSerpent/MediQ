"""Ekspor semua layar MediQ ke SVG berlapis untuk Figma.

Cara pakai (dari folder mediq/):
    npm run build
    npx vite preview --port 4173      (biarkan berjalan di terminal lain)
    python tools/figma-export/run.py

Hasil: ../design/figma-svg/*.svg
"""
import html
import json
import os
import re
import shutil
import subprocess
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
MEDIQ = os.path.dirname(os.path.dirname(HERE))
OUT = os.path.join(os.path.dirname(MEDIQ), "design", "figma-svg")
DIST = os.path.join(MEDIQ, "dist", "_export")
EDGE = next(p for p in [r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe",
                        r"C:\Program Files\Microsoft\Edge\Application\msedge.exe"] if os.path.exists(p))

os.makedirs(DIST, exist_ok=True)
for f in ("export.html", "dom2svg.js"):
    shutil.copy(os.path.join(HERE, f), os.path.join(DIST, f))

dump = os.path.join(DIST, "dump.html")
with open(dump, "wb") as fh:
    subprocess.run([EDGE, "--headless", "--disable-gpu", "--window-size=1500,1000",
                    "--virtual-time-budget=60000", "--dump-dom", "http://localhost:4173/_export/export.html"],
                   stdout=fh, stderr=subprocess.DEVNULL, timeout=300)
dom = open(dump, encoding="utf-8").read()
m = re.search(r'<textarea id="hasil">(.*?)</textarea>', dom, re.S)
if not m or not m.group(1).strip():
    sys.exit("Ekspor gagal: tidak ada hasil. Pastikan vite preview berjalan di port 4173.")
results = json.loads(html.unescape(m.group(1)))

os.makedirs(OUT, exist_ok=True)
for name, svg in results.items():
    if svg.startswith("ERROR"):
        print("GAGAL", name, svg[:300])
        continue
    path = os.path.join(OUT, name + ".svg")
    with open(path, "w", encoding="utf-8") as fh:
        fh.write(svg)
    print(f"{name}.svg  {len(svg)//1024} KB  teks={svg.count('<text')}  kotak={svg.count('<rect')}  gambar={svg.count('<image')}")
shutil.rmtree(DIST, ignore_errors=True)
