import fs from 'node:fs';
import path from 'node:path';
import matter from 'gray-matter';

const LESSONS_DIR = path.resolve(process.cwd(), 'src/content/lessons');
const CATALOG_PATH = path.resolve(process.cwd(), 'src/content/courses/catalog.json');
const VIDEOS_DIR = path.resolve(process.cwd(), 'public/videos');
const AUDIO_DIR = path.resolve(process.cwd(), 'public/audio');

function readRequestBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    req.on('data', (chunk) => chunks.push(chunk));
    req.on('end', () => {
      try {
        const raw = Buffer.concat(chunks).toString('utf-8');
        resolve(raw ? JSON.parse(raw) : {});
      } catch (err) {
        reject(err);
      }
    });
    req.on('error', reject);
  });
}

function sendJson(res, statusCode, payload) {
  res.statusCode = statusCode;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.end(JSON.stringify(payload));
}

function readAllLessonsFromDisk() {
  if (!fs.existsSync(LESSONS_DIR)) return [];
  const files = fs
    .readdirSync(LESSONS_DIR)
    .filter((f) => f.endsWith('.mdx') || f.endsWith('.md'));

  return files.map((filename) => {
    const fullPath = path.join(LESSONS_DIR, filename);
    const raw = fs.readFileSync(fullPath, 'utf-8');
    const parsed = matter(raw);
    return {
      filename,
      slug: parsed.data.id || filename.replace(/\.mdx?$/, ''),
      data: parsed.data,
      body: parsed.content.trim(),
    };
  });
}

function readCatalogFromDisk() {
  if (!fs.existsSync(CATALOG_PATH)) return [];
  return JSON.parse(fs.readFileSync(CATALOG_PATH, 'utf-8'));
}

function syncLessonToCatalog(lessonData) {
  const catalog = readCatalogFromDisk();
  const categorySlug = lessonData.categorySlug || 'quran-tafsir';
  const course = catalog.find((c) => c.slug === categorySlug);
  if (!course) return;

  let catalogStatus = 'coming_soon';
  if (lessonData.reviewStatus === 'approved' && lessonData.published) {
    catalogStatus = 'available';
  } else if (lessonData.isPreviewDemo) {
    catalogStatus = 'preview';
  }

  const existingIdx = course.lessons.findIndex(
    (l) => l.id === lessonData.id || l.slug === lessonData.id
  );

  const itemPayload = {
    id: lessonData.id,
    slug: catalogStatus !== 'coming_soon' ? lessonData.id : undefined,
    titleAr: lessonData.titleAr,
    summary: lessonData.description,
    durationMinutes: Number(lessonData.durationMinutes) || 5,
    status: catalogStatus,
    module: lessonData.module || 'وحدة تعليمية',
  };

  if (existingIdx >= 0) {
    course.lessons[existingIdx] = itemPayload;
  } else {
    course.lessons.unshift(itemPayload);
  }

  // Also remove from other courses if category was changed
  for (const otherCourse of catalog) {
    if (otherCourse.slug !== categorySlug) {
      otherCourse.lessons = otherCourse.lessons.filter(
        (l) => l.id !== lessonData.id && l.slug !== lessonData.id
      );
    }
  }

  fs.writeFileSync(CATALOG_PATH, JSON.stringify(catalog, null, 2) + '\n', 'utf-8');
}

function removeLessonFromCatalog(slug) {
  const catalog = readCatalogFromDisk();
  for (const course of catalog) {
    course.lessons = course.lessons.filter((l) => l.id !== slug && l.slug !== slug);
  }
  fs.writeFileSync(CATALOG_PATH, JSON.stringify(catalog, null, 2) + '\n', 'utf-8');
}

