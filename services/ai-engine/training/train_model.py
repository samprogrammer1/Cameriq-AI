"""
Cameriq AI — Custom Vision Model Training Pipeline
Trains a proprietary model on your CCTV + hard-negative dataset and exports to ONNX.
"""
import argparse
from pathlib import Path


def train(data_yaml: str, base_model: str, epochs: int, imgsz: int, output_dir: str) -> None:
    try:
        from ultralytics import YOLO  # type: ignore
    except ImportError as exc:
        raise SystemExit(
            "Install training dependencies first: pip install -r training/requirements-train.txt"
        ) from exc

    model = YOLO(base_model)
    results = model.train(
        data=data_yaml,
        epochs=epochs,
        imgsz=imgsz,
        project=output_dir,
        name="cameriq_custom",
        patience=20,
        hsv_h=0.015,
        hsv_s=0.6,
        hsv_v=0.4,
        fliplr=0.5,
    )

    best_pt = Path(results.save_dir) / "weights" / "best.pt"
    if best_pt.exists():
        trained = YOLO(str(best_pt))
        onnx_path = trained.export(format="onnx", imgsz=imgsz, simplify=True)
        print(f"Exported production ONNX model: {onnx_path}")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Train custom Cameriq AI vision model")
    parser.add_argument("--data", default="training/configs/fire_smoke.yaml")
    parser.add_argument("--base-model", default="yolo11s.pt")
    parser.add_argument("--epochs", type=int, default=100)
    parser.add_argument("--imgsz", type=int, default=640)
    parser.add_argument("--output-dir", default="training/runs")
    args = parser.parse_args()
    train(args.data, args.base_model, args.epochs, args.imgsz, args.output_dir)
