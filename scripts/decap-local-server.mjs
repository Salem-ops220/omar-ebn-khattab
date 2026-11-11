import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const PORT = Number(process.env.PORT || 8081);
const ROOT_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DRAFTS_STORE_PATH = path.join(ROOT_DIR, '.astro', 'cms-editorial-drafts.json');

function loadDraftsStore() {
  try {
    if (fs.existsSync(DRAFTS_STORE_PATH)) {
      return JSON.parse(fs.readFileSync(DRAFTS_STORE_PATH, 'utf-8'));
    }
  } catch {
    // ignore
  }
  return {};
}

function saveDraftsStore(store) {
  try {
    fs.mkdirSync(path.dirname(DRAFTS_STORE_PATH), { recursive: true });
    fs.writeFileSync(DRAFTS_STORE_PATH, JSON.stringify(store, null, 2), 'utf-8');
  } catch {
    // ignore
  }
}

function sendJson(res, status, payload) {
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
  });
  res.end(JSON.stringify(payload));
}

function safeResolve(relPath) {
  const normalized = path.normalize(relPath).replace(/^(\.\.(\/|\\|$))+/, '');
  return path.resolve(ROOT_DIR, normalized);
}

function listEntriesByFolder(folder, extension) {
  const dirPath = safeResolve(folder);
  if (!fs.existsSync(dirPath)) return [];

  const ext = extension ? `.${extension.replace(/^\./, '')}` : '.md';
  const files = fs.readdirSync(dirPath).filter((f) => f.endsWith(ext));

  return files.map((fileName) => {
    const relFilePath = path.posix.join(folder.replace(/\\/g, '/'), fileName);
    const fullPath = path.join(dirPath, fileName);
    const stat = fs.statSync(fullPath);
    const data = fs.readFileSync(fullPath, 'utf-8');
    return {
      file: {
        path: relFilePath,
        label: fileName,
        id: relFilePath,
        author: 'SIRAJ Local Editor',
        updatedOn: stat.mtime.toISOString(),
      },
      data,
    };
  });
}

function listMedia(mediaFolder = 'public/images/uploads', publicFolder = '/images/uploads') {
  const dirPath = safeResolve(mediaFolder);
  if (!fs.existsSync(dirPath)) return [];

  const files = fs
    .readdirSync(dirPath)
    .filter((f) => !f.startsWith('.') && /\.(jpg|jpeg|png|webp|svg|gif)$/i.test(f));

  return files.map((fileName) => {
    const fullPath = path.join(dirPath, fileName);
    const stat = fs.statSync(fullPath);
    const relPath = path.posix.join(mediaFolder.replace(/\\/g, '/'), fileName);
    const displayURL = path.posix.join(publicFolder.replace(/\\/g, '/'), fileName);
    return {
      id: relPath,
      name: fileName,
      size: stat.size,
      displayURL,
      path: relPath,
    };
  });
}

