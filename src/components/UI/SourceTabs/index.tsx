import React from 'react';

export type SourceTab = {
  id: string;
  label: string;
};

type SourceTabsProps = {
  tabs: SourceTab[];
  activeId: string;
  onChange: (id: string) => void;
};

/**
 * Tabs that switch which source file a single card below them shows, e.g. one
 * Krona plot per reference database. Kept in component state, not the URL.
 */
const SourceTabs: React.FC<SourceTabsProps> = ({ tabs, activeId, onChange }) => (
  <div className="vf-tabs mg-search-tabs">
    <ul className="vf-tabs__list" role="tablist">
      {tabs.map(({ id, label }) => {
        const isActive = id === activeId;
        return (
          <li className="vf-tabs__item" key={id}>
            <button
              type="button"
              role="tab"
              aria-selected={isActive}
              className={`vf-tabs__link mg-button-as-tab ${
                isActive ? 'is-active' : ''
              }`}
              onClick={() => onChange(id)}
            >
              {label}
            </button>
          </li>
        );
      })}
    </ul>
  </div>
);

export default SourceTabs;
