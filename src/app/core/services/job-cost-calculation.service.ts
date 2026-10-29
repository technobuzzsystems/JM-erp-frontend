export interface JobCostFormulas {
  materialWeight?: string | null;
  materialCost?: string | null;
  cuttingCost?: string | null;
  punchCost?: string | null;
  bendingCost?: string | null;
}

export interface JobCostBreakdown {
  materialWeight: number;
  materialCost: number;
  cuttingCost: number;
  punchCost: number;
  bendingCost: number;
  totalJobCost: number;
  errors: string[];
  warnings: string[];
  formulas?: JobCostFormulas;
}

export interface JobCostInputs {
  sheetLengthMm?: number;
  sheetWidthMm?: number;
  numOfSheets?: number;
  thicknessMm?: number;
  density?: number;
  materialRate?: number | string | null;
  cuttingLengthMm?: number;
  cuttingRate?: number | string | null;
  punchCount?: number;
  bendingCostManual?: number;
  requireCuttingRate?: boolean;
}

function toNumber(value: number | string | null | undefined): number | null {
  if (value === undefined || value === null || value === '') {
    return null;
  }
  const numeric = Number(value);
  return Number.isFinite(numeric) ? numeric : null;
}

function roundCurrency(value: number): number {
  if (!Number.isFinite(value)) {
    return 0;
  }
  return Math.round(value * 100) / 100;
}

function roundWeight(value: number): number {
  if (!Number.isFinite(value)) {
    return 0;
  }
  return Math.round(value * 1000000) / 1000000;
}

function positiveNumber(value: number | string | null | undefined): number {
  const numeric = toNumber(value);
  if (numeric == null || numeric < 0) {
    return 0;
  }
  return numeric;
}

function formatFormulaNumber(value: number, decimals = 3): string {
  if (!Number.isFinite(value)) {
    return '0';
  }
  return value.toLocaleString('en-IN', {
    minimumFractionDigits: 0,
    maximumFractionDigits: decimals,
  });
}

export function calculateJobCost(inputs: JobCostInputs): JobCostBreakdown {
  const errors: string[] = [];
  const warnings: string[] = [];

  const sheetLength = positiveNumber(inputs.sheetLengthMm);
  const sheetWidth = positiveNumber(inputs.sheetWidthMm);
  const sheets = Math.max(1, parseInt(String(inputs.numOfSheets ?? 1), 10) || 1);
  const thickness = positiveNumber(inputs.thicknessMm);
  const matDensity = positiveNumber(inputs.density);
  const punches = positiveNumber(inputs.punchCount);
  const cutLength = positiveNumber(inputs.cuttingLengthMm);
  const bendingCost = roundCurrency(positiveNumber(inputs.bendingCostManual));

  const matRate = toNumber(inputs.materialRate);
  const cutRate = toNumber(inputs.cuttingRate);
  const requireCuttingRate = inputs.requireCuttingRate !== false;

  if (matRate == null || matRate <= 0) {
    errors.push('Material Rate Not Configured.');
  }
  if (requireCuttingRate) {
    if (cutRate == null || cutRate <= 0) {
      errors.push('Cutting Rate Not Configured. Set customer Cutting Rate (e.g. 0.015) in Customer Rate Master.');
    }
  }

  if (sheetLength <= 0 || sheetWidth <= 0) {
    warnings.push('Cutting size (length × breadth) is required for material weight.');
  }
  if (thickness <= 0) {
    warnings.push('Thickness is required for cost calculation.');
  }
  if (matDensity <= 0) {
    warnings.push('Material density is not configured in Material Master.');
  }
  if (cutLength <= 0) {
    warnings.push('Cutting length from the production report is required for cutting cost.');
  }

  let materialWeight = 0;
  if (sheetLength > 0 && sheetWidth > 0 && thickness > 0 && matDensity > 0) {
    materialWeight = roundWeight((sheetLength * sheetWidth * thickness * matDensity) / 1_000_000);
  }

  const materialCost = matRate != null && matRate > 0
    ? roundCurrency(materialWeight * matRate)
    : 0;

  const cuttingCost = cutLength > 0 && cutRate != null && cutRate > 0 && thickness > 0
    ? roundCurrency(cutLength * thickness * cutRate)
    : 0;

  const punchCost = punches > 0 ? roundCurrency(punches) : 0;

  const totalJobCost = roundCurrency(materialCost + cuttingCost + punchCost + bendingCost);

  const sheetFormula = sheetLength > 0 && sheetWidth > 0 && thickness > 0 && matDensity > 0
    ? `${formatFormulaNumber(sheetLength)} × ${formatFormulaNumber(sheetWidth)} × ${formatFormulaNumber(thickness)} × ${formatFormulaNumber(matDensity)} / 1,000,000 = ${formatFormulaNumber(materialWeight, 3)} Kg`
    : null;

  const formulas: JobCostFormulas = {
    materialWeight: sheetFormula,
    materialCost: materialWeight > 0 && matRate != null && matRate > 0
      ? `${formatFormulaNumber(materialWeight, 3)} × ${formatFormulaNumber(matRate, 4)} = ₹${formatFormulaNumber(materialCost, 2)}`
      : null,
    cuttingCost: cutLength > 0 && cutRate != null && cutRate > 0 && thickness > 0
      ? `${formatFormulaNumber(cutLength)} × ${formatFormulaNumber(thickness)} × ${formatFormulaNumber(cutRate, 4)} = ₹${formatFormulaNumber(cuttingCost, 2)}`
      : null,
    punchCost: punches > 0
      ? `PunchNum (report) = ₹${formatFormulaNumber(punchCost, 2)}`
      : null,
    bendingCost: bendingCost > 0 ? `Manual entry = ₹${formatFormulaNumber(bendingCost, 2)}` : null,
  };

  return {
    materialWeight,
    materialCost,
    cuttingCost,
    punchCost,
    bendingCost,
    totalJobCost,
    errors,
    warnings,
    formulas,
  };
}

