import { useCallback, useState } from "react";
import { useFocusEffect } from "expo-router";
import { secureFetch } from "../lib/api";
import { useAuth } from "../context/AuthContext";
import { Portfolio } from "../lib/types";

export type { Portfolio };

export function usePortfolios() {
  const { userId } = useAuth();
  const [portfolios, setPortfolios] = useState<Portfolio[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    if (!userId) return;
    try {
      const res = await secureFetch(`/portfolios/user/${userId}`);
      if (!res.ok) throw new Error();
      setPortfolios(await res.json());
      setError(null);
    } catch {
      setError("Couldn't load your portfolios.");
    }
  }, [userId]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  const refresh = useCallback(async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  }, [load]);

  const send = useCallback(
    async (path: string, method: string, body?: unknown) => {
      const res = await secureFetch(path, { method, body: body !== undefined ? JSON.stringify(body) : undefined });
      if (!res.ok) throw new Error(`${method} ${path} failed`);
      await load();
    },
    [load],
  );

  const create = useCallback(
    (name: string, goal?: number) => send("/portfolios", "POST", { name, userId, ...(goal !== undefined && { goal }) }),
    [send, userId],
  );
  const rename = useCallback((id: string, name: string) => send(`/portfolios/${id}`, "PATCH", { id, name }), [send]);
  const setDisplayCurrency = useCallback(
    (id: string, currency: string) => send(`/portfolios/${id}`, "PATCH", { id, displayCurrency: currency }),
    [send],
  );
  const remove = useCallback((id: string) => send(`/portfolios/${id}`, "DELETE"), [send]);

  return { portfolios, error, refreshing, refresh, create, rename, setDisplayCurrency, remove };
}
