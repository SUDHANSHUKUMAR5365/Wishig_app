"""Convert Chromium-rendered transparent preview captures into WebP assets."""
from pathlib import Path
import sys
from PIL import Image

source = Path(sys.argv[1]) if len(sys.argv) > 1 else Path("docs/reviews/font-audit/preview-png")
destination = Path(sys.argv[2]) if len(sys.argv) > 2 else Path("frontend/public/font-previews")
destination.mkdir(parents=True, exist_ok=True)
count = 0
for png in sorted(source.glob("*.png")):
    with Image.open(png) as image:
        image.convert("RGBA").save(destination / f"{png.stem}.webp", "WEBP", quality=88, method=6)
    count += 1
print(f"Converted {count} real-font previews to {destination}")
