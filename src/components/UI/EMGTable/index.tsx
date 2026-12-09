import React, {
  MouseEventHandler,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
} from 'react';
import { camelCase, filter } from 'lodash-es';

import {
  type ColumnDef,
  type Row,
  type SortingState,
  flexRender,
  getCoreRowModel,
  getPaginationRowModel,
  getSortedRowModel,
  useReactTable,
} from '@tanstack/react-table';
import Loading from 'components/UI/Loading';
import TextInputDebounced from 'components/UI/TextInputDebounced';
import TableFilterLayout from 'components/UI/TableFilterLayout';
import LoadingOverlay from 'components/UI/LoadingOverlay';
import useQueryParamState from 'hooks/queryParamState/useQueryParamState';

import { PaginatedList } from '@/interfaces';
import { MGnifyDatum, MGnifyResponse } from 'hooks/data/useData';
import PaginationButton from './PaginationButton';
import './style.css';

type PaginationRanges = {
  startingPages: number[];
  endingPages: number[];
  adjacentPages: number[];
  hasJumpFromStart: boolean;
  hasJumpToEnd: boolean;
};

function getPaginationRanges(
  pageIndex: number,
  pageCount: number
): PaginationRanges {
  const startingPages = pageCount > 1 ? [0, 1] : [0];

  const adjacentPages = pageCount > 2 ? [Math.max(2, pageIndex - 2)] : [];
  for (
    let page = adjacentPages[0] + 1;
    page < (pageCount > 6 ? pageCount - 2 : pageCount) &&
    adjacentPages.length < 5;
    page += 1
  ) {
    adjacentPages.push(page);
  }

  let endingPages: number[] = [];
  if (pageCount > 7) {
    endingPages = [pageCount - 2, pageCount - 1];
  } else if (pageCount > 6) {
    endingPages = [pageCount - 1];
  }

  return {
    startingPages,
    endingPages,
    adjacentPages,
    hasJumpFromStart:
      !!adjacentPages.length &&
      adjacentPages[0] > startingPages[startingPages.length - 1] + 1,
    hasJumpToEnd:
      !!endingPages.length &&
      !!adjacentPages.length &&
      endingPages[0] > adjacentPages[adjacentPages.length - 1] + 1,
  };
}

function getOrderingQueryParamFromSortedColumn(
  tableSortBy: SortingState
): string {
  if (!tableSortBy.length) return '';
  const col = tableSortBy[0];
  return `${col.desc ? '-' : ''}${col.id
    .replace(/attributes./g, '')
    .replace(/-/g, '_')}`;
}

function getSortedColumnFromOrderingQueryParam<T extends object>(
  ordering: string,
  cols: ColumnDef<T, any>[]
): Array<{ id: string; desc: boolean }> {
  if (!ordering) return [];
  const desc = ordering.startsWith('-');
  const field = ordering.replace(/^-/, '');

  // Try to find the matching column from cols to get the correct ID
  const match = cols.find((c) => {
    const id = (c.id || ('accessorKey' in c ? c.accessorKey : '')) as string;
    if (!id) return false;
    const transformedId = id.replace(/attributes\./g, '').replace(/-/g, '_');
    return transformedId === field;
  });

  return [
    {
      id:
        match?.id ||
        (match && 'accessorKey' in match
          ? (match.accessorKey as string)
          : '') ||
        field,
      desc,
    },
  ];
}

type EMGTableProps<T extends object> = {
  cols: ColumnDef<T, any>[];
  data:
    | PaginatedList<T | any>
    | T[]
    | Record<string, unknown>[]
    | MGnifyResponse
    | Array<MGnifyDatum>;
  Title?: string;
  count?: number;
  description?: string;
  showPagination?: boolean;
  showTextFilter?: boolean;
  filters?: React.ReactNode;
  filterLabel?: string;
  initialPage?: number;
  expectedPageSize?: number;
  initialPageSize?: number; // legacy
  className?: string;
  namespace?: string;
  sortable?: boolean;
  loading?: boolean;
  isStale?: boolean;
  downloadURL?: string;
  onDownloadRequested?: () => void;
  ExtraBarComponent?: React.ReactNode;
  onMouseEnterRow?: (row: Row<T>) => void;
  onMouseLeaveRow?: (row: Row<T>) => void;
  dataCy?: string;
  clientSidePagination?: boolean;
  horizontalScroll?: boolean;
  toolbarOutsideTable?: boolean;
  emptyStateMessage?: string;
};

