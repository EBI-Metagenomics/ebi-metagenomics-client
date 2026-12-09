import { openPage, waitForPageLoad } from '../util/util';

const checkPanel = () => {
  cy.get('.mg-filter-layout__sidebar').should('be.visible');
  cy.get('.mg-filter-layout__results').should('be.visible');
  cy.get('.mg-table-toolbar input').should('not.exist');
};

describe('Shared table filters across Browse pages', () => {
  it('places publication text search on the left', () => {
    cy.intercept('GET', '**/publications/**', {
      body: { count: 1, items: [{ pubmed_id: '1', title: 'Example paper', published_year: 2026 }] },
    });
    openPage('browse/publications');
    waitForPageLoad('Browse MGnify');
    checkPanel();
    cy.get('aside input[aria-label="Text search"]').type('Example');
    cy.location('search').should('contain', 'search=Example');
  });

  it('places representative genome text search on the left', () => {
    cy.intercept('GET', '**/genomes/**', { fixture: 'apiv2/genomes/genomesList.json' });
    openPage('browse/genomes?browseBy=search-all');
    waitForPageLoad('Browse MGnify');
    checkPanel();
    cy.get('aside input[aria-label="Text search"]').should('be.visible');
  });

  it('preserves the grouped catalogue biome cards', () => {
    cy.fixture('apiv2/genomes/cataloguesList.json').then((catalogues) => {
      catalogues.items[1].biome = {
        biome_name: 'Human', lineage: 'root:Host-associated:Human',
      };
      cy.intercept('GET', '**/genomes/catalogues/**', { body: catalogues });
    });
    openPage('browse/genomes');
    waitForPageLoad('Browse MGnify');
    cy.get('.mg-catalogue-biome-browser .inner-card').should('have.length', 2);
    cy.get('.mg-filter-layout').should('not.exist');
    cy.get('.mg-catalogue-biome-browser .inner-card').first().within(() => {
      cy.contains('1 catalogue').should('be.visible');
      cy.get('button').click();
    });
    cy.get('.inner-card--active').should('have.length', 1);
    cy.get('table tbody tr').should('have.length', 1);
    cy.get('.mg-catalogue-biome-reset').click();
    cy.get('.inner-card--active').should('not.exist');
    cy.get('table tbody tr').should('have.length', 2);
    cy.viewport(390, 844);
    cy.get('.mg-catalogue-biome-browser .inner-card button').first().should('be.visible').click();
    cy.get('.inner-card--active').should('have.length', 1);
    cy.get('table.mg-catalogues-table').should('be.visible');
    cy.screenshot('restored-catalogue-biome-cards', { capture: 'viewport' });
  });

  it('keeps the biome lineage filter in sync with table actions', () => {
    cy.intercept('GET', '**/biomes/**', { fixture: 'apiv2/biomes/biomeList.json' });
    openPage('browse/biomes');
    waitForPageLoad('Browse MGnify');
    checkPanel();
    cy.get('aside input[aria-label="Biome lineage"]').should('be.visible');
    cy.contains('button', 'Show sub-lineages').first().click();
    cy.get('aside input[aria-label="Biome lineage"]').should('not.have.value', '');
  });
});

describe('Text Search filter panel', () => {
  it('keeps searchable select filters in the same desktop and mobile panel', () => {
    cy.intercept('GET', '**/ebisearch/ws/rest/metagenomics_projects*', { fixture: 'search/metagenomicsProjectsDepth4.json' });
    cy.intercept('GET', '**/ebisearch/ws/rest/metagenomics_analyses*', { fixture: 'search/metagenomicsAnalysesDepth4.json' });
    openPage('search/analyses');
    cy.get('aside[aria-label="Search filters"] #go-multi-query').type('GO:0003677{enter}');
    cy.location('search').should('contain', 'GO=');
    cy.viewport(390, 844);
    cy.get('.mg-filter-layout__toggle').click();
    cy.get('dialog[open]').should('contain.text', 'GO:0003677');
    cy.get('[aria-label="Close filters"]').click();
    cy.get('dialog').should('not.be.visible');
    cy.location('search').should('contain', 'GO=');
  });
});
