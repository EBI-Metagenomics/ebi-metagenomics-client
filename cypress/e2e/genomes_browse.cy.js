import { openPage, waitForPageLoad } from '../util/util.js';
import config from 'utils/config';

describe.skip('Browse Genomes', () => {
  beforeEach(() => {
    cy.intercept('GET', `${config.api_v2}/genomes/catalogues/**`, {
      fixture: 'apiv2/genomes/cataloguesList.json',
    }).as('catalogues');
    cy.intercept('GET', `${config.api_v2}/biomes/**`, {
      fixture: 'apiv2/biomes/biomeList.json',
    }).as('biomes');
    cy.intercept('GET', `${config.api_v2}/genomes/**`, {
      fixture: 'apiv2/genomes/genomesList.json',
    }).as('genomesList');
  });

  it('Shows catalogues list with table and download button', () => {
    openPage('browse/genomes?browseBy=biome');
    waitForPageLoad('Browse MGnify');
    // Expect some rows
    cy.get('table.vf-table--striped tbody tr').should('have.length.at.least', 1);
    // Download button available via EMGTable custom download
    cy.get('[data-cy="emg-table-download-button"]').should('exist');
  });

  it('allows sorting catalogues by biome', () => {
    openPage('browse/genomes?browseBy=biome');
    waitForPageLoad('Browse MGnify');
    cy.contains('th', 'Biome').click();
    cy.url().should('include', 'order=catalogue_biome_label');
    cy.get('table.vf-table--striped tbody tr')
      .first()
      .should('contain', 'Marine');
    cy.contains('th', 'Biome').click();
    cy.url().should('include', 'order=-catalogue_biome_label');
    cy.get('table.vf-table--striped tbody tr').first().should('contain', 'Soil');
  });

  it('Shows All genomes search table and supports download', () => {
    openPage('browse/genomes?browseBy=search-all');
    waitForPageLoad('Browse MGnify');
    cy.get('table.vf-table--striped tbody tr').should('have.length', 2);
    // cy.get('.mg-table-caption').should('contain.text', 'Genomes (2)');
    cy.get('[data-cy="emg-table-download-button"]').should('exist');
  });

  it('Shows Gene search (LexicMap) and supports switching tabs', () => {
    openPage('browse/genomes');
    waitForPageLoad('Browse MGnify');

    // Default tab should be biome (Genomes catalogues list)
    cy.get('table.vf-table--striped tbody tr').should('have.length.at.least', 1);

    // Click on Gene search
    cy.contains('.vf-tabs__link', 'Gene search').click();
    cy.url().should('include', 'browseBy=gene-search');
    cy.contains('h3', 'Search DNA fragments across catalogues').should('be.visible');

    // Click on Genome search
    cy.contains('.vf-tabs__link', 'Genome search').click();
    cy.url().should('include', 'browseBy=mag-search');
    cy.contains('h3', 'Search genome files across catalogues').should('be.visible');

    // Click back to All genomes
    cy.contains('.vf-tabs__link', 'All representative genomes').click();
    cy.url().should('include', 'browseBy=search-all');
    cy.get('table.vf-table--striped tbody tr').should('have.length', 2);
  });
});
