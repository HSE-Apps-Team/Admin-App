import React, { createContext, useCallback, useContext, useMemo, useRef, useState } from "react";

// Small toasts that replace window.alert(). Use the hook:
//   const toast = useToast();
//   toast.success("Saved!");  toast.error("Something went wrong");  toast.info("...")

const ToastContext = createContext(null);

const STYLES = {
  success: { icon: "bi-check-circle-fill", color: "text-green", bar: "bg-green" },
  error: { icon: "bi-exclamation-octagon-fill", color: "text-red-dark", bar: "bg-real-red" },
  info: { icon: "bi-info-circle-fill", color: "text-royal", bar: "bg-royal" },
};

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const nextId = useRef(1);

  const dismiss = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const push = useCallback(
    (kind, message) => {
      const id = nextId.current++;
      setToasts((prev) => [...prev, { id, kind, message }]);
      // Errors stay a little longer so they can be read.
      setTimeout(() => dismiss(id), kind === "error" ? 7000 : 3500);
    },
    [dismiss]
  );

  const api = useMemo(
    () => ({
      success: (m) => push("success", m),
      error: (m) => push("error", m),
      info: (m) => push("info", m),
    }),
    [push]
  );

  return (
    <ToastContext.Provider value={api}>
      {children}
      <div
        className="pointer-events-none fixed bottom-6 right-6 z-[60] flex w-[360px] max-w-[calc(100vw-3rem)] flex-col gap-3"
        aria-live="polite"
        role="status"
      >
        {toasts.map((t) => {
          const s = STYLES[t.kind] || STYLES.info;
          return (
            <div
              key={t.id}
              className="pointer-events-auto flex items-start gap-3 overflow-hidden rounded-xl bg-white py-3 pl-0 pr-3 shadow-pop"
            >
              <span className={`w-1.5 self-stretch ${s.bar}`} />
              <i className={`bi ${s.icon} ${s.color} mt-0.5`} aria-hidden="true" />
              <span className="flex-1 text-[.88rem] text-ink">{t.message}</span>
              <button
                type="button"
                className="text-faint hover:text-ink"
                aria-label="Dismiss"
                onClick={() => dismiss(t.id)}
              >
                <i className="bi bi-x-lg" />
              </button>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error("useToast must be used inside <ToastProvider>");
  return ctx;
}
