import type { IMeasureTool, IPoint2D, IScaleCalibration } from '@shared/domain';

/**
 * Calibrated Euclidean distance, polyline perimeter, and polygon area (Shoelace) calculator.
 */
export class CalibratedMeasureTool implements IMeasureTool {
  public measureDistance(a: IPoint2D, b: IPoint2D, calibration: IScaleCalibration): number {
    const ptDist = Math.hypot(b.x - a.x, b.y - a.y);
    const scale = this.getLinearScale(calibration);
    return Number((ptDist * scale).toFixed(3));
  }

  public measurePerimeter(
    points: readonly IPoint2D[],
    calibration: IScaleCalibration,
  ): number {
    if (points.length < 2) return 0;
    let total = 0;
    for (let i = 0; i < points.length - 1; i += 1) {
      const a = points[i];
      const b = points[i + 1];
      if (a && b) {
        total += Math.hypot(b.x - a.x, b.y - a.y);
      }
    }
    if (points.length >= 3) {
      const first = points[0];
      const last = points[points.length - 1];
      if (first && last) {
        total += Math.hypot(first.x - last.x, first.y - last.y);
      }
    }
    return Number((total * this.getLinearScale(calibration)).toFixed(3));
  }

  public measureArea(
    polygon: readonly IPoint2D[],
    calibration: IScaleCalibration,
  ): number {
    if (polygon.length < 3) return 0;
    let twiceArea = 0;
    for (let i = 0; i < polygon.length; i += 1) {
      const cur = polygon[i];
      const next = polygon[(i + 1) % polygon.length];
      if (cur && next) {
        twiceArea += cur.x * next.y - next.x * cur.y;
      }
    }
    const ptArea = Math.abs(twiceArea) / 2;
    const scale = this.getLinearScale(calibration);
    return Number((ptArea * scale * scale).toFixed(3));
  }

  private getLinearScale(calibration: IScaleCalibration): number {
    const safePts = Math.max(0.001, calibration.pdfPoints);
    return calibration.realUnits / safePts;
  }
}

export const calibratedMeasureTool = new CalibratedMeasureTool();
