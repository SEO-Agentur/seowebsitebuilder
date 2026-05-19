"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { readFilesAsPromptBlock, PROMPT_FILE_ACCEPT } from "@/lib/read-file-as-prompt";

const SUGGESTIONS = [
  "A landing page for my organic coffee roastery in Portland",
  "A portfolio site for a freelance illustrator with case studies",
  "A directory of local plumbers serving Phoenix metro",
  "A blog about indoor gardening with email signup",
];

export function HeroPrompt() {
  const router = useRouter();
  const [prompt, setPrompt] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [dropHover, setDropHover] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = prompt.trim();
    if (!trimmed) return;
    setBusy(true);
    // Stash the prompt — onboarding picks it up after signup completes.
    localStorage.setItem("seo_pending_prompt", trimmed);
    const hasToken = !!localStorage.getItem("seo_token");
    router.push(hasToken ? "/onboarding" : "/signup");
  }

  async function ingestFiles(files: FileList | File[]) {
    setErr(null);
    const r = await readFilesAsPromptBlock(files);
    if (!r.ok) { setErr(r.error); return; }
    setPrompt((cur) => (cur.trim() ? `${cur.trimEnd()}\n\n${r.text}` : r.text));
  }

  return (
    <form
      onSubmit={submit}
      className="space-y-3"
      onDragOver={(e) => { e.preventDefault(); setDropHover(true); }}
      onDragEnter={(e) => { e.preventDefault(); setDropHover(true); }}
      onDragLeave={() => setDropHover(false)}
      onDrop={(e) => {
        e.preventDefault();
        setDropHover(false);
        if (e.dataTransfer.files?.length) ingestFiles(e.dataTransfer.files);
      }}
      onPaste={(e) => {
        if (e.clipboardData.files && e.clipboardData.files.length > 0) {
          e.preventDefault();
          ingestFiles(e.clipboardData.files);
        }
      }}
    >
      <input
        ref={fileInputRef}
        type="file"
        multiple
        accept={PROMPT_FILE_ACCEPT}
        onChange={(e) => { if (e.target.files) { ingestFiles(e.target.files); e.target.value = ""; } }}
        className="hidden"
        aria-label="Attach a brief"
      />
      <div className={`bg-white border-2 rounded-2xl p-3 shadow-sm transition ${dropHover ? "border-accent ring-4 ring-accent/20" : "border-black/10 focus-within:border-accent"}`}>
        <textarea
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          rows={3}
          placeholder={dropHover ? "Drop your brief — .md / .docx / .xlsx / .csv …" : "Describe the site you want to build — or drop a brief (.md, .docx, .xlsx, .csv)…"}
          className="w-full px-3 py-2 outline-none resize-none text-base bg-transparent"
        />
        <div className="flex items-center justify-between gap-3 px-1 pt-2">
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={busy}
            className="text-xs px-2.5 py-1.5 rounded-md border border-black/10 hover:bg-black/5 text-muted whitespace-nowrap"
            title="Attach a brief (.md, .docx, .xlsx, .csv, source files)"
          >
            + Brief
          </button>
          <span className="text-xs text-muted flex-1 truncate">Stack pick comes next — focus on the idea.</span>
          <button
            type="submit"
            disabled={busy || !prompt.trim()}
            className="bg-ink text-white px-5 py-2.5 rounded-lg font-medium hover:bg-black disabled:opacity-50 whitespace-nowrap"
          >
            {busy ? "Loading…" : "Build it →"}
          </button>
        </div>
      </div>
      {err && (
        <p className="text-xs text-red-600">{err}</p>
      )}
      <div className="flex flex-wrap gap-2 text-xs text-muted">
        <span>Try:</span>
        {SUGGESTIONS.map((s) => (
          <button
            key={s}
            type="button"
            onClick={() => setPrompt(s)}
            className="text-left text-accent hover:underline"
          >
            &ldquo;{s}&rdquo;
          </button>
        ))}
      </div>
    </form>
  );
}
