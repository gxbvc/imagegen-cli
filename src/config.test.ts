// Run: npm test. No network: only the host-list order is checked.
import fs from "fs";
import os from "os";
import path from "path";
import { LOCAL_MLX_URL, mlxCandidateUrls, mlxHostsFile } from "./config.js";

function check(label: string, got: unknown, want: unknown) {
  if (JSON.stringify(got) !== JSON.stringify(want)) {
    console.error(`FAIL ${label}: got ${JSON.stringify(got)}, want ${JSON.stringify(want)}`);
    process.exit(1);
  }
}

const dir = fs.mkdtempSync(path.join(os.tmpdir(), "imagegen-cli-test-"));
process.env.XDG_CONFIG_HOME = dir;
delete process.env.IMAGEGEN_MLX_HOSTS;

check("hosts file path", mlxHostsFile(), path.join(dir, "imagegen-cli", "mlx-hosts"));
check("default is this machine", mlxCandidateUrls(), [LOCAL_MLX_URL]);

fs.mkdirSync(path.join(dir, "imagegen-cli"));
fs.writeFileSync(mlxHostsFile(), "# image box\nhttp://a.example:8091/\n\nhttp://b.example:8091  # fallback\n");
check("hosts file", mlxCandidateUrls(), ["http://a.example:8091", "http://b.example:8091"]);

process.env.IMAGEGEN_MLX_HOSTS = "http://c.example:8091, http://d.example:8091/";
check("env list wins over the file", mlxCandidateUrls(), ["http://c.example:8091", "http://d.example:8091"]);

process.env.IMAGEGEN_MLX_HOSTS = " , ";
check("empty env list falls back to the file", mlxCandidateUrls(), ["http://a.example:8091", "http://b.example:8091"]);

fs.rmSync(dir, { recursive: true, force: true });
console.log("config tests ok");
