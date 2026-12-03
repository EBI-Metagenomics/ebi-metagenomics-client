import { openPage } from '../util/util';

const version = 'v1.0';
const catalogue = {
  catalogue_id: version, name: 'MGnify Viruses v1.0', version: '1.0', description: 'Marine catalogue fixture', biome: 'Marine',
  ftp_url: 'http://localhost:5055/viral-test/', pipeline_version: '', updated_at: '2026-11-23T10:00:00Z', fragment_count: 1, cluster_count: 1,
  total_sequence_count: 2, virus_count: 1, prophage_count: 0, plasmid_count: 1, other_stats: {}, downloads: [],
};
const representative = { accession: 'MGYV0000104487', catalogue_id: version, length: 12842, cluster_size: 2, source_types: ['genome'], completeness: 75, contamination: 1, checkv_quality: 'Medium-quality', sequence_type: 'virus' };
const plasmid = { ...representative, accession: 'MGYV0000022586', sequence_type: 'plasmid', cluster_size: 1, completeness: null, contamination: null, checkv_quality: '' };
const rows = [
  { ID: representative.accession, Original_ID: 'MGYG000442973_10|viral_sequence-1:12842', Cluster_rep: representative.accession, Source: 'genome', Source_sample: 'SAMEA119408115', Source_project: 'ERP174490', Source_analysis: 'MGYA00000002' },
  { ID: 'MGYV0000022715', Original_ID: 'MGYG000449800_185', Cluster_rep: representative.accession, Source: 'genome', Source_sample: 'SAMD00362163', Source_project: 'PRJDB11811', Source_analysis: '' },
];

