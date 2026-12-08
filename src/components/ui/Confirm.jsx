import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";

// A confirmation modal that replaces window.confirm().
//   const confirm = useConfirm();
//   if (!(await confirm({ title, message, confirmLabel, danger: true }))) return;

const ConfirmContext = createContext(null);

export function ConfirmProvider({ children }) {
  const [state, setState] = useState(null); // { title, message, confirmLabel, cancelLabel, danger, resolve }
  const confirmBtn = useRef(null);

  const confirm = useCallback(
    (opts) =>
      new Promise((resolve) => {
        setState({ confirmLabel: "Confirm", cancelLabel: "Cancel", danger: false, ...opts, resolve });
      }),
    []
  );

  const close = useCallback(
    (result) => {
      if (state) state.resolve(result);
      setState(null);
    },
    [state]
  );

  useEffect(() => {
    if (!state) return;
    confirmBtn.current?.focus();
    const onKey = (e) => {
      if (e.key === "Escape") close(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [state, close]);

  return (
    <ConfirmContext.Provider value={confirm}>
      {children}
      {state && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-navy/40 p-4"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) close(false);
          }}
        >
          <div
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="confirm-title"
            className="flex w-full max-w-md flex-col gap-4 rounded-card bg-white p-6 shadow-pop"
          >
            <div className="flex items-start gap-3">
              <span
                className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-lg ${
                  state.danger ? "bg-red-tint text-red-dark" : "bg-tint text-royal"
                }`}
              >
                <i className={`bi ${state.danger ? "bi-exclamation-triangle-fill" : "bi-question-circle-fill"}`} />
              </span>
              <div className="flex flex-col gap-1">
                <h2 id="confirm-title" className="text-[1.1rem] font-bold text-navy">
                  {state.title}
                </h2>
                {state.message && <div className="text-[.9rem] text-muted">{state.message}</div>}
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" className="btn-outline" onClick={() => close(false)}>
                {state.cancelLabel}
              </button>
              <button
                type="button"
                ref={confirmBtn}
                className={state.danger ? "btn-danger" : "btn-primary"}
                onClick={() => close(true)}
              >
                {state.confirmLabel}
              </button>
            </div>
          </div>
        </div>
      )}
    </ConfirmContext.Provider>
  );
}

export function useConfirm() {
  const ctx = useContext(ConfirmContext);
  if (!ctx) throw new Error("useConfirm must be used inside <ConfirmProvider>");
  return ctx;
}
