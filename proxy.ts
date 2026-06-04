import NextAuth from "next-auth";
import authConfig from "./auth.config";

// Next.js 16+: proxy.ts replaces middleware.ts for route protection
const { auth } = NextAuth(authConfig);

export default auth((req) => {
  const isLoggedIn = !!req.auth;
  const path = req.nextUrl.pathname;
  const isAppRoute =
    path.startsWith("/compose") ||
    path.startsWith("/library") ||
    path.startsWith("/insights");

  if (isAppRoute && !isLoggedIn) {
    return Response.redirect(new URL("/", req.nextUrl));
  }
});

export const config = {
  matcher: ["/compose/:path*", "/library/:path*", "/insights/:path*"],
};
