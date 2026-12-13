import 'dotenv/config'
import { PrismaClient } from '../lib/generated/prisma/client'
import { PrismaPg } from '@prisma/adapter-pg'

// ─── Helpers ──────────────────────────────────────────────────────────────────

function toSlug(title: string) {
  return title
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
}

// ─── Tree definition ──────────────────────────────────────────────────────────
// Items with `children` → categories (intermediate nodes)
// Items without `children` → programmes (leaf nodes)
//
// `pageContent` is a flexible map of section-label → string[].
// Add any new sections in the future without schema changes, e.g.:
//   pageContent: { 'Who this is for': [...], 'What you will learn': [...], 'Prerequisites': [...] }

interface ProgrammeLeaf {
  title: string
  description: string
  pageContent?: Record<string, string[]>
}

interface CategoryBranch {
  title: string
  heading?: string
  description?: string
  children: (CategoryBranch | ProgrammeLeaf)[]
}

type TreeNode = CategoryBranch | ProgrammeLeaf

function isCategory(node: TreeNode): node is CategoryBranch {
  return 'children' in node
}

// ─── Shared content blocks ────────────────────────────────────────────────────

const INTERVIEW_CONTENT: Record<string, string[]> = {
  'Who this is for': ['Job seekers preparing for interviews'],
  'What you will learn': [
    'Answering common interview questions',
    'Confidence and body language',
    'Professional communication',
    'Mock interview practice',
  ],
}

const CV_CONTENT: Record<string, string[]> = {
  'Who this is for': ['Individuals applying for jobs'],
  'What you will learn': [
    'Writing professional CVs',
    'Structuring experience and skills',
    'Tailoring CVs for roles',
    'Cover letter basics',
  ],
}

const ASSIGNMENT_CONTENT: Record<string, string[]> = {
  'Who this is for': ['Students in schools, colleges, or universities'],
  'What you will learn': [
    'Structuring assignments',
    'Academic writing style',
    'Referencing and clarity',
    'Critical thinking skills',
  ],
}

const THESIS_CONTENT: Record<string, string[]> = {
  'Who this is for': ['Undergraduate and postgraduate students'],
  'What you will learn': [
    'Structuring a thesis',
    'Research writing skills',
    'Academic language',
    'Editing and proofreading',
  ],
}

const UCAS_CONTENT: Record<string, string[]> = {
  'Who this is for': [
    'Students applying to UK universities through UCAS',
    'Applicants preparing personal statements for undergraduate courses',
    'International students needing support with academic and professional writing',
    'Anyone looking to strengthen their application and stand out to universities',
  ],
  'What you will learn': [
    'How to structure a clear, compelling personal statement',
    'Writing about your academic background, achievements, and goals effectively',
    'Techniques to highlight your skills, experience, and motivation',
    'Using appropriate academic tone and language',
    'Editing, proofreading, and refining your statement',
    'Strategies to make your application stand out to admissions tutors',
  ],
}

// ─── Tree ─────────────────────────────────────────────────────────────────────

