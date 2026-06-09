import "server-only";
import NextAuth from "next-auth";
import { PrismaAdapter } from "@auth/prisma-adapter";
import { db } from "@/lib/db";
import authConfig from "./auth.config";

export const { handlers, auth, signIn, signOut } = NextAuth({
  ...authConfig,
  adapter: PrismaAdapter(db),
  session: {
    strategy: "jwt",
    maxAge: 30 * 24 * 60 * 60, // 30 days — users stay logged into Nurevo across browser closes
  },

  callbacks: {
    ...authConfig.callbacks,

    async jwt({ token, account }) {
      if (account) {
        token.accessToken = account.access_token;
        token.linkedinSub = account.providerAccountId;
        token.expiresAt = account.expires_at;
      }
      return token;
    },

    async session({ session, token }) {
      session.user.linkedinSub = token.linkedinSub as string | undefined;
      return session;
    },
  },

  events: {
    async signIn({ user, account }) {
      if (account?.provider === "linkedin" && account.providerAccountId && user.id) {
        await db.user.update({
          where: { id: user.id },
          data: { linkedinSub: account.providerAccountId },
        }).catch(() => null);
      }
    },
  },
});
