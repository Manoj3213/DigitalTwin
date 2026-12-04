"""
Evaluation script for trained MobileNetV3 soil classifier.
Computes real Accuracy, Precision, Recall, F1-score, and Confusion Matrix on held-out test split.
"""

import argparse
import json
from pathlib import Path
import torch
from sklearn.metrics import accuracy_score, classification_report, confusion_matrix
from torch.utils.data import DataLoader
from torchvision import datasets, transforms
from train_soil_classifier import create_mobilenet_v3


def evaluate(data_dir: Path, checkpoint_path: Path, output_path: Path):
    device = torch.device("cuda" if torch.cuda.is_available() else "cpu")
    checkpoint = torch.load(checkpoint_path, map_location=device)
    classes = checkpoint["classes"]

    eval_tfms = transforms.Compose([
        transforms.Resize((224, 224)),
        transforms.ToTensor(),
        transforms.Normalize([0.485, 0.456, 0.406], [0.229, 0.224, 0.225]),
    ])

    test_ds = datasets.ImageFolder(data_dir / "test", transform=eval_tfms)
    test_loader = DataLoader(test_ds, batch_size=32, shuffle=False)

    model = create_mobilenet_v3(num_classes=len(classes)).to(device)
    model.load_state_dict(checkpoint["state_dict"])
    model.eval()

    y_true, y_pred = [], []
    with torch.no_grad():
        for imgs, labels in test_loader:
            logits = model(imgs.to(device))
            preds = logits.argmax(dim=1).cpu().tolist()
            y_pred.extend(preds)
            y_true.extend(labels.tolist())

    acc = accuracy_score(y_true, y_pred)
    report = classification_report(y_true, y_pred, target_names=classes, output_dict=True)
    cm = confusion_matrix(y_true, y_pred).tolist()

    metrics = {
        "status": "evaluated",
        "accuracy": round(acc, 4),
        "precisionMacro": round(report["macro avg"]["precision"], 4),
        "recallMacro": round(report["macro avg"]["recall"], 4),
        "f1Macro": round(report["macro avg"]["f1-score"], 4),
        "perClass": {c: report[c] for c in classes},
        "confusionMatrix": cm,
        "classes": classes,
    }

    output_path.write_text(json.dumps(metrics, indent=2))
    print(json.dumps(metrics, indent=2))


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--data-dir", type=Path, required=True)
    parser.add_argument("--checkpoint", type=Path, default=Path("artifacts/mobilenetv3_soil.pt"))
    parser.add_argument("--output", type=Path, default=Path("artifacts/evaluation_report.json"))
    args = parser.parse_args()
    evaluate(args.data_dir, args.checkpoint, args.output)
