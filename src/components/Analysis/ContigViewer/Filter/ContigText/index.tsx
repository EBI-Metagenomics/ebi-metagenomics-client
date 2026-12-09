import React, { memo } from 'react';
import TextInputDebounced from 'components/UI/TextInputDebounced';

type ContigTextFilterProps = {
  title: string;
  placeholder: string;
};

const ContigTextFilter: React.FC<ContigTextFilterProps> = ({
  title,
  placeholder,
}) => {
  return (
    <TextInputDebounced
      namespace={`${title.replaceAll(' ', '_').toLowerCase()}_`}
      placeholder={placeholder}
      label={title}
    />
  );
};
export default memo(ContigTextFilter);
