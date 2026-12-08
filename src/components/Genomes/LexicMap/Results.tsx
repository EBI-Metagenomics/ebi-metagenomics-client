import React from 'react';
import { Link } from 'react-router-dom';

import useMgnifyLexicMapSearch from '@/hooks/data/useMgnifyLexicMapSearch';
import Loading from 'components/UI/Loading';
import EMGTable from 'components/UI/EMGTable';
import { getSimpleTaxLineage, cleanTaxLineage } from '@/utils/taxon';
import Tooltip from 'components/UI/Tooltip';
import { getBiomeIcon } from '@/utils/biomes';
import { last, split } from 'lodash-es';

type ResultsProps = {
  sequence: string;
  minIdentity: number;
  minQueryCoverage: number;
  cataloguesFilter: string[];
};
const Results: React.FC<ResultsProps> = ({
  sequence,
  minIdentity,
  minQueryCoverage,
  cataloguesFilter,
}) => {
  const { job, loading, error } = useMgnifyLexicMapSearch(
    sequence,
    minIdentity,
    minQueryCoverage,
    cataloguesFilter
  );
  if (loading)
    return (
      <section role="status" aria-live="polite">
        <p>
          {job?.status === 'RUNNING' ? 'Searching genomes…' : 'Search queued…'}
        </p>
        <Loading />
      </section>
    );
  if (error) return <p role="alert">{error}</p>;
  const columns = [
    {
      id: 'biome_id',
      header: 'Biome',
      accessorFn: (genome) => genome.mgnify.biome?.lineage ?? '',
      cell: ({ cell }) => (
        <span
          className={`biome_icon icon_xs ${getBiomeIcon(cell.getValue())}`}
          style={{ float: 'initial' }}
        />
      ),
      enableSorting: false,
      meta: { className: 'mg-biome' },
    },
    {
      id: 'genome',
      header: 'Accession',
      accessorKey: 'lexicmap.genome',
      cell: ({ cell }) => (
        <Link
          to={`/genomes/${cell.getValue()}?catalogue=${encodeURIComponent(
            cell.row.original.mgnify.catalogue_id
          )}`}
        >
          {cell.getValue()}
        </Link>
      ),
    },
    {
      header: 'Genome location',
      accessorKey: 'lexicmap.locus',
      cell: ({ cell }) => (
        <Link
          to={{
            pathname: `/genomes/${cell.row.original.lexicmap.genome}`,
            search: new URLSearchParams({
              catalogue: cell.row.original.mgnify.catalogue_id,
              genomeBrowserLocation: cell.getValue(),
            }).toString(),
            hash: '#genome-browser',
          }}
        >
          {cell.getValue()}
        </Link>
      ),
    },
    {
      id: 'catalogue',
      header: 'Catalogue',
      accessorFn: (genome) => last(split(genome.mgnify.catalogue_id, '/')),
      cell: ({ cell }) => (
        <Link to={`/genome-catalogues/${cell.getValue()}`}>
          {cell.getValue()}
        </Link>
      ),
      enableSorting: false,
    },
    {
      header: 'Type',
      accessorKey: 'mgnify.type',
      enableSorting: false,
    },
    {
      header: 'Taxonomy',
      accessorFn: (genome) =>
        genome.mgnify.taxon_lineage ?? genome.mgnify['taxon-lineage'],
      cell: ({ cell }) => (
        <>
          {getSimpleTaxLineage(cell.getValue(), true)}{' '}
          <Tooltip content={cleanTaxLineage(cell.getValue(), ' > ')}>
            <sup>
              <span className="icon icon-common icon-info" />
            </sup>
          </Tooltip>
        </>
      ),
      enableSorting: false,
    },
    {
      header: 'Identity (%)',
      accessorKey: 'lexicmap.identity',
    },
    {
      header: 'Query coverage (%)',
      accessorKey: 'lexicmap.query_coverage',
    },
    {
      header: 'Bit score',
      accessorKey: 'lexicmap.bitscore',
    },
    {
      header: 'E-value',
      accessorKey: 'lexicmap.evalue',
    },
    {
      header: 'Strand',
      accessorKey: 'lexicmap.strand',
    },
  ];
  if (!job) return null;
  if (!job.results?.length) return <p>No matching genomes found.</p>;

  return (
    <section>
      <h5>LexicMap Results</h5>
      <EMGTable
        cols={columns}
        data={job.results}
        initialPageSize={100}
        className="mg-anlyses-table"
        loading={loading}
        showPagination={false}
        horizontalScroll
      />
    </section>
  );
};

export default Results;
