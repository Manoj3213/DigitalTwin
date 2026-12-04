# Soil Classification ML Pipeline

## Model Architecture
- **Transfer Learning Backbone**: MobileNetV3-Large (`IMAGENET1K_V2` pretrained weights)
- **Target Classes (6)**: `chalky`, `clay`, `loamy`, `peaty`, `sandy`, `silty`
- **Runtime Fallback**: Deterministic Computer Vision Color & Texture Feature Classifier (`shared/soilClassifier.ts`) when a trained `mobilenetv3_soil.pt` checkpoint is not yet present.

## Training Instructions
1. Prepare a labelled soil image dataset split cleanly into `train/`, `val/`, and `test/` folders (with zero filename overlap to prevent data leakage).
2. Install Python dependencies:
   ```bash
   pip install -r ml/requirements.txt
   ```
3. Train MobileNetV3:
   ```bash
   python3 ml/train_soil_classifier.py --data-dir /path/to/soil_dataset --epochs 15
   ```
4. Evaluate on the held-out test split:
   ```bash
   python3 ml/evaluate.py --data-dir /path/to/soil_dataset
   ```
   This outputs real measured Accuracy, Precision, Recall, F1-score, and Confusion Matrix to `artifacts/evaluation_report.json`.
