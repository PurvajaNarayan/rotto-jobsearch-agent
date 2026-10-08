import 'server-only';
import { z } from 'zod';
import type { Vocabulary } from './vocabulary';

/*
 * Matching rules:
 *  - Different fields combine with AND (role AND city AND seniority ...).
 *  - Within a list, any value may match (OR): roles, seniorities, cities, degrees, schools, company_types.
 *  - Skills are the exception: every listed skill is required (AND).
 *  - If `unsupported` is not empty, the search returns no results.
 */

export function filtersSchema(v: Vocabulary) {
  const oneOf = (values: string[]) => z.enum(values as [string, ...string[]]);

  return z
    .object({
      roles: z.array(oneOf(v.roles)).max(13).default([]),
      engineers_only: z.boolean().default(false),
      seniorities: z.array(oneOf(v.seniorities)).max(4).default([]),
      cities: z.array(oneOf(v.cities)).max(10).default([]),
      skills: z.array(oneOf(v.skills)).max(10).default([]),
      company_types: z.array(oneOf(v.companyTypes)).max(2).default([]),
      degrees: z.array(oneOf(v.degrees)).max(5).default([]),
      schools: z.array(oneOf(v.schools)).max(13).default([]),
      open_to_work: z.boolean().nullable().default(null),
      min_years: z.number().int().min(0).max(50).nullable().default(null),
      max_years: z.number().int().min(0).max(50).nullable().default(null),
      unsupported: z.array(z.string().max(100)).max(10).default([]),
    })
    .strict(); // reject any field we didn't define
}

export type Filters = z.infer<ReturnType<typeof filtersSchema>>;

// JSON Schema for the LLM tool call: same fields, with the allowed values listed.
export function filtersToolSchema(v: Vocabulary) {
  const list = (values: string[], description: string) => ({
    type: 'array',
    items: { type: 'string', enum: values },
    description,
  });

  return {
    type: 'object',
    properties: {
      roles: list(v.roles, 'Job roles named in the brief. Empty if no role is named.'),
      engineers_only: {
        type: 'boolean',
        description: 'True when the brief says "<technology> engineers" without naming a specific role.',
      },
      seniorities: list(v.seniorities, 'Exact seniority levels named. "senior" means only senior, never staff.'),
      cities: list(v.cities, 'Cities named in the brief.'),
      skills: list(v.skills, 'Skills the candidate must ALL have, including "X experience" when X is a skill.'),
      company_types: list(v.companyTypes, 'Has worked at this type of company, in any past or current job.'),
      degrees: list(v.degrees, 'Degrees named, e.g. "with a PhD".'),
      schools: list(v.schools, 'Schools named, e.g. "studied at Stanford".'),
      open_to_work: {
        type: ['boolean', 'null'],
        description: 'true only if the brief asks for people open to work, otherwise null.',
      },
      min_years: { type: ['integer', 'null'], description: 'Minimum years of experience, e.g. "5+ years" → 5.' },
      max_years: { type: ['integer', 'null'], description: 'Maximum years of experience, if stated.' },
      unsupported: {
        type: 'array',
        items: { type: 'string' },
        description:
          'Requirements in the brief that none of the fields above can express (languages, visa, salary, a city or skill not in the lists). Short phrases.',
      },
    },
    required: [
      'roles', 'engineers_only', 'seniorities', 'cities', 'skills', 'company_types',
      'degrees', 'schools', 'open_to_work', 'min_years', 'max_years', 'unsupported',
    ],
    additionalProperties: false,
  };
}