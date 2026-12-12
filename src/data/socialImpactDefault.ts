/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { SocialImpactContent } from '../types';

export const LOCKED_PROPOSED_LABEL = 'Proposed CSR Program';

export const HONESTY_REMINDER_TEXT =
  'Do not add claims, partners, testimonials, photos, or results that are not real.';

export const SOCIAL_IMPACT_LIMITS = {
  singleLine: 120,
  listItem: 200,
  tablePlan: 240,
  multiLine: 800,
} as const;

export const DEFAULT_SOCIAL_IMPACT_CONTENT: SocialImpactContent = {
  header: {
    title: 'Social Impact',
    subtitle: 'Beyond business, creating social impact.',
    proposed_label: 'Proposed CSR Program',
    notice:
      'The program below is a proposal created as part of the Creative Industry course (D4 Media Production, Universitas Negeri Surabaya). It has not been carried out yet. No activities, partners, participants, or results are claimed.',
  },
  glance: {
    label: 'At a glance (planned)',
    items: [
      { id: 'glance-1', label: 'Status', value: 'Proposed' },
      { id: 'glance-2', label: 'Sessions', value: 'Four' },
      { id: 'glance-3', label: 'Session length', value: 'About 90 minutes' },
      { id: 'glance-4', label: 'Planned class size', value: '20 to 30 participants' },
      { id: 'glance-5', label: 'SDG', value: '4 · Quality Education' },
    ],
  },
  commitment: {
    heading: 'Our Social Commitment',
    body: 'Imaginiv is a student creative agency. We work with content, visuals, and stories, so we see every day how easily information spreads online and how many people are never taught to use digital tools safely and confidently. We commit to using our creative skills to help young people learn, not only to promote ourselves.',
  },
  program: {
    heading: 'Our CSR Program',
    name: 'Imaginers Digital Basics',
    background_label: 'Background',
    background:
      "Many students use smartphones and social media daily, yet are rarely taught how to check whether information is true, protect their personal data, respect other people's work, or use digital tools to create something useful.",
    problems_label: 'Problem we want to address',
    problems: [
      {
        id: 'prob-1',
        text: 'Limited basic digital skills beyond entertainment and chatting',
      },
      {
        id: 'prob-2',
        text: 'Difficulty recognizing hoaxes and misleading content',
      },
      {
        id: 'prob-3',
        text: 'Low awareness of privacy, consent, and copyright online',
      },
    ],
  },
  objectives: {
    heading: 'Objectives & Beneficiaries',
    objectives_label: 'Objectives',
    objectives: [
      {
        id: 'obj-1',
        text: 'Teach basic digital and creative skills through short hands-on training',
      },
      {
        id: 'obj-2',
        text: 'Build digital literacy: checking information, protecting data, and using content ethically',
      },
      {
        id: 'obj-3',
        text: 'Provide free learning materials that anyone can reuse',
      },
    ],
    beneficiaries_label: 'Target beneficiaries',
    beneficiaries: 'Junior and senior high school students around Surabaya.',
    planned_size_label: 'Planned size',
    planned_size: 'One class of about 20 to 30 participants per cohort.',
  },
  activities: {
    heading: 'Program Activities',
    format:
      'Planned format: four sessions of about 90 minutes each, in person or online.',
    stages: [
      {
        id: 'stage-1',
        stage: 'Preparation',
        plan: 'Contact a school or community, confirm their needs, prepare modules and a simple pre-test',
      },
      {
        id: 'stage-2',
        stage: 'Session 1: Digital Basics',
        plan: 'Safe and productive use of devices, search, and common apps',
      },
      {
        id: 'stage-3',
        stage: 'Session 2: Digital Literacy',
        plan: 'Spotting hoaxes, checking sources, reading headlines critically',
      },
      {
        id: 'stage-4',
        stage: 'Session 3: Digital Ethics',
        plan: 'Privacy, personal data, consent, copyright, and responsible use of AI tools',
      },
      {
        id: 'stage-5',
        stage: 'Session 4: Create and Share',
        plan: 'Participants make a simple poster or short post using free tools, with feedback from the team',
      },
      {
        id: 'stage-6',
        stage: 'Evaluation',
        plan: 'Post-test and feedback form, then module improvements',
      },
    ],
    facilitator_note:
      'Imaginiv members act as facilitators, with guidance from lecturers where needed.',
  },
  impact: {
    heading: 'Expected Social Impact',
    items: [
      {
        id: 'imp-1',
        label: 'Output',
        text: 'A set of training modules, one class held per cohort, and participant works (poster or short post)',
      },
      {
        id: 'imp-2',
        label: 'Outcome',
        text: 'Participants are expected to improve in recognizing misleading information, protecting personal data, and using basic digital tools, as measured by pre-test and post-test comparison',
      },
      {
        id: 'imp-3',
        label: 'Long-term impact',
        text: 'A more critical, safer, and more capable young generation online, which supports their learning and future opportunities',
      },
    ],
  },
  sdgs: {
    heading: 'SDGs Alignment',
    badge: 'SDG 4 · Quality Education',
    explanation:
      'The program supports Target 4.4 (relevant skills among youth, including ICT skills) by giving students practical digital skills, and it supports inclusive access to learning through free materials.',
  },
  sustainability: {
    heading: 'Program Sustainability',
    items: [
      {
        id: 'sust-1',
        text: 'Modules are published openly so other schools, teachers, and students can reuse them',
      },
      {
        id: 'sust-2',
        text: 'A facilitator guide lets future Imaginiv members or other student groups run the class',
      },
      {
        id: 'sust-3',
        text: 'Low-cost design: free tools, simple venues, and no specialized equipment',
      },
      {
        id: 'sust-4',
        text: 'Evaluation results are used to improve each new cohort',
      },
    ],
    partnership_note:
      'Future partnerships with schools or campus programs are planned, but no partnership exists yet.',
  },
};

