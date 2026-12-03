import React, { useState } from 'react';
import { Download } from '@/interfaces';
import CompressedTSVTable from 'components/UI/CompressedTSVTable';
import {
  BarChartSpec,
  TableChartView,
} from 'components/UI/CompressedTSVTable/types';
import TaxonomySankey from 'components/Viruses/TaxonomySankey';
import KronaIframe from 'components/UI/KronaIframe';
import SourceTabs from 'components/UI/SourceTabs';
import ExtLink from 'components/UI/ExtLink';
import LinksSection, { LinksSectionItem } from 'components/UI/LinksSection';
import DetailedVisualisationCard from 'components/Analysis/VisualisationCards/DetailedVisualisationCard';
import NavVisualisation from 'components/UI/NavVisualisation';

export const histogram = (
  column: string,
  title: string,
  bins?: number[],
  split?: string
): BarChartSpec => ({
  title,
  subtitle: 'Counts across the complete source file',
  histogramColumn: column,
  histogramBins: bins,
  histogramSplit: split,
  maxLabels: 30,
  labelsCol: { id: column, header: column, accessorFn: (row) => row[0] },
  countsCol: {
    id: 'Records',
    header: 'Records',
    accessorFn: (row) => Number(row[1]),
  },
});

type Panel = {
  title: string;
  suffix: string;
  group: string;
  spec?: BarChartSpec;
  /** Tab label when files of a section are shown one at a time. */
  sourceLabel?: string;
  /** Release path of the Krona page shown for this file's Krona view. */
  krona?: string;
  /** Release path of a Sankey page shown instead of the table's Sankey. */
  sankeyPage?: string;
  sankey?: {
    lineageColumn?: string;
    delimiter?: string;
    representativeSourcesOnly?: boolean;
    seriesName?: string;
  };
};
const panels: Panel[] = [
  {
    title: 'CheckV quality',
    group: 'QC',
    suffix: 'viruses/viruses-all-metadata.tsv.gz',
    spec: { ...histogram('checkv_quality', 'CheckV quality'), pie: true },
  },
  {
    title: 'Sequence lengths',
    group: 'QC',
    suffix: 'viruses/viruses-all-metadata.tsv.gz',
    spec: {
      ...histogram(
        'Sequence_length',
        'Sequence lengths (bp)',
        [0, 5000, 10000, 20000, 50000, 100000]
      ),
      vertical: true,
    },
  },
  {
    title: 'Cluster sizes',
    group: 'QC',
    suffix: 'viruses/viruses-cluster-stats.tsv.gz',
    spec: histogram(
      'cluster_size',
      'Viral cluster sizes',
      [1, 2, 3, 6, 11, 51, 101]
    ),
  },
  {
    title: 'Mean viral genes',
    group: 'QC',
    suffix: 'viruses/viruses-cluster-stats.tsv.gz',
    spec: {
      ...histogram(
        'cluster_mean_viral_genes',
        'Mean viral genes per cluster',
        [0, 1, 2, 5, 10, 20, 50]
      ),
      histogramDecimalBins: true,
    },
  },
  {
    title: 'Mean gene count',
    group: 'QC',
    suffix: 'viruses/viruses-cluster-stats.tsv.gz',
    spec: {
      ...histogram(
        'cluster_mean_gene_count',
        'Mean gene count per cluster',
        [0, 10, 20, 50, 100, 200, 500]
      ),
      histogramDecimalBins: true,
    },
  },
  {
    title: 'Prediction methods',
    group: 'QC',
    suffix: 'viruses/viruses-all-metadata.tsv.gz',
    spec: histogram('Source_of_prediction', 'Prediction methods'),
  },
  ...['genomad', 'viphogs', 'vitap'].map((database) => ({
    title: `${
      { genomad: 'geNomad', viphogs: 'ViPhOG', vitap: 'VITAP' }[database]
    } taxonomy`,
    sourceLabel: { genomad: 'geNomad', viphogs: 'ViPhOG', vitap: 'VITAP' }[
      database
    ],
    group: 'Taxonomy',
    sankey: {},
    suffix: `viruses/cluster_representatives/taxonomy/${database}/viruses_${database}_taxonomy_counts.tsv`,
  })),
  {
    title: 'Source taxonomy',
    group: 'Sources and hosts',
    suffix: 'viruses/viruses-all-metadata.tsv.gz',
    krona:
      'viruses/cluster_representatives/host_detection/source_genomes/website/viruses_reps_source_reduced_krona.html',
    sankeyPage:
      'viruses/cluster_representatives/host_detection/source_genomes/website/viruses_reps_source_reduced_sankey.html',
    sankey: {
      lineageColumn: 'Source_lineage',
      representativeSourcesOnly: true,
      seriesName: 'Occurrences',
    },
  },
  {
    title: 'CRISPR host predictions',
    group: 'Sources and hosts',
    suffix:
      'viruses/cluster_representatives/host_detection/spacepharer/custom_chosen_host.tsv',
    krona:
      'viruses/cluster_representatives/host_detection/spacepharer/website/spacepharer_reduced_krona.html',
    sankeyPage:
      'viruses/cluster_representatives/host_detection/spacepharer/website/spacepharer_reduced_sankey.html',
    sankey: { lineageColumn: 'host_lineage', seriesName: 'Predictions' },
  },
  {
    title: 'iPHoP predicted host genera',
    group: 'Sources and hosts',
    suffix:
      'viruses/cluster_representatives/host_detection/iphop/iphop_genus.csv',
    krona:
      'viruses/cluster_representatives/host_detection/iphop/website/iphop_genus_reduced_krona.html',
    sankeyPage:
      'viruses/cluster_representatives/host_detection/iphop/website/iphop_genus_reduced_sankey.html',
    sankey: {
      lineageColumn: 'Host genus',
      delimiter: ',',
      seriesName: 'Predictions',
    },
  },
  {
    title: 'iPHoP predicted host genomes',
    group: 'Sources and hosts',
    suffix:
      'viruses/cluster_representatives/host_detection/iphop/iphop_genome.csv',
    krona:
      'viruses/cluster_representatives/host_detection/iphop/website/iphop_genome_reduced_krona.html',
    sankeyPage:
      'viruses/cluster_representatives/host_detection/iphop/website/iphop_genome_reduced_sankey.html',
    sankey: {
      lineageColumn: 'Host taxonomy',
      delimiter: ',',
      seriesName: 'Predictions',
    },
  },
  {
    title: 'Source taxonomy',
    group: 'Plasmid sources',
    suffix: 'plasmids/plasmids-all-metadata.tsv.gz',
    krona:
      'plasmids/cluster_representatives/host_detection/source_genomes/website/plasmids_reps_source_reduced_krona.html',
    sankeyPage:
      'plasmids/cluster_representatives/host_detection/source_genomes/website/plasmids_reps_source_reduced_sankey.html',
    sankey: { lineageColumn: 'Source_lineage', seriesName: 'Plasmids' },
  },
];

