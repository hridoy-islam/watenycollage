// An employee's type - shown as Employee Status - and a job's type share
// these values, so recruiting from a job carries its type across as is.
export const EMPLOYEE_TYPES = ['Full Time', 'Part Time', 'Contractual'] as const;

export const EMPLOYEE_TYPE_OPTIONS = EMPLOYEE_TYPES.map((t) => ({
  value: t,
  label: t
}));

/**
 * The options for a select, plus the current value when it is not one of
 * them - a job saved before the type was a dropdown can hold free text.
 */
export const employeeTypeOptionsWith = (current?: string | null) =>
  current && !EMPLOYEE_TYPES.includes(current as (typeof EMPLOYEE_TYPES)[number])
    ? [...EMPLOYEE_TYPE_OPTIONS, { value: current, label: current }]
    : EMPLOYEE_TYPE_OPTIONS;
