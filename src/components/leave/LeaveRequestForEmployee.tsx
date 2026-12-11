import React, { useEffect, useMemo, useState } from 'react';
import { CalendarDays, Loader2 } from 'lucide-react';
import ReactSelect from 'react-select';
import { Label } from '@/components/ui/label';
import axiosInstance from '@/lib/axios';
import moment from '@/lib/moment-setup';
import { cn } from '@/lib/utils';
import { WEEK_DAYS, type WorkingPattern } from '@/lib/working-pattern';
import { humanise } from '@/pages/myHr/components/ui';
import LeaveRequestForm, {
  DEFAULT_HOURS_PER_DAY,
  toClock,
  type ExistingLeave
} from './LeaveRequestForm';

export interface EmployeeOption {
  value: string;
  label: string;
}

const currentHolidayYear = () => {
  const year = moment().year();
  return `${year}-${year + 1}`;
};

const holidayYearOptions = (backward = 5, forward = 2) => {
  const year = moment().year();
  const years: string[] = [];
  for (let i = backward; i > 0; i--) years.push(`${year - i}-${year - i + 1}`);
  years.push(`${year}-${year + 1}`);
  for (let i = 1; i <= forward; i++) years.push(`${year + i}-${year + i + 1}`);
  return years.reverse();
};

/** Signed hh:mm, since the balance can go below zero. */
const clock = (hours?: number) => {
  const value = Number(hours || 0);
  return `${value < 0 ? '-' : ''}${toClock(Math.abs(value))}`;
};

interface Props {
  employeeOptions: EmployeeOption[];
  onSubmitted: () => void | Promise<void>;
}

/**
 * The employee leave request form, for a manager or admin booking leave on
 * someone's behalf: pick the employee, and the form works off their working
 * pattern, their leave on record and their balance - the same form they see
 * on My HR, without the notice period.
 */
const LeaveRequestForEmployee: React.FC<Props> = ({ employeeOptions, onSubmitted }) => {
  const [employee, setEmployee] = useState<EmployeeOption | null>(null);
  const [formYear, setFormYear] = useState(currentHolidayYear());
  const [pattern, setPattern] = useState<WorkingPattern | null>(null);
  const [leaves, setLeaves] = useState<ExistingLeave[]>([]);
  const [balanceRemaining, setBalanceRemaining] = useState(0);
  const [loading, setLoading] = useState(false);

  const years = useMemo(() => holidayYearOptions(), []);
  const userId = employee?.value;

  // The employee's pattern and every leave they have on record.
  useEffect(() => {
    if (!userId) {
      setPattern(null);
      setLeaves([]);
      return;
    }
    let cancelled = false;
    setLoading(true);
    Promise.all([
      axiosInstance.get(`/leave/working-pattern/${userId}`),
      axiosInstance.get('/leave', { params: { userId, limit: 'all' } })
    ])
      .then(([patternRes, leaveRes]) => {
        if (cancelled) return;
        setPattern(patternRes.data?.data?.pattern || null);
        const data = leaveRes.data?.data?.result || leaveRes.data?.data || [];
        setLeaves(Array.isArray(data) ? data : []);
      })
      .catch((error) => {
        console.error('Failed to load the employee leave record:', error);
        if (!cancelled) {
          setPattern(null);
          setLeaves([]);
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [userId]);

  // Balance remaining for the year being booked: (carry forward + accrued) - (taken + booked).
  useEffect(() => {
    if (!userId) {
      setBalanceRemaining(0);
      return;
    }
    let cancelled = false;
    axiosInstance
      .get(`/holidays?userId=${userId}&year=${formYear}&limit=all`)
      .then((res) => {
        if (cancelled) return;
        const data = res.data?.data?.result || res.data?.data || [];
        const record: any = Array.isArray(data)
          ? data.find((item: any) => item.year === formYear)
          : data?.year === formYear
            ? data
            : null;
        setBalanceRemaining(
          record
            ? (record.carryForward || 0) +
                (record.holidayAccured || 0) -
                ((record.usedHours || 0) + (record.bookedHours || 0))
            : 0
        );
      })
      .catch(() => {
        if (!cancelled) setBalanceRemaining(0);
      });
    return () => {
      cancelled = true;
    };
  }, [userId, formYear]);

  const patternWeek = WEEK_DAYS.map((day) => {
    if (!pattern) return { day, working: true, hours: DEFAULT_HOURS_PER_DAY };
    const entry = pattern.days?.find((d) => d.day === day);
    const hours = entry?.isWorkingDay ? Number(entry.hours) || 0 : 0;
    return { day, working: hours > 0, hours };
  });

  return (
    <div className="space-y-5">
      <div>
        <Label className="mb-1 block">Employee</Label>
        <ReactSelect
          options={employeeOptions}
          value={employee}
          onChange={(option) => setEmployee(option)}
          placeholder="Select employee..."
          isClearable
          styles={{ menu: (base: any) => ({ ...base, zIndex: 60 }) }}
        />
      </div>

      {userId && (
        <div className="space-y-2 rounded-lg border border-slate-200 bg-slate-50 p-3">
          {loading ? (
            <div className="flex items-center gap-2 text-sm text-black">
              <Loader2 className="h-4 w-4 animate-spin" /> Loading leave record...
            </div>
          ) : (
            <>
              <div className="flex flex-wrap items-center gap-2">
                <CalendarDays className="h-4 w-4 text-medicareLink" />
                <span className="mr-1 text-sm font-semibold text-black">
                  {pattern
                    ? `Pattern ${pattern.patternId}: ${pattern.name}`
                    : `No working pattern - each day counts as ${DEFAULT_HOURS_PER_DAY} hours`}
                </span>
                {pattern &&
                  patternWeek
                    .filter((day) => day.working)
                    .map((day) => (
                      <span
                        key={day.day}
                        className="rounded-md border border-slate-200 bg-white px-2 py-0.5 text-xs font-medium text-black"
                      >
                        {humanise(day.day).slice(0, 3)} {toClock(day.hours)}
                      </span>
                    ))}
              </div>
              <p className="text-sm text-black">
                Balance remaining ({formYear}):{' '}
                <span
                  className={cn('font-semibold', balanceRemaining < 0 && 'text-red-600')}
                >
                  {clock(balanceRemaining)}
                </span>
              </p>
            </>
          )}
        </div>
      )}

      <LeaveRequestForm
        userId={userId}
        workingPattern={pattern}
        leaves={leaves}
        balanceRemaining={balanceRemaining}
        yearOptions={years}
        defaultYear={formYear}
        onYearChange={setFormYear}
        noticeDays={0}
        owner="their"
        onSubmitted={async () => {
          setEmployee(null);
          await onSubmitted();
        }}
      />
    </div>
  );
};

export default LeaveRequestForEmployee;
