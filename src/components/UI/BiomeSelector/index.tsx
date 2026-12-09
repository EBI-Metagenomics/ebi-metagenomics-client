import React, { useContext, useEffect, useState } from 'react';

import axios, { type AxiosResponse } from 'axios';
import { countBy, filter, find, flatMap, groupBy, map, split } from 'lodash-es';
import Select from 'react-select';
import { getBiomeIcon } from '@/utils/biomes';
import {
  reactSelectStyles,
  reactSelectTheme,
} from 'styles/react-select-styles';
import useSharedQueryParamState from '@/hooks/queryParamState/useQueryParamState';
import useBiomes from 'hooks/data/useBiomes';
import { Biome, BiomeList } from '@/interfaces';
import 'styles/filters.css';
import UserContext from 'pages/Login/UserContext';

const BIOMES_PAGE_SIZE = 100;
const includeAllLineages = () => true;

type BiomeSelectorProps = {
  onSelect: (lineage: string) => void;
  lineageFilter?: (lineage: string) => boolean;
};

type OptionProps = {
  value: Biome | string;
  label: string | number | Record<string, unknown> | [];
};

const OptionLabel: React.FC<OptionProps> = ({ value, label }) => (
  <div className="vf-flag vf-flag--middle vf-flag--200">
    <div className="vf-flag__media">
      <span
        className={`biome_icon icon_xxs ${getBiomeIcon(
          typeof value === 'string' ? value : value.lineage
        )}`}
        style={{ float: 'initial' }}
      />
    </div>
    <div className="vf-flag__body">{String(label)}</div>
  </div>
);

const BiomeSelector: React.FC<BiomeSelectorProps> = ({
  onSelect,
  lineageFilter = includeAllLineages,
}) => {
  const { config } = useContext(UserContext);
  const { data: firstPage, loading: firstPageLoading } = useBiomes({
    page_size: BIOMES_PAGE_SIZE,
  });
  const [allBiomes, setAllBiomes] = useState<Biome[] | null>(null);
  const [paginatingRemaining, setPaginatingRemaining] = useState(false);

  useEffect(() => {
    if (!firstPage) return;
    const totalPages = Math.ceil((firstPage.count || 0) / BIOMES_PAGE_SIZE);
    if (totalPages <= 1) {
      setAllBiomes(firstPage.items);
      return;
    }
    let cancelled = false;
    setPaginatingRemaining(true);
    const remainingRequests: Promise<AxiosResponse<BiomeList>>[] = [];
    for (let p = 2; p <= totalPages; p += 1) {
      remainingRequests.push(
        axios.get<BiomeList>(
          `${config.api_v2}biomes/?page=${p}&page_size=${BIOMES_PAGE_SIZE}`
        )
      );
    }
    Promise.all(remainingRequests)
      .then((responses) => {
        if (cancelled) return;
        const rest = responses.flatMap((r) => r.data.items);
        setAllBiomes([...firstPage.items, ...rest]);
      })
      .catch(() => {
        if (cancelled) return;
        setAllBiomes(firstPage.items);
      })
      .finally(() => {
        if (cancelled) return;
        setPaginatingRemaining(false);
      });
    return () => {
      cancelled = true;
    };
  }, [firstPage, config.api_v2]);

  const loading = firstPageLoading || paginatingRemaining;
  const [biomeQP, setBiomeQP] = useSharedQueryParamState<string>('biome');
  const options = React.useMemo(() => {
    if (loading) {
      return [{ label: 'Loading...', value: 'root' }];
    }
    const filteredBiomes = filter(allBiomes ?? [], (biome) =>
      lineageFilter(biome.lineage as string)
    );
    const groupedLineages = groupBy(filteredBiomes, (biome) =>
      split(biome.lineage.replace('root:', ''), ':', 1).join(':')
    );
    return map(groupedLineages, (childBiomes, lineageLabel) => ({
      label: lineageLabel,
      options: childBiomes.map((biome) => ({
        value: biome,
        label: `${countBy(biome.lineage)[':'] >= 2 ? '↳  ' : ''}${
          lineageLabel === biome.biome_name
            ? `All ${lineageLabel}`
            : biome.biome_name
        }
            `,
      })),
    }));
  }, [allBiomes, loading, lineageFilter]);

  const value = loading
    ? null
    : find(flatMap(options, 'options'), (option) =>
        typeof option.value === 'string'
          ? option.value === biomeQP
          : option.value.lineage === biomeQP
      ) || null;

  return (
    <fieldset className="vf-form__fieldset mg-filter-field mg-biome-filter">
      <legend className="vf-form__legend">Biome</legend>
      <Select
        classNamePrefix="mg-select"
        theme={reactSelectTheme}
        styles={reactSelectStyles}
        placeholder="All biomes"
        value={value}
        onChange={(option, action) => {
          if (action.action === 'clear') {
            onSelect('');
            setBiomeQP('');
          } else if (action.action === 'select-option') {
            if (!option) return;
            const biomeId =
              typeof option.value === 'string'
                ? option.value
                : option.value.lineage;
            onSelect(biomeId);
            setBiomeQP(biomeId);
          }
        }}
        formatOptionLabel={(option) => <OptionLabel {...option} />}
        aria-label="Biome"
        isClearable
        isLoading={loading}
        isSearchable
        name="biome"
        inputId="biome-select"
        options={options}
      />
    </fieldset>
  );
};

export default BiomeSelector;
