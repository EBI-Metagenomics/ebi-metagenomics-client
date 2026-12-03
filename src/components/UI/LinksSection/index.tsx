import React from 'react';
import ArrowForLink from 'components/UI/ArrowForLink';

export type LinksSectionItem = {
  title: string;
  description: string;
  href: string;
  linkText: string;
};

/**
 * A bordered block of titled links, e.g. a catalogue's FTP site and README.
 */
const LinksSection: React.FC<{ title: string; items: LinksSectionItem[] }> = ({
  title,
  items,
}) => (
  <section className={'vf-section mg-bordered'}>
    <h3 className={'vf-heading vf-heading--3'}>{title}</h3>
    {items.map((item, index) => (
      <React.Fragment key={item.href}>
        {index > 0 && <hr className="vf-divider" />}
        <div className="vf-flag vf-flag--top vf-flag--200">
          <div className="vf-flag__body">
            <h5 className="vf-card__subheading">{item.title}</h5>
            <p className={'vf-text'}>{item.description}</p>
          </div>
          <div className="vf-flag__media">
            <a
              className={'vf-link'}
              style={{ textWrap: 'nowrap' }}
              href={item.href}
              target="_blank"
              rel="noreferrer"
            >
              {item.linkText}
              <ArrowForLink />
            </a>
          </div>
        </div>
      </React.Fragment>
    ))}
  </section>
);

export default LinksSection;
