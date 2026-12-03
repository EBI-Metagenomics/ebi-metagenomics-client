import React, { useId, useState } from 'react';
import Select from 'react-select';
import BarChartForTable from 'components/Analysis/BarChartForTable';
import DetailedVisualisationCard from 'components/Analysis/VisualisationCards/DetailedVisualisationCard';
import 'components/UI/CompressedTSVTable/style.css';

type Row = Record<string, string>;
type Counts = { items: string[][]; count: number };
type ChartType = 'pie' | 'histogram';

const labelsCol = {
  id: 'value',
  header: 'Value',
  accessorFn: (row: string[]) => row[0],
};
const countsCol = {
  id: 'Sequences',
  header: 'Sequences',
  accessorFn: (row: string[]) => Number(row[1]),
};
const chartTypeOptions: { value: ChartType; label: string }[] = [
  { value: 'pie', label: 'Pie chart' },
  { value: 'histogram', label: 'Histogram' },
];

const categoryCounts = (rows: Row[], column: string): Counts => {
  const counts = new Map<string, number>();
  rows.forEach((row) => {
    const value = row[column]?.trim();
    if (value) counts.set(value, (counts.get(value) ?? 0) + 1);
  });
  const items = [...counts]
    .sort((a, b) => b[1] - a[1])
    .map(([label, count]) => [label, String(count)]);
  return { items, count: items.length };
};

const numbers = (rows: Row[], column: string) =>
  rows
    .map((row) => Number.parseFloat(row[column]))
    .filter((value) => Number.isFinite(value));

/** Equal-width bins between the given bounds, or the data range by default. */
const binnedCounts = (
  values: number[],
  binCount: number,
  bounds?: [number, number]
): Counts => {
  const low = bounds?.[0] ?? Math.min(...values);
  const high = bounds?.[1] ?? Math.max(...values);
  if (low === high) {
    return {
      items: [[low.toLocaleString(), String(values.length)]],
      count: 1,
    };
  }
  const width = (high - low) / binCount;
  const counts = Array.from({ length: binCount }, () => 0);
  values.forEach((value) => {
    const index = Math.min(Math.floor((value - low) / width), binCount - 1);
    counts[Math.max(index, 0)] += 1;
  });
  const edge = (index: number) =>
    Math.round(low + index * width).toLocaleString();
  const items = counts.map((count, index) => [
    `${edge(index)}–${edge(index + 1)}`,
    String(count),
  ]);
  return { items, count: items.length };
};

/** Saves the rows, limited to the given columns, as a TSV file. */
export const downloadTsv = (
  rows: Row[],
  columns: string[],
  fileName: string
) => {
  const clean = (value: string | undefined) =>
    (value ?? '').replace(/[\t\r\n]+/g, ' ');
  const text = [columns, ...rows.map((row) => columns.map((c) => row[c]))]
    .map((line) => line.map(clean).join('\t'))
    .join('\n');
  const url = URL.createObjectURL(
    new Blob([`${text}\n`], { type: 'text/tab-separated-values' })
  );
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  link.click();
  URL.revokeObjectURL(url);
};

const ClusterCharts: React.FC<{ rows: Row[] }> = ({ rows }) => {
  const selectorId = useId();
  const [chartId, setChartId] = useState<string>();
  const [chartTypes, setChartTypes] = useState<Record<string, ChartType>>({});
  const [isMenuOpen, setIsMenuOpen] = useState(false);

  const lengths = numbers(rows, 'Sequence_length');
  const completeness = numbers(rows, 'completeness');
  const contamination = numbers(rows, 'contamination');
  const quality = categoryCounts(rows, 'checkv_quality');
  const charts = [
    quality.count > 0 && {
      id: 'quality',
      label: 'CheckV quality',
      title: 'Sequence quality',
      data: quality,
      defaultType: 'pie' as ChartType,
    },
    lengths.length > 0 && {
      id: 'length',
      label: 'Sequence length',
      title: 'Sequence length (bp)',
      data: binnedCounts(lengths, 8),
    },
    completeness.length > 0 && {
      id: 'completeness',
      label: 'Completeness',
      title: 'Completeness (%)',
      data: binnedCounts(completeness, 10, [0, 100]),
    },
    contamination.length > 0 && {
      id: 'contamination',
      label: 'Contamination',
      title: 'Contamination (%)',
      data: binnedCounts(contamination, 10, [0, 100]),
    },
  ].filter(Boolean) as {
    id: string;
    label: string;
    title: string;
    data: Counts;
    defaultType?: ChartType;
  }[];

  if (!charts.length) return null;
  const active = charts.find((chart) => chart.id === chartId) ?? charts[0];
  const activeType = chartTypes[active.id] ?? active.defaultType ?? 'histogram';

  return (
    <div data-cy="viral-cluster-charts">
      <DetailedVisualisationCard
        title="Cluster overview"
        inlineHeader
        showZoomButton={false}
        showCopyButton={false}
        showDownloadButton={false}
      >
        <div className="compressed-tsv-table__toolbar">
          <div className="compressed-tsv-table__toolbar-actions">
            {charts.map((chart) => {
              const isActive = chart.id === active.id;
              return (
                <button
                  key={chart.id}
                  type="button"
                  className={`vf-button vf-button--sm ${
                    isActive ? 'vf-button--primary' : 'vf-button--secondary'
                  }`}
                  aria-pressed={isActive}
                  onClick={() => setChartId(chart.id)}
                >
                  {chart.label}
                </button>
              );
            })}
          </div>
          <div style={{ position: 'relative' }}>
            <button
              type="button"
              className="vf-button vf-button--secondary vf-button--sm"
              aria-expanded={isMenuOpen}
              aria-controls={isMenuOpen ? selectorId : undefined}
              onClick={() => setIsMenuOpen((open) => !open)}
            >
              <span className="icon icon-common icon-chart-bar" /> Chart views{' '}
              <span aria-hidden="true">▾</span>
            </button>
            {isMenuOpen && (
              <div
                style={{
                  position: 'absolute',
                  right: 0,
                  top: '100%',
                  width: 200,
                  zIndex: 20,
                }}
              >
                <Select
                  inputId={selectorId}
                  aria-label="Chart views"
                  autoFocus
                  menuIsOpen
                  isSearchable={false}
                  options={chartTypeOptions}
                  value={chartTypeOptions.find(
                    (option) => option.value === activeType
                  )}
                  onBlur={() => setIsMenuOpen(false)}
                  onMenuClose={() => setIsMenuOpen(false)}
                  onChange={(option) => {
                    if (option) {
                      setChartTypes((types) => ({
                        ...types,
                        [active.id]: option.value,
                      }));
                    }
                    setIsMenuOpen(false);
                  }}
                />
              </div>
            )}
          </div>
        </div>
        <BarChartForTable
          key={`${active.id}-${activeType}`}
          data={active.data}
          title={active.title}
          subtitle={`${rows.length.toLocaleString()} sequences in this cluster`}
          labelsCol={labelsCol}
          countsCol={countsCol}
          maxLabels={0}
          pie={activeType === 'pie'}
          vertical={activeType === 'histogram'}
        />
      </DetailedVisualisationCard>
    </div>
  );
};

export default ClusterCharts;
