import React, { useState, useEffect } from 'react';
import {
  LayoutDashboard,
  PlusCircle,
  Edit3,
  Trash2,
  ExternalLink,
  CheckCircle2,
  Eye,
  EyeOff,
  Video,
  Volume2,
  BookOpen,
  HelpCircle,
  Plus,
  Save,
  Upload,
  Search,
  Sparkles,
  Library,
  RefreshCw,
  AlertCircle,
  ShieldCheck,
  Users,
  Lock,
  Award,
  Clock,
  MessageSquare,
  Menu,
  X,
  LogOut,
  Home,
} from 'lucide-react';
import type { CourseCategory, LessonSource, QuizQuestion } from '@/types';
import { COURSES_CATALOG } from '@/content/courses/catalog';
import { extractYouTubeId } from '@/lib/content-guard';
import AdminMessagesPanel from './AdminMessagesPanel';
import {
  getSupabaseCredentials,
  getCurrentUserProfile,
  loginWithLocalDemoRole,
  signOutUser,
  getRoleLabelAr,
  fetchLessonsFromSupabase,
  upsertLessonToSupabaseCloud,
  toggleLessonStatusInSupabase,
  deleteLessonFromSupabase,
  uploadMediaToSupabaseStorage,
  fetchAllStudentsWithProgress,
  fetchAllReclamations,
  updateUserRoleInSupabase,
  type AuthUserProfile,
  type ReclamationItem,
  type StudentProgressRecord,
  type UserRole,
} from '@/lib/supabase';

interface AdminLessonItem {
  filename: string;
  slug: string;
  data: {
    id: string;
    titleAr: string;
    category: string;
    categorySlug: string;
    module: string;
    madhhab?: 'maliki';
    difficulty: 'مبتدئ' | 'متوسط' | 'متقدم';
    description: string;
    durationMinutes: number;
    objectives: string[];
    keywords: string[];
    reviewStatus: 'draft' | 'in_review' | 'approved';
    reviewNotice?: string;
    reviewerName?: string;
    reviewedAt?: string;
    published: boolean;
    isPreviewDemo?: boolean;
    videoId?: string;
    videoUrl?: string;
    audioUrl?: string;
    tunisianExplanation?: {
      title: string;
      content: string;
      disclaimer: string;
    };
    sources: LessonSource[];
    quiz: QuizQuestion[];
  };
  body: string;
}

const CATEGORY_MAP: Record<string, string> = {
  'quran-tafsir': 'القرآن الكريم وتفسيره',
  'maliki-fiqh': 'الفقه المالكي',
  seerah: 'السيرة النبوية',
  'akhlaq-tazkiyah': 'الأخلاق والتزكية',
};

