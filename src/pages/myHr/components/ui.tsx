import React from 'react';
import moment from '@/lib/moment-setup';

/* ------------------------------------------------------------------ */
/* Formatting helpers                                                   */
/* ------------------------------------------------------------------ */

/**
 * Countries, nationalities and a few other selects are stored as slugs -
 * "united-kingdom", "british". The record is read-only here, so the slug is
 * turned back into its display form rather than matched against an option list.
 */
export const humanise = (value?: string | null): string => {
  if (!value || typeof value !== 'string') return '';
  return value
    .replace(/[-_]+/g, ' ')
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/\b\w/g, (char) => char.toUpperCase());
};

export const formatDate = (value?: any): string => {
  if (!value) return '';
  const parsed = moment(value);
  return parsed.isValid() ? parsed.format('DD MMM YYYY') : '';
};

export const formatLongDate = (value?: any): string => {
  if (!value) return '';
  const parsed = moment(value);
  return parsed.isValid() ? parsed.format('ddd, DD MMM YYYY') : '';
};

export const formatYesNo = (value?: any): string => {
  if (value === true || value === 'yes' || value === 'Yes') return 'Yes';
  if (value === false || value === 'no' || value === 'No') return 'No';
  return '';
};

/** Bank and account numbers are shown, but only the last four digits of them. */
export const maskTail = (value?: string | null, visible = 4): string => {
  if (!value) return '';
  const text = String(value).trim();
  if (text.length <= visible) return text;
  const dots = '•'.repeat(Math.min(text.length - visible, 8));
  return `${dots}${text.slice(-visible)}`;
};

/* ------------------------------------------------------------------ */
/* Layout primitives                                                    */
/* ------------------------------------------------------------------ */

interface SectionProps {
  icon?: any;
  title: string;
  description?: string;
  action?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}

/** A titled white panel. Every read-only block on My HR is one of these. */
export const Section: React.FC<SectionProps> = ({
  icon: Icon,
  title,
  description,
  action,
  children,
  className = ''
}) => (
  <section
    className={`overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm ${className}`}
  >
    <header className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-slate-50/70 px-5 py-3.5">
      <div className="flex items-center gap-3">
        {Icon && (
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-medicareLink/10 text-medicareLink">
            <Icon className="h-4 w-4" strokeWidth={1.9} />
          </span>
        )}
        <div>
          <h3 className="text-[13px] font-semibold uppercase tracking-wide text-black">
            {title}
          </h3>
          {description && (
            <p className="mt-0.5 text-xs text-black">{description}</p>
          )}
        </div>
      </div>
      {action}
    </header>
    <div className="p-5">{children}</div>
  </section>
);

interface FieldGridProps {
  children: React.ReactNode;
  columns?: 1 | 2 | 3;
  className?: string;
}

export const FieldGrid: React.FC<FieldGridProps> = ({
  children,
  columns = 3,
  className = ''
}) => {
  const layout =
    columns === 1
      ? 'grid-cols-1'
      : columns === 2
        ? 'grid-cols-1 sm:grid-cols-2'
        : 'grid-cols-1 sm:grid-cols-2 xl:grid-cols-3';

  return (
    <dl className={`grid gap-x-6 gap-y-5 ${layout} ${className}`}>{children}</dl>
  );
};

interface FieldProps {
  label: string;
  value?: React.ReactNode;
  /** Spans the full width of its grid - addresses, notes, long answers. */
  wide?: boolean;
  /** Renders line breaks in the stored text. */
  multiline?: boolean;
}

/**
 * One read-only value. An empty field still prints its label: on an HR record,
 * "we hold nothing here" is information, and a silently dropped row is not.
 */
export const Field: React.FC<FieldProps> = ({
  label,
  value,
  wide = false,
  multiline = false
}) => {
  const isEmpty =
    value === undefined ||
    value === null ||
    value === '' ||
    (Array.isArray(value) && value.length === 0);

  return (
    <div className={wide ? 'sm:col-span-2 xl:col-span-3' : ''}>
      <dt className="text-[11px] font-semibold uppercase tracking-wider text-black">
        {label}
      </dt>
      <dd
        className={`mt-1 text-sm ${
          isEmpty ? 'italic text-black' : 'font-medium text-black'
        } ${multiline ? 'whitespace-pre-wrap leading-relaxed' : 'break-words'}`}
      >
        {isEmpty ? 'Not provided' : value}
      </dd>
    </div>
  );
};

/** A list of short values - designations, departments, working days. */
export const ChipList: React.FC<{
  items: string[];
  tone?: 'theme' | 'slate';
}> = ({ items, tone = 'theme' }) => {
  if (!items || items.length === 0) {
    return <span className="text-sm italic text-black">Not provided</span>;
  }

  return (
    <div className="flex flex-wrap gap-1.5">
      {items.map((item) => (
        <span
          key={item}
          className={`inline-flex items-center rounded-md px-2 py-0.5 text-xs font-medium ${
            tone === 'theme'
              ? 'bg-medicareLink/10 text-medicareLink'
              : 'bg-slate-100 text-black'
          }`}
        >
          {item}
        </span>
      ))}
    </div>
  );
};

/** A yes/no answer that reads at a glance, for declarations and checks. */
export const BooleanPill: React.FC<{
  value?: any;
  trueLabel?: string;
  falseLabel?: string;
}> = ({ value, trueLabel = 'Yes', falseLabel = 'No' }) => {
  if (value === undefined || value === null || value === '') {
    return <span className="text-sm italic text-black">Not answered</span>;
  }

  const isTrue = value === true || value === 'yes' || value === 'Yes';

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-md px-2 py-0.5 text-xs font-semibold ${
        isTrue ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-black'
      }`}
    >
      <span
        className={`h-1.5 w-1.5 rounded-full ${
          isTrue ? 'bg-emerald-500' : 'bg-slate-400'
        }`}
      />
      {isTrue ? trueLabel : falseLabel}
    </span>
  );
};

interface EmptyStateProps {
  icon?: any;
  title: string;
  description?: string;
  action?: React.ReactNode;
  className?: string;
}

export const EmptyState: React.FC<EmptyStateProps> = ({
  icon: Icon,
  title,
  description,
  action,
  className = ''
}) => (
  <div
    className={`flex flex-col items-center justify-center rounded-lg border border-dashed border-slate-200 bg-slate-50/60 px-6 py-12 text-center ${className}`}
  >
    {Icon && (
      <span className="mb-3 flex h-11 w-11 items-center justify-center rounded-full bg-white text-black shadow-sm">
        <Icon className="h-5 w-5" strokeWidth={1.8} />
      </span>
    )}
    <p className="text-sm font-semibold text-black">{title}</p>
    {description && (
      <p className="mt-1 max-w-sm text-xs leading-relaxed text-black">
        {description}
      </p>
    )}
    {action && <div className="mt-4">{action}</div>}
  </div>
);

/**
 * The reminder that nothing on these pages can be changed from here. Shown once
 * per page, at the foot of the content rather than over it.
 */
export const ReadOnlyNotice: React.FC<{ children?: React.ReactNode }> = ({
  children
}) => (
  <p className="px-1 text-xs leading-relaxed text-black">
    {children}
  </p>
);
