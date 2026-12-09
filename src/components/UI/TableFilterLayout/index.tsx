import React, { useEffect, useId, useRef, useState } from 'react';
import 'styles/filters.css';
import './style.css';

type TableFilterLayoutProps = {
  filters: React.ReactNode;
  children: React.ReactNode;
  label?: string;
};

const TableFilterLayout: React.FC<TableFilterLayoutProps> = ({
  filters,
  children,
  label = 'Table filters',
}) => {
  const [mobile, setMobile] = useState(
    () => window.matchMedia('(max-width: 845px)').matches
  );
  const [open, setOpen] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const id = useId();

  useEffect(() => {
    const media = window.matchMedia('(max-width: 845px)');
    const update = () => {
      setMobile(media.matches);
      setOpen(false);
    };
    media.addEventListener('change', update);
    return () => media.removeEventListener('change', update);
  }, []);

  useEffect(() => {
    if (!open) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = previous;
    };
  }, [open]);

  const fields = (
    <div className="mg-filter-layout__fields vf-stack vf-stack--400">
      {filters}
    </div>
  );

  return (
    <div className="mg-filter-layout">
      {mobile ? (
        <>
          <button
            type="button"
            className="vf-button vf-button--secondary vf-button--sm mg-filter-layout__toggle"
            aria-haspopup="dialog"
            aria-controls={id}
            aria-expanded={open}
            onClick={() => {
              dialog.current?.showModal();
              setOpen(true);
            }}
          >
            Filters
          </button>
          <dialog
            ref={dialog}
            id={id}
            className="mg-filter-layout__drawer"
            aria-labelledby={`${id}-title`}
            onClose={() => setOpen(false)}
            onKeyDown={(event) => {
              if (event.key === 'Escape') {
                event.preventDefault();
                dialog.current?.close();
              }
            }}
            onClick={(event) => {
              if (event.target !== event.currentTarget) return;
              const bounds = event.currentTarget.getBoundingClientRect();
              if (
                event.clientX < bounds.left ||
                event.clientX > bounds.right ||
                event.clientY < bounds.top ||
                event.clientY > bounds.bottom
              )
                dialog.current?.close();
            }}
          >
            <div className="mg-filter-layout__header">
              <h3 id={`${id}-title`}>{label}</h3>
              <button
                type="button"
                className="vf-button vf-button--link mg-filter-layout__close"
                aria-label="Close filters"
                onClick={() => dialog.current?.close()}
              >
                Close
              </button>
            </div>
            {fields}
            <button
              type="button"
              className="vf-button vf-button--primary vf-button--sm mg-filter-layout__done"
              onClick={() => dialog.current?.close()}
            >
              Show results
            </button>
          </dialog>
        </>
      ) : (
        <aside className="mg-filter-layout__sidebar" aria-label={label}>
          {fields}
        </aside>
      )}
      <div className="mg-filter-layout__results">{children}</div>
    </div>
  );
};

export default TableFilterLayout;
