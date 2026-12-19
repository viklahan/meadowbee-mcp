#!/usr/bin/env node
/**
 * Builds a self-contained Claude Desktop Extension (.mcpb) archive:
 *   release/meadowbee-mcp-v<version>.mcpb
 *
 * Uses pure Node.js (node:zlib + CRC32) so packaging works identically on
 * macOS, Linux, and Windows with zero external zip CLI dependencies.
 */
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { execSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const SCRIPT_DIR = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(SCRIPT_DIR, '..');
const RELEASE_DIR = path.join(ROOT_DIR, 'release');
const STAGING_DIR = path.join(RELEASE_DIR, '.staging');

// Precompute IEEE 802.3 CRC-32 lookup table
const CRC_TABLE = new Uint32Array(256);
for (let i = 0; i < 256; i++) {
  let c = i;
  for (let k = 0; k < 8; k++) {
    c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  }
  CRC_TABLE[i] = c >>> 0;
}

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function toDosDateTime(date) {
  const year = Math.max(1980, date.getFullYear());
  const dosDate = ((year - 1980) << 9) | ((date.getMonth() + 1) << 5) | date.getDate();
  const dosTime = (date.getHours() << 11) | (date.getMinutes() << 5) | Math.floor(date.getSeconds() / 2);
  return { dosDate, dosTime };
}

function collectFiles(dir, prefix = '') {
  const results = [];
  const entries = fs.readdirSync(dir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name));
  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);
    const relPath = prefix ? `${prefix}/${entry.name}` : entry.name;
    if (entry.isDirectory()) {
      results.push(...collectFiles(fullPath, relPath));
    } else if (entry.isFile()) {
      results.push({ fullPath, relPath });
    }
  }
  return results;
}

function createZipBuffer(rootDir) {
  const files = collectFiles(rootDir);
  const localParts = [];
  const centralParts = [];
  let offset = 0;

  for (const { fullPath, relPath } of files) {
    const raw = fs.readFileSync(fullPath);
    const stat = fs.statSync(fullPath);
    const nameBuf = Buffer.from(relPath.replace(/\\/g, '/'), 'utf8');
    const compressed = zlib.deflateRawSync(raw, { level: 6 });
    const useDeflate = compressed.length < raw.length;
    const dataBuf = useDeflate ? compressed : raw;
    const method = useDeflate ? 8 : 0;
    const crc = crc32(raw);
    const { dosDate, dosTime } = toDosDateTime(stat.mtime);

    // Local file header (30 bytes + filename)
    const localHeader = Buffer.alloc(30);
    localHeader.writeUInt32LE(0x04034b50, 0); // signature
    localHeader.writeUInt16LE(20, 4); // version needed
    localHeader.writeUInt16LE(0x0800, 6); // UTF-8 flag
    localHeader.writeUInt16LE(method, 8);
    localHeader.writeUInt16LE(dosTime, 10);
    localHeader.writeUInt16LE(dosDate, 12);
    localHeader.writeUInt32LE(crc, 14);
    localHeader.writeUInt32LE(dataBuf.length, 18);
    localHeader.writeUInt32LE(raw.length, 22);
    localHeader.writeUInt16LE(nameBuf.length, 26);
    localHeader.writeUInt16LE(0, 28); // extra len

    localParts.push(localHeader, nameBuf, dataBuf);

    // Central directory header (46 bytes + filename)
    const centralHeader = Buffer.alloc(46);
    centralHeader.writeUInt32LE(0x02014b50, 0);
    centralHeader.writeUInt16LE((3 << 8) | 20, 4); // made by Unix
    centralHeader.writeUInt16LE(20, 6);
    centralHeader.writeUInt16LE(0x0800, 8);
    centralHeader.writeUInt16LE(method, 10);
    centralHeader.writeUInt16LE(dosTime, 12);
    centralHeader.writeUInt16LE(dosDate, 14);
    centralHeader.writeUInt32LE(crc, 16);
    centralHeader.writeUInt32LE(dataBuf.length, 20);
    centralHeader.writeUInt32LE(raw.length, 24);
    centralHeader.writeUInt16LE(nameBuf.length, 28);
    centralHeader.writeUInt16LE(0, 30);
    centralHeader.writeUInt16LE(0, 32);
    centralHeader.writeUInt16LE(0, 34);
    centralHeader.writeUInt16LE(0, 36);
    const mode = (stat.mode & 0o777) || 0o644;
    centralHeader.writeUInt32LE(((0o100000 | mode) << 16) >>> 0, 38);
    centralHeader.writeUInt32LE(offset, 42);

    centralParts.push(centralHeader, nameBuf);
    offset += localHeader.length + nameBuf.length + dataBuf.length;
  }

  const centralDir = Buffer.concat(centralParts);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(0, 4);
  eocd.writeUInt16LE(0, 6);
  eocd.writeUInt16LE(files.length, 8);
  eocd.writeUInt16LE(files.length, 10);
  eocd.writeUInt32LE(centralDir.length, 12);
  eocd.writeUInt32LE(offset, 16);
  eocd.writeUInt16LE(0, 20);

  return {
    buffer: Buffer.concat([...localParts, centralDir, eocd]),
    fileCount: files.length,
    entries: files.map((f) => f.relPath),
  };
}

