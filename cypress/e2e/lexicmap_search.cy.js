import { openAndWait } from '../util/util.js';
import config from 'utils/config';

describe('LexicMap fragment search', () => {
  const catalogue = 'mar1';
  const sequence = 'ACGT'.repeat(25);
  const endpoint = `${config.api_v2}genome-search/`;
  const statusUrl = `${endpoint}status/11111111-1111-1111-1111-111111111111/`;
  const job = (status, results = null) => ({ data: {
    job_id: '11111111-1111-1111-1111-111111111111',
    status, status_url: statusUrl, results,
  } });

  beforeEach(() => {
    cy.intercept('GET', `${config.api_v2}genomes/catalogues/${catalogue}`, {
      fixture: 'apiv2/genomes/catalogueDetail_mar1.json',
    });
    cy.intercept('GET', `${config.api_v2}genomes/catalogues/`, {
      fixture: 'apiv2/genomes/cataloguesList.json',
    });
    openAndWait(`genome-catalogues/${catalogue}#genome-search-tab`, 'Marine MAGs');
    cy.get('nightingale-textarea-sequence').should(($element) => {
      expect($element[0].quill).to.exist;
    }).then(($element) => $element[0].quill.setText(sequence));
    cy.get('#search-button').should('be.enabled');
  });

  it('submits once, polls through running, and displays alignment results', () => {
    let polls = 0;
    cy.intercept('POST', endpoint, { statusCode: 202, body: job('READY') }).as('submit');
    cy.intercept('GET', statusUrl, (request) => {
      polls += 1;
      request.reply(job(polls === 1 ? 'RUNNING' : 'SUCCESSFUL', polls === 1 ? null : [{
        mgnify: {
          accession: 'MGYG000000001', catalogue_id: catalogue,
          biome: { lineage: 'root:Environmental:Aquatic:Marine', biome_name: 'Marine' },
          type: 'MAG', taxon_lineage: 'd__Bacteria;p__Firmicutes',
        },
        lexicmap: {
          genome: 'MGYG000000001', identity: 99, query_coverage: 95,
          bitscore: 200, evalue: 1e-20, locus: 'contig_1:10-109', strand: '+',
        },
      }]));
    }).as('poll');
    cy.get('#min-identity').clear().type('85');
    cy.get('#min-query-coverage').clear().type('90');
    cy.get('#search-button').click();
    cy.wait('@submit').its('request.body').should('deep.equal', {
      sequence, min_identity: 85, min_query_coverage: 90, catalogues_filter: [catalogue],
    });
    cy.contains('Search queued').should('be.visible');
    cy.get('#min-identity').clear().type('80');
    cy.wait('@poll');
    cy.contains('Searching genomes').should('be.visible');
    cy.wait('@poll');
    cy.contains('LexicMap Results').should('be.visible');
    cy.contains('td', 'contig_1:10-109').should('be.visible');
    cy.contains('a', 'contig_1:10-109').should('have.attr', 'href',
      `/metagenomics/genomes/MGYG000000001?catalogue=${catalogue}&genomeBrowserLocation=contig_1%3A10-109#genome-browser`);
    cy.contains('td', 'Firmicutes').should('be.visible');
    cy.contains('a', 'MGYG000000001').should('have.attr', 'href',
      `/metagenomics/genomes/MGYG000000001?catalogue=${catalogue}`);
    cy.wait(2500);
    cy.get('@submit.all').should('have.length', 1);
    cy.get('@poll.all').should('have.length', 2);
  });

  it('displays matches without biome metadata', () => {
    cy.intercept('POST', endpoint, { statusCode: 202, body: job('READY') });
    cy.intercept('GET', statusUrl, job('SUCCESSFUL', [{
      mgnify: {
        accession: 'MGYG000000001', catalogue_id: catalogue, biome: null,
        type: 'MAG', 'taxon-lineage': 'd__Bacteria;p__Firmicutes',
      },
      lexicmap: {
        genome: 'MGYG000000001', identity: 99, query_coverage: 95,
        bitscore: 200, evalue: 1e-20, locus: 'contig_1:10-109', strand: '-',
      },
    }])).as('poll');
    cy.get('#search-button').click();
    cy.wait('@poll');
    cy.contains('LexicMap Results').should('be.visible');
    cy.contains('td', 'Firmicutes').should('be.visible');
  });

  it('shows empty results and supports another submission', () => {
    cy.intercept('POST', endpoint, { statusCode: 202, body: job('READY') }).as('submit');
    cy.intercept('GET', statusUrl, job('SUCCESSFUL', [])).as('poll');
    cy.get('#search-button').click();
    cy.wait('@poll');
    cy.contains('No matching genomes found').should('be.visible');
    cy.get('#search-button').click();
    cy.get('@submit.all').should('have.length', 2);
  });

  it('stops polling after a failed job', () => {
    cy.intercept('POST', endpoint, { statusCode: 202, body: job('READY') });
    cy.intercept('GET', statusUrl, job('FAILED')).as('poll');
    cy.get('#search-button').click();
    cy.wait('@poll');
    cy.get('[role="alert"]').should('contain', 'sequence search failed');
    cy.wait(2500);
    cy.get('@poll.all').should('have.length', 1);
  });

  it('validates percentage inputs before submission', () => {
    cy.get('#min-identity').clear();
    cy.get('#search-button').should('be.disabled');
    cy.get('#min-identity').type('101');
    cy.get('#search-button').should('be.disabled');
    cy.get('#min-identity').clear().type('0');
    cy.get('#search-button').should('be.enabled');
    cy.get('#min-query-coverage').clear().type('100');
    cy.get('#search-button').should('be.enabled');
  });

  it('stops polling after an HTTP failure', () => {
    cy.intercept('POST', endpoint, { statusCode: 202, body: job('READY') });
    cy.intercept('GET', statusUrl, { statusCode: 503, body: {} }).as('poll');
    cy.get('#search-button').click();
    cy.wait('@poll');
    cy.get('[role="alert"]').should('contain', 'search is unavailable');
    cy.wait(2500);
    cy.get('@poll.all').should('have.length', 1);
  });

  it('shows API errors', () => {
    cy.intercept('POST', endpoint, { statusCode: 400, body: { detail: 'No published LexicMap index' } });
    cy.get('#search-button').click();
    cy.get('[role="alert"]').should('contain', 'No published LexicMap index');
  });

  it('clears a pending search without further polling', () => {
    cy.intercept('POST', endpoint, { statusCode: 202, body: job('READY') }).as('submit');
    cy.intercept('GET', statusUrl, job('RUNNING')).as('poll');
    cy.get('#search-button').click();
    cy.wait('@submit');
    cy.contains('Search queued').should('be.visible');
    cy.get('#clear-button').click();
    cy.wait(2500);
    cy.get('@poll.all').should('have.length', 0);
    cy.contains('Search queued').should('not.exist');
  });
});

