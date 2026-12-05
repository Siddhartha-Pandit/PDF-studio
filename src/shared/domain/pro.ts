import type { IAppError, Result } from './result';

export type PreflightStandard = 'pdfa-2b' | 'pdfx-4' | 'pdfe-1' | 'pdfua-1';

export interface IPreflightIssue {
  readonly code: string;
  readonly severity: 'error' | 'warning' | 'info';
  readonly pageNumber?: number;
  readonly message: string;
  readonly autoFixable: boolean;
}

export interface IPreflightReport {
  readonly standard: PreflightStandard;
  readonly compliant: boolean;
  readonly issues: readonly IPreflightIssue[];
}

export interface IPreflightValidator {
  validate(
    documentId: string,
    standard: PreflightStandard,
  ): Promise<Result<IPreflightReport, IAppError>>;
  autoFix(documentId: string, standard: PreflightStandard): Promise<Result<IPreflightReport, IAppError>>;
}

export interface IPoint2D {
  readonly x: number;
  readonly y: number;
}

export interface IScaleCalibration {
  readonly pdfPoints: number;
  readonly realUnits: number;
  readonly unitLabel: 'mm' | 'cm' | 'm' | 'in' | 'ft';
}

export interface IMeasureTool {
  measureDistance(
    a: IPoint2D,
    b: IPoint2D,
    calibration: IScaleCalibration,
  ): number;
  measurePerimeter(
    points: readonly IPoint2D[],
    calibration: IScaleCalibration,
  ): number;
  measureArea(
    polygon: readonly IPoint2D[],
    calibration: IScaleCalibration,
  ): number;
}
