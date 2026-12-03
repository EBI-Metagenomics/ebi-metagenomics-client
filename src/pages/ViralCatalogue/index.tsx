import React, { useContext } from 'react';
import { Link, useParams, useLocation } from 'react-router-dom';
import ReactMarkdown from 'react-markdown';
import useApiData from '@/hooks/data/useApiData';
import { ViralCatalogue } from '@/interfaces';
import Breadcrumbs from 'components/Nav/Breadcrumbs';
import Loading from 'components/UI/Loading';
import FetchError from 'components/UI/FetchError';
import ExtLink from 'components/UI/ExtLink';
import LinksSection from 'components/UI/LinksSection';
import FragmentsTable from 'components/Viruses/FragmentsTable';
import ProteinCatalogue from 'components/Viruses/ProteinCatalogue';
import FunctionalAnnotations, {
  ANNOTATED_GFF_ALIAS,
} from 'components/Viruses/FunctionalAnnotations';
import CatalogueCharts from 'components/Viruses/CatalogueCharts';
import { plasmidChartViews } from 'components/Viruses/catalogueTableCharts';
import Downloads, {
  DownloadFolder,
  DownloadSection,
} from 'components/Downloads/v2index';
import CompressedTSVTable from 'components/UI/CompressedTSVTable';
import Tabs from 'components/UI/Tabs';
import RouteForHash from 'components/Nav/RouteForHash';
import UserContext from 'pages/Login/UserContext';
import { formatDate } from 'utils/genomes';
import DetailedVisualisationCard from 'components/Analysis/VisualisationCards/DetailedVisualisationCard';

// Plasmid metadata charts, labelled as chart buttons like the viral ones.
const plasmidMetadataChartViews = plasmidChartViews.flatMap((view) => {
  const label = {
    'plasmid-lengths': 'Sequence lengths',
    'plasmid-cluster-sizes': 'Cluster sizes',
  }[view.id];
  return label ? [{ ...view, label }] : [];
});

const viralDownloadSections: DownloadSection[] = [
  { title: 'Metadata', groups: ['viruses.metadata'] },
  { title: 'Viral sequences', groups: ['viruses.all_sequences'] },
  { title: 'Prophages', groups: ['viruses.prophages'] },
  {
    title: 'Cluster representatives',
    groups: ['viruses.coding_sequences'],
  },
  { title: 'Taxonomy assignment', groups: ['viruses.viral_taxonomy'] },
  { title: 'Host detection', groups: ['viruses.host_taxonomy'] },
  {
    title: 'Functional annotation',
    groups: [
      'viruses.functional_annotation',
      'viruses.antimicrobial_resistance',
      'viruses.lifestyle',
    ],
    foldersOf: 'viruses/cluster_representatives/functional_annotation/',
  },
  { title: 'Protein catalogue', groups: ['viruses.protein_catalogue'] },
];

const plasmidDownloadSections: DownloadSection[] = [
  { title: 'Metadata', groups: ['plasmids.metadata'] },
  { title: 'Plasmids', groups: ['plasmids.all_sequences'] },
  {
    title: 'Cluster representatives',
    groups: ['plasmids.coding_sequences'],
  },
  {
    title: 'Functional annotation',
    groups: ['plasmids.functional_annotation'],
  },
  { title: 'Protein catalogue', groups: ['plasmids.protein_catalogue'] },
];

// Release folders shown as one download card each.
const REPS = 'cluster_representatives';
const downloadFolders: Record<string, DownloadFolder> = {
  [`viruses/${REPS}/taxonomy/genomad/`]: {
    title: 'geNomad',
    description:
      'geNomad taxonomy, lineage counts, Krona and Sankey plots, and iTOL files.',
  },
  [`viruses/${REPS}/taxonomy/viphogs/`]: {
    title: 'ViPhOG',
    description:
      'ViPhOG taxonomy, lineage counts, Krona and Sankey plots, and iTOL files.',
  },
  [`viruses/${REPS}/taxonomy/vitap/`]: {
    title: 'VITAP',
    description:
      'VITAP taxonomy, lineage counts, Krona and Sankey plots, and iTOL files.',
  },
  [`viruses/${REPS}/host_detection/iphop/`]: {
    title: 'iPHoP',
    description:
      'iPHoP host genus and genome predictions with confidence scores.',
  },
  [`viruses/${REPS}/host_detection/spacepharer/`]: {
    title: 'CRISPR',
    description: 'Host predictions from CRISPR spacer matches (SpacePHARER).',
  },
  [`viruses/${REPS}/host_detection/source_genomes/`]: {
    title: 'Source genomes',
    description:
      'Taxonomy of the genomes and contigs viral sequences were retrieved from.',
  },
  [`viruses/${REPS}/functional_annotation/hmmer/`]: {
    title: 'HMMER annotations',
    description:
      'HMMER functional annotation results and summaries, grouped by database.',
  },
  [`viruses/${REPS}/functional_annotation/amr/`]: {
    title: 'AMR',
    description:
      'Antimicrobial resistance genes from AMRFinderPlus, DeepARG and RGI.',
  },
  [`viruses/${REPS}/functional_annotation/lifestyle/`]: {
    title: 'Lifestyle',
    description:
      'Viral lifestyle (temperate or virulent) predictions from BACPHLIP.',
  },
  [`viruses/${REPS}/protein_clusters_phammseqs/`]: {
    title: 'Protein catalogue',
    description:
      'Protein clusters of cluster representative proteins built with PhaMMseqs, with cluster metadata.',
  },
  [`plasmids/${REPS}/protein_clusters_mmseqs/`]: {
    title: 'Protein catalogue',
    description:
      'Protein clusters of plasmid cluster representative proteins built with MMseqs2, with cluster statistics.',
  },
  [`plasmids/${REPS}/functional_annotation/`]: {
    title: 'Functional annotation',
    description:
      'Functional annotation results, including antimicrobial resistance and MOB-suite mobility typing.',
  },
};

