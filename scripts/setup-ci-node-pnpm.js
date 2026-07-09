import { createHash } from "node:crypto";
import { createReadStream, createWriteStream } from "node:fs";
import { mkdir, rename, rm, writeFile } from "node:fs/promises";
import https from "node:https";
import path from "node:path";
import { spawn } from "node:child_process";
import { pipeline } from "node:stream/promises";

const NODE_MAJOR = process.env.CI_NODE_MAJOR || "26";
const PNPM_VERSION = process.env.CI_PNPM_VERSION || "11";
const NODE_MIRROR = (
  process.env.CI_NODE_DIST_MIRROR || "https://npmmirror.com/mirrors/node"
).replace(/\/$/, "");
const NPM_REGISTRY = process.env.CI_NPM_REGISTRY || "https://registry.npmmirror.com";
const ROOT_DIR = process.env.CI_PROJECT_DIR || process.cwd();
const TOOL_DIR = path.join(ROOT_DIR, ".ci-node-pnpm");
const NODE_DIR = path.join(TOOL_DIR, "node");
const DOWNLOAD_DIR = path.join(TOOL_DIR, "downloads");
const PLATFORM_ARCH = `linux-${process.arch}`;
const NODE_BIN_DIR = path.join(NODE_DIR, "bin");
const NODE_BIN = path.join(NODE_BIN_DIR, "node");
const NPM_CLI = path.join(NODE_DIR, "lib", "node_modules", "npm", "bin", "npm-cli.js");
const PNPM_BIN_DIR = path.join(TOOL_DIR, "node_modules", ".bin");
const PNPM_CLI = path.join(TOOL_DIR, "node_modules", "pnpm", "bin", "pnpm.cjs");

if (process.platform !== "linux" || !["x64", "arm64"].includes(process.arch)) {
  throw new Error(`Unsupported CI platform: ${process.platform}-${process.arch}`);
}

await mkdir(DOWNLOAD_DIR, { recursive: true });

const nodeVersion = await resolveNodeVersion();
await installNode(nodeVersion);
await installPnpm();
await writeEnvFile();

console.log(`node: ${await output(NODE_BIN, ["-v"])}`);
console.log(`pnpm: ${await output(NODE_BIN, [PNPM_CLI, "-v"])}`);

async function resolveNodeVersion() {
  if (process.env.CI_NODE_VERSION) {
    return process.env.CI_NODE_VERSION.startsWith("v")
      ? process.env.CI_NODE_VERSION
      : `v${process.env.CI_NODE_VERSION}`;
  }

  const index = JSON.parse(await getText(`${NODE_MIRROR}/index.json`));
  const version = index
    .filter(
      (item) => item.version.startsWith(`v${NODE_MAJOR}.`) && item.files.includes(PLATFORM_ARCH),
    )
    .map((item) => item.version)
    .sort(compareVersions)
    .at(-1);

  if (!version) {
    throw new Error(`No Node v${NODE_MAJOR} ${PLATFORM_ARCH} release found from ${NODE_MIRROR}`);
  }

  return version;
}

async function installNode(version) {
  const current = await optionalOutput(NODE_BIN, ["-v"]);
  if (current === version) {
    return;
  }

  const archiveName = `node-${version}-${PLATFORM_ARCH}.tar.xz`;
  const archivePath = path.join(DOWNLOAD_DIR, archiveName);
  await download(`${NODE_MIRROR}/${version}/${archiveName}`, archivePath);
  await verifyChecksum(version, archiveName, archivePath);

  const extractDir = path.join(TOOL_DIR, `extract-${Date.now()}`);
  await rm(extractDir, { recursive: true, force: true });
  await mkdir(extractDir, { recursive: true });
  await run("tar", ["-xJf", archivePath, "-C", extractDir]);

  await rm(NODE_DIR, { recursive: true, force: true });
  await rename(path.join(extractDir, `node-${version}-${PLATFORM_ARCH}`), NODE_DIR);
  await rm(extractDir, { recursive: true, force: true });
}

async function installPnpm() {
  const current = await optionalOutput(NODE_BIN, [PNPM_CLI, "-v"]);
  if (current?.startsWith(`${PNPM_VERSION}.`)) {
    return;
  }

  await run(NODE_BIN, [
    NPM_CLI,
    "install",
    "--prefix",
    TOOL_DIR,
    `pnpm@${PNPM_VERSION}`,
    "--registry",
    NPM_REGISTRY,
    "--no-audit",
    "--no-fund",
  ]);
}

