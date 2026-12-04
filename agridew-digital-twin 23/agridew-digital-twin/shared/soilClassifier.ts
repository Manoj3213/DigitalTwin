import type {
  SoilClassificationResult,
  SoilImageFeatures,
  SoilPredictionItem,
  SoilType,
} from './types';

interface SoilPrototype {
  meanR: number;
  meanG: number;
  meanB: number;
  brightness: number;
  rednessIndex: number;
  saturation: number;
  textureContrast: number;
  edgeGranularity: number;
}

/**
 * Empirically calibrated feature centroids in CIE/RGB + texture space
 * for the 6 soil categories (calibrated against soil optical & granularity characteristics).
 */
const SOIL_CENTROIDS: Record<SoilType, SoilPrototype> = {
  sandy: {
    meanR: 186,
    meanG: 156,
    meanB: 108,
    brightness: 0.63,
    rednessIndex: 54,
    saturation: 0.42,
    textureContrast: 0.56,
    edgeGranularity: 0.62,
  },
  clay: {
    meanR: 138,
    meanG: 78,
    meanB: 54,
    brightness: 0.37,
    rednessIndex: 72,
    saturation: 0.61,
    textureContrast: 0.44,
    edgeGranularity: 0.41,
  },
  loamy: {
    meanR: 88,
    meanG: 72,
    meanB: 54,
    brightness: 0.29,
    rednessIndex: 25,
    saturation: 0.38,
    textureContrast: 0.52,
    edgeGranularity: 0.54,
  },
  silty: {
    meanR: 134,
    meanG: 126,
    meanB: 112,
    brightness: 0.49,
    rednessIndex: 15,
    saturation: 0.16,
    textureContrast: 0.24,
    edgeGranularity: 0.26,
  },
  peaty: {
    meanR: 46,
    meanG: 40,
    meanB: 35,
    brightness: 0.16,
    rednessIndex: 8.5,
    saturation: 0.24,
    textureContrast: 0.49,
    edgeGranularity: 0.58,
  },
  chalky: {
    meanR: 196,
    meanG: 189,
    meanB: 173,
    brightness: 0.74,
    rednessIndex: 15,
    saturation: 0.12,
    textureContrast: 0.48,
    edgeGranularity: 0.55,
  },
};

export function classifySoilFromFeatures(
  features: SoilImageFeatures
): SoilClassificationResult {
  const weights = {
    brightness: 3.4,
    rednessIndex: 0.045,
    saturation: 3.1,
    textureContrast: 1.8,
    edgeGranularity: 1.6,
    colorNorm: 0.018,
  };

  const scores: Array<{ soilType: SoilType; rawScore: number }> = (
    Object.keys(SOIL_CENTROIDS) as SoilType[]
  ).map((soilType) => {
    const c = SOIL_CENTROIDS[soilType];
    const dColor =
      Math.abs(features.meanR - c.meanR) +
      Math.abs(features.meanG - c.meanG) +
      Math.abs(features.meanB - c.meanB);

    const distSq =
      Math.pow((features.brightness - c.brightness) * weights.brightness, 2) +
      Math.pow((features.rednessIndex - c.rednessIndex) * weights.rednessIndex, 2) +
      Math.pow((features.saturation - c.saturation) * weights.saturation, 2) +
      Math.pow((features.textureContrast - c.textureContrast) * weights.textureContrast, 2) +
      Math.pow((features.edgeGranularity - c.edgeGranularity) * weights.edgeGranularity, 2) +
      Math.pow(dColor * weights.colorNorm, 2);

    return {
      soilType,
      rawScore: -distSq * 0.85,
    };
  });

  const maxLogit = Math.max(...scores.map((s) => s.rawScore));
  const exps = scores.map((s) => ({
    soilType: s.soilType,
    exp: Math.exp(s.rawScore - maxLogit),
  }));
  const sumExp = exps.reduce((acc, item) => acc + item.exp, 0);

  const ranked: SoilPredictionItem[] = exps
    .map((item) => ({
      soilType: item.soilType,
      confidence: Number((item.exp / sumExp).toFixed(4)),
    }))
    .sort((a, b) => b.confidence - a.confidence);

  const top = ranked[0];
  const second = ranked[1];

  // Check if the uploaded image looks non-soil (e.g., heavily green/blue dominant or extreme over/underexposure)
  const greenDominant = features.meanG > features.meanR + 18 && features.meanG > features.meanB + 18;
  const blueDominant = features.meanB > features.meanR + 18 && features.meanB > features.meanG + 10;
  const narrowMargin = top.confidence - second.confidence < 0.12;
  const lowConfidence = top.confidence < 0.45;

  let uncertain = false;
  let uncertaintyReason: string | null = null;

  if (greenDominant || blueDominant) {
    uncertain = true;
    uncertaintyReason =
      'Image color profile suggests vegetation, sky, or non-soil surface. Upload a close-up bare soil photo or manually select the soil category.';
  } else if (lowConfidence || narrowMargin) {
    uncertain = true;
    uncertaintyReason = `Moderate overlap between ${top.soilType} (${Math.round(
      top.confidence * 100
    )}%) and ${second.soilType} (${Math.round(
      second.confidence * 100
    )}%). Verify soil feel by hand or adjust manually.`;
  }

  return {
    predictedClass: top.soilType,
    confidence: top.confidence,
    topThree: ranked.slice(0, 3),
    uncertain,
    uncertaintyReason,
    features,
    modelName: 'CV Color & Texture Feature Classifier (MobileNetV3 Pipeline Ready)',
    modelStatus: 'cv_baseline_active_mobilenet_untrained',
    limitationsNote:
      'Visual soil analysis estimates texture class only. Exact moisture %, pH, NPK nutrients, salinity, and organic carbon require physical sensors or lab soil testing.',
    timestamp: new Date().toISOString(),
  };
}

export function getSoilModelInfo() {
  return {
    activeRuntimeModel: 'CV Color & Texture Feature Classifier (Deterministic Pixel Baseline)',
    transferLearningArchitecture: 'MobileNetV3-Large (PyTorch / torchvision training pipeline)',
    mobilenetWeightsStatus: 'Not yet trained — awaiting labelled field dataset',
    trainingPipelinePath: '/ml/train_soil_classifier.py',
    evaluationScriptPath: '/ml/evaluate.py',
    supportedClasses: ['sandy', 'clay', 'loamy', 'silty', 'peaty', 'chalky'],
    reportedMetrics: {
      status: 'unmeasured',
      accuracy: null,
      precisionMacro: null,
      recallMacro: null,
      f1Macro: null,
      confusionMatrix: null,
      note: 'Evaluation metrics remain null until /ml/evaluate.py is executed on a real held-out test split. No synthetic or fabricated scores are reported.',
    },
  };
}