export default function AdminDashboardClient() {
  const [activeView, setActiveView] = useState<'overview' | 'users' | 'messages' | 'list' | 'editor'>('overview');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [authUser, setAuthUser] = useState<AuthUserProfile | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);
  const [usersList, setUsersList] = useState<StudentProgressRecord[]>([]);
  const [reclamations, setReclamations] = useState<ReclamationItem[]>([]);
  const [studentSearch, setStudentSearch] = useState('');
  const [studentRoleFilter, setStudentRoleFilter] = useState<'all' | UserRole>('all');
  const [lessons, setLessons] = useState<AdminLessonItem[]>([]);
  const [catalog, setCatalog] = useState<CourseCategory[]>(COURSES_CATALOG);
  const [isSupabaseMode, setIsSupabaseMode] = useState<boolean>(false);
  const [loading, setLoading] = useState<boolean>(true);
  const [saving, setSaving] = useState<boolean>(false);
  const [uploadingMedia, setUploadingMedia] = useState<'video' | 'audio' | null>(null);
  const [statusBanner, setStatusBanner] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  // Filter states in List View
  const [searchQuery, setSearchQuery] = useState('');
  const [filterCategory, setFilterCategory] = useState('all');

  // Editor states
  const [editingOriginalSlug, setEditingOriginalSlug] = useState<string | null>(null);
  const [slug, setSlug] = useState('tajweed-qalun-intro');
  const [titleAr, setTitleAr] = useState('مدخل إلى أحكام الترتيل برواية قالون عن نافع');
  const [categorySlug, setCategorySlug] = useState('quran-tafsir');
  const [moduleName, setModuleName] = useState('الترتيل والتجويد');
  const [difficulty, setDifficulty] = useState<'مبتدئ' | 'متوسط' | 'متقدم'>('مبتدئ');
  const [durationMinutes, setDurationMinutes] = useState<number>(6);
  const [description, setDescription] = useState(
    'درس تمهيدي لطلبة مدرسة عمر بن الخطاب ببسكرة حول أصول رواية الإمام قالون عن نافع المدني وأهميتها في ترتيل القرآن الكريم.'
  );
  const [objectivesText, setObjectivesText] = useState(
    'التعرّف على الإمام قالون وإمامه نافع المدني.\nمعرفة أبرز الأصول المميزة لرواية قالون في التلاوة.\nتطبيق آداب الترتيل والتدبّر عند قراءة القرآن الكريم.'
  );
  const [keywordsText, setKeywordsText] = useState('قالون، الترتيل، التجويد، القرآن الكريم');
  const [videoInput, setVideoInput] = useState('');
  const [audioInput, setAudioInput] = useState('');
  const [lessonBody, setLessonBody] = useState(
    `## مقدمة الدرس\n\nفي هذا الدرس نتعرّف في **مدرسة عمر بن الخطاب لتعليم القرآن الكريم وترتيله ببسكرة** على المبادئ الأساسية لترتيل كتاب الله عزّ وجلّ وفق رواية الإمام قالون عن نافع المدني.\n\n---\n\n## المحور الأول: فضل ترتيل القرآن الكريم\n\nأمر الله سبحانه وتعالى بترتيل القرآن الكريم فقال جلّ شأنه: (وَرَتِّلِ الْقُرْآنَ تَرْتِيلًا)، والترتيل يعين القارئ على التدبّر وإعطاء كلّ حرف حقّه ومستحقّه.`
  );
  const [tunisianContent, setTunisianContent] = useState(
    'في مدرسة عمر بن الخطاب ببسكرة نتعلّمو كيفاش نقراو القرآن الكريم قراءة صحيحة برواية قالون اللي نقراو بيها في تونس، بشويّة بشويّة وبأسلوب ساهل للمبتدئين.'
  );
  const [publishMode, setPublishMode] = useState<'approved' | 'preview' | 'draft'>('preview');
  const [reviewerName, setReviewerName] = useState(
    'اللجنة العلمية بمدرسة عمر بن الخطاب ببسكرة'
  );
  const [sources, setSources] = useState<LessonSource[]>([
    {
      title: 'مقررات مدرسة عمر بن الخطاب لتعليم القرآن الكريم وترتيله — بسكرة',
      author: 'اللجنة العلمية بالمدرسة',
      url: '',
      reference: 'قسم الترتيل والتجويد برواية قالون',
    },
  ]);
  const [quizList, setQuizList] = useState<QuizQuestion[]>([
    {
      id: 'q1',
      question: 'ما هي الرواية المعتمدة لتلاوة القرآن الكريم في تونس ومدرسة عمر بن الخطاب ببسكرة؟',
      options: [
        'رواية قالون عن نافع المدني',
        'رواية البزي عن ابن كثير',
        'رواية الدوري عن الكسائي',
      ],
      correctAnswer: 'رواية قالون عن نافع المدني',
      explanation: 'رواية قالون عن نافع المدني هي الرواية المشهورة والمعتمدة في تونس.',
    },
  ]);

  const fetchAdminData = async () => {
    setLoading(true);
    try {
      const { isConfigured } = getSupabaseCredentials();
      setIsSupabaseMode(isConfigured);

      let profile: AuthUserProfile | null;
      try {
        profile = await getCurrentUserProfile();
        setAuthError(null);
      } catch (err) {
        setAuthUser(null);
        setAuthError(err instanceof Error ? err.message : 'تعذّر تحميل صلاحيات حسابك.');
        return;
      }
      setAuthUser(profile);
      if (isConfigured && (!profile || profile.role === 'student')) return;
      const [allStudents, allReclamations] = await Promise.all([
        fetchAllStudentsWithProgress(),
        fetchAllReclamations(),
      ]);
      setUsersList(allStudents);
      setReclamations(allReclamations);

      if (isConfigured) {
        const cloudLessons = await fetchLessonsFromSupabase();
        const mapped: AdminLessonItem[] = cloudLessons.map((l) => ({
          filename: `${l.slug} (Supabase Cloud)`,
          slug: l.slug,
          data: {
            id: l.id,
            titleAr: l.titleAr,
            category: l.category,
            categorySlug: l.categorySlug,
            module: l.module,
            madhhab: l.madhhab,
            difficulty: l.difficulty,
            description: l.description,
            durationMinutes: l.durationMinutes,
            objectives: l.objectives,
            keywords: l.keywords,
            reviewStatus: l.reviewStatus,
            reviewNotice: l.reviewNotice,
            reviewerName: l.reviewerName,
            reviewedAt: l.reviewedAt,
            published: l.published,
            isPreviewDemo: l.isPreviewDemo,
            videoId: l.videoId,
            videoUrl: l.videoUrl,
            audioUrl: l.audioUrl,
            tunisianExplanation: l.tunisianExplanation,
            sources: l.sources,
            quiz: l.quiz,
          },
          body: l.bodyMarkdown,
        }));
        setLessons(mapped);
        setCatalog(COURSES_CATALOG);
      } else {
        const res = await fetch('/api/admin/lessons');
        if (res.ok) {
          const json = await res.json();
          if (json.ok) {
            setLessons(json.lessons || []);
            setCatalog(json.catalog || COURSES_CATALOG);
          }
        }
      }
    } catch {
      setCatalog(COURSES_CATALOG);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAdminData();
    window.addEventListener('omar:auth-updated', fetchAdminData);
    window.addEventListener('focus', fetchAdminData);
    window.addEventListener('storage', fetchAdminData);
    return () => {
      window.removeEventListener('omar:auth-updated', fetchAdminData);
      window.removeEventListener('focus', fetchAdminData);
      window.removeEventListener('storage', fetchAdminData);
    };
  }, []);

  const resetEditorForNewLesson = (prefill?: {
    id?: string;
    titleAr?: string;
    categorySlug?: string;
    module?: string;
    summary?: string;
    durationMinutes?: number;
  }) => {
    setEditingOriginalSlug(null);
    setSlug(prefill?.id || 'new-school-lesson');
    setTitleAr(prefill?.titleAr || 'عنوان الدرس الجديد');
    setCategorySlug(prefill?.categorySlug || 'quran-tafsir');
    setModuleName(prefill?.module || 'الوحدة الأولى');
    setDifficulty('مبتدئ');
    setDurationMinutes(prefill?.durationMinutes || 6);
    setDescription(
      prefill?.summary || 'وصف مختصر للدرس وأهم المحاور التي سيتعلّمها الطالب.'
    );
    setObjectivesText(
      `فهم المحاور الأساسية لدرس ${prefill?.titleAr || 'الدرس الجديد'}.\nتطبيق الأحكام العملية والإجابة عن اختبار الفهم.`
    );
    setKeywordsText(`${prefill?.titleAr || 'درس'}، مدرسة عمر بن الخطاب ببسكرة`);
    setVideoInput('');
    setAudioInput('');
    setLessonBody(
      `## مقدمة الدرس\n\nاكتب هنا شرح الدرس المفصّل لطلبة **مدرسة عمر بن الخطاب لتعليم القرآن الكريم وترتيله ببسكرة**.\n\n---\n\n## العناصر الأساسية\n\n### 1. العنصر الأول\nشرح العنصر الأول بعبارة واضحة وميسّرة.\n\n### 2. العنصر الثاني\nشرح العنصر الثاني مع الأمثلة التطبيقية.`
    );
    setTunisianContent('تلخيص مبسّط بالدارجة التونسية لتقريب المعنى للمبتدئين.');
    setPublishMode('preview');
    setReviewerName('اللجنة العلمية بمدرسة عمر بن الخطاب ببسكرة');
    setSources([
      {
        title: 'مقررات مدرسة عمر بن الخطاب لتعليم القرآن الكريم وترتيله — بسكرة',
        author: 'اللجنة العلمية بالمدرسة',
        url: '',
        reference: '',
      },
    ]);
    setQuizList([
      {
        id: 'q1',
        question: 'سؤال مراجعة حول موضوع الدرس؟',
        options: ['الخيار الصحيح', 'الخيار الثاني', 'الخيار الثالث'],
        correctAnswer: 'الخيار الصحيح',
        explanation: 'توضيح سبب صحة الإجابة من متن الدرس.',
      },
    ]);
    setActiveView('editor');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleEditExistingLesson = (item: AdminLessonItem) => {
    const d = item.data;
    setEditingOriginalSlug(item.slug);
    setSlug(d.id || item.slug);
    setTitleAr(d.titleAr || '');
    setCategorySlug(d.categorySlug || 'maliki-fiqh');
    setModuleName(d.module || '');
    setDifficulty(d.difficulty || 'مبتدئ');
    setDurationMinutes(Number(d.durationMinutes) || 5);
    setDescription(d.description || '');
    setObjectivesText((d.objectives || []).join('\n'));
    setKeywordsText((d.keywords || []).join('، '));
    setVideoInput(d.videoUrl || d.videoId || '');
    setAudioInput(d.audioUrl || '');
    setLessonBody(item.body || '');
    setTunisianContent(d.tunisianExplanation?.content || '');

    if (d.reviewStatus === 'approved' && d.published) {
      setPublishMode('approved');
    } else if (d.isPreviewDemo) {
      setPublishMode('preview');
    } else {
      setPublishMode('draft');
    }

    setReviewerName(d.reviewerName || 'اللجنة العلمية بمدرسة عمر بن الخطاب ببسكرة');
    setSources(
      d.sources && d.sources.length > 0
        ? d.sources
        : [{ title: 'مختصر الأخضري', author: '', url: '', reference: '' }]
    );
    setQuizList(
      d.quiz && d.quiz.length > 0
        ? d.quiz
        : [
            {
              id: 'q1',
              question: 'سؤال 1',
              options: ['خيار 1', 'خيار 2'],
              correctAnswer: 'خيار 1',
              explanation: '',
            },
          ]
    );
    setActiveView('editor');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const buildLessonDataPayload = () => {
    const cleanId =
      slug
        .toLowerCase()
        .replace(/[^a-z0-9-_]/g, '-')
        .replace(/-+/g, '-')
        .replace(/^-|-$/g, '') || 'new-lesson';

    const trimmedVideo = videoInput.trim();
    const extractedYtId = extractYouTubeId(trimmedVideo);

    const objectives = objectivesText
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean);

    const keywords = keywordsText
      .split(/[،,]/)
      .map((s) => s.trim())
      .filter(Boolean);

    const data: Record<string, unknown> = {
      id: cleanId,
      titleAr: titleAr.trim(),
      category: CATEGORY_MAP[categorySlug] || 'القرآن الكريم وتفسيره',
      categorySlug,
      module: moduleName.trim() || 'وحدة تعليمية',
      ...(categorySlug === 'maliki-fiqh' ? { madhhab: 'maliki' } : {}),
      difficulty,
      description: description.trim(),
      durationMinutes: Number(durationMinutes) || 5,
      objectives: objectives.length > 0 ? objectives : [`دراسة ${titleAr.trim()}`],
      keywords: keywords.length > 0 ? keywords : [titleAr.trim()],
      reviewStatus: publishMode === 'approved' ? 'approved' : 'draft',
      reviewNotice:
        publishMode === 'approved'
          ? undefined
          : 'هذا الدرس في مرحلة التجربة وينتظر المراجعة العلمية قبل النشر الرسمي.',
      ...(publishMode === 'approved'
        ? {
            reviewerName: reviewerName.trim() || 'اللجنة العلمية بمدرسة عمر بن الخطاب ببسكرة',
            reviewedAt: new Date().toISOString().slice(0, 10),
          }
        : {}),
      published: publishMode === 'approved',
      isPreviewDemo: publishMode === 'preview',
      ...(trimmedVideo
        ? extractedYtId
          ? { videoId: extractedYtId }
          : { videoUrl: trimmedVideo }
        : {}),
      ...(audioInput.trim() ? { audioUrl: audioInput.trim() } : {}),
      ...(tunisianContent.trim()
        ? {
            tunisianExplanation: {
              title: 'نفهموها بالتونسي',
              content: tunisianContent.trim(),
              disclaimer:
                'هذا تلخيص تعليمي مبسّط بالدارجة التونسية لتقريب المعنى، ولا يغني عن التفصيل العلمي المعتمد.',
            },
          }
        : {}),
      sources: sources.filter((s) => s.title.trim().length > 0),
      quiz: quizList.map((q, idx) => ({
        id: `q${idx + 1}`,
        question: q.question,
        options: q.options.filter((o) => o.trim().length > 0),
        correctAnswer: q.correctAnswer,
        explanation: q.explanation,
      })),
    };

    return { cleanId, data };
  };

  const handleSaveLessonToSite = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setStatusBanner(null);

    try {
      const { cleanId, data } = buildLessonDataPayload();

      // Enforce Teacher role restriction: teachers cannot publish as officially 'approved'
      if (authUser?.role === 'teacher' && data.reviewStatus === 'approved') {
        data.reviewStatus = 'draft';
        data.published = false;
        data.isPreviewDemo = true;
      }

      if (isSupabaseMode) {
        const cloudRes = await upsertLessonToSupabaseCloud(data, lessonBody);
        if (!cloudRes.synced) {
          throw new Error(cloudRes.error || 'تعذّر حفظ الدرس في قاعدة بيانات Supabase.');
        }

        // Optionally also mirror to local dev server if running locally
        fetch('/api/admin/lessons', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            originalSlug: editingOriginalSlug,
            data,
            content: lessonBody,
          }),
        }).catch(() => {});

        await fetchAdminData();
        setEditingOriginalSlug(cleanId);
        setSlug(cleanId);
        setStatusBanner({
          type: 'success',
          text: `تم حفظ الدرس «${data.titleAr}» مباشرة في قاعدة بيانات Supabase! يمكنك معاينته على /learn/view?slug=${cleanId}`,
        });
      } else {
        const res = await fetch('/api/admin/lessons', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            originalSlug: editingOriginalSlug,
            data,
            content: lessonBody,
          }),
        });

        const json = await res.json();
        if (!res.ok || !json.ok) {
          throw new Error(json.error || 'تعذّر حفظ الدرس.');
        }

        await fetchAdminData();
        setEditingOriginalSlug(cleanId);
        setSlug(cleanId);
        setStatusBanner({
          type: 'success',
          text: `${json.message} — يمكنك معاينته الآن على الرابط /learn/${cleanId}`,
        });
      }
    } catch (err) {
      setStatusBanner({
        type: 'error',
        text: err instanceof Error ? err.message : 'حدث خطأ أثناء حفظ الدرس.',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleQuickToggleStatus = async (
    targetSlug: string,
    mode: 'approved' | 'preview' | 'draft'
  ) => {
    try {
      if (isSupabaseMode) {
        const result = await toggleLessonStatusInSupabase(targetSlug, mode, authUser?.fullName);
        if (!result.ok) {
          throw new Error(result.error || 'تعذّر تحديث حالة الدرس في Supabase.');
        }
        await fetchAdminData();
        setStatusBanner({
          type: 'success',
          text: 'تم تحديث حالة نشر الدرس في قاعدة بيانات Supabase بنجاح.',
        });
        return;
      }

      const res = await fetch('/api/admin/lessons/toggle-status', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ slug: targetSlug, mode }),
      });
      const json = await res.json();
      if (json.ok) {
        await fetchAdminData();
        setStatusBanner({
          type: 'success',
          text: json.message,
        });
      }
    } catch (err) {
      setStatusBanner({
        type: 'error',
        text: err instanceof Error ? err.message : 'تعذّر تحديث حالة الدرس.',
      });
    }
  };

  const handleDeleteLesson = async (targetSlug: string, title: string) => {
    if (
      !window.confirm(`هل أنت متأكد من حذف الدرس «${title}» نهائياً من الموقع؟`)
    ) {
      return;
    }

    try {
      if (isSupabaseMode) {
        const result = await deleteLessonFromSupabase(targetSlug);
        if (!result.ok) {
          throw new Error(result.error || 'تعذّر حذف الدرس من Supabase.');
        }
        await fetchAdminData();
        setStatusBanner({ type: 'success', text: `تم حذف الدرس «${title}» من Supabase بنجاح.` });
        return;
      }

      const res = await fetch(`/api/admin/lessons?slug=${encodeURIComponent(targetSlug)}`, {
        method: 'DELETE',
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        throw new Error(json.error || 'تعذّر حذف الدرس.');
      }
      await fetchAdminData();
      setStatusBanner({ type: 'success', text: json.message });
    } catch (err) {
      setStatusBanner({
        type: 'error',
        text: err instanceof Error ? err.message : 'تعذّر حذف الدرس.',
      });
    }
  };

  const handleDirectMediaUpload = async (
    e: React.ChangeEvent<HTMLInputElement>,
    mediaType: 'video' | 'audio'
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploadingMedia(mediaType);
    if (isSupabaseMode) {
      try {
        const result = await uploadMediaToSupabaseStorage(file, mediaType);
        if (!result.ok || !result.url) {
          throw new Error(result.error || 'فشل رفع الملف إلى Supabase Storage.');
        }
        if (mediaType === 'video') {
          setVideoInput(result.url);
        } else {
          setAudioInput(result.url);
        }
        setStatusBanner({
          type: 'success',
          text: `تم رفع الملف إلى سحابة Supabase بنجاح!`,
        });
      } catch (err) {
        setStatusBanner({
          type: 'error',
          text: err instanceof Error ? err.message : 'تعذّر رفع الملف.',
        });
      } finally {
        setUploadingMedia(null);
      }
      e.target.value = '';
      return;
    }

    const reader = new FileReader();
    reader.onload = async () => {
      try {
        const resultStr = String(reader.result || '');
        const base64Data = resultStr.includes(',') ? resultStr.split(',')[1] : resultStr;

        const res = await fetch('/api/admin/upload', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            filename: file.name,
            mediaType,
            base64Data,
          }),
        });
        const json = await res.json();
        if (!res.ok || !json.ok) {
          throw new Error(json.error || 'فشل رفع الملف.');
        }

        if (mediaType === 'video') {
          setVideoInput(json.url);
        } else {
          setAudioInput(json.url);
        }
        setStatusBanner({
          type: 'success',
          text: json.message,
        });
      } catch (err) {
        setStatusBanner({
          type: 'error',
          text: err instanceof Error ? err.message : 'تعذّر رفع الملف.',
        });
      } finally {
        setUploadingMedia(null);
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const filteredLessons = lessons.filter((item) => {
    if (filterCategory !== 'all' && item.data.categorySlug !== filterCategory) {
      return false;
    }
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    return (
      (item.data.titleAr || '').toLowerCase().includes(q) ||
      item.slug.toLowerCase().includes(q) ||
      (item.data.module || '').toLowerCase().includes(q)
    );
  });

  const publishedCount = lessons.filter(
    (l) => (l.data.reviewStatus === 'approved' && l.data.published) || l.data.isPreviewDemo
  ).length;
  const draftCount = lessons.length - publishedCount;

  // Planned lessons from catalog that don't yet have an MDX file
  const existingSlugs = new Set(lessons.map((l) => l.slug));
  const plannedTopics = catalog.flatMap((course) =>
    course.lessons
      .filter((l) => !existingSlugs.has(l.id) && !existingSlugs.has(l.slug || ''))
      .map((l) => ({
        ...l,
        categorySlug: course.slug,
        categoryTitle: course.titleAr,
      }))
  );

  if (authError) {
    return (
      <div role="alert" data-testid="admin-profile-error" className="card-surface p-8 bg-white text-center space-y-5">
        <p>{authError}</p>
        <button type="button" onClick={fetchAdminData} className="btn-primary text-sm">
          إعادة المحاولة
        </button>
      </div>
    );
  }

  // Role-Based Guard: When Supabase is connected, require authenticated Admin or Teacher login
  if (isSupabaseMode && !authUser && !loading) {
    return (
      <div className="card-surface p-8 sm:p-12 bg-white text-center max-w-2xl mx-auto space-y-5">
        <div className="w-16 h-16 rounded-2xl bg-siraj-sage text-siraj-emerald flex items-center justify-center mx-auto">
          <Lock className="w-8 h-8" />
        </div>
        <h2 className="text-2xl font-extrabold text-siraj-emerald">
          يرجى تسجيل الدخول للوصول إلى لوحة إدارة المدرسة
        </h2>
        <p className="text-sm sm:text-base text-siraj-muted leading-relaxed">
          الموقع متصل بقاعدة بيانات Supabase بنظام الصلاحيات المحمي. يُرجى تسجيل الدخول بحساب <strong>مدير المدرسة (Admin)</strong> أو <strong>معلّم (Teacher)</strong> لإدارة الدروس.
        </p>
        <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
          <a href="/login" className="btn-primary text-sm py-3 px-6">
            الانتقال إلى صفحة تسجيل الدخول
          </a>
        </div>
      </div>
    );
  }

  // Role-Based Guard: Block students from accessing Admin Dashboard
  if (authUser?.role === 'student') {
    return (
      <div className="card-surface p-8 sm:p-12 bg-white text-center max-w-2xl mx-auto space-y-5">
        <div className="w-16 h-16 rounded-2xl bg-red-50 text-red-700 flex items-center justify-center mx-auto">
          <Lock className="w-8 h-8" />
        </div>
        <h2 className="text-2xl font-extrabold text-siraj-emerald">
          لوحة الإدارة مخصّصة لمدير المدرسة والمعلمين فقط
        </h2>
        <p className="text-sm sm:text-base text-siraj-muted leading-relaxed">
          أنت مسجّل الدخول حالياً بصلاحية <strong>طالب ({authUser.fullName})</strong>. حسابات الطلبة مخصّصة لدراسة الدروس وحفظ التقدّم، ولا تملك صلاحية تعديل أو حذف محتوى المدرسة.
        </p>
        <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
          <a href="/dashboard" className="btn-primary text-xs sm:text-sm py-2.5 px-5">
            الانتقال إلى لوحة تقدّم الطالب
          </a>
          {!isSupabaseMode && <button
            type="button"
            onClick={() => loginWithLocalDemoRole('admin')}
            className="btn-gold text-xs sm:text-sm py-2.5 px-5"
          >
            التبديل إلى حساب مدير المدرسة (Admin)
          </button>}
          <a href="/login" className="btn-secondary text-xs sm:text-sm py-2.5 px-5">
            صفحة الحسابات والصلاحيات
          </a>
        </div>
      </div>
    );
  }

  const isTeacherOnly = authUser?.role === 'teacher';
  const newMessagesCount = reclamations.filter((m) => m.status === 'new').length;
  const studentsCount = usersList.filter((u) => u.role === 'student').length;
  const activeLearnersCount = usersList.filter(
    (u) =>
      u.progress &&
      (u.progress.completedLessons.length > 0 ||
        Object.keys(u.progress.quizResults || {}).length > 0 ||
        Boolean(u.progress.lastOpenedLesson))
  ).length;

  const activeSectionTitle =
    activeView === 'overview'
      ? 'نظرة عامة على المدرسة'
      : activeView === 'users'
      ? 'إدارة الطلبة وتقدّمهم والصلاحيات'
      : activeView === 'messages'
      ? 'الرسائل والملاحظات على الدروس'
      : activeView === 'editor'
      ? editingOriginalSlug
        ? 'تعديل الدرس'
        : 'إضافة درس جديد'
      : 'إدارة الدروس والمحتوى';

  const sidebarItems: {
    id: 'overview' | 'users' | 'messages' | 'list';
    label: string;
    icon: React.ReactNode;
    badge?: number;
    testId?: string;
  }[] = [
    {
      id: 'overview',
      label: 'نظرة عامة',
      icon: <LayoutDashboard className="w-5 h-5 shrink-0" />,
      testId: 'nav-admin-overview',
    },
    {
      id: 'users',
      label: 'إدارة الطلبة وتقدّمهم',
      icon: <Users className="w-5 h-5 shrink-0" />,
      badge: studentsCount > 0 ? studentsCount : undefined,
      testId: 'tab-admin-students',
    },
    {
      id: 'messages',
      label: 'الرسائل والملاحظات',
      icon: <MessageSquare className="w-5 h-5 shrink-0" />,
      badge: newMessagesCount > 0 ? newMessagesCount : undefined,
      testId: 'tab-admin-messages',
    },
    {
      id: 'list',
      label: 'إدارة الدروس',
      icon: <BookOpen className="w-5 h-5 shrink-0" />,
      badge: lessons.length > 0 ? lessons.length : undefined,
      testId: 'tab-admin-lessons',
    },
  ];

  return (
    <div className="min-h-screen flex bg-[#F4F6F4]" data-testid="admin-dashboard">
      {/* Mobile Sidebar Backdrop */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/50 backdrop-blur-xs lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* DEDICATED RTL ADMIN SIDEBAR (Right side in RTL) */}
      <aside
        className={`fixed inset-y-0 right-0 z-50 w-72 bg-siraj-emerald-dark text-white flex flex-col justify-between border-l border-siraj-emerald shadow-2xl transform transition-transform duration-200 lg:static lg:translate-x-0 ${
          sidebarOpen ? 'translate-x-0' : 'translate-x-full'
        }`}
      >
        <div className="p-5 space-y-6">
          {/* Sidebar Brand Header */}
          <div className="flex items-center justify-between gap-2 pb-5 border-b border-white/10">
            <div className="flex items-center gap-3">
              <img
                src="/brand/omar-school-logo.jpg"
                alt="شعار المدرسة"
                className="w-11 h-11 rounded-xl object-cover border-2 border-siraj-gold bg-white shrink-0"
              />
              <div>
                <p className="text-sm font-extrabold text-white leading-tight">
                  مدرسة عمر بن الخطاب
                </p>
                <span className="text-[11px] font-bold text-siraj-gold">
                  بوابة الإدارة • بسكرة
                </span>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setSidebarOpen(false)}
              className="lg:hidden p-1.5 rounded-lg text-siraj-sage hover:bg-white/10"
              aria-label="إغلاق القائمة"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Primary Sidebar Navigation */}
          <nav className="space-y-1.5" aria-label="قائمة لوحة الإدارة">
            {sidebarItems.map((item) => {
              const active =
                activeView === item.id ||
                (item.id === 'list' && activeView === 'editor');
              return (
                <button
                  key={item.id}
                  type="button"
                  data-testid={item.testId}
                  onClick={() => {
                    setActiveView(item.id);
                    setSidebarOpen(false);
                  }}
                  className={`w-full flex items-center justify-between gap-3 px-4 py-3 rounded-xl text-sm font-bold transition-all ${
                    active
                      ? 'bg-siraj-gold text-siraj-emerald-dark shadow-md'
                      : 'text-siraj-sage hover:bg-white/10 hover:text-white'
                  }`}
                >
                  <span className="flex items-center gap-3">
                    {item.icon}
                    <span>{item.label}</span>
                  </span>
                  {item.badge !== undefined && (
                    <span
                      className={`text-[11px] font-extrabold px-2 py-0.5 rounded-full ${
                        active
                          ? 'bg-siraj-emerald-dark text-siraj-gold'
                          : item.id === 'messages'
                          ? 'bg-siraj-gold text-siraj-emerald-dark'
                          : 'bg-white/15 text-white'
                      }`}
                    >
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          {/* Quick Add Lesson CTA inside Sidebar */}
          <div className="pt-2">
            <button
              type="button"
              onClick={() => {
                resetEditorForNewLesson();
                setSidebarOpen(false);
              }}
              className="w-full flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-white/10 hover:bg-white/20 border border-siraj-gold/40 text-siraj-gold text-xs font-extrabold transition-all"
            >
              <PlusCircle className="w-4 h-4" />
              <span>+ إضافة درس جديد</span>
            </button>
          </div>
        </div>

        {/* Sidebar Footer: Logged-In Profile + Return to Site + Sign Out */}
        <div className="p-4 border-t border-white/10 bg-black/15 space-y-3">
          <div className="flex items-center gap-2.5 px-2">
            <div className="w-9 h-9 rounded-xl bg-siraj-gold/20 border border-siraj-gold/40 flex items-center justify-center text-siraj-gold shrink-0">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <p className="text-xs font-extrabold text-white truncate">
                {authUser ? authUser.fullName : 'مدير المدرسة'}
              </p>
              <p className="text-[11px] text-siraj-sage truncate">
                {isTeacherOnly ? 'معلّم / أستاذ' : 'مدير المدرسة (Admin)'}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <a
              href="/"
              className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-bold transition-colors"
            >
              <Home className="w-3.5 h-3.5" />
              <span>الموقع</span>
            </a>
            <button
              type="button"
              onClick={async () => {
                await signOutUser();
                window.location.assign('/login');
              }}
              className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-red-500/20 hover:bg-red-500/35 text-red-100 text-xs font-bold transition-colors"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>خروج</span>
            </button>
          </div>
        </div>
      </aside>

      {/* MAIN ADMIN WORKSPACE AREA */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Compact Professional Admin Top Bar */}
        <header className="sticky top-0 z-30 h-16 bg-white border-b border-siraj-sage px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden p-2 rounded-xl border border-siraj-sage text-siraj-emerald hover:bg-siraj-cream"
              aria-label="فتح قائمة الإدارة"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div>
              <h1 className="text-base sm:text-lg font-extrabold text-siraj-emerald">
                {activeSectionTitle}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {!isSupabaseMode && (
              <div className="hidden sm:flex items-center gap-1 bg-siraj-cream p-1 rounded-xl border border-siraj-sage">
                <button
                  type="button"
                  onClick={() => loginWithLocalDemoRole('admin')}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-all ${
                    !authUser || authUser.role === 'admin'
                      ? 'bg-siraj-emerald text-white'
                      : 'text-siraj-muted hover:text-siraj-text'
                  }`}
                >
                  مدير
                </button>
                <button
                  type="button"
                  onClick={() => loginWithLocalDemoRole('teacher')}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-all ${
                    authUser?.role === 'teacher'
                      ? 'bg-siraj-emerald text-white'
                      : 'text-siraj-muted hover:text-siraj-text'
                  }`}
                >
                  معلّم
                </button>
              </div>
            )}

            <button
              type="button"
              onClick={fetchAdminData}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-siraj-sage bg-white text-xs font-bold text-siraj-emerald hover:bg-siraj-cream transition-colors"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span className="hidden sm:inline">تحديث البيانات</span>
            </button>
          </div>
        </header>

        {/* Scrollable Content Canvas */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto space-y-6">
          {/* Status Toast Banner */}
          {statusBanner && (
            <div
              className={`p-4 rounded-2xl border flex items-center justify-between gap-4 text-sm font-bold ${
                statusBanner.type === 'success'
                  ? 'bg-emerald-50 border-emerald-300 text-emerald-950'
                  : 'bg-red-50 border-red-300 text-red-950'
              }`}
              role="alert"
            >
              <div className="flex items-center gap-2.5">
                {statusBanner.type === 'success' ? (
                  <CheckCircle2 className="w-5 h-5 text-emerald-700 shrink-0" />
                ) : (
                  <AlertCircle className="w-5 h-5 text-red-700 shrink-0" />
                )}
                <span>{statusBanner.text}</span>
              </div>
              <button
                type="button"
                onClick={() => setStatusBanner(null)}
                className="text-xs underline opacity-75 hover:opacity-100"
              >
                إغلاق
              </button>
            </div>
          )}

          {/* VIEW 0: EXECUTIVE OVERVIEW */}
          {activeView === 'overview' && (
            <div className="space-y-6" data-testid="admin-overview-view">
              {/* Executive KPI Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <button
                  type="button"
                  onClick={() => setActiveView('users')}
                  className="bg-white rounded-2xl border border-siraj-sage p-5 text-right shadow-sm hover:border-siraj-emerald transition-all"
                >
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs font-bold text-siraj-muted">الطلبة المسجّلون</span>
                    <Users className="w-5 h-5 text-siraj-emerald" />
                  </div>
                  <span className="text-3xl font-extrabold text-siraj-emerald block">
                    {studentsCount}
                  </span>
                  <span className="text-xs text-siraj-muted mt-1 block">
                    {activeLearnersCount} متعلّم نشط لديه تقدّم
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setActiveView('messages')}
                  className="bg-white rounded-2xl border border-siraj-sage p-5 text-right shadow-sm hover:border-siraj-gold transition-all"
                >
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs font-bold text-siraj-muted">رسائل وملاحظات جديدة</span>
                    <MessageSquare className="w-5 h-5 text-siraj-gold-dark" />
                  </div>
                  <span className="text-3xl font-extrabold text-siraj-emerald block">
                    {newMessagesCount}
                  </span>
                  <span className="text-xs text-siraj-muted mt-1 block">
                    من إجمالي {reclamations.length} رسالة واردة
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setActiveView('list')}
                  className="bg-white rounded-2xl border border-siraj-sage p-5 text-right shadow-sm hover:border-siraj-emerald transition-all"
                >
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs font-bold text-siraj-muted">الدروس المنشورة</span>
                    <BookOpen className="w-5 h-5 text-siraj-emerald" />
                  </div>
                  <span className="text-3xl font-extrabold text-siraj-emerald block">
                    {publishedCount}
                  </span>
                  <span className="text-xs text-siraj-muted mt-1 block">
                    و {draftCount} مسودة قيد الإعداد
                  </span>
                </button>

                <div className="bg-white rounded-2xl border border-siraj-sage p-5 shadow-sm">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs font-bold text-siraj-muted">عناوين مخطّطة</span>
                    <Sparkles className="w-5 h-5 text-siraj-gold-dark" />
                  </div>
                  <span className="text-3xl font-extrabold text-siraj-gold-dark block">
                    {plannedTopics.length}
                  </span>
                  <span className="text-xs text-siraj-muted mt-1 block">
                    جاهزة للتحويل إلى دروس
                  </span>
                </div>
              </div>

              {/* Two-Column Quick Overview: Recent Messages + Recent Students */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {/* Recent Messages / Reclamations */}
                <div className="bg-white rounded-2xl border border-siraj-sage p-6 shadow-sm space-y-4">
                  <div className="flex items-center justify-between border-b border-siraj-sage pb-3">
                    <h2 className="text-base font-extrabold text-siraj-emerald flex items-center gap-2">
                      <MessageSquare className="w-4 h-4 text-siraj-gold-dark" />
                      آخر الرسائل والملاحظات
                    </h2>
                    <button
                      type="button"
                      onClick={() => setActiveView('messages')}
                      className="text-xs font-bold text-siraj-emerald hover:underline"
                    >
                      عرض الكل ←
                    </button>
                  </div>

                  {reclamations.length === 0 ? (
                    <p className="text-xs text-siraj-muted py-6 text-center">
                      لا توجد رسائل أو ملاحظات جديدة حالياً.
                    </p>
                  ) : (
                    <div className="space-y-3">
                      {reclamations.slice(0, 4).map((msg) => (
                        <div
                          key={msg.id}
                          className="p-3.5 rounded-xl bg-siraj-cream/50 border border-siraj-sage flex items-start justify-between gap-3"
                        >
                          <div className="min-w-0 space-y-1">
                            <p className="text-xs font-extrabold text-siraj-emerald">
                              {msg.sender_name}
                              {msg.lesson_title ? ` — ${msg.lesson_title}` : ''}
                            </p>
                            <p className="text-xs text-siraj-text line-clamp-2">{msg.message}</p>
                          </div>
                          {msg.status === 'new' && (
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-siraj-gold text-siraj-emerald-dark shrink-0">
                              جديد
                            </span>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Recent Students */}
                <div className="bg-white rounded-2xl border border-siraj-sage p-6 shadow-sm space-y-4">
                  <div className="flex items-center justify-between border-b border-siraj-sage pb-3">
                    <h2 className="text-base font-extrabold text-siraj-emerald flex items-center gap-2">
                      <Users className="w-4 h-4 text-siraj-gold-dark" />
                      أحدث الحسابات وتقدّم الطلبة
                    </h2>
                    <button
                      type="button"
                      onClick={() => setActiveView('users')}
                      className="text-xs font-bold text-siraj-emerald hover:underline"
                    >
                      إدارة الطلبة ←
                    </button>
                  </div>

                  {usersList.length === 0 ? (
                    <p className="text-xs text-siraj-muted py-6 text-center">
                      لا توجد حسابات مسجّلة بعد.
                    </p>
                  ) : (
                    <div className="space-y-3">
                      {usersList.slice(0, 4).map((u) => (
                        <div
                          key={u.id}
                          className="p-3.5 rounded-xl bg-siraj-cream/50 border border-siraj-sage flex items-center justify-between gap-3"
                        >
                          <div className="min-w-0">
                            <p className="text-xs font-extrabold text-siraj-emerald truncate">
                              {u.full_name}
                            </p>
                            <p className="text-[11px] text-siraj-muted font-mono truncate" dir="ltr">
                              {u.email}
                            </p>
                          </div>
                          <span className="text-xs font-bold text-siraj-emerald bg-white px-2.5 py-1 rounded-lg border border-siraj-sage shrink-0">
                            {u.progress?.completedLessons?.length || 0} درس مكتمل
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* VIEW: MESSAGES & RECLAMATIONS INBOX */}
          {activeView === 'messages' && (
            <AdminMessagesPanel
              messages={reclamations}
              isTeacherOnly={isTeacherOnly}
              onUpdated={setReclamations}
              onNotify={(type, text) => setStatusBanner({ type, text })}
            />
          )}

      {/* VIEW 1: LESSONS MANAGEMENT LIST */}
      {activeView === 'list' && (
        <div className="space-y-10">
          {/* Existing Lessons Table / Cards */}
          <section className="card-surface p-6 bg-white space-y-5">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-siraj-sage pb-4">
              <div>
                <h2 className="text-xl font-extrabold text-siraj-emerald">
                  الدروس المسجّلة في الموقع ({filteredLessons.length})
                </h2>
                <p className="text-xs text-siraj-muted mt-0.5">
                  يمكنك تعديل أيّ درس، أو تغيير حالة نشره بضغطة واحدة، أو إضافة فيديو وأسئلة اختبار له.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div className="relative">
                  <Search className="w-4 h-4 text-siraj-muted absolute right-3 top-2.5" />
                  <input
                    type="search"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="ابحث في الدروس..."
                    className="pr-9 pl-3 py-2 rounded-xl border border-siraj-sage bg-siraj-cream/40 text-xs focus:outline-none focus:border-siraj-emerald"
                  />
                </div>

                <select
                  value={filterCategory}
                  onChange={(e) => setFilterCategory(e.target.value)}
                  className="px-3 py-2 rounded-xl border border-siraj-sage bg-siraj-cream/40 text-xs font-bold text-siraj-text"
                >
                  <option value="all">جميع المسارات</option>
                  <option value="quran-tafsir">القرآن الكريم وتفسيره</option>
                  <option value="maliki-fiqh">الفقه المالكي</option>
                  <option value="seerah">السيرة النبوية</option>
                  <option value="akhlaq-tazkiyah">الأخلاق والتزكية</option>
                </select>
              </div>
            </div>

            {loading ? (
              <div className="py-12 text-center text-sm text-siraj-muted">
                جاري قراءة ملفات الدروس...
              </div>
            ) : filteredLessons.length === 0 ? (
              <div className="py-12 text-center space-y-3">
                <p className="text-base font-bold text-siraj-text">لا توجد دروس مطابقة للبحث</p>
                <button
                  type="button"
                  onClick={() => resetEditorForNewLesson()}
                  className="btn-primary text-xs py-2.5 px-5"
                >
                  + إضافة درس جديد الآن
                </button>
              </div>
            ) : (
              <div className="space-y-4">
                {filteredLessons.map((item) => {
                  const d = item.data;
                  const isApproved = d.reviewStatus === 'approved' && d.published;
                  const isPreview = !isApproved && Boolean(d.isPreviewDemo);
                  const isPublic = isApproved || isPreview;
                  const hasVideo = Boolean(d.videoUrl || d.videoId);

                  return (
                    <div
                      key={item.slug}
                      className="p-5 rounded-2xl border border-siraj-sage bg-siraj-cream/30 hover:bg-siraj-cream/60 transition-all flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                    >
                      <div className="space-y-2 max-w-2xl">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="badge-emerald">{d.category}</span>
                          <span className="text-xs font-semibold text-siraj-muted bg-white px-2.5 py-0.5 rounded-full border border-siraj-sage">
                            {d.module} • {d.durationMinutes} د
                          </span>

                          {isApproved ? (
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-emerald-100 text-emerald-900">
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              منشور ومعتمد رسمياً
                            </span>
                          ) : isPreview ? (
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-amber-100 text-amber-900">
                              <Eye className="w-3.5 h-3.5" />
                              منشور كنسخة تجريبية
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-gray-200 text-gray-700">
                              <EyeOff className="w-3.5 h-3.5" />
                              مسودة مخفية
                            </span>
                          )}

                          {hasVideo && (
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-siraj-gold-light text-siraj-emerald-dark">
                              <Video className="w-3.5 h-3.5" />
                              يحتوي على فيديو
                            </span>
                          )}

                          <span className="text-xs text-siraj-muted">
                            ({(d.quiz || []).length} أسئلة اختبار)
                          </span>
                        </div>

                        <h3 className="text-lg sm:text-xl font-extrabold text-siraj-emerald">
                          {d.titleAr}
                        </h3>
                        <p className="text-xs text-siraj-muted line-clamp-2">{d.description}</p>
                        <div className="text-[11px] font-mono text-siraj-muted" dir="ltr">
                          /learn/{item.slug} ({item.filename})
                        </div>
                      </div>

                      {/* Lesson Management Actions */}
                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        {/* Quick Status Switcher */}
                        <select
                          aria-label="تغيير حالة النشر"
                          value={isApproved ? 'approved' : isPreview ? 'preview' : 'draft'}
                          onChange={(e) =>
                            handleQuickToggleStatus(
                              item.slug,
                              e.target.value as 'approved' | 'preview' | 'draft'
                            )
                          }
                          className="px-3 py-2 rounded-xl border border-siraj-sage bg-white text-xs font-bold text-siraj-emerald focus:outline-none focus:border-siraj-gold"
                        >
                          {!isTeacherOnly && (
                            <option value="approved">حالة: منشور معتمد ✓</option>
                          )}
                          <option value="preview">حالة: معاينة تجريبية</option>
                          <option value="draft">حالة: مسودة مخفية</option>
                        </select>

                        <button
                          type="button"
                          onClick={() => handleEditExistingLesson(item)}
                          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-siraj-emerald text-white hover:bg-siraj-emerald-light text-xs font-bold transition-colors"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                          <span>تعديل الدرس</span>
                        </button>

                        {isPublic && (
                          <a
                            href={isSupabaseMode ? `/learn/view?slug=${item.slug}` : `/learn/${item.slug}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-siraj-sage text-siraj-text hover:border-siraj-emerald text-xs font-bold transition-colors"
                          >
                            <span>معاينة</span>
                            <ExternalLink className="w-3.5 h-3.5" />
                          </a>
                        )}

                        {!isTeacherOnly && item.slug !== 'maliki-wudu-obligations' && (
                          <button
                            type="button"
                            onClick={() => handleDeleteLesson(item.slug, d.titleAr)}
                            className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-red-50 text-red-700 hover:bg-red-100 text-xs font-bold transition-colors"
                            title="حذف الدرس"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>حذف</span>
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* Planned Curriculum Topics — One-Click "Start Writing This Lesson" */}
          <section className="card-surface p-6 bg-white space-y-4">
            <div>
              <span className="badge-gold mb-1">خطة المسارات التعليمية</span>
              <h2 className="text-xl font-extrabold text-siraj-emerald">
                عناوين الدروس المخطّطة (اضغط لتحويل أيّ عنوان إلى درس فعلي)
              </h2>
              <p className="text-xs text-siraj-muted mt-1">
                هذه الدروس معروضة حالياً كـ «قريبًا» في المسارات الأربعة. اضغط على «+ إعداد هذا الدرس» لفتح المحرّر ببيانات الدرس جاهزة!
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
              {plannedTopics.map((topic) => (
                <div
                  key={topic.id}
                  className="p-4 rounded-xl border border-siraj-sage bg-siraj-cream/40 flex flex-col justify-between gap-3"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <span className="text-[11px] font-bold text-siraj-emerald bg-siraj-sage px-2 py-0.5 rounded-full">
                        {topic.categoryTitle}
                      </span>
                      <span className="text-[11px] text-siraj-muted">
                        {topic.durationMinutes} دقائق
                      </span>
                    </div>
                    <h3 className="text-sm font-extrabold text-siraj-text">{topic.titleAr}</h3>
                    <p className="text-xs text-siraj-muted mt-1 line-clamp-2">{topic.summary}</p>
                  </div>

                  <button
                    type="button"
                    onClick={() =>
                      resetEditorForNewLesson({
                        id: topic.id,
                        titleAr: topic.titleAr,
                        categorySlug: topic.categorySlug,
                        module: topic.module,
                        summary: topic.summary,
                        durationMinutes: topic.durationMinutes,
                      })
                    }
                    className="w-full py-2 px-3 rounded-lg bg-white border border-siraj-emerald/30 text-siraj-emerald hover:bg-siraj-emerald hover:text-white text-xs font-bold transition-colors flex items-center justify-center gap-1.5"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>إعداد ونشر هذا الدرس</span>
                  </button>
                </div>
              ))}
            </div>
          </section>
        </div>
      )}

      {/* VIEW 2: LESSON VISUAL EDITOR (ADD OR EDIT LESSON) */}
      {activeView === 'editor' && (
        <form onSubmit={handleSaveLessonToSite} className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          <div className="lg:col-span-8 space-y-6">
            {/* Section 1: Basic Info */}
            <section className="card-surface p-6 bg-white space-y-4">
              <div className="flex items-center justify-between border-b border-siraj-sage pb-3">
                <h2 className="text-xl font-extrabold text-siraj-emerald flex items-center gap-2">
                  <BookOpen className="w-5 h-5 text-siraj-gold-dark" />
                  {editingOriginalSlug
                    ? `تعديل الدرس: ${titleAr}`
                    : '1. البيانات الأساسية للدرس الجديد'}
                </h2>
                <button
                  type="button"
                  onClick={() => setActiveView('list')}
                  className="text-xs font-bold text-siraj-muted hover:text-siraj-emerald"
                >
                  ← العودة إلى قائمة الدروس
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-bold text-siraj-text mb-1">
                    عنوان الدرس بالعربية *
                  </label>
                  <input
                    type="text"
                    required
                    value={titleAr}
                    onChange={(e) => setTitleAr(e.target.value)}
                    className="w-full rounded-xl border border-siraj-sage bg-siraj-cream/40 px-3.5 py-2.5 text-sm font-bold focus:border-siraj-emerald focus:bg-white focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-siraj-text mb-1">
                    الرابط المختصر بالإنجليزية (Slug) *
                  </label>
                  <input
                    type="text"
                    dir="ltr"
                    required
                    value={slug}
                    onChange={(e) => setSlug(e.target.value)}
                    className="w-full rounded-xl border border-siraj-sage bg-siraj-cream/40 px-3.5 py-2.5 text-sm font-mono focus:border-siraj-emerald focus:bg-white focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-siraj-text mb-1">
                    المسار التعليمي *
                  </label>
                  <select
                    value={categorySlug}
                    onChange={(e) => setCategorySlug(e.target.value)}
                    className="w-full rounded-xl border border-siraj-sage bg-siraj-cream/40 px-3.5 py-2.5 text-sm font-bold focus:border-siraj-emerald focus:bg-white focus:outline-none"
                  >
                    <option value="quran-tafsir">القرآن الكريم وتفسيره</option>
                    <option value="maliki-fiqh">الفقه المالكي</option>
                    <option value="seerah">السيرة النبوية</option>
                    <option value="akhlaq-tazkiyah">الأخلاق والتزكية</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-siraj-text mb-1">
                    الوحدة / الباب الفقهي أو القرآني
                  </label>
                  <input
                    type="text"
                    value={moduleName}
                    onChange={(e) => setModuleName(e.target.value)}
                    className="w-full rounded-xl border border-siraj-sage bg-siraj-cream/40 px-3.5 py-2.5 text-sm focus:border-siraj-emerald focus:bg-white focus:outline-none"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-siraj-text mb-1">المستوى</label>
                    <select
                      value={difficulty}
                      onChange={(e) => setDifficulty(e.target.value as typeof difficulty)}
                      className="w-full rounded-xl border border-siraj-sage bg-siraj-cream/40 px-3 py-2.5 text-sm"
                    >
                      <option value="مبتدئ">مبتدئ</option>
                      <option value="متوسط">متوسط</option>
                      <option value="متقدم">متقدم</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-siraj-text mb-1">
                      المدة (دقائق)
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={120}
                      value={durationMinutes}
                      onChange={(e) => setDurationMinutes(Number(e.target.value) || 5)}
                      className="w-full rounded-xl border border-siraj-sage bg-siraj-cream/40 px-3 py-2.5 text-sm"
                    />
                  </div>
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-bold text-siraj-text mb-1">
                    وصف ومقدمة مختصرة للدرس
                  </label>
                  <textarea
                    rows={2}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    className="w-full rounded-xl border border-siraj-sage bg-siraj-cream/40 p-3 text-sm"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-siraj-text mb-1">
                    أهداف التعلّم (كل هدف في سطر مستقل)
                  </label>
                  <textarea
                    rows={3}
                    value={objectivesText}
                    onChange={(e) => setObjectivesText(e.target.value)}
                    className="w-full rounded-xl border border-siraj-sage bg-siraj-cream/40 p-3 text-xs"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-siraj-text mb-1">
                    الكلمات المفتاحية للبحث (مفصولة بفاصلة)
                  </label>
                  <textarea
                    rows={3}
                    value={keywordsText}
                    onChange={(e) => setKeywordsText(e.target.value)}
                    className="w-full rounded-xl border border-siraj-sage bg-siraj-cream/40 p-3 text-xs"
                  />
                </div>
              </div>
            </section>

            {/* Section 2: YouTube Embed (Recommended - Zero Storage) & Audio */}
            <section className="card-surface p-6 bg-white space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-siraj-sage pb-3">
                <h2 className="text-xl font-extrabold text-siraj-emerald flex items-center gap-2">
                  <Video className="w-5 h-5 text-siraj-gold-dark" />
                  2. الفيديو والتسجيل الصوتي (تضمين يوتيوب المجاني — بدون تخزين محلي)
                </h2>
                <span className="badge-emerald">موصى به: رابط يوتيوب</span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="p-4 rounded-xl border border-siraj-sage bg-siraj-cream/30 space-y-3">
                  <label className="block text-xs font-extrabold text-siraj-emerald">
                    رابط فيديو يوتيوب (عام أو غير مدرج Unlisted)
                  </label>
                  <input
                    type="text"
                    dir="ltr"
                    value={videoInput}
                    onChange={(e) => setVideoInput(e.target.value)}
                    placeholder="https://www.youtube.com/watch?v=..."
                    className="w-full rounded-lg border border-siraj-sage bg-white px-3 py-2.5 text-xs font-mono focus:border-siraj-emerald focus:outline-none"
                  />

                  {(() => {
                    const previewYtId = extractYouTubeId(videoInput);
                    if (previewYtId) {
                      return (
                        <div className="space-y-2 pt-1">
                          <div className="flex items-center gap-1.5 text-xs font-bold text-emerald-800 bg-emerald-50 border border-emerald-200 px-3 py-1.5 rounded-lg">
                            <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
                            <span>
                              تم التعرّف على فيديو يوتيوب ✓ (التخزين 100% على يوتيوب — لا يستهلك مساحة جهازك)
                            </span>
                          </div>
                          <div className="aspect-video w-full rounded-xl overflow-hidden border border-siraj-sage bg-black">
                            <iframe
                              src={`https://www.youtube-nocookie.com/embed/${previewYtId}`}
                              title="معاينة فيديو يوتيوب"
                              className="w-full h-full"
                              loading="lazy"
                              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                              allowFullScreen
                            />
                          </div>
                        </div>
                      );
                    }
                    return (
                      <p className="text-[11px] text-siraj-muted leading-relaxed">
                        الصق أي رابط من يوتيوب (مثل <code>youtube.com/watch?v=...</code> أو{' '}
                        <code>youtu.be/...</code>) وسيتم تضمينه تلقائياً بمشغّل يوتيوب الخالي من التتبع دون تخزين الملف على جهازك.
                      </p>
                    );
                  })()}

                  <div className="pt-1 border-t border-siraj-sage/60">
                    <label className="w-full inline-flex items-center justify-center gap-2 py-2 px-3 rounded-lg bg-white border border-siraj-sage text-siraj-muted hover:border-siraj-emerald hover:text-siraj-emerald text-[11px] font-bold cursor-pointer transition-colors">
                      <Upload className="w-3.5 h-3.5" />
                      <span>
                        {uploadingMedia === 'video'
                          ? 'جاري رفع الفيديو...'
                          : 'أو رفع ملف فيديو محلي (.mp4) بدلاً من يوتيوب (اختياري)'}
                      </span>
                      <input
                        type="file"
                        accept="video/mp4,video/webm,video/ogg"
                        disabled={uploadingMedia !== null}
                        onChange={(e) => handleDirectMediaUpload(e, 'video')}
                        className="hidden"
                      />
                    </label>
                  </div>
                </div>

                <div className="p-4 rounded-xl border border-siraj-sage bg-siraj-cream/30 space-y-3">
                  <label className="block text-xs font-extrabold text-siraj-emerald">
                    التسجيل الصوتي / التلاوة القرآنية
                  </label>
                  <input
                    type="text"
                    dir="ltr"
                    value={audioInput}
                    onChange={(e) => setAudioInput(e.target.value)}
                    placeholder="/audio/recitation.mp3"
                    className="w-full rounded-lg border border-siraj-sage bg-white px-3 py-2 text-xs font-mono"
                  />
                  <label className="w-full inline-flex items-center justify-center gap-2 py-2 px-3 rounded-lg bg-siraj-sage text-siraj-emerald hover:bg-siraj-emerald hover:text-white text-xs font-bold cursor-pointer transition-colors">
                    <Volume2 className="w-3.5 h-3.5" />
                    <span>
                      {uploadingMedia === 'audio'
                        ? 'جاري رفع الملف الصوتي...'
                        : 'رفع ملف صوتي (.mp3 / .wav) من جهازك'}
                    </span>
                    <input
                      type="file"
                      accept="audio/mpeg,audio/mp3,audio/wav,audio/ogg"
                      disabled={uploadingMedia !== null}
                      onChange={(e) => handleDirectMediaUpload(e, 'audio')}
                      className="hidden"
                    />
                  </label>
                </div>
              </div>
            </section>

            {/* Section 3: Lesson Content & Tunisian Summary */}
            <section className="card-surface p-6 bg-white space-y-4">
              <h2 className="text-xl font-extrabold text-siraj-emerald flex items-center gap-2 border-b border-siraj-sage pb-3">
                <Sparkles className="w-5 h-5 text-siraj-gold-dark" />
                3. نص وشرح الدرس والتبسيط بالدارجة التونسية
              </h2>

              <div>
                <label className="block text-xs font-bold text-siraj-text mb-1">
                  الشرح الكامل للدرس (يدعم تنسيق Markdown: <code>## عنوان رئيسي</code>،{' '}
                  <code>### عنوان فرعي</code>)
                </label>
                <textarea
                  rows={12}
                  value={lessonBody}
                  onChange={(e) => setLessonBody(e.target.value)}
                  className="w-full rounded-xl border border-siraj-sage bg-siraj-cream/40 p-4 text-sm leading-relaxed focus:border-siraj-emerald focus:bg-white focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-siraj-text mb-1">
                  قسم «نفهموها بالتونسي» (اختياري — اتركه فارغاً إذا لم ترغب في إظهاره)
                </label>
                <textarea
                  rows={3}
                  value={tunisianContent}
                  onChange={(e) => setTunisianContent(e.target.value)}
                  className="w-full rounded-xl border border-siraj-sage bg-siraj-cream/40 p-3 text-sm"
                />
              </div>
            </section>

            {/* Section 4: Quiz Questions Manager */}
            <section className="card-surface p-6 bg-white space-y-4">
              <div className="flex items-center justify-between border-b border-siraj-sage pb-3">
                <h2 className="text-xl font-extrabold text-siraj-emerald flex items-center gap-2">
                  <HelpCircle className="w-5 h-5 text-siraj-gold-dark" />
                  4. أسئلة الاختبار التفاعلي ({quizList.length} أسئلة)
                </h2>
                <button
                  type="button"
                  onClick={() =>
                    setQuizList((prev) => [
                      ...prev,
                      {
                        id: `q${prev.length + 1}`,
                        question: 'سؤال جديد؟',
                        options: ['الخيار الأول', 'الخيار الثاني', 'الخيار الثالث'],
                        correctAnswer: 'الخيار الأول',
                        explanation: 'توضيح الإجابة الصحيحة.',
                      },
                    ])
                  }
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-siraj-emerald text-white text-xs font-bold"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>إضافة سؤال</span>
                </button>
              </div>

              <div className="space-y-4">
                {quizList.map((q, idx) => (
                  <div
                    key={idx}
                    className="p-4 rounded-xl border border-siraj-sage bg-siraj-cream/30 space-y-3"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-extrabold text-siraj-emerald">
                        السؤال رقم {idx + 1}
                      </span>
                      {quizList.length > 1 && (
                        <button
                          type="button"
                          onClick={() =>
                            setQuizList((prev) => prev.filter((_, i) => i !== idx))
                          }
                          className="text-xs text-red-700 hover:underline inline-flex items-center gap-1"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          حذف السؤال
                        </button>
                      )}
                    </div>

                    <input
                      type="text"
                      value={q.question}
                      onChange={(e) => {
                        const val = e.target.value;
                        setQuizList((prev) =>
                          prev.map((item, i) => (i === idx ? { ...item, question: val } : item))
                        );
                      }}
                      placeholder="نص السؤال"
                      className="w-full rounded-lg border border-siraj-sage bg-white px-3 py-2 text-sm font-bold"
                    />

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                      {[0, 1, 2].map((optIdx) => (
                        <input
                          key={optIdx}
                          type="text"
                          value={q.options[optIdx] || ''}
                          onChange={(e) => {
                            const val = e.target.value;
                            setQuizList((prev) =>
                              prev.map((item, i) => {
                                if (i !== idx) return item;
                                const nextOpts = [...item.options];
                                nextOpts[optIdx] = val;
                                return {
                                  ...item,
                                  options: nextOpts,
                                  correctAnswer: nextOpts.includes(item.correctAnswer)
                                    ? item.correctAnswer
                                    : nextOpts[0] || '',
                                };
                              })
                            );
                          }}
                          placeholder={`الخيار ${optIdx + 1}`}
                          className="rounded-lg border border-siraj-sage bg-white px-3 py-1.5 text-xs"
                        />
                      ))}
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <div>
                        <label className="block text-[11px] font-bold text-siraj-muted mb-1">
                          الإجابة الصحيحة
                        </label>
                        <select
                          value={q.correctAnswer}
                          onChange={(e) => {
                            const val = e.target.value;
                            setQuizList((prev) =>
                              prev.map((item, i) =>
                                i === idx ? { ...item, correctAnswer: val } : item
                              )
                            );
                          }}
                          className="w-full rounded-lg border border-siraj-sage bg-white px-3 py-1.5 text-xs font-bold text-siraj-emerald"
                        >
                          {q.options.filter(Boolean).map((opt, oi) => (
                            <option key={oi} value={opt}>
                              {opt}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label className="block text-[11px] font-bold text-siraj-muted mb-1">
                          الشرح والتعليل بعد الإجابة
                        </label>
                        <input
                          type="text"
                          value={q.explanation}
                          onChange={(e) => {
                            const val = e.target.value;
                            setQuizList((prev) =>
                              prev.map((item, i) =>
                                i === idx ? { ...item, explanation: val } : item
                              )
                            );
                          }}
                          className="w-full rounded-lg border border-siraj-sage bg-white px-3 py-1.5 text-xs"
                        />
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </section>

            {/* Section 5: Sources */}
            <section className="card-surface p-6 bg-white space-y-4">
              <div className="flex items-center justify-between border-b border-siraj-sage pb-3">
                <h2 className="text-xl font-extrabold text-siraj-emerald flex items-center gap-2">
                  <Library className="w-5 h-5 text-siraj-gold-dark" />
                  5. المصادر والمراجع العلمية
                </h2>
                <button
                  type="button"
                  onClick={() =>
                    setSources((prev) => [
                      ...prev,
                      { title: '', author: '', url: '', reference: '' },
                    ])
                  }
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-siraj-sage text-siraj-emerald text-xs font-bold"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>إضافة مصدر</span>
                </button>
              </div>

              <div className="space-y-3">
                {sources.map((src, idx) => (
                  <div
                    key={idx}
                    className="p-4 rounded-xl border border-siraj-sage bg-siraj-cream/30 grid grid-cols-1 sm:grid-cols-2 gap-3"
                  >
                    <input
                      type="text"
                      value={src.title}
                      onChange={(e) => {
                        const val = e.target.value;
                        setSources((prev) =>
                          prev.map((s, i) => (i === idx ? { ...s, title: val } : s))
                        );
                      }}
                      placeholder="اسم الكتاب أو المصدر المعتمد *"
                      className="rounded-lg border border-siraj-sage bg-white px-3 py-2 text-xs font-bold"
                    />
                    <input
                      type="text"
                      value={src.author || ''}
                      onChange={(e) => {
                        const val = e.target.value;
                        setSources((prev) =>
                          prev.map((s, i) => (i === idx ? { ...s, author: val } : s))
                        );
                      }}
                      placeholder="المؤلف / الجهة"
                      className="rounded-lg border border-siraj-sage bg-white px-3 py-2 text-xs"
                    />
                    <input
                      type="text"
                      dir="ltr"
                      value={src.url || ''}
                      onChange={(e) => {
                        const val = e.target.value;
                        setSources((prev) =>
                          prev.map((s, i) => (i === idx ? { ...s, url: val } : s))
                        );
                      }}
                      placeholder="رابط المصدر (اختياري) https://..."
                      className="rounded-lg border border-siraj-sage bg-white px-3 py-2 text-xs font-mono"
                    />
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        value={src.reference || ''}
                        onChange={(e) => {
                          const val = e.target.value;
                          setSources((prev) =>
                            prev.map((s, i) => (i === idx ? { ...s, reference: val } : s))
                          );
                        }}
                        placeholder="الباب / الفصل / الصفحة"
                        className="flex-1 rounded-lg border border-siraj-sage bg-white px-3 py-2 text-xs"
                      />
                      {sources.length > 1 && (
                        <button
                          type="button"
                          onClick={() =>
                            setSources((prev) => prev.filter((_, i) => i !== idx))
                          }
                          className="text-xs text-red-700 px-2 py-1"
                        >
                          حذف
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </section>
          </div>

          {/* Right Sticky Publish Panel */}
          <div className="lg:col-span-4">
            <div className="sticky top-24 space-y-6">
              <div className="card-surface p-6 bg-siraj-emerald text-white space-y-5">
                <h3 className="text-xl font-extrabold border-b border-white/15 pb-3">
                  إعدادات النشر والحفظ في الموقع
                </h3>

                <div className="space-y-2.5">
                  <label className="block text-xs font-bold text-siraj-gold">
                    حالة نشر الدرس:
                  </label>

                  {[
                    {
                      id: 'approved',
                      label: 'نشر رسمي معتمد (يظهر للطلبة بدون تنبيه تجريبي)',
                    },
                    {
                      id: 'preview',
                      label: 'نشر كنسخة تجريبية للمعاينة (يظهر للطلبة مع تنبيه المراجعة)',
                    },
                    {
                      id: 'draft',
                      label: 'مسودة داخلية مخفية (تُحفظ في النظام ولا تظهر للعامة)',
                    },
                  ].map((opt) => (
                    <label
                      key={opt.id}
                      className={`flex items-start gap-2.5 p-3 rounded-xl border cursor-pointer text-xs transition-all ${
                        publishMode === opt.id
                          ? 'bg-white/15 border-siraj-gold text-white font-bold'
                          : 'bg-white/5 border-white/10 text-siraj-sage'
                      }`}
                    >
                      <input
                        type="radio"
                        name="publishMode"
                        value={opt.id}
                        checked={publishMode === opt.id}
                        onChange={() =>
                          setPublishMode(opt.id as 'approved' | 'preview' | 'draft')
                        }
                        className="mt-0.5"
                      />
                      <span>{opt.label}</span>
                    </label>
                  ))}
                </div>

                {publishMode === 'approved' && (
                  <div>
                    <label className="block text-xs font-bold text-siraj-gold mb-1">
                      اسم المراجع العلمي / الجهة المعتمدة:
                    </label>
                    <input
                      type="text"
                      value={reviewerName}
                      onChange={(e) => setReviewerName(e.target.value)}
                      className="w-full rounded-xl bg-white text-siraj-text px-3 py-2 text-xs font-bold"
                    />
                  </div>
                )}

                <button
                  type="submit"
                  disabled={saving}
                  className="btn-gold w-full py-3.5 text-sm font-extrabold shadow-lg"
                  data-testid="save-lesson-direct-btn"
                >
                  <Save className="w-4 h-4" />
                  <span>
                    {saving
                      ? 'جاري الحفظ في الموقع...'
                      : editingOriginalSlug
                      ? 'حفظ التعديلات في الموقع مباشرة'
                      : 'حفظ ونشر الدرس في الموقع مباشرة'}
                  </span>
                </button>

                {editingOriginalSlug && publishMode !== 'draft' && (
                  <a
                    href={
                      isSupabaseMode
                        ? `/learn/view?slug=${editingOriginalSlug}`
                        : `/learn/${editingOriginalSlug}`
                    }
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-white/15 hover:bg-white/25 text-white text-xs font-bold transition-colors"
                  >
                    <span>فتح صفحة الدرس في تبويب جديد</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                )}
              </div>
            </div>
          </div>
        </form>
      )}

      {/* VIEW 3: STUDENTS PROGRESS & ROLES MANAGEMENT */}
      {activeView === 'users' && (
        <section
          className="card-surface p-6 sm:p-8 bg-white space-y-6"
          data-testid="admin-students-view"
        >
          <div className="border-b border-siraj-sage pb-4 flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <span className="badge-emerald mb-1">متابعة الطلبة وإدارة الصلاحيات</span>
              <h2 className="text-2xl font-extrabold text-siraj-emerald">
                الطلبة وتقدّمهم الدراسي في مدرسة عمر بن الخطاب
              </h2>
              <p className="text-xs sm:text-sm text-siraj-muted mt-1">
                تُحدّث بيانات التقدّم تلقائياً كلّما أنهى الطالب درساً أو أجرى اختباراً وهو مسجّل الدخول.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search className="w-4 h-4 text-siraj-muted absolute right-3 top-2.5" />
                <input
                  type="search"
                  value={studentSearch}
                  onChange={(e) => setStudentSearch(e.target.value)}
                  placeholder="ابحث بالاسم أو البريد..."
                  className="pr-9 pl-3 py-2 rounded-xl border border-siraj-sage bg-siraj-cream/40 text-xs focus:outline-none focus:border-siraj-emerald"
                />
              </div>

              <select
                value={studentRoleFilter}
                onChange={(e) => setStudentRoleFilter(e.target.value as 'all' | UserRole)}
                className="px-3 py-2 rounded-xl border border-siraj-sage bg-siraj-cream/40 text-xs font-bold text-siraj-text"
              >
                <option value="all">جميع الحسابات</option>
                <option value="student">الطلبة فقط</option>
                <option value="teacher">المعلمون فقط</option>
                <option value="admin">الإدارة فقط</option>
              </select>
            </div>
          </div>

          {/* Quick Student Metrics */}
          {(() => {
            const studentsOnly = usersList.filter((u) => u.role === 'student');
            const activeLearners = usersList.filter(
              (u) =>
                u.progress &&
                (u.progress.completedLessons.length > 0 ||
                  Object.keys(u.progress.quizResults || {}).length > 0 ||
                  Boolean(u.progress.lastOpenedLesson))
            );
            const totalCompletedAcrossAll = usersList.reduce(
              (acc, u) => acc + (u.progress?.completedLessons.length || 0),
              0
            );

            const filteredUsers = usersList.filter((u) => {
              if (studentRoleFilter !== 'all' && u.role !== studentRoleFilter) return false;
              if (!studentSearch.trim()) return true;
              const q = studentSearch.toLowerCase();
              return (
                u.full_name.toLowerCase().includes(q) || u.email.toLowerCase().includes(q)
              );
            });

            return (
              <>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div className="p-4 rounded-xl bg-siraj-cream/60 border border-siraj-sage">
                    <span className="text-xs font-bold text-siraj-muted block">
                      عدد الطلبة المسجّلين
                    </span>
                    <span className="text-2xl font-extrabold text-siraj-emerald mt-1 block">
                      {studentsOnly.length}
                    </span>
                  </div>
                  <div className="p-4 rounded-xl bg-siraj-cream/60 border border-siraj-sage">
                    <span className="text-xs font-bold text-siraj-muted block">
                      المتعلّمون النشطون (لديهم تقدّم محفوظ)
                    </span>
                    <span className="text-2xl font-extrabold text-siraj-emerald mt-1 block">
                      {activeLearners.length}
                    </span>
                  </div>
                  <div className="p-4 rounded-xl bg-siraj-cream/60 border border-siraj-sage">
                    <span className="text-xs font-bold text-siraj-muted block">
                      مجموع الدروس المكتملة
                    </span>
                    <span className="text-2xl font-extrabold text-siraj-gold-dark mt-1 block">
                      {totalCompletedAcrossAll}
                    </span>
                  </div>
                </div>

                {filteredUsers.length === 0 ? (
                  <div className="py-10 text-center text-sm text-siraj-muted">
                    لا توجد حسابات مطابقة للبحث حالياً.
                  </div>
                ) : (
                  <div className="space-y-4">
                    {filteredUsers.map((u) => {
                      const completedCount = u.progress?.completedLessons?.length || 0;
                      const quizEntries = Object.entries(u.progress?.quizResults || {});
                      const wuduCheckedCount = u.progress?.wuduChecklistStudied?.length || 0;
                      const lastLesson = u.progress?.lastOpenedLesson;

                      return (
                        <div
                          key={u.id}
                          className="p-5 rounded-2xl border border-siraj-sage bg-siraj-cream/30 space-y-4"
                        >
                          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                            <div>
                              <div className="flex items-center gap-2 flex-wrap">
                                <h3 className="font-extrabold text-base sm:text-lg text-siraj-emerald">
                                  {u.full_name}
                                </h3>
                                <span
                                  className={
                                    u.role === 'admin'
                                      ? 'badge-gold'
                                      : u.role === 'teacher'
                                      ? 'badge-emerald'
                                      : 'text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-white border border-siraj-sage text-siraj-text'
                                  }
                                >
                                  {u.role === 'admin'
                                    ? 'مدير المدرسة'
                                    : u.role === 'teacher'
                                    ? 'معلّم'
                                    : 'طالب'}
                                </span>
                              </div>
                              <p className="text-xs text-siraj-muted font-mono mt-0.5" dir="ltr">
                                {u.email}
                              </p>
                            </div>

                            {!isTeacherOnly && (
                              <div className="flex items-center gap-2 shrink-0">
                                <label className="text-xs font-bold text-siraj-muted">
                                  الصلاحية:
                                </label>
                                <select
                                  value={u.role}
                                  onChange={async (e) => {
                                    const nextRole = e.target.value as UserRole;
                                    const ok = await updateUserRoleInSupabase(u.id, nextRole);
                                    if (ok) {
                                      setUsersList((prev) =>
                                        prev.map((item) =>
                                          item.id === u.id ? { ...item, role: nextRole } : item
                                        )
                                      );
                                      setStatusBanner({
                                        type: 'success',
                                        text: `تم تحديث صلاحية «${u.full_name}» إلى ${getRoleLabelAr(nextRole)}.`,
                                      });
                                    }
                                  }}
                                  className="px-3 py-2 rounded-xl border border-siraj-sage bg-white text-xs font-bold text-siraj-emerald"
                                >
                                  <option value="admin">مدير المدرسة (Admin)</option>
                                  <option value="teacher">معلّم / أستاذ (Teacher)</option>
                                  <option value="student">طالب (Student)</option>
                                </select>
                              </div>
                            )}
                          </div>

                          {/* Student Progress Summary Row */}
                          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-3 border-t border-siraj-sage/80 text-xs">
                            <div className="p-3 rounded-xl bg-white border border-siraj-sage flex items-center gap-2.5">
                              <CheckCircle2 className="w-4 h-4 text-siraj-emerald shrink-0" />
                              <div>
                                <span className="text-siraj-muted block">الدروس المكتملة</span>
                                <strong className="text-sm text-siraj-emerald">
                                  {completedCount} درس
                                </strong>
                                {wuduCheckedCount > 0 && (
                                  <span className="text-[11px] text-siraj-muted block">
                                    قائمة الوضوء: {wuduCheckedCount}/7
                                  </span>
                                )}
                              </div>
                            </div>

                            <div className="p-3 rounded-xl bg-white border border-siraj-sage flex items-center gap-2.5">
                              <Award className="w-4 h-4 text-siraj-gold-dark shrink-0" />
                              <div>
                                <span className="text-siraj-muted block">نتائج الاختبارات</span>
                                {quizEntries.length === 0 ? (
                                  <span className="text-siraj-muted">لم يُجرِ اختباراً بعد</span>
                                ) : (
                                  <div className="flex flex-wrap gap-1.5 mt-0.5">
                                    {quizEntries.map(([lessonSlug, q]) => (
                                      <span
                                        key={lessonSlug}
                                        className="font-extrabold text-siraj-emerald bg-siraj-gold-light px-2 py-0.5 rounded-md"
                                      >
                                        {q.bestScore}/{q.total} ({q.attempts} محاولة)
                                      </span>
                                    ))}
                                  </div>
                                )}
                              </div>
                            </div>

                            <div className="p-3 rounded-xl bg-white border border-siraj-sage flex items-center gap-2.5">
                              <Clock className="w-4 h-4 text-siraj-emerald shrink-0" />
                              <div className="min-w-0">
                                <span className="text-siraj-muted block">آخر نشاط دراسي</span>
                                {lastLesson ? (
                                  <strong className="text-siraj-text truncate block">
                                    {lastLesson.titleAr}
                                  </strong>
                                ) : (
                                  <span className="text-siraj-muted">لم يبدأ أي درس بعد</span>
                                )}
                              </div>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </>
            );
          })()}
        </section>
      )}
        </main>
      </div>
    </div>
  );
}