const EMGTable = <T extends object>({
  cols,
  data,
  Title,
  count,
  description,
  initialPage = 0,
  expectedPageSize = 100,
  className = '',
  namespace = '',
  showPagination = true,
  showTextFilter = false,
  filters,
  filterLabel,
  sortable = false,
  loading = false,
  isStale = false,
  downloadURL = undefined,
  onDownloadRequested = undefined,
  ExtraBarComponent = null,
  onMouseEnterRow = () => null,
  onMouseLeaveRow = () => null,
  dataCy,
  clientSidePagination = false,
  horizontalScroll = showTextFilter || Boolean(filters),
  toolbarOutsideTable = false,
  emptyStateMessage = 'No matching data',
}: EMGTableProps<T>) => {
  const titleId = useId();
  const [page, setPage] = useQueryParamState<number>(
    camelCase(`${namespace} page`)
  );
  const [ordering, setOrdering] = useQueryParamState<string>(
    camelCase(`${namespace} order`)
  );

  const pageCount = useMemo(() => {
    if (data && 'count' in data) {
      return (
        Math.ceil((data as PaginatedList<T>).count / expectedPageSize) || 1
      );
    }
    return (data as MGnifyResponse)?.meta?.pagination?.pages || 1;
  }, [data, expectedPageSize]);

  const tableData = useMemo(() => {
    return ((data as MGnifyResponse)?.data ||
      (data as PaginatedList<T>)?.items ||
      data) as T[];
  }, [data]);

  const [pagination, setPagination] = useState({
    pageIndex: initialPage,
    pageSize: expectedPageSize,
  });
  const [sortBy, setSortBy] = useState<SortingState>(() =>
    getSortedColumnFromOrderingQueryParam(ordering, cols)
  );
  // Keep dotted accessor IDs stable for existing URL ordering parameters.
  const columns = useMemo(
    () =>
      cols.map((column) =>
        'accessorKey' in column
          ? { ...column, id: column.id ?? String(column.accessorKey) }
          : column
      ),
    [cols]
  );
  const table = useReactTable<T>({
    columns,
    data: tableData,
    state: { pagination, sorting: sortBy },
    onPaginationChange: setPagination,
    onSortingChange: setSortBy,
    pageCount: clientSidePagination ? undefined : pageCount,
    manualPagination: !clientSidePagination,
    manualSorting: !clientSidePagination,
    autoResetPageIndex: false,
    enableSorting: sortable,
    enableMultiSort: true,
    sortDescFirst: false,
    defaultColumn: { cell: ({ getValue }) => getValue() ?? '' },
    getCoreRowModel: getCoreRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
    getSortedRowModel: getSortedRowModel(),
  });
  const { pageIndex } = pagination;
  const gotoPage = table.setPageIndex;
  const canPreviousPage = table.getCanPreviousPage();
  const canNextPage = table.getCanNextPage();
  const headerGroups = table.getHeaderGroups();

  const tableRef = useRef(null);
  const [isChangingPage, setChangingPage] = useState(false);
  const lastSyncedOrder = useRef(ordering);

  useEffect(() => {
    if (!showPagination) return;
    const desiredIndex = Math.max(0, (page ?? 1) - 1);
    if (pageIndex !== desiredIndex) {
      gotoPage(desiredIndex);
      if (tableRef.current && isChangingPage) {
        (tableRef.current as HTMLElement).scrollIntoView();
        setChangingPage(false);
      }
    }
  }, [showPagination, page, pageIndex, gotoPage, isChangingPage]);

  useEffect(() => {
    if (!sortable) return;
    const orderParamCurrentlyInTable =
      getOrderingQueryParamFromSortedColumn(sortBy);
    const orderParamSpecifiedInUrl = ordering;

    if (orderParamCurrentlyInTable !== orderParamSpecifiedInUrl) {
      if (orderParamSpecifiedInUrl !== lastSyncedOrder.current) {
        // URL changed (externally) - update table
        lastSyncedOrder.current = orderParamSpecifiedInUrl;
        setSortBy(
          getSortedColumnFromOrderingQueryParam(orderParamSpecifiedInUrl, cols)
        );
      } else if (orderParamCurrentlyInTable !== lastSyncedOrder.current) {
        // Table changed - update URL
        lastSyncedOrder.current = orderParamCurrentlyInTable;
        setOrdering(orderParamCurrentlyInTable);
        // Only reset page if the change is meaningful (not initial mount/sync)
        if (orderParamCurrentlyInTable !== '') {
          setPage(1);
        }
      }
    }
  }, [sortable, sortBy, ordering, setOrdering, setPage, setSortBy, cols]);

  const totalPages = table.getPageCount();
  const paginationRanges = useMemo(
    () => getPaginationRanges(pageIndex, totalPages),
    [pageIndex, totalPages]
  );
  const goToPageAndScroll = (pageNumber): MouseEventHandler => {
    return () => {
      setChangingPage(true);
      setPage(pageNumber + 1);
    };
  };

  const fullWidthColSpan = useMemo(() => {
    return filter(cols, (col) => !col.meta?.isFullWidth).length;
  }, [cols]);

  const rowsToRender = table.getRowModel().rows;
  const hasToolbar =
    Title ||
    description ||
    downloadURL ||
    onDownloadRequested ||
    ExtraBarComponent;

  const toolbar = hasToolbar ? (
    <div className="mg-table-toolbar">
      {Title && (
        <div className="mg-table-heading">
          <h3 id={titleId} className="vf-heading vf-heading--4 mg-table-title">
            {Title}
            {count !== undefined && (
              <>
                {' '}
                (<span className="mg-number">{count}</span>)
              </>
            )}
          </h3>
          {description && <p className="mg-table-description">{description}</p>}
        </div>
      )}
      <div className="mg-table-toolbar__actions">
        {ExtraBarComponent}
        {downloadURL && (
          <a
            href={downloadURL}
            className="vf-button vf-button--secondary vf-button--sm"
            download
          >
            <span className="icon icon-common icon-download" /> Download
          </a>
        )}
        {onDownloadRequested && (
          <button
            onClick={onDownloadRequested}
            type="button"
            data-cy="emg-table-download-button"
            className="vf-button vf-button--secondary vf-button--sm"
          >
            <span className="icon icon-common icon-download" /> Download
          </button>
        )}
      </div>
    </div>
  ) : null;

  const content = (
    <section
      data-cy={dataCy}
      className={
        !loading && !rowsToRender.length ? 'mg-table--empty' : undefined
      }
    >
      {(horizontalScroll || toolbarOutsideTable) && toolbar}
      <LoadingOverlay loading={loading && isStale}>
        <div className={horizontalScroll ? 'mg-table-scroll-x' : undefined}>
          <table
            aria-labelledby={Title ? titleId : undefined}
            className={`vf-table--striped mg-table ${className}`}
            ref={tableRef}
          >
            {!horizontalScroll && !toolbarOutsideTable && hasToolbar && (
              <caption className="vf-table__caption mg-table-caption">
                {toolbar}
              </caption>
            )}
            <thead className="vf-table__header">
              {headerGroups.map((headerGroup) => (
                <tr className="vf-table__row" key={headerGroup.id}>
                  {headerGroup.headers.map((header) => {
                    const { column } = header;
                    const meta = column.columnDef.meta;
                    if (meta?.isFullWidth) return null;
                    const sorted = column.getIsSorted();
                    return (
                      <th
                        className={`vf-table__heading ${meta?.className || ''}`}
                        key={header.id}
                        colSpan={header.colSpan}
                        onClick={column.getToggleSortingHandler()}
                      >
                        {header.isPlaceholder
                          ? null
                          : flexRender(
                              column.columnDef.header,
                              header.getContext()
                            )}
                        {sortable && column.getCanSort() && (
                          <>
                            &nbsp;
                            <span>
                              <i
                                className={`icon icon-common icon-sort${
                                  sorted === 'desc'
                                    ? '-down'
                                    : sorted === 'asc'
                                    ? '-up'
                                    : ''
                                }`}
                              />
                            </span>
                          </>
                        )}
                      </th>
                    );
                  })}
                </tr>
              ))}
            </thead>
            <tbody className="vf-table__body">
              {rowsToRender.map((row) => (
                <React.Fragment key={row.id}>
                  <tr
                    className="vf-table__row"
                    onMouseEnter={() => onMouseEnterRow(row)}
                    onMouseLeave={() => onMouseLeaveRow(row)}
                  >
                    {row.getVisibleCells().map((cell) => {
                      const meta = cell.column.columnDef.meta;
                      if (meta?.isFullWidth) return null;
                      return (
                        <td
                          key={cell.id}
                          colSpan={
                            typeof meta?.colspan === 'function'
                              ? meta.colspan(cell.getContext())
                              : meta?.colspan
                          }
                          className={`vf-table__cell vf-u-type__text-body--3 ${
                            meta?.className || ''
                          }`}
                          style={meta?.style}
                        >
                          {flexRender(
                            cell.column.columnDef.cell,
                            cell.getContext()
                          )}
                        </td>
                      );
                    })}
                  </tr>
                  {row.getVisibleCells().map((cell) => {
                    const meta = cell.column.columnDef.meta;
                    if (!meta?.isFullWidth) return null;
                    return (
                      <React.Fragment key={cell.id}>
                        <tr className="vf-table__row" />
                        {/* Empty row to maintain striping */}
                        <tr
                          className="vf-table__row"
                          onMouseEnter={() => onMouseEnterRow(row)}
                          onMouseLeave={() => onMouseLeaveRow(row)}
                        >
                          <td
                            colSpan={fullWidthColSpan}
                            className={`vf-table__cell vf-u-type__text-body--3 ${
                              meta.className || ''
                            }`}
                            style={meta.style}
                          >
                            <strong>
                              {flexRender(cell.column.columnDef.header, {
                                ...cell.getContext(),
                                header: table
                                  .getFlatHeaders()
                                  .find(
                                    (header) =>
                                      header.column.id === cell.column.id
                                  )!,
                              })}
                              :&nbsp;
                            </strong>
                            {flexRender(
                              cell.column.columnDef.cell,
                              cell.getContext()
                            )}
                          </td>
                        </tr>
                      </React.Fragment>
                    );
                  })}
                </React.Fragment>
              ))}
            </tbody>
          </table>
        </div>
        {!loading && !rowsToRender.length && (
          <div
            className="vf-box vf-box-theme--primary vf-box--easy mg-table-empty-state"
            style={{
              backgroundColor: '#d1e3f6',
            }}
            data-cy="no-matching-data"
          >
            <h3 className="vf-box__heading">
              <span className="icon icon-common icon-exclamation-triangle" />{' '}
              {emptyStateMessage}
            </h3>
          </div>
        )}
      </LoadingOverlay>

      {showPagination && (
        <section className="mg-table-footer">
          <nav className="vf-pagination" aria-label="Pagination">
            <ul className="vf-pagination__list">
              <li className="vf-pagination__item vf-pagination__item--previous-page">
                <button
                  disabled={!canPreviousPage}
                  type="button"
                  onClick={() => {
                    setChangingPage(true);
                    setPage(Math.max(1, pageIndex /* zero-based */ + 1 - 1));
                  }}
                  className="vf-button vf-button--link vf-pagination__link"
                >
                  Previous<span className="vf-u-sr-only"> page</span>
                </button>
              </li>

              {paginationRanges.startingPages.map((paginationIndex) => (
                <PaginationButton
                  key={paginationIndex}
                  currentPageIndex={pageIndex}
                  pageIndex={paginationIndex}
                  gotoPage={goToPageAndScroll}
                />
              ))}

              {paginationRanges.hasJumpFromStart && (
                <li className="vf-pagination__item">
                  <span className="vf-pagination__label">...</span>
                </li>
              )}

              {paginationRanges.adjacentPages.map((paginationIndex) => (
                <PaginationButton
                  key={paginationIndex}
                  currentPageIndex={pageIndex}
                  pageIndex={paginationIndex}
                  gotoPage={goToPageAndScroll}
                />
              ))}

              {paginationRanges.hasJumpToEnd && (
                <li className="vf-pagination__item">
                  <span className="vf-pagination__label">...</span>
                </li>
              )}

              {paginationRanges.endingPages.map((paginationIndex) => (
                <PaginationButton
                  key={paginationIndex}
                  currentPageIndex={pageIndex}
                  pageIndex={paginationIndex}
                  gotoPage={goToPageAndScroll}
                />
              ))}

              <li className="vf-pagination__item vf-pagination__item--next-page">
                <button
                  disabled={!canNextPage}
                  type="button"
                  onClick={() => {
                    setChangingPage(true);
                    setPage(pageIndex + 1 + 1);
                  }}
                  className="vf-button vf-button--link vf-pagination__link"
                >
                  Next<span className="vf-u-sr-only"> page</span>
                </button>
              </li>
            </ul>
          </nav>
        </section>
      )}
    </section>
  );
  const results = loading && !isStale ? <Loading size="small" /> : content;
  if (!showTextFilter && !filters) return results;
  return (
    <TableFilterLayout
      label={filterLabel}
      filters={
        <>
          {showTextFilter && <TextInputDebounced namespace={namespace} />}
          {filters}
        </>
      }
    >
      {results}
    </TableFilterLayout>
  );
};

export default EMGTable;