export function cloneSocialImpactContent(content: SocialImpactContent): SocialImpactContent {
  return {
    header: { ...content.header },
    glance: {
      ...content.glance,
      items: content.glance.items.map((item) => ({ ...item })),
    },
    commitment: { ...content.commitment },
    program: {
      ...content.program,
      problems: content.program.problems.map((item) => ({ ...item })),
    },
    objectives: {
      ...content.objectives,
      objectives: content.objectives.objectives.map((item) => ({ ...item })),
    },
    activities: {
      ...content.activities,
      stages: content.activities.stages.map((item) => ({ ...item })),
    },
    impact: {
      ...content.impact,
      items: content.impact.items.map((item) => ({ ...item })),
    },
    sdgs: { ...content.sdgs },
    sustainability: {
      ...content.sustainability,
      items: content.sustainability.items.map((item) => ({ ...item })),
    },
  };
}

/**
 * Strips script/style blocks, HTML tags, and control characters so all content remains plain text.
 */
export function sanitizePlainText(raw: unknown, maxLength?: number): string {
  if (typeof raw !== 'string') return '';

  let clean = raw
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]*>/g, ' ')
    .replace(/\u0000/g, '')
    .replace(/[\r\n\t]+/g, ' ')
    .replace(/\s{2,}/g, ' ')
    .trim();

  if (typeof maxLength === 'number' && maxLength > 0 && clean.length > maxLength) {
    clean = clean.slice(0, maxLength).trim();
  }

  return clean;
}

function sanitizePreservingNewlines(raw: unknown, maxLength?: number): string {
  if (typeof raw !== 'string') return '';

  let clean = raw
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]*>/g, ' ')
    .replace(/\u0000/g, '')
    .replace(/\r\n/g, '\n')
    .trim();

  if (typeof maxLength === 'number' && maxLength > 0 && clean.length > maxLength) {
    clean = clean.slice(0, maxLength).trim();
  }

  return clean;
}

function safeNonEmptyText(
  raw: unknown,
  fallback: string,
  maxLength: number,
  allowMultiline = false
): string {
  const cleaned = allowMultiline
    ? sanitizePreservingNewlines(raw, maxLength)
    : sanitizePlainText(raw, maxLength);
  return cleaned.length > 0 ? cleaned : fallback;
}

