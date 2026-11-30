import crypto from "crypto";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { Role } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { secureHttpsRequest } from "@/lib/tls";
import {
  getDashboardPathForRole,
  hashPassword,
  setSessionCookie,
  signSessionToken,
} from "@/lib/auth";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const origin = (process.env.NEXT_PUBLIC_APP_URL || url.origin).replace(/\/+$/, "");
  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state");
  const oauthError = url.searchParams.get("error");

  const clientId = process.env.GOOGLE_CLIENT_ID?.trim();
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET?.trim();

  if (!clientId || !clientSecret) {
    return NextResponse.redirect(
      new URL("/login?error=google_not_configured", origin)
    );
  }

  if (oauthError) {
    console.error("Google OAuth returned error:", oauthError);
    return NextResponse.redirect(
      new URL(`/login?error=google_auth_failed&detail=${encodeURIComponent(oauthError)}`, origin)
    );
  }

  if (!code || !state) {
    return NextResponse.redirect(
      new URL("/login?error=google_missing_code", origin)
    );
  }

  const cookieStore = await cookies();
  const savedState = cookieStore.get("techhub_oauth_state")?.value;
  if (!savedState || savedState !== state) {
    console.error("Google OAuth state mismatch:", {
      hasSavedState: Boolean(savedState),
    });
    return NextResponse.redirect(
      new URL("/login?error=google_state_mismatch", origin)
    );
  }

  let step = "token_exchange";
  try {
    const redirectUri = `${origin}/api/auth/google/callback`;
    const tokenRes = await secureHttpsRequest(
      "https://oauth2.googleapis.com/token",
      {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({
          code,
          client_id: clientId,
          client_secret: clientSecret,
          redirect_uri: redirectUri,
          grant_type: "authorization_code",
        }).toString(),
      }
    );

    if (!tokenRes.ok) {
      const errBody = await tokenRes.text();
      console.error("Google token exchange failed:", tokenRes.status, errBody);
      return NextResponse.redirect(
        new URL("/login?error=google_token_failed", origin)
      );
    }

    const tokenData = (await tokenRes.json()) as { access_token?: string };
    if (!tokenData.access_token) {
      return NextResponse.redirect(
        new URL("/login?error=google_token_failed", origin)
      );
    }

    step = "userinfo_fetch";
    const userInfoRes = await secureHttpsRequest(
      "https://www.googleapis.com/oauth2/v3/userinfo",
      {
        headers: { Authorization: `Bearer ${tokenData.access_token}` },
      }
    );

    if (!userInfoRes.ok) {
      const errBody = await userInfoRes.text();
      console.error("Google userinfo failed:", userInfoRes.status, errBody);
      return NextResponse.redirect(
        new URL("/login?error=google_userinfo_failed", origin)
      );
    }

    const profile = (await userInfoRes.json()) as {
      email?: string;
      name?: string;
      email_verified?: boolean;
    };

    if (!profile.email || profile.email_verified === false) {
      return NextResponse.redirect(
        new URL("/login?error=google_email_unverified", origin)
      );
    }

    step = "database";
    const email = profile.email.toLowerCase().trim();
    let user = await prisma.user.findUnique({
      where: { email },
      select: {
        id: true,
        email: true,
        name: true,
        role: true,
        isActive: true,
      },
    });

    if (!user) {
      const randomPassword = crypto.randomBytes(32).toString("hex");
      const passwordHash = await hashPassword(randomPassword);
      user = await prisma.user.create({
        data: {
          email,
          name: profile.name?.trim() || email.split("@")[0],
          passwordHash,
          role: Role.CUSTOMER,
          isActive: true,
        },
        select: {
          id: true,
          email: true,
          name: true,
          role: true,
          isActive: true,
        },
      });
    }

    if (!user.isActive) {
      return NextResponse.redirect(
        new URL("/login?error=google_account_disabled", origin)
      );
    }

    const sessionToken = signSessionToken({
      userId: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
    });

    const destination = getDashboardPathForRole(user.role);
    const response = NextResponse.redirect(new URL(destination, origin));
    setSessionCookie(response, sessionToken);
    response.cookies.set("techhub_oauth_state", "", {
      httpOnly: true,
      sameSite: "lax",
      secure: origin.startsWith("https://"),
      path: "/",
      maxAge: 0,
    });
    return response;
  } catch (error) {
    console.error(`Google OAuth callback error at ${step}:`, error);
    const errCode =
      error instanceof Error && "code" in error && error.code
        ? String((error as NodeJS.ErrnoException).code)
        : null;
    const causeCode =
      error instanceof Error &&
      typeof error.cause === "object" &&
      error.cause !== null &&
      "code" in error.cause
        ? String((error.cause as { code?: unknown }).code)
        : null;
    const reason =
      errCode ||
      causeCode ||
      (error instanceof Error ? error.message.slice(0, 80) : "unexpected_error");
    return NextResponse.redirect(
      new URL(
        `/login?error=google_auth_failed&detail=${encodeURIComponent(`${step}:${reason}`)}`,
        origin
      )
    );
  }
}
