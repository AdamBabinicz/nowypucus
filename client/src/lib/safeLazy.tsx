import React from "react";

const RELOAD_KEY = "chunk_reload_at";

export const triggerChunkReload = (): boolean => {
  try {
    const last = Number(sessionStorage.getItem(RELOAD_KEY) || 0);
    if (Date.now() - last > 15000) {
      sessionStorage.setItem(RELOAD_KEY, String(Date.now()));
      window.location.reload();
      return true;
    }
  } catch {
    window.location.reload();
    return true;
  }
  return false;
};

export const safeLazy = <T extends React.ComponentType<any>>(
  importFunction: () => Promise<{ default: T }>,
) =>
  React.lazy(async () => {
    try {
      return await importFunction();
    } catch {
      const reloading = triggerChunkReload();
      return {
        default: (() =>
          reloading ? (
            <div className="min-h-[200px]" aria-hidden="true" />
          ) : (
            <div className="py-12 px-4 text-center">
              <p className="mb-4 text-sm opacity-80">
                Wersja strony została zaktualizowana. Odśwież stronę, aby załadować ten moduł.
              </p>
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="px-4 py-2 rounded-md bg-blue-600 text-white font-medium hover:bg-blue-700"
              >
                Odśwież stronę
              </button>
            </div>
          )) as unknown as T,
      };
    }
  });
