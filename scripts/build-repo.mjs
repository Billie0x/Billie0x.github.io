import { spawnSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const root = process.cwd();
const configPath = path.join(root, 'repo.config.json');
const config = JSON.parse(fs.readFileSync(configPath, 'utf8'));
const baseUrl = config.baseUrl.replace(/\/+$/, '');
const debsDir = path.join(root, 'debs');

const ARCH_LABELS = {
  'iphoneos-arm': 'Rootful',
  'iphoneos-arm64': 'Rootless',
  'iphoneos-arm64e': 'RootHide',
  all: 'All',
};

function findDebFiles(dir) {
  if (!fs.existsSync(dir)) return [];
  const results = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...findDebFiles(full));
    } else if (entry.isFile() && entry.name.toLowerCase().endsWith('.deb')) {
      results.push(full);
    }
  }
  return results.sort();
}

function parseAr(buffer) {
  const magic = buffer.subarray(0, 8).toString('ascii');
  if (magic !== '!<arch>\n') {
    throw new Error('Invalid .deb archive (missing ar magic header)');
  }
  const entries = [];
  let offset = 8;
  while (offset + 60 <= buffer.length) {
    const header = buffer.subarray(offset, offset + 60);
    const name = header.subarray(0, 16).toString('ascii').trim().replace(/\/$/, '');
    const size = parseInt(header.subarray(48, 58).toString('ascii').trim(), 10);
    if (Number.isNaN(size)) break;
    const dataStart = offset + 60;
    const dataEnd = dataStart + size;
    entries.push({ name, data: buffer.subarray(dataStart, dataEnd) });
    offset = dataEnd + (size % 2 === 1 ? 1 : 0);
  }
  return entries;
}

