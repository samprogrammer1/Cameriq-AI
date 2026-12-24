"""
Cameriq AI — Model Evaluation & False-Positive Gatekeeper
Evaluates a trained model against positive (real incidents) and hard-negative
(night bulbs, headlights, glare) datasets before promoting to production.
"""
import argparse
from pathlib import Path
from pydantic import BaseModel


class EvaluationReport(BaseModel):
    total_positives: int
    true_positives: int
    total_negatives: int
    false_positives: int
    precision: float
    recall: float
    false_positive_rate: float
    passed_production_gate: bool


def evaluate_counts(tp: int, total_pos: int, fp: int, total_neg: int, max_fpr: float = 0.01) -> EvaluationReport:
    precision = tp / (tp + fp) if (tp + fp) > 0 else 0.0
    recall = tp / total_pos if total_pos > 0 else 0.0
    fpr = fp / total_neg if total_neg > 0 else 0.0
    passed = recall >= 0.90 and fpr <= max_fpr
    return EvaluationReport(
        total_positives=total_pos,
        true_positives=tp,
        total_negatives=total_neg,
        false_positives=fp,
        precision=round(precision, 4),
        recall=round(recall, 4),
        false_positive_rate=round(fpr, 4),
        passed_production_gate=passed,
    )


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Evaluate model precision, recall, and FPR")
    parser.add_argument("--weights", required=True)
    parser.add_argument("--pos-dir", required=True)
    parser.add_argument("--neg-dir", required=True)
    parser.add_argument("--conf", type=float, default=0.5)
    args = parser.parse_args()

    from ultralytics import YOLO  # type: ignore

    model = YOLO(args.weights)
    pos_files = list(Path(args.pos_dir).glob("*.jpg")) + list(Path(args.pos_dir).glob("*.png"))
    neg_files = list(Path(args.neg_dir).glob("*.jpg")) + list(Path(args.neg_dir).glob("*.png"))

    tp = sum(1 for p in pos_files if len(model.predict(str(p), conf=args.conf, verbose=False)[0].boxes) > 0)
    fp = sum(1 for n in neg_files if len(model.predict(str(n), conf=args.conf, verbose=False)[0].boxes) > 0)

    report = evaluate_counts(tp, len(pos_files), fp, len(neg_files))
    print(report.model_dump_json(indent=2))
