import fs from 'node:fs';
import path from 'node:path';
import { isLessonAllowedInPublicBuild } from '../src/lib/content-guard';

const LESSONS_DIR = path.resolve(process.cwd(), 'src/content/lessons');
const DIST_LEARN_DIR = path.resolve(process.cwd(), 'dist/learn');

function validateLessonsContent() {
  if (!fs.existsSync(LESSONS_DIR)) {
    throw new Error(`Lessons directory not found: ${LESSONS_DIR}`);
  }

  const files = fs
    .readdirSync(LESSONS_DIR)
    .filter((f: string) => f.endsWith('.mdx') || f.endsWith('.md'));
  if (files.length === 0) {
    throw new Error('No lesson files found in src/content/lessons');
  }

  // Ensure the required MVP lesson exists
  if (!files.includes('maliki-wudu-obligations.mdx')) {
    throw new Error('Required MVP lesson maliki-wudu-obligations.mdx is missing!');
  }

  const mvpRaw = fs.readFileSync(path.join(LESSONS_DIR, 'maliki-wudu-obligations.mdx'), 'utf-8');
  if (!mvpRaw.includes('فرائض الوضوء السبعة في المذهب المالكي')) {
    throw new Error('MVP lesson is missing the required Arabic title.');
  }
  if (!mvpRaw.includes('مختصر الأخضري')) {
    throw new Error('MVP lesson is missing the primary Maliki reference (مختصر الأخضري).');
  }

  // If dist/ exists, verify that unapproved draft lessons were NOT built into dist/learn/
  if (fs.existsSync(DIST_LEARN_DIR)) {
    const builtSlugs = fs.readdirSync(DIST_LEARN_DIR);
    if (!builtSlugs.includes('maliki-wudu-obligations')) {
      throw new Error('dist/learn/maliki-wudu-obligations was not generated in build output!');
    }
    if (builtSlugs.includes('unpublished-draft-sample')) {
      throw new Error(
        'Security/Content Guard Failure: unapproved draft lesson unpublished-draft-sample was leaked into dist/learn!'
      );
    }
    console.log('✓ Verified dist/learn output: MVP lesson present and unapproved drafts excluded.');
  }

  // Verify content guard logic directly
  const blockedDraft = isLessonAllowedInPublicBuild({
    id: 'unpublished-draft-sample',
    reviewStatus: 'draft',
    published: false,
    isPreviewDemo: false,
    sources: [{ title: 'مختصر الأخضري' }],
  });

  if (blockedDraft !== false) {
    throw new Error('Content guard failed to block an unapproved draft lesson.');
  }

  console.log(`✓ Content validation passed for ${files.length} lesson files.`);
}

validateLessonsContent();
