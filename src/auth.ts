import NextAuth, { type DefaultSession } from "next-auth";
import type { Provider } from "next-auth/providers";
import Credentials from "next-auth/providers/credentials";
import Google from "next-auth/providers/google";
import { z } from "zod";
import { findOrCreateOAuthUser, googleEnabled } from "@/server/account";
import { clientIp } from "@/server/rate-limit";
import { authenticate } from "@/server/users";

declare module "next-auth" {
  interface Session {
    user: { id: string; role: "customer" | "admin"; sv: number } & DefaultSession["user"];
  }
  interface User {
    role?: "customer" | "admin";
    sv?: number;
  }
}

const credentialsSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

const providers: Provider[] = [
  Credentials({
    credentials: { email: {}, password: {} },
    async authorize(raw, request) {
      const parsed = credentialsSchema.safeParse(raw);
      if (!parsed.success) return null;
      // Giới hạn sai mật khẩu nằm ở đây để áp cho MỌI đường đăng nhập (kể cả gọi thẳng /api/auth/callback)
      const res = await authenticate(parsed.data.email, parsed.data.password, clientIp(request?.headers));
      if (!res.ok) return null;
      const user = res.user;
      return { id: user.id, email: user.email, name: user.name, role: user.role, sv: user.sessionVersion };
    },
  }),
];

// Đăng nhập Google chỉ bật khi đã cấu hình AUTH_GOOGLE_ID / AUTH_GOOGLE_SECRET
if (googleEnabled()) providers.push(Google);

export const { handlers, auth, signIn, signOut } = NextAuth({
  session: { strategy: "jwt", maxAge: 60 * 60 * 24 * 7 },
  pages: { signIn: "/login", error: "/login" },
  trustHost: true,
  providers,
  callbacks: {
    async signIn({ account, profile }) {
      if (account?.provider !== "google") return true;
      // Chỉ nhận email Google đã xác minh — tránh chiếm tài khoản bằng email chưa xác thực
      if (!profile?.email || profile.email_verified !== true) return false;
      return (await findOrCreateOAuthUser(profile.email, profile.name)) !== null;
    },
    async jwt({ token, user, account, profile }) {
      if (account?.provider === "google" && profile?.email) {
        const u = await findOrCreateOAuthUser(profile.email, profile.name);
        if (u) {
          token.uid = u.id;
          token.role = u.role;
          token.sv = u.sessionVersion;
        }
      } else if (user) {
        token.uid = user.id;
        token.role = user.role ?? "customer";
        token.sv = user.sv ?? 0;
      }
      return token;
    },
    session({ session, token }) {
      session.user.id = token.uid as string;
      session.user.role = (token.role as "customer" | "admin") ?? "customer";
      session.user.sv = (token.sv as number) ?? 0;
      return session;
    },
  },
});
