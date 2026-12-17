"use client";
import { createContext, useContext, useEffect, useState } from "react";
import type { User } from "@supabase/supabase-js";
import { supabase } from "@/lib/supabase";

type Ctx = { user: User | null; name: string; loading: boolean };
const AuthCtx = createContext<Ctx>({ user: null, name: "", loading: true });

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [name, setName] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const sb = supabase();
    const load = async (u: User | null) => {
      setUser(u);
      if (u) {
        const { data } = await sb.from("profiles").select("name").eq("id", u.id).maybeSingle();
        setName(data?.name || (u.user_metadata?.name as string) || u.email?.split("@")[0] || "");
      } else setName("");
      setLoading(false);
    };
    sb.auth.getUser().then(({ data }) => load(data.user));
    const { data: sub } = sb.auth.onAuthStateChange((_e, session) => { load(session?.user ?? null); });
    return () => sub.subscription.unsubscribe();
  }, []);

  return <AuthCtx.Provider value={{ user, name, loading }}>{children}</AuthCtx.Provider>;
}
export const useAuth = () => useContext(AuthCtx);
