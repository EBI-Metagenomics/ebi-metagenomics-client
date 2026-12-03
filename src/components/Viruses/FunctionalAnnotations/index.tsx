import React, { useState } from 'react';
import { Download } from '@/interfaces';
import CompressedTSVTable from 'components/UI/CompressedTSVTable';
import SourceTabs from 'components/UI/SourceTabs';
import ExtLink from 'components/UI/ExtLink';
import LinksSection from 'components/UI/LinksSection';
import GffPreview from 'components/ContigViewer/GffPreview';
import DetailedVisualisationCard from 'components/Analysis/VisualisationCards/DetailedVisualisationCard';
import './style.css';

type Kind = 'viruses' | 'plasmids';

const folderOf = (kind: Kind) =>
  `${kind}/cluster_representatives/functional_annotation/`;
const FOLDER = folderOf('viruses');
export const ANNOTATED_GFF_ALIAS = `${FOLDER}viruses_reps_high_quality_annotated.gff.gz`;

const tabsOf = (kind: Kind) =>
  kind === 'viruses'
    ? [
        {
          id: 'all-proteins-stats',
          label: 'All proteins stats',
          alias: `${FOLDER}website/viruses_reps_annotation_stats.tsv`,
        },
        {
          id: 'high-quality-stats',
          label: 'High-quality',
          alias: `${FOLDER}website/viruses_reps_high_quality_annotation_stats.tsv`,
        },
        { id: 'gff-preview', label: 'GFF Preview', alias: ANNOTATED_GFF_ALIAS },
      ]
    : [
        {
          id: 'all-proteins-stats',
          label: 'All proteins stats',
          alias: `${folderOf(kind)}website/plasmids_reps_annotation_stats.tsv`,
        },
      ];

const METHODS =
  'https://github.com/EBI-Metagenomics/metaViraVerse/blob/dev/docs/methods.md';

// In the order of the file's columns.
const statsHeaders = [
  'Database',
  'Annotated (%)',
  'Top 20 functions',
  'Total proteins',
  'Annotated proteins',
];

// Functions in the "Top 20 functions" column are separated by this.
const FUNCTION_SEPARATOR = ';';

/** A percentage as a bar whose length and shade both grow with the value. */
const PercentBar: React.FC<{ value: string }> = ({ value }) => {
  const percent = Number(value);
  if (!Number.isFinite(percent)) return <>{value}</>;
  const share = Math.min(Math.max(percent, 0), 100) / 100;
  // Pale to dark green, so higher values stand out more.
  const color = `hsl(150, ${45 + share * 25}%, ${82 - share * 50}%)`;
  return (
    <div
      className="annotation-percent"
      style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}
      title={`${value}% of proteins annotated`}
    >
      <div
        aria-hidden="true"
        style={{
          flex: '1 1 8rem',
          minWidth: '6rem',
          height: '0.9rem',
          background: '#eef0f2',
          borderRadius: 2,
          overflow: 'hidden',
        }}
      >
        <div
          style={{
            width: `${share * 100}%`,
            minWidth: percent > 0 ? 2 : 0,
            height: '100%',
            background: color,
          }}
        />
      </div>
      <strong
        style={{
          minWidth: '3.5rem',
          textAlign: 'right',
          fontVariantNumeric: 'tabular-nums',
        }}
      >
        {value}%
      </strong>
    </div>
  );
};

/** A long list of functions, collapsed until the user expands it. */
const FunctionList: React.FC<{ value: string }> = ({ value }) => {
  const [open, setOpen] = useState(false);
  // The pipeline writes "missing" where a database has no function list.
  if (value.trim().toLowerCase() === 'missing') return null;
  const functions = value
    .split(FUNCTION_SEPARATOR)
    .map((item) => item.trim())
    .filter(Boolean);
  if (!functions.length) return null;
  return (
    <div className="annotation-functions">
      <button
        type="button"
        className="vf-button vf-button--link vf-button--sm"
        aria-expanded={open}
        onClick={() => setOpen((isOpen) => !isOpen)}
        style={{ padding: 0, whiteSpace: 'nowrap' }}
      >
        {open ? 'Hide' : 'Show'} {functions.length} function
        {functions.length === 1 ? '' : 's'}{' '}
        <span aria-hidden="true">{open ? '▴' : '▾'}</span>
      </button>
      {open && (
        <ol>
          {functions.map((item, index) => (
            <li key={index}>{item}</li>
          ))}
        </ol>
      )}
    </div>
  );
};

