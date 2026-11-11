import { defineCollection, z } from 'astro:content';

const lessonsCollection = defineCollection({
  type: 'content',
  schema: z.object({
    id: z.string(),
    titleAr: z.string(),
    category: z.string(),
    categorySlug: z.string(),
    module: z.string(),
    madhhab: z.enum(['maliki']).optional(),
    difficulty: z.enum(['مبتدئ', 'متوسط', 'متقدم']),
    description: z.string(),
    durationMinutes: z.number(),
    objectives: z.array(z.string()),
    keywords: z.array(z.string()),
    reviewStatus: z.enum(['draft', 'in_review', 'approved']),
    reviewNotice: z.string().optional(),
    reviewerName: z.string().optional(),
    reviewedAt: z.string().optional(),
    published: z.boolean(),
    isPreviewDemo: z.boolean().optional(),
    tunisianExplanation: z
      .object({
        title: z.string(),
        content: z.string(),
        disclaimer: z.string(),
      })
      .optional(),
    keyConcepts: z
      .array(
        z.object({
          term: z.string(),
          definition: z.string(),
        })
      )
      .optional(),
    obligationsSummary: z
      .array(
        z.object({
          number: z.number(),
          id: z.string(),
          title: z.string(),
          shortDesc: z.string(),
          detailedExplanation: z.string(),
          reminder: z.string(),
          positionNote: z.string(),
        })
      )
      .optional(),
    sources: z.array(
      z.object({
        title: z.string(),
        author: z.string().optional(),
        url: z.string().optional(),
        reference: z.string().optional(),
        note: z.string().optional(),
      })
    ),
    videoId: z.string().optional(),
    videoUrl: z.string().optional(),
    audioUrl: z.string().optional(),
    quiz: z.array(
      z.object({
        id: z.string(),
        question: z.string(),
        options: z.array(z.string()),
        correctAnswer: z.string(),
        explanation: z.string(),
      })
    ),
  }),
});

export const collections = {
  lessons: lessonsCollection,
};
