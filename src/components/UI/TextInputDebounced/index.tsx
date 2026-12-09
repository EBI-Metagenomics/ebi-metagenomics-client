import React, { useEffect, useState } from 'react';
import 'styles/filters.css';
import useQueryParamState from '@/hooks/queryParamState/useQueryParamState';
import { useDebounce } from 'react-use';
import { camelCase } from 'lodash-es';

type TextInputDebouncedProps = {
  namespace: string;
  placeholder?: string;
  label?: string;
};
const TextInputDebounced: React.FC<TextInputDebouncedProps> = ({
  namespace,
  placeholder = 'Enter your search terms',
  label = 'Text search',
}) => {
  const [searchParam, setSearchParam] = useQueryParamState<string>(
    camelCase(`${namespace} search`)
  );
  const [, setPage] = useQueryParamState<number>(
    camelCase(`${namespace} page`)
  );
  const [value, setValue] = useState<string>(searchParam || '');

  useEffect(() => {
    setValue(searchParam || '');
  }, [searchParam]);

  useDebounce(
    () => {
      if (value === (searchParam || '')) return;
      setSearchParam(value);
      setPage(1);
    },
    300,
    [value, searchParam]
  );

  return (
    <fieldset className="vf-form__fieldset mg-filter-field mg-textsearch">
      <legend className="vf-form__legend">{label}</legend>
      <input
        type="search"
        placeholder={placeholder}
        id={`searchitem${namespace ? `-${namespace}` : ''}`}
        aria-label={label}
        className="vf-form__input"
        onChange={(event) => setValue(event.target.value)}
        value={value}
      />
    </fieldset>
  );
};

export default TextInputDebounced;