const TREE: TreeNode[] = [
  {
    title: 'Exam Preparation',
    children: [
      {
        title: 'IELTS',
        heading: 'Achieve Your Dream Score with Expert IELTS Preparation!',
        description: 'Join our personalised IELTS courses and boost your Reading, Writing, Listening, and Speaking skills with proven strategies, practice tests, and professional guidance. Whether it\'s for study, work, migration or naturalisation, we help you reach your target score confidently',
        children: [
          {
            title: 'IELTS General Training',
            description: '',
            pageContent: {
              'Who this is for': [
                'Individuals applying for migration or work visas',
                'Learners needing everyday English skills',
                'Those not planning academic study',
              ],
              'What you will learn': [
                'Practical reading and writing skills',
                'Everyday listening and speaking',
                'Letter writing and real-life communication',
                'Exam strategies and time management',
              ],
            },
          },
          {
            title: 'IELTS General Training UKVI',
            description: '',
            pageContent: {
              'Who this is for': [
                'Individuals applying for UK visas requiring Secure English Test (SELT)',
              ],
              'What you will learn': [
                'Same skills as IELTS General Training',
                'UKVI-specific exam preparation',
                'Test-day confidence and procedures',
              ],
            },
          },
          {
            title: 'IELTS Academic Training',
            description: '',
            pageContent: {
              'Who this is for': [
                'Students applying to universities',
                'Professionals seeking academic registration',
              ],
              'What you will learn': [
                'Academic reading and essay writing',
                'Lecture-based listening skills',
                'Structured speaking responses',
                'Task 1 report writing and Task 2 essays',
              ],
            },
          },
          {
            title: 'IELTS Academic Training UKVI',
            description: '',
            pageContent: {
              'Who this is for': [
                'Students applying for UK universities requiring UKVI IELTS',
              ],
              'What you will learn': [
                'Academic English skills',
                'UKVI exam format and expectations',
                'Advanced writing and speaking strategies',
              ],
            },
          },
        ],
      },
      {
        title: 'PTE',
        heading: 'Master the PTE and Unlock Global Opportunities!',
        description: 'Prepare with our expert-led PTE courses, sharpen your Listening, Reading, Writing, and Speaking skills, and achieve the scores you need for study, work, migration or naturalisation. Personalized practice, real exam strategies, and full support every step of the way.',
        children: [
          {
            title: 'PTE Academic',
            description: '',
            pageContent: {
              'Who this is for': [
                'Students and professionals applying for study or migration',
              ],
              'What you will learn': [
                'Computer-based test strategies',
                'Integrated skills (speaking, writing, reading, listening)',
                'Time management techniques',
                'Practice with real exam formats',
              ],
            },
          },
          {
            title: 'PTE Academic UKVI',
            description: '',
            pageContent: {
              'Who this is for': ['UK visa applicants requiring PTE Academic UKVI'],
              'What you will learn': [
                'Full PTE Academic skills',
                'UKVI compliance preparation',
                'Scoring techniques and mock practice',
              ],
            },
          },
          {
            title: 'PTE Core',
            description: '',
            pageContent: {
              'Who this is for': ['Individuals applying for migration (e.g., Canada)'],
              'What you will learn': [
                'Everyday English communication',
                'Listening and speaking fluency',
                'Reading and writing for practical use',
                'Test strategies and scoring tips',
              ],
            },
          },
        ],
      },
      {
        title: 'LanguageCert',
        heading: 'Excel in English with LanguageCert Preparation!',
        description: 'Boost your Listening, Reading, Writing, and Speaking skills with our tailored LanguageCert courses. Practice real exam tasks, learn effective strategies, and gain the confidence to succeed—whether for work, study, or settlement in the UK',
        children: [
          {
            title: 'LanguageCert ESOL SELT (A1-B1)',
            description: '',
            pageContent: {
              'Who this is for': [
                'Individuals applying for UK visas requiring a Secure English Language Test (SELT)',
                'Learners at beginner to intermediate levels (A1–B1)',
                'Those applying for spouse/partner visas, extensions, or settlement',
                'Anyone needing to prove basic English skills for living in the UK',
              ],
              'What you will learn': [
                'Essential speaking and listening skills for everyday communication',
                'Practical English for real-life situations in the UK',
                'Confidence in handling exam tasks and questions',
                'Test format, timing, and proven exam strategies',
              ],
            },
          },
          {
            title: 'LanguageCert General SELT / LanguageCert General',
            description: '',
            pageContent: {
              'Who this is for': [
                'Individuals applying for UK visas requiring a Secure English Language Test (SELT)',
                'Learners who need to prove their English level for work',
                'Candidates looking for a flexible and accessible alternative to other English tests',
                'Adults at various levels (A1 to C1, depending on visa or requirement)',
              ],
              'What you will learn': [
                'Practical English skills in speaking, listening, reading, and writing',
                'Real-life communication for everyday and professional situations',
                'Understanding of the LanguageCert exam format and structure',
                'Confidence in completing tasks under timed conditions',
                'Proven strategies to achieve your target level and pass the SELT exam',
              ],
            },
          },
          {
            title: 'LanguageCert Academic SELT / LanguageCert Academic',
            description: '',
            pageContent: {
              'Who this is for': [
                'Students applying to UK universities requiring a Secure English Language Test (SELT)',
                'Individuals needing to prove academic English for study visas',
                'Learners aiming to study at undergraduate or postgraduate level',
                'Candidates looking for a flexible alternative to IELTS Academic UKVI',
              ],
              'What you will learn': [
                'Academic reading skills for articles, reports, and research texts',
                'Structured academic writing, including essays and reports',
                'Listening skills for lectures and academic discussions',
                'Speaking skills for formal academic communication',
                'Full understanding of the LanguageCert Academic exam format and requirements',
                'Proven strategies to perform confidently under exam conditions',
              ],
            },
          },
        ],
      },
      {
        title: 'OET Preparation',
        description:
          'Prepare for the OET exam with confidence through expert-led training designed for healthcare professionals. Develop the communication skills you need for real clinical environments, patient interactions, professional writing, and workplace scenarios while mastering proven exam strategies to achieve your required score.',
        pageContent: {
          'Who this is for': ['Healthcare professionals (Medicine and Nursing)'],
          'What you will learn': [
            'Medical communication skills',
            'Writing referral letters and reports',
            'Patient interaction and role-plays',
            'OET exam techniques',
          ],
        },
      },
    ],
  },
  {
    title: 'ESOL Preparation & General English',
    description:
      'Speak, Understand, and Thrive in English! Our ESOL and General English courses help you build real-life communication skills, improve your confidence, and master everyday English for work, study, or social life. Learn at your own pace with practical lessons and interactive practice.',
    pageContent: {
      'Who this is for': [
        'Beginners to advanced learners',
        'Individuals improving everyday English',
      ],
      'What you will learn': [
        'Speaking, listening, reading, writing',
        'Grammar and vocabulary',
        'Real-life communication skills',
        'Confidence in daily interactions',
      ],
    },
  },
  {
    title: 'English for Careers',
    heading: 'English That Works for Your Job!',
    description: 'Learn the English you actually use at work—whether it\'s healthcare, business, hospitality, or interviews—and gain the confidence to succeed every day.',
    children: [
      {
        title: 'English for Healthcare Professionals',
        description: '',
        pageContent: {
          'Who this is for': ['Doctors, nurses, and healthcare workers'],
          'What you will learn': [
            'Medical terminology',
            'Patient communication',
            'Professional writing (reports, notes)',
            'Workplace interaction skills',
          ],
        },
      },
      {
        title: 'English for Hospitality Staff (Hotels/Restaurants)',
        description: '',
        pageContent: {
          'Who this is for': ['Hotel, restaurant, and customer service staff'],
          'What you will learn': [
            'Customer communication',
            'Handling complaints and requests',
            'Professional speaking skills',
            'Workplace vocabulary',
          ],
        },
      },
      {
        title: 'Business English for Careers & Workplace Communication',
        description: '',
        pageContent: {
          'Who this is for': ['Professionals and job seekers'],
          'What you will learn': [
            'Email and report writing',
            'Meeting and presentation skills',
          ],
        },
      },
      {
        title: 'Interview Skills Coaching',
        children: [
          {
            title: 'Entry/Graduate Level - Single Coaching Session',
            description:
              'One 60-minute live session covering mock interview practice, answer structuring, English communication coaching, confidence building, and personalised feedback. Includes pre-session job description review and post-session written notes.',
            pageContent: INTERVIEW_CONTENT,
          },
          {
            title: 'Mid-Career Level - Single Coaching Session',
            description:
              'One 60-minute live session covering mock interview practice, answer structuring, English communication coaching, confidence building, and personalised feedback. Includes pre-session job description review and post-session written notes.',
            pageContent: INTERVIEW_CONTENT,
          },
          {
            title: 'Senior/Management Level - Single Coaching Session',
            description:
              'One 60-minute live session covering mock interview practice, answer structuring, English communication coaching, confidence building, and personalised feedback. Includes pre-session job description review and post-session written notes.',
            pageContent: INTERVIEW_CONTENT,
          },
          {
            title: 'Entry/Graduate Level - 90-Minute Intensive Session',
            description:
              'Deeper mock interview with CV and cover letter review, extended role play, detailed verbal and written feedback. Recommended for candidates with an interview coming up within a week.',
            pageContent: INTERVIEW_CONTENT,
          },
          {
            title: 'Mid-Career Level - 90-Minute Intensive Session',
            description:
              'Deeper mock interview with CV and cover letter review, extended role play, detailed verbal and written feedback. Recommended for candidates with an interview coming up within a week.',
            pageContent: INTERVIEW_CONTENT,
          },
          {
            title: 'Senior/Management - 90-Minute Intensive Session',
            description:
              'Deeper mock interview with CV and cover letter review, extended role play, detailed verbal and written feedback. Recommended for candidates with an interview coming up within a week.',
            pageContent: INTERVIEW_CONTENT,
          },
        ],
      },
      {
        title: 'CV Preparation Support',
        children: [
          {
            title: 'Entry/Graduate Level - CV Review with Written Feedback',
            description:
              "Review the candidate's existing CV and provide detailed written feedback on language, clarity, tone, UK formatting conventions, and ATS optimisation.",
            pageContent: CV_CONTENT,
          },
          {
            title: 'Mid-Career Level - CV Review with Written Feedback',
            description:
              "Review the candidate's existing CV and provide detailed written feedback on language, clarity, tone, UK formatting conventions, and ATS optimisation.",
            pageContent: CV_CONTENT,
          },
          {
            title: 'Senior/Management - CV Review with Written Feedback',
            description:
              "Review the candidate's existing CV and provide detailed written feedback on language, clarity, tone, UK formatting conventions, and ATS optimisation.",
            pageContent: CV_CONTENT,
          },
          {
            title: 'Entry/Graduate Level - Full CV Rewrite',
            description:
              "Rewrite the candidate's CV from scratch in polished professional UK English, based on their existing information and a brief consultation. Two rounds of revision included.",
            pageContent: CV_CONTENT,
          },
          {
            title: 'Mid-Career Level - Full CV Rewrite',
            description:
              "Rewrite the candidate's CV from scratch in polished professional UK English, based on their existing information and a brief consultation. Two rounds of revision included.",
            pageContent: CV_CONTENT,
          },
          {
            title: 'Senior/Management - Full CV Rewrite',
            description:
              "Rewrite the candidate's CV from scratch in polished professional UK English, based on their existing information and a brief consultation. Two rounds of revision included.",
            pageContent: CV_CONTENT,
          },
          {
            title: 'Cover Letter Writing',
            description:
              "A tailored, professionally written cover letter in UK English for a specific role. Based on the candidate's CV and job description. One round of revision included.",
            pageContent: CV_CONTENT,
          },
          {
            title: 'Entry/Graduate Level - Bundle Package',
            description:
              'CV rewrite + cover letter + one 60-minute interview coaching session. Best value combination for candidates starting a serious UK job search.',
            pageContent: CV_CONTENT,
          },
          {
            title: 'Mid-Career Level - Bundle Package',
            description:
              'CV rewrite + cover letter + one 60-minute interview coaching session. Best value combination for candidates starting a serious UK job search.',
            pageContent: CV_CONTENT,
          },
          {
            title: 'Senior/Management - Bundle Package',
            description:
              'CV rewrite + cover letter + one 60-minute interview coaching session. Best value combination for candidates starting a serious UK job search.',
            pageContent: CV_CONTENT,
          },
        ],
      },
    ],
  },
  {
    title: 'English for Academic Purposes',
    heading: 'Excel in Academia with Expert English Support',
    description: 'Master assignment and report writing, thesis preparation, academic presentations, and advanced writing skills. Our EAP courses give you the tools to write, speak, and present with confidence in any academic setting',
    children: [
      {
        title: 'Assignment / Report Writing',
        children: [
          {
            title: 'A-Level/Foundation - Assignment Coaching Session',
            description:
              "One focused session on the student's specific assignment: planning, structure, argument development, referencing, or draft review. Student brings their work; tutor guides improvement.",
            pageContent: ASSIGNMENT_CONTENT,
          },
          {
            title: 'Undergraduate - Assignment Coaching Session',
            description:
              "One focused session on the student's specific assignment: planning, structure, argument development, referencing, or draft review. Student brings their work; tutor guides improvement.",
            pageContent: ASSIGNMENT_CONTENT,
          },
          {
            title: 'Postgraduate - Assignment Coaching Session',
            description:
              "One focused session on the student's specific assignment: planning, structure, argument development, referencing, or draft review. Student brings their work; tutor guides improvement.",
            pageContent: ASSIGNMENT_CONTENT,
          },
        ],
      },
      {
        title: 'Thesis Writing',
        children: [
          {
            title: 'Undergraduate - Thesis Coaching Session',
            description:
              'Focused on one area of the thesis — e.g. research question, literature review planning, methodology justification, chapter structure, or writing feedback on a submitted section.',
            pageContent: THESIS_CONTENT,
          },
          {
            title: 'Masters - Thesis Coaching Session',
            description:
              'Focused on one area of the thesis — e.g. research question, literature review planning, methodology justification, chapter structure, or writing feedback on a submitted section.',
            pageContent: THESIS_CONTENT,
          },
          {
            title: 'PhD - Thesis Coaching Session',
            description:
              'Focused on one area of the thesis — e.g. research question, literature review planning, methodology justification, chapter structure, or writing feedback on a submitted section.',
            pageContent: THESIS_CONTENT,
          },
        ],
      },
      {
        title: 'Academic Presentations',
        description: '',
        pageContent: {
          'Who this is for': ['Students presenting in academic settings'],
          'What you will learn': [
            'Presentation structure',
            'Public speaking skills',
            'Visual aids (slides)',
            'Confidence and delivery',
          ],
        },
      },
      {
        title: 'Academic Writing Skills',
        description: '',
        pageContent: {
          'Who this is for': ['Students needing strong academic English'],
          'What you will learn': [
            'Essay writing',
            'Formal language',
            'Argument development',
            'Clarity and coherence',
          ],
        },
      },
      {
        title: 'Statement of Purpose (UCAS)',
        children: [
          {
            title: 'Initial Planning Session - Standard UK Universities',
            description:
              "Diagnostic session covering the student's course choice, motivations, experiences, and key selling points. Helps them identify what to include and how to structure their statement. Includes personalised written action plan.",
            pageContent: UCAS_CONTENT,
          },
          {
            title: 'Initial Planning Session - Russell Group/Oxbridge',
            description:
              "Diagnostic session covering the student's course choice, motivations, experiences, and key selling points. Helps them identify what to include and how to structure their statement. Includes personalised written action plan.",
            pageContent: UCAS_CONTENT,
          },
          {
            title: 'Draft Review Session - Standard UK Universities',
            description:
              'Student brings a completed draft; tutor reviews language, structure, authenticity, and admissions impact, then coaches improvements live. One follow-up written feedback note included.',
            pageContent: UCAS_CONTENT,
          },
          {
            title: 'Draft Review Session - Russell Group/Oxbridge',
            description:
              'Student brings a completed draft; tutor reviews language, structure, authenticity, and admissions impact, then coaches improvements live. One follow-up written feedback note included.',
            pageContent: UCAS_CONTENT,
          },
        ],
      },
    ],
  },
  {
    title: "Young Learners' Hub UK",
    heading: 'Building Strong English Skills for Every Stage of Learning',
    description: 'Our courses support young learners across Key Stages 1–4, GCSEs, and AS/A Levels, helping them excel in school, exams, and everyday communication with expert guidance and engaging lessons.',
    children: [
      {
        title: 'Key Stages 1-4',
        description: '',
        pageContent: {
          'Who this is for': ['School students in the UK'],
          'What you will learn': [
            'Curriculum-based English skills',
            'Reading, writing, and comprehension',
            'Grammar and vocabulary',
            'Exam preparation support',
          ],
        },
      },
      {
        title: 'GCSE',
        description: '',
        pageContent: {
          'Who this is for': ['Students preparing for GCSE exams'],
          'What you will learn': [
            'Exam techniques',
            'Reading and writing skills',
            'Literature analysis',
            'Structured answers',
          ],
        },
      },
      {
        title: 'AS Level',
        description: '',
        pageContent: {
          'Who this is for': ['Students in post-16 education'],
          'What you will learn': [
            'Advanced writing skills',
            'Critical analysis',
            'Exam preparation strategies',
          ],
        },
      },
      {
        title: 'A Level',
        description: '',
        pageContent: {
          'Who this is for': ['Students preparing for A Level exams'],
          'What you will learn': [
            'In-depth subject knowledge',
            'Essay writing and analysis',
            'Exam techniques',
          ],
        },
      },
    ],
  },
  {
    title: 'UK Tests',
    children: [
      {
        title: 'Life in the UK',
        description:
          'Prepare for Life in the UK with Confidence! Ace the Life in the UK Test with our expert-led courses. Learn key facts about British history, government, society, and culture, and practice real exam-style questions. Our structured lessons, quizzes, and tips help you pass confidently and take the next step toward UK citizenship.',
        pageContent: {
          'Who this is for': ['Individuals applying for UK citizenship or settlement'],
          'What you will learn': [
            'British history and culture',
            'Government and laws',
            'Practice questions and exam techniques',
          ],
        },
      },
      {
        title: 'Driving Theory Test',
        heading: 'Master the UK Driving Theory Test!',
        description: 'Prepare for the UK Driving Theory Test with interactive lessons and practice questions. Improve your understanding of road signs, rules, and hazard perception, and gain the confidence to pass the test on your first attempt. Perfect for learners of all levels preparing to drive in the UK.',
        children: [
          {
            title: '2-Hour First-Time Pass Course',
            description:
              'Covers both multiple-choice and hazard perception sections in a single focused session. Ideal for candidates who have already self-studied and need a final confidence boost.',
            pageContent: {
              'Who this is for': ['Learners preparing to drive in the UK'],
              'What you will learn': [
                'Road signs and rules',
                'Hazard perception',
                'Practice questions and mock tests',
              ],
            },
          },
        ],
      },
    ],
  },
]

