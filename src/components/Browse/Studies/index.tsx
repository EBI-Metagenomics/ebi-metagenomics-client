import React from 'react';
import { Link } from 'react-router-dom';

import EMGTable from 'components/UI/EMGTable';
import { getBiomeIcon } from 'utils/biomes';
import Loading from 'components/UI/Loading';
import { createSharedQueryParamContextForTable } from 'hooks/queryParamState/useQueryParamState';
import useStudiesList from 'hooks/data/useStudies';
import BiomeSelector from 'components/UI/BiomeSelector';
import { SharedTextQueryParam } from 'hooks/queryParamState/QueryParamStore/QueryParamContext';
import FetchError from 'components/UI/FetchError';
import { Study } from '@/interfaces';

const {
  usePage,
  useSearch,
  useOrder,
  useBiome,
  useExperimentType,
  usePipelineVersion,
  withQueryParamProvider,
} = createSharedQueryParamContextForTable('', {
  biome: SharedTextQueryParam(''),
  experimentType: SharedTextQueryParam(''),
  pipelineVersion: SharedTextQueryParam(''),
});

const BrowseStudies: React.FC = () => {
  const [page, setPage] = usePage<number>();
  const [order] = useOrder<string>();
  const [biome] = useBiome<string>();
  const [search] = useSearch<string>();
  const [experimentType, setExperimentType] = useExperimentType<string>();
  const [pipelineVersion, setPipelineVersion] = usePipelineVersion<string>();

  const {
    data: studiesList,
    loading,
    download,
    error,
  } = useStudiesList({
    page,
    order,
    biome_lineage: biome,
    search,
    experiment_type: experimentType,
    has_analyses_from_pipeline: pipelineVersion,
  });

  const columns = React.useMemo(
    () => [
      {
        id: 'biome',
        header: 'Biome',
        accessorFn: (study) => study.biome?.lineage,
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
        id: 'accession',
        header: 'Accession',
        accessorKey: 'accession',
        cell: ({ cell }) => (
          <Link to={`/studies/${cell.getValue()}`}>{cell.getValue()}</Link>
        ),
      },
      {
        header: 'Study name',
        accessorKey: 'title',
        enableSorting: false,
      },
      {
        header: 'Last updated',
        accessorKey: 'updated_at',
        cell: ({ cell }) => (
          <>{new Date(cell.getValue()).toLocaleDateString()}</>
        ),
      },
    ],
    []
  );

  if (!studiesList && loading) return <Loading />;
  if (error) return <FetchError error={error} />;
  return (
    <section className="mg-browse-section mg-browse-studies">
      <EMGTable<Study>
        cols={columns}
        data={studiesList ?? []}
        Title="Studies"
        count={studiesList?.count ?? 0}
        initialPage={(page as number) - 1}
        horizontalScroll
        toolbarOutsideTable
        sortable
        loading={loading}
        onDownloadRequested={download}
        showTextFilter
        filterLabel="Study filters"
        filters={
          <>
            <BiomeSelector onSelect={() => setPage(1)} />
            <fieldset className="vf-form__fieldset mg-filter-field">
              <legend className="vf-form__legend">
                Analysis experiment type
              </legend>
              <select
                className="vf-form__select"
                id="study-experiment-type"
                aria-label="Analysis experiment type"
                value={experimentType}
                onChange={(event) => {
                  setExperimentType(event.target.value);
                  setPage(1);
                }}
              >
                <option value="">All experiment types</option>
                {[
                  ['AMPLI', 'Amplicon'],
                  ['ASSEM', 'Assembly'],
                  ['HYASS', 'Hybrid assembly'],
                  ['LRASS', 'Long-read assembly'],
                  ['METAG', 'Metagenomic'],
                  ['METAT', 'Metatranscriptomic'],
                  ['METAB', 'Metabarcoding'],
                  ['UNKNO', 'Unknown'],
                ].map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            </fieldset>
            <fieldset className="vf-form__fieldset mg-filter-field">
              <legend className="vf-form__legend">
                Analysis pipeline version
              </legend>
              <select
                className="vf-form__select"
                id="study-pipeline-version"
                aria-label="Analysis pipeline version"
                value={pipelineVersion}
                onChange={(event) => {
                  setPipelineVersion(event.target.value);
                  setPage(1);
                }}
              >
                <option value="">All pipeline versions</option>
                {[
                  'V1',
                  'V2',
                  'V3',
                  'V4',
                  'V4.1',
                  'V5',
                  'V6',
                  'V6.1',
                  'V6.2',
                ].map((version) => (
                  <option key={version} value={version}>
                    {version}
                  </option>
                ))}
              </select>
            </fieldset>
          </>
        }
      />
    </section>
  );
};

export default withQueryParamProvider(BrowseStudies);
