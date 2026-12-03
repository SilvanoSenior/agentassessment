import { NextResponse, type NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";

const PROTEGIDAS = ["/assessments", "/catalogo", "/admin"];

export async function middleware(req: NextRequest) {
  let res = NextResponse.next({ request: req });
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return res;

  const sb = createServerClient(url, key, {
    cookies: {
      getAll: () => req.cookies.getAll(),
      setAll: (lista) => {
        lista.forEach(({ name, value }) => req.cookies.set(name, value));
        res = NextResponse.next({ request: req });
        lista.forEach(({ name, value, options }) => res.cookies.set(name, value, options));
      }
    }
  });
  const { data } = await sb.auth.getUser();
  const protegida = PROTEGIDAS.some((p) => req.nextUrl.pathname.startsWith(p));
  if (protegida && !data.user) {
    const destino = req.nextUrl.clone();
    destino.pathname = "/login";
    destino.search = `?voltar=${encodeURIComponent(req.nextUrl.pathname)}`;
    return NextResponse.redirect(destino);
  }
  return res;
}

export const config = { matcher: ["/((?!_next/static|_next/image|favicon.ico|api/coletor).*)"] };