export function omarSchoolAdminPlugin() {
  return {
    name: 'omar-school-local-admin-api',
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        if (!req.url || !req.url.startsWith('/api/admin/')) {
          return next();
        }

        const urlObj = new URL(req.url, 'http://localhost');
        const pathname = urlObj.pathname;

        try {
          // 1. GET /api/admin/lessons
          if (req.method === 'GET' && pathname === '/api/admin/lessons') {
            const lessons = readAllLessonsFromDisk();
            const catalog = readCatalogFromDisk();
            return sendJson(res, 200, { ok: true, lessons, catalog });
          }

          // 2. POST /api/admin/lessons (Create or Update Lesson)
          if (req.method === 'POST' && pathname === '/api/admin/lessons') {
            const body = await readRequestBody(req);
            const { data, content, originalSlug } = body;
            if (!data || !data.id || !data.titleAr) {
              return sendJson(res, 400, {
                ok: false,
                error: 'يرجى إدخال معرّف الدرس (Slug) وعنوان الدرس بالعربية.',
              });
            }

            const cleanId = String(data.id)
              .toLowerCase()
              .replace(/[^a-z0-9-_]/g, '-')
              .replace(/-+/g, '-')
              .replace(/^-|-$/g, '');

            data.id = cleanId;

            // Preserve existing obligationsSummary / keyConcepts if editing an existing file and not overridden
            const targetPath = path.join(LESSONS_DIR, `${cleanId}.mdx`);
            if (fs.existsSync(targetPath)) {
              const existingParsed = matter(fs.readFileSync(targetPath, 'utf-8'));
              if (!data.obligationsSummary && existingParsed.data.obligationsSummary) {
                data.obligationsSummary = existingParsed.data.obligationsSummary;
              }
              if (!data.keyConcepts && existingParsed.data.keyConcepts) {
                data.keyConcepts = existingParsed.data.keyConcepts;
              }
            }

            // If slug was renamed, remove old file
            if (originalSlug && originalSlug !== cleanId) {
              const oldPath = path.join(LESSONS_DIR, `${originalSlug}.mdx`);
              if (fs.existsSync(oldPath)) {
                fs.unlinkSync(oldPath);
              }
              removeLessonFromCatalog(originalSlug);
            }

            const mdxContent = matter.stringify(`\n${String(content || '').trim()}\n`, data);
            fs.writeFileSync(targetPath, mdxContent, 'utf-8');
            syncLessonToCatalog(data);

            return sendJson(res, 200, {
              ok: true,
              slug: cleanId,
              message: `تم حفظ الدرس «${data.titleAr}» بنجاح في الموقع.`,
            });
          }

          // 3. POST /api/admin/lessons/toggle-status
          if (req.method === 'POST' && pathname === '/api/admin/lessons/toggle-status') {
            const { slug, mode, reviewerName } = await readRequestBody(req);
            const targetPath = path.join(LESSONS_DIR, `${slug}.mdx`);
            if (!fs.existsSync(targetPath)) {
              return sendJson(res, 404, { ok: false, error: 'ملف الدرس غير موجود.' });
            }

            const parsed = matter(fs.readFileSync(targetPath, 'utf-8'));
            if (mode === 'approved') {
              parsed.data.reviewStatus = 'approved';
              parsed.data.published = true;
              parsed.data.isPreviewDemo = false;
              parsed.data.reviewerName =
                reviewerName || parsed.data.reviewerName || 'اللجنة العلمية بمدرسة عمر بن الخطاب ببسكرة';
              parsed.data.reviewedAt = new Date().toISOString().slice(0, 10);
            } else if (mode === 'preview') {
              parsed.data.reviewStatus = 'draft';
              parsed.data.published = false;
              parsed.data.isPreviewDemo = true;
              parsed.data.reviewNotice =
                parsed.data.reviewNotice ||
                'هذا الدرس في مرحلة التجربة وينتظر المراجعة العلمية قبل النشر الرسمي.';
            } else {
              parsed.data.reviewStatus = 'draft';
              parsed.data.published = false;
              parsed.data.isPreviewDemo = false;
            }

            const mdxContent = matter.stringify(parsed.content, parsed.data);
            fs.writeFileSync(targetPath, mdxContent, 'utf-8');
            syncLessonToCatalog(parsed.data);

            return sendJson(res, 200, {
              ok: true,
              message: 'تم تحديث حالة نشر الدرس بنجاح.',
            });
          }

          // 4. DELETE /api/admin/lessons?slug=...
          if (req.method === 'DELETE' && pathname === '/api/admin/lessons') {
            const slug = urlObj.searchParams.get('slug');
            if (!slug) {
              return sendJson(res, 400, { ok: false, error: 'معرّف الدرس مطلوب.' });
            }
            if (slug === 'maliki-wudu-obligations') {
              return sendJson(res, 400, {
                ok: false,
                error: 'الدرس الأساسي الأوّل (فرائض الوضوء السبعة) محمي من الحذف، يمكنك تعديله.',
              });
            }

            const targetPath = path.join(LESSONS_DIR, `${slug}.mdx`);
            if (fs.existsSync(targetPath)) {
              fs.unlinkSync(targetPath);
            }
            removeLessonFromCatalog(slug);

            return sendJson(res, 200, {
              ok: true,
              message: 'تم حذف الدرس بنجاح.',
            });
          }

          // 5. POST /api/admin/upload (Upload Video or Audio file directly into public/videos or public/audio)
          if (req.method === 'POST' && pathname === '/api/admin/upload') {
            const { filename, mediaType, base64Data } = await readRequestBody(req);
            if (!filename || !base64Data) {
              return sendJson(res, 400, { ok: false, error: 'بيانات الملف غير مكتملة.' });
            }

            const safeName = filename
              .replace(/[^a-zA-Z0-9._-]/g, '-')
              .replace(/-+/g, '-');
            const isAudio = mediaType === 'audio';
            const targetDir = isAudio ? AUDIO_DIR : VIDEOS_DIR;
            if (!fs.existsSync(targetDir)) {
              fs.mkdirSync(targetDir, { recursive: true });
            }

            const buffer = Buffer.from(base64Data, 'base64');
            const destPath = path.join(targetDir, safeName);
            fs.writeFileSync(destPath, buffer);

            const publicUrl = isAudio ? `/audio/${safeName}` : `/videos/${safeName}`;
            return sendJson(res, 200, {
              ok: true,
              url: publicUrl,
              message: `تم رفع الملف إلى ${publicUrl} بنجاح.`,
            });
          }

          return sendJson(res, 404, { ok: false, error: 'مسار غير معروف.' });
        } catch (err) {
          return sendJson(res, 500, {
            ok: false,
            error: err instanceof Error ? err.message : 'حدث خطأ داخلي في الخادم المحلي.',
          });
        }
      });
    },
  };
}
