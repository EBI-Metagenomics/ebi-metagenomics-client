import type { ReactNode } from 'react';
import type { Download, PaginatedList } from '@/interfaces';
import type { BarChartForTableProps } from 'components/Analysis/BarChartForTable';
import type { ColumnDef as Column } from '@tanstack/react-table';

export type BarChartSpec = Pick<
  BarChartForTableProps,
  | 'title'
  | 'labelsCol'
  | 'countsCol'
  | 'maxLabels'
  | 'subtitle'
  | 'vertical'
  | 'pie'
> & {
  histogramColumn?: string;
  histogramBins?: number[];
  /** Bins hold decimal values: label them "lower–upper" rather than "lower–(upper - 1)". */
  histogramDecimalBins?: boolean;
  histogramSplit?: string;
};

export type TableChartView = {
  id: string;
  label: string;
} & (
  | { barChartSpec: BarChartSpec; render?: never }
  | {
      barChartSpec?: never;
      render: (
        data: PaginatedList<string[]>,
        headerRow?: string[]
      ) => ReactNode;
    }
);

export interface TSVTableProps {
  columns?: Column<any, any>[];
  columnHeaders?: string[];
  /** Custom cell renderers by column index, for tables whose header comes from the file. */
  columnCells?: Record<number, (value: string) => ReactNode>;
  download: Download;
  emptyStateMessage?: string;
  barChartSpec?: BarChartSpec;
  initialView?: 'table' | 'chart';
  /** Named charts receive all loaded rows, including current search results. */
  chartViews?: TableChartView[];
  /**
   * Show each chart view as a button at the left of the toolbar, with a
   * "Chart views" menu to switch the active chart between pie and histogram.
   */
  chartButtons?: boolean;
  /** Chart view to open first; falls back to the first view if missing. */
  initialChartId?: string;
  /** Called when the user picks another chart view. */
  onChartChange?: (chartId: string) => void;
  delimiter?: string;
  /** Hide the "Table view" and "Chart view" buttons, e.g. for a plain table. */
  hideViewButtons?: boolean;
}

export interface TSVTableLoaderProps extends TSVTableProps {
  pageNum: number;
  setPageNum: (pageNum: number) => void;
}

export interface TSVTableViewProps extends Omit<TSVTableProps, 'download'> {
  data: PaginatedList<string[]>;
  chartData?: PaginatedList<string[]>;
  error?: string;
  expectedPageSize: number;
  fileUrl: string;
  headerRow?: string[];
  isLoading: boolean;
  isFileEmpty: boolean;
  isSearching: boolean;
  onClearSearch: () => void;
  onSearch: (searchTerm: string, wholeWord: boolean) => Promise<void>;
  searchTerm: string;
}
