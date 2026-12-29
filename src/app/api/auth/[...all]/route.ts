import { NextResponse } from "next/server";
import { toNextJsHandler } from "better-auth/next-js";
import { getAuth, isAuthConfigured } from "@/lib/auth";

function unavailableResponse() {
  return NextResponse.json(
    {
      error:
        "Authentication is not configured on this server. Set MONGODB_URI and BETTER_AUTH_SECRET.",
      code: "AUTH_NOT_CONFIGURED",
    },
    { status: 503 }
  );
}

export async function GET(request: Request) {
  if (!isAuthConfigured()) {
    return unavailableResponse();
  }
  const handler = toNextJsHandler(getAuth());
  return handler.GET(request);
}

export async function POST(request: Request) {
  if (!isAuthConfigured()) {
    return unavailableResponse();
  }
  const handler = toNextJsHandler(getAuth());
  return handler.POST(request);
}
