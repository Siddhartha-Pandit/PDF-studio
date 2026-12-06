import { RotateCcw, Ruler } from 'lucide-react';
import { useState, type MouseEvent } from 'react';
import type { IPoint2D, IScaleCalibration } from '@shared/domain';
import {
  Badge,
  Button,
  Input,
  Panel,
  PropertyRow,
  Select,
  ToolWorkspace,
} from '@renderer/design-system';
import { calibratedMeasureTool } from '../measureTool';

export interface IMeasureScreenProps {
  readonly onBack: () => void;
}

export function MeasureScreen({ onBack }: IMeasureScreenProps): JSX.Element {
  const [measureMode, setMeasureMode] = useState<'distance' | 'perimeter' | 'area'>('distance');
  const [pdfPoints, setPdfPoints] = useState('72');
  const [realUnits, setRealUnits] = useState('10');
  const [unitLabel, setUnitLabel] = useState<IScaleCalibration['unitLabel']>('ft');
  const [points, setPoints] = useState<readonly IPoint2D[]>([
    { x: 60, y: 80 },
    { x: 204, y: 80 },
  ]);

  const calibration: IScaleCalibration = {
    pdfPoints: Math.max(0.1, Number.parseFloat(pdfPoints) || 72),
    realUnits: Math.max(0.01, Number.parseFloat(realUnits) || 10),
    unitLabel,
  };

  const distance =
    points.length >= 2 && points[0] && points[1]
      ? calibratedMeasureTool.measureDistance(points[0], points[1], calibration)
      : 0;
  const perimeter = calibratedMeasureTool.measurePerimeter(points, calibration);
  const area = calibratedMeasureTool.measureArea(points, calibration);

  const handleCanvasClick = (event: MouseEvent<SVGSVGElement>): void => {
    const rect = event.currentTarget.getBoundingClientRect();
    const nextPt: IPoint2D = {
      x: Math.round(event.clientX - rect.left),
      y: Math.round(event.clientY - rect.top),
    };
    setPoints((prev) => {
      if (measureMode === 'distance' && prev.length >= 2) {
        return [nextPt];
      }
      return [...prev, nextPt];
    });
  };

  return (
    <ToolWorkspace
      title="Measure Tool"
      subtitle="Calibrated distance, perimeter, and polygon area measurements"
      onBack={onBack}
      actions={
        <div className="flex items-center gap-2">
          <Button
            size="sm"
            variant="secondary"
            leadingIcon={<RotateCcw size={13} />}
            onClick={() => setPoints([])}
          >
            Clear Points
          </Button>
          <Button
            size="sm"
            variant="primary"
            leadingIcon={<Ruler size={14} />}
            onClick={() => {
              setPdfPoints('72');
              setRealUnits('10');
              setUnitLabel('ft');
            }}
          >
            Reset 1 in = 10 ft
          </Button>
        </div>
      }
    >
      <div className="mx-auto grid max-w-4xl grid-cols-1 gap-4 md:grid-cols-2">
        <Panel className="space-y-3 p-4" scrollable={false}>
          <PropertyRow
            label="Measurement Mode"
            control={
              <Select
                value={measureMode}
                onValueChange={(v) => setMeasureMode(v as 'distance' | 'perimeter' | 'area')}
              >
                <Select.Trigger aria-label="Measurement mode" size="sm" className="w-40">
                  <Select.Value />
                </Select.Trigger>
                <Select.Content>
                  <Select.Item value="distance">Distance</Select.Item>
                  <Select.Item value="perimeter">Perimeter</Select.Item>
                  <Select.Item value="area">Area</Select.Item>
                </Select.Content>
              </Select>
            }
          />
          <PropertyRow
            label="PDF Points (72 = 1 in)"
            control={
              <Input
                size="sm"
                type="number"
                aria-label="Calibration PDF points"
                className="w-28"
                value={pdfPoints}
                onChange={(e) => setPdfPoints(e.target.value)}
              />
            }
          />
          <PropertyRow
            label="Real-World Units"
            control={
              <div className="flex items-center gap-1.5">
                <Input
                  size="sm"
                  type="number"
                  aria-label="Calibration real units"
                  className="w-20"
                  value={realUnits}
                  onChange={(e) => setRealUnits(e.target.value)}
                />
                <Select
                  value={unitLabel}
                  onValueChange={(v) => setUnitLabel(v as IScaleCalibration['unitLabel'])}
                >
                  <Select.Trigger aria-label="Unit label" size="sm" className="w-20">
                    <Select.Value />
                  </Select.Trigger>
                  <Select.Content>
                    <Select.Item value="mm">mm</Select.Item>
                    <Select.Item value="cm">cm</Select.Item>
                    <Select.Item value="m">m</Select.Item>
                    <Select.Item value="in">in</Select.Item>
                    <Select.Item value="ft">ft</Select.Item>
                  </Select.Content>
                </Select>
              </div>
            }
          />
          <div className="flex flex-wrap gap-2 pt-2">
            <Badge variant="accent">
              Distance: {distance} {unitLabel}
            </Badge>
            <Badge variant="neutral">
              Perimeter: {perimeter} {unitLabel}
            </Badge>
            <Badge variant="subtle">
              Area: {area} sq {unitLabel}
            </Badge>
          </div>
        </Panel>

        <Panel className="p-4" scrollable={false}>
          <Panel.Header
            title="Interactive Measurement Pad"
            subtitle="Click points to measure calibrated segments or polygons"
          />
          <svg
            width={340}
            height={220}
            aria-label="Measurement pad"
            onClick={handleCanvasClick}
            className="mt-3 w-full cursor-crosshair rounded-control border border-strong bg-page"
          >
            {points.length >= 2 ? (
              <polyline
                fill={measureMode === 'area' ? 'var(--color-accent-subtle)' : 'none'}
                stroke="var(--color-accent)"
                strokeWidth={2}
                points={[...points, ...(measureMode === 'area' || measureMode === 'perimeter' ? [points[0]] : [])]
                  .filter((p): p is IPoint2D => Boolean(p))
                  .map((p) => `${p.x},${p.y}`)
                  .join(' ')}
              />
            ) : null}
            {points.map((pt, idx) => (
              <circle key={idx} cx={pt.x} cy={pt.y} r={4} fill="var(--color-accent)" />
            ))}
          </svg>
        </Panel>
      </div>
    </ToolWorkspace>
  );
}
