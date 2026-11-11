import type { QuizQuestion } from '@/types';

export interface QuestionEvaluation {
  questionId: string;
  question: string;
  selectedOption: string | undefined;
  correctOption: string;
  isCorrect: boolean;
  explanation: string;
}

export interface QuizScoreSummary {
  score: number;
  total: number;
  percentage: number;
  passed: boolean;
  evaluations: QuestionEvaluation[];
}

export function evaluateQuizAttempt(
  questions: QuizQuestion[],
  selectedAnswers: Record<string, string>
): QuizScoreSummary {
  if (!questions || questions.length === 0) {
    return {
      score: 0,
      total: 0,
      percentage: 0,
      passed: false,
      evaluations: [],
    };
  }

  let score = 0;
  const evaluations: QuestionEvaluation[] = questions.map((q) => {
    const selectedOption = selectedAnswers[q.id];
    const isCorrect = selectedOption === q.correctAnswer;
    if (isCorrect) {
      score += 1;
    }
    return {
      questionId: q.id,
      question: q.question,
      selectedOption,
      correctOption: q.correctAnswer,
      isCorrect,
      explanation: q.explanation,
    };
  });

  const total = questions.length;
  const percentage = Math.round((score / total) * 100);

  return {
    score,
    total,
    percentage,
    passed: percentage >= 65,
    evaluations,
  };
}
