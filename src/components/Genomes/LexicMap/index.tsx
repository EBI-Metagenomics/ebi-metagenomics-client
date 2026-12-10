import React, { useContext, useEffect, useRef, useState } from 'react';
import '@nightingale-elements/nightingale-textarea-sequence';
import type TextareaSequence from '@nightingale-elements/nightingale-textarea-sequence';
import 'quill/dist/quill.core.css';

import Tooltip from 'components/UI/Tooltip';

import InfoBanner from 'components/UI/InfoBanner';
import FileUploaderButton from 'components/UI/FileUploaderButton';
import CataloguePicker from 'components/Genomes/CrossCatalogueSearchCataloguePicker';

import { toast } from 'react-toastify';
import axios from 'axios';
import UserContext from 'pages/Login/UserContext';
import { GenomeApiResponse } from '@/interfaces';
import { fetchFastaPreview } from '@/utils/fasta';
import { publicImageUrl } from '@/utils/assets';
import { findGenomeFasta } from 'components/Genomes/ContigViewer/downloads';
import LexicMapResults from './Results';
import './style.css';

const IDENTITY_DEFAULT = '70';
const COVERAGE_DEFAULT = '70';
const MAX_BASES = 100_000;
const MIN_BASES = 50;
const LexicMapLogo = publicImageUrl('lexicmap_logo.svg');

type LexicMapProps = {
  catalogueName?: string;
  catalogueID?: string;
};

