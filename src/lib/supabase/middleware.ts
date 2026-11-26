import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

/**
 * Supabase session + JWT custom claims middleware helper.
 * Active when NEXT_PUBLIC_DATA_MODE=supabase; in mock mode returns NextResponse.next().
 */
export async function updateSupabaseSession(request: NextRequest) {
  if (process.env.NEXT_PUBLIC_DATA_MODE !== "supabase") {
    return NextResponse.next({ request });
  }

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anonKey) {
    return NextResponse.next({ request });
  }

  let response = NextResponse.next({ request });

  const supabase = createServerClient(url, anonKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value }) =>
          request.cookies.set(name, value)
        );
        response = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) =>
          response.cookies.set(name, value, options)
        );
      },
    },
  });

  const {
    data: { session },
  } = await supabase.auth.getSession();

  const pathname = request.nextUrl.pathname;
  const isLoginRoute = pathname.startsWith("/login");
  const isChangePasswordRoute = pathname.startsWith("/change-password");

  if (!session) {
    if (!isLoginRoute) {
      return NextResponse.redirect(new URL("/login", request.url));
    }
    return response;
  }

  // Decode custom claims injected by custom_access_token_hook
  const payloadBase64 = session.access_token.split(".")[1];
  const claims = payloadBase64
    ? JSON.parse(Buffer.from(payloadBase64, "base64").toString("utf8"))
    : {};

  if (claims.is_active === false) {
    await supabase.auth.signOut();
    return NextResponse.redirect(new URL("/login?disabled=1", request.url));
  }

  if (claims.must_change_password === true && !isChangePasswordRoute) {
    return NextResponse.redirect(new URL("/change-password", request.url));
  }

  if (pathname.startsWith("/admin") && claims.app_role !== "admin") {
    return NextResponse.redirect(new URL("/plots", request.url));
  }

  return response;
}
