import dotenv from "dotenv";
import fs from "fs";
import os from "os";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const projectRoot = path.resolve(__dirname, "..");

dotenv.config({ path: path.join(projectRoot, ".env") });

export function getGeminiKey(): string {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    console.log(JSON.stringify({ ok: false, error: "GEMINI_API_KEY not found in .env file" }));
    process.exit(1);
  }
  return apiKey;
}

export function getOpenAIKey(): string {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) {
    console.log(JSON.stringify({ ok: false, error: "OPENAI_API_KEY not found in .env file" }));
    process.exit(1);
  }
  return apiKey;
}

// The mlx host is local config, never a host name in this repo. Order:
//   1. IMAGEGEN_MLX_URL: one URL, no probing.
//   2. IMAGEGEN_MLX_HOSTS: comma-separated URLs, probed in order.
//   3. ~/.config/imagegen-cli/mlx-hosts ($XDG_CONFIG_HOME respected): one URL per line, # comments.
//   4. http://127.0.0.1:8091 (imagegen-mlx on this machine).
// The two env values can also live in the tool's gitignored env file.
export const LOCAL_MLX_URL = "http://127.0.0.1:8091";

export function mlxHostsFile(): string {
  const base = process.env.XDG_CONFIG_HOME || path.join(os.homedir(), ".config");
  return path.join(base, "imagegen-cli", "mlx-hosts");
}

function cleanUrls(values: string[]): string[] {
  return values
    .map((s) => s.replace(/#.*$/, "").trim().replace(/\/$/, ""))
    .filter(Boolean);
}

export function mlxCandidateUrls(): string[] {
  if (process.env.IMAGEGEN_MLX_HOSTS) {
    const list = cleanUrls(process.env.IMAGEGEN_MLX_HOSTS.split(","));
    if (list.length > 0) return list;
  }
  try {
    const list = cleanUrls(fs.readFileSync(mlxHostsFile(), "utf8").split(/\r?\n/));
    if (list.length > 0) return list;
  } catch {
    // no config file: fall through to this machine
  }
  return [LOCAL_MLX_URL];
}

let resolvedMlxUrl: string | null = null;

export function getMlxKey(): string {
  return process.env.IMAGEGEN_MLX_KEY || "mlx";
}

export function getMlxUrl(): string {
  if (process.env.IMAGEGEN_MLX_URL) return process.env.IMAGEGEN_MLX_URL.replace(/\/$/, "");
  if (resolvedMlxUrl) return resolvedMlxUrl;
  throw new Error(
    "IMAGEGEN_MLX_URL is not set and no default host has been probed yet",
  );
}

export async function probeMlxUrl(): Promise<string> {
  if (process.env.IMAGEGEN_MLX_URL) {
    resolvedMlxUrl = process.env.IMAGEGEN_MLX_URL.replace(/\/$/, "");
    return resolvedMlxUrl;
  }
  if (resolvedMlxUrl) return resolvedMlxUrl;
  const candidates = mlxCandidateUrls();
  for (const base of candidates) {
    try {
      const res = await fetch(`${base}/health`, {
        signal: AbortSignal.timeout(3000),
      });
      if (res.ok) {
        resolvedMlxUrl = base;
        return base;
      }
    } catch {
      // try next host
    }
  }
  throw new Error(
    `Could not reach imagegen-mlx at ${candidates.join(" or ")}. ` +
      `Set IMAGEGEN_MLX_URL or IMAGEGEN_MLX_HOSTS, or list URLs in ${mlxHostsFile()}.`,
  );
}
