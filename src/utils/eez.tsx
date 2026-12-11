import React from 'react';

export type Sov = { name: string };

export type SovereignsArray = Sov[];

export type EezMetadata = {
  eezInfoPrefix?: string;
  eezInfoText?: string;
  eezName?: string;
  eezBadgeColor?: string;
  sovereigns?: SovereignsArray;
  hasMultipleSovereigns?: boolean;
  beyondEez?: boolean;
};

export const EezInfo: React.FC<{ eezData: EezMetadata }> = ({ eezData }) => {
  if (!eezData || (!eezData.eezInfoText && !eezData.beyondEez))
    return null as any;
  const prefix = eezData.eezInfoPrefix || '';
  if (eezData.beyondEez) {
    return (
      <div className="vf-meta__details">
        <p>
          <span
            className={`vf-badge vf-badge--${
              eezData.eezBadgeColor || 'tertiary'
            }`}
          >
            <abbr title="Exclusive Economic Zone" className="eez-abbr">
              EEZ Info
            </abbr>
          </span>
          &nbsp;
          {`${prefix} a region beyond an EEZ.`}
        </p>
      </div>
    );
  }
  return (
    <div className="vf-meta__details">
      <p>
        <span
          className={`vf-badge vf-badge--${eezData.eezBadgeColor || 'primary'}`}
        >
          <abbr title="Exclusive Economic Zone" className="eez-abbr">
            EEZ Info
          </abbr>
        </span>
        &nbsp;
        {eezData.eezInfoText}
      </p>
    </div>
  );
};

export const DisplaySovereigntyInfo: React.FC<{ eezData: EezMetadata }> = ({
  eezData,
}) => {
  if (!eezData) return null as any;

  if (eezData.hasMultipleSovereigns) {
    const count =
      (eezData && eezData.sovereigns && eezData.sovereigns.length) || 0;
    return (
      <>
        <p>
          {`This EEZ falls within the sovereignty of ${
            count || 'unknown'
          } nations:`}
        </p>
        {(eezData.sovereigns || []).map((sovereign: Sov, idx: number) => (
          <div className="vf-meta__details" key={`${sovereign.name}-${idx}`}>
            <p>{sovereign.name}</p>
          </div>
        ))}
      </>
    );
  }

  const sovereign = eezData && eezData.sovereigns && eezData.sovereigns[0];
  if (!sovereign) return null as any;
  return (
    <div className="vf-meta__details">
      <p>{`This EEZ is under the sovereignty of ${sovereign.name}.`}</p>
    </div>
  );
};

export const defaultEezMetadata: Partial<Required<EezMetadata>> = {
  eezInfoPrefix: '',
  eezInfoText: '',
  eezName: '',
  eezBadgeColor: '',
  sovereigns: [],
  hasMultipleSovereigns: false,
  beyondEez: false,
};

export default EezInfo;
