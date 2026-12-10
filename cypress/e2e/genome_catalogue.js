import { openAndWait } from '../util/util.js';
import config from 'utils/config';

describe('Genome catalogue page', () => {
  const catalogueIdValid = 'human-gut-v2-0-2';

  beforeEach(() => {
    cy.intercept('GET', `${config.api_v2}genomes/catalogues/${catalogueIdValid}`, {
      fixture: 'apiv2/genomes/catalogueDetail_mar1.json',
    }).as('catalogueDetail');
    cy.intercept('GET', `${config.api_v2}genomes/catalogues/${catalogueIdValid}/genomes**`, {
      fixture: 'apiv2/genomes/catalogue_mar1_genomes.json',
    }).as('catalogueGenomes');
    cy.intercept('GET', `**/genomes/catalogues/${catalogueIdValid}/genomes?*ordering=accession*`, {
      fixture: 'apiv2/genomes/catalogue_mar1_genomes.json',
    }).as('catalogueGenomesOrdering');
    cy.intercept('GET', `**/genomes/MGYG000000001/downloads/MGYG000000001.fna*`, {
      body: '>MGYG000000001_1\nATGCATGCATGCATGCATGCATGCATGCATGCATGCATGCATGCATGCATGCATGCATGCATGCATGCATGCATGCATGC'
    }).as('exampleFasta');
  });

  context('Genome list', () => {
    it('Should have structured overview data', () => {
      openAndWait('genome-catalogues/' + catalogueIdValid, 'Marine MAGs');
      const stats = [
        ['Species representatives', '5'],
        ['Genomes', '8'],
        ['Last updated', '01/10/2024'],
        ['Catalogue type', 'Mag'],
        ['Total proteins', '1,000'],
        ['Clusters with pan-genomes', '10'],
        ['Clusters with isolate genomes', '5'],
        ['View workflow & tools', 'Pipeline v1.0.0'],
      ];
      stats.forEach(([label, value]) => {
        cy.contains('.vf-card__subheading', new RegExp(`^${label}$`))
          .closest('.vf-card')
          .find('.vf-card__heading')
          .should(($heading) => {
            expect($heading.text().trim()).to.equal(value);
          });
      });
    });

    it('Should have table of genomes', () => {
      openAndWait('genome-catalogues/' + catalogueIdValid, 'Marine MAGs');
      cy.get('.mg-table tbody tr').should('have.length', 2);
      const headers = ['Accession', 'Taxonomy', 'Cluster size', 'Type', 'Completeness', 'Contamination', 'Length (MB)', 'N50', 'GC%'];
      cy.get('.mg-table thead th').should('have.length', headers.length).each(($el, idx) => {
        expect($el.text()).to.contain(headers[idx]);
      });
      const rowData = ['MGYG000000001', 'Bacillus subtilis', '10', 'MAG', '95.00%', '2.00%', '0.12', '12,345', '42.50%'];
      cy.get('.mg-table tbody tr:first-child td').should('have.length', rowData.length).each(($el, idx) => {
        expect($el.text().trim()).to.equal(rowData[idx]);
      });
      cy.get('.mg-table tbody tr').eq(1).find('td').eq(2).should('have.text', '20');
    });

    it('shows taxonomy tooltips with React 19 refs', () => {
      openAndWait('genome-catalogues/' + catalogueIdValid, 'Marine MAGs');
      cy.get('.mg-table tbody tr').first().find('sup').trigger('mouseenter');
      cy.get('[data-tippy-root]').should('be.visible').and('contain.text', 'Bacteria');
      cy.get('.mg-table tbody tr').first().find('sup').trigger('mouseleave');
    });

    it('Should be searchable', () => {
      openAndWait('genome-catalogues/' + catalogueIdValid, 'Marine MAGs');
      cy.fixture('apiv2/genomes/catalogue_mar1_genomes.json').then(({ items }) => {
        cy.intercept('GET', `${config.api_v2}genomes/catalogues/${catalogueIdValid}/genomes?**search=MGYG000000001**`, {
          body: { count: 1, items: [items[0]] },
        }).as('searchGenomes');
      });

      cy.get('aside input[aria-label="Text search"]').type('MGYG000000001');
      cy.wait('@searchGenomes');
      cy.get('.mg-table tbody tr').should('have.length', 1);
    });

  });

  context('Downloads', () => {
    it('Should show catalogue and protein downloads on the main page', () => {
      openAndWait('genome-catalogues/' + catalogueIdValid, 'Marine MAGs');
      cy.contains('h3', 'Downloads').closest('section').within(() => {
        cy.contains('.vf-flag', 'Marine MAGs genome catalogue').within(() => {
          cy.contains('a', 'FTP site').should('have.attr', 'href', 'https://ftp.ebi.ac.uk/pub/databases/metagenomics/mgnify_genomes/');
        });
        cy.contains('.vf-flag', 'UHGP').within(() => {
          cy.contains('Protein coding sequences from the human gut.').should('be.visible');
          cy.contains('a', 'FTP site').should('have.attr', 'href', 'https://ftp.ebi.ac.uk/pub/databases/metagenomics/mgnify_genomes/');
        });
      });
    });
  });

  context('Taxonomy tree', () => {
    it.skip('Should show tree', () => {
      openAndWait('genome-catalogues/' + catalogueIdValid + '#phylo-tab', 'Marine MAGs');
      cy.get('.mg-hierarchy-label').should('contain.text', 'Bacteria');
      cy.get(':nth-child(3) > .mg-hierarchy-selector > .mg-expander').click();
      cy.get(':nth-child(7) > .mg-hierarchy-selector > .mg-expander').click();
      cy.get('.mg-hierarchy-label').should('contain.text', 'Negativicutes');
    });

    context('LexicMap gene fragment search', () => {
      it.skip('Should paste into query box', () => {
        openAndWait('genome-catalogues/' + catalogueIdValid + '#genome-search-tab', 'Marine MAGs');
        //TODO: no clipboard perms in chrome...
        cy.get('.vf-button').contains('Paste a sequence').click();
      });

      it('Should search with an example sequence', () => {
        cy.fixture('apiv2/genomes/catalogueDetail_mar1.json').then((detail) => {
          cy.intercept('GET', `${config.api_v2}genomes/catalogues/${catalogueIdValid}`, {
            body: { ...detail, catalogue_id: catalogueIdValid },
          });
        });
        openAndWait('genome-catalogues/' + catalogueIdValid + '#genome-search-tab', 'Marine MAGs');
        const endpoint = `${config.api_v2}genome-search/`;
        const statusUrl = `${endpoint}status/11111111-1111-1111-1111-111111111111/`;
        cy.intercept('GET', `${config.api_v2}genomes/MGYG000000001?*`, {
          body: {
            downloads: [{
              alias: 'MGYG000000001.fna',
              url: `${config.api_v2}genomes/MGYG000000001/downloads/MGYG000000001.fna`,
            }],
          },
        });
        cy.intercept('POST', endpoint, {
          statusCode: 202,
          body: { data: {
            job_id: '11111111-1111-1111-1111-111111111111',
            status: 'READY',
            status_url: statusUrl,
          } },
        }).as('genomeSearch');
        cy.intercept('GET', statusUrl, {
          fixture: 'genomeSearch.json',
        }).as('genomeSearchResult');
        cy.get('.vf-button').contains('Use the example').click();
        cy.wait('@exampleFasta');
        cy.get('.ql-editor').should('contain.text', 'ATGCATGC');
        cy.get('#search-button').click();
        cy.wait('@genomeSearch').its('request.body.catalogues_filter')
          .should('deep.equal', [catalogueIdValid]);
        cy.wait('@genomeSearchResult');
        cy.get('h5').should('contain.text', 'LexicMap Results');
        cy.get('.mg-table tbody tr').should('have.length', 1);
        const rowData = [
          null, 'MGYG000000001', 'contig_1:10-109', 'human-gut-v2-0-2', 'Isolate',
          'GCA-900066495 sp902362365', '99', '95', '200', '1e-20',
          '+',
        ];
        cy.get('.mg-table tbody tr:nth-child(1) td').each(($el, idx) => {
          if (rowData[idx]) {
            expect($el.text()).to.contain(rowData[idx]);
          }
        });
      });
    });

    context('Sourmash mag search', () => {
      it('Should load sourmash component', () => {
        openAndWait('genome-catalogues/' + catalogueIdValid + '#genome-search-mag-tab', 'Marine MAGs');
        //TODO: no clipboard perms in chrome...
        cy.get('#genome-search-mag').should('be.visible');
      });
    });

  });

});