// ─── Seed helpers ─────────────────────────────────────────────────────────────

async function seedNode(
  prisma: PrismaClient,
  node: TreeNode,
  parentCategoryId: string | null,
  order: number,
): Promise<void> {
  if (isCategory(node)) {
    const catSlug = toSlug(node.title)
    const existing = await prisma.programmeCategory.findFirst({
      where: { slug: catSlug, deletedAt: null },
      select: { id: true },
    })

    let categoryId: string
    if (existing) {
      await prisma.programmeCategory.update({
        where: { id: existing.id },
        data: {
          title: node.title,
          heading: node.heading ?? null,
          description: node.description ?? null,
          parentId: parentCategoryId,
          order,
        },
      })
      categoryId = existing.id
    } else {
      const created = await prisma.programmeCategory.create({
        data: {
          title: node.title,
          slug: catSlug,
          heading: node.heading ?? null,
          description: node.description ?? null,
          parentId: parentCategoryId,
          order,
        },
      })
      categoryId = created.id
    }

    for (let i = 0; i < node.children.length; i++) {
      await seedNode(prisma, node.children[i], categoryId, i)
    }

    console.log(`  📁 ${node.title}`)
  } else {
    const progSlug = toSlug(node.title)

    // Remove any stale category with the same slug (from a previous seed run)
    await prisma.programmeCategory.deleteMany({ where: { slug: progSlug } })

    const existing = await prisma.programme.findFirst({
      where: { slug: progSlug, deletedAt: null },
      select: { id: true },
    })

    const pageContent = node.pageContent ?? {}

    if (existing) {
      await prisma.programme.update({
        where: { id: existing.id },
        data: {
          title: node.title,
          description: node.description || `${node.title} programme.`,
          pageContent,
          categoryId: parentCategoryId,
          order,
        },
      })
    } else {
      await prisma.programme.create({
        data: {
          title: node.title,
          slug: progSlug,
          description: node.description || `${node.title} programme.`,
          pageContent,
          categoryId: parentCategoryId,
          deliveryTypes: ['live'],
          deliveryPricing: { live: 0 },
          price: 0,
          badge: '',
          imageUrl: '',
          featured: false,
          order,
        },
      })
    }

    console.log(`    📄 ${node.title}`)
  }
}

// ─── Main ─────────────────────────────────────────────────────────────────────

async function main() {
  const connectionString = process.env.DIRECT_URL || process.env.DATABASE_URL
  if (!connectionString) throw new Error('Missing DIRECT_URL or DATABASE_URL for Prisma seed')

  const adapter = new PrismaPg({ connectionString })
  const prisma = new PrismaClient({ adapter })

  console.log('Seeding programme tree...\n')

  for (let i = 0; i < TREE.length; i++) {
    await seedNode(prisma, TREE[i], null, i)
  }

  const catCount = await prisma.programmeCategory.count({ where: { deletedAt: null } })
  const progCount = await prisma.programme.count({ where: { deletedAt: null } })
  console.log(`\nDone — ${catCount} categories, ${progCount} programmes.`)

  await prisma.$disconnect()
}

main().catch((e) => {
  console.error(e)
  process.exit(1)
})
