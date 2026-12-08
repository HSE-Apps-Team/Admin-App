import React, { useEffect } from "react";

/** A simple dialog. Closes on Escape or a click on the backdrop. */
export default function Modal({ open, title, onClose, children, footer, width = 520 }) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e) => {
      if (e.key === "Escape") onClose?.();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-navy/40 p-4"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose?.();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="modal-title"
        className="flex max-h-[90vh] w-full flex-col gap-4 overflow-y-auto rounded-card bg-white p-6 shadow-pop"
        style={{ maxWidth: width }}
      >
        <div className="flex items-center gap-3">
          <h2 id="modal-title" className="m-0 flex-grow text-[1.15rem] font-bold text-navy">
            {title}
          </h2>
          <button type="button" aria-label="Close" className="icon-btn text-muted" onClick={onClose}>
            <i className="bi bi-x-lg" />
          </button>
        </div>
        {children}
        {footer && <div className="flex justify-end gap-2">{footer}</div>}
      </div>
    </div>
  );
}
