"use client";

import Image from "next/image";
import Link from "next/link";
import { useActionState, useState } from "react";

type Article = {
  title: string;
  url: string;
  text: string;
};

type ExtractEvent =
  | { type: "status"; message: string }
  | { type: "result"; article: Article }
  | { type: "error"; message: string };

export default function Home() {
  const [url, setUrl] = useState("");
  const [message, setMessage] = useState("");
  const [article, setArticle] = useState<Article | null>(null);
  const [error, setError] = useState("");

  async function handleSubmit(
    _previousState: null,
    formData: FormData,
  ): Promise<null> {
    setArticle(null);
    setError("");
    setMessage("");

    let parsedUrl: URL;

    try {
      parsedUrl = new URL(String(formData.get("url") ?? "").trim());

      if (
        !["http:", "https:"].includes(parsedUrl.protocol) ||
        parsedUrl.username ||
        parsedUrl.password
      ) {
        throw new Error();
      }
    } catch {
      setError("Enter a valid HTTP or HTTPS article URL.");
      return null;
    }

    setMessage("Connecting…");
    let reader: ReadableStreamDefaultReader<Uint8Array> | undefined;

    try {
      const response = await fetch("/api/extract", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ url: parsedUrl.href }),
      });

      if (!response.ok) {
        const body = await response.json().catch(() => null);

        throw new Error(
          body?.error || `Request failed with HTTP ${response.status}.`,
        );
      }

      if (!response.body) {
        throw new Error("The server returned an empty response.");
      }

      reader = response.body.getReader();

      const decoder = new TextDecoder();
      let buffer = "";
      let receivedResult = false;

      function handleEvent(line: string) {
        if (!line.trim()) return;
        const event = JSON.parse(line) as ExtractEvent;

        switch (event.type) {
          case "status":
            setMessage(event.message);
            break;

          case "result":
            receivedResult = true;
            setArticle(event.article);
            setMessage("Article is ready.");
            break;

          case "error":
            throw new Error(event.message);

          default:
            throw new Error("The server returned an unknown event.");
        }
      }

      while (true) {
        const { value, done } = await reader.read();

        if (done) {
          buffer += decoder.decode();
          break;
        }

        buffer += decoder.decode(value, { stream: true });

        let newlineIndex: number;

        while ((newlineIndex = buffer.indexOf("\n")) !== -1) {
          const line = buffer.slice(0, newlineIndex);
          buffer = buffer.slice(newlineIndex + 1);

          handleEvent(line);
        }
      }

      handleEvent(buffer);

      if (!receivedResult) {
        throw new Error(
          "The connection closed before the article was received.",
        );
      }
    } catch (error) {
      await reader?.cancel().catch(() => undefined);

      setArticle(null);
      setMessage("");
      setError(
        error instanceof Error
          ? error.message
          : "Could not process this article.",
      );
    } finally {
      reader?.releaseLock();
    }

    return null;
  }

  const [, formAction, isProcessing] = useActionState<null, FormData>(
    handleSubmit,
    null,
  );

  return (
    <div className="flex min-h-svh flex-col">
      <header className="mx-auto flex w-full max-w-5xl items-center justify-between gap-4 px-6 py-7 sm:px-10">
        <Link
          href="/"
          className="focus-visible:outline-primary flex items-center gap-3 rounded-lg focus-visible:outline-2 focus-visible:outline-offset-4"
        >
          <Image src="/icon.svg" alt="" width={30} height={30} />
          <span className="text-sm font-semibold tracking-tight">
            Local summary
            <span className="ml-2 font-normal text-slate-400">/ demo</span>
          </span>
        </Link>
        <span className="rounded-full border border-slate-200 px-3 py-1 text-[11px] font-medium tracking-wide text-slate-500">
          POWERED BY LM STUDIO
        </span>
      </header>

      <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col justify-center px-6 py-6 sm:px-10 sm:py-10">
        <h1 className="max-w-xl text-5xl leading-[1.08] font-medium tracking-[-0.055em] sm:text-6xl">
          Long article.
          <br />
          <span className="text-primary">Short version.</span>
        </h1>
        <p className="mt-6 max-w-md text-base leading-7 text-slate-500">
          Turn an article into the essentials with a local AI model. Start with
          a link, then generate your summary.
        </p>

        <section
          aria-label="Process an article"
          className="mt-10 rounded-2xl border border-slate-200 bg-white p-5 shadow-[0_8px_40px_-24px_rgba(86,65,155,0.18)] sm:p-7"
        >
          <form action={formAction}>
            <label
              htmlFor="article-url"
              className="mb-3 block text-sm font-medium"
            >
              Article URL
            </label>
            <div className="flex flex-col gap-3 sm:flex-row">
              <input
                id="article-url"
                name="url"
                type="url"
                inputMode="url"
                autoComplete="url"
                required
                value={url}
                disabled={isProcessing}
                aria-invalid={Boolean(error)}
                onChange={(event) => {
                  setUrl(event.target.value);
                  setMessage("");
                  setError("");
                  setArticle(null);
                }}
                placeholder="https://example.com/article"
                aria-describedby="url-help process-status"
                className="focus:border-primary focus:ring-primary/10 h-12 min-w-0 flex-1 rounded-lg border border-slate-200 bg-slate-50 px-4 text-sm transition outline-none placeholder:text-slate-400 focus:ring-2"
              />
              <button
                type="submit"
                disabled={!url.trim() || isProcessing}
                className="bg-primary hover:bg-primary-hover focus-visible:outline-primary flex h-12 items-center justify-center gap-3 rounded-lg px-6 text-sm font-medium text-white transition focus-visible:outline-2 focus-visible:outline-offset-4 disabled:cursor-not-allowed disabled:opacity-40"
              >
                {isProcessing ? "Processing…" : "Process"}
                <span aria-hidden="true">{isProcessing ? "…" : "↗"}</span>
              </button>
            </div>
            <p id="url-help" className="mt-3 text-xs leading-5 text-slate-400">
              Use a public article link. Standard HTML pages are supported.
            </p>
          </form>
          <div
            id="process-status"
            role="status"
            aria-live="polite"
            aria-atomic="true"
            className={`mt-6 flex items-start gap-3 border-t border-slate-100 pt-5 text-sm leading-6 ${
              error ? "text-red-600" : "text-slate-500"
            }`}
          >
            <span
              aria-hidden="true"
              className={`mt-2 h-1.5 w-1.5 shrink-0 rounded-full ${
                error
                  ? "bg-red-500"
                  : isProcessing
                    ? "bg-primary motion-safe:animate-pulse"
                    : article
                      ? "bg-primary"
                      : "bg-slate-300"
              }`}
            />
            <p>
              {error ||
                message ||
                "Ready when you are. Add an article link to get started."}
            </p>
          </div>

          {article && (
            <div className="mt-5 rounded-xl border border-slate-200 bg-slate-50 p-5">
              <p className="text-primary text-xs font-medium tracking-wide uppercase">
                Article extracted
              </p>

              <h2 className="mt-2 text-lg font-semibold">{article.title}</h2>

              <p className="mt-2 text-sm text-slate-500">
                {article.text.length.toLocaleString("en-US")} characters
                extracted
              </p>

              <button
                type="button"
                disabled
                aria-describedby="summary-help"
                className="bg-primary mt-5 rounded-lg px-5 py-3 text-sm font-medium text-white disabled:cursor-not-allowed disabled:opacity-40"
              >
                Get summary
              </button>

              <p id="summary-help" className="mt-2 text-xs text-slate-500">
                Summary generation is not connected yet.
              </p>
            </div>
          )}
        </section>

        <ol
          aria-label="How it works"
          className="mt-8 grid grid-cols-1 gap-4 text-xs text-slate-500 sm:grid-cols-3 sm:gap-6"
        >
          {[
            "Paste an article link",
            "Extract the article",
            "Generate a summary",
          ].map((step, index) => (
            <li key={step} className="flex items-center gap-3">
              <span className="font-mono text-[10px] text-slate-400">
                0{index + 1}
              </span>
              {step}
            </li>
          ))}
        </ol>
      </main>
    </div>
  );
}
