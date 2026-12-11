import { AnalysisInput, Evidence, ProductInput } from './models';

export function emptyEvidence(): Evidence {
  return {
    source: null,
    basis: null,
    period: null,
    assessedOn: null,
    missingReason: null,
  };
}

export function emptyProduct(analysis: AnalysisInput): ProductInput {
  return {
    name: '',
    unitCode: 'piece',
    productCode: null,
    salesVolume: null,
    revenue: null,
    rawMaterialCost: null,
    calendarDurationDays: null,
    durationStart: null,
    durationEnd: null,
    includesWaiting: null,
    inProductionPlan: null,
    isOther: false,
    financialEvidence: { ...emptyEvidence(), period: structuredClone(analysis.financialPeriod) },
    durationEvidence: emptyEvidence(),
    planEvidence: { ...emptyEvidence(), period: structuredClone(analysis.activitiesPeriod) },
  };
}

export function emptyAnalysis(): AnalysisInput {
  return {
    title: 'Новый анализ',
    enterpriseName: null,
    region: null,
    activity: null,
    projectStartDate: null,
    financialPeriod: null,
    activitiesPeriod: null,
    forecastPeriod: null,
    totalRevenue: null,
    currency: 'RUB',
    accountingBasis: null,
    revenueEvidence: emptyEvidence(),
    remainderExplanation: null,
    nomenclatureComplete: false,
    completenessEvidence: emptyEvidence(),
    participants: [],
    enterpriseInn: null,
    familyConclusions: null,
    rankingConclusions: null,
    laborPeriod: null,
  };
}
