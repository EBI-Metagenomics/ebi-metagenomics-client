import {openPage, waitForPageLoad} from '../util/util';

const origPage = 'browse';

describe('Browse page', function() {
    beforeEach(function() {
        cy.intercept('GET', '**/super-studies/**',
          {fixture: 'apiv2/super-studies/superStudiesList.json'});
    });

    context('Super studies table', function() {
        beforeEach(function() {
            openPage(origPage + '/super-studies');
            waitForPageLoad('Browse MGnify');
        });

        it('Should contain correct number of super studies', function() {
            cy.get('.mg-table-caption').should('contain.text', 1);
            cy.get('.vf-table__body > .vf-table__row').should('have.length', 1);
            cy.get('.vf-table__body > .vf-table__row > :nth-child(1)').should('contain.text', 'Excellent');
        });

        it('Should have markdown rendered description', function() {
            cy.get('.vf-table__body > .vf-table__row > :nth-child(2)').should('contain.html', '<strong>excellent adventure</strong>');
        });

        it('Should have download button', function() {
            cy.contains('Download').should('be.visible');
        });

    });
    context('Studies table', function() {
        beforeEach(function() {
            cy.intercept('GET', '**/biomes/**',
              {fixture: 'apiv2/biomes/biomeList.json'}).as('biomes');
            cy.intercept('GET', '**/studies/**',
              {fixture: 'apiv2/studies/studyListAll.json'}).as('studies');
            cy.intercept({
                method: 'GET',
                url: '**/studies/**',
                query: {biome_lineage: 'root:Engineered'}
              },
              {fixture: 'apiv2/emptyList.json'}).as('studiesForEngineered');
            openPage(origPage + '/studies');
            waitForPageLoad('Browse MGnify');
        });

        it('Should contain correct number of studies', function() {
            cy.get('.mg-browse-studies .mg-table-toolbar h3').should('contain.text', 'Studies (1)');
            cy.get('.vf-table__body > .vf-table__row').should('have.length', 1);
            cy.get('.vf-table__body > .vf-table__row > :nth-child(2)').should('contain.text', 'MGYS00000001');
        });

        it('Should share filter styles and use a mobile drawer', function() {
            cy.viewport(1200, 900);
            cy.get('aside[aria-label="Study filters"]').within(() => {
                cy.get('#searchitem').should('be.visible');
                cy.get('#biome-select').should('exist');
            });
            cy.get('.mg-filter-layout').should(($layout) => {
                const filters = $layout.find('aside')[0].getBoundingClientRect();
                const results = $layout.find('.mg-filter-layout__results')[0].getBoundingClientRect();
                expect(filters.right).to.be.at.most(results.left);
            });
            cy.get('.mg-table-toolbar input').should('not.exist');
            cy.screenshot('shared-filters-desktop', { capture: 'viewport' });
            cy.viewport(390, 844);
            cy.get('.mg-filter-layout__toggle').should('have.attr', 'aria-expanded', 'false').click();
            cy.get('dialog[open]').should('be.visible').within(() => {
                cy.get('#searchitem').should('be.visible');
                cy.get('#searchitem').type('Project');
                cy.contains('button', 'Show results').click();
            });
            cy.get('dialog').should('not.be.visible');
            cy.get('.mg-filter-layout__toggle').should('be.focused').click();
            cy.get('dialog[open] #searchitem').should('have.value', 'Project');
            cy.screenshot('shared-filters-mobile', { capture: 'viewport' });
            cy.get('dialog[open]').should(($dialog) => {
                expect($dialog[0].getBoundingClientRect().height).to.equal(844);
            });
            cy.get('dialog[open] #searchitem').focus().type('{esc}');
            cy.get('.mg-filter-layout__toggle').should('have.attr', 'aria-expanded', 'false');
            cy.viewport(1200, 900);
            cy.get('aside #searchitem').should('have.value', 'Project');
            cy.get('#searchitem').should('have.length', 1);
        });

        it('Should preserve text search across reloads and reset pagination', function() {
            cy.intercept('GET', '**/studies/**', (request) => {
                if (request.query.search === 'Space') request.alias = 'textSearch';
            });
            openPage('browse/studies?page=3&search=Project');
            cy.get('#searchitem').should('have.value', 'Project').clear().type('Space');
            cy.wait('@textSearch').its('request.query.page').should('eq', '1');
            cy.reload();
            cy.get('#searchitem').should('have.value', 'Space');
            cy.location('search').should('contain', 'search=Space');
        });

        it('Should filter studies by analysis type and exact pipeline version', function() {
            cy.intercept('GET', '**/studies/**', (request) => {
                const { experiment_type, has_analyses_from_pipeline } = request.query;
                if (experiment_type === 'AMPLI' && has_analyses_from_pipeline === 'V6.1') {
                    request.alias = 'studiesAmpliconV61';
                } else if (experiment_type === 'AMPLI') {
                    request.alias = 'studiesAmplicon';
                } else if (has_analyses_from_pipeline === 'V6.1') {
                    request.alias = 'studiesV61';
                }
            });
            cy.get('#study-experiment-type').select('AMPLI');
            cy.wait('@studiesAmplicon');
            cy.get('#study-pipeline-version').select('V6.1');
            cy.wait('@studiesAmpliconV61').then(({ request }) => {
                expect(request.query.experiment_type).to.eq('AMPLI');
                expect(request.query.has_analyses_from_pipeline).to.eq('V6.1');
                expect(request.query.page).to.eq('1');
            });
            cy.reload();
            cy.get('#study-experiment-type').should('have.value', 'AMPLI');
            cy.get('#study-pipeline-version').should('have.value', 'V6.1');
            cy.get('#study-experiment-type').select('');
            cy.wait('@studiesV61').then(({ request }) => {
                expect(request.query).not.to.have.property('experiment_type');
                expect(request.query.has_analyses_from_pipeline).to.eq('V6.1');
            });
        });

        it('Should respond to biome filtering', function() {
            cy.get('#biome-select').click();
            cy.contains('All Engineered').click();
            cy.get('.vf-table__body > .vf-table__row').should('have.length', 0);
            cy.contains('No matching data');
        });
    });

  context('Samples table', function() {
    beforeEach(function() {
      cy.intercept('GET', '**/biomes/**',
        {fixture: 'apiv2/biomes/biomeList.json'}).as('biomes');
      cy.intercept('GET', '**/samples/**',
        {fixture: 'apiv2/samples/sampleListAll.json'}).as('samples');
      cy.intercept({
          method: 'GET',
          url: '**/samples/**',
          query: {biome_lineage: 'root:Engineered'}
        },
        {fixture: 'apiv2/samples/sampleListEngineered.json'}).as('samplesForEngineered');
      openPage(origPage + '/samples');
      waitForPageLoad('Browse MGnify');
    });

    it('Should contain correct number of samples', function() {
      cy.get('.mg-table-toolbar').should('contain.text', 'Samples (3)');
      cy.get('.vf-table__body > .vf-table__row').should('have.length', 3);
      cy.get('.vf-table__body > .vf-table__row > :nth-child(2)').should('contain.text', 'SAMN07793787');
    });

    it('Should keep text and biome filters together across reloads', function() {
      cy.get('aside[aria-label="Sample filters"] #searchitem').should('be.visible');
      cy.get('#biome-select').click();
      cy.contains('All Engineered').click();
      cy.reload();
      cy.get('.mg-biome-filter').should('contain.text', 'All Engineered');
      cy.get('#biome-select').focus().type('{backspace}');
      cy.location('search').should('not.contain', 'biome=');
    });

    it('Should respond to biome filtering', function() {
      cy.get('#biome-select').click();
      cy.contains('All Engineered').click();
      cy.get('.vf-table__body > .vf-table__row').should('have.length', 1);
    });
  });
        //TODO list genome catalogues

        //TODO list biomes

        //TODO list publications

        //TODO list samples
});
