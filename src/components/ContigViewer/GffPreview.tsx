import React from 'react';
import { Download } from '@/interfaces';
import CompressedTSVTable, { TSVCell } from 'components/UI/CompressedTSVTable';
import DetailedVisualisationCard from 'components/Analysis/VisualisationCards/DetailedVisualisationCard';

const column = (id: string, index: number) => ({
  header: id,
  accessorFn: (row: string[]) => row[index],
  id,
});

const gffColumns = [
  ...[
    'contig-id',
    'source',
    'feature',
    'start',
    'end',
    'score',
    'strand',
    'frame',
  ].map(column),
  {
    ...column('attributes', 8),
    cell: ({ getValue }) => {
      const value = getValue();
      if (!value) return null;
      return (
        <div className="vf-stack vf-stack--200 gff-attributes">
          {value.split(';').map((attr, i) => (
            <div key={i} className="gff-attribute">
              <TSVCell value={attr.trim()} />
            </div>
          ))}
        </div>
      );
    },
  },
];

/**
 * A GFF file shown page by page as a table, as in the assembly contig viewer's
 * "Preview GFF" tab.
 */
const GffPreview: React.FC<{
  gff: Download;
  /** Card title; the file's alias by default. */
  title?: string;
  /** Card link label; the full URL by default. */
  ftpLinkLabel?: string;
  note?: string;
}> = ({
  gff,
  title,
  ftpLinkLabel,
  note = 'Download this file to view the complete GFF of this analysis.',
}) => (
  <DetailedVisualisationCard
    ftpLink={gff.url}
    ftpLinkLabel={ftpLinkLabel}
    title={title ?? gff.alias}
  >
    <div className="p-4">
      <p className="text-sm text-gray-600 mb-4">{gff.long_description}</p>
      <p className="text-sm">{note}</p>
    </div>
    <CompressedTSVTable download={gff} columns={gffColumns} hideViewButtons />
  </DetailedVisualisationCard>
);

export default GffPreview;