function main() {
  const manifestPath = path.join(ROOT_DIR, 'manifest.json');
  const iconSrc = path.join(ROOT_DIR, 'assets', 'icon-512.png');

  if (!fs.existsSync(manifestPath)) {
    throw new Error('Missing manifest.json at meadowbee-mcp/manifest.json');
  }
  if (!fs.existsSync(iconSrc)) {
    throw new Error('Missing 512x512 icon at meadowbee-mcp/assets/icon-512.png');
  }

  const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
  for (const field of ['manifest_version', 'name', 'version', 'description', 'server']) {
    if (!manifest[field]) {
      throw new Error(`manifest.json is missing required field: ${field}`);
    }
  }

  // Ensure dist/ is freshly compiled
  console.log('1/4 Building TypeScript bundle...');
  execSync('npm run build', { cwd: ROOT_DIR, stdio: 'inherit' });

  // Prepare clean staging directory
  console.log('2/4 Preparing .mcpb staging folder...');
  fs.rmSync(STAGING_DIR, { recursive: true, force: true });
  fs.mkdirSync(STAGING_DIR, { recursive: true });

  fs.copyFileSync(manifestPath, path.join(STAGING_DIR, 'manifest.json'));
  fs.copyFileSync(iconSrc, path.join(STAGING_DIR, 'icon.png'));
  fs.cpSync(path.join(ROOT_DIR, 'dist'), path.join(STAGING_DIR, 'dist'), { recursive: true });
  fs.cpSync(path.join(ROOT_DIR, 'assets'), path.join(STAGING_DIR, 'assets'), { recursive: true });

  for (const docFile of ['package.json', 'package-lock.json', 'LICENSE', 'PRIVACY.md', 'README.md']) {
    const src = path.join(ROOT_DIR, docFile);
    if (fs.existsSync(src)) {
      fs.copyFileSync(src, path.join(STAGING_DIR, docFile));
    }
  }

  // Install production-only node_modules inside staging so the .mcpb runs standalone in Claude Desktop
  console.log('3/4 Bundling production dependencies...');
  execSync('npm ci --omit=dev --no-audit --no-fund --ignore-scripts', {
    cwd: STAGING_DIR,
    stdio: 'inherit',
  });
  // Remove lockfile from final bundle to keep archive lean
  fs.rmSync(path.join(STAGING_DIR, 'package-lock.json'), { force: true });

  // Verify entry point exists inside staging
  const entryPoint = path.join(STAGING_DIR, manifest.server.entry_point);
  if (!fs.existsSync(entryPoint)) {
    throw new Error(`Entry point not found in staging: ${manifest.server.entry_point}`);
  }

  console.log('4/4 Creating .mcpb archive...');
  const outName = `${manifest.name}-v${manifest.version}.mcpb`;
  const outPath = path.join(RELEASE_DIR, outName);
  const { buffer, fileCount, entries } = createZipBuffer(STAGING_DIR);
  fs.writeFileSync(outPath, buffer);

  // Sanity-check key root entries
  for (const required of ['manifest.json', 'icon.png', manifest.server.entry_point]) {
    if (!entries.includes(required)) {
      throw new Error(`.mcpb verification failed: missing ${required}`);
    }
  }

  // Clean up staging directory
  fs.rmSync(STAGING_DIR, { recursive: true, force: true });

  const sizeMb = (buffer.length / (1024 * 1024)).toFixed(2);
  console.log(`Built ${outPath} (${fileCount} files, ${sizeMb} MB)`);
}

main();