describe('MGnify Viruses releases and raw cluster metadata', () => {
  beforeEach(() => {
    cy.intercept('GET', '**/viruses/catalogues/latest', catalogue).as('latest');
    cy.intercept('GET', `**/viruses/catalogues/${version}`, catalogue).as('catalogue');
    cy.intercept('GET', `**/viruses/catalogues/${version}/fragments?*`, req => {
      const params = new URL(req.url).searchParams;
      if (params.get('source_type') === 'analysis') req.alias = params.has('completeness_min') ? 'sourceFiltered' : 'rangeCleared';
      req.reply({ count: 1, items: [params.get('kind') === 'plasmids' ? plasmid : representative] });
    }).as('representatives');
    cy.intercept('GET', `**/viruses/catalogues/${version}/fragments/*`, req => {
      const isPlasmid = req.url.endsWith(plasmid.accession);
      req.reply({ ...(isPlasmid ? plasmid : representative), metadata_rows: isPlasmid ? [{ ID: plasmid.accession, Source: 'genome', Cluster_rep: plasmid.accession, Source_sample: 'SAMEA119408115' }] : rows, metadata_url: `http://localhost:5055/viral-test/${isPlasmid ? 'plasmids' : 'viruses'}-all-metadata.tsv.gz` });
    }).as('detail');
  });

  it('opens the live release directly from the navigation', () => {
    openPage('browse/studies');
    cy.get('#viruses-link').click();
    cy.wait('@latest');
    cy.location('pathname').should('equal', `/metagenomics/viruses/${version}`);
    cy.get('h2').should('contain', catalogue.name);
    cy.get('.vf-tabs__list').first().find('a').then($links => {
      expect([...$links].map(link => link.textContent)).to.deep.equal(['Overview', 'Viruses', 'Plasmids']);
    });
  });

  it('keeps cards and file views within their catalogue folder', () => {
    const files = [
      'viruses/viruses-all-metadata.tsv.gz',
      'viruses/cluster_representatives/functional_annotation/amr/viruses.tsv',
      'viruses/cluster_representatives/functional_annotation/lifestyle/viruses.bacphlip.gz',
      'plasmids/cluster_representatives/functional_annotation/amr/plasmids.tsv',
    ].map((alias, index) => ({
      alias, url: `http://localhost:5055/viral-test/section-${index}.tsv`,
      file_type: 'tsv', download_type: 'Functional analysis', download_group: alias.split('/')[0],
      short_description: `File ${index}`, long_description: '', index_files: null,
    }));
    cy.intercept('GET', `**/viruses/catalogues/${version}`, {
      ...catalogue, downloads: files,
      other_stats: {
        total_sequences: 3, unique_sequences: 3, viral_clusters: 2,
        total_proteins_viruses: 10, total_proteins_viruses_reps: 7, total_proteins_plasmids: 2,
      },
    });
    files.forEach(file => cy.intercept('GET', file.url, {
      body: 'ID\tSequence_length\tcheckv_quality\tSource_of_prediction\tdrug_class\tgene_symbol\nrep1\t1000\tComplete\tgeNomad\tbeta-lactam\tgeneA\n',
    }));
    openPage(`viruses/${version}`);
    cy.get('.stat_label').should('contain', 'Total proteins').and('contain', 'Total sequences')
      .and('not.contain', 'Virus representatives').and('not.contain', 'Plasmid representatives');
    cy.get('.compressed-tsv-table').should('not.exist');
    cy.get('.vf-tabs').first().then($tabs => {
      cy.get('.vf-card').first().then($card => {
        expect($tabs[0].compareDocumentPosition($card[0]) & Node.DOCUMENT_POSITION_FOLLOWING).to.be.greaterThan(0);
      });
    });
    cy.contains('a.vf-tabs__link', 'Viruses').click();
    cy.get('.stat_label').should('contain', 'Cluster representatives sequences').and('contain', 'Proteins of cluster representatives')
      .and('not.contain', 'Plasmid representatives').and('not.contain', 'Version');
    cy.contains('a.vf-tabs__link', 'Metadata').should('have.class', 'is-active');
    cy.get('[data-cy=viral-chart-checkv-quality]').should('contain', 'File 0');
    cy.get('[data-cy=viral-chart-checkv-quality]').within(() => {
      cy.contains('button', 'CheckV quality').should('have.attr', 'aria-pressed', 'true');
      cy.get('.highcharts-pie-series').should('exist');
      cy.contains('button', 'Sequence lengths').click().should('have.attr', 'aria-pressed', 'true');
      cy.get('.highcharts-column-series').should('exist');
      cy.contains('button', 'Prediction methods').click();
      cy.get('.highcharts-column-series').should('exist');
      cy.contains('button', 'Chart views').click();
      cy.contains('[role=option]', 'Pie chart').click();
      cy.get('.highcharts-pie-series').should('exist');
    });
    cy.get('.compressed-tsv-table').should('have.length', 1);
    // Functional annotations show the released statistics, not per-tool files.
    cy.contains('a.vf-tabs__link', 'Functional annotations').click();
    cy.contains('No functional annotation files are available.').should('be.visible');
    cy.contains('File 1').should('not.exist');
    cy.contains('File 3').should('not.exist');
    cy.contains('a.vf-tabs__link', 'Plasmids').click();
    cy.get('.stat_label').should('contain', 'Cluster representatives sequences').and('contain', 'Proteins of cluster representatives')
      .and('not.contain', 'Virus representatives');
    cy.contains('a.vf-tabs__link', 'Functional annotations').click();
    cy.contains('No functional annotation files are available.').should('be.visible');
    cy.contains('File 3').should('not.exist');
  });

  it('shows the exact cluster rows with accession enrichment and source link', () => {
    openPage(`viruses/${version}/viruses#clusters`);
    cy.wait('@representatives');
    cy.contains('.mg-table a', representative.accession).click();
    cy.wait('@detail');
    cy.get('dl').should('not.exist');
    cy.get('tbody tr').should('have.length', 2);
    cy.contains('a', 'MGYG000442973').should('have.attr', 'href', '/metagenomics/genomes/MGYG000442973');
    cy.get('thead').should('contain', 'Original_ID').and('not.contain', 'Source_analysis');
    cy.contains('a', 'SAMEA119408115').should('have.attr', 'href', 'https://www.ebi.ac.uk/ena/browser/view/SAMEA119408115');
    cy.contains('a', 'ERP174490').should('have.attr', 'href', 'https://www.ebi.ac.uk/ena/browser/view/ERP174490');
    cy.contains('a', 'PRJDB11811').should('have.attr', 'href', 'https://www.ebi.ac.uk/ena/browser/view/PRJDB11811');
    cy.contains('a', 'viruses-all-metadata.tsv.gz').should('have.attr', 'href', 'http://localhost:5055/viral-test/viruses-all-metadata.tsv.gz');
    cy.get('[data-cy=emg-table-download-button]').click();
    cy.readFile(`${Cypress.config('downloadsFolder')}/${representative.accession}-cluster-metadata.tsv`).then((text) => {
      const lines = text.trim().split('\n').map((line) => line.split('\t'));
      expect(lines[0]).to.deep.equal(['ID', 'Original_ID', 'Cluster_rep', 'Source_sample', 'Source_project']);
      expect(lines).to.have.length(3);
      expect(lines[2][0]).to.equal('MGYV0000022715');
    });
  });

  it('opens plasmid representatives with their smaller metadata table', () => {
    openPage(`viruses/${version}/plasmids#clusters`);
    cy.wait('@representatives').its('request.url').should('contain', 'kind=plasmids');
    cy.get('thead').should('not.contain', 'CheckV');
    cy.contains('.mg-table a', plasmid.accession).click();
    cy.wait('@detail');
    cy.get('h2').should('contain', 'Plasmid cluster representative');
    cy.get('tbody tr').should('have.length', 1);
    cy.contains('a', 'plasmids-all-metadata.tsv.gz').should('be.visible');
  });

  it('keeps numeric filters in the URL and resets pagination after source changes', () => {
    openPage(`viruses/${version}/viruses?page=2&completeness_min=20&completeness_max=90&contamination_max=5#clusters`);
    cy.wait('@representatives').its('request.url').should('contain', 'completeness_min=20');
    cy.get('#completeness-filter').should('be.checked');
    cy.get('#viral-source').select('analysis');
    cy.wait('@sourceFiltered').then(({ request }) => {
      const params = new URL(request.url).searchParams;
      expect(params.get('page')).to.equal('1');
      expect(params.get('source_type')).to.equal('analysis');
      expect(params.get('contamination_max')).to.equal('5');
    });
    cy.get('#completeness-filter').uncheck({ force: true });
    cy.wait('@rangeCleared').its('request.url').should('not.contain', 'completeness_min');
  });

  it('shows functional annotation downloads as one folder card', () => {
    const file = (alias, group) => ({ alias, url: `http://localhost:5055/ftp/${alias}`, file_type: 'tsv', download_type: 'Functional analysis', download_group: group, short_description: alias.split('/').pop(), long_description: '', index_files: null });
    const hmmer = 'viruses/cluster_representatives/functional_annotation/hmmer';
    const files = [
      file(`${hmmer}/VOG_summary.tsv.gz`, 'viruses.functional_annotation'),
      file(`${hmmer}/PFAM_summary.tsv.gz`, 'viruses.functional_annotation'),
      file('viruses/cluster_representatives/functional_annotation/amr/viruses.tsv', 'viruses.antimicrobial_resistance'),
      file('viruses/cluster_representatives/functional_annotation/loose_summary.tsv', 'viruses.functional_annotation'),
      file('viruses/cluster_representatives/functional_annotation/website/annotation_plot.html', 'viruses.functional_annotation'),
      file('viruses/cluster_representatives/functional_annotation/new_tool/results.tsv', 'viruses.functional_annotation'),
      file('viruses/cluster_representatives/taxonomy/genomad/viruses.tsv', 'viruses.viral_taxonomy'),
      file('viruses/cluster_representatives/taxonomy/genomad/genomad_krona.html', 'viruses.viral_taxonomy'),
      file('viruses/cluster_representatives/taxonomy/vitap/vitap_krona.html', 'viruses.viral_taxonomy'),
      file('viruses/cluster_representatives/host_detection/iphop/iphop_genus.csv', 'viruses.host_taxonomy'),
      file('viruses/cluster_representatives/host_detection/spacepharer/custom_chosen_host.tsv', 'viruses.host_taxonomy'),
      file('viruses/cluster_representatives/host_detection/source_genomes/website/viruses_reps_source_reduced_krona.html', 'viruses.host_taxonomy'),
    ];
    cy.intercept('GET', `**/viruses/catalogues/${version}`, { ...catalogue, downloads: files });
    openPage(`viruses/${version}/viruses#downloads`);
    const folder = `a[href="http://localhost:5055/ftp/${hmmer}/"]`;
    cy.get(folder).should('have.length', 1).and('not.have.attr', 'download');
    cy.get(folder).should('have.attr', 'target', '_blank');
    cy.get(folder).within(() => {
        cy.contains('.vf-badge', 'FOLDER');
        cy.contains('HMMER annotations');
        cy.contains('HMMER functional annotation results and summaries, grouped by database.');
        cy.contains('code', 'hmmer/');
      });
    cy.get(`a[href="${files[0].url}"]`).should('not.exist');
    cy.get(`a[href="${files[2].url}"]`).should('not.exist');
    const ftp = 'http://localhost:5055/ftp/viruses/cluster_representatives';
    const cardsIn = (title) => cy.contains('section > h3', title).parent().find('.vf-grid > a');
    cardsIn('Taxonomy assignment').should(($cards) => {
      expect([...$cards].map((card) => card.getAttribute('href'))).to.deep.equal([`${ftp}/taxonomy/genomad/`, `${ftp}/taxonomy/vitap/`]);
      expect([...$cards].map((card) => card.querySelector('.vf-badge').textContent)).to.deep.equal(['FOLDER', 'FOLDER']);
    });
    cardsIn('Host detection').should(($cards) => {
      expect([...$cards].map((card) => card.getAttribute('href'))).to.deep.equal([
        `${ftp}/host_detection/iphop/`, `${ftp}/host_detection/spacepharer/`, `${ftp}/host_detection/source_genomes/`,
      ]);
    });
    cardsIn('Functional annotation').should(($cards) => {
      expect([...$cards].map((card) => card.querySelector('h5').textContent)).to.deep.equal(['HMMER annotations', 'AMR', 'New Tool']);
      expect([...$cards].map((card) => card.getAttribute('href'))).to.deep.equal([
        `http://localhost:5055/ftp/${hmmer}/`,
        'http://localhost:5055/ftp/viruses/cluster_representatives/functional_annotation/amr/',
        'http://localhost:5055/ftp/viruses/cluster_representatives/functional_annotation/new_tool/',
      ]);
    });
  });

  it('lays out plasmid downloads in the same sections as viral downloads', () => {
    const ftp = 'http://localhost:5055/ftp/';
    const file = (alias, group) => ({ alias, url: `${ftp}${alias}`, file_type: 'tsv', download_type: 'Functional analysis', download_group: group, short_description: alias.split('/').pop(), long_description: '', index_files: null });
    const reps = 'plasmids/cluster_representatives';
    const files = [
      file(`${reps}/protein_clusters_mmseqs/website/plasmids_clustering_stats.tsv`, 'plasmids.protein_catalogue'),
      file(`${reps}/functional_annotation/amr/plasmids.tsv`, 'plasmids.functional_annotation'),
      file(`${reps}/functional_annotation/website/plasmids_reps_annotation_stats.tsv`, 'plasmids.functional_annotation'),
      file(`${reps}/host_detection/source_genomes/website/plasmids_reps_source_reduced_krona.html`, 'plasmids.host_taxonomy'),
      file(`${reps}/plasmids.fasta.gz`, 'plasmids.coding_sequences'),
      file(`${reps}/plasmids.faa.gz`, 'plasmids.coding_sequences'),
      file(`${reps}/plasmids_annotated.gff`, 'plasmids.coding_sequences'),
      file('plasmids/plasmids.gff.gz', 'plasmids.all_sequences'),
      file('plasmids/plasmids.fna.gz', 'plasmids.all_sequences'),
      file('plasmids/plasmids.faa.gz', 'plasmids.all_sequences'),
      file('plasmids/plasmids-all-metadata.tsv.gz', 'plasmids.metadata'),
    ];
    cy.intercept('GET', `**/viruses/catalogues/${version}`, { ...catalogue, downloads: files });
    openPage(`viruses/${version}/plasmids#downloads`);
    cy.get('section > h3').should(($headings) => {
      expect([...$headings].map((heading) => heading.textContent.replace('•', '').trim())).to.deep.equal([
        'Metadata', 'Plasmids', 'Cluster representatives', 'Functional annotation', 'Protein catalogue',
      ]);
    });
    const cardsIn = (title) => cy.contains('section > h3', title).parent().find('.vf-grid > a');
    const hrefs = ($cards) => [...$cards].map((card) => card.getAttribute('href'));
    cardsIn('Metadata').should(($cards) => expect(hrefs($cards)).to.deep.equal([files[10].url]));
    cardsIn('Plasmids').should(($cards) => expect(hrefs($cards)).to.deep.equal([files[7].url, files[8].url, files[9].url]));
    cardsIn('Cluster representatives').should(($cards) => expect(hrefs($cards)).to.deep.equal([files[4].url, files[5].url, files[6].url]));
    cardsIn('Functional annotation').should(($cards) => expect(hrefs($cards)).to.deep.equal([`${ftp}${reps}/functional_annotation/`]));
    cardsIn('Protein catalogue').should(($cards) => expect(hrefs($cards)).to.deep.equal([`${ftp}${reps}/protein_clusters_mmseqs/`]));
    cy.get(`a[href="${files[3].url}"]`).should('not.exist');
  });

  it('shows released Sankey and Krona pages chosen by taxonomy tool and view', () => {
    const files = ['genomad', 'vitap'].flatMap(db => ['sankey', 'krona'].map(plot => ({
      alias: `viruses/cluster_representatives/taxonomy/${db}/${db}_${plot}.html`, url: `http://localhost:5055/viral-test/${db}-${plot}.html`, file_type: 'html', download_type: 'Taxonomic analysis', download_group: 'viruses.viral_taxonomy', short_description: `${db} ${plot}`, long_description: '', index_files: null,
    })));
    cy.intercept('GET', `**/viruses/catalogues/${version}`, { ...catalogue, downloads: files });
    files.forEach(file => cy.intercept('GET', file.url, { body: `<html><body>${file.short_description} page</body></html>` }));
    openPage(`viruses/${version}/viruses#viral-taxonomy`);
    cy.get('[data-cy=viral-taxonomy-visualisation]').within(() => {
      cy.contains('summary', 'Taxonomy tool');
      cy.contains('summary', 'Taxonomy view');
      cy.get('ul[aria-label="Taxonomy tool"] button').should('have.length', 2);
      cy.contains('button', 'geNomad').should('have.attr', 'aria-pressed', 'true');
      cy.contains('button', 'Sankey').should('have.attr', 'aria-pressed', 'true');
      cy.get('iframe[title="genomad sankey"]').should('have.attr', 'src', 'http://localhost:5055/viral-test/genomad-sankey.html');
      cy.contains('button', 'Krona').click();
      cy.get('iframe[title="genomad krona"]').should('have.attr', 'srcdoc').and('contain', 'genomad krona page');
      cy.contains('button', 'VITAP').click();
      cy.get('iframe[title="vitap krona"]').should('exist');
      cy.get('iframe[title="genomad krona"]').should('not.exist');
      cy.contains('button', 'Sankey').click();
      cy.get('iframe[title="vitap sankey"]').should('exist');
    });
  });
});