export function parseSheetSize(sheetSize: string | null | undefined): { sheetLengthMm: number; sheetWidthMm: number } {
  if (!sheetSize?.trim()) {
    return { sheetLengthMm: 0, sheetWidthMm: 0 };
  }

  const normalized = sheetSize.trim().toLowerCase().replace(/mm/g, '').replace(/×/g, 'x').replace(/\*/g, 'x');
  const match = normalized.match(/(\d+(?:\.\d+)?)\s*[xX]\s*(\d+(?:\.\d+)?)/);
  if (!match) {
    return { sheetLengthMm: 0, sheetWidthMm: 0 };
  }

  return {
    sheetLengthMm: Math.round(Number(match[1])) || 0,
    sheetWidthMm: Math.round(Number(match[2])) || 0,
  };
}

export const CUTTING_SIZE_ALLOWANCE_MM = 20;
export const LEGACY_CUTTING_SIZE_ALLOWANCE_MM = 10;

function parsePreciseCuttingSize(sheetSize: string | null | undefined): { sheetLengthMm: number; sheetWidthMm: number } {
  if (!sheetSize?.trim()) {
    return { sheetLengthMm: 0, sheetWidthMm: 0 };
  }

  const normalized = sheetSize.trim().toLowerCase().replace(/mm/g, '').replace(/×/g, 'x').replace(/\*/g, 'x');
  const match = normalized.match(/(\d+(?:\.\d+)?)\s*[xX]\s*(\d+(?:\.\d+)?)/);
  if (!match) {
    return { sheetLengthMm: 0, sheetWidthMm: 0 };
  }

  const sheetLengthMm = Number(match[1]);
  const sheetWidthMm = Number(match[2]);
  if (!Number.isFinite(sheetLengthMm) || !Number.isFinite(sheetWidthMm)) {
    return { sheetLengthMm: 0, sheetWidthMm: 0 };
  }

  return { sheetLengthMm, sheetWidthMm };
}

function roundCuttingMm(value: number): number {
  if (!Number.isFinite(value)) {
    return 0;
  }
  return Math.round(value * 1000) / 1000;
}

function sameCuttingMm(left: number, right: number): boolean {
  return Math.abs(left - right) < 0.0005;
}

export function withCuttingSizeAllowance(dims: { sheetLengthMm: number; sheetWidthMm: number }, allowanceMm: number = CUTTING_SIZE_ALLOWANCE_MM) {
  return {
    sheetLengthMm: roundCuttingMm(dims.sheetLengthMm + allowanceMm),
    sheetWidthMm: roundCuttingMm(dims.sheetWidthMm + allowanceMm),
  };
}

function resolveRawCuttingSize(report: {
  cutting_size?: string | null;
  sheet_size?: string | null;
} | null | undefined): { sheetLengthMm: number; sheetWidthMm: number; fromCuttingSize: boolean } {
  const fromSheet = parseSheetSize(report?.sheet_size);
  if (report?.cutting_size) {
    const rounded = parseSheetSize(report.cutting_size);
    const precise = parsePreciseCuttingSize(report.cutting_size);
    if (
      rounded.sheetLengthMm > 0
      && rounded.sheetWidthMm > 0
      && isPlausibleCuttingSize(fromSheet, rounded)
    ) {
      return { ...precise, fromCuttingSize: true };
    }
  }
  return { ...fromSheet, fromCuttingSize: false };
}

/** Accept the production-report CuttingSize as-is. Only skip values copied from SheetSize. */
export function isPlausibleCuttingSize(
  sheet: { sheetLengthMm: number; sheetWidthMm: number },
  cutting: { sheetLengthMm: number; sheetWidthMm: number },
): boolean {
  if (cutting.sheetLengthMm < 0.1 || cutting.sheetWidthMm < 0.1) {
    return false;
  }
  if (
    sheet.sheetLengthMm > 0
    && cutting.sheetLengthMm === sheet.sheetLengthMm
    && cutting.sheetWidthMm === sheet.sheetWidthMm
  ) {
    return false;
  }
  return true;
}

