import BarChartForTable from 'components/Analysis/BarChartForTable';
import { TableChartView } from 'components/UI/CompressedTSVTable/types';
import { histogram } from './CatalogueCharts';

const countBars = (
  title: string,
  values: string[],
  numericOrder = false,
  subtitle?: string
) => {
  const counts = new Map<string, number>();
  values.forEach((value) => counts.set(value, (counts.get(value) ?? 0) + 1));
  const items = [...counts].sort(([a, ac], [b, bc]) =>
    numericOrder ? Number(a) - Number(b) : bc - ac || a.localeCompare(b)
  );
  return (
    <BarChartForTable
      data={{ items, count: items.length }}
      title={title}
      subtitle={subtitle}
      maxLabels={numericOrder ? 0 : 20}
      labelsCol={{ id: 'label', header: 'Label', accessorFn: (row) => row[0] }}
      countsCol={{ id: 'Count', header: 'Count', accessorFn: (row) => row[1] }}
    />
  );
};

export const plasmidChartViews: TableChartView[] = [
  {
    id: 'plasmid-lengths',
    label: 'Sequence lengths histogram',
    barChartSpec: histogram(
      'Sequence_length',
      'Plasmid sequence lengths (bp)',
      [0, 5000, 10000, 20000, 50000, 100000]
    ),
  },
  {
    id: 'plasmid-cluster-sizes',
    label: 'Cluster size distribution',
    render: (data, header) => {
      const representativeIndex = header?.indexOf('Cluster_rep') ?? -1;
      const idIndex = header?.indexOf('ID') ?? -1;
      const clusters = new Map<string, Set<string>>();
      data.items.forEach((row) => {
        const members =
          clusters.get(row[representativeIndex]) ?? new Set<string>();
        members.add(row[idIndex]);
        clusters.set(row[representativeIndex], members);
      });
      return countBars(
        'Plasmid cluster size distribution',
        [...clusters.values()].map((members) => String(members.size)),
        true
      );
    },
  },
];
