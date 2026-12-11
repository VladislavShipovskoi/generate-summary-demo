"use client";

import Image from "next/image";
import Link from "next/link";
import { useState, type FormEvent } from "react";

export default function Home() {
  const [url, setUrl] = useState("");
  const [message, setMessage] = useState("");

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    try {
      const parsed = new URL(url.trim());
      if (
        !["http:", "https:"].includes(parsed.protocol) ||
        parsed.username ||
        parsed.password
      ) {
        setMessage(
          "Enter an HTTP or HTTPS article URL without login credentials.",
        );
        return;
      }
      setMessage(
        "Article processing is not connected yet. This page is ready for the extraction API.",
      );
    } catch {
      setMessage("Enter a valid article URL, starting with https://.");
    }
  }

  return (
    <div className="flex min-h-svh flex-col">
      <header className="mx-auto flex w-full max-w-5xl items-center justify-between gap-4 px-6 py-7 sm:px-10">
        <Link
          href="/"
          className="flex items-center gap-3 rounded-lg focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary"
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
        <h1 className="max-w-xl text-5xl font-medium leading-[1.08] tracking-[-0.055em] sm:text-6xl">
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
          <form onSubmit={handleSubmit}>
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
                onChange={(event) => {
                  setUrl(event.target.value);
                  setMessage("");
                }}
                placeholder="https://example.com/article"
                aria-describedby="url-help process-status"
                className="h-12 min-w-0 flex-1 rounded-lg border border-slate-200 bg-slate-50 px-4 text-sm outline-none transition placeholder:text-slate-400 focus:border-primary focus:ring-2 focus:ring-primary/10"
              />
              <button
                type="submit"
                disabled={!url.trim()}
                className="flex h-12 items-center justify-center gap-3 rounded-lg bg-primary px-6 text-sm font-medium text-white transition hover:bg-primary-hover focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary disabled:cursor-not-allowed disabled:opacity-40"
              >
                Process <span aria-hidden="true">↗</span>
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
            className="mt-6 flex items-start gap-3 border-t border-slate-100 pt-5 text-sm leading-6 text-slate-500"
          >
            <span
              aria-hidden="true"
              className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-slate-300"
            />
            <p>
              {message ||
                "Ready when you are. Add an article link to get started."}
            </p>
          </div>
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
