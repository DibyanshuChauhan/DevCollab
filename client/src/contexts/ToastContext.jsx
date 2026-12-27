import React, { createContext, useContext, useState, useCallback } from 'react';
import {
  CheckCircle2,
  AlertCircle,
  AlertTriangle,
  Info,
  X,
  HelpCircle,
} from 'lucide-react';

const ToastContext = createContext(null);

export const ToastProvider = ({ children }) => {
  const [toasts, setToasts] = useState([]);
  const [modalConfig, setModalConfig] = useState(null);

  const removeToast = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const addToast = useCallback(
    ({ type = 'info', message, duration = 3500 }) => {
      const id = Date.now().toString() + Math.random().toString(36).slice(2, 6);
      setToasts((prev) => [...prev, { id, type, message }]);

      if (duration > 0) {
        setTimeout(() => {
          removeToast(id);
        }, duration);
      }
      return id;
    },
    [removeToast]
  );

  const toast = {
    success: (msg, duration) => addToast({ type: 'success', message: msg, duration }),
    error: (msg, duration) => addToast({ type: 'error', message: msg, duration }),
    warning: (msg, duration) => addToast({ type: 'warning', message: msg, duration }),
    info: (msg, duration) => addToast({ type: 'info', message: msg, duration }),
  };

  const confirmModal = useCallback(
    ({
      title = 'Are you sure?',
      message = 'Please confirm this action.',
      confirmText = 'Confirm',
      cancelText = 'Cancel',
      variant = 'danger', // 'danger' | 'primary' | 'warning'
      onConfirm,
    }) => {
      return new Promise((resolve) => {
        setModalConfig({
          title,
          message,
          confirmText,
          cancelText,
          variant,
          onConfirm: async () => {
            setModalConfig(null);
            if (onConfirm) await onConfirm();
            resolve(true);
          },
          onCancel: () => {
            setModalConfig(null);
            resolve(false);
          },
        });
      });
    },
    []
  );

  return (
    <ToastContext.Provider value={{ toast, confirmModal }}>
      {children}

      {/* Toast Notification Container (Top Right) */}
      <div className="fixed top-5 right-5 z-[9999] flex flex-col space-y-2.5 max-w-sm w-full pointer-events-none">
        {toasts.map((t) => {
          const config = {
            success: {
              icon: CheckCircle2,
              bg: 'bg-emerald-50 border-emerald-200 text-emerald-900',
              iconColor: 'text-emerald-600',
            },
            error: {
              icon: AlertCircle,
              bg: 'bg-rose-50 border-rose-200 text-rose-900',
              iconColor: 'text-rose-600',
            },
            warning: {
              icon: AlertTriangle,
              bg: 'bg-amber-50 border-amber-200 text-amber-900',
              iconColor: 'text-amber-600',
            },
            info: {
              icon: Info,
              bg: 'bg-indigo-50 border-indigo-200 text-indigo-900',
              iconColor: 'text-indigo-600',
            },
          }[t.type] || {
            icon: Info,
            bg: 'bg-slate-50 border-slate-200 text-slate-900',
            iconColor: 'text-slate-600',
          };

          const Icon = config.icon;

          return (
            <div
              key={t.id}
              className={`pointer-events-auto p-3.5 rounded-xl border shadow-lg flex items-start space-x-3 transition-all duration-200 animate-slide-in ${config.bg}`}
            >
              <Icon className={`w-4 h-4 shrink-0 mt-0.5 ${config.iconColor}`} />
              <div className="flex-1 text-xs font-medium leading-relaxed pr-1">
                {t.message}
              </div>
              <button
                onClick={() => removeToast(t.id)}
                className="text-slate-400 hover:text-slate-600 p-0.5 rounded transition-colors"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          );
        })}
      </div>

      {/* In-App Confirmation Dialog (Replaces ugly browser window.confirm popups) */}
      {modalConfig && (
        <div className="fixed inset-0 z-[9998] flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-sm animate-fade-in">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-md p-6 overflow-hidden">
            <div className="flex items-start space-x-3.5">
              <div
                className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                  modalConfig.variant === 'danger'
                    ? 'bg-rose-50 text-rose-600 border border-rose-100'
                    : modalConfig.variant === 'warning'
                    ? 'bg-amber-50 text-amber-600 border border-amber-100'
                    : 'bg-indigo-50 text-indigo-600 border border-indigo-100'
                }`}
              >
                {modalConfig.variant === 'danger' ? (
                  <AlertTriangle className="w-5 h-5" />
                ) : (
                  <HelpCircle className="w-5 h-5" />
                )}
              </div>
              <div>
                <h3 className="text-sm font-bold text-slate-900">{modalConfig.title}</h3>
                <p className="text-xs text-slate-500 mt-1.5 leading-relaxed">
                  {modalConfig.message}
                </p>
              </div>
            </div>

            <div className="flex items-center justify-end space-x-2.5 mt-6 pt-4 border-t border-slate-100">
              <button
                onClick={modalConfig.onCancel}
                className="px-3.5 py-1.5 text-xs font-medium text-slate-600 hover:text-slate-800 hover:bg-slate-100 rounded-lg transition-colors"
              >
                {modalConfig.cancelText}
              </button>
              <button
                onClick={modalConfig.onConfirm}
                className={`px-4 py-1.5 text-xs font-semibold text-white rounded-lg shadow-sm transition-colors ${
                  modalConfig.variant === 'danger'
                    ? 'bg-rose-600 hover:bg-rose-700'
                    : modalConfig.variant === 'warning'
                    ? 'bg-amber-600 hover:bg-amber-700'
                    : 'bg-indigo-600 hover:bg-indigo-700'
                }`}
              >
                {modalConfig.confirmText}
              </button>
            </div>
          </div>
        </div>
      )}
    </ToastContext.Provider>
  );
};

export const useToast = () => {
  const context = useContext(ToastContext);
  if (!context) {
    throw new Error('useToast must be used within a ToastProvider');
  }
  return context;
};
