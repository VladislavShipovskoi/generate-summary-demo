import { Readability } from "@mozilla/readability";
import { JSDOM } from "jsdom";

const MAX_HTML_BYTES = 5 * 1024 * 1024;

class HtmlTooLargeError extends Error {
  constructor() {
    super("The page is too large. Maximum HTML size: 5 MB.");
  }
}

async function readHtml(response: Response): Promise<string> {
  const contentLength = response.headers.get("content-length");

  if (contentLength && Number(contentLength) > MAX_HTML_BYTES) {
    await response.body?.cancel();
    throw new HtmlTooLargeError();
  }

  if (!response.body) {
    throw new Error("The website returned an empty response.");
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let bytesRead = 0;
  let html = "";
  let complete = false;

  try {
    while (true) {
      const { value, done } = await reader.read();

      if (done) {
        complete = true;
        return html + decoder.decode();
      }

      bytesRead += value.byteLength;

      if (bytesRead > MAX_HTML_BYTES) {
        throw new HtmlTooLargeError();
      }

      html += decoder.decode(value, { stream: true });
    }
  } finally {
    if (!complete) {
      await reader.cancel().catch(() => undefined);
    }
    reader.releaseLock();
  }
}

export async function POST(request: Request) {
  let url: URL;

  try {
    const body = await request.json();

    if (typeof body?.url !== "string") {
      return Response.json({ error: "URL is required." }, { status: 400 });
    }

    url = new URL(body.url.trim());

    if (
      !["http:", "https:"].includes(url.protocol) ||
      url.username ||
      url.password
    ) {
      throw new Error("Invalid URL");
    }
  } catch {
    return Response.json(
      { error: "Enter a valid HTTP or HTTPS URL without login credentials." },
      { status: 400 },
    );
  }

  let dom: JSDOM | undefined;

  try {
    const response = await fetch(url, {
      signal: AbortSignal.any([request.signal, AbortSignal.timeout(30_000)]),
      headers: {
        Accept: "text/html",
      },
    });

    if (!response.ok) {
      await response.body?.cancel();
      return Response.json(
        { error: `The website returned HTTP ${response.status}.` },
        { status: 502 },
      );
    }

    const contentType =
      response.headers.get("content-type")?.toLowerCase() ?? "";

    if (
      !contentType.includes("text/html") &&
      !contentType.includes("application/xhtml+xml")
    ) {
      await response.body?.cancel();
      return Response.json(
        { error: "This URL does not point to an HTML page." },
        { status: 422 },
      );
    }

    const html = await readHtml(response);

    dom = new JSDOM(html, {
      url: response.url,
    });

    const article = new Readability(dom.window.document).parse();
    const text = article?.textContent?.trim();

    if (!text) {
      return Response.json(
        { error: "Could not extract article text from this page." },
        { status: 422 },
      );
    }

    return Response.json({
      article: {
        title: article?.title || url.hostname,
        url: response.url,
        text,
      },
    });
  } catch (error) {
    return Response.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Could not load or process the article. Please try again.",
      },
      { status: error instanceof HtmlTooLargeError ? 413 : 502 },
    );
  } finally {
    dom?.window.close();
  }
}
