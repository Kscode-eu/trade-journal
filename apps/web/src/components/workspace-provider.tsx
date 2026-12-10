"use client";

import { createContext, useContext, useEffect, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import { defaults, type Workspace } from "@/lib/workspace";
import { useApi } from "@/lib/use-api";

export const workspaceUrl = "/api/settings/workspace";
const Context = createContext({
  preferences: defaults,
  ready: false,
  error: null as string | null,
  refresh: () => {},
});
export const useWorkspace = () => useContext(Context);

export function WorkspaceProvider({ children }: { children: ReactNode }) {
  const path = usePathname();
  const { data, error, refresh } = useApi<Workspace>(path === "/login" ? null : workspaceUrl);
  useEffect(() => {
    window.addEventListener("focus", refresh);
    return () => window.removeEventListener("focus", refresh);
  }, [refresh]);
  return (
    <Context.Provider value={{ preferences: data ?? defaults, ready: !!data, error, refresh }}>
      {children}
    </Context.Provider>
  );
}
