export interface DimensionSize {
  length: number | null;
  width: number | null;
}

export interface PriceRow {
  price: number | null;
  count: number | null;
  totalPrice: number | null;
}

export interface ParsedProductionReport {
  buildTime: string | null;
  tradeName: string | null;
  jobNo: string | null;
  clientName: string | null;
  plateName: string | null;
  material: {
    materialName: string | null;
    thickness: number | null;
    sheetSize: DimensionSize;
    cuttingSize: DimensionSize;
    numOfSheet: number | null;
  };
  production: {
    utilization: number | null;
    scrapRate: number | null;
    nestedWeight: number | null;
    cutLength: number | null;
    cuttingTime: string | null;
    punchNum: number | null;
    punchTime: string | null;
    totalTime: string | null;
  };
  pricing: {
    sheetPrice: PriceRow;
    cuttingPrice: PriceRow;
    workingPrice: PriceRow;
    punchPrice: PriceRow;
    total: number | null;
  };
}

export interface ProductionReportParseResponse {
  data: ParsedProductionReport;
  confidence: Record<string, number>;
  lowConfidenceFields: string[];
  parsingMethod: 'PDF_TEXT' | 'OCR' | 'VISION' | string | null;
  parsingStatus: string;
  warning?: string | null;
  code?: string | null;
  rawTextPreview?: string | null;
  attachment?: {
    id: number;
    filename: string;
    file_path: string;
    file_size?: number;
  } | null;
  reportId?: number | null;
  jobCardId?: number | null;
}

export interface ProductionReportConfirmResponse {
  report: any;
  data: ParsedProductionReport;
  parsingStatus: string;
}

export function createEmptyParsedReport(): ParsedProductionReport {
  return {
    buildTime: null,
    tradeName: null,
    jobNo: null,
    clientName: null,
    plateName: null,
    material: {
      materialName: null,
      thickness: null,
      sheetSize: { length: null, width: null },
      cuttingSize: { length: null, width: null },
      numOfSheet: null,
    },
    production: {
      utilization: null,
      scrapRate: null,
      nestedWeight: null,
      cutLength: null,
      cuttingTime: null,
      punchNum: null,
      punchTime: null,
      totalTime: null,
    },
    pricing: {
      sheetPrice: { price: null, count: null, totalPrice: null },
      cuttingPrice: { price: null, count: null, totalPrice: null },
      workingPrice: { price: null, count: null, totalPrice: null },
      punchPrice: { price: null, count: null, totalPrice: null },
      total: null,
    },
  };
}

export const PARSE_ERROR_MESSAGES: Record<string, string> = {
  INVALID_FILE_TYPE: 'Please upload a PDF, JPG, or PNG production report.',
  FILE_TOO_LARGE: 'The file is too large. Maximum size is 25MB.',
  PDF_EXTRACTION_FAILED: 'Could not read the PDF. Try a clearer export or PNG screenshot.',
  OCR_FAILED: 'Could not read text from the scanned report. Try a clearer scan.',
  REPORT_FORMAT_NOT_RECOGNIZED: 'This file does not look like a Production Report.',
  NO_PRODUCTION_DATA_FOUND: 'Could not find production data. Review and enter values manually.',
};
