import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import type { User, Workspace } from "../shared/http/contracts";
import { api } from "../shared/http/client";
interface AppContextValue {
  data: Workspace;
  user: User;
  manager: boolean;
  admin: boolean;
  refresh: () => Promise<void>;
  mutate: <T = unknown>(
    path: string,
    method: string,
    body: unknown,
  ) => Promise<T>;
  notify: (message: string) => void;
}
const Context = createContext<AppContextValue | null>(null);
export function useApp() {
  const context = useContext(Context);
  if (!context) throw new Error("Workspace is not available");
  return context;
}
export function WorkspaceProvider({
  user,
  children,
}: {
  user: User;
  children: ReactNode;
}) {
  const [data, setData] = useState<Workspace | null>(null);
  const [error, setError] = useState("");
  const [toast, setToast] = useState("");
  const keys = useRef(new Map<string, string>());
  const notify = (message: string) => setToast(message);
  async function refresh() {
    try {
      setData(await api<Workspace>("/workspace"));
      setError("");
    } catch (e) {
      setError((e as Error).message);
      throw e;
    }
  }
  useEffect(() => {
    refresh().catch(() => {});
  }, [user.id]);
  useEffect(() => {
    if (!toast) return;
    const id = setTimeout(() => setToast(""), 6000);
    return () => clearTimeout(id);
  }, [toast]);
  async function mutate<T>(
    path: string,
    method: string,
    body: unknown,
  ): Promise<T> {
    const fingerprint = JSON.stringify([path, method, body]);
    let key = keys.current.get(fingerprint);
    if (!key) {
      key = crypto.randomUUID();
      keys.current.set(fingerprint, key);
    }
    const result = await api<T>(path, method, body, key);
    keys.current.delete(fingerprint);
    try {
      await refresh();
    } catch {
      notify("Saved. Refresh the workspace to see the latest data.");
    }
    return result;
  }
  if (!data)
    return (
      <main className="loading-screen" aria-live="polite">
        {error ? (
          <>
            <h2>Workspace unavailable</h2>
            <p>{error}</p>
            <button
              className="btn primary"
              onClick={() => refresh().catch(() => {})}
            >
              Try again
            </button>
          </>
        ) : (
          <>
            <div className="spinner" />
            <p>Opening your stockroom…</p>
          </>
        )}
      </main>
    );
  return (
    <Context.Provider
      value={{
        data,
        user,
        manager: user.role !== "clerk",
        admin: user.role === "admin",
        refresh,
        mutate,
        notify,
      }}
    >
      {error && (
        <div className="workspace-error" role="alert">
          {error}
          <button onClick={() => refresh().catch(() => {})}>Refresh</button>
        </div>
      )}
      {children}
      {toast && (
        <div className="toast" role="status">
          {toast}
          <button
            aria-label="Dismiss notification"
            onClick={() => setToast("")}
          >
            ×
          </button>
        </div>
      )}
    </Context.Provider>
  );
}
