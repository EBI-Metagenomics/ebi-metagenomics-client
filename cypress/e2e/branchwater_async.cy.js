import { openPage } from '../util/util';
import config from 'utils/config';

const POLL_INTERVAL = 5000;
const BRANCHWATER_URL = /\/services\/branchwater(?:\/|$|\?)/;
const RESULTS = [{
  acc: 'ERR123456',
  assay_type: 'WGS',
  bioproject: 'PRJEB12345',
  cANI: 0.98,
  containment: 0.85,
  geo_loc_name_country_calc: 'United Kingdom',
  organism: 'Bacteroides thetaiotaomicron',
  lat_lon: '51.5074 N 0.1278 W',
}];
// Keep this as JSON text: the MinHash value exceeds JavaScript's safe integer range.
const SIGNATURE = `{
  "class": "sourmash_signature",
  "hash_function": "0.murmur64",
  "signatures": [{ "ksize": 21, "scaled": 1000, "mins": [9007199254740993], "molecule": "DNA", "seed": 42 }]
}`;

// Every Branchwater request is answered here, including unexpected requests:
// this spec must never submit a real production job.
const stubJobs = (plans) => {
  const jobs = [];
  const unexpected = [];
  cy.intercept(BRANCHWATER_URL, (request) => {
    const url = new URL(request.url);
    const suffix = url.pathname.split('/services/branchwater')[1];
    if (request.method === 'POST' && /^\/?(?:mags\/?)?$/.test(suffix)) {
      const plan = plans[jobs.length];
      if (plan) {
        const number = jobs.length + 1;
        const id = `00000000-0000-4000-8000-${String(number).padStart(12, '0')}`;
        const base = `${url.origin}${url.pathname.split('/services/branchwater')[0]}/services/branchwater`;
        const job = { ...plan, id, polls: 0, resultRequests: 0, number };
        job.statusUrl = `${base}/status/${id}/`;
        job.resultsUrl = `${base}/results/${id}/`;
        jobs.push(job);
        request.alias = `submit-${number}`;
        request.reply({
          statusCode: 202,
          body: { data: {
            job_id: id,
            status: 'QUEUED',
            status_url: job.statusUrl,
            results_url: job.resultsUrl,
          } },
        });
        return;
      }
    }
    const job = jobs.find(({ id }) => suffix.includes(id));
    if (request.method === 'GET' && job && suffix.startsWith('/status/')) {
      const status = job.states[Math.min(job.polls, job.states.length - 1)];
      job.polls += 1;
      request.alias = `status-${job.number}`;
      request.reply({ data: {
        job_id: job.id,
        status,
        results_url: ['SUCCESS', 'NO_RESULTS'].includes(status) ? job.resultsUrl : null,
        reason: status === 'FAILED' ? job.reason : null,
      } });
      return;
    }
    if (request.method === 'GET' && job && suffix.startsWith('/results/')) {
      job.resultRequests += 1;
      request.alias = `results-${job.number}`;
      request.reply(job.results ?? RESULTS);
      return;
    }
    unexpected.push(`${request.method} ${request.url}`);
    request.reply({ statusCode: 500, body: { detail: 'Unexpected Branchwater test request' } });
  });
  return { jobs, unexpected };
};