async function verifyChecksum(version, archiveName, archivePath) {
  const checksums = await getText(`${NODE_MIRROR}/${version}/SHASUMS256.txt`);
  const line = checksums.split("\n").find((item) => item.endsWith(`  ${archiveName}`));
  if (!line) {
    throw new Error(`Checksum not found for ${archiveName}`);
  }

  const expected = line.split(/\s+/)[0];
  const actual = await sha256(archivePath);
  if (actual !== expected) {
    throw new Error(`Checksum mismatch for ${archiveName}`);
  }
}

async function writeEnvFile() {
  await writeFile(
    path.join(TOOL_DIR, "env.sh"),
    `export PATH=${quote(NODE_BIN_DIR)}:${quote(PNPM_BIN_DIR)}:\${PATH}\n`,
  );
}

function getText(url) {
  return new Promise((resolve, reject) => {
    const request = https.get(url, (response) => {
      if (response.statusCode >= 300 && response.statusCode < 400 && response.headers.location) {
        response.resume();
        resolve(getText(new URL(response.headers.location, url).toString()));
        return;
      }

      if (response.statusCode !== 200) {
        response.resume();
        reject(new Error(`GET ${url} failed with ${response.statusCode}`));
        return;
      }

      response.setEncoding("utf8");
      let body = "";
      response.on("data", (chunk) => {
        body += chunk;
      });
      response.on("end", () => resolve(body));
    });

    request.setTimeout(30_000, () => request.destroy(new Error(`GET ${url} timed out`)));
    request.on("error", reject);
  });
}

async function download(url, filePath) {
  const tempPath = `${filePath}.${Date.now()}.part`;
  await rm(tempPath, { force: true });
  await downloadToFile(url, tempPath);
  await rename(tempPath, filePath);
}

function downloadToFile(url, filePath) {
  return new Promise((resolve, reject) => {
    const request = https.get(url, (response) => {
      if (response.statusCode >= 300 && response.statusCode < 400 && response.headers.location) {
        response.resume();
        downloadToFile(new URL(response.headers.location, url).toString(), filePath).then(
          resolve,
          reject,
        );
        return;
      }

      if (response.statusCode !== 200) {
        response.resume();
        reject(new Error(`GET ${url} failed with ${response.statusCode}`));
        return;
      }

      pipeline(response, createWriteStream(filePath)).then(resolve, reject);
    });

    request.setTimeout(120_000, () => request.destroy(new Error(`GET ${url} timed out`)));
    request.on("error", reject);
  });
}

function run(command, args) {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, {
      stdio: "inherit",
      env: {
        ...process.env,
        PATH: `${NODE_BIN_DIR}:${PNPM_BIN_DIR}:${process.env.PATH || ""}`,
        npm_config_registry: NPM_REGISTRY,
      },
    });

    child.on("error", reject);
    child.on("close", (code) => {
      if (code === 0) {
        resolve();
        return;
      }

      reject(new Error(`${command} ${args.join(" ")} exited with ${code}`));
    });
  });
}

function output(command, args) {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, {
      stdio: ["ignore", "pipe", "pipe"],
      env: {
        ...process.env,
        PATH: `${NODE_BIN_DIR}:${PNPM_BIN_DIR}:${process.env.PATH || ""}`,
      },
    });
    let stdout = "";
    let stderr = "";
    child.stdout.on("data", (chunk) => {
      stdout += chunk;
    });
    child.stderr.on("data", (chunk) => {
      stderr += chunk;
    });
    child.on("error", reject);
    child.on("close", (code) => {
      if (code === 0) {
        resolve(stdout.trim());
        return;
      }

      reject(new Error(`${command} ${args.join(" ")} exited with ${code}: ${stderr.trim()}`));
    });
  });
}

async function optionalOutput(command, args) {
  try {
    return await output(command, args);
  } catch {
    return undefined;
  }
}

function sha256(filePath) {
  return new Promise((resolve, reject) => {
    const hash = createHash("sha256");
    const stream = createReadStream(filePath);
    stream.on("data", (chunk) => hash.update(chunk));
    stream.on("error", reject);
    stream.on("end", () => resolve(hash.digest("hex")));
  });
}

function compareVersions(left, right) {
  const a = left.slice(1).split(".").map(Number);
  const b = right.slice(1).split(".").map(Number);
  for (let index = 0; index < Math.max(a.length, b.length); index += 1) {
    const diff = (a[index] || 0) - (b[index] || 0);
    if (diff !== 0) {
      return diff;
    }
  }
  return 0;
}

function quote(value) {
  return `'${value.replace(/'/g, "'\\''")}'`;
}
