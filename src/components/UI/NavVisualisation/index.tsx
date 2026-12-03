import React from 'react';
import 'components/Analysis/AmpliconTaxonomy/style.css';

export type NavVisualisationGroup = {
  id: string;
  title: string;
  items: { id: string; label: string }[];
  activeId: string;
  onChange: (id: string) => void;
};

const NavIcon = () => (
  <span className="taxonomy-nav-icon">
    <svg
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
    >
      <path d="M3 5H21V7H3V5Z" fill="currentColor" />
      <path d="M3 11H21V13H3V11Z" fill="currentColor" />
      <path d="M3 17H21V19H3V17Z" fill="currentColor" />
    </svg>
  </span>
);

/**
 * The amplicon taxonomy "Visualisation" layout: groups of choices in a left
 * navigation, with the chosen visualisation on the right.
 */
const NavVisualisation: React.FC<{
  title?: string;
  groups: NavVisualisationGroup[];
  children: React.ReactNode;
}> = ({ title = 'Visualisation', groups, children }) => (
  <details className="vf-details taxonomy-detail-with-nav" open>
    <summary className="vf-details--summary custom-vf-details--summary">
      {title}
    </summary>
    <div className="taxonomy-detail-content">
      <div className="taxonomy-nav">
        {groups.map((group) => (
          <details className="vf-details" open key={group.id}>
            <summary className="vf-details--summary custom-vf-details--summary">
              {group.title}
            </summary>
            <ul className="taxonomy-nav-list" aria-label={group.title}>
              {group.items.map((item) => {
                const isActive = item.id === group.activeId;
                return (
                  <li key={item.id}>
                    <button
                      type="button"
                      className={`vf-button__text taxonomy-nav-item ${
                        isActive ? 'active' : ''
                      }`}
                      style={{ width: '100%' }}
                      aria-pressed={isActive}
                      onClick={() => group.onChange(item.id)}
                    >
                      <NavIcon />
                      <span className="taxonomy-nav-text">{item.label}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </details>
        ))}
      </div>
      <div className="taxonomy-content-area">{children}</div>
    </div>
  </details>
);

export default NavVisualisation;
