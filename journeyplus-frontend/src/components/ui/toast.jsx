import React, { createContext, useContext, useState, useCallback } from "react";
import { X, CheckCircle, AlertCircle, Info } from "lucide-react";

const ToastContext = createContext(undefined);

export const ToastProvider = ({ children }) => {
  const [toasts, setToasts] = useState([]);

  const removeToast = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const toast = useCallback((message, type = "info", title) => {
    const id = Math.random().toString(36).substring(2, 9);
    setToasts((prev) => [...prev, { id, message, type, title }]);
    setTimeout(() => {
      removeToast(id);
    }, 4000);
  }, [removeToast]);

  return (
    <ToastContext.Provider value={{ toast, toasts, removeToast }}>
      {children}
      <div className="fixed bottom-4 right-4 z-[9999] flex flex-col gap-2 max-w-sm w-full">
        {toasts.map((t) => (
          <div
            key={t.id}
            className={`flex items-start justify-between p-4 rounded-lg shadow-lg border bg-card text-card-foreground animate-in slide-in-from-bottom-5 duration-200 border-border`}
          >
            <div className="flex gap-3">
              {t.type === "success" && <CheckCircle className="h-5 w-5 text-green-500 shrink-0" />}
              {t.type === "error" && <AlertCircle className="h-5 w-5 text-red-500 shrink-0" />}
              {t.type === "info" && <Info className="h-5 w-5 text-blue-500 shrink-0" />}
              <div className="flex flex-col gap-0.5">
                {t.title && <span className="font-semibold text-sm">{t.title}</span>}
                <span className="text-xs text-muted-foreground">{t.message}</span>
              </div>
            </div>
            <button
              onClick={() => removeToast(t.id)}
              className="text-muted-foreground hover:text-foreground ml-4"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
};

export const useToast = () => {
  const context = useContext(ToastContext);
  if (!context) {
    throw new Error("useToast must be used within a ToastProvider");
  }
  return context;
};
