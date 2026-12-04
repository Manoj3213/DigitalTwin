"""
MobileNetV3 Soil Image Classification Training Pipeline
Supports 6 soil classes: sandy, clay, loamy, silty, peaty, chalky

Directory layout expected:
  dataset/
    train/{sandy,clay,loamy,silty,peaty,chalky}/*.jpg
    val/{sandy,clay,loamy,silty,peaty,chalky}/*.jpg
    test/{sandy,clay,loamy,silty,peaty,chalky}/*.jpg
"""

import argparse
import json
from pathlib import Path
import torch
import torch.nn as nn
from torch.utils.data import DataLoader
from torchvision import datasets, models, transforms

SOIL_CLASSES = ["chalky", "clay", "loamy", "peaty", "sandy", "silty"]


def build_dataloaders(data_dir: Path, batch_size: int = 32):
    train_tfms = transforms.Compose([
        transforms.Resize((256, 256)),
        transforms.RandomResizedCrop(224, scale=(0.8, 1.0)),
        transforms.RandomHorizontalFlip(),
        transforms.RandomVerticalFlip(),
        transforms.ColorJitter(brightness=0.15, contrast=0.15, saturation=0.1),
        transforms.ToTensor(),
        transforms.Normalize([0.485, 0.456, 0.406], [0.229, 0.224, 0.225]),
    ])

    eval_tfms = transforms.Compose([
        transforms.Resize((224, 224)),
        transforms.ToTensor(),
        transforms.Normalize([0.485, 0.456, 0.406], [0.229, 0.224, 0.225]),
    ])

    train_ds = datasets.ImageFolder(data_dir / "train", transform=train_tfms)
    val_ds = datasets.ImageFolder(data_dir / "val", transform=eval_tfms)

    # Verify strict separation to prevent data leakage
    train_files = {Path(p).name for p, _ in train_ds.samples}
    val_files = {Path(p).name for p, _ in val_ds.samples}
    overlap = train_files.intersection(val_files)
    if overlap:
        raise RuntimeError(f"Data leakage detected: {len(overlap)} overlapping filenames between train and val")

    train_loader = DataLoader(train_ds, batch_size=batch_size, shuffle=True, num_workers=2)
    val_loader = DataLoader(val_ds, batch_size=batch_size, shuffle=False, num_workers=2)
    return train_loader, val_loader, train_ds.classes


def create_mobilenet_v3(num_classes: int = 6):
    model = models.mobilenet_v3_large(weights=models.MobileNet_V3_Large_Weights.IMAGENET1K_V2)
    for param in model.features[:-3].parameters():
        param.requires_grad = False
    in_features = model.classifier[-1].in_features
    model.classifier[-1] = nn.Linear(in_features, num_classes)
    return model


def train(data_dir: Path, output_dir: Path, epochs: int = 15, lr: float = 3e-4):
    device = torch.device("cuda" if torch.cuda.is_available() else "cpu")
    train_loader, val_loader, classes = build_dataloaders(data_dir)
    model = create_mobilenet_v3(num_classes=len(classes)).to(device)

    criterion = nn.CrossEntropyLoss()
    optimizer = torch.optim.AdamW(filter(lambda p: p.requires_grad, model.parameters()), lr=lr, weight_decay=1e-4)
    scheduler = torch.optim.lr_scheduler.CosineAnnealingLR(optimizer, T_max=epochs)

    output_dir.mkdir(parents=True, exist_ok=True)
    best_val_acc = 0.0
    history = []

    for epoch in range(1, epochs + 1):
        model.train()
        train_loss, train_correct, train_total = 0.0, 0, 0
        for imgs, labels in train_loader:
            imgs, labels = imgs.to(device), labels.to(device)
            optimizer.zero_grad()
            logits = model(imgs)
            loss = criterion(logits, labels)
            loss.backward()
            optimizer.step()

            train_loss += loss.item() * imgs.size(0)
            train_correct += (logits.argmax(dim=1) == labels).sum().item()
            train_total += imgs.size(0)

        scheduler.step()

        model.eval()
        val_correct, val_total = 0, 0
        with torch.no_grad():
            for imgs, labels in val_loader:
                imgs, labels = imgs.to(device), labels.to(device)
                logits = model(imgs)
                val_correct += (logits.argmax(dim=1) == labels).sum().item()
                val_total += imgs.size(0)

        val_acc = val_correct / max(1, val_total)
        train_acc = train_correct / max(1, train_total)
        history.append({"epoch": epoch, "train_acc": train_acc, "val_acc": val_acc})
        print(f"Epoch {epoch:02d}/{epochs} | train_acc={train_acc:.4f} | val_acc={val_acc:.4f}")

        if val_acc > best_val_acc:
            best_val_acc = val_acc
            torch.save({"state_dict": model.state_dict(), "classes": classes}, output_dir / "mobilenetv3_soil.pt")

    (output_dir / "training_history.json").write_text(json.dumps(history, indent=2))
    print(f"Training complete. Best validation accuracy: {best_val_acc:.4f}")


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--data-dir", type=Path, required=True)
    parser.add_argument("--output-dir", type=Path, default=Path("artifacts"))
    parser.add_argument("--epochs", type=int, default=15)
    args = parser.parse_args()
    train(args.data_dir, args.output_dir, epochs=args.epochs)
