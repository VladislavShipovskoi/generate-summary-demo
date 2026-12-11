import { Readability } from "@mozilla/readability";
import { JSDOM } from "jsdom";

export async function POST(request: Request) {
  let url: URL;

  try {
    const body = await request.json();

    if (typeof body.url !== "string" || !("url" in body)) {
      return Response.json({ error: "URL is required." }, { status: 400 });
    }

    url = new URL(body.url.trim());

    if (!["http:", "https:"].includes(url.protocol)) {
      throw new Error("Invalid URL");
    }
  } catch {
    return Response.json(
      { error: "Enter a valid HTTP or HTTPS URL." },
      { status: 400 },
    );
  }

  const encoder = new TextEncoder();
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      function send(event: object) {
        controller.enqueue(encoder.encode(JSON.stringify(event) + "\n"));
      }

      let dom: JSDOM | undefined;

      try {
        send({
          type: "status",
          message: "Downloading page…",
        });

        const response = await fetch(url, {
          signal: AbortSignal.any([
            request.signal,
            AbortSignal.timeout(30_000),
          ]),
          headers: {
            Accept: "text/html",
          },
        });

        if (!response.ok) {
          throw new Error(`The website returned HTTP ${response.status}.`);
        }

        const contentType = response.headers.get("content-type") ?? "";

        if (
          !contentType.includes("text/html") &&
          !contentType.includes("application/xhtml+xml")
        ) {
          throw new Error("This URL does not point to an HTML page.");
        }

        const html = await response.text();

        send({
          type: "status",
          message: "Extracting article…",
        });

        dom = new JSDOM(html, {
          url: response.url,
        });

        const article = new Readability(dom.window.document).parse();
        const text = article?.textContent?.trim();

        if (!text) {
          throw new Error("Could not extract article text from this page.");
        }

        send({
          type: "result",
          article: {
            title: article?.title || url.hostname,
            url: response.url,
            text,
          },
        });
      } catch (error) {
        send({
          type: "error",
          message:
            error instanceof Error
              ? error.message
              : "Could not process this article.",
        });
      } finally {
        dom?.window.close();
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "application/x-ndjson; charset=utf-8",
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
