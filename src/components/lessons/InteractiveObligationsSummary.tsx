import { useState } from 'react';
import { Sparkles, CheckCircle2, Info, AlertCircle, BookOpen } from 'lucide-react';
import type { ObligationItem } from '@/types';

interface InteractiveObligationsSummaryProps {
  obligations: ObligationItem[];
  onSwitchToQuiz?: () => void;
}

export default function InteractiveObligationsSummary({
  obligations,
  onSwitchToQuiz,
}: InteractiveObligationsSummaryProps) {
  const [selectedId, setSelectedId] = useState<string>(obligations[0]?.id || 'niyyah');

  const selectedObligation =
    obligations.find((o) => o.id === selectedId) || obligations[0];

  if (!obligations || obligations.length === 0) {
    return null;
  }

  return (
    <div className="space-y-6" data-testid="interactive-obligations-summary">
      {/* Header & Jurisprudential Notice on Ordering */}
      <div className="card-surface p-6 bg-gradient-to-l from-siraj-emerald to-siraj-emerald-light text-white">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/15 text-siraj-gold text-xs font-bold mb-2">
              <Sparkles className="w-3.5 h-3.5" />
              ملخّص تفاعلي بصري
            </span>
            <h3 className="text-xl sm:text-2xl font-bold">
              خريطة فرائض الوضوء السبعة في المذهب المالكي
            </h3>
            <p className="text-sm text-siraj-sage mt-1">
              اضغط على أيّ فرض من البطاقات السبع أدناه لعرض الشرح المبسّط، والتذكير العملي، وموضعه في الملخّص.
            </p>
          </div>
          {onSwitchToQuiz && (
            <button
              type="button"
              onClick={onSwitchToQuiz}
              className="btn-gold text-sm py-2.5 px-4 shrink-0"
            >
              انتقل إلى الاختبار (6 أسئلة)
            </button>
          )}
        </div>
      </div>

      {/* Jurisprudential distinction notice */}
      <div className="p-4 rounded-xl bg-siraj-gold-light/70 border border-siraj-gold/40 flex items-start gap-3 text-sm text-siraj-emerald-dark">
        <AlertCircle className="w-5 h-5 text-siraj-gold-dark shrink-0 mt-0.5" />
        <div>
          <strong className="font-bold">تنبيه فقهي مهم حول الترقيم والترتيب: </strong>
          عُرضت الفرائض السبعة مرقّمةً من (1) إلى (7) لتسهيل الحصر والاستيعاب، ولا يعني مجرد الترقيم أن جميع هذه البنود تؤدّى كخطوات منفصلة بنفس الرتبة؛ فالنية محلّها القلب عند البدء، والدلك والفور صفتان ملازمتان لغسل الأعضاء، كما أن الفقه المالكي يميّز بدقّة بين فرضية الأركان السبعة وبين حكم تنكيس أو ترتيب الأعضاء المغسولة.
        </div>
      </div>

      {/* 7 Numbered Cards Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-7 gap-3">
        {obligations.map((item) => {
          const isSelected = item.id === selectedObligation.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setSelectedId(item.id)}
              aria-pressed={isSelected}
              data-testid={`obligation-card-${item.number}`}
              className={`text-right p-4 rounded-2xl border transition-all flex flex-col justify-between min-h-[120px] focus:outline-none focus:ring-2 focus:ring-siraj-gold ${
                isSelected
                  ? 'bg-siraj-emerald text-white border-siraj-gold shadow-gold scale-[1.02]'
                  : 'bg-white text-siraj-text border-siraj-sage hover:border-siraj-gold/60 hover:bg-siraj-cream/50'
              }`}
            >
              <div className="flex items-center justify-between w-full mb-2">
                <span
                  className={`w-7 h-7 rounded-lg flex items-center justify-center text-xs font-extrabold ${
                    isSelected
                      ? 'bg-siraj-gold text-siraj-emerald-dark'
                      : 'bg-siraj-sage text-siraj-emerald'
                  }`}
                >
                  {item.number}
                </span>
                {isSelected && <CheckCircle2 className="w-4 h-4 text-siraj-gold" />}
              </div>
              <div>
                <h4 className="font-bold text-sm sm:text-base leading-snug">{item.title}</h4>
                <p
                  className={`text-xs mt-1 line-clamp-2 ${
                    isSelected ? 'text-siraj-sage' : 'text-siraj-muted'
                  }`}
                >
                  {item.shortDesc}
                </p>
              </div>
            </button>
          );
        })}
      </div>

      {/* Selected Obligation Inspection Card */}
      {selectedObligation && (
        <div
          className="card-surface p-6 sm:p-8 border-2 border-siraj-gold/40 bg-white"
          data-testid="selected-obligation-detail"
        >
          <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-siraj-sage">
            <div className="flex items-center gap-3">
              <span className="w-10 h-10 rounded-xl bg-siraj-emerald text-siraj-gold font-extrabold text-lg flex items-center justify-center shadow-sm">
                {selectedObligation.number}
              </span>
              <div>
                <span className="text-xs font-bold text-siraj-muted">
                  الفرض رقم {selectedObligation.number} من 7 في الملخّص
                </span>
                <h4 className="text-2xl font-extrabold text-siraj-emerald">
                  {selectedObligation.title}
                </h4>
              </div>
            </div>
            <span className="badge-gold">فرض واجب في المذهب المالكي</span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mt-6">
            <div className="md:col-span-2 space-y-4">
              <div>
                <h5 className="text-xs font-bold uppercase tracking-wider text-siraj-muted mb-1 flex items-center gap-1.5">
                  <BookOpen className="w-4 h-4 text-siraj-emerald" />
                  الشرح المبسّط
                </h5>
                <p className="text-base sm:text-lg text-siraj-text leading-relaxed font-medium">
                  {selectedObligation.detailedExplanation}
                </p>
              </div>

              <div className="p-4 rounded-xl bg-siraj-cream border border-siraj-sage">
                <h5 className="text-xs font-bold text-siraj-emerald mb-1 flex items-center gap-1.5">
                  <Sparkles className="w-4 h-4 text-siraj-gold-dark" />
                  تذكير عملي للمتعلّم
                </h5>
                <p className="text-sm text-siraj-text leading-relaxed">
                  {selectedObligation.reminder}
                </p>
              </div>
            </div>

            <div className="p-5 rounded-xl bg-siraj-sage/40 border border-siraj-sage flex flex-col justify-between space-y-4">
              <div>
                <h5 className="text-xs font-bold text-siraj-emerald mb-2 flex items-center gap-1.5">
                  <Info className="w-4 h-4 text-siraj-emerald" />
                  موضعه وصفته في الملخّص
                </h5>
                <p className="text-sm text-siraj-text leading-relaxed">
                  {selectedObligation.positionNote}
                </p>
              </div>

              <div className="pt-3 border-t border-siraj-sage flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const idx = obligations.findIndex((o) => o.id === selectedObligation.id);
                    const prevIdx = (idx - 1 + obligations.length) % obligations.length;
                    setSelectedId(obligations[prevIdx].id);
                  }}
                  className="text-xs font-bold text-siraj-emerald hover:underline px-2 py-1"
                >
                  السابق
                </button>
                <span className="text-xs text-siraj-muted">
                  {selectedObligation.number} / {obligations.length}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    const idx = obligations.findIndex((o) => o.id === selectedObligation.id);
                    const nextIdx = (idx + 1) % obligations.length;
                    setSelectedId(obligations[nextIdx].id);
                  }}
                  className="text-xs font-bold text-siraj-emerald hover:underline px-2 py-1"
                >
                  التالي
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
