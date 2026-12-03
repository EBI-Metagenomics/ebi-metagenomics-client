import React, { useContext, useMemo, useState } from 'react';
import { groupBy, last, map, sortBy, startCase } from 'lodash-es';
import { toast } from 'react-toastify';
import { Download } from '@/interfaces';
import AnalysisContext from 'pages/Analysis/V2AnalysisContext';

export type DownloadSection = {
  title: string;
  /** download_group values shown in this section, in the API's file order. */
  groups: string[];
  /**
   * Show only one folder card per first-level subfolder of this path (ending
   * in "/"); files directly inside it, or outside it, are left out.
   */
  foldersOf?: string;
};

// Release subfolders of plots for the website, never shown as download cards.
const IGNORED_FOLDERS = ['website'];

const NO_SECTIONS: DownloadSection[] = [];
export type DownloadFolder = { title?: string; description: string };

const NO_FOLDERS: Record<string, DownloadFolder> = {};

type DownloadCard = Download & { isFolder?: boolean };

/** URL of a folder, from the URL and path of a file inside it. */
const folderUrl = (file: Download, folder: string): string =>
  file.url.endsWith(file.alias)
    ? file.url.slice(0, file.url.length - file.alias.length) + folder
    : file.url.replace(/[^/]*$/, '');

interface DownloadsProps {
  downloads?: Array<Download>;
  downloadName?: string;
  /** Sections shown first; files outside them keep the default grouping. */
  sections?: DownloadSection[];
  /** Show only the file name on cards instead of the full path. */
  fileNameOnly?: boolean;
  /**
   * Folder paths (relative, ending in "/") whose files are shown as one card
   * linking to the folder, each with the card's description and optional title.
   */
  folders?: Record<string, DownloadFolder>;
}

function getFileFormat(file: Download): string {
  if (file.file_type && file.file_type !== 'other') {
    return file.file_type.toUpperCase();
  }
  return (
    last(file.alias.replace(/\.gz$/, '').split('.'))?.toUpperCase() || 'File'
  );
}

// TODO: move to a shared string store (also useful in contig browser feature panel)
const nameOverrides: Record<string, string> = {
  amr: 'AMR',
  annotation_summary: 'Annotation Summary',
  antismash: 'antiSMASH',
  bgcs: 'BGCs',
  coding_sequences: 'Coding Sequences',
  crispr: 'CRISPR',
  dada2: 'DADA2',
  dada2_pr2: 'DADA2-PR2',
  dada2_silva: 'DADA2-SILVA',
  dbcan: 'dbCAN',
  dram_distill: 'DRAM Distill',
  eggnog: 'EggNOG',
  genome_properties: 'Genome Properties',
  go: 'GO',
  go_slims: 'GO Slims',
  interpro: 'InterPro',
  itsonedb: 'ITSoneDB',
  kegg: 'KEGG',
  kegg_modules: 'KEGG Modules',
  mobilome_annotation_pipeline: 'Mobilome Annotation Pipeline',
  pfams: 'Pfam',
  pr2: 'PR2',
  quality_control: 'Quality Control',
  rhea_reactions: 'Rhea Reactions',
  rrna: 'rRNA',
  silva_lsu: 'SILVA-LSU',
  silva_ssu: 'SILVA-SSU',
  taxonomy: 'Taxonomy',
  unite: 'UNITE',
  virify: 'VIRify',
};

function formatGroupLabel(group: string): string {
  const lastPart = group.includes('.') ? group.split('.').pop() : group;
  // Normalise to lowercase underscored keys so overrides match regardless of
  // whether the API sends hyphens (DADA2-PR2) or underscores (dada2_pr2).
  const key = (lastPart || group).toLowerCase().replace(/-/g, '_');
  const label = nameOverrides[key] || startCase(key);
  const catalogue = group.split('.')[0];
  return ['viruses', 'plasmids'].includes(catalogue)
    ? `${startCase(catalogue)} · ${label}`
    : label;
}