export function resolveCuttingSizeDimensions(report: {
  cutting_size?: string | null;
  sheet_size?: string | null;
} | null | undefined): { sheetLengthMm: number; sheetWidthMm: number } {
  const source = resolveRawCuttingSize(report);
  if (source.fromCuttingSize) {
    return withCuttingSizeAllowance(source);
  }
  return { sheetLengthMm: source.sheetLengthMm, sheetWidthMm: source.sheetWidthMm };
}

/** Prefer CuttingSize from the production report; ignore stale part_length/part_width that match SheetSize. */
export function resolveChargeInputDimensions(
  card: {
    part_length_mm?: number | string | null;
    part_width_mm?: number | string | null;
    productionReport?: { sheet_size?: string | null; cutting_size?: string | null } | null;
  },
  formOverrides?: { length?: number | null; width?: number | null },
): { sheetLengthMm: number; sheetWidthMm: number } {
  const report = card.productionReport;
  const source = resolveRawCuttingSize(report);
  const fromCutting = source.fromCuttingSize
    ? withCuttingSizeAllowance(source)
    : { sheetLengthMm: source.sheetLengthMm, sheetWidthMm: source.sheetWidthMm };
  const legacyFromCutting = source.fromCuttingSize
    ? withCuttingSizeAllowance(source, LEGACY_CUTTING_SIZE_ALLOWANCE_MM)
    : null;
  const fromSheetOnly = parseSheetSize(report?.sheet_size);
  const cuttingSizeRaw = report?.cutting_size?.trim();

  const overrideLen = formOverrides?.length != null && formOverrides.length > 0
    ? Number(formOverrides.length)
    : 0;
  const overrideWid = formOverrides?.width != null && formOverrides.width > 0
    ? Number(formOverrides.width)
    : 0;
  const savedLen = card.part_length_mm != null && card.part_length_mm !== ''
    ? Number(card.part_length_mm)
    : 0;
  const savedWid = card.part_width_mm != null && card.part_width_mm !== ''
    ? Number(card.part_width_mm)
    : 0;

  const candidateLen = overrideLen > 0 ? overrideLen : savedLen;
  const candidateWid = overrideWid > 0 ? overrideWid : savedWid;

  if (cuttingSizeRaw && fromCutting.sheetLengthMm > 0 && fromCutting.sheetWidthMm > 0) {
    const matchesStaleSheet =
      candidateLen > 0
      && candidateWid > 0
      && candidateLen === fromSheetOnly.sheetLengthMm
      && candidateWid === fromSheetOnly.sheetWidthMm
      && (fromCutting.sheetLengthMm !== candidateLen || fromCutting.sheetWidthMm !== candidateWid);

    const implausibleSaved = candidateLen > 0 && candidateWid > 0
      && !isPlausibleCuttingSize(fromSheetOnly, { sheetLengthMm: candidateLen, sheetWidthMm: candidateWid });
    const savedIsUnadjustedExtract = source.fromCuttingSize
      && candidateLen > 0
      && candidateWid > 0
      && sameCuttingMm(candidateLen, source.sheetLengthMm)
      && sameCuttingMm(candidateWid, source.sheetWidthMm);

    const savedIsLegacyAllowanceExtract = Boolean(
      legacyFromCutting
      && candidateLen > 0
      && candidateWid > 0
      && sameCuttingMm(candidateLen, legacyFromCutting.sheetLengthMm)
      && sameCuttingMm(candidateWid, legacyFromCutting.sheetWidthMm)
    );

    if (matchesStaleSheet || implausibleSaved || savedIsUnadjustedExtract || savedIsLegacyAllowanceExtract || candidateLen <= 0 || candidateWid <= 0) {
      return fromCutting;
    }
    return { sheetLengthMm: candidateLen, sheetWidthMm: candidateWid };
  }

  if (candidateLen > 0 && candidateWid > 0) {
    return { sheetLengthMm: candidateLen, sheetWidthMm: candidateWid };
  }
  return fromCutting;
}

const MAX_PLAUSIBLE_THICKNESS_MM = 50;

export function jobCardThicknessLabel(job: { thickness_mm?: number | string | null } | null | undefined): string {
  const value = Number(job?.thickness_mm);
  if (!Number.isFinite(value) || value <= 0) {
    return '';
  }
  return `${value}mm`;
}

export function isPlausibleSheetThickness(raw: string | number | null | undefined): boolean {
  const text = String(raw ?? '').replace(/,/g, '').replace(/mm/ig, '').trim();
  const value = Number(text);
  return Number.isFinite(value) && value > 0 && value <= MAX_PLAUSIBLE_THICKNESS_MM;
}

/** Prefer a valid PDF thickness; otherwise job-card thickness. */
export function resolveCostThicknessLabel(
  reportThickness: string | number | null | undefined,
  job: { thickness_mm?: number | string | null } | null | undefined,
): string {
  if (isPlausibleSheetThickness(reportThickness)) {
    const text = String(reportThickness).trim();
    return /mm/i.test(text) ? text : `${text}mm`;
  }
  return jobCardThicknessLabel(job);
}
