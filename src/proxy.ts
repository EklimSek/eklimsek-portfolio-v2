// Runs before /admin routes render. Anyone without a valid admin cookie gets the site's
// normal 404 page *with a real 404 status*, so the panel looks like it doesn't exist.
// (Pages and data functions check the session again — this is the first gate, not the only one.)

import { NextResponse, type NextRequest } from 'next/server';
import { ADMIN_COOKIE, isAdminEnabled, verifyToken } from '@/lib/auth/admin-token';

export const config = {
  matcher: ['/admin', '/admin/:path*'],
};

export function proxy(request: NextRequest) {
  const isLogin = request.nextUrl.pathname === '/admin/login';
  const allowed = isLogin
    ? isAdminEnabled()
    : verifyToken(request.cookies.get(ADMIN_COOKIE)?.value);

  if (allowed) return NextResponse.next();
  // Render the regular not-found page for a path that doesn't exist.
  return NextResponse.rewrite(new URL('/_admin-not-found', request.url), { status: 404 });
}
