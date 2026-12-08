import type { NextRequest } from "next/server";
import { updateSession } from "@/lib/supabase/proxy";

export async function proxy(request: NextRequest) {
  return updateSession(request);
}

export const config = {
  matcher: ["/app/:path*", "/entrar", "/auth/:path*", "/api/projects/:path*", "/api/checkout", "/api/assets/:path*", "/api/admin/:path*"],
};
