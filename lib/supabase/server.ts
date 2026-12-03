import "server-only";
import { cookies } from "next/headers";
import { createServerClient } from "@supabase/ssr";
import { createClient as createAdmin } from "@supabase/supabase-js";
import { env } from "../env.ts";

export async function supabaseServidor() {
  const store = await cookies();
  return createServerClient(env.supabaseUrl, env.supabaseAnonKey, {
    cookies: {
      getAll: () => store.getAll(),
      setAll: (lista) => {
        try {
          lista.forEach(({ name, value, options }) => store.set(name, value, options));
        } catch {
          // Chamado de Server Component: o middleware renova a sessão.
        }
      }
    }
  });
}

// Cliente com service role: só no servidor, depois de checar quem é o usuário.
export function supabaseAdmin() {
  if (!env.serviceRoleKey) throw new Error("SUPABASE_SERVICE_ROLE_KEY não configurada.");
  return createAdmin(env.supabaseUrl, env.serviceRoleKey, { auth: { persistSession: false } });
}

export async function usuarioAtual() {
  const sb = await supabaseServidor();
  const { data } = await sb.auth.getUser();
  return data.user ?? null;
}