describe('LexicMap search entry points', () => {
  const endpoint = `${config.api_v2}genome-search/`;
  const jobId = '11111111-1111-1111-1111-111111111111';
  const statusUrl = `${endpoint}status/${jobId}/`;

  beforeEach(() => {
    cy.intercept('GET', `${config.api_v2}genomes/catalogues/`, {
      fixture: 'apiv2/genomes/cataloguesList.json',
    });
  });

  ['gene-search', 'browse/genomes?browseBy=gene-search'].forEach((page) => {
    it(`submits a cross-catalogue job from ${page}`, () => {
      cy.intercept('POST', endpoint, {
        statusCode: 202,
        body: { data: { job_id: jobId, status: 'READY', status_url: statusUrl } },
      }).as('submit');
      cy.intercept('GET', statusUrl, {
        body: { data: { job_id: jobId, status: 'SUCCESSFUL', status_url: statusUrl, results: [] } },
      }).as('poll');
      cy.visit(`/metagenomics/${page}`);
      cy.contains('Search DNA fragments across catalogues').should('be.visible');
      cy.contains('Powered by').should('contain', 'LexicMap');
      cy.get('nightingale-textarea-sequence').should(($element) => {
        expect($element[0].quill).to.exist;
      }).then(($element) => $element[0].quill.setText('ACGT'.repeat(25)));
      cy.get('#search-button').should('be.enabled').click();
      cy.wait('@submit').its('request.body.catalogues_filter')
        .should('deep.equal', ['mar1', 'sol1']);
      cy.wait('@poll');
      cy.contains('No matching genomes found').should('be.visible');
    });
  });

  it('links to LexicMap search from the search tools page', () => {
    cy.visit('/metagenomics/search-tools');
    cy.contains('LexicMap search').should('be.visible');
    cy.contains('a', 'Search short DNA sequences').click();
    cy.location('pathname').should('eq', '/metagenomics/gene-search');
    cy.contains('Powered by').should('contain', 'LexicMap');
    cy.contains('COBS').should('not.exist');
  });
});
