import fs from 'node:fs';
import path from 'node:path';
import { isLessonAllowedInPublicBuild, validateSafeContent } from '../src/lib/content-guard';

const LESSONS_DIR = path.resolve(process.cwd(), 'src/content/lessons');
const COURSES_DIR = path.resolve(process.cwd(), 'src/content/courses');
const ADMIN_DIR = path.resolve(process.cwd(), 'public/admin');
const DIST_LEARN_DIR = path.resolve(process.cwd(), 'dist/learn');
const DIST_ADMIN_DIR = path.resolve(process.cwd(), 'dist/admin');

function validateDecapCmsConfig() {
  const adminIndexPath = path.join(ADMIN_DIR, 'index.html');
  const adminConfigPath = path.join(ADMIN_DIR, 'config.yml');

  if (!fs.existsSync(adminIndexPath)) {
    throw new Error('Missing Decap CMS entry file: public/admin/index.html');
  }
  if (!fs.existsSync(adminConfigPath)) {
    throw new Error('Missing Decap CMS config file: public/admin/config.yml');
  }

  const indexHtml = fs.readFileSync(adminIndexPath, 'utf-8');
  const configYml = fs.readFileSync(adminConfigPath, 'utf-8');

  if (!indexHtml.includes('decap-cms')) {
    throw new Error('public/admin/index.html must load Decap CMS.');
  }

  // Enforce GitLab OAuth PKCE & Editorial Workflow
  if (!configYml.includes('name: gitlab')) {
    throw new Error('Decap CMS config.yml must use backend name: gitlab');
  }
  if (!configYml.includes('auth_type: pkce')) {
    throw new Error('Decap CMS config.yml must enforce auth_type: pkce');
  }
  if (!configYml.includes('publish_mode: editorial_workflow')) {
    throw new Error('Decap CMS config.yml must enforce publish_mode: editorial_workflow');
  }

  // Security check: Never expose client_secret or private GitLab tokens
  if (/client_secret|glpat-[a-zA-Z0-9_-]+|private_token/i.test(configYml + indexHtml)) {
    throw new Error(
      'SECURITY VIOLATION: OAuth client_secret or private token found in public/admin!'
    );
  }

  console.log('✓ Verified Decap CMS configuration (/admin/) with GitLab OAuth PKCE & editorial_workflow.');
}

function validateLessonsAndCoursesContent() {
  if (!fs.existsSync(LESSONS_DIR)) {
    throw new Error(`Lessons directory not found: ${LESSONS_DIR}`);
  }

  const lessonFiles = fs
    .readdirSync(LESSONS_DIR)
    .filter((f: string) => f.endsWith('.mdx') || f.endsWith('.md'));
  if (lessonFiles.length === 0) {
    throw new Error('No lesson files found in src/content/lessons');
  }

  // Ensure the required MVP lesson exists
  if (!lessonFiles.includes('maliki-wudu-obligations.mdx')) {
    throw new Error('Required MVP lesson maliki-wudu-obligations.mdx is missing!');
  }

  for (const file of lessonFiles) {
    const raw = fs.readFileSync(path.join(LESSONS_DIR, file), 'utf-8');
    const safety = validateSafeContent(raw);
    if (!safety.safe) {
      throw new Error(`Content sanitization failed in ${file}: ${safety.reason}`);
    }
  }

  const mvpRaw = fs.readFileSync(path.join(LESSONS_DIR, 'maliki-wudu-obligations.mdx'), 'utf-8');
  if (!mvpRaw.includes('فرائض الوضوء السبعة في المذهب المالكي')) {
    throw new Error('MVP lesson is missing the required Arabic title.');
  }
  if (!mvpRaw.includes('مختصر الأخضري')) {
    throw new Error('MVP lesson is missing the primary Maliki reference (مختصر الأخضري).');
  }
  if (!mvpRaw.includes('reviewStatus: "draft"')) {
    throw new Error('MVP lesson must retain its scientific-review status (reviewStatus: "draft").');
  }

  // Validate structured Markdown courses in src/content/courses
  const courseFiles = fs
    .readdirSync(COURSES_DIR)
    .filter((f: string) => f.endsWith('.md') || f.endsWith('.mdx'));
  if (courseFiles.length < 4) {
    throw new Error('Expected at least 4 structured Markdown course files in src/content/courses.');
  }
  for (const file of courseFiles) {
    const raw = fs.readFileSync(path.join(COURSES_DIR, file), 'utf-8');
    const safety = validateSafeContent(raw);
    if (!safety.safe) {
      throw new Error(`Course content sanitization failed in ${file}: ${safety.reason}`);
    }
  }

  // If dist/ exists, verify that unapproved draft lessons were NOT built into dist/learn/
  // and that dist/admin/ exists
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

  if (fs.existsSync(DIST_ADMIN_DIR)) {
    const adminFiles = fs.readdirSync(DIST_ADMIN_DIR);
    if (!adminFiles.includes('index.html') || !adminFiles.includes('config.yml')) {
      throw new Error('dist/admin is missing index.html or config.yml!');
    }
    console.log('✓ Verified dist/admin output: Decap CMS files built properly.');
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

  console.log(
    `✓ Content validation passed for ${lessonFiles.length} lessons and ${courseFiles.length} courses.`
  );
}

validateDecapCmsConfig();
validateLessonsAndCoursesContent();
