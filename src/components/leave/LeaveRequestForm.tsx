import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  CalendarCheck,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  FileText,
  Loader2,
  Upload,
  X
} from 'lucide-react';
import ReactSelect from 'react-select';
import { z } from 'zod';
import DatePicker from 'react-datepicker';
import 'react-datepicker/dist/react-datepicker.css';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { useToast } from '@/components/ui/use-toast';
import axiosInstance from '@/lib/axios';
import moment from '@/lib/moment-setup';
import { cn } from '@/lib/utils';
import { WEEK_DAYS, parseHours, type WorkingPattern } from '@/lib/working-pattern';
import { humanise } from '@/pages/myHr/components/ui';

/** A leave already on record - enough to know which days are taken. */
export interface ExistingLeave {
  status?: string;
  startDate: string;
  endDate: string;
  leaveDays?: { leaveDate: string; duration?: number }[];
}

interface LeaveDayUI {
  leaveDate: Date;
  /** Kept as typed until blur, when it is tidied to hh:mm. */
  duration: string;
}

/** Used for every day when the staff member has no working pattern. */
export const DEFAULT_HOURS_PER_DAY = 8;

const leaveTypeOptions = [
  { value: 'holiday', label: 'Holiday' },
  { value: 'absence', label: 'Absence' },
  { value: 'sick', label: 'Sick Leave' },
  { value: 'family', label: 'Family Leave' }
];

/** Types that are taken out of the paid allowance. */
const PAID_TYPES = ['holiday', 'sick'];

/** 7.5 -> "07:30". Every hour figure is shown as hh:mm. */
export const toClock = (hours?: number | null) => {
  const totalMinutes = Math.round(Math.abs(Number(hours || 0)) * 60);
  const hh = String(Math.floor(totalMinutes / 60)).padStart(2, '0');
  const mm = String(totalMinutes % 60).padStart(2, '0');
  return `${hh}:${mm}`;
};

const dayKey = (value: any) => moment(value).format('YYYY-MM-DD');

