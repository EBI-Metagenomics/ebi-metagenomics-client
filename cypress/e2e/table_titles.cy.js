import { openPage, waitForPageLoad } from '../util/util';

const pages = [
  ['studies', 'Studies'],
  ['samples', 'Samples'],
  ['publications', 'Publications'],
  ['super-studies', 'Super Studies'],
  ['biomes', 'Biomes'],
  ['genomes?browseBy=search-all', 'Genomes'],
];

describe('Shared table titles', () => {
  beforeEach(() => {
    cy.intercept('GET', '**/studies/**', { fixture: 'apiv2/studies/studyListAll.json' });
    cy.intercept('GET', '**/samples/**', { fixture: 'apiv2/samples/sampleListAll.json' });
    cy.intercept('GET', '**/super-studies/**', { fixture: 'apiv2/super-studies/superStudiesList.json' });
    cy.intercept('GET', '**/biomes/**', { fixture: 'apiv2/biomes/biomeList.json' });
    cy.intercept('GET', '**/genomes/**', { fixture: 'apiv2/genomes/genomesList.json' });
    cy.intercept('GET', '**/publications/**', {
      body: { count: 1, items: [{ pubmed_id: '1', title: 'Example paper', published_year: 2026 }] },
    });
  });

  pages.forEach(([page, label]) => {
    it(`uses the same heading and count style for ${label}`, () => {
      openPage(`browse/${page}`);
      waitForPageLoad('Browse MGnify');
      cy.get('.mg-table-title').should('have.prop', 'tagName', 'H3');
      cy.get('.mg-table-title').should(($heading) => {
        expect($heading.text()).to.match(new RegExp(`^${label} \\(\\d+\\)$`));
        const style = getComputedStyle($heading[0]);
        expect(style.fontSize).to.equal('24px');
        expect(style.fontWeight).to.equal('600');
        expect(style.lineHeight).to.equal('30px');
        expect(style.margin).to.equal('0px');
        expect(style.textAlign).to.equal('left');
        const counter = getComputedStyle($heading.find('.mg-number')[0]);
        expect(counter.fontFamily).to.equal(style.fontFamily);
        expect(counter.fontSize).to.equal(style.fontSize);
        expect(counter.fontWeight).to.equal(style.fontWeight);
        expect(counter.backgroundColor).to.equal('rgba(0, 0, 0, 0)');
      });
      cy.get('table').should('have.attr', 'aria-labelledby')
        .then((id) => cy.get('.mg-table-title').should('have.id', id));
    });
  });
});
