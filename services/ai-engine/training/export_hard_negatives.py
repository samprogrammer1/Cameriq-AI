"""
Cameriq AI — Hard-Negative Exporter
Exports operator-marked FALSE_POSITIVE snapshots into training/datasets/hard_negatives/
with empty YOLO .txt label files for retraining.
"""
import argparse
import os
from pathlib import Path
import shutil
import httpx


def export_hard_negatives(api_base_url: str, super_admin_key: str, out_dir: str) -> int:
    images_dir = Path(out_dir) / "images"
    labels_dir = Path(out_dir) / "labels"
    images_dir.mkdir(parents=True, exist_ok=True)
    labels_dir.mkdir(parents=True, exist_ok=True)

    with httpx.Client(timeout=10.0) as client:
        resp = client.get(
            f"{api_base_url.rstrip('/')}/events/false-positives",
            headers={"x-super-admin-key": super_admin_key},
        )
        resp.raise_for_status()
        events = resp.json()

    exported = 0
    for evt in events:
        for snap in evt.get("snapshots", []):
            src = Path(snap["storageKeyRaw"])
            if not src.exists():
                continue
            dst_img = images_dir / src.name
            dst_lbl = labels_dir / f"{src.stem}.txt"
            shutil.copy2(src, dst_img)
            dst_lbl.write_text("", encoding="utf-8")  # Empty label = hard negative background
            exported += 1

    print(f"Exported {exported} hard-negative sample(s) to {out_dir}")
    return exported


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Export false positives for hard-negative training")
    parser.add_argument("--api-url", default=os.getenv("AI_API_BASE_URL", "http://localhost:4000/api/v1"))
    parser.add_argument("--key", default=os.getenv("SUPER_ADMIN_SECRET", "cameriq_super_admin_dev_key"))
    parser.add_argument("--out-dir", default="training/datasets/hard_negatives")
    args = parser.parse_args()
    export_hard_negatives(args.api_url, args.key, args.out_dir)