function normalizeTextList(
  raw: unknown,
  fallback: { id: string; text: string }[],
  prefix: string,
  maxLength: number
): { id: string; text: string }[] {
  if (!Array.isArray(raw)) {
    return fallback.map((item) => ({ ...item }));
  }

  const normalized = raw
    .map((entry, idx) => {
      if (!entry || typeof entry !== 'object') return null;
      const obj = entry as Record<string, unknown>;
      const id = sanitizePlainText(obj.id, 60) || `${prefix}-${idx + 1}`;
      const text = sanitizePlainText(obj.text, maxLength);
      if (!text) return null;
      return { id, text };
    })
    .filter((item): item is { id: string; text: string } => item !== null);

  return normalized.length > 0 ? normalized : fallback.map((item) => ({ ...item }));
}

/**
 * Normalizes untrusted/partial data into a safe, complete SocialImpactContent object.
 * Guarantees locked Proposed CSR Program label and non-empty notice fallback.
 */
export function normalizeSocialImpactContent(raw: unknown): SocialImpactContent {
  if (!raw || typeof raw !== 'object') {
    return cloneSocialImpactContent(DEFAULT_SOCIAL_IMPACT_CONTENT);
  }

  const data = raw as Record<string, any>;
  const d = DEFAULT_SOCIAL_IMPACT_CONTENT;

  const rawStages = Array.isArray(data.activities?.stages)
    ? data.activities.stages
        .map((entry: any, idx: number) => {
          if (!entry || typeof entry !== 'object') return null;
          const id = sanitizePlainText(entry.id, 60) || `stage-${idx + 1}`;
          const stage = sanitizePlainText(entry.stage, SOCIAL_IMPACT_LIMITS.singleLine);
          const plan = sanitizePlainText(entry.plan, SOCIAL_IMPACT_LIMITS.tablePlan);
          if (!stage || !plan) return null;
          return { id, stage, plan };
        })
        .filter((item: any): item is { id: string; stage: string; plan: string } => item !== null)
    : [];

  const rawImpact = Array.isArray(data.impact?.items)
    ? data.impact.items
        .map((entry: any, idx: number) => {
          if (!entry || typeof entry !== 'object') return null;
          const id = sanitizePlainText(entry.id, 60) || `imp-${idx + 1}`;
          const label = sanitizePlainText(entry.label, SOCIAL_IMPACT_LIMITS.singleLine);
          const text = sanitizePlainText(entry.text, SOCIAL_IMPACT_LIMITS.multiLine);
          if (!label || !text) return null;
          return { id, label, text };
        })
        .filter((item: any): item is { id: string; label: string; text: string } => item !== null)
    : [];

  const rawGlanceItems = Array.isArray(data.glance?.items)
    ? data.glance.items
        .map((entry: any, idx: number) => {
          if (!entry || typeof entry !== 'object') return null;
          const id = sanitizePlainText(entry.id, 60) || `glance-${idx + 1}`;
          const label = sanitizePlainText(entry.label, SOCIAL_IMPACT_LIMITS.singleLine);
          const value = sanitizePlainText(entry.value, SOCIAL_IMPACT_LIMITS.singleLine);
          if (!label || !value) return null;
          return { id, label, value };
        })
        .filter((item: any): item is { id: string; label: string; value: string } => item !== null)
        .slice(0, 5)
    : [];

  return {
    header: {
      title: safeNonEmptyText(data.header?.title, d.header.title, SOCIAL_IMPACT_LIMITS.singleLine),
      subtitle: safeNonEmptyText(
        data.header?.subtitle,
        d.header.subtitle,
        SOCIAL_IMPACT_LIMITS.singleLine
      ),
      proposed_label: LOCKED_PROPOSED_LABEL,
      notice: safeNonEmptyText(
        data.header?.notice,
        d.header.notice,
        SOCIAL_IMPACT_LIMITS.multiLine,
        true
      ),
    },
    glance: {
      label: safeNonEmptyText(
        data.glance?.label,
        d.glance.label,
        SOCIAL_IMPACT_LIMITS.singleLine
      ),
      items:
        rawGlanceItems.length >= 3 && rawGlanceItems.length <= 5
          ? rawGlanceItems
          : d.glance.items.map((item) => ({ ...item })),
    },
    commitment: {
      heading: safeNonEmptyText(
        data.commitment?.heading,
        d.commitment.heading,
        SOCIAL_IMPACT_LIMITS.singleLine
      ),
      body: safeNonEmptyText(
        data.commitment?.body,
        d.commitment.body,
        SOCIAL_IMPACT_LIMITS.multiLine,
        true
      ),
    },
    program: {
      heading: safeNonEmptyText(
        data.program?.heading,
        d.program.heading,
        SOCIAL_IMPACT_LIMITS.singleLine
      ),
      name: safeNonEmptyText(data.program?.name, d.program.name, SOCIAL_IMPACT_LIMITS.singleLine),
      background_label: safeNonEmptyText(
        data.program?.background_label,
        d.program.background_label,
        SOCIAL_IMPACT_LIMITS.singleLine
      ),
      background: safeNonEmptyText(
        data.program?.background,
        d.program.background,
        SOCIAL_IMPACT_LIMITS.multiLine,
        true
      ),
      problems_label: safeNonEmptyText(
        data.program?.problems_label,
        d.program.problems_label,
        SOCIAL_IMPACT_LIMITS.singleLine
      ),
      problems: normalizeTextList(
        data.program?.problems,
        d.program.problems,
        'prob',
        SOCIAL_IMPACT_LIMITS.listItem
      ),
    },
    objectives: {
      heading: safeNonEmptyText(
        data.objectives?.heading,
        d.objectives.heading,
        SOCIAL_IMPACT_LIMITS.singleLine
      ),
      objectives_label: safeNonEmptyText(
        data.objectives?.objectives_label,
        d.objectives.objectives_label,
        SOCIAL_IMPACT_LIMITS.singleLine
      ),
      objectives: normalizeTextList(
        data.objectives?.objectives,
        d.objectives.objectives,
        'obj',
        SOCIAL_IMPACT_LIMITS.listItem
      ),
      beneficiaries_label: safeNonEmptyText(
        data.objectives?.beneficiaries_label,
        d.objectives.beneficiaries_label,
        SOCIAL_IMPACT_LIMITS.singleLine
      ),
      beneficiaries: safeNonEmptyText(
        data.objectives?.beneficiaries,
        d.objectives.beneficiaries,
        SOCIAL_IMPACT_LIMITS.multiLine,
        true
      ),
      planned_size_label: safeNonEmptyText(
        data.objectives?.planned_size_label,
        d.objectives.planned_size_label,
        SOCIAL_IMPACT_LIMITS.singleLine
      ),
      planned_size: safeNonEmptyText(
        data.objectives?.planned_size,
        d.objectives.planned_size,
        SOCIAL_IMPACT_LIMITS.multiLine,
        true
      ),
    },
    activities: {
      heading: safeNonEmptyText(
        data.activities?.heading,
        d.activities.heading,
        SOCIAL_IMPACT_LIMITS.singleLine
      ),
      format: safeNonEmptyText(
        data.activities?.format,
        d.activities.format,
        SOCIAL_IMPACT_LIMITS.multiLine,
        true
      ),
      stages:
        rawStages.length > 0
          ? rawStages
          : d.activities.stages.map((item) => ({ ...item })),
      facilitator_note: safeNonEmptyText(
        data.activities?.facilitator_note,
        d.activities.facilitator_note,
        SOCIAL_IMPACT_LIMITS.multiLine,
        true
      ),
    },
    impact: {
      heading: safeNonEmptyText(
        data.impact?.heading,
        d.impact.heading,
        SOCIAL_IMPACT_LIMITS.singleLine
      ),
      items:
        rawImpact.length > 0
          ? rawImpact
          : d.impact.items.map((item) => ({ ...item })),
    },
    sdgs: {
      heading: safeNonEmptyText(
        data.sdgs?.heading,
        d.sdgs.heading,
        SOCIAL_IMPACT_LIMITS.singleLine
      ),
      badge: safeNonEmptyText(data.sdgs?.badge, d.sdgs.badge, SOCIAL_IMPACT_LIMITS.singleLine),
      explanation: safeNonEmptyText(
        data.sdgs?.explanation,
        d.sdgs.explanation,
        SOCIAL_IMPACT_LIMITS.multiLine,
        true
      ),
    },
    sustainability: {
      heading: safeNonEmptyText(
        data.sustainability?.heading,
        d.sustainability.heading,
        SOCIAL_IMPACT_LIMITS.singleLine
      ),
      items: normalizeTextList(
        data.sustainability?.items,
        d.sustainability.items,
        'sust',
        SOCIAL_IMPACT_LIMITS.listItem
      ),
      partnership_note: safeNonEmptyText(
        data.sustainability?.partnership_note,
        d.sustainability.partnership_note,
        SOCIAL_IMPACT_LIMITS.multiLine,
        true
      ),
    },
  };
}

