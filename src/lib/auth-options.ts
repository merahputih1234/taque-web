import type { NextAuthOptions } from "next-auth";
import CredentialsProvider from "next-auth/providers/credentials";
import GoogleProvider, { type GoogleProfile } from "next-auth/providers/google";
import { linkGoogleAccount } from "@/lib/accounts";
import { authenticateEmailPassword } from "@/lib/password";

export function isGoogleLoginConfigured() {
  return Boolean(
    process.env.NEXTAUTH_SECRET?.trim()
      && process.env.GOOGLE_CLIENT_ID?.trim()
      && process.env.GOOGLE_CLIENT_SECRET?.trim(),
  );
}

export const authOptions: NextAuthOptions = {
  providers: [
    CredentialsProvider({
      name: "Email dan kata sandi",
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Kata sandi", type: "password" },
      },
      async authorize(credentials) {
        if (typeof credentials?.email !== "string" || typeof credentials.password !== "string") return null;
        return authenticateEmailPassword(credentials.email, credentials.password);
      },
    }),
    ...(isGoogleLoginConfigured()
      ? [
        GoogleProvider({
          clientId: process.env.GOOGLE_CLIENT_ID!,
          clientSecret: process.env.GOOGLE_CLIENT_SECRET!,
          authorization: { params: { prompt: "select_account" } },
        }),
      ]
      : []),
  ],
  secret: process.env.NEXTAUTH_SECRET,
  session: { strategy: "jwt" },
  pages: { signIn: "/login" },
  callbacks: {
    async signIn({ user, account, profile }) {
      if (account?.provider === "credentials") return Boolean(user.email);
      const googleProfile = profile as GoogleProfile | undefined;
      if (!googleProfile?.email || googleProfile.email_verified !== true) return false;
      const linkedUser = await linkGoogleAccount(googleProfile.email, googleProfile.name);
      return !linkedUser.isFrozen;
    },
  },
};
