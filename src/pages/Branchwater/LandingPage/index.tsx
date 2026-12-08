import { publicImageUrl } from 'utils/assets';
import React from 'react';
import BranchwaterCard from 'pages/Branchwater/BranchwaterCard';
import './style.css';
import { Link } from 'react-router-dom';

const SourmashLogo = publicImageUrl('sourmash_logo.png');
const BranchwaterLogo = publicImageUrl('branchwater_logo.png');
const LexicMapLogo = publicImageUrl('lexicmap_logo.svg');

const LandingPage: React.FC = () => {
  return (
    <div className="bw-landing">
      {/* Breadcrumbs */}
      <nav className="vf-breadcrumbs" aria-label="Breadcrumb">
        <ul className="vf-breadcrumbs__list | vf-list vf-list--inline">
          <li className="vf-breadcrumbs__item">
            <a href="/" className="vf-breadcrumbs__link">
              Overview
            </a>
          </li>

          <li className="vf-breadcrumbs__item" aria-current="location">
            Nucleotide Sequence Search Tools
          </li>
        </ul>

        <span className="vf-breadcrumbs__heading">Related:</span>
        <ul className="vf-breadcrumbs__list vf-breadcrumbs__list--related | vf-list vf-list--inline">
          <li className="vf-breadcrumbs__item">
            <Link to={`/browse/genomes/`} className="vf-breadcrumbs__link">
              MGnify Genomes
            </Link>
          </li>
        </ul>
      </nav>
      {/* Intro Section */}
      <section className="bw-landing__intro | vf-stack vf-stack--600">
        <h1 className="vf-text-heading--2">Nucleotide Sequence Search Tools</h1>

        <p className="vf-lead">
          Discover where your genome sequences or fragments are found within
          MGnify genome catalogues and INSDC metagenomes. Choose a search method
          below to get started.
        </p>
      </section>

      {/* Cards Grid */}
      <div className="vf-grid vf-grid__col-3 bw-landing__cards">
        <BranchwaterCard
          to="/branchwater-search"
          title="Search genomes against metagenomes"
          subheading="Branchwater  search"
          text={
            <>
              Search INSDC metagenomes with genomic sequences (powered by{' '}
              <a
                className="bw-card__service"
                href="https://github.com/sourmash-bio/branchwater"
                target="_blank"
                rel="noreferrer"
              >
                <img
                  src={BranchwaterLogo}
                  alt="Branchwater logo"
                  className="bw-card__logo"
                />{' '}
                Branchwater
              </a>
              )
            </>
          }
        />

        <BranchwaterCard
          to="/mag-search"
          title="Search genomes against MGnify catalogues"
          subheading="sourmash signature compare"
          text={
            <>
              Search MGnify genome catalogues with genomic sequences (powered by{' '}
              <a
                className="bw-card__service"
                href="https://sourmash.readthedocs.io/en/latest/"
                target="_blank"
                rel="noreferrer"
              >
                <img
                  src={SourmashLogo}
                  alt="Sourmash logo"
                  className="bw-card__logo"
                />{' '}
                sourmash
              </a>
              )
            </>
          }
        />

        <BranchwaterCard
          to="/gene-search"
          title="Search short DNA sequences against MGnify catalogues"
          subheading="LexicMap search"
          text={
            <>
              Search MGnify genome catalogues with short DNA sequences (powered
              by{' '}
              <a
                className="bw-card__service"
                href="https://bioinf.shenwei.me/LexicMap/"
                target="_blank"
                rel="noreferrer"
              >
                <img
                  src={LexicMapLogo}
                  alt="LexicMap logo"
                  className="bw-card__logo"
                />{' '}
                LexicMap
              </a>
              )
            </>
          }
        />
      </div>
    </div>
  );
};

export default LandingPage;
