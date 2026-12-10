import React from 'react';
import LexicMapSearch from 'components/Genomes/LexicMap';

const GeneSearch: React.FC = () => {
  return (
    <div>
      <h2>Short DNA sequence against MGnify catalogues</h2>
      <LexicMapSearch />
    </div>
  );
};

export default GeneSearch;
