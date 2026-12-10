import { openPage } from '../util/util';
import config from 'utils/config';

// Exercise the app's EEZ polygon integration without loading Google's remote SDK.
const stubGoogleMaps = (win) => {
  function OverlayView() {}
  OverlayView.prototype.setMap = function(map) { this.map = map; };
  OverlayView.prototype.getMap = function() { return this.map; };

  class Map {
    fitBounds() {}
  }
  class Marker {
    addListener() {}
    getDraggable() { return false; }
    setMap() {}
  }
  Marker.MAX_ZINDEX = 1000;
  class LatLngBounds {
    extend() { return this; }
  }
  class Polygon {
    constructor(options) { this.options = options; }
    setMap(map) { win.drawEezPolygon(this.options, map); }
  }
  win.drawEezPolygon = cy.stub().as('drawEezPolygon');
  win.google = { maps: {
    version: '3.0.0', Map, Marker, LatLngBounds, Polygon, OverlayView,
    InfoWindow: class {},
    event: { addListener: () => ({ remove() {} }), trigger() {} },
  } };
};

const visitSample = ({ metadata = { lat: '59.89961', lon: '10.71999' }, aquatic = true,
  region = { MRGID: 5686, preferredGazetteerName: 'Norwegian Exclusive Economic Zone' }, outside = false } = {}) => {
  const biome = aquatic
    ? { biome_name: 'Marine', lineage: 'root:Environmental:Aquatic:Marine' }
    : { biome_name: 'Soil', lineage: 'root:Environmental:Terrestrial:Soil' };
  cy.intercept({ url: '**', middleware: true }, (request) => {
    const { hostname } = new URL(request.url);
    const isStubbedApi = [`${config.api_v2}samples/SAMEA1`, `${config.api_v2}studies/MGYS1/publications`].includes(request.url);
    if (!isStubbedApi && !['localhost', '127.0.0.1', 'marineregions.org'].includes(hostname)) {
      request.reply({ statusCode: 200, body: '' });
    }
  });
  cy.intercept('GET', `${config.api_v2}samples/SAMEA1`, {
    accession: 'SAMEA1', ena_accessions: ['SAMEA1'], first_accession: 'SAMEA1',
    sample_title: 'EEZ sample', updated_at: '2026-01-01T00:00:00Z', biome,
    metadata: { ...metadata, sample_description: 'Sample metadata remains available' },
    studies: [{ accession: 'MGYS1', biome }],
  });
  cy.intercept('GET', `${config.api_v2}studies/MGYS1/publications`, { items: [], count: 0 });
  cy.intercept('GET', 'https://marineregions.org/rest/getGazetteerRecordsByLatLong.json/**',
    outside ? { statusCode: 404, body: [] } : { body: [region] }).as('eezLookup');
  cy.intercept('GET', 'https://marineregions.org/rest/getGazetteerGeometries.ttl/**', {
    body: 'POLYGON ((10 59,11 59,11 60,10 59))',
  }).as('eezGeometry');
  openPage('samples/SAMEA1', { onBeforeLoad: stubGoogleMaps });
  cy.contains('h2', 'Sample overview (SAMEA1)').should('be.visible');
  cy.get('[data-cy=sample-metadata]').should('contain', 'Sample metadata remains available');
  cy.contains('h6', 'EEZ Metadata').should('be.visible');
};

const checkEezPanel = () => {
  cy.contains('h6', 'EEZ Metadata').parent().as('eezPanel');
  cy.get('@eezPanel').invoke('text').should('not.match', /ABS|obligations|benefit-sharing|ABSint|DSI|BBNJ/);
  cy.get('@eezPanel').contains('summary', 'More info').click();
  cy.get('@eezPanel').contains('a', 'The Marine Regions getGazetteerRecordsByLatLong')
    .should('have.attr', 'href', 'https://marineregions.org/gazetteer.php?p=webservices&type=rest#/getGazetteerRecordsByLatLong');
  cy.get('@eezPanel').should('contain', 'United Nations Convention on the Law of the Sea');
};

describe('EEZ information without ABS guidance', () => {
  it('keeps the EEZ lookup, sovereignty and map polygon', () => {
    visitSample();
    cy.wait('@eezLookup').its('request.url').should('contain', '/59.89961/10.71999/?typeID=70&offset=0');
    checkEezPanel();
    cy.get('@eezPanel').should('contain', 'Norwegian Exclusive Economic Zone')
      .and('contain', 'This EEZ is under the sovereignty of Norway.');
    cy.get('@eezPanel').find('abbr[title="Exclusive Economic Zone"]').should('contain', 'EEZ Info');
    cy.wait('@eezGeometry').its('request.url').should('contain', '/5686/');
    cy.get('@drawEezPolygon').should('have.been.calledWithMatch', {
      paths: [{ lat: 59, lng: 10 }, { lat: 59, lng: 11 }, { lat: 60, lng: 11 }, { lat: 59, lng: 10 }],
    });
  });

  it('keeps the names of all sovereigns in a shared EEZ', () => {
    visitSample({ region: { MRGID: 8389, preferredGazetteerName: 'Overlapping claim Falkland / Malvinas Islands: United Kingdom / Argentina' } });
    cy.wait('@eezLookup');
    checkEezPanel();
    cy.get('@eezPanel').should('contain', 'sovereignty of 2 nations:');
    cy.get('@eezPanel').contains('p', /^United Kingdom$/).should('exist');
    cy.get('@eezPanel').contains('p', /^Argentina$/).should('exist');
  });

  it('shows EEZ information when the local table has no matching record', () => {
    visitSample({ region: { MRGID: 99999999, preferredGazetteerName: 'Unlisted EEZ' } });
    cy.wait('@eezLookup');
    checkEezPanel();
    cy.get('@eezPanel').should('contain', 'Unlisted EEZ').and('not.contain', 'sovereignty');
  });

  it('keeps the beyond-EEZ message without benefit-sharing guidance', () => {
    visitSample({ outside: true });
    cy.wait('@eezLookup');
    checkEezPanel();
    cy.get('@eezPanel').should('contain', 'this sample originates from a region beyond an EEZ.');
    cy.get('@eezGeometry.all').should('have.length', 0);
  });

  it('keeps the missing-coordinates explanation', () => {
    visitSample({ metadata: {} });
    checkEezPanel();
    cy.get('@eezPanel').should('contain', 'This sample does not have coordinates, so no EEZ information can be provided');
    cy.get('@eezLookup.all').should('have.length', 0);
  });

  it('keeps the unsupported-biome explanation', () => {
    visitSample({ aquatic: false });
    checkEezPanel();
    cy.get('@eezPanel').should('contain', 'The sample is from a biome for which MGnify does not currently report EEZ information.');
    cy.get('@eezLookup.all').should('have.length', 0);
  });
});
