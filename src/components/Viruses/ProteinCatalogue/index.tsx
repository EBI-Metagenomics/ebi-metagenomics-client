import React, { useState } from 'react';
import { Download, PaginatedList } from '@/interfaces';
import CompressedTSVTable from 'components/UI/CompressedTSVTable';
import { TableChartView } from 'components/UI/CompressedTSVTable/types';
import BarChartForTable from 'components/Analysis/BarChartForTable';
import DetailedVisualisationCard from 'components/Analysis/VisualisationCards/DetailedVisualisationCard';
import NavVisualisation from 'components/UI/NavVisualisation';
import './style.css';

// Release folder of each catalogue part's protein clusters.
const FOLDERS = {
  viruses: 'viruses/cluster_representatives/protein_clusters_phammseqs/',
  plasmids: 'plasmids/cluster_representatives/protein_clusters_mmseqs/',
};

type Bin = { label: string; lower: number; upper?: number };

/**
 * Sums rows into labelled bins of one column: each row adds the value of the
 * weight column, or one when there is none.
 */
const binnedBars = (
  data: PaginatedList<string[]>,
  headerRow: string[] | undefined,
  {
    column,
    weightColumn,
    bins,
    title,
    subtitle,
    countLabel,
  }: {
    column: string;
    weightColumn?: string;
    bins: Bin[];
    title: string;
    subtitle: string;
    countLabel: string;
  }
) => {
  const index = headerRow?.indexOf(column) ?? -1;
  const weightIndex = weightColumn
    ? headerRow?.indexOf(weightColumn) ?? -1
    : -1;
  const counts = bins.map(() => 0);
  data.items.forEach((row) => {
    const value = Number(row[index]);
    if (!Number.isFinite(value)) return;
    const bin = bins.findIndex(
      ({ lower, upper }) =>
        value >= lower && (upper === undefined || value < upper)
    );
    if (bin < 0) return;
    counts[bin] += weightIndex >= 0 ? Number(row[weightIndex]) || 0 : 1;
  });
  const items = bins.map((bin, i) => [bin.label, counts[i]]);
  return (
    <BarChartForTable
      data={{ items, count: items.length }}
      title={title}
      subtitle={subtitle}
      vertical
      maxLabels={0}
      labelsCol={{ id: column, header: column, accessorFn: (row) => row[0] }}
      countsCol={{
        id: countLabel,
        header: countLabel,
        accessorFn: (row) => row[1],
      }}
    />
  );
};

const sizeBins: Bin[] = [
  { label: '1', lower: 1, upper: 2 },
  { label: '2', lower: 2, upper: 3 },
  { label: '3', lower: 3, upper: 4 },
  { label: '4', lower: 4, upper: 5 },
  { label: '5', lower: 5, upper: 6 },
  { label: '6–10', lower: 6, upper: 11 },
  { label: '11–20', lower: 11, upper: 21 },
  { label: '21–50', lower: 21, upper: 51 },
  { label: '51–100', lower: 51, upper: 101 },
  { label: '101–500', lower: 101, upper: 501 },
  { label: '501+', lower: 501 },
];

const purityBins: Bin[] = [
  { label: '0–0.2', lower: 0, upper: 0.2 },
  { label: '0.2–0.4', lower: 0.2, upper: 0.4 },
  { label: '0.4–0.6', lower: 0.4, upper: 0.6 },
  { label: '0.6–0.8', lower: 0.6, upper: 0.8 },
  { label: '0.8–1', lower: 0.8, upper: 1 },
  { label: '1 (single function)', lower: 1 },
];

type StatsFile = {
  id: string;
  label: string;
  file: string;
  chartViews?: TableChartView[];
};

const statsFiles: StatsFile[] = [
  {
    id: 'clustering-stats',
    label: 'Clustering summary',
    file: 'clustering_stats.tsv',
  },
  {
    id: 'top-functions',
    label: 'Top protein functions',
    file: 'top_functions.tsv',
    chartViews: [
      {
        id: 'top-functions',
        label: 'Top protein functions',
        barChartSpec: {
          title: 'Top protein functions',
          subtitle: 'Top 20 functions by protein count.',
          maxLabels: 20,
          labelsCol: {
            id: 'function',
            header: 'Function',
            accessorFn: (row) => row[1],
          },
          countsCol: {
            id: 'Proteins',
            header: 'Proteins',
            accessorFn: (row) => Number(row[2]),
          },
        },
      },
    ],
  },
  {
    id: 'cluster-sizes',
    label: 'Cluster size distribution',
    file: 'cluster_size_distribution.tsv',
    chartViews: [
      {
        id: 'cluster-sizes',
        label: 'Cluster size distribution',
        render: (data, headerRow) =>
          binnedBars(data, headerRow, {
            column: 'cluster_size',
            weightColumn: 'n_clusters',
            bins: sizeBins,
            title: 'Protein cluster size distribution',
            subtitle: 'Protein clusters by size (proteins per cluster).',
            countLabel: 'Clusters',
          }),
      },
    ],
  },
  {
    id: 'function-purity',
    label: 'Cluster function purity',
    file: 'cluster_function_purity.tsv',
    chartViews: [
      {
        id: 'function-purity',
        label: 'Cluster function purity',
        render: (data, headerRow) =>
          binnedBars(data, headerRow, {
            column: 'purity',
            bins: purityBins,
            title: 'Protein cluster function purity',
            subtitle:
              'Share of annotated proteins in each cluster that carry its dominant function.',
            countLabel: 'Clusters',
          }),
      },
    ],
  },
];

/**
 * Statistics of the viral protein clusters, one released file at a time, chosen
 * in a left navigation.
 */
const ProteinCatalogue: React.FC<{
  downloads: Download[];
  kind?: 'viruses' | 'plasmids';
}> = ({ downloads, kind = 'viruses' }) => {
  const available = statsFiles.flatMap((stats) => {
    const download = downloads.find(
      (file) => file.alias === `${FOLDERS[kind]}website/${kind}_${stats.file}`
    );
    return download ? [{ ...stats, download }] : [];
  });
  const [activeId, setActiveId] = useState<string>();
  const active =
    available.find((stats) => stats.id === activeId) ?? available[0];
  if (!active) return <p>No protein catalogue files are available.</p>;
  const { download } = active;
  return (
    <div data-cy="protein-catalogue-visualisation">
      <NavVisualisation
        groups={[
          {
            id: 'statistics',
            title: 'Cluster statistics',
            items: available,
            activeId: active.id,
            onChange: setActiveId,
          },
        ]}
      >
        <div
          className={
            active.chartViews ? undefined : 'protein-clustering-summary'
          }
        >
          <DetailedVisualisationCard
            key={download.alias}
            title={download.short_description}
            ftpLink={download.url}
            ftpLinkLabel={download.url.split('/').pop()}
            subheading={download.long_description}
            showZoomButton={false}
          >
            <CompressedTSVTable
              download={download}
              chartViews={active.chartViews}
              initialView={active.chartViews ? 'chart' : 'table'}
              hideViewButtons={!active.chartViews}
            />
          </DetailedVisualisationCard>
        </div>
      </NavVisualisation>
    </div>
  );
};

export default ProteinCatalogue;
