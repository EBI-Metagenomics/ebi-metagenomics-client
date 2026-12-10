import { useContext, useEffect, useState } from 'react';
import axios from 'axios';
import UserContext from 'pages/Login/UserContext';
import protectedAxios from '@/utils/protectedAxios';

export type LexicMapResult = {
  mgnify: {
    accession: string;
    catalogue_id: string;
    biome: { lineage: string; biome_name: string } | null;
    type: string;
    taxon_lineage?: string;
    'taxon-lineage'?: string;
  };
  lexicmap: {
    genome: string;
    identity: number;
    query_coverage: number;
    bitscore: number;
    evalue: number;
    locus: string;
    strand: string;
  };
};

type SearchJob = {
  job_id: string;
  status: 'READY' | 'RUNNING' | 'SUCCESSFUL' | 'FAILED';
  status_url: string;
  results: LexicMapResult[] | null;
};

type SearchState = {
  job: SearchJob | null;
  loading: boolean;
  error: string | null;
};

const useMgnifyLexicMapSearch = (
  sequence: string,
  minIdentity: number,
  minQueryCoverage: number,
  cataloguesFilter: string[]
): SearchState => {
  const { config } = useContext(UserContext);
  const [state, setState] = useState<SearchState>({
    job: null,
    loading: true,
    error: null,
  });
  const catalogueKey = JSON.stringify(cataloguesFilter);

  useEffect(() => {
    const controller = new AbortController();
    let timer: ReturnType<typeof setTimeout>;
    setState({ job: null, loading: true, error: null });

    const handleError = (error: unknown) => {
      if (controller.signal.aborted) return;
      const detail = axios.isAxiosError(error)
        ? error.response?.data?.detail
        : null;
      setState((previous) => ({
        ...previous,
        loading: false,
        error:
          typeof detail === 'string'
            ? detail
            : 'The sequence search is unavailable. Please submit your search again.',
      }));
    };

    const requestJob = async (statusUrl?: string) => {
      try {
        const options = { signal: controller.signal };
        const response = statusUrl
          ? await protectedAxios.get<{ data: SearchJob }>(statusUrl, options)
          : await protectedAxios.post<{ data: SearchJob }>(
              `${config.api_v2}genome-search/`,
              {
                sequence,
                min_identity: minIdentity,
                min_query_coverage: minQueryCoverage,
                catalogues_filter: JSON.parse(catalogueKey),
              },
              options
            );
        if (controller.signal.aborted) return;
        const job = response.data.data;
        const pending = job.status === 'READY' || job.status === 'RUNNING';
        setState({
          job,
          loading: pending,
          error:
            job.status === 'FAILED'
              ? 'The sequence search failed. Please submit your search again.'
              : null,
        });
        if (pending) timer = setTimeout(() => requestJob(job.status_url), 2000);
      } catch (error) {
        handleError(error);
      }
    };
    requestJob();

    return () => {
      controller.abort();
      clearTimeout(timer);
    };
  }, [config.api_v2, sequence, minIdentity, minQueryCoverage, catalogueKey]);

  return state;
};

export default useMgnifyLexicMapSearch;
