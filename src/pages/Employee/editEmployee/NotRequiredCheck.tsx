import { AlertTriangle } from 'lucide-react';
import { Checkbox } from '@/components/ui/checkbox';

// Schedule checks an employee can be marked "Not Required" for - the same keys
// the server uses (SCHEDULE_CHECK_KEYS on the User model).
export type ScheduleCheckKey =
  | 'rtw'
  | 'visa'
  | 'dbs'
  | 'passport'
  | 'immigration'
  | 'appraisal'
  | 'spot'
  | 'induction'
  | 'qa'
  | 'disciplinary'
  | 'supervision';

interface NotRequiredCheckProps {
  checkKey: ScheduleCheckKey;
  /** The check's name as shown on the tab, e.g. "Right To Work". */
  label: string;
  value: ScheduleCheckKey[];
  onChange: (next: ScheduleCheckKey[]) => void;
  isSaving?: boolean;
}

/**
 * A "Not Required" box for one schedule check. Ticking it leaves the employee
 * out of that check's schedule list, sidebar count and matrix.
 */
export const NotRequiredCheck = ({
  checkKey,
  label,
  value,
  onChange,
  isSaving
}: NotRequiredCheckProps) => {
  const checked = value.includes(checkKey);
  const id = `not-required-${checkKey}`;

  return (
    <div className="space-y-2">
      <label
        htmlFor={id}
        className="flex w-fit cursor-pointer items-center gap-2 text-sm font-medium text-black"
      >
        <Checkbox
          id={id}
          checked={checked}
          disabled={isSaving}
          onCheckedChange={(next) =>
            onChange(
              next
                ? [...value.filter((k) => k !== checkKey), checkKey]
                : value.filter((k) => k !== checkKey)
            )
          }
        />
        Not Required
      </label>

      {checked && (
        <div className="flex items-start gap-2 rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-800">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>
            {label} is marked as not required for this employee. They will not
            appear in the {label} schedule check list or count until this is
            unticked.
          </span>
        </div>
      )}
    </div>
  );
};

export default NotRequiredCheck;