type GroupedDownloads = {
  category: string;
  subgroups: { label: string; files: Download[] }[];
};

const sayCopied = (message: string) =>
  toast.success(message, {
    position: 'bottom-left',
    autoClose: 5000,
    hideProgressBar: false,
    closeOnClick: true,
    pauseOnHover: true,
    draggable: true,
  });

const shellQuote = (value: string): string =>
  "'" + value.replaceAll("'", `'"'"'`) + "'";

const Downloads: React.FC<DownloadsProps> = ({
  downloads: propDownloads,
  downloadName,
  sections = NO_SECTIONS,
  fileNameOnly = false,
  folders = NO_FOLDERS,
}) => {
  const { overviewData } = useContext(AnalysisContext);
  const downloads = propDownloads ?? overviewData?.downloads;

  const sectioned = useMemo(
    () =>
      sections
        .map(({ title, groups, foldersOf }) => ({
          title,
          foldersOf,
          files: (downloads ?? []).filter((file) =>
            groups.includes(file.download_group)
          ),
        }))
        .filter(({ files }) => files.length),
    [downloads, sections]
  );

  const grouped = useMemo((): GroupedDownloads[] => {
    const sectionGroups = sections.flatMap(({ groups }) => groups);
    const rest = downloads?.filter(
      (file) => !sectionGroups.includes(file.download_group)
    );
    if (!rest?.length) return [];
    const byCategory = groupBy(rest, 'download_type');
    const sortedCategories = sortBy(Object.keys(byCategory));
    return map(sortedCategories, (category) => {
      const catFiles = byCategory[category];
      const bySubgroup = groupBy(catFiles, 'download_group');
      const subgroups = map(bySubgroup, (files, sub) => ({
        label: formatGroupLabel(sub),
        files: sortBy(files, 'short_description'),
      }));
      return {
        category,
        subgroups: sortBy(subgroups, 'label'),
      };
    });
  }, [downloads, sections]);

  const [showCurlScript, setShowCurlScript] = useState(false);

  const accession = downloadName || overviewData?.accession || 'analysis';

  const curlScript = useMemo(() => {
    if (!downloads?.length) return '';
    const lines = downloads.map(
      (dl) =>
        `curl -L --create-dirs -o ${shellQuote(dl.alias)} ${shellQuote(dl.url)}`
    );
    return [
      '#!/bin/bash',
      `# Download all files for ${accession}`,
      `mkdir -p ${shellQuote(accession)} && cd ${shellQuote(accession)}`,
      ...lines,
    ].join('\n');
  }, [downloads, accession]);

  // Files inside a listed folder become one card, placed where the first was.
  // With a root, every first-level subfolder of it is a folder card instead.
  const folderOf = (file: Download, root?: string) => {
    if (!root)
      return Object.keys(folders).find((folder) =>
        file.alias.startsWith(folder)
      );
    if (!file.alias.startsWith(root)) return undefined;
    const [name, ...rest] = file.alias.slice(root.length).split('/');
    if (!rest.length || IGNORED_FOLDERS.includes(name)) return undefined;
    return `${root}${name}/`;
  };
  const toCards = (files: Download[], root?: string): DownloadCard[] =>
    files.flatMap((file, index) => {
      const folder = folderOf(file, root);
      if (!folder) return root ? [] : [file];
      if (
        files.findIndex((other) => folderOf(other, root) === folder) !== index
      )
        return [];
      return [
        {
          ...file,
          isFolder: true,
          url: folderUrl(file, folder),
          alias: folder,
          short_description:
            folders[folder]?.title ?? startCase(folder.split('/').at(-2)),
          long_description: folders[folder]?.description ?? '',
        },
      ];
    });

  const fileCards = (files: Download[], root?: string) => (
    <div className="vf-grid vf-grid__col-3">
      {toCards(files, root).map((file) => {
        const format = file.isFolder ? 'FOLDER' : getFileFormat(file);
        const shownPath = file.isFolder
          ? `${file.alias.split('/').slice(-2, -1)[0]}/`
          : file.alias.split('/').pop();
        return (
          <a
            key={file.url}
            href={file.url}
            aria-label={`${file.isFolder ? 'Open' : 'Download'} ${file.alias}`}
            className="vf-card vf-card--brand vf-card--bordered"
            style={{ textDecoration: 'none', color: 'inherit' }}
            {...(file.isFolder
              ? { target: '_blank', rel: 'noreferrer' }
              : { download: true })}
          >
            <div className="vf-card__content">
              <div className="vf-flag vf-flag--top vf-flag--200">
                <div className="vf-flag__body">
                  <h5 className="vf-card__heading">
                    {file.short_description || file.alias}
                  </h5>
                </div>
                <div className="vf-flag__media">
                  <span className="vf-badge vf-badge--secondary vf-badge--pill">
                    {format}
                  </span>
                </div>
              </div>
              <p className="vf-card__text">{file.long_description}</p>
              <span
                className="vf-card__text vf-text-body--5"
                title={file.alias}
              >
                <code>{fileNameOnly ? shownPath : file.alias}</code>
              </span>
            </div>
          </a>
        );
      })}
    </div>
  );

  if (!downloads?.length) {
    return <p>No downloads available for this analysis.</p>;
  }

  return (
    <div className="vf-stack vf-stack--400">
      <h4>Bulk download</h4>
      <p>
        Copy all the file URLs to your clipboard, or generate a ready-to-use{' '}
        <a
          href="https://en.wikipedia.org/wiki/Curl_(software)"
          target="_blank"
          rel="noreferrer"
          className="vf-link"
        >
          curl
        </a>{' '}
        script to download everything from your terminal.
      </p>
      <div>
        <button
          type="button"
          className="vf-button vf-button--secondary vf-button--sm"
          onClick={() => {
            const urls = downloads.map((dl) => dl.url).join('\n');
            navigator.clipboard.writeText(urls);
            sayCopied('Copied download links to clipboard!');
          }}
        >
          <span className="icon icon-common icon-copy" /> Copy download links
        </button>
        <button
          type="button"
          className="vf-button vf-button--secondary vf-button--sm"
          onClick={() => {
            navigator.clipboard.writeText(curlScript);
            sayCopied('Copied curl script to clipboard!');
          }}
        >
          <span className="icon icon-common icon-copy" /> Copy curl script
        </button>
        <button
          type="button"
          className="vf-button vf-button--secondary vf-button--sm"
          onClick={() => setShowCurlScript(!showCurlScript)}
        >
          <span className="icon icon-common icon-tool" />{' '}
          {showCurlScript ? 'Hide' : 'Show'} curl script
        </button>
      </div>
      {showCurlScript && (
        <div className="vf-code-example">
          <pre className="vf-code-example__pre">{curlScript}</pre>
          <button
            type="button"
            className="vf-button vf-button--tertiary vf-button--sm"
            onClick={() => {
              navigator.clipboard.writeText(curlScript);
              sayCopied('Copied curl script to clipboard!');
            }}
          >
            Copy
          </button>
        </div>
      )}
      {sectioned.map(({ title, files, foldersOf }) => (
        <section key={title}>
          <h3>
            <span aria-hidden="true" style={{ marginRight: '0.5rem' }}>
              •
            </span>
            {title}
          </h3>
          {fileCards(files, foldersOf)}
        </section>
      ))}
      {grouped.map(({ category, subgroups }) => {
        return (
          <section key={category}>
            <h3>{category}</h3>
            {subgroups.map(({ label, files }) => {
              const showSubheading = subgroups.length > 1;
              return (
                <div key={label} className="vf-stack vf-stack--200">
                  {showSubheading && (
                    <h4 className="vf-u-margin__top--400 download-subgroup-heading">
                      {label}
                    </h4>
                  )}
                  {fileCards(files)}
                </div>
              );
            })}
          </section>
        );
      })}
    </div>
  );
};

export default Downloads;
