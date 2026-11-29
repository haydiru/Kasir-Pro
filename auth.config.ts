import type { NextAuthConfig } from "next-auth";

export const authConfig = {
  pages: {
    signIn: "/login",
  },
  callbacks: {
    authorized({ auth, request: { nextUrl } }) {
      const isLoggedIn = !!auth?.user;
      const isOnLogin = nextUrl.pathname.startsWith("/login");
      const isOnAdmin = nextUrl.pathname.startsWith("/admin");
      const isOnCashier = nextUrl.pathname.startsWith("/cashier");
      const isOnAttendance = nextUrl.pathname.startsWith("/attendance");

      if (isOnLogin) {
        if (isLoggedIn) {
          if (auth.user.mustChangePin) {
            return Response.redirect(new URL("/change-pin", nextUrl));
          }
          // If already logged in, redirect based on role
          const role = auth.user.role as string;
          if (role === "admin" || role === "super_admin") {
            return Response.redirect(new URL("/admin/dashboard", nextUrl));
          } else {
            return Response.redirect(new URL("/attendance", nextUrl));
          }
        }
        return true;
      }

      if (!isLoggedIn && (isOnAdmin || isOnCashier || isOnAttendance || nextUrl.pathname === "/")) {
        return Response.redirect(new URL("/login", nextUrl));
      }

      if (isLoggedIn) {
        if (
          auth.user.mustChangePin &&
          !nextUrl.pathname.startsWith("/change-pin") &&
          !nextUrl.pathname.startsWith("/api/")
        ) {
          return Response.redirect(new URL("/change-pin", nextUrl));
        }

        const role = auth.user.role as string;

        // Admin blocks
        if (isOnAdmin && role !== "super_admin" && role !== "admin") {
          return Response.redirect(new URL("/attendance", nextUrl));
        }

        // Cashier blocks (Admin can view cashier if needed, but Kasir/Pramuniaga cannot view Admin)
        if ((isOnCashier || isOnAttendance) && (role === "super_admin" || role === "admin")) {
          // Admin shouldn't really be doing cashier duties, but we allow view.
          return true;
        }
      }

      return true;
    },
    session({ session, token }) {
      if (token.sub && session.user) {
        session.user.id = token.sub;
      }
      if (token.role && session.user) {
        session.user.role = token.role as string;
      }
      if (token.storeId && session.user) {
        session.user.storeId = token.storeId as string;
      }
      if (token.storeName && session.user) {
        session.user.storeName = token.storeName as string;
      }
      if (session.user) {
        session.user.mustChangePin = Boolean(token.mustChangePin);
      }
      return session;
    },
    jwt({ token, user }) {
      if (user) {
        token.role = user.role;
        token.storeId = user.storeId;
        token.storeName = user.storeName;
        token.mustChangePin = Boolean(user.mustChangePin);
      }
      // Role/storeId must never be taken from client-supplied session updates
      // (POST /api/auth/session). They are only refreshed from the database in auth.ts.
      return token;
    },
  },
  providers: [], // configure in auth.ts
} satisfies NextAuthConfig;