/** The picked day as YYYY-MM-DD in the browser's calendar - what the server stores. */
const localDayKey = (date: Date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(
    date.getDate()
  ).padStart(2, '0')}`;

/** Midday, so a timezone shift either way cannot move the date. */
const atMidday = (value: Date) =>
  new Date(value.getFullYear(), value.getMonth(), value.getDate(), 12, 0, 0);

const reactSelectStyles = (hasError?: boolean) => ({
  control: (base: any) => ({
    ...base,
    minHeight: '38px',
    borderColor: hasError ? '#ef4444' : base.borderColor,
    '&:hover': { borderColor: hasError ? '#ef4444' : base.borderColor }
  }),
  menu: (base: any) => ({ ...base, zIndex: 60 }),
  menuPortal: (base: any) => ({ ...base, zIndex: 60 })
});

interface LeaveRequestFormProps {
  /** Whose leave this is. */
  userId?: string;
  workingPattern: WorkingPattern | null;
  /** The employee's leave on record, so taken days cannot be picked again. */
  leaves: ExistingLeave[];
  /** Paid allowance still left, in hours, for the "allowance left" figure. */
  balanceRemaining: number;
  yearOptions: string[];
  /** The holiday year the form starts on, and follows when it changes. */
  defaultYear: string;
  onYearChange?: (year: string) => void;
  /**
   * Days of notice a request needs. Employees booking their own leave give 15;
   * a manager or admin recording leave for someone can pick any day.
   */
  noticeDays?: number;
  /** "your" on the employee's own page, "their" when booking for someone. */
  owner?: 'your' | 'their';
  onSubmitted: (year: string) => void | Promise<void>;
}

/**
 * The leave request form: pick the days on a calendar (as a range or one by
 * one), each day worth its hours on the working pattern, then submit. Used by
 * employees on My HR and by managers and admins on Leave Approval.
 */
const LeaveRequestForm: React.FC<LeaveRequestFormProps> = ({
  userId,
  workingPattern,
  leaves,
  balanceRemaining,
  yearOptions,
  defaultYear,
  onYearChange,
  noticeDays = 0,
  owner = 'your',
  onSubmitted
}) => {
  const { toast } = useToast();

  const [formYear, setFormYear] = useState(defaultYear);
  const [selectedType, setSelectedType] = useState('');
  const [reason, setReason] = useState('');
  const [leaveDays, setLeaveDays] = useState<LeaveDayUI[]>([]);
  /** Range: two clicks mark the first and last day. Individual: each click toggles a day. */
  const [selectionMode, setSelectionMode] = useState<'range' | 'individual'>('range');
  /** In range mode, the first day clicked while waiting for the last. */
  const [rangeStart, setRangeStart] = useState<Date | undefined>(undefined);
  const [formErrors, setFormErrors] = useState<Record<string, string | undefined>>({});
  const [isSubmitting, setIsSubmitting] = useState(false);

  // ── Attachments (sick leave) ──
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [uploadedFiles, setUploadedFiles] = useState<{ name: string; url: string }[]>([]);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);

  /** The first day that may be requested: today plus the notice period. */
  const minDate = useMemo(
    () =>
      noticeDays > 0 ? moment().startOf('day').add(noticeDays, 'days').toDate() : undefined,
    [noticeDays]
  );

  const [calendarMonth, setCalendarMonth] = useState(() =>
    moment(minDate || new Date()).startOf('month')
  );

  const yearSelectOptions = useMemo(
    () => yearOptions.map((year) => ({ value: year, label: year })),
    [yearOptions]
  );

  // The form follows the year being viewed.
  useEffect(() => {
    setFormYear(defaultYear);
  }, [defaultYear]);

  /** Hours a given date is worth: its day on the pattern, else the default. */
  const hoursForDate = (date: Date | moment.Moment): number => {
    if (!workingPattern) return DEFAULT_HOURS_PER_DAY;
    const weekday = WEEK_DAYS[moment(date).isoWeekday() - 1];
    const entry = workingPattern.days?.find((d) => d.day === weekday);
    return entry?.isWorkingDay ? Number(entry.hours) || 0 : 0;
  };

  const isWorkingDay = (date: Date | moment.Moment) => hoursForDate(date) > 0;

  // Recalculate any picked days if the pattern arrives after they were chosen.
  useEffect(() => {
    setLeaveDays((prev) =>
      prev
        .filter((day) => isWorkingDay(day.leaveDate))
        .map((day) => ({ ...day, duration: toClock(hoursForDate(day.leaveDate)) }))
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [workingPattern]);

  // A different employee starts a fresh request.
  useEffect(() => {
    resetForm();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId]);

  /* ---------------------------------------------------------------- */
  /* Availability                                                      */
  /* ---------------------------------------------------------------- */

  /**
   * Every day already spoken for, keyed by date, so the calendar can answer
   * "is this day free?" without walking the list.
   */
  const takenDays = useMemo(() => {
    const map = new Map<string, string>();
    leaves.forEach((leave) => {
      const status = String(leave.status || 'pending').toLowerCase();
      if (status === 'rejected' || status === 'cancelled') return;

      if (Array.isArray(leave.leaveDays) && leave.leaveDays.length > 0) {
        leave.leaveDays.forEach((day) => map.set(dayKey(day.leaveDate), status));
        return;
      }

      const cursor = moment(leave.startDate).startOf('day');
      const last = moment(leave.endDate).startOf('day');
      while (cursor.isSameOrBefore(last, 'day')) {
        map.set(cursor.format('YYYY-MM-DD'), status);
        cursor.add(1, 'day');
      }
    });
    return map;
  }, [leaves]);

  const selectedKeys = useMemo(
    () => new Set(leaveDays.map((day) => dayKey(day.leaveDate))),
    [leaveDays]
  );

  const isBookable = (date: Date | moment.Moment) => {
    if (minDate && moment(date).startOf('day').isBefore(moment(minDate), 'day')) return false;
    if (takenDays.has(dayKey(date))) return false;
    return isWorkingDay(date);
  };

  type DayState =
    | 'outside'
    | 'notice'
    | 'approved'
    | 'pending'
    | 'nonworking'
    | 'selected'
    | 'available';

  const dayState = (date: moment.Moment): DayState => {
    if (!date.isSame(calendarMonth, 'month')) return 'outside';

    // Leave already on record is shown whatever the date, notice period or not.
    const key = date.format('YYYY-MM-DD');
    const taken = takenDays.get(key);
    if (taken === 'approved') return 'approved';
    if (taken) return 'pending';

    if (minDate && date.isBefore(moment(minDate), 'day')) return 'notice';
    if (!isWorkingDay(date)) return 'nonworking';
    if (selectedKeys.has(key)) return 'selected';

    return 'available';
  };

  const calendarWeeks = useMemo(() => {
    const gridStart = calendarMonth.clone().startOf('month').startOf('isoWeek');
    const gridEnd = calendarMonth.clone().endOf('month').endOf('isoWeek');
    const weeks: moment.Moment[][] = [];
    const cursor = gridStart.clone();
    while (cursor.isSameOrBefore(gridEnd, 'day')) {
      const week: moment.Moment[] = [];
      for (let i = 0; i < 7; i++) {
        week.push(cursor.clone());
        cursor.add(1, 'day');
      }
      weeks.push(week);
    }
    return weeks;
  }, [calendarMonth]);

  const startDate = leaveDays[0]?.leaveDate;
  const endDate = leaveDays[leaveDays.length - 1]?.leaveDate;

  const sortDays = (days: LeaveDayUI[]) =>
    [...days].sort((a, b) => a.leaveDate.getTime() - b.leaveDate.getTime());

  const makeDay = (date: Date): LeaveDayUI => ({
    leaveDate: atMidday(date),
    duration: toClock(hoursForDate(date))
  });

  /**
   * Range mode: the first click marks the start, the second fills every working
   * day up to it, a third starts again. Individual mode: a click toggles a day.
   */
  const handleCalendarDayClick = (day: moment.Moment) => {
    if (!isBookable(day)) return;
    const date = atMidday(day.toDate());
    const key = dayKey(date);
    clearError('leaveDays');

    if (selectionMode === 'individual') {
      setLeaveDays((prev) =>
        selectedKeys.has(key)
          ? prev.filter((item) => dayKey(item.leaveDate) !== key)
          : sortDays([...prev, makeDay(date)])
      );
      return;
    }

    if (!rangeStart || moment(date).isBefore(moment(rangeStart), 'day')) {
      startRange(date);
      return;
    }

    applyRange(rangeStart, date);
  };

  /** Marks the first day of a range and waits for the last. */
  const startRange = (date: Date) => {
    setRangeStart(atMidday(date));
    setLeaveDays([makeDay(date)]);
    clearError('leaveDays');
  };

  /**
   * Fills every bookable working day from `from` to `to`. Nothing already booked
   * may sit inside the range.
   */
  const applyRange = (from: Date, to: Date) => {
    const days: LeaveDayUI[] = [];
    const cursor = moment(from).startOf('day');
    const last = moment(to).startOf('day');
    while (cursor.isSameOrBefore(last, 'day')) {
      if (takenDays.has(cursor.format('YYYY-MM-DD'))) {
        toast({
          title: `That range crosses leave ${owner === 'your' ? 'you already have' : 'already'} booked.`,
          className: 'bg-destructive text-white border-none'
        });
        return;
      }
      if (isBookable(cursor)) days.push(makeDay(cursor.toDate()));
      cursor.add(1, 'day');
    }

    setLeaveDays(days);
    setRangeStart(undefined);
    clearError('leaveDays');
  };

  const rangeFrom = rangeStart || startDate;
  const rangeTo = rangeStart ? undefined : endDate;

  const handleFromChange = (date: Date | null) => {
    if (!date) {
      clearSelection();
      return;
    }
    setCalendarMonth(moment(date).startOf('month'));
    if (rangeTo && !moment(date).isAfter(moment(rangeTo), 'day')) {
      applyRange(date, rangeTo);
    } else {
      startRange(date);
    }
  };

  const handleToChange = (date: Date | null) => {
    if (!rangeFrom) return;
    if (!date) {
      startRange(rangeFrom);
      return;
    }
    setCalendarMonth(moment(date).startOf('month'));
    applyRange(rangeFrom, date);
  };

  const changeSelectionMode = (mode: 'range' | 'individual') => {
    if (mode === selectionMode) return;
    setSelectionMode(mode);
    clearSelection();
  };

  /* ---------------------------------------------------------------- */
  /* Form logic                                                        */
  /* ---------------------------------------------------------------- */

  const clearError = (field: string) =>
    setFormErrors((prev) => ({ ...prev, [field]: undefined }));

  const handleDayDurationChange = (index: number, value: string) => {
    setLeaveDays((prev) =>
      prev.map((day, i) => (i === index ? { ...day, duration: value } : day))
    );
    clearError('leaveDays');
  };

  const removeDay = (index: number) => {
    setLeaveDays((prev) => prev.filter((_, i) => i !== index));
    setRangeStart(undefined);
  };

  const clearSelection = () => {
    setLeaveDays([]);
    setRangeStart(undefined);
  };

  const resetForm = () => {
    setSelectedType('');
    setReason('');
    clearSelection();
    setUploadedFiles([]);
    setUploadError(null);
    setFormErrors({});
  };

  const parsedDays = leaveDays.map((day) => parseHours(day.duration));
  const hasInvalidHours = parsedDays.some((hours) => hours === null);
  const requestedHoursTotal = parsedDays.reduce<number>(
    (acc, hours) => acc + (hours || 0),
    0
  );
  const isPaidType = PAID_TYPES.includes(selectedType);
  const allowanceLeft = balanceRemaining - requestedHoursTotal;
  const overAllowance = isPaidType && allowanceLeft < 0;

  /** Everything the request needs before it can be sent. */
  const missingFields = [
    !userId && 'employee',
    !formYear && 'holiday year',
    !selectedType && 'holiday type',
    leaveDays.length === 0 && 'dates',
    hasInvalidHours && 'valid hours on each day',
    selectedType === 'sick' && uploadedFiles.length === 0 && 'attachment'
  ].filter(Boolean) as string[];

  const canSubmit = missingFields.length === 0 && !isSubmitting && !isUploading;

  /* ---------------------------------------------------------------- */
  /* Attachments                                                       */
  /* ---------------------------------------------------------------- */

  const fileNameFromUrl = (url: string) => {
    if (!url) return 'Document';
    try {
      const parts = decodeURIComponent(url).split('/');
      const last = parts[parts.length - 1];
      const match = last.match(/^\d+-(.+)$/);
      return match ? match[1] : last;
    } catch {
      return 'Document';
    }
  };

  const handleFileSelect = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.target.files || []);
    if (!files.length) return;

    const tooLarge = files.find((file) => file.size > 20 * 1024 * 1024);
    if (tooLarge) {
      setUploadError(`File too large: ${tooLarge.name}. Must be under 20MB.`);
      return;
    }

    setIsUploading(true);
    setUploadError(null);

    try {
      const results = await Promise.all(
        files.map(async (file) => {
          const formData = new FormData();
          formData.append('entityId', userId || '');
          formData.append('file_type', 'document');
          formData.append('file', file);

          const response = await axiosInstance.post('/documents', formData, {
            headers: { 'Content-Type': 'multipart/form-data' }
          });

          return { name: file.name, url: response.data?.data?.fileUrl };
        })
      );
      setUploadedFiles((prev) => [...prev, ...results]);
      clearError('uploadedFiles');
    } catch (error) {
      setUploadError('Failed to upload one or more documents.');
    } finally {
      setIsUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  /* ---------------------------------------------------------------- */
  /* Submit                                                            */
  /* ---------------------------------------------------------------- */

  const holidayRequestSchema = useMemo(
    () =>
      z.object({
        holidayYear: z.string().min(1, 'Holiday year is required'),
        holidayType: z.string().min(1, 'Holiday type is required'),
        leaveDays: z
          .array(
            z.object({
              leaveDate: z.date(),
              duration: z.number().gt(0).lte(24)
            })
          )
          .min(1, 'Pick at least one day on the calendar')
      }),
    []
  );

  const handleSubmitRequest = async () => {
    if (!userId) {
      setFormErrors({ leaveDays: 'Select an employee first.' });
      return;
    }

    if (hasInvalidHours) {
      setFormErrors({
        leaveDays: 'Each day needs hours between 0:01 and 24:00, e.g. 7:30.'
      });
      return;
    }

    const dbLeaveDays = leaveDays.map((day, index) => ({
      leaveDate: day.leaveDate,
      duration: parsedDays[index] as number
    }));

    const result = holidayRequestSchema.safeParse({
      holidayYear: formYear,
      holidayType: selectedType,
      leaveDays: dbLeaveDays
    });

    if (!result.success) {
      const errors: Record<string, string | undefined> = {};
      result.error.errors.forEach((issue) => {
        const field = issue.path[0] as string;
        if (field && !errors[field]) errors[field] = issue.message;
      });
      setFormErrors(errors);
      return;
    }

    if (leaveDays.some((day) => !isBookable(day.leaveDate))) {
      setFormErrors({
        leaveDays: 'Some of those days are already booked or awaiting approval.'
      });
      return;
    }

    if (selectedType === 'sick' && uploadedFiles.length === 0) {
      setFormErrors({ uploadedFiles: 'Please attach a fit note or evidence.' });
      return;
    }

    setFormErrors({});
    setIsSubmitting(true);

    try {
      await axiosInstance.post('/leave', {
        holidayYear: formYear,
        userId,
        startDate: startDate ? localDayKey(startDate) : undefined,
        endDate: endDate ? localDayKey(endDate) : undefined,
        reason,
        holidayType: selectedType,
        totalDays: dbLeaveDays.length,
        totalHours: parseFloat(requestedHoursTotal.toFixed(2)),
        leaveDays: dbLeaveDays.map((day) => ({
          leaveDate: localDayKey(day.leaveDate),
          duration: day.duration,
          leaveType: isPaidType ? 'paid' : 'unpaid'
        })),
        documents: uploadedFiles.map((file) => file.url),
        status: 'pending',
        title: `${humanise(selectedType)} Request`
      });

      toast({ title: 'Leave request submitted.' });
      const submittedYear = formYear;
      resetForm();
      await onSubmitted(submittedYear);
    } catch (error: any) {
      toast({
        title: error?.response?.data?.message || 'Submission failed',
        className: 'bg-destructive text-white border-none'
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  /* ---------------------------------------------------------------- */
  /* Render                                                            */
  /* ---------------------------------------------------------------- */

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="w-full">
          <Label htmlFor="holiday-year" className="mb-1 block">
            Holiday year
          </Label>
          <ReactSelect
            inputId="holiday-year"
            options={yearSelectOptions}
            value={yearSelectOptions.find((option) => option.value === formYear) || null}
            onChange={(option) => {
              const year = option?.value || formYear;
              setFormYear(year);
              onYearChange?.(year);
              clearError('holidayYear');
            }}
            isSearchable={false}
            placeholder="Select year"
            classNamePrefix="react-select"
            styles={reactSelectStyles(!!formErrors.holidayYear)}
          />
          {formErrors.holidayYear && (
            <p className="mt-1 text-xs text-red-500">{formErrors.holidayYear}</p>
          )}
        </div>

        <div className="w-full">
          <Label htmlFor="holiday-type" className="mb-1 block">
            Holiday type
          </Label>
          <ReactSelect
            inputId="holiday-type"
            options={leaveTypeOptions}
            value={leaveTypeOptions.find((option) => option.value === selectedType) || null}
            onChange={(option) => {
              setSelectedType(option?.value || '');
              clearError('holidayType');
            }}
            placeholder="Select type"
            classNamePrefix="react-select"
            styles={reactSelectStyles(!!formErrors.holidayType)}
          />
          {formErrors.holidayType && (
            <p className="mt-1 text-xs text-red-500">{formErrors.holidayType}</p>
          )}
        </div>
      </div>

      {/* How the days are picked */}
      <div className="space-y-3">
        <div className="grid grid-cols-2 gap-1 rounded-lg bg-slate-100 p-1">
          {(
            [
              { value: 'range', label: 'Date range' },
              { value: 'individual', label: 'Individual dates' }
            ] as const
          ).map((mode) => (
            <button
              key={mode.value}
              type="button"
              onClick={() => changeSelectionMode(mode.value)}
              className={cn(
                'rounded-md px-3 py-1.5 text-sm font-medium transition-colors',
                selectionMode === mode.value
                  ? 'bg-white text-medicareLink shadow-sm'
                  : 'text-black hover:bg-white/60'
              )}
            >
              {mode.label}
            </button>
          ))}
        </div>

        {selectionMode === 'range' ? (
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label htmlFor="leave-from" className="mb-1 block">
                From (DD-MM-YYYY)
              </Label>
              <DatePicker
                id="leave-from"
                selected={rangeFrom || null}
                onChange={(date: Date | null) => handleFromChange(date)}
                selectsStart
                startDate={rangeFrom}
                endDate={rangeTo}
                minDate={minDate}
                filterDate={(date: Date) => isBookable(date)}
                isClearable
                placeholderText="DD-MM-YYYY"
                dateFormat="dd-MM-yyyy"
                wrapperClassName="w-full"
                className="h-[38px] w-full rounded-md border border-gray-300 px-3 text-sm"
              />
            </div>
            <div>
              <Label htmlFor="leave-to" className="mb-1 block">
                To (DD-MM-YYYY)
              </Label>
              <DatePicker
                id="leave-to"
                selected={rangeTo || null}
                onChange={(date: Date | null) => handleToChange(date)}
                selectsEnd
                startDate={rangeFrom}
                endDate={rangeTo}
                minDate={rangeFrom || minDate}
                openToDate={rangeFrom}
                filterDate={(date: Date) => isBookable(date)}
                disabled={!rangeFrom}
                isClearable
                placeholderText={rangeFrom ? 'DD-MM-YYYY' : 'Pick From first'}
                dateFormat="dd-MM-yyyy"
                wrapperClassName="w-full"
                className="h-[38px] w-full rounded-md border border-gray-300 px-3 text-sm disabled:bg-slate-50"
              />
            </div>
          </div>
        ) : null}

        <p className="text-xs text-black">
          {selectionMode === 'range'
            ? rangeStart
              ? 'Now pick the last day of the leave (or the same day again for a single day).'
              : 'Pick From and To above, or click the first and last day on the calendar.'
            : 'Click each day to take off. Click a selected day again to remove it.'}
        </p>
      </div>

      {/* Calendar */}
      <div className="rounded-xl border border-slate-200 p-3">
        <div className="mb-3 flex items-center justify-between">
          <button
            type="button"
            onClick={() => setCalendarMonth((month) => month.clone().subtract(1, 'month'))}
            className="flex h-7 w-7 items-center justify-center rounded-md border border-slate-200 text-black transition-colors hover:bg-slate-50"
            aria-label="Previous month"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <p className="text-sm font-semibold text-black">{calendarMonth.format('MMMM YYYY')}</p>
          <button
            type="button"
            onClick={() => setCalendarMonth((month) => month.clone().add(1, 'month'))}
            className="flex h-7 w-7 items-center justify-center rounded-md border border-slate-200 text-black transition-colors hover:bg-slate-50"
            aria-label="Next month"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>

        <div className="grid grid-cols-7 gap-1 text-center">
          {['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'].map((label) => (
            <span
              key={label}
              className="py-1 text-[10px] font-semibold uppercase tracking-wider text-black"
            >
              {label}
            </span>
          ))}

          {calendarWeeks.flat().map((day) => {
            const state = dayState(day);
            const disabled = state !== 'available' && state !== 'selected';

            const tone =
              state === 'outside'
                ? 'text-slate-300'
                : state === 'notice'
                  ? 'bg-slate-100 text-slate-400 line-through'
                  : state === 'approved'
                    ? 'bg-emerald-600 text-white font-semibold'
                    : state === 'pending'
                      ? 'bg-amber-300 text-black font-semibold'
                      : state === 'nonworking'
                        ? 'bg-rose-50 text-rose-500'
                        : state === 'selected'
                          ? 'bg-medicareLink text-white font-semibold'
                          : 'bg-white text-black ring-1 ring-inset ring-emerald-200 hover:bg-emerald-50';

            return (
              <button
                key={day.format('YYYY-MM-DD')}
                type="button"
                disabled={disabled}
                onClick={() => handleCalendarDayClick(day)}
                title={
                  state === 'notice'
                    ? `Inside the ${noticeDays} day notice period`
                    : state === 'approved'
                      ? 'Approved leave'
                      : state === 'pending'
                        ? 'Awaiting approval'
                        : state === 'nonworking'
                          ? 'Not a working day'
                          : state === 'outside'
                            ? ''
                            : state === 'selected'
                              ? selectionMode === 'individual'
                                ? 'Selected - click to remove'
                                : 'Selected'
                              : 'Available - click to select'
                }
                className={`flex h-9 items-center justify-center rounded-md text-xs transition-colors ${tone} ${
                  disabled ? 'cursor-default' : 'cursor-pointer'
                }`}
              >
                {day.format('D')}
              </button>
            );
          })}
        </div>

        <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1.5 border-t border-slate-100 pt-3">
          {[
            { label: 'Available', className: 'bg-white ring-1 ring-inset ring-emerald-200' },
            { label: 'Selected', className: 'bg-medicareLink' },
            { label: 'Approved', className: 'bg-emerald-600' },
            { label: 'Awaiting approval', className: 'bg-amber-300' },
            ...(workingPattern ? [{ label: 'Non-working', className: 'bg-rose-100' }] : []),
            ...(noticeDays > 0
              ? [{ label: `${noticeDays} day notice`, className: 'bg-slate-200' }]
              : [])
          ].map((item) => (
            <p key={item.label} className="flex items-center gap-1.5 text-[11px] text-black">
              <span className={`h-3 w-3 flex-shrink-0 rounded ${item.className}`} />
              {item.label}
            </p>
          ))}
        </div>
        {minDate && (
          <p className="mt-2 text-[11px] text-black">
            Earliest bookable date is{' '}
            <span className="font-semibold">{moment(minDate).format('DD MMM YYYY')}</span>.
          </p>
        )}
      </div>

      {leaveDays.length > 0 && (
        <>
          {isPaidType && (
            <div
              className={cn(
                'flex items-start gap-2 rounded-lg border px-3 py-2.5 text-sm',
                overAllowance
                  ? 'border-red-200 bg-red-50 text-red-700'
                  : 'border-amber-200 bg-amber-50 text-amber-800'
              )}
            >
              <AlertCircle className="mt-0.5 h-4 w-4 flex-shrink-0" />
              <p>
                <span className="font-semibold">{toClock(requestedHoursTotal)} hours</span> will
                be removed from {owner} allowance on approval.
                {overAllowance &&
                  ` That is more than ${owner === 'your' ? 'you have' : 'they have'} left - it can still be submitted, but may be refused.`}
              </p>
            </div>
          )}

          <div>
            <div className="mb-2 flex items-center justify-between">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-black">
                Selected dates
              </p>
              <button
                type="button"
                onClick={clearSelection}
                className="text-xs font-medium text-medicareLink hover:underline"
              >
                Clear all
              </button>
            </div>
            <ul className="max-h-80 space-y-2 overflow-y-auto pr-1">
              {leaveDays.map((day, index) => {
                const invalid = parsedDays[index] === null;
                return (
                  <li
                    key={dayKey(day.leaveDate)}
                    className="flex items-center gap-3 rounded-lg border border-slate-200 bg-slate-50/60 px-3 py-2"
                  >
                    <CalendarDays className="h-4 w-4 flex-shrink-0 text-medicareLink" />
                    <span className="flex-1 text-sm font-medium text-black">
                      {moment(day.leaveDate).format('ddd Do MMMM, YYYY')}
                    </span>
                    <Input
                      aria-label="Hours (hh:mm)"
                      placeholder="hh:mm"
                      maxLength={5}
                      value={day.duration}
                      onChange={(event) => handleDayDurationChange(index, event.target.value)}
                      onBlur={() => {
                        const hours = parsedDays[index];
                        if (hours !== null) handleDayDurationChange(index, toClock(hours));
                      }}
                      className={cn(
                        'h-8 w-[72px] text-center text-sm font-semibold',
                        invalid && 'border-red-500'
                      )}
                    />
                    <button
                      type="button"
                      onClick={() => removeDay(index)}
                      className="flex h-7 w-7 items-center justify-center rounded-md bg-red-50 text-red-500 transition-colors hover:bg-red-100"
                      aria-label="Remove date"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </li>
                );
              })}
            </ul>
            {formErrors.leaveDays && (
              <p className="mt-1 text-xs text-red-500">{formErrors.leaveDays}</p>
            )}
          </div>

          <dl className="divide-y divide-slate-200 rounded-lg bg-slate-50 px-4 text-sm">
            <div className="flex justify-between py-2.5">
              <dt className="text-black">Days</dt>
              <dd className="font-semibold text-black">{leaveDays.length}</dd>
            </div>
            <div className="flex justify-between py-2.5">
              <dt className="text-black">Requested</dt>
              <dd className="font-semibold text-black">{toClock(requestedHoursTotal)}</dd>
            </div>
            {isPaidType && (
              <div className="flex justify-between py-2.5">
                <dt className="text-black">Allowance left</dt>
                <dd
                  className={cn('font-semibold', overAllowance ? 'text-red-600' : 'text-black')}
                >
                  {allowanceLeft < 0 ? '-' : ''}
                  {toClock(Math.abs(allowanceLeft))}
                </dd>
              </div>
            )}
          </dl>

          {/* Notes */}
          <div className="w-full">
            <Label htmlFor="leave-reason">Reason</Label>
            <Textarea
              id="leave-reason"
              placeholder="Enter a reason for the leave"
              value={reason}
              onChange={(event) => setReason(event.target.value)}
              className="mt-1 w-full border-gray-300"
            />
          </div>

          {/* Attachments for sick leave */}
          {selectedType === 'sick' && (
            <div className="space-y-2">
              <Label className="text-sm font-semibold text-black">Attachments</Label>
              <div
                className={cn(
                  'relative flex flex-col items-center justify-center rounded-xl border-2 border-dashed p-6 transition-all',
                  isUploading
                    ? 'border-medicareLink bg-medicareLink/5'
                    : formErrors.uploadedFiles
                      ? 'border-red-500 bg-red-50'
                      : 'border-slate-300 bg-slate-50 hover:border-slate-400'
                )}
              >
                <input
                  ref={fileInputRef}
                  type="file"
                  multiple
                  onChange={handleFileSelect}
                  className="absolute inset-0 z-10 cursor-pointer opacity-0"
                  disabled={isUploading}
                />
                {isUploading ? (
                  <div className="flex flex-col items-center gap-2">
                    <Loader2 className="h-5 w-5 animate-spin text-medicareLink" />
                    <p className="text-sm font-medium text-medicareLink">Uploading files...</p>
                  </div>
                ) : (
                  <div className="pointer-events-none flex flex-col items-center gap-1 text-center">
                    <Upload className="mb-1 h-5 w-5 text-black" />
                    <span className="text-sm font-semibold text-black">Click or drag to upload</span>
                    <span className="text-xs text-black">(Max 20MB)</span>
                  </div>
                )}
              </div>

              {formErrors.uploadedFiles && !isUploading && (
                <p className="text-xs font-medium text-red-500">{formErrors.uploadedFiles}</p>
              )}
              {uploadError && <p className="text-xs font-medium text-red-500">{uploadError}</p>}

              {uploadedFiles.length > 0 && (
                <ul className="max-h-[140px] space-y-2 overflow-y-auto rounded-lg border border-slate-200 bg-slate-50/60 p-2">
                  {uploadedFiles.map((file, index) => (
                    <li
                      key={index}
                      className="flex items-center justify-between rounded-md border border-slate-200 bg-white px-3 py-2 text-sm"
                    >
                      <span className="flex items-center gap-2 overflow-hidden">
                        <FileText className="h-4 w-4 flex-shrink-0 text-medicareLink" />
                        <span className="truncate font-medium text-black">
                          {fileNameFromUrl(file.url)}
                        </span>
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          setUploadedFiles((prev) => prev.filter((_, i) => i !== index))
                        }
                        className="ml-3 text-black hover:text-red-500"
                      >
                        &times;
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}

          <div className="space-y-2">
            <Button
              onClick={handleSubmitRequest}
              className="w-full bg-medicareLink text-white hover:bg-medicareLink/90"
              disabled={!canSubmit}
            >
              <CalendarCheck className="mr-2 h-4 w-4" />
              {isSubmitting ? 'Submitting...' : 'Submit request'}
            </Button>
            {missingFields.length > 0 && (
              <p className="text-center text-xs text-black">
                Still needed: {missingFields.join(', ')}
              </p>
            )}
          </div>
        </>
      )}
    </div>
  );
};

export default LeaveRequestForm;
