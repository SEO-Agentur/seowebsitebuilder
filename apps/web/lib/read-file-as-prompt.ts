"use client";

/**
 * Read a dropped/pasted/picked file as plain text suitable for use as a
 * chat prompt. Branches on extension:
 *   - .docx                   → mammoth (lazy import)
 *   - .xls/.xlsx/.xlsm/.xlsb/.ods → SheetJS (lazy import); each sheet
 *                              becomes a CSV block under a "# Sheet:" heading
 *   - .doc (legacy binary)    → rejected with a friendly message
 *   - everything text-like    → file.text() directly
 *
 * Raw upload is capped at 10 MB as a sanity guard; extracted text is NOT
 * truncated — the chat backend's per-request token check is the real cap.
 *
 * Used by both the landing-page hero and the editor's chat panel so the UX
 * is identical in both places.
 */

const MAX_DROP_BYTES = 10_000_000;

const TEXT_TYPE_RE = /^text\//;
const TEXT_APP_TYPE_RE = /^application\/(json|xml|javascript|x-yaml|toml|x-typescript|x-sh|csv)$/;
const TEXT_EXT_RE = /\.(txt|md|markdown|html|htm|css|scss|less|js|jsx|ts|tsx|json|yml|yaml|toml|xml|svg|astro|php|sh|bash|env|conf|ini|csv|tsv|log|rtf)$/i;
const SPREADSHEET_EXT_RE = /\.(xlsx|xls|xlsm|xlsb|ods)$/i;

export interface ReadResult {
  ok: true;
  filename: string;
  text: string;
}
export interface ReadError {
  ok: false;
  filename: string;
  error: string;
}

export async function readFileAsPrompt(file: File): Promise<ReadResult | ReadError> {
  if (file.size > MAX_DROP_BYTES) {
    return {
      ok: false,
      filename: file.name,
      error: `File too large (${(file.size / 1024 / 1024).toFixed(1)} MB). Raw-upload limit is 10 MB.`,
    };
  }
  const name = file.name.toLowerCase();
  try {
    if (/\.docx$/.test(name)) {
      const mammoth = await import("mammoth");
      const buf = await file.arrayBuffer();
      const result = await mammoth.extractRawText({ arrayBuffer: buf });
      return { ok: true, filename: file.name, text: result.value.replace(/\r\n/g, "\n").trim() };
    }
    if (/\.doc$/.test(name)) {
      return {
        ok: false,
        filename: file.name,
        error: `Legacy .doc files aren't supported in the browser. Open in Word and save as .docx, then try again.`,
      };
    }
    if (SPREADSHEET_EXT_RE.test(name)) {
      const XLSX = await import("xlsx");
      const buf = await file.arrayBuffer();
      const wb = XLSX.read(buf, { type: "array" });
      const parts: string[] = [];
      for (const sheetName of wb.SheetNames) {
        const csv = XLSX.utils.sheet_to_csv(wb.Sheets[sheetName]!);
        if (csv.trim()) parts.push(`# Sheet: ${sheetName}\n${csv.trim()}`);
      }
      return { ok: true, filename: file.name, text: parts.join("\n\n") };
    }
    // Plain text path
    const okType = !file.type || TEXT_TYPE_RE.test(file.type) || TEXT_APP_TYPE_RE.test(file.type);
    const okExt = TEXT_EXT_RE.test(name);
    if (!okType && !okExt) {
      return {
        ok: false,
        filename: file.name,
        error: `"${file.name}" isn't a supported type. Drop a .md / .txt / .docx / .xlsx / .csv / source file.`,
      };
    }
    const text = await file.text();
    return { ok: true, filename: file.name, text: text.replace(/\r\n/g, "\n").trim() };
  } catch (err: any) {
    return {
      ok: false,
      filename: file.name,
      error: `Couldn't read ${file.name}: ${err?.message || err}`,
    };
  }
}

/** Read a batch of files and concatenate the extracted text with
 *  `--- filename ---` separators. Errors short-circuit and are returned
 *  via `error`. */
export async function readFilesAsPromptBlock(files: FileList | File[]): Promise<
  { ok: true; text: string } | { ok: false; error: string }
> {
  const arr = Array.from(files);
  const parts: string[] = [];
  for (const f of arr) {
    const r = await readFileAsPrompt(f);
    if (!r.ok) return { ok: false, error: r.error };
    parts.push(`--- ${r.filename} ---\n${r.text}`);
  }
  return { ok: true, text: parts.join("\n\n") };
}

/** Standard file-picker accept attribute covering every type readFile()
 *  knows how to handle. Use the same string in chat panel + hero so the
 *  picker UI matches the drop behavior. */
export const PROMPT_FILE_ACCEPT =
  ".txt,.md,.markdown,.html,.htm,.css,.scss,.less,.js,.jsx,.ts,.tsx,.json,.yml,.yaml,.toml,.xml,.svg,.astro,.php,.sh,.bash,.env,.conf,.ini,.csv,.tsv,.log,.rtf,.docx,.xls,.xlsx,.xlsm,.xlsb,.ods,text/*,application/json,application/yaml,application/toml,application/xml,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/vnd.ms-excel,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.oasis.opendocument.spreadsheet";