function extractControlFromTar(tarBuffer) {
  let offset = 0;
  while (offset + 512 <= tarBuffer.length) {
    const block = tarBuffer.subarray(offset, offset + 512);
    if (block.every((b) => b === 0)) break;
    const name = block.subarray(0, 100).toString('utf8').replace(/\0.*$/, '');
    const sizeStr = block.subarray(124, 136).toString('ascii').replace(/\0.*$/, '').trim();
    const size = sizeStr ? parseInt(sizeStr, 8) : 0;
    const contentStart = offset + 512;
    const contentEnd = contentStart + size;
    const normalized = name.replace(/^\.\//, '');
    if (normalized === 'control') {
      return tarBuffer.subarray(contentStart, contentEnd).toString('utf8');
    }
    offset = contentStart + Math.ceil(size / 512) * 512;
  }
  throw new Error('Could not find control file inside control.tar');
}

function decompressControlTar(name, data) {
  if (name.endsWith('.gz')) {
    return zlib.gunzipSync(data);
  }
  if (name.endsWith('.tar')) {
    return data;
  }
  const cmdMap = {
    '.xz': ['xz', ['-d', '-c']],
    '.bz2': ['bzip2', ['-d', '-c']],
    '.zst': ['zstd', ['-d', '-c']],
  };
  for (const [ext, [cmd, args]] of Object.entries(cmdMap)) {
    if (name.endsWith(ext)) {
      const res = spawnSync(cmd, args, { input: data, maxBuffer: 64 * 1024 * 1024 });
      if (res.status === 0) return res.stdout;
      throw new Error(`Failed to decompress ${name} with ${cmd}. Install ${cmd} or use gzip/xz compression.`);
    }
  }
  throw new Error(`Unsupported control archive format: ${name}`);
}

function parseControlFields(rawControl) {
  const fields = new Map();
  let lastKey = null;
  for (const line of rawControl.replace(/\r\n/g, '\n').split('\n')) {
    if (!line.trim()) continue;
    if (/^[ \t]/.test(line) && lastKey) {
      fields.set(lastKey, `${fields.get(lastKey)}\n${line}`);
      continue;
    }
    const idx = line.indexOf(':');
    if (idx === -1) continue;
    const key = line.slice(0, idx).trim();
    const val = line.slice(idx + 1).trim();
    fields.set(key, val);
    lastKey = key;
  }
  return fields;
}

function formatStanza(fields) {
  const order = [
    'Package',
    'Name',
    'Version',
    'Architecture',
    'Maintainer',
    'Author',
    'Section',
    'Depends',
    'Conflicts',
    'Replaces',
    'Provides',
    'Installed-Size',
    'Filename',
    'Size',
    'MD5sum',
    'SHA1',
    'SHA256',
    'SHA512',
    'Description',
    'Depiction',
    'SileoDepiction',
    'Icon',
    'Tag',
  ];
  const lines = [];
  const used = new Set();
  for (const key of order) {
    if (fields.has(key)) {
      lines.push(`${key}: ${fields.get(key)}`);
      used.add(key);
    }
  }
  for (const [key, val] of fields.entries()) {
    if (!used.has(key)) {
      lines.push(`${key}: ${val}`);
    }
  }
  return lines.join('\n');
}

function hashBuffer(buf, algo) {
  return crypto.createHash(algo).update(buf).digest('hex');
}

function hasCommand(cmd) {
  const res = spawnSync(cmd, ['--version'], { stdio: 'ignore' });
  return res.status === 0;
}

function compressFileWithTool(cmd, args, inputBuf, outPath) {
  const res = spawnSync(cmd, args, { input: inputBuf, maxBuffer: 64 * 1024 * 1024 });
  if (res.status === 0 && res.stdout.length > 0) {
    fs.writeFileSync(outPath, res.stdout);
    return true;
  }
  return false;
}

// Keeps the Version row of a depiction the same as the package's.
function updateDepictionVersion(file, version) {
  const depiction = JSON.parse(fs.readFileSync(file, 'utf8'));
  const views = (depiction.tabs || [depiction]).flatMap((tab) => tab.views || []);
  const row = views.find((v) => v.class === 'DepictionTableTextView' && v.title === 'Version');
  if (!row || !version || row.text === version) return;
  row.text = version;
  fs.writeFileSync(file, `${JSON.stringify(depiction, null, 2)}\n`, 'utf8');
}

// What the website shows for a tweak, also before its first .deb is here.
function showcase(id, tweak) {
  const has = (file) => fs.existsSync(path.join(root, file));
  const depiction = `depictions/native/${id}/depiction.json`;
  return {
    id,
    ...tweak,
    icon: has(`assets/icons/${id}.png`) ? `assets/icons/${id}.png` : null,
    tint: has(depiction) ? JSON.parse(fs.readFileSync(path.join(root, depiction), 'utf8')).tintColor || null : null,
    depictionUrl: has(depiction) ? `./depictions/web/index.html?p=${encodeURIComponent(id)}` : null,
  };
}

function main() {
  const debFiles = findDebFiles(debsDir);
  const stanzas = [];
  const packagesSummary = [];

  for (const debPath of debFiles) {
    const relPath = path.relative(root, debPath).replace(/\\/g, '/');
    const debBuf = fs.readFileSync(debPath);
    const arEntries = parseAr(debBuf);
    const controlEntry = arEntries.find((e) => e.name.startsWith('control.tar'));
    if (!controlEntry) {
      console.warn(`Skipping ${relPath}: missing control.tar*`);
      continue;
    }

    const controlTar = decompressControlTar(controlEntry.name, controlEntry.data);
    const controlText = extractControlFromTar(controlTar);
    const fields = parseControlFields(controlText);

    const pkgId = fields.get('Package');
    if (!pkgId) {
      console.warn(`Skipping ${relPath}: missing Package field`);
      continue;
    }

    fields.set('Filename', `./${relPath}`);
    fields.set('Size', String(debBuf.length));
    fields.set('MD5sum', hashBuffer(debBuf, 'md5'));
    fields.set('SHA1', hashBuffer(debBuf, 'sha1'));
    fields.set('SHA256', hashBuffer(debBuf, 'sha256'));
    fields.set('SHA512', hashBuffer(debBuf, 'sha512'));

    const nativeDepictionPath = path.join(root, 'depictions', 'native', pkgId, 'depiction.json');
    if (fs.existsSync(nativeDepictionPath)) {
      if (!fields.has('SileoDepiction')) {
        fields.set('SileoDepiction', `${baseUrl}/depictions/native/${pkgId}/depiction.json`);
      }
      if (!fields.has('Depiction')) {
        fields.set('Depiction', `${baseUrl}/depictions/web/index.html?p=${encodeURIComponent(pkgId)}`);
      }
    }

    const iconPath = `assets/icons/${pkgId}.png`;
    const hasIcon = fs.existsSync(path.join(root, iconPath));
    if (hasIcon && !fields.has('Icon')) {
      fields.set('Icon', `${baseUrl}/${iconPath}`);
    }

    stanzas.push(formatStanza(fields));
    if (fs.existsSync(nativeDepictionPath)) {
      updateDepictionVersion(nativeDepictionPath, fields.get('Version'));
    }

    const arch = fields.get('Architecture') || 'all';
    packagesSummary.push({
      id: pkgId,
      name: fields.get('Name') || pkgId,
      version: fields.get('Version') || '1.0',
      architecture: arch,
      architectureLabel: ARCH_LABELS[arch] || arch,
      section: fields.get('Section') || 'Tweaks',
      description: (fields.get('Description') || '').split('\n')[0],
      author: fields.get('Author') || fields.get('Maintainer') || config.maintainer,
      icon: hasIcon ? iconPath : null,

      filename: relPath,
      size: debBuf.length,
      hasDepiction: fs.existsSync(nativeDepictionPath),
      depictionUrl: fs.existsSync(nativeDepictionPath)
        ? `./depictions/web/index.html?p=${encodeURIComponent(pkgId)}`
        : null,
    });
  }

  const packagesContent = stanzas.length ? `${stanzas.join('\n\n')}\n` : '';
  const packagesBuf = Buffer.from(packagesContent, 'utf8');
  fs.writeFileSync(path.join(root, 'Packages'), packagesBuf);

  const indexFiles = ['Packages'];

  // Always write Packages.gz
  fs.writeFileSync(path.join(root, 'Packages.gz'), zlib.gzipSync(packagesBuf, { level: 9 }));
  indexFiles.push('Packages.gz');

  // Optional compressions (generated automatically in GitHub Actions or when tools are installed)
  if (hasCommand('bzip2') && compressFileWithTool('bzip2', ['-c', '-9'], packagesBuf, path.join(root, 'Packages.bz2'))) {
    indexFiles.push('Packages.bz2');
  }
  if (hasCommand('xz') && compressFileWithTool('xz', ['-c', '-9'], packagesBuf, path.join(root, 'Packages.xz'))) {
    indexFiles.push('Packages.xz');
  }
  if (hasCommand('zstd') && compressFileWithTool('zstd', ['-q', '-c', '-19'], packagesBuf, path.join(root, 'Packages.zst'))) {
    indexFiles.push('Packages.zst');
  }

  const hashSection = (algo) =>
    indexFiles
      .map((file) => {
        const buf = fs.readFileSync(path.join(root, file));
        return ` ${hashBuffer(buf, algo)} ${buf.length} ${file}`;
      })
      .join('\n');

  const releaseLines = [
    `Origin: ${config.origin}`,
    `Label: ${config.label}`,
    `Suite: ${config.suite}`,
    `Version: ${config.version}`,
    `Codename: ${config.codename}`,
    `Date: ${new Date().toUTCString()}`,
    `Architectures: ${config.architectures}`,
    `Components: ${config.components}`,
    `Description: ${config.description}`,
    `MD5Sum:\n${hashSection('md5')}`,
    `SHA1:\n${hashSection('sha1')}`,
    `SHA256:\n${hashSection('sha256')}`,
    `SHA512:\n${hashSection('sha512')}`,
    '',
  ];
  fs.writeFileSync(path.join(root, 'Release'), releaseLines.join('\n'), 'utf8');

  const repoSummary = {
    name: config.name,
    description: config.description,
    baseUrl,
    architectures: config.architectures.split(/\s+/),
    updatedAt: new Date().toISOString(),
    packageCount: packagesSummary.length,
    packages: packagesSummary,
    tweaks: Object.entries(config.tweaks || {}).map(([id, tweak]) => showcase(id, tweak)),
    support: config.support || null,
    social: config.social || {},
  };
  fs.writeFileSync(path.join(root, 'repo.json'), `${JSON.stringify(repoSummary, null, 2)}\n`, 'utf8');

  console.log(`Built repository with ${packagesSummary.length} package(s).`);
  console.log(`Generated index files: ${indexFiles.join(', ')}, Release, repo.json`);
}

main();
