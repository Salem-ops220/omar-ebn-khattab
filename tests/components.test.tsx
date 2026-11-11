import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import QuizEngine from '@/components/quizzes/QuizEngine';
import InteractiveObligationsSummary from '@/components/lessons/InteractiveObligationsSummary';
import ToolsHubClient from '@/components/tools/ToolsHubClient';
import { clearAllProgress, loadProgress } from '@/lib/progress';
import type { ObligationItem, QuizQuestion } from '@/types';

const OBLIGATIONS: ObligationItem[] = [
  {
    number: 1,
    id: 'niyyah',
    title: 'النية',
    shortDesc: 'قصد أداء الوضوء بالقلب.',
    detailedExplanation: 'النية هي قصد أداء الوضوء بالقلب. وهي من فرائض الوضوء في المذهب المالكي.',
    reminder: 'محل النية القلب.',
    positionNote: 'تُذكر أولاً في المتون.',
  },
  {
    number: 6,
    id: 'dalk',
    title: 'الدلك',
    shortDesc: 'إمرار اليد على العضو أثناء غسله.',
    detailedExplanation: 'الدلك هو إمرار اليد على العضو أثناء غسله بالماء، وفق ضوابطه في المذهب المالكي.',
    reminder: 'يكفي إمرار اليد مرة واحدة.',
    positionNote: 'صفة ملازمة للأعضاء المغسولة.',
  },
];

const QUESTIONS: QuizQuestion[] = [
  {
    id: 'q1',
    question: 'كم عدد فرائض الوضوء في المذهب المالكي؟',
    options: ['خمسة', 'سبعة', 'تسعة'],
    correctAnswer: 'سبعة',
    explanation: 'يذكر مختصر الأخضري سبعة فرائض للوضوء في المذهب المالكي.',
  },
  {
    id: 'q2',
    question: 'هل النية من فرائض الوضوء عند المالكية؟',
    options: ['نعم', 'لا'],
    correctAnswer: 'نعم',
    explanation: 'النية من الفرائض المذكورة في متن الأخضري.',
  },
];

describe('Interactive React Components', () => {
  beforeEach(() => {
    window.localStorage.clear();
    clearAllProgress();
  });

  it('InteractiveObligationsSummary switches obligations and displays jurisprudential ordering notice', () => {
    render(<InteractiveObligationsSummary obligations={OBLIGATIONS} />);

    expect(
      screen.getByText(/تنبيه فقهي مهم حول الترقيم والترتيب/i)
    ).toBeTruthy();

    // Initially displays Niyyah
    expect(screen.getByTestId('selected-obligation-detail').textContent).toContain(
      'النية هي قصد أداء الوضوء بالقلب'
    );

    // Click Dalk card (#6)
    fireEvent.click(screen.getByTestId('obligation-card-6'));
    expect(screen.getByTestId('selected-obligation-detail').textContent).toContain(
      'الدلك هو إمرار اليد على العضو أثناء غسله بالماء'
    );
  });

  it('QuizEngine submits answers, shows score, explanations, and saves best score locally', () => {
    render(
      <QuizEngine
        lessonSlug="maliki-wudu-obligations"
        lessonTitle="فرائض الوضوء السبعة في المذهب المالكي"
        categorySlug="maliki-fiqh"
        questions={QUESTIONS}
      />
    );

    // Select answers
    fireEvent.click(screen.getByLabelText('سبعة'));
    fireEvent.click(screen.getByLabelText('نعم'));

    // Submit quiz
    fireEvent.click(screen.getByTestId('submit-quiz-btn'));

    // Verify result summary and localStorage persistence
    const summary = screen.getByTestId('quiz-result-summary');
    expect(summary.textContent).toContain('نتيجتك: 2 من 2 (100%)');
    expect(screen.getByTestId('explanation-q1').textContent).toContain('مختصر الأخضري');

    const saved = loadProgress();
    expect(saved.quizResults['maliki-wudu-obligations']?.bestScore).toBe(2);
  });

  it('ToolsHubClient renders active Wudu Checklist and transparent planned states for Quran Search & Zakat Calculator', () => {
    render(
      <ToolsHubClient
        wuduObligations={OBLIGATIONS}
        wuduQuizQuestions={QUESTIONS}
      />
    );

    // Verify planned tools show transparent coming soon states
    expect(screen.getByTestId('planned-tool-quran-search').textContent).toContain('قريبًا');
    expect(screen.getByTestId('planned-tool-zakat-calculator').textContent).toContain('قريبًا');

    // Verify interactive Wudu checklist toggles studied state in localStorage
    const niyyahCheckbox = screen
      .getByTestId('checklist-item-niyyah')
      .querySelector('input[type="checkbox"]') as HTMLInputElement;
    expect(niyyahCheckbox.checked).toBe(false);

    fireEvent.click(niyyahCheckbox);
    expect(niyyahCheckbox.checked).toBe(true);
    expect(loadProgress().wuduChecklistStudied).toContain('niyyah');
  });
});