const TAXONOMY_TOOLS = [
  { id: 'genomad', label: 'geNomad' },
  { id: 'viphogs', label: 'ViPhOG' },
  { id: 'vitap', label: 'VITAP' },
];
const TAXONOMY_VIEWS = [
  { id: 'sankey', label: 'Sankey' },
  { id: 'krona', label: 'Krona' },
];

/** Released Sankey or Krona page of one taxonomy tool. */
const navPlotAlias = (tool: string, view: string) =>
  `viruses/cluster_representatives/taxonomy/${tool}/${tool}_${view}.html`;

const METAVIRAVERSE_DOCS =
  'https://github.com/EBI-Metagenomics/metaViraVerse/blob/dev/docs';

const CatalogueCharts: React.FC<{
  downloads: Download[];
  section: 'qc' | 'viral-taxonomy' | 'host-taxonomy';
  kind?: 'viruses' | 'plasmids';
}> = ({ downloads, section, kind = 'viruses' }) => {
  const [sourceId, setSourceId] = useState<string>();
  const [taxonomyChartId, setTaxonomyChartId] = useState<string>();
  const available = panels
    .filter((panel) => {
      if (section === 'viral-taxonomy') return panel.group === 'Taxonomy';
      if (section === 'host-taxonomy')
        return (
          panel.group ===
          (kind === 'plasmids' ? 'Plasmid sources' : 'Sources and hosts')
        );
      return panel.group === 'QC';
    })
    .flatMap((panel) => {
      const download = downloads.find((file) => file.alias === panel.suffix);
      return download ? [{ ...panel, download }] : [];
    });
  const files = [...new Set(available.map((panel) => panel.suffix))].map(
    (suffix) => {
      const views = available.filter((panel) => panel.suffix === suffix);
      return { ...views[0], views };
    }
  );
  // Taxonomy sections choose a tool or source, and a view, in a left
  // navigation (as on amplicon analyses). Viral taxonomy shows released Sankey
  // and Krona pages; host taxonomy shows its table's Sankey or a released Krona.
  const taxonomyTools = TAXONOMY_TOOLS.filter((tool) =>
    TAXONOMY_VIEWS.some((view) =>
      downloads.some(
        (download) => download.alias === navPlotAlias(tool.id, view.id)
      )
    )
  );
  let navTools: { id: string; label: string; file?: typeof files[number] }[] =
    [];
  if (section === 'viral-taxonomy') navTools = taxonomyTools;
  if (section === 'host-taxonomy')
    navTools = files.map((file) => ({
      id: file.suffix,
      label: file.title,
      file,
    }));
  const activeTool =
    navTools.find((tool) => tool.id === sourceId) ?? navTools[0];
  const activeView =
    TAXONOMY_VIEWS.find((view) => view.id === taxonomyChartId) ??
    TAXONOMY_VIEWS[0];
  let navPlot: Download | undefined;
  if (activeTool?.file) {
    const plotPath =
      activeView.id === 'krona'
        ? activeTool.file.krona
        : activeTool.file.sankeyPage;
    if (plotPath)
      navPlot = downloads.find((download) => download.alias === plotPath);
  } else if (activeTool) {
    navPlot = downloads.find(
      (download) =>
        download.alias === navPlotAlias(activeTool.id, activeView.id)
    );
  }
  // Without a released Sankey page, the Sankey is drawn from the table.
  const tableSankeyFile =
    activeView.id === 'sankey' && !navPlot ? activeTool?.file : undefined;
  // FTP folders of the tools behind this section's files.
  const folderOf = (url: string) => url.replace(/[^/]*$/, '');
  let usefulLinks: LinksSectionItem[] = [];
  if (section === 'viral-taxonomy') {
    usefulLinks = files.map((file) => ({
      title: `${file.sourceLabel ?? file.title} results`,
      description: `Taxonomic assignments, lineage counts and plots from ${
        file.sourceLabel ?? file.title
      }.`,
      href: folderOf(file.download.url),
      linkText: 'FTP site',
    }));
  }
  if (section === 'host-taxonomy') {
    const hostFolders =
      kind === 'plasmids'
        ? [
            {
              folder: 'source_genomes',
              title: 'Source results',
              description:
                'Taxonomy of the genomes and contigs plasmids were retrieved from.',
            },
          ]
        : [
            {
              folder: 'source_genomes',
              title: 'Source results',
              description:
                'Taxonomy of the genomes and contigs viral sequences were retrieved from.',
            },
            {
              folder: 'spacepharer',
              title: 'CRISPR results',
              description:
                'Host predictions from CRISPR spacer matches (SpacePHARER).',
            },
            {
              folder: 'iphop',
              title: 'iPHoP results',
              description:
                'Host genus and genome predictions with confidence scores (iPHoP).',
            },
          ];
    usefulLinks = hostFolders.flatMap(
      ({ folder: name, title, description }) => {
        const folder = `${kind}/cluster_representatives/host_detection/${name}/`;
        // Any released file inside the folder (or its subfolders) gives its URL.
        const file = downloads.find((download) =>
          download.alias.includes(folder)
        );
        if (!file) return [];
        const end = file.url.indexOf(folder);
        return end < 0
          ? []
          : [
              {
                title,
                description,
                href: file.url.slice(0, end + folder.length),
                linkText: 'FTP site',
              },
            ];
      }
    );
  }
  const metadataFile = downloads.find(
    (file) => file.alias === `${kind}/${kind}-all-metadata.tsv.gz`
  );
  // Viral taxonomy without released plot pages shows one source file at a
  // time, chosen with tabs (as in WGS).
  const tabbed =
    section === 'viral-taxonomy' && !activeTool && files.length > 1;
  const activeSource =
    files.find((file) => file.suffix === sourceId)?.suffix ?? files[0]?.suffix;
  let shownFiles = tabbed
    ? files.filter((file) => file.suffix === activeSource)
    : files;
  // The left navigation shows the chosen card itself.
  if (activeTool) shownFiles = [];
  const renderFileCard = (file: typeof files[number]) => {
    const chartButtons = file.group === 'QC' && file.views.length > 1;
    const chartViews: TableChartView[] = file.views.flatMap<TableChartView>(
      (view) => {
        const id = view.title.toLowerCase().replaceAll(' ', '-');
        if (view.sankey)
          return [
            {
              id,
              label: view.title,
              render: (data, headerRow) => (
                <TaxonomySankey
                  data={data}
                  headerRow={headerRow}
                  title={view.title}
                  {...view.sankey}
                />
              ),
            },
          ];
        return view.spec
          ? [
              {
                id,
                label:
                  view.spec.histogramBins && !chartButtons
                    ? `${view.title} histogram`
                    : view.title,
                barChartSpec: view.spec,
              },
            ]
          : [];
      }
    );
    const countsFile = file.sankey && !file.sankey.lineageColumn;
    // Summary cards show only a title in line with the download link.
    const summaryTitle =
      section === 'qc'
        ? {
            'viruses/viruses-all-metadata.tsv.gz':
              file.download.short_description,
            'viruses/viruses-cluster-stats.tsv.gz': 'Viral clusters metadata',
          }[file.suffix]
        : undefined;
    return (
      <div
        key={file.suffix}
        data-cy={`viral-chart-${file.title.toLowerCase().replaceAll(' ', '-')}`}
      >
        {section === 'qc' &&
          file.suffix === 'viruses/viruses-cluster-stats.tsv.gz' && (
            <p>
              The viral cluster metadata table provides aggregated information
              for each cluster, alongside selected metadata for its
              representative sequence.
            </p>
          )}
        <DetailedVisualisationCard
          title={summaryTitle ?? file.download.short_description}
          ftpLink={file.download.url}
          ftpLinkLabel={file.download.url.split('/').pop()}
          subheading={summaryTitle ? undefined : file.download.long_description}
          inlineHeader={!!summaryTitle}
          showZoomButton={false}
        >
          <CompressedTSVTable
            download={file.download}
            delimiter={file.sankey?.delimiter}
            columns={
              countsFile
                ? [
                    {
                      id: 'count',
                      header: 'Sequences',
                      accessorFn: (row) => row[0],
                    },
                    ...Array.from({ length: 8 }, (_, index) => ({
                      id: `rank-${index}`,
                      header: `Taxonomic rank ${index + 1}`,
                      accessorFn: (row: string[]) => row[index + 1],
                    })),
                  ]
                : undefined
            }
            chartViews={chartViews}
            chartButtons={chartButtons}
            initialView={chartViews.length ? 'chart' : 'table'}
          />
        </DetailedVisualisationCard>
      </div>
    );
  };
  return (
    <div className="vf-stack vf-stack--400">
      {section === 'qc' && (
        <p style={{ marginTop: '1rem' }}>
          The metadata table provides information for each viral sequence and
          prophage, including its cluster representative, CheckV quality
          metrics, taxonomic assignments from different classification methods,
          original source and detected host, as well as the ENA study and sample
          accessions associated with the original source in which the sequence
          was detected.
        </p>
      )}
      {section === 'viral-taxonomy' && (
        <p style={{ marginTop: '1rem' }}>
          This page shows the taxonomy of viral cluster representative
          sequences, predicted by three tools:{' '}
          <ExtLink href="https://www.nature.com/articles/s41587-023-01953-y">
            geNomad
          </ExtLink>
          ,{' '}
          <ExtLink href="https://www.mdpi.com/1999-4915/13/6/1164">
            ViPhOG
          </ExtLink>{' '}
          and{' '}
          <ExtLink href="https://www.nature.com/articles/s41467-025-57500-7">
            VITAP
          </ExtLink>
          . Each tool&apos;s FTP folder (see Useful links) contains the result
          TSV tables, Krona and Sankey plots, and files for viewing in{' '}
          <ExtLink href="https://itol.embl.de/">iTOL</ExtLink>. For more
          details, see the{' '}
          <ExtLink href={`${METAVIRAVERSE_DOCS}/methods.md`}>methods</ExtLink>{' '}
          and <ExtLink href={`${METAVIRAVERSE_DOCS}/output.md`}>output</ExtLink>{' '}
          documentation.
          <span style={{ display: 'block', marginTop: '0.5rem' }}>
            Plots on the website show taxonomy down to class level, with the 20
            largest groups shown and the rest collapsed into &quot;Other&quot;.
            Full results are available in the corresponding FTP folders (see
            Useful links).
          </span>
        </p>
      )}
      {section === 'host-taxonomy' && kind === 'plasmids' && (
        <p style={{ marginTop: '1rem' }}>
          Source taxonomy is the taxonomy of the genome or metagenome assembly
          contig each plasmid was retrieved from. The{' '}
          {metadataFile ? (
            <ExtLink href={metadataFile.url}>metadata table</ExtLink>
          ) : (
            'metadata table'
          )}{' '}
          lists all plasmids with their source lineage (see the{' '}
          <ExtLink
            href={`${METAVIRAVERSE_DOCS}/faq.md#how-should-i-interpret-source_lineage-in-the-metadata-tables`}
          >
            FAQ
          </ExtLink>
          ). Plots on the website show host taxonomy for cluster representatives
          down to class level, with the 20 largest groups shown and the rest
          collapsed into &quot;Other&quot;. Full results are available in the
          corresponding FTP folders (see Useful links).
        </p>
      )}
      {section === 'host-taxonomy' && kind === 'viruses' && (
        <p style={{ marginTop: '1rem' }}>
          Host and source taxonomy on this page are shown for cluster
          representatives only. The{' '}
          {metadataFile ? (
            <ExtLink href={metadataFile.url}>metadata table</ExtLink>
          ) : (
            'metadata table'
          )}{' '}
          lists all sequences with their assigned hosts and sources. Source
          taxonomy is the taxonomy of the MAG a viral sequence was retrieved
          from or, for sequences retrieved from a metagenome assembly, the
          taxonomy of the contig (see the{' '}
          <ExtLink
            href={`${METAVIRAVERSE_DOCS}/faq.md#how-should-i-interpret-source_lineage-in-the-metadata-tables`}
          >
            FAQ
          </ExtLink>
          ). Further host predictions come from{' '}
          <ExtLink href="https://journals.plos.org/plosbiology/article?id=10.1371/journal.pbio.3002083">
            iPHoP
          </ExtLink>{' '}
          and{' '}
          <ExtLink href="https://academic.oup.com/bioinformatics/article/37/19/3364/6207963">
            SpacePHARER
          </ExtLink>{' '}
          (CRISPR spacer matches). See the{' '}
          <ExtLink href={`${METAVIRAVERSE_DOCS}/methods.md#host-detection`}>
            methods
          </ExtLink>{' '}
          for details.
          <span style={{ display: 'block', marginTop: '0.5rem' }}>
            Plots on the website show taxonomy down to class level, with the 20
            largest groups shown and the rest collapsed into &quot;Other&quot;.
            Full results are available in the corresponding FTP folders (see
            Useful links).
          </span>
        </p>
      )}
      {usefulLinks.length > 0 && (
        <LinksSection title="Useful links" items={usefulLinks} />
      )}
      {tabbed && (
        <SourceTabs
          tabs={files.map((file) => ({
            id: file.suffix,
            label: file.sourceLabel ?? file.title,
          }))}
          activeId={activeSource}
          onChange={setSourceId}
        />
      )}
      {activeTool && (
        <div data-cy={`${section}-visualisation`}>
          <NavVisualisation
            groups={[
              {
                id: 'tool',
                title:
                  section === 'host-taxonomy'
                    ? 'Taxonomy source'
                    : 'Taxonomy tool',
                items: navTools,
                activeId: activeTool.id,
                onChange: setSourceId,
              },
              {
                id: 'view',
                title: 'Taxonomy view',
                items: TAXONOMY_VIEWS,
                activeId: activeView.id,
                onChange: setTaxonomyChartId,
              },
            ]}
          >
            {tableSankeyFile && renderFileCard(tableSankeyFile)}
            {!tableSankeyFile && navPlot && (
              <DetailedVisualisationCard
                title={navPlot.short_description}
                ftpLink={navPlot.url}
                ftpLinkLabel={navPlot.url.split('/').pop()}
                inlineHeader
                showZoomButton={false}
                showCopyButton={false}
              >
                {activeView.id === 'krona' ? (
                  <KronaIframe
                    url={navPlot.url}
                    title={navPlot.short_description}
                    height="560px"
                  />
                ) : (
                  <iframe
                    src={navPlot.url}
                    title={navPlot.short_description}
                    width="100%"
                    height="560px"
                    style={{ border: 'none' }}
                  />
                )}
              </DetailedVisualisationCard>
            )}
            {!tableSankeyFile && !navPlot && (
              <div className="no-content-message">
                <p>
                  No {activeView.label} plot was released for {activeTool.label}
                  .
                </p>
              </div>
            )}
          </NavVisualisation>
        </div>
      )}
      <section
        role="tabpanel"
        aria-label={section}
        className="vf-stack vf-stack--400"
      >
        {shownFiles.map(renderFileCard)}
      </section>
    </div>
  );
};

export default CatalogueCharts;