const statsCells = {
  1: (value: string) => <PercentBar value={value} />,
  2: (value: string) => <FunctionList value={value} />,
};

/**
 * Functional annotation of viral cluster representatives: per-database
 * annotation statistics and a preview of the annotated GFF.
 */
const FunctionalAnnotations: React.FC<{
  downloads: Download[];
  kind?: Kind;
  ftpUrl?: string;
}> = ({ downloads, kind = 'viruses', ftpUrl }) => {
  const available = tabsOf(kind).flatMap((tab) => {
    const download = downloads.find((file) => file.alias === tab.alias);
    return download ? [{ ...tab, download }] : [];
  });
  const [activeId, setActiveId] = useState<string>();
  const active = available.find((tab) => tab.id === activeId) ?? available[0];
  const usefulLinks = ftpUrl
    ? [
        {
          title: 'Functional annotation results',
          description: `Functional annotation results of ${
            kind === 'viruses' ? 'viral' : 'plasmid'
          } cluster representatives from each database.`,
          href: `${ftpUrl.replace(/\/+$/, '')}/${folderOf(kind)}`,
          linkText: 'FTP site',
        },
      ]
    : [];
  const links = usefulLinks.length > 0 && (
    <LinksSection title="Useful links" items={usefulLinks} />
  );
  if (!active)
    return (
      <div className="vf-stack vf-stack--400">
        {links}
        <p>No functional annotation files are available.</p>
      </div>
    );
  const { download } = active;
  return (
    <div className="vf-stack vf-stack--400 annotation-stats">
      {kind === 'plasmids' ? (
        <div className="vf-stack vf-stack--200" style={{ marginTop: '1rem' }}>
          <p>
            This section provides statistics on protein annotations of plasmid
            cluster representatives obtained using different databases. The
            table shows the proportion of proteins annotated against each
            database (see <ExtLink href={`${METHODS}#mob`}>Methods</ExtLink>).
          </p>
          <p>
            The Top 20 functions column lists the 20 most frequently identified
            functions in the annotations from each database.
          </p>
        </div>
      ) : (
        <div className="vf-stack vf-stack--200" style={{ marginTop: '1rem' }}>
          <p>
            This section provides statistics on protein annotations obtained
            using different databases. The tables show the proportion of
            proteins annotated against each database (see{' '}
            <ExtLink href={`${METHODS}#proteins-processing-viruses`}>
              Methods
            </ExtLink>
            ).
          </p>
          <p>
            The Top 20 functions column lists the 20 most frequently identified
            functions in the annotations from each database.
          </p>
          <p>
            The High-quality sequences section presents annotation statistics
            for proteins derived from viral sequences classified by CheckV as
            High-quality or Complete.
          </p>
          <p>
            The GFF Preview provides a preview of the GFF file containing
            annotations for high-quality viral sequences. The complete annotated
            GFF file is available in the Downloads section under the name
            Annotated viral representative genes.
          </p>
        </div>
      )}
      {links}
      {available.length > 1 && (
        <SourceTabs
          tabs={available}
          activeId={active.id}
          onChange={setActiveId}
        />
      )}
      {active.id === 'gff-preview' ? (
        <GffPreview
          gff={download}
          title={download.short_description}
          ftpLinkLabel={download.url.split('/').pop()}
          note="Download this file to view all annotations."
        />
      ) : (
        <div className="annotation-stats-table">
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
              columnHeaders={statsHeaders}
              columnCells={statsCells}
              hideViewButtons
            />
          </DetailedVisualisationCard>
        </div>
      )}
    </div>
  );
};

export default FunctionalAnnotations;
