export const env = {
  supabaseUrl: process.env.NEXT_PUBLIC_SUPABASE_URL ?? "",
  supabaseAnonKey: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "",
  serviceRoleKey: process.env.SUPABASE_SERVICE_ROLE_KEY ?? "",
  appUrl: (process.env.NEXT_PUBLIC_APP_URL ?? "").replace(/\/$/, ""),
  dominios: (process.env.ALLOWED_EMAIL_DOMAINS ?? "senior.com.br")
    .split(",").map((d) => d.trim().toLowerCase()).filter(Boolean)
};

export const configurado = () => Boolean(env.supabaseUrl && env.supabaseAnonKey);

export function emailPermitido(email: string) {
  const dominio = email.trim().toLowerCase().split("@")[1] ?? "";
  return env.dominios.includes(dominio);
}