const ViralCataloguePage: React.FC = () => {
  const { catalogueId = '' } = useParams();
  const { pathname } = useLocation();
  const base = `/viruses/${catalogueId}`;
  const section = pathname.slice(base.length).split('/')[1] || 'overview';
  const kind = section === 'plasmids' ? 'plasmids' : 'viruses';
  const { config } = useContext(UserContext);
  const { data, loading, error } = useApiData<ViralCatalogue>({
    url: `${config.api_v2}viruses/catalogues/${catalogueId}`,
  });
  if (error) return <FetchError error={error} />;
  if (loading || !data) return <Loading />;
  const plasmids = data.downloads?.find(
    (file) => file.alias === 'plasmids/plasmids-all-metadata.tsv.gz'
  );
  const ftpFile = (path: string) =>
    `${data.ftp_url.replace(/\/+$/, '')}/${path}`;
  const repProteinsPath = 'viruses/cluster_representatives/viruses.faa.gz';
  const proteinCataloguePath =
    kind === 'viruses'
      ? 'viruses/cluster_representatives/protein_clusters_phammseqs/'
      : 'plasmids/cluster_representatives/protein_clusters_mmseqs/';
  const summaryCards = (fields: string[][]) =>
    fields.flatMap(([label, key]) => {
      const value = data.other_stats[key];
      return typeof value === 'number' ? [[label, value.toLocaleString()]] : [];
    });
  // Section cards always show every stat, with a dash for any missing value.
  const sectionCards = (fields: string[][]) =>
    fields.map(([label, key, to]) => {
      const value = data.other_stats[key];
      return [
        label,
        typeof value === 'number' ? value.toLocaleString() : '–',
        ...(to ? [to] : []),
      ];
    });
  const proteinCounts = [
    'total_proteins_viruses',
    'total_proteins_plasmids',
  ].flatMap((key) => {
    const value = data.other_stats[key];
    return typeof value === 'number' ? [value] : [];
  });
  const totalProteins = proteinCounts.length
    ? proteinCounts.reduce((sum, value) => sum + value, 0)
    : undefined;
  const cards: Record<string, string[][]> = {
    overview: [
      ...summaryCards([
        ['Total sequences', 'total_sequences'],
        ['Viral sequences', 'viral_sequences'],
        ['Prophages', 'prophages'],
        ['Plasmids', 'plasmids'],
        ['Biomes', 'number_of_biomes'],
      ]),
      ...(totalProteins === undefined
        ? []
        : [['Total proteins', totalProteins.toLocaleString()]]),
      ['Last updated', formatDate(data.updated_at)],
    ],
    viruses: sectionCards([
      ['Total sequences', 'unique_sequences'],
      [
        'Cluster representatives sequences',
        'viral_clusters',
        `${base}/viruses#clusters`,
      ],
      ['Total proteins', 'total_proteins_viruses'],
      ['Proteins of cluster representatives', 'total_proteins_viruses_reps'],
    ]),
    plasmids: sectionCards([
      ['Total sequences', 'plasmids'],
      [
        'Cluster representatives sequences',
        'plasmid_clusters',
        `${base}/plasmids#clusters`,
      ],
      ['Total proteins', 'total_proteins_plasmids'],
      ['Proteins of cluster representatives', 'total_proteins_plasmids_reps'],
    ]),
  };
  return (
    <section className="vf-content">
      <Breadcrumbs
        links={[
          { label: 'Home', url: '/' },
          { label: 'MGnify Viruses', url: '/viruses' },
          { label: data.name },
        ]}
      />
      <h2>{data.name}</h2>
      <Tabs
        tabs={[
          { label: 'Overview', to: base },
          { label: 'Viruses', to: `${base}/viruses` },
          { label: 'Plasmids', to: `${base}/plasmids` },
        ]}
      />
      <section className="vf-u-padding__top--400">
        {section === 'overview' && (
          <>
            <ReactMarkdown>{data.description}</ReactMarkdown>
          </>
        )}
        {section === 'viruses' && (
          <p>
            All input catalogue sequences were deduplicated and
            quality-filtered. Viral sequences and prophages are considered
            together as viral entities that were clustered together to generate
            a dereplicated set. Taxonomic classifications, host detection,
            protein functional annotations and the protein catalogue are
            provided for cluster representatives only (
            <ExtLink href="https://github.com/EBI-Metagenomics/metaViraVerse/blob/dev/docs/methods.md">
              methods
            </ExtLink>
            ). All results are available in the Downloads section.
          </p>
        )}
        {section === 'plasmids' && (
          <p>
            All input catalogue sequences were deduplicated and
            quality-filtered. Plasmid sequences were clustered into plasmid
            operational taxonomic units (pOTUs) (
            <ExtLink href="https://github.com/EBI-Metagenomics/metaViraVerse/blob/dev/docs/methods.md#sequences-processing-plasmids">
              methods
            </ExtLink>
            ). Mobility typing, antimicrobial resistance and protein annotations
            are provided for cluster representatives only. All results are
            available in the Downloads section.
          </p>
        )}
        {cards[section] && (
          <section className="vf-card-container vf-card-container__col-4">
            <div className="vf-card-container__inner">
              {cards[section].map(([label, value, to]) => (
                <article
                  className="vf-card vf-card--brand vf-card--bordered"
                  key={label}
                >
                  <div className="vf-card__content vf-stack vf-stack--200">
                    <h3 className="vf-card__heading">
                      {to ? <Link to={to}>{value}</Link> : value}
                    </h3>
                    <p className="vf-card__subheading stat_label">{label}</p>
                  </div>
                </article>
              ))}
              {section === 'overview' && (
                <article className="vf-card vf-card--brand vf-card--bordered">
                  <div className="vf-card__content vf-stack vf-stack--200">
                    <h3 className="vf-card__heading">
                      <ExtLink
                        href={
                          data.pipeline_version
                            ? `${config.virusPipelineRepo}/releases/tag/${data.pipeline_version}`
                            : config.virusPipelineRepo
                        }
                      >
                        Pipeline {data.pipeline_version}
                      </ExtLink>
                    </h3>
                    <p className="vf-card__subheading">View workflow & tools</p>
                  </div>
                </article>
              )}
            </div>
          </section>
        )}
        {section === 'overview' && (
          <LinksSection
            title="Downloads"
            items={[
              {
                title: data.name,
                description:
                  'Viral and plasmid cluster representatives, sequences, taxonomic assignments, host predictions, functional annotations and metadata for the full catalogue.',
                href: data.ftp_url,
                linkText: 'FTP site',
              },
              {
                title: 'README',
                description:
                  'Description of the catalogue files and pipeline notes for this catalogue version.',
                href: `${data.ftp_url.replace(/\/+$/, '')}/README.md`,
                linkText: 'View',
              },
            ]}
          />
        )}
        {['viruses', 'plasmids'].includes(section) && (
          <>
            <Tabs
              tabs={[
                { label: 'Metadata', to: '#' },
                { label: 'Cluster representatives', to: '#clusters' },
                ...(kind === 'viruses'
                  ? [{ label: 'Viral taxonomy', to: '#viral-taxonomy' }]
                  : []),
                { label: 'Host taxonomy', to: '#host-taxonomy' },
                { label: 'Functional annotations', to: '#annotations' },
                { label: 'Protein catalogue', to: '#protein-catalogue' },
                { label: 'Downloads', to: '#downloads' },
              ]}
            />
            <RouteForHash hash="#clusters">
              <FragmentsTable
                key={kind}
                catalogueId={catalogueId}
                kind={kind}
              />
            </RouteForHash>
            <RouteForHash hash="#viral-taxonomy">
              <CatalogueCharts
                downloads={data.downloads ?? []}
                section="viral-taxonomy"
              />
            </RouteForHash>
            <RouteForHash hash="">
              {kind === 'viruses' ? (
                <CatalogueCharts
                  downloads={data.downloads ?? []}
                  section="qc"
                />
              ) : (
                <div className="vf-stack vf-stack--400">
                  <p style={{ marginTop: '1rem' }}>
                    The metadata table table provides information for each
                    plasmid sequence, including its pOTU representative,
                    original source and associated ENA study and sample
                    accessions.
                  </p>
                  {plasmids ? (
                    <div data-cy="plasmid-metadata">
                      <DetailedVisualisationCard
                        title={plasmids.short_description}
                        ftpLink={plasmids.url}
                        ftpLinkLabel={plasmids.url.split('/').pop()}
                        inlineHeader
                        showZoomButton={false}
                      >
                        <CompressedTSVTable
                          download={plasmids}
                          chartViews={plasmidMetadataChartViews}
                          chartButtons
                          initialView="chart"
                        />
                      </DetailedVisualisationCard>
                    </div>
                  ) : (
                    <p>No plasmid metadata file is available.</p>
                  )}
                </div>
              )}
            </RouteForHash>
            <RouteForHash hash="#host-taxonomy">
              <CatalogueCharts
                key={kind}
                downloads={data.downloads ?? []}
                section="host-taxonomy"
                kind={kind}
              />
            </RouteForHash>
            <RouteForHash hash="#annotations">
              <FunctionalAnnotations
                key={kind}
                kind={kind}
                downloads={data.downloads ?? []}
                ftpUrl={data.ftp_url}
              />
            </RouteForHash>
            <RouteForHash hash="#protein-catalogue">
              {kind === 'plasmids' && (
                <p>
                  The protein catalogue was built from the proteins of plasmid
                  cluster representatives, clustered with{' '}
                  <ExtLink href="https://github.com/soedinglab/MMseqs2">
                    MMseqs2
                  </ExtLink>
                  . Proteins of all plasmid sequences can be downloaded from{' '}
                  <ExtLink href={ftpFile('plasmids/plasmids.faa.gz')}>
                    plasmids/plasmids.faa.gz
                  </ExtLink>
                  , and proteins of cluster representatives from{' '}
                  <ExtLink
                    href={ftpFile(
                      'plasmids/cluster_representatives/plasmids.faa.gz'
                    )}
                  >
                    cluster_representatives/plasmids.faa.gz
                  </ExtLink>
                  . This page shows the protein cluster metadata and statistics
                  of the clustering results.
                </p>
              )}
              {kind === 'viruses' && (
                <p>
                  The protein catalogue was built from the proteins of viral
                  cluster representatives, clustered with{' '}
                  <ExtLink href="https://github.com/chg60/PhaMMseqs">
                    PhaMMseqs
                  </ExtLink>
                  . Proteins of all viral sequences can be downloaded for{' '}
                  <ExtLink href={ftpFile('viruses/viral_sequences.faa.gz')}>
                    viruses
                  </ExtLink>{' '}
                  and{' '}
                  <ExtLink href={ftpFile('viruses/prophage.faa.gz')}>
                    prophages
                  </ExtLink>
                  , and proteins of cluster representatives from{' '}
                  <ExtLink href={ftpFile(repProteinsPath)}>
                    viruses.faa.gz
                  </ExtLink>
                  . This page shows the protein cluster metadata and statistics
                  of the clustering results.
                </p>
              )}
              <LinksSection
                title="Useful links"
                items={[
                  {
                    title: 'Protein catalogue results',
                    description: `Protein clusters, cluster statistics and functions from ${
                      kind === 'viruses' ? 'PhaMMseqs' : 'MMseqs2'
                    }.`,
                    href: ftpFile(proteinCataloguePath),
                    linkText: 'FTP site',
                  },
                ]}
              />
              <ProteinCatalogue
                key={kind}
                kind={kind}
                downloads={data.downloads ?? []}
              />
            </RouteForHash>
            <RouteForHash hash="#downloads">
              <h3>{kind === 'viruses' ? 'Viral' : 'Plasmid'} downloads</h3>
              <ExtLink href={data.ftp_url}>Catalogue FTP directory</ExtLink>
              <Downloads
                key={kind}
                downloads={(data.downloads ?? []).filter(
                  (file) =>
                    file.download_group?.startsWith(`${kind}.`) &&
                    // Previewed on the Functional annotations tab instead.
                    file.alias !== ANNOTATED_GFF_ALIAS &&
                    // Plasmid source plots are only shown on Host taxonomy.
                    file.download_group !== 'plasmids.host_taxonomy'
                )}
                downloadName={`${catalogueId}-${kind}`}
                sections={
                  kind === 'viruses'
                    ? viralDownloadSections
                    : plasmidDownloadSections
                }
                fileNameOnly
                folders={downloadFolders}
              />
            </RouteForHash>
          </>
        )}
      </section>
    </section>
  );
};

export default ViralCataloguePage;