const LexicMapSearch: React.FC<LexicMapProps> = ({
  catalogueName,
  catalogueID,
}) => {
  const { config } = useContext(UserContext);
  const isSingleCatalogue = !!catalogueID;
  const textareaSeq = useRef<TextareaSequence>(null);
  const [search, setSearch] = useState<{
    id: number;
    sequence: string;
    minIdentity: number;
    minQueryCoverage: number;
    cataloguesFilter: string[];
  } | null>(null);
  const searchId = useRef(0);
  const [minIdentity, setMinIdentity] = useState(IDENTITY_DEFAULT);
  const [minQueryCoverage, setMinQueryCoverage] = useState(COVERAGE_DEFAULT);
  const [sequenceLength, setSequenceLength] = useState(0);
  const [errors, setErrors] = useState<Partial<TextareaSequence['errors']>>({
    tooShort: true,
  });
  const validPercentages = [minIdentity, minQueryCoverage].every(
    (value) =>
      value !== '' &&
      Number.isFinite(Number(value)) &&
      Number(value) >= 0 &&
      Number(value) <= 100
  );
  const valid =
    !Object.values(errors).some(Boolean) && sequenceLength <= MAX_BASES;
  useEffect(() => {
    const element = textareaSeq.current;
    if (!element) return;

    const updateErrors = () => {
      setErrors(element.errors);
      setSequenceLength(element.sequence?.replace(/\s/g, '').length ?? 0);
    };
    element.addEventListener('error-change', updateErrors);
    element.updateComplete.then(() => {
      element.format(true);
      updateErrors();
      element.quill?.on('text-change', updateErrors);
    });

    return () => {
      element.removeEventListener('error-change', updateErrors);
      element.quill?.off('text-change', updateErrors);
    };
  }, []);

  const [selectedCatalogues, setSelectedCatalogues] = useState<string[]>([]);

  const setSequence = (seq: string): void => {
    textareaSeq.current?.quill?.setText(seq);
  };

  const getAccessionFromCataloguesFirstGenome = async (): Promise<string> => {
    const genomeCatalogueSlug = catalogueID || selectedCatalogues[0];
    const url = `${config.api_v2}genomes/catalogues/${genomeCatalogueSlug}/genomes?page=1&ordering=accession&page_size=1`;
    try {
      const response = await axios.get(url);
      return response.data.items[0].accession;
    } catch {
      return '';
    }
  };

  const buildExampleSequence = async () => {
    const firstAccession = await getAccessionFromCataloguesFirstGenome();
    if (!firstAccession) return;

    try {
      const response = await axios.get<GenomeApiResponse>(
        `${config.api_v2}genomes/${firstAccession}`,
        { params: { catalogue_id: catalogueID || selectedCatalogues[0] } }
      );
      const fastaUrl = findGenomeFasta(
        response.data.downloads || [],
        firstAccession
      )?.url;
      if (!fastaUrl) return;

      const exampleSequence = await fetchFastaPreview(fastaUrl);
      setSequence(exampleSequence);
    } catch {
      setSequence('');
    }
  };

  const handleExampleClick = (): void => {
    buildExampleSequence();
  };

  const handleClear = (): void => {
    setSequence('');
    setMinIdentity(IDENTITY_DEFAULT);
    setMinQueryCoverage(COVERAGE_DEFAULT);
    setSearch(null);
  };

  const handleFileLoad = (event): void => {
    const { files } = event.target;
    const reader = new FileReader();

    reader.addEventListener(
      'load',
      () => setSequence(reader.result as string),
      false
    );

    if (files && files.length) {
      reader.readAsText(files[0]);
    }
  };

  const handleCleanup = (): void => {
    textareaSeq.current?.cleanUp();
  };

  const sayPasted = () =>
    toast.success('Pasted your clipboard into textarea', {
      position: 'bottom-left',
      autoClose: 5000,
      hideProgressBar: false,
      closeOnClick: true,
      pauseOnHover: true,
      draggable: true,
      progress: undefined,
    });

  return (
    <section id="genome-search" className="vf-stack vf-stack--400">
      <div />
      <div className="vf-sidebar vf-sidebar--end">
        <div className="vf-sidebar__inner">
          <div>
            {isSingleCatalogue && (
              <h3>Search DNA fragments in the {catalogueName} catalogue</h3>
            )}
            {!isSingleCatalogue && (
              <h3>Search DNA fragments across catalogues</h3>
            )}
          </div>
          <div className="vf-flag vf-flag--middle vf-flag--200 vf-flag--reversed">
            <div className="vf-flag__body">
              <span className="vf-text-body vf-text-body--4">
                Powered by{' '}
                <a href="https://bioinf.shenwei.me/LexicMap/">LexicMap</a>.
              </span>
            </div>
            <div className="vf-flag__media">
              <img
                src={LexicMapLogo}
                style={{ height: '32px' }}
                alt="LexicMap logo"
              />
            </div>
          </div>
        </div>
      </div>
      <section>
        <p className="vf-text-body vf-text-body--3">
          This search engine is designed to query short sequence fragments
          (50–100,000 bp in length) against representative genomes from the
          catalogue
          {!isSingleCatalogue && 's'}.
        </p>
      </section>
      <CataloguePicker
        onChange={setSelectedCatalogues}
        singleCatalogue={catalogueID}
      />
      <section>
        <div>
          <h5>Enter a sequence</h5>
          <div className="vf-grid vf-grid__col-3">
            <button
              type="button"
              className="vf-button vf-button--sm vf-button--secondary"
              onClick={(e) => {
                e.preventDefault();
                navigator.clipboard
                  .readText()
                  .then(setSequence)
                  .then(sayPasted);
              }}
            >
              Paste a sequence
            </button>
            <FileUploaderButton
              onChange={handleFileLoad}
              accept=".fasta, .fna, .ffn, .frn, .fa, .txt"
              buttonClassName="vf-button--secondary vf-button--sm"
            >
              Upload a FASTA
            </FileUploaderButton>
            <button
              type="button"
              className="vf-button vf-button--sm vf-button--secondary"
              onClick={handleExampleClick}
            >
              Use the example
            </button>
          </div>
        </div>

        <section className="vf-stack vf-stack--200">
          <div />
          <div>
            <nightingale-textarea-sequence
              id="textareaID"
              alphabet="dna"
              inner-style="height: 10em"
              minSequenceLength={MIN_BASES}
              single={true}
              ref={textareaSeq}
              className="mg-sequence"
              disableHeaderCheck={true}
            />
          </div>
          <div className="row">
            <label htmlFor="min-identity">
              Minimum identity (%):{' '}
              <Tooltip content="Minimum nucleotide identity of an alignment (0–100).">
                <span className="icon icon-common icon-info" />
              </Tooltip>
            </label>{' '}
            <input
              id="min-identity"
              type="number"
              min="0"
              max="100"
              value={minIdentity}
              onChange={(event) => setMinIdentity(event.target.value)}
              className="vf-form__input mg-threshold"
            />
          </div>
          <div className="row">
            <label htmlFor="min-query-coverage">
              Minimum query coverage (%):{' '}
              <Tooltip content="Minimum proportion of the query covered by a genome (0–100).">
                <span className="icon icon-common icon-info" />
              </Tooltip>
            </label>{' '}
            <input
              id="min-query-coverage"
              type="number"
              min="0"
              max="100"
              value={minQueryCoverage}
              onChange={(event) => setMinQueryCoverage(event.target.value)}
              className="vf-form__input mg-threshold"
            />
          </div>
          {!validPercentages && (
            <p role="alert">
              Enter identity and query coverage percentages between 0 and 100.
            </p>
          )}
          {!valid && (
            <InfoBanner>
              <div>
                <p className="vf-text-body vf-text-body--3">
                  The query can’t be submitted because:
                </p>
                <ul>
                  {sequenceLength > MAX_BASES && (
                    <li className="vf-text-body vf-text-body--3">
                      The sequence must contain no more than{' '}
                      {MAX_BASES.toLocaleString()} nucleotides
                    </li>
                  )}
                  {errors.tooShort && (
                    <li className="vf-text-body vf-text-body--3">
                      The sequence has to have at least {MIN_BASES} nucleotides
                    </li>
                  )}
                  {errors.hasInvalidCharacters && (
                    <li className="vf-text-body vf-text-body--3">
                      The sequence has invalid characters
                    </li>
                  )}
                  {errors.multipleSequences && (
                    <li className="vf-text-body vf-text-body--3">
                      There are multiple sequences and only 1 is supported
                    </li>
                  )}
                </ul>
              </div>
            </InfoBanner>
          )}
          <div />
          <div className="mg-right">
            {!valid && (
              <button
                type="button"
                className="vf-button vf-button--sm vf-button--tertiary mg-button"
                onClick={handleCleanup}
              >
                Clean sequence
              </button>
            )}
            {valid && (
              <button
                id="search-button"
                type="button"
                className="vf-button vf-button--sm vf-button--primary"
                disabled={!selectedCatalogues.length || !validPercentages}
                onClick={() =>
                  setSearch({
                    id: ++searchId.current,
                    sequence: textareaSeq.current?.sequence?.trim() ?? '',
                    minIdentity: Number(minIdentity),
                    minQueryCoverage: Number(minQueryCoverage),
                    cataloguesFilter: [...selectedCatalogues],
                  })
                }
              >
                Search
              </button>
            )}
            <button
              id="clear-button"
              type="button"
              className="vf-button vf-button--sm vf-button--tertiary"
              onClick={handleClear}
            >
              Clear
            </button>
          </div>
        </section>

        {search && <LexicMapResults key={search.id} {...search} />}

        <section>
          <div id="results-section" className="hidden">
            <div className="row">
              <div id="results-table" className="columns" />
            </div>
          </div>
        </section>
      </section>
    </section>
  );
};

export default LexicMapSearch;
