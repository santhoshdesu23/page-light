import { NextResponse } from "next/server";
import { extractTxtPages } from "@/lib/books/txt-extractor";
import {
  isApprovedImportUrl,
  PAGELIGHT_USER_AGENT,
} from "@/lib/catalog/rights";

export const maxDuration = 30;
const MAX_IMPORT_BYTES = 2 * 1024 * 1024; // 2 MB

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Invalid JSON request body." },
      { status: 400 }
    );
  }

  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return NextResponse.json(
      { error: "Request body must be a JSON object." },
      { status: 400 }
    );
  }

  const record = body as Record<string, unknown>;
  const downloadUrl =
    typeof record.downloadUrl === "string" ? record.downloadUrl.trim() : "";
  const source =
    typeof record.source === "string" ? record.source.trim() : "unknown";
  const title =
    typeof record.title === "string" && record.title.trim()
      ? record.title.trim().slice(0, 200)
      : "Imported Book";
  const sourceUrl =
    typeof record.sourceUrl === "string" ? record.sourceUrl.trim() : "";
  const license =
    typeof record.license === "string" ? record.license.trim() : "";
  const author =
    typeof record.author === "string" ? record.author.trim() : "";

  if (!downloadUrl || !isApprovedImportUrl(downloadUrl)) {
    return NextResponse.json(
      {
        error:
          "This book cannot be imported directly because its URL is not from an approved open-text host.",
      },
      { status: 400 }
    );
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 15_000);

  try {
    const response = await fetch(downloadUrl, {
      headers: { "User-Agent": PAGELIGHT_USER_AGENT },
      signal: controller.signal,
      cache: "no-store",
    });

    if (!response.ok) {
      return NextResponse.json(
        { error: `Source library returned HTTP ${response.status}.` },
        { status: 502 }
      );
    }

    const contentLength = Number(response.headers.get("content-length") || "0");
    if (contentLength > MAX_IMPORT_BYTES) {
      return NextResponse.json(
        { error: "Book exceeds the 2 MB direct text import limit." },
        { status: 400 }
      );
    }

    const contentType = (
      response.headers.get("content-type") ?? ""
    ).toLowerCase();

    let extractedText = "";

    if (source === "wikisource" || contentType.includes("application/json")) {
      const json = (await response.json()) as {
        query?: {
          pages?: Record<string, { title?: string; extract?: string }>;
        };
      };
      const pagesObj = json.query?.pages ?? {};
      const firstPage = Object.values(pagesObj)[0];
      extractedText = firstPage?.extract?.trim() ?? "";
    } else if (
      contentType.includes("text/plain") ||
      contentType.includes("text/") ||
      downloadUrl.endsWith(".txt")
    ) {
      extractedText = await response.text();
    } else {
      return NextResponse.json(
        {
          error:
            "This format is not supported for direct PageLight import. Please open it on the original library site.",
        },
        { status: 400 }
      );
    }

    if (extractedText.length > MAX_IMPORT_BYTES) {
      extractedText = extractedText.slice(0, MAX_IMPORT_BYTES);
    }

    const cleaned = extractedText.replace(/^\uFEFF/, "").trim();
    if (cleaned.length < 30) {
      return NextResponse.json(
        { error: "No readable text was returned by the source library." },
        { status: 400 }
      );
    }

    const attributionHeader = [
      `Title: ${title}`,
      author ? `Author: ${author}` : null,
      `Source: ${source} (${sourceUrl || downloadUrl})`,
      license ? `License: ${license}` : null,
    ]
      .filter(Boolean)
      .join("\n");

    const pages = extractTxtPages(`${attributionHeader}\n\n${cleaned}`);

    return NextResponse.json(
      {
        title,
        pages,
        totalPages: pages.length,
        fileSize: cleaned.length,
        sourceUrl: sourceUrl || downloadUrl,
        license,
      },
      { status: 200 }
    );
  } catch {
    return NextResponse.json(
      { error: "Failed to download text from the source library." },
      { status: 502 }
    );
  } finally {
    clearTimeout(timer);
  }
}