const freezeTimers = () => cy.clock(Date.now(), ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval']);
const openSearch = (freeze = true) => {
  openPage('branchwater-search');
  cy.contains('h2', 'Search for a genome within INSDC metagenomes').should('be.visible');
  if (freeze) freezeTimers();
};
const submitExample = () => cy.get('#bw-examples-button').should('be.enabled').click();
const completeSketch = () => {
  // Match the sourmash element's completed sketch event without invoking WASM;
  // these tests exercise the submission/polling contract.
  cy.get('#sourmash').then(($element) => {
    $element[0].dispatchEvent(new CustomEvent('sketchedall', {
      detail: { signatures: { 'test.fasta': SIGNATURE }, errors: {} },
    }));
  });
};
const submitUpload = () => {
  // A .sig file follows the component's real upload path without invoking WASM.
  cy.get('#sourmash').shadow().find('input#sourmash-selector').selectFile({
    contents: Cypress.Buffer.from(SIGNATURE),
    fileName: 'test.sig',
    mimeType: 'application/json',
  }, { force: true });
  cy.contains('Selected file:').should('contain', 'test.sig');
  freezeTimers();
  cy.get('#branchwater-search-button').should('be.enabled').click();
};
const waitForQueued = (number = 1) => {
  cy.wait(`@submit-${number}`).its('response.statusCode').should('equal', 202);
  cy.wait(`@status-${number}`);
  cy.contains('Search queued').should('be.visible');
};
const finishSearch = (number = 1) => {
  cy.tick(POLL_INTERVAL);
  cy.wait(`@status-${number}`);
  cy.contains('Searching metagenomes').should('be.visible');
  cy.tick(POLL_INTERVAL);
  cy.wait(`@status-${number}`);
  cy.wait(`@results-${number}`);
  cy.contains('td', 'ERR123456').should('be.visible');
  cy.contains('Results Dashboard').should('be.visible');
  cy.contains('Search queued').should('not.exist');
  cy.contains('Searching metagenomes').should('not.exist');
};
const openGenome = () => {
  const accession = 'MGYG000000001';
  cy.intercept('GET', `${config.api_v2}genomes/${accession}*`, {
    fixture: 'apiv2/genomes/genomeDetail_MGYG000000001.json',
  }).as('genome');
  cy.intercept('GET', `${config.api_v2}genomes/${accession}/annotations*`, {
    fixture: 'apiv2/genomes/genomeAnnotations_MGYG000000001.json',
  }).as('annotations');
  openPage(`genomes/${accession}#metagenome-search`);
  cy.wait(['@genome', '@annotations']);
  cy.contains('button', 'Click to Search').should('be.visible');
  freezeTimers();
};

describe('Async Branchwater searches', () => {
  let api;
  afterEach(() => {
    cy.then(() => expect(api.unexpected, 'unexpected Branchwater requests').to.deep.equal([]));
  });

  ['upload', 'example'].forEach((source) => {
    it(`shows queued and running states before ${source} results`, () => {
      api = stubJobs([{ states: ['QUEUED', 'RUNNING', 'SUCCESS'] }]);
      openSearch(source !== 'upload');
      if (source === 'upload') submitUpload();
      else submitExample();
      waitForQueued();
      if (source === 'upload') {
        cy.get('@submit-1').its('request.body.signatures').should('equal', SIGNATURE);
      }
      cy.get('#branchwater-search-button').should('be.disabled');
      cy.get('#bw-examples-button').should('be.disabled');
      cy.get('#clear-button-mag').should('be.enabled');
      finishSearch();
      cy.tick(POLL_INTERVAL * 3);
      cy.then(() => {
        expect(api.jobs[0].polls).to.equal(3);
        expect(api.jobs[0].resultRequests).to.equal(1);
      });
    });
  });

  it('keeps polling an example when an earlier file sketch completes', () => {
    api = stubJobs([{ states: ['QUEUED', 'RUNNING', 'SUCCESS'] }]);
    openSearch();
    submitExample();
    waitForQueued();
    completeSketch();
    cy.contains('test.fasta').should('be.visible');
    cy.contains('Search queued').should('be.visible');
    finishSearch();
    cy.then(() => expect(api.jobs).to.have.length(1));
  });

  it('shows a clear message for NO_RESULTS without rendering an empty dashboard', () => {
    api = stubJobs([{ states: ['QUEUED', 'NO_RESULTS'], results: [] }]);
    openSearch();
    submitExample();
    waitForQueued();
    cy.tick(POLL_INTERVAL);
    cy.wait('@status-1');
    cy.contains('No matching metagenomes found').should('be.visible');
    cy.contains('Results Dashboard').should('not.exist');
    cy.contains('Error whilst searching').should('not.exist');
    cy.get('#bw-examples-button').should('be.enabled');
    cy.tick(POLL_INTERVAL * 3);
    cy.then(() => expect(api.jobs[0].polls).to.equal(2));
  });

  it('displays the job failure reason and allows another search', () => {
    api = stubJobs([
      { states: ['QUEUED', 'FAILED'], reason: 'The search index is temporarily unavailable.' },
      { states: ['QUEUED', 'RUNNING', 'SUCCESS'] },
    ]);
    openSearch();
    submitExample();
    waitForQueued();
    cy.tick(POLL_INTERVAL);
    cy.wait('@status-1');
    cy.contains('Error whilst searching').should('be.visible')
      .and('contain', 'The search index is temporarily unavailable.');
    submitExample();
    waitForQueued(2);
    cy.contains('Error whilst searching').should('not.exist');
    finishSearch(2);
    cy.then(() => {
      expect(api.jobs[0].polls).to.equal(2);
      expect(api.jobs[0].resultRequests).to.equal(0);
    });
  });

  it('stops polling on Clear and keeps a subsequent search free of stale results', () => {
    api = stubJobs([
      { states: ['QUEUED', 'SUCCESS'], results: [{ ...RESULTS[0], acc: 'ERR999999' }] },
      { states: ['QUEUED', 'RUNNING', 'SUCCESS'] },
    ]);
    openSearch();
    submitExample();
    waitForQueued();
    cy.get('#clear-button-mag').should('be.enabled').click();
    cy.contains('Search queued').should('not.exist');
    cy.tick(POLL_INTERVAL * 3);
    cy.contains('Results Dashboard').should('not.exist');
    submitExample();
    waitForQueued(2);
    finishSearch(2);
    cy.contains('ERR999999').should('not.exist');
    cy.then(() => {
      expect(api.jobs[0].polls).to.equal(1);
      expect(api.jobs[0].resultRequests).to.equal(0);
    });
  });

  it('stops polling when navigating away from the search page', () => {
    api = stubJobs([{ states: ['QUEUED', 'SUCCESS'] }]);
    openSearch();
    submitExample();
    waitForQueued();
    // The logo uses the app router, so this tests component unmount cleanup.
    cy.get('.vf-hero h4 a').click();
    cy.location('pathname').should('equal', '/metagenomics/');
    cy.get('#bw-examples-button').should('not.exist');
    cy.tick(POLL_INTERVAL * 3);
    cy.then(() => {
      expect(api.jobs[0].polls).to.equal(1);
      expect(api.jobs[0].resultRequests).to.equal(0);
    });
  });

  it('fetches async results from the genome presence tab with catalogue context', () => {
    api = stubJobs([{ states: ['QUEUED', 'RUNNING', 'SUCCESS'] }]);
    openGenome();
    cy.contains('button', 'Click to Search').click();
    cy.wait('@submit-1').then(({ request }) => {
      const url = new URL(request.url);
      expect(url.searchParams.get('accession')).to.equal('MGYG000000001');
      expect(url.searchParams.get('catalogue')).to.equal('mar1');
    });
    cy.wait('@status-1');
    cy.contains('Search queued').should('be.visible');
    finishSearch();
  });

  it('stops genome polling when leaving the presence tab', () => {
    api = stubJobs([{ states: ['QUEUED', 'SUCCESS'] }]);
    openGenome();
    cy.contains('button', 'Click to Search').click();
    waitForQueued();
    cy.contains('a.vf-tabs__link', 'Overview').click();
    cy.location('hash').should('equal', '#overview');
    cy.tick(POLL_INTERVAL * 3);
    cy.contains('a.vf-tabs__link', 'Presence in metagenomes').click();
    cy.contains('button', 'Click to Search').should('be.enabled');
    cy.contains('Search queued').should('not.exist');
    cy.contains('Results Dashboard').should('not.exist');
    cy.then(() => {
      expect(api.jobs[0].polls).to.equal(1);
      expect(api.jobs[0].resultRequests).to.equal(0);
    });
  });
});
