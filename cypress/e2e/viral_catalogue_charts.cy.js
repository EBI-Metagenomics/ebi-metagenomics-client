import { openPage } from '../util/util';

const catalogueId = 'test-viral-charts';
const taxonomyFile = (database) => ({
  alias: `viruses/cluster_representatives/taxonomy/${database}/viruses_${database}_taxonomy_counts.tsv`,
  url: `http://localhost:5055/viral-test/${database}.tsv`,
  file_type: 'tsv', download_type: 'Taxonomic analysis', download_group: 'viruses.taxonomy',
  short_description: database, long_description: `${database} taxonomy`, index_files: null,
});
const catalogue = {
  catalogue_id: catalogueId, name: 'Viral chart test', description: 'Small taxonomy data',
  version: '1.0', biome: 'Marine', updated_at: '2026-11-18T10:00:00Z',
  fragment_count: 5, cluster_count: 5, virus_count: 5, provirus_count: 0, prophage_count: 0,
  plasmid_count: 0, ftp_url: 'https://example.test/catalogue/', pipeline_version: '', other_stats: {},
};

describe('Viral taxonomy Sankeys', () => {
  it('aggregates lineage edges and keeps repeated names under separate parents', () => {
    const files = ['genomad', 'viphogs', 'vitap'].map(taxonomyFile);
    cy.intercept('GET', `**/viruses/catalogues/${catalogueId}`, { ...catalogue, downloads: files });
    files.forEach((file) => cy.intercept('GET', file.url, {
      body: '2\tViruses\tRealm A\tUnclassified\n3\tViruses\tRealm B\tUnclassified\n1\tViruses\tRealm A\tFamily A\n',
    }));
    openPage(`viruses/${catalogueId}/viruses#viral-taxonomy`);
    cy.get('#viral-chart').should('not.exist');
    cy.contains('a.vf-tabs__link', 'Viral taxonomy').should('have.class', 'is-active');
    cy.contains('button[role=tab]', 'geNomad').should('have.class', 'is-active');
    cy.get('[data-cy=viral-chart-genomad-taxonomy] .highcharts-container').should('be.visible');
    cy.get('[data-cy=viral-chart-viphog-taxonomy]').should('not.exist');
    cy.contains('button[role=tab]', 'ViPhOG').click();
    cy.get('[data-cy=viral-chart-viphog-taxonomy] .highcharts-container').should('be.visible');
    cy.get('[data-cy=viral-chart-genomad-taxonomy]').should('not.exist');
    cy.contains('button[role=tab]', 'VITAP').click();
    cy.get('[data-cy=viral-chart-vitap-taxonomy] .highcharts-container').should('be.visible');
    cy.contains('button[role=tab]', 'geNomad').click();
    cy.get('[data-cy=viral-chart-genomad-taxonomy] .highcharts-node').should(($nodes) => {
      const nodes = [...$nodes].map((element) => element.point);
      const unclassified = nodes.filter((node) => node.name === 'Unclassified');
      expect(unclassified).to.have.length(2);
      expect(new Set(unclassified.map((node) => node.id)).size).to.equal(2);
      const root = nodes.find((node) => node.name === 'All sequences');
      expect(root.sum).to.equal(6);
      expect(nodes.find((node) => node.name === 'Realm A').sum).to.equal(3);
    });
    cy.get('[data-cy=viral-chart-genomad-taxonomy]').within(() => {
      cy.contains('button', 'Table view').click();
      cy.get('tbody tr').should('have.length', 3).first().should('contain.text', '2').and('contain.text', 'Realm A');
      cy.contains('button', 'Chart view').click();
      cy.get('.highcharts-node').should('have.length.greaterThan', 2);
    });
  });

  it('shows a file error for an unavailable taxonomy export', () => {
    const file = taxonomyFile('genomad');
    cy.intercept('GET', `**/viruses/catalogues/${catalogueId}`, { ...catalogue, downloads: [file] });
    cy.intercept('GET', file.url, { statusCode: 404 });
    openPage(`viruses/${catalogueId}/viruses#viral-taxonomy`);
    cy.get('[role=alert]').should('contain.text', '404');
  });

  it('shows representative source and predicted hosts as separate Sankeys', () => {
    const names = [
      'viruses/viruses-all-metadata.tsv.gz',
      'viruses/cluster_representatives/host_detection/spacepharer/custom_chosen_host.tsv',
      'viruses/cluster_representatives/host_detection/iphop/iphop_genus.csv',
      'viruses/cluster_representatives/host_detection/iphop/iphop_genome.csv',
      'viruses/cluster_representatives/protein_clusters_phammseqs/website/viruses_clustering_stats.tsv',
      'viruses/cluster_representatives/host_detection/spacepharer/website/spacepharer_reduced_krona.html',
    ];
    const files = names.map((alias, i) => ({ ...taxonomyFile('host'), alias, url: `http://localhost:5055/viral-test/host-${i}.tsv`, short_description: `Friendly file ${i}`, long_description: `Readable description ${i}` }));
    cy.intercept('GET', `**/viruses/catalogues/${catalogueId}`, { ...catalogue, downloads: files });
    cy.intercept('GET', files[0].url, { body: 'ID\tCluster_rep\tSource\tSource_lineage\nrep1\trep1\tgenome\tBacteria;Alpha\nmember1\trep1\tgenome\tBacteria;Member\nrep2\trep2\tgenome\tBacteria;Beta\nrep3\trep3\tanalysis\tBacteria;Assembly\n' });
    cy.intercept('GET', files[1].url, { body: 'viral_seq\thost_lineage\nr1\tBacteria;Host A\nr2\tBacteria;Host B\n' });
    cy.intercept('GET', files[2].url, { body: 'Virus,Host genus\nr1,"Bacteria;Alpha, genus"\n' });
    cy.intercept('GET', files[3].url, { body: 'Virus,Host taxonomy\nr1,Bacteria;Host species\n' });
    cy.intercept('GET', files[4].url, { body: 'metric\tvalue\nclustering_tool\tPhaMMseqs\nn_proteins\t10\n' });
    cy.intercept('GET', files[5].url, { body: '<html><body>Released CRISPR Krona</body></html>' });
    openPage(`viruses/${catalogueId}/viruses#host-taxonomy`);
    cy.contains('a.vf-tabs__link', 'Overview').should('be.visible');
    cy.contains('a.vf-tabs__link', 'Host taxonomy').should('have.class', 'is-active');
    cy.get('[data-cy=host-taxonomy-visualisation]').within(() => {
      cy.contains('summary', 'Taxonomy source');
      cy.contains('summary', 'Taxonomy view');
      cy.contains('button', 'Source taxonomy').should('have.attr', 'aria-pressed', 'true');
      cy.contains('button', 'Sankey').should('have.attr', 'aria-pressed', 'true');
    });
    cy.get('button[role=tab]').should('not.exist');
    cy.get('[data-cy=viral-chart-crispr-host-predictions]').should('not.exist');
    cy.get('[data-cy=viral-chart-source-taxonomy] .highcharts-node').should(($nodes) => {
      const nodes = [...$nodes].map((element) => element.point);
      expect(nodes.find((node) => node.name === 'All occurrences').sum).to.equal(2);
      expect(nodes.map((node) => node.name)).not.to.include('Member');
      expect(nodes.map((node) => node.name)).not.to.include('Assembly');
    });
    cy.get(`[data-cy=viral-chart-source-taxonomy] a[href="${files[0].url}"]`).first().should('have.text', files[0].url.split('/').pop());
    cy.contains('Readable description 0').should('be.visible');
    const nav = (label) => cy.get('[data-cy=host-taxonomy-visualisation] .taxonomy-nav').contains('button', label);
    nav('CRISPR host predictions').click();
    cy.get('[data-cy=viral-chart-source-taxonomy]').should('not.exist');
    cy.get('[data-cy=viral-chart-crispr-host-predictions] .highcharts-node').should(($nodes) => {
      expect([...$nodes].find((element) => element.point.name === 'All predictions').point.sum).to.equal(2);
    });
    nav('Krona').click();
    cy.get('[data-cy=viral-chart-crispr-host-predictions]').should('not.exist');
    cy.get(`iframe[title="${files[5].short_description}"]`)
      .should('have.attr', 'srcdoc')
      .and('contain', 'Released CRISPR Krona');
    nav('iPHoP predicted host genomes').click();
    cy.contains('.no-content-message', 'No Krona plot was released for iPHoP predicted host genomes');
    nav('Sankey').click();
    cy.get('[data-cy=viral-chart-iphop-predicted-host-genomes] .highcharts-container').should('be.visible');
    nav('iPHoP predicted host genera').click();
    cy.get('[data-cy=viral-chart-iphop-predicted-host-genera] .highcharts-node').should(($nodes) => {
      expect([...$nodes].map((element) => element.point.name)).to.include('Alpha, genus');
    });
    cy.get('[data-cy=viral-chart-iphop-predicted-host-genera]').within(() => {
      cy.contains('button', 'Table view').click();
      cy.get('tbody tr').should('have.length', 1).and('contain.text', 'Alpha, genus');
    });
    cy.contains('a.vf-tabs__link', 'Protein catalogue').click();
    cy.get('.compressed-tsv-table tbody tr').should('have.length', 2).first().should('contain.text', 'PhaMMseqs');
    cy.get(`a[href="${files[4].url}"]`).first().should('have.text', files[4].url.split('/').pop());
  });

  it('shows protein cluster statistics files and plasmid metadata', () => {
    const folder = 'viruses/cluster_representatives/protein_clusters_phammseqs/website/';
    const statsFiles = [
      'viruses_clustering_stats', 'viruses_top_functions',
      'viruses_cluster_size_distribution', 'viruses_cluster_function_purity',
    ].map((name) => ({
      ...taxonomyFile('protein'), alias: `${folder}${name}.tsv`,
      url: `http://localhost:5055/viral-test/${name}.tsv`, short_description: name,
    }));
    const plasmidFile = {
      ...taxonomyFile('protein'), alias: 'plasmids/plasmids-all-metadata.tsv.gz',
      url: 'http://localhost:5055/viral-test/protein-plasmid-1.tsv',
    };
    const files = [...statsFiles, plasmidFile];
    cy.intercept('GET', `**/viruses/catalogues/${catalogueId}`, { ...catalogue, downloads: files });
    statsFiles.forEach((file) => cy.intercept('GET', file.url, { fixture: `viral-protein-catalogue/${file.url.split('/').pop()}` }));
    cy.intercept('GET', plasmidFile.url, {
      body: 'ID\tCluster_rep\tSequence_length\tSource_lineage\np1\tp1\t1000\tBacteria;Alpha\np2\tp1\t7000\tBacteria;Alpha\np3\tp3\t20000\tBacteria;Beta\n',
    });
    openPage(`viruses/${catalogueId}/viruses#protein-catalogue`);
    cy.contains('p', 'Protein catalogue files are available').should('not.exist');
    cy.contains('h3', 'Useful links').should('exist');
    cy.contains('a', 'FTP site').should('have.attr', 'href', 'https://example.test/catalogue/viruses/cluster_representatives/protein_clusters_phammseqs/');
    const nav = (label) => cy.get('[data-cy=protein-catalogue-visualisation] .taxonomy-nav').contains('button', label);
    cy.get('[data-cy=protein-catalogue-visualisation] .taxonomy-nav').should('contain.text', 'Cluster statistics').and('not.contain.text', 'Taxonomy view');
    nav('Clustering summary').should('have.attr', 'aria-pressed', 'true');
    cy.contains('button', 'Chart view').should('not.exist');
    cy.get('.compressed-tsv-table tbody tr').should('have.length', 9).first().should('contain.text', 'PhaMMseqs');
    nav('Top protein functions').click();
    cy.get('.highcharts-series-0 .highcharts-point').should(($points) => {
      expect($points).to.have.length(9);
      expect($points[0].point.category).to.equal('Adaptive-response sensory-kinase SasA');
      expect($points[0].point.y).to.equal(3643);
    });
    nav('Cluster size distribution').click();
    cy.get('.highcharts-series-0 .highcharts-point').should(($points) => {
      const points = [...$points].map((element) => [element.point.category, element.point.y]);
      expect(points.slice(0, 6)).to.deep.equal([['1', 1258388], ['2', 203498], ['3', 85377], ['4', 48407], ['5', 31716], ['6–10', 22429 + 16884 + 13054 + 10599]]);
    });
    nav('Cluster function purity').click();
    cy.get('.highcharts-series-0 .highcharts-point').should(($points) => {
      const points = [...$points].map((element) => [element.point.category, element.point.y]);
      expect(points).to.deep.equal([['0–0.2', 2], ['0.2–0.4', 2], ['0.4–0.6', 0], ['0.6–0.8', 0], ['0.8–1', 2], ['1 (single function)', 3]]);
    });
    cy.contains('button', 'Table view').click();
    cy.get('.compressed-tsv-table tbody tr').should('have.length', 9);
    cy.contains('a.vf-tabs__link', 'Plasmids').click();
    cy.contains('a.vf-tabs__link', 'Metadata').should('have.class', 'is-active');
    cy.contains('button', 'Sequence lengths').should('have.attr', 'aria-pressed', 'true');
    cy.get('.highcharts-container').should('be.visible');
    cy.contains('button', 'Cluster sizes').click();
    cy.get('.highcharts-series-0 .highcharts-point').should(($points) => {
      expect([...$points].map((element) => [element.point.category, element.point.y])).to.deep.equal([
        ['1', 1], ['2', 1],
      ]);
    });
    cy.contains('a.vf-tabs__link', 'Host taxonomy').click();
    cy.get('.highcharts-node').should(($nodes) => {
      expect([...$nodes].find((element) => element.point.name === 'All plasmids').point.sum).to.equal(3);
    });
  });

  it('shows plasmid protein cluster statistics in their own protein catalogue tab', () => {
    const folder = 'plasmids/cluster_representatives/protein_clusters_mmseqs/website/';
    const files = [
      'plasmids_clustering_stats', 'plasmids_top_functions',
      'plasmids_cluster_size_distribution', 'plasmids_cluster_function_purity',
    ].map((name) => ({
      ...taxonomyFile('protein'), alias: `${folder}${name}.tsv`, download_group: 'plasmids.protein_catalogue',
      url: `http://localhost:5055/viral-test/${name}.tsv`, short_description: name,
    }));
    cy.intercept('GET', `**/viruses/catalogues/${catalogueId}`, { ...catalogue, downloads: files });
    files.forEach((file) => cy.intercept('GET', file.url, { fixture: `viral-protein-catalogue/${file.url.split('/').pop()}` }));
    openPage(`viruses/${catalogueId}/plasmids#protein-catalogue`);
    cy.contains('a.vf-tabs__link', 'Protein catalogue').should('have.class', 'is-active');
    cy.contains('p', 'proteins of plasmid cluster representatives').should('contain.text', 'MMseqs2');
    cy.contains('a', 'FTP site').should('have.attr', 'href', 'https://example.test/catalogue/plasmids/cluster_representatives/protein_clusters_mmseqs/');
    const nav = (label) => cy.get('[data-cy=protein-catalogue-visualisation] .taxonomy-nav').contains('button', label);
    nav('Clustering summary').should('have.attr', 'aria-pressed', 'true');
    cy.get('.compressed-tsv-table tbody tr').should('have.length', 9).first().should('contain.text', 'MMseqs2');
    cy.get('.protein-clustering-summary td').first().should('have.css', 'font-size', '16px');
    cy.get('.protein-clustering-summary tbody tr').first().find('td').then(($cells) => {
      // Values start in the middle of the table.
      expect($cells[0].getBoundingClientRect().width).to.be.closeTo($cells[1].getBoundingClientRect().width, 2);
    });
    nav('Top protein functions').click();
    cy.get('.highcharts-series-0 .highcharts-point').should(($points) => {
      expect($points[0].point.category).to.equal('C4-dicarboxylate TRAP transporter large permease protein DctM');
      expect($points[0].point.y).to.equal(3828);
    });
    nav('Cluster size distribution').click();
    cy.get('.highcharts-series-0 .highcharts-point').should(($points) => {
      const points = [...$points].map((element) => [element.point.category, element.point.y]);
      expect(points.slice(0, 6)).to.deep.equal([['1', 1086083], ['2', 60628], ['3', 12322], ['4', 4022], ['5', 1653], ['6–10', 779 + 423 + 236 + 180]]);
    });
    nav('Cluster function purity').click();
    cy.get('.highcharts-series-0 .highcharts-point').should(($points) => {
      const points = [...$points].map((element) => [element.point.category, element.point.y]);
      expect(points).to.deep.equal([['0–0.2', 0], ['0.2–0.4', 0], ['0.4–0.6', 0], ['0.6–0.8', 3], ['0.8–1', 1], ['1 (single function)', 5]]);
    });
    cy.contains('a.vf-tabs__link', 'Downloads').click();
    cy.contains('.vf-card, article, div', 'Protein catalogue').should('exist');
    cy.get(`a[href="${files[0].url}"]`).should('not.exist');
  });

  it('previews the annotated representatives GFF on the viral functional annotations tab', () => {
    const gff = {
      ...taxonomyFile('gff'), file_type: 'gff', download_type: 'Functional analysis', download_group: 'viruses.functional_annotation',
      alias: 'viruses/cluster_representatives/functional_annotation/viruses_reps_high_quality_annotated.gff.gz',
      url: 'http://localhost:5055/viral-test/viruses_reps_high_quality_annotated.gff',
      short_description: 'Annotated high-quality cluster representatives', long_description: 'Genes and functional annotations.',
    };
    cy.intercept('GET', `**/viruses/catalogues/${catalogueId}`, { ...catalogue, downloads: [gff] });
    cy.intercept('GET', gff.url, {
      body: 'MGYV0000000003\tVIRify\tviral_sequence\t1\t147360\t.\t.\t.\tID=MGYV0000000003;checkv_quality=High-quality\n' +
        'MGYV0000000003\tPyrodigal_v3.6.3\tCDS\t70\t234\t.\t+\t.\tID=ERZ2772590_19_1;pfam_accession=PF06484\n',
    });
    openPage(`viruses/${catalogueId}/viruses#annotations`);
    cy.contains('h3', 'Annotated high-quality cluster representatives');
    cy.contains('a', 'viruses_reps_high_quality_annotated.gff').should('have.attr', 'href', gff.url);
    cy.get('.compressed-tsv-table thead').should('contain', 'contig-id').and('contain', 'attributes');
    cy.get('.compressed-tsv-table tbody tr').should('have.length', 2).last().should('contain.text', 'CDS').and('contain.text', 'pfam_accession=PF06484');
    cy.get('.highcharts-container').should('not.exist');
  });

  it('shows annotation statistics before the GFF preview on the viral functional annotations tab', () => {
    const folder = 'viruses/cluster_representatives/functional_annotation/';
    const file = (name, description, fileType = 'tsv') => ({
      ...taxonomyFile(name), file_type: fileType, download_type: 'Functional analysis', download_group: 'viruses.functional_annotation',
      alias: `${folder}${name}`, url: `http://localhost:5055/viral-test/${name}`, short_description: description, long_description: '',
    });
    const highQuality = file('website/viruses_reps_high_quality_annotation_stats.tsv', 'High-quality stats file');
    const all = file('website/viruses_reps_annotation_stats.tsv', 'All stats file');
    const gff = file('viruses_reps_high_quality_annotated.gff.gz', 'GFF file', 'gff');
    cy.intercept('GET', `**/viruses/catalogues/${catalogueId}`, { ...catalogue, downloads: [gff, all, highQuality] });
    const header = 'database\tpercentage_annotated\ttop_20_functions\ttotal_proteins\tannotated_proteins\n';
    cy.intercept('GET', highQuality.url, { body: `${header}any\t96.71\tmissing\t608363\t588360\nVOG\t79.61\tElongation factor 3 [VOG00084] (0.80%)\t608363\t484325\n` });
    cy.intercept('GET', all.url, {
      body: `${header}VOG\t82.12\tTerminase large subunit [VOG06028] (0.21%); Portal protein [VOG00001] (0.10%); Major capsid protein [VOG00002] (0.05%)\t9873651\t8108014\n`,
    });
    cy.intercept('GET', gff.url, { body: 'MGYV0000000003\tVIRify\tviral_sequence\t1\t147360\t.\t.\t.\tID=MGYV0000000003\n' });
    openPage(`viruses/${catalogueId}/viruses#annotations`);
    cy.contains('a.vf-tabs__link', 'Functional annotations').should('have.class', 'is-active');
    cy.contains('h3', 'Useful links').should('exist');
    cy.contains('a', 'FTP site').should('have.attr', 'href', `https://example.test/catalogue/${folder}`);
    cy.get('[role=tab]').then(($tabs) => {
      expect([...$tabs].map((tab) => tab.textContent)).to.deep.equal(['All proteins stats', 'High-quality', 'GFF Preview']);
    });
    cy.contains('[role=tab]', 'All proteins stats').should('have.attr', 'aria-selected', 'true');
    cy.get('.compressed-tsv-table thead th').then(($headers) => {
      expect([...$headers].map((header) => header.textContent.trim())).to.deep.equal(
        ['Database', 'Annotated (%)', 'Top 20 functions', 'Total proteins', 'Annotated proteins'],
      );
    });
    cy.get('.compressed-tsv-table tbody tr').should('have.length', 1).first().should('contain.text', '82.12');
    cy.contains('button', 'Table view').should('not.exist');
    cy.get('.compressed-tsv-table thead').should('contain', 'Top 20 functions');
    cy.contains('Portal protein').should('not.exist');
    cy.contains('button', 'Show 3 functions').should('have.attr', 'aria-expanded', 'false').click();
    cy.get('.annotation-functions li').should('have.length', 3).eq(1).should('have.text', 'Portal protein [VOG00001] (0.10%)');
    cy.contains('button', 'Hide 3 functions').click();
    cy.contains('Portal protein').should('not.exist');
    cy.contains('[role=tab]', 'High-quality').click();
    cy.get('.compressed-tsv-table tbody tr').should('have.length', 2).first().should('contain.text', '96.71').and('not.contain.text', 'missing');
    cy.contains('[role=tab]', 'GFF Preview').click();
    cy.get('.compressed-tsv-table thead').should('contain', 'contig-id');
  });

  it('shows plasmid annotation statistics without the old annotation plots', () => {
    const folder = 'plasmids/cluster_representatives/functional_annotation/';
    const stats = {
      ...taxonomyFile('stats'), download_type: 'Functional analysis', download_group: 'plasmids.functional_annotation',
      alias: `${folder}website/plasmids_reps_annotation_stats.tsv`, url: 'http://localhost:5055/viral-test/plasmids_reps_annotation_stats.tsv',
      short_description: 'Plasmid stats file', long_description: 'Proteins of all plasmid cluster representatives annotated by each database.',
    };
    const amr = { ...stats, alias: `${folder}amr/plasmids.tsv`, url: 'http://localhost:5055/viral-test/plasmid-amr.tsv', short_description: 'AMR file' };
    cy.intercept('GET', `**/viruses/catalogues/${catalogueId}`, { ...catalogue, downloads: [amr, stats] });
    cy.intercept('GET', stats.url, { fixture: 'viral-protein-catalogue/plasmids_reps_annotation_stats.tsv' });
    openPage(`viruses/${catalogueId}/plasmids#annotations`);
    cy.contains('a.vf-tabs__link', 'Functional annotations').should('have.class', 'is-active');
    cy.contains('p', 'protein annotations of plasmid').find('a').should('have.attr', 'href', 'https://github.com/EBI-Metagenomics/metaViraVerse/blob/dev/docs/methods.md#mob');
    cy.contains('a', 'FTP site').should('have.attr', 'href', `https://example.test/catalogue/${folder}`);
    cy.get('[role=tab]').should('not.exist');
    cy.contains('AMR file').should('not.exist');
    cy.get('.compressed-tsv-table thead th').then(($headers) => {
      expect([...$headers].map((header) => header.textContent.trim())).to.deep.equal(
        ['Database', 'Annotated (%)', 'Top 20 functions', 'Total proteins', 'Annotated proteins'],
      );
    });
    cy.get('.compressed-tsv-table tbody tr').should('have.length', 9).eq(1).should('contain.text', 'EggNOG').and('contain.text', '73.37');
  });

  it('shows released plasmid source Sankey and Krona pages with a link to their FTP folder', () => {
    const folder = 'plasmids/cluster_representatives/host_detection/source_genomes/';
    const ftp = 'https://example.test/catalogue/';
    const files = [
      'plasmids/plasmids-all-metadata.tsv.gz',
      `${folder}website/plasmids_reps_source_reduced_sankey.html`,
      `${folder}website/plasmids_reps_source_reduced_krona.html`,
    ].map((alias) => ({ ...taxonomyFile('plasmid'), alias, url: `${ftp}${alias}`, short_description: alias.split('/').pop() }));
    cy.intercept('GET', `**/viruses/catalogues/${catalogueId}`, { ...catalogue, downloads: files });
    cy.intercept('GET', `${ftp}**`, { body: '<html><body>plot</body></html>' });
    openPage(`viruses/${catalogueId}/plasmids#host-taxonomy`);
    cy.contains('h3', 'Useful links').should('exist');
    cy.contains('a', 'FTP site').should('have.attr', 'href', `${ftp}${folder}`);
    cy.get('[data-cy=host-taxonomy-visualisation] iframe').should('have.attr', 'src', files[1].url);
    cy.get('[data-cy=host-taxonomy-visualisation] .taxonomy-nav').contains('button', 'Krona').click();
    cy.get('[data-cy=host-taxonomy-visualisation] iframe').should('have.attr', 'srcdoc').and('contain', 'plot');
    cy.get(`[data-cy=host-taxonomy-visualisation] a[href="${files[2].url}"]`).should('exist');
  });

  it('limits large host taxonomies while preserving totals and the full table', () => {
    const file = {
      ...taxonomyFile('host'),
      alias: 'viruses/cluster_representatives/host_detection/iphop/iphop_genus.csv',
      url: 'http://localhost:5055/viral-test/large-hosts.csv',
    };
    const rows = Array.from({ length: 70000 }, (_, i) =>
      `virus${i},d__Bacteria;p__Phylum${i % 20};c__Class${i};g__Genus${i}`
    );
    cy.intercept('GET', `**/viruses/catalogues/${catalogueId}`, { ...catalogue, downloads: [file] });
    cy.intercept('GET', file.url, { body: 'Virus,Host genus\n' + rows.join('\n') });
    openPage(`viruses/${catalogueId}/viruses#host-taxonomy`);
    cy.get('.highcharts-node').should(($nodes) => {
      const nodes = [...$nodes].map(element => element.point);
      expect(nodes).to.have.length(13); // Root, domain, ten phyla and Other.
      expect(nodes.find(node => node.name === 'All predictions').sum).to.equal(70000);
      expect(nodes.find(node => node.name === 'Other').sum).to.equal(35000);
      expect(nodes.find(node => node.name === 'd__Bacteria').sum).to.equal(70000);
      expect(nodes.some(node => /Class|Genus/.test(node.name))).to.equal(false);
    });
    cy.get('.highcharts-node').filter((_, element) => element.point.name === 'Other').click(5, 5, { scrollBehavior: 'center' });
    cy.contains('button', 'Back to overview').should('not.exist');
    cy.contains('.highcharts-data-label text', 'p__Phylum0').click({ scrollBehavior: 'center' });
    cy.get('.highcharts-node').should(($nodes) => {
      const nodes = [...$nodes].map(element => element.point);
      expect(nodes).to.have.length(12); // Selected phylum, ten classes and Other.
      expect(nodes.find(node => node.name === 'p__Phylum0').sum).to.equal(3500);
      expect(nodes.find(node => node.name === 'Other').sum).to.equal(3490);
      expect(nodes.some(node => /Genus/.test(node.name))).to.equal(false);
    });
    cy.contains('button', 'Back to overview').click();
    cy.get('.highcharts-node').should(($nodes) => {
      expect([...$nodes].find(element => element.point.name === 'All predictions').point.sum).to.equal(70000);
    });
    cy.contains('button', 'Table view').click();
    cy.get('.compressed-tsv-table tbody tr').should('have.length', 100);
    cy.contains('button', 'Search...').click();
    cy.get('#compressed-tsv-search-term').type('virus69999');
    cy.contains('.ReactModal__Content button', 'Search').click();
    cy.get('.compressed-tsv-table tbody tr').should('have.length', 1).and('contain.text', 'g__Genus69999');
    cy.contains('button', 'Chart view').click();
    cy.get('.highcharts-node').should(($nodes) => {
      const root = [...$nodes].find(element => element.point.name === 'All predictions');
      expect(root.point.sum).to.equal(1);
    });
  });

  it('drills into the full phylum lineage when names occur under different domains', () => {
    const file = {
      ...taxonomyFile('host'),
      alias: 'viruses/cluster_representatives/host_detection/iphop/iphop_genus.csv',
      url: 'http://localhost:5055/viral-test/repeated-phyla.csv',
    };
    cy.intercept('GET', `**/viruses/catalogues/${catalogueId}`, { ...catalogue, downloads: [file] });
    cy.intercept('GET', file.url, { body:
      'Virus,Host genus\na,d__Bacteria;p__Shared;c__One\nb,d__Bacteria;p__Shared;c__Two\nc,d__Archaea;p__Shared;c__Excluded\nd,d__Bacteria;p__Different;c__Hidden\n'
    });
    openPage(`viruses/${catalogueId}/viruses#host-taxonomy`);
    cy.get('.highcharts-node').filter((_, element) => element.point.id === JSON.stringify(['d__Bacteria', 'p__Shared'])).click(5, 5, { scrollBehavior: 'center' });
    cy.get('.highcharts-node').should(($nodes) => {
      const nodes = [...$nodes].map(element => element.point);
      expect(nodes.map(node => node.name).sort()).to.deep.equal(['c__One', 'c__Two', 'p__Shared']);
      expect(nodes.find(node => node.name === 'p__Shared').sum).to.equal(2);
    });
    cy.contains('button', 'Back to overview').click();
    cy.get('.highcharts-node').should(($nodes) => {
      expect([...$nodes].find(element => element.point.name === 'All predictions').point.sum).to.equal(4);
    });
  });

});
