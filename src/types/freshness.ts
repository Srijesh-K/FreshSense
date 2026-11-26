export type FreshnessCategory = 'Fresh' | 'Moderately Fresh' | 'Spoiled';

export type ProduceType = 'fruit' | 'vegetable' | 'other';

export interface ClassProbabilities {
  fresh: number;
  moderatelyFresh: number;
  spoiled: number;
}

export interface FreshnessAnalysisResponse {
  isProduce: boolean;
  foodName: string;
  produceType: ProduceType;
  category: FreshnessCategory;
  confidence: number;
  freshnessScore: number;
  estimatedShelfLife: string;
  visualIndicators: string[];
  recommendation: string;
  storageTip: string;
  classProbabilities: ClassProbabilities;
  visualEstimateNotice: string;
}

export interface InspectionRecord extends FreshnessAnalysisResponse {
  id: string;
  timestamp: string;
  imageDataUrl: string;
  thumbnailDataUrl: string;
  sourceType: 'upload' | 'camera' | 'sample';
  dimensions?: {
    width: number;
    height: number;
  };
  latencyMs: number;
}

export interface SamplePreset {
  id: string;
  label: string;
  subtitle: string;
  imageUrl: string;
}