const server = http.createServer((req, res) => {
  if (req.method === 'OPTIONS') {
    res.writeHead(204, {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    });
    res.end();
    return;
  }

  if (req.url === '/api/v1' && req.method === 'GET') {
    sendJson(res, 200, {
      repo: 'siraj-platform/siraj',
      publish_modes: ['simple', 'editorial_workflow'],
      type: 'local_git',
    });
    return;
  }

  if (req.url === '/api/v1' && req.method === 'POST') {
    let body = '';
    req.on('data', (chunk) => {
      body += chunk;
    });
    req.on('end', () => {
      try {
        const payload = JSON.parse(body || '{}');
        const { action, params = {} } = payload;

        switch (action) {
          case 'info':
            sendJson(res, 200, {
              repo: 'siraj-platform/siraj',
              publish_modes: ['simple', 'editorial_workflow'],
              type: 'local_git',
            });
            return;

          case 'entriesByFolder': {
            const entries = listEntriesByFolder(params.folder, params.extension);
            sendJson(res, 200, entries);
            return;
          }

          case 'entriesByFiles': {
            const files = Array.isArray(params.files) ? params.files : [];
            const result = files
              .map((f) => {
                const full = safeResolve(f.path);
                if (!fs.existsSync(full)) return null;
                const stat = fs.statSync(full);
                return {
                  file: {
                    path: f.path,
                    label: f.label || path.basename(f.path),
                    id: f.path,
                    author: 'SIRAJ Local Editor',
                    updatedOn: stat.mtime.toISOString(),
                  },
                  data: fs.readFileSync(full, 'utf-8'),
                };
              })
              .filter(Boolean);
            sendJson(res, 200, result);
            return;
          }

          case 'getEntry': {
            const full = safeResolve(params.path);
            if (!fs.existsSync(full)) {
              sendJson(res, 404, { error: 'Entry not found' });
              return;
            }
            const stat = fs.statSync(full);
            sendJson(res, 200, {
              file: {
                path: params.path,
                label: path.basename(params.path),
                id: params.path,
                author: 'SIRAJ Local Editor',
                updatedOn: stat.mtime.toISOString(),
              },
              data: fs.readFileSync(full, 'utf-8'),
            });
            return;
          }

          case 'persistEntry': {
            const dataFiles = Array.isArray(params.dataFiles)
              ? params.dataFiles
              : params.entry
              ? [params.entry]
              : [];

            for (const df of dataFiles) {
              if (df && df.path && typeof df.raw === 'string') {
                const full = safeResolve(df.path);
                fs.mkdirSync(path.dirname(full), { recursive: true });
                fs.writeFileSync(full, df.raw, 'utf-8');
              }
            }

            const assets = Array.isArray(params.assets) ? params.assets : [];
            for (const asset of assets) {
              if (asset && asset.path && asset.content) {
                const full = safeResolve(asset.path);
                fs.mkdirSync(path.dirname(full), { recursive: true });
                const buf = Buffer.from(asset.content, asset.encoding || 'base64');
                fs.writeFileSync(full, buf);
              }
            }

            sendJson(res, 200, { saved: true });
            return;
          }

          case 'unpublishedEntries': {
            const store = loadDraftsStore();
            sendJson(res, 200, Object.values(store));
            return;
          }

          case 'unpublishedEntry': {
            const store = loadDraftsStore();
            const key =
              params.id ||
              (params.collection && params.slug ? `${params.collection}/${params.slug}` : '');
            const found =
              store[key] ||
              Object.values(store).find(
                (item) =>
                  (item.collection === params.collection && item.slug === params.slug) ||
                  item.slug === params.slug
              );
            if (!found) {
              sendJson(res, 404, { message: 'Not found' });
              return;
            }
            sendJson(res, 200, found);
            return;
          }

          case 'unpublishedEntryDataFile': {
            const store = loadDraftsStore();
            const key = `${params.collection}/${params.slug}`;
            const found = store[key];
            if (found && found.dataFiles) {
              const df = found.dataFiles.find((d) => d.path === params.path) || found.dataFiles[0];
              if (df) {
                sendJson(res, 200, { data: df.raw });
                return;
              }
            }
            const full = safeResolve(params.path);
            if (fs.existsSync(full)) {
              sendJson(res, 200, { data: fs.readFileSync(full, 'utf-8') });
              return;
            }
            sendJson(res, 404, { message: 'Data file not found' });
            return;
          }

          case 'persistUnpublishedEntry': {
            const dataFiles = Array.isArray(params.dataFiles)
              ? params.dataFiles
              : params.entry
              ? [params.entry]
              : [];

            const firstFile = dataFiles[0] || {};
            const collection = params.collection || 'lessons';
            const slug =
              params.slug ||
              firstFile.slug ||
              path.basename(firstFile.path || 'draft', path.extname(firstFile.path || ''));
            const key = `${collection}/${slug}`;

            // Also write to disk during local development so changes can be previewed live
            for (const df of dataFiles) {
              if (df && df.path && typeof df.raw === 'string') {
                const full = safeResolve(df.path);
                fs.mkdirSync(path.dirname(full), { recursive: true });
                fs.writeFileSync(full, df.raw, 'utf-8');
              }
            }

            const store = loadDraftsStore();
            const existing = store[key];
            const entryRecord = {
              slug,
              collection,
              status: existing?.status || 'draft',
              diffs: dataFiles.map((df) => ({
                id: df.path,
                path: df.path,
                newFile: Boolean(df.newFile),
              })),
              dataFiles,
              updatedAt: new Date().toISOString(),
            };
            store[key] = entryRecord;
            saveDraftsStore(store);

            sendJson(res, 200, entryRecord);
            return;
          }

          case 'updateUnpublishedEntryStatus': {
            const store = loadDraftsStore();
            const key = `${params.collection}/${params.slug}`;
            if (store[key]) {
              store[key].status = params.newStatus;
              store[key].updatedAt = new Date().toISOString();
              saveDraftsStore(store);
            }
            sendJson(res, 200, { updated: true });
            return;
          }

          case 'publishUnpublishedEntry': {
            const store = loadDraftsStore();
            const key = `${params.collection}/${params.slug}`;
            const entry = store[key];
            if (entry && Array.isArray(entry.dataFiles)) {
              for (const df of entry.dataFiles) {
                if (df && df.path && typeof df.raw === 'string') {
                  const full = safeResolve(df.path);
                  fs.mkdirSync(path.dirname(full), { recursive: true });
                  fs.writeFileSync(full, df.raw, 'utf-8');
                }
              }
              delete store[key];
              saveDraftsStore(store);
            }
            sendJson(res, 200, { published: true });
            return;
          }

          case 'deleteUnpublishedEntry': {
            const store = loadDraftsStore();
            const key = `${params.collection}/${params.slug}`;
            delete store[key];
            saveDraftsStore(store);
            sendJson(res, 200, { deleted: true });
            return;
          }

          case 'getMedia': {
            const media = listMedia(params.mediaFolder, params.publicFolder);
            sendJson(res, 200, media);
            return;
          }

          case 'getMediaFile': {
            const full = safeResolve(params.path);
            if (!fs.existsSync(full)) {
              sendJson(res, 404, { error: 'Media not found' });
              return;
            }
            const buf = fs.readFileSync(full);
            const name = path.basename(full);
            sendJson(res, 200, {
              id: params.path,
              name,
              size: buf.length,
              displayURL: `/${params.path.replace(/^public\//, '')}`,
              path: params.path,
            });
            return;
          }

          case 'persistMedia': {
            const asset = params.asset;
            if (!asset || !asset.path) {
              sendJson(res, 400, { error: 'Invalid asset' });
              return;
            }
            const full = safeResolve(asset.path);
            fs.mkdirSync(path.dirname(full), { recursive: true });
            const buf = Buffer.from(asset.content, asset.encoding || 'base64');
            fs.writeFileSync(full, buf);
            const name = path.basename(full);
            sendJson(res, 200, {
              id: asset.path,
              name,
              size: buf.length,
              displayURL: `/${asset.path.replace(/^public\//, '')}`,
              path: asset.path,
            });
            return;
          }

          case 'deleteFile':
          case 'deleteFiles': {
            const paths = Array.isArray(params.paths)
              ? params.paths
              : params.path
              ? [params.path]
              : [];
            for (const p of paths) {
              const full = safeResolve(p);
              if (fs.existsSync(full)) {
                fs.unlinkSync(full);
              }
            }
            sendJson(res, 200, { deleted: true });
            return;
          }

          default:
            sendJson(res, 200, {});
        }
      } catch (err) {
        sendJson(res, 500, { error: String(err) });
      }
    });
    return;
  }

  sendJson(res, 404, { error: 'Not found' });
});

server.listen(PORT, () => {
  console.log(`SIRAJ Decap CMS Local Proxy Server listening at http://localhost:${PORT}/api/v1`);
});