export interface SocialImpactValidationResult {
  valid: boolean;
  errors: Record<string, string>;
  firstErrorKey: string | null;
  sanitized: SocialImpactContent;
}

/**
 * Validates and sanitizes all fields from the admin editor form.
 * Rejects empty/whitespace-only fields and enforces max character lengths.
 */
export function validateAndSanitizeSocialImpact(
  draft: SocialImpactContent
): SocialImpactValidationResult {
  const errors: Record<string, string> = {};
  let firstErrorKey: string | null = null;

  const setError = (key: string, msg: string) => {
    if (!errors[key]) {
      errors[key] = msg;
    }
    if (!firstErrorKey) {
      firstErrorKey = key;
    }
  };

  const checkSingle = (key: string, raw: string, label: string): string => {
    const cleaned = sanitizePlainText(raw);
    if (!cleaned) {
      setError(key, `${label} is required.`);
      return '';
    }
    if (cleaned.length > SOCIAL_IMPACT_LIMITS.singleLine) {
      setError(
        key,
        `${label} must be at most ${SOCIAL_IMPACT_LIMITS.singleLine} characters.`
      );
      return cleaned.slice(0, SOCIAL_IMPACT_LIMITS.singleLine);
    }
    return cleaned;
  };

  const checkMulti = (
    key: string,
    raw: string,
    label: string,
    customRequiredMsg?: string
  ): string => {
    const cleaned = sanitizePreservingNewlines(raw);
    if (!cleaned) {
      setError(key, customRequiredMsg || `${label} is required.`);
      return '';
    }
    if (cleaned.length > SOCIAL_IMPACT_LIMITS.multiLine) {
      setError(
        key,
        `${label} must be at most ${SOCIAL_IMPACT_LIMITS.multiLine} characters.`
      );
      return cleaned.slice(0, SOCIAL_IMPACT_LIMITS.multiLine);
    }
    return cleaned;
  };

  const sanitized: SocialImpactContent = {
    header: {
      title: checkSingle('header.title', draft.header.title, 'Page title'),
      subtitle: checkSingle('header.subtitle', draft.header.subtitle, 'Subtitle'),
      proposed_label: LOCKED_PROPOSED_LABEL,
      notice: checkMulti(
        'header.notice',
        draft.header.notice,
        'Notice',
        'The proposed-program notice is required.'
      ),
    },
    glance: {
      label: checkSingle('glance.label', draft.glance.label, 'At a glance heading'),
      items: draft.glance.items.map((item, idx) => {
        const label = sanitizePlainText(item.label);
        const value = sanitizePlainText(item.value);
        const labelKey = `glance.items.${item.id}.label`;
        const valueKey = `glance.items.${item.id}.value`;

        if (!label) {
          setError(labelKey, `Glance item ${idx + 1} label is required.`);
        } else if (label.length > SOCIAL_IMPACT_LIMITS.singleLine) {
          setError(
            labelKey,
            `Glance item ${idx + 1} label must be at most ${SOCIAL_IMPACT_LIMITS.singleLine} characters.`
          );
        }

        if (!value) {
          setError(valueKey, `Glance item ${idx + 1} value is required.`);
        } else if (value.length > SOCIAL_IMPACT_LIMITS.singleLine) {
          setError(
            valueKey,
            `Glance item ${idx + 1} value must be at most ${SOCIAL_IMPACT_LIMITS.singleLine} characters.`
          );
        }

        return {
          id: sanitizePlainText(item.id, 60) || `glance-${idx + 1}`,
          label: label.slice(0, SOCIAL_IMPACT_LIMITS.singleLine),
          value: value.slice(0, SOCIAL_IMPACT_LIMITS.singleLine),
        };
      }),
    },
    commitment: {
      heading: checkSingle(
        'commitment.heading',
        draft.commitment.heading,
        'Commitment heading'
      ),
      body: checkMulti('commitment.body', draft.commitment.body, 'Commitment text'),
    },
    program: {
      heading: checkSingle('program.heading', draft.program.heading, 'Program heading'),
      name: checkSingle('program.name', draft.program.name, 'Program name'),
      background_label: checkSingle(
        'program.background_label',
        draft.program.background_label,
        'Background label'
      ),
      background: checkMulti(
        'program.background',
        draft.program.background,
        'Background text'
      ),
      problems_label: checkSingle(
        'program.problems_label',
        draft.program.problems_label,
        'Problems label'
      ),
      problems: draft.program.problems.map((item, idx) => {
        const text = sanitizePlainText(item.text);
        const key = `program.problems.${item.id}.text`;
        if (!text) {
          setError(key, `Problem item ${idx + 1} is required.`);
        } else if (text.length > SOCIAL_IMPACT_LIMITS.listItem) {
          setError(
            key,
            `Problem item ${idx + 1} must be at most ${SOCIAL_IMPACT_LIMITS.listItem} characters.`
          );
        }
        return {
          id: sanitizePlainText(item.id, 60) || `prob-${idx + 1}`,
          text: text.slice(0, SOCIAL_IMPACT_LIMITS.listItem),
        };
      }),
    },
    objectives: {
      heading: checkSingle(
        'objectives.heading',
        draft.objectives.heading,
        'Objectives heading'
      ),
      objectives_label: checkSingle(
        'objectives.objectives_label',
        draft.objectives.objectives_label,
        'Objectives label'
      ),
      objectives: draft.objectives.objectives.map((item, idx) => {
        const text = sanitizePlainText(item.text);
        const key = `objectives.objectives.${item.id}.text`;
        if (!text) {
          setError(key, `Objective ${idx + 1} is required.`);
        } else if (text.length > SOCIAL_IMPACT_LIMITS.listItem) {
          setError(
            key,
            `Objective ${idx + 1} must be at most ${SOCIAL_IMPACT_LIMITS.listItem} characters.`
          );
        }
        return {
          id: sanitizePlainText(item.id, 60) || `obj-${idx + 1}`,
          text: text.slice(0, SOCIAL_IMPACT_LIMITS.listItem),
        };
      }),
      beneficiaries_label: checkSingle(
        'objectives.beneficiaries_label',
        draft.objectives.beneficiaries_label,
        'Target beneficiaries label'
      ),
      beneficiaries: checkMulti(
        'objectives.beneficiaries',
        draft.objectives.beneficiaries,
        'Target beneficiaries'
      ),
      planned_size_label: checkSingle(
        'objectives.planned_size_label',
        draft.objectives.planned_size_label,
        'Planned size label'
      ),
      planned_size: checkMulti(
        'objectives.planned_size',
        draft.objectives.planned_size,
        'Planned size'
      ),
    },
    activities: {
      heading: checkSingle(
        'activities.heading',
        draft.activities.heading,
        'Activities heading'
      ),
      format: checkMulti(
        'activities.format',
        draft.activities.format,
        'Planned format'
      ),
      stages: draft.activities.stages.map((row, idx) => {
        const stage = sanitizePlainText(row.stage);
        const plan = sanitizePlainText(row.plan);
        const stageKey = `activities.stages.${row.id}.stage`;
        const planKey = `activities.stages.${row.id}.plan`;

        if (!stage) {
          setError(stageKey, `Row ${idx + 1} stage is required.`);
        } else if (stage.length > SOCIAL_IMPACT_LIMITS.singleLine) {
          setError(
            stageKey,
            `Row ${idx + 1} stage must be at most ${SOCIAL_IMPACT_LIMITS.singleLine} characters.`
          );
        }

        if (!plan) {
          setError(planKey, `Row ${idx + 1} plan is required.`);
        } else if (plan.length > SOCIAL_IMPACT_LIMITS.tablePlan) {
          setError(
            planKey,
            `Row ${idx + 1} plan must be at most ${SOCIAL_IMPACT_LIMITS.tablePlan} characters.`
          );
        }

        return {
          id: sanitizePlainText(row.id, 60) || `stage-${idx + 1}`,
          stage: stage.slice(0, SOCIAL_IMPACT_LIMITS.singleLine),
          plan: plan.slice(0, SOCIAL_IMPACT_LIMITS.tablePlan),
        };
      }),
      facilitator_note: checkMulti(
        'activities.facilitator_note',
        draft.activities.facilitator_note,
        'Facilitator note'
      ),
    },
    impact: {
      heading: checkSingle('impact.heading', draft.impact.heading, 'Impact heading'),
      items: draft.impact.items.map((item, idx) => {
        const label = sanitizePlainText(item.label);
        const text = sanitizePlainText(item.text);
        const labelKey = `impact.items.${item.id}.label`;
        const textKey = `impact.items.${item.id}.text`;

        if (!label) {
          setError(labelKey, `Impact row ${idx + 1} label is required.`);
        } else if (label.length > SOCIAL_IMPACT_LIMITS.singleLine) {
          setError(
            labelKey,
            `Impact row ${idx + 1} label must be at most ${SOCIAL_IMPACT_LIMITS.singleLine} characters.`
          );
        }

        if (!text) {
          setError(textKey, `Impact row ${idx + 1} description is required.`);
        } else if (text.length > SOCIAL_IMPACT_LIMITS.multiLine) {
          setError(
            textKey,
            `Impact row ${idx + 1} description must be at most ${SOCIAL_IMPACT_LIMITS.multiLine} characters.`
          );
        }

        return {
          id: sanitizePlainText(item.id, 60) || `imp-${idx + 1}`,
          label: label.slice(0, SOCIAL_IMPACT_LIMITS.singleLine),
          text: text.slice(0, SOCIAL_IMPACT_LIMITS.multiLine),
        };
      }),
    },
    sdgs: {
      heading: checkSingle('sdgs.heading', draft.sdgs.heading, 'SDGs heading'),
      badge: checkSingle('sdgs.badge', draft.sdgs.badge, 'SDGs badge'),
      explanation: checkMulti(
        'sdgs.explanation',
        draft.sdgs.explanation,
        'SDGs explanation'
      ),
    },
    sustainability: {
      heading: checkSingle(
        'sustainability.heading',
        draft.sustainability.heading,
        'Sustainability heading'
      ),
      items: draft.sustainability.items.map((item, idx) => {
        const text = sanitizePlainText(item.text);
        const key = `sustainability.items.${item.id}.text`;
        if (!text) {
          setError(key, `Sustainability item ${idx + 1} is required.`);
        } else if (text.length > SOCIAL_IMPACT_LIMITS.listItem) {
          setError(
            key,
            `Sustainability item ${idx + 1} must be at most ${SOCIAL_IMPACT_LIMITS.listItem} characters.`
          );
        }
        return {
          id: sanitizePlainText(item.id, 60) || `sust-${idx + 1}`,
          text: text.slice(0, SOCIAL_IMPACT_LIMITS.listItem),
        };
      }),
      partnership_note: checkMulti(
        'sustainability.partnership_note',
        draft.sustainability.partnership_note,
        'Partnership note'
      ),
    },
  };

  if (sanitized.glance.items.length < 3 || sanitized.glance.items.length > 5) {
    setError('glance.items', 'At a glance must contain between 3 and 5 items.');
  }
  if (sanitized.program.problems.length === 0) {
    setError('program.problems', 'At least one problem item is required.');
  }
  if (sanitized.objectives.objectives.length === 0) {
    setError('objectives.objectives', 'At least one objective is required.');
  }
  if (sanitized.activities.stages.length === 0) {
    setError('activities.stages', 'At least one activity stage row is required.');
  }
  if (sanitized.impact.items.length === 0) {
    setError('impact.items', 'At least one expected impact item is required.');
  }
  if (sanitized.sustainability.items.length === 0) {
    setError('sustainability.items', 'At least one sustainability item is required.');
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
    firstErrorKey,
    sanitized,
  };
}
