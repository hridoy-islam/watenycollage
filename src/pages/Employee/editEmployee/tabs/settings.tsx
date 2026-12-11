import React, { useEffect, useState, useMemo } from 'react';
import { useSelector } from 'react-redux';
import { useParams } from 'react-router-dom';
import Select from 'react-select';
import moment from 'moment';
import {
  Plus,
  Trash2,
  Building2,
  Briefcase,
  Loader2,
  AlertCircle,
  CalendarClock,
  Clock,
  Pencil,
  UserRound
} from 'lucide-react';

import axiosInstance from '@/lib/axios';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter
} from '@/components/ui/dialog';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle
} from '@/components/ui/alert-dialog';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import { useToast } from '@/components/ui/use-toast';
import {
  WEEK_DAYS,
  daySlots,
  formatHours,
  hoursBetween,
  minutesToTime,
  timeToMinutes,
  type WeekDay,
  type WorkingPattern
} from '@/lib/working-pattern';

/** One time slot as it is being edited. */
interface SlotDraft {
  startTime: string;
  endTime: string;
  startTimeError?: string;
  endTimeError?: string;
}

/**
 * A day as it is being edited. A day can have several slots (a split shift);
 * the hours are worked out from them.
 */
interface DayDraft {
  day: WeekDay;
  isWorkingDay: boolean;
  slots: SlotDraft[];
  overlapError?: string;
}

const timeRegex = /^([01]?[0-9]|2[0-3]):[0-5][0-9]$/;

/** "9", "930" or "9:30" -> "09:30", the same way the rota dialog tidies times. */
const handleTimeBlur = (value: string): string => {
  let cleanValue = value.trim();
  if (cleanValue) {
    const m = moment(cleanValue, ['HH:mm', 'H:mm', 'HHmm', 'Hmm', 'H'], true);
    if (m.isValid()) cleanValue = m.format('HH:mm');
  }
  return cleanValue;
};

/** Typing "09" adds the colon, as on the rota dialog. */
const maskTimeInput = (next: string, previous: string) => {
  let val = next.replace(/[^0-9:]/g, '').slice(0, 5);
  if (val.length === 2 && previous.length === 1 && !val.includes(':')) val += ':';
  return val;
};

/** The errors to show under one slot's two times. */
const slotErrors = (s: SlotDraft) => {
  const startTimeError = !s.startTime
    ? 'Start time is required'
    : !timeRegex.test(s.startTime)
      ? 'Invalid time (HH:MM)'
      : undefined;
  let endTimeError = !s.endTime
    ? 'End time is required'
    : !timeRegex.test(s.endTime)
      ? 'Invalid time (HH:MM)'
      : undefined;
  if (!startTimeError && !endTimeError && hoursBetween(s.startTime, s.endTime) === null) {
    endTimeError = 'End time must be after start time';
  }
  return { startTimeError, endTimeError };
};

/** Whether any two of a day's (valid) slots overlap. */
const slotsOverlap = (slots: SlotDraft[]) => {
  const ranges = slots
    .map((s) => [timeToMinutes(s.startTime), timeToMinutes(s.endTime)])
    .filter(([a, b]) => a !== null && b !== null && b > a)
    .sort((a, b) => (a[0] as number) - (b[0] as number)) as [number, number][];
  return ranges.some((r, i) => i > 0 && r[0] < ranges[i - 1][1]);
};

/** A working day with every slot's errors, and the overlap error, filled in. */
const withDayErrors = (d: DayDraft): DayDraft => {
  if (!d.isWorkingDay) return { ...d, overlapError: undefined };
  return {
    ...d,
    slots: d.slots.map((s) => ({ ...s, ...slotErrors(s) })),
    overlapError: slotsOverlap(d.slots) ? 'Time slots must not overlap' : undefined
  };
};

/** Hours a day's slots add up to; null while any slot is incomplete or invalid. */
const dayHoursOf = (d: DayDraft): number | null => {
  if (!d.isWorkingDay) return 0;
  if (d.slots.length === 0 || slotsOverlap(d.slots)) return null;
  let total = 0;
  for (const s of d.slots) {
    const h = hoursBetween(s.startTime, s.endTime);
    if (h === null) return null;
    total += h;
  }
  return total;
};

const DEFAULT_START = '09:00';

/** A new slot starts empty - the times are always typed in, never assumed. */
const defaultSlot = (): SlotDraft => ({ startTime: '', endTime: '' });

/** A Monday-to-Friday week with the times left for the admin to enter. */
const defaultDays = (): DayDraft[] =>
  WEEK_DAYS.map((day) => {
    const weekday = !['saturday', 'sunday'].includes(day);
    return {
      day,
      isWorkingDay: weekday,
      slots: weekday ? [defaultSlot()] : []
    };
  });

const draftFromPattern = (pattern: WorkingPattern): DayDraft[] =>
  WEEK_DAYS.map((day) => {
    const saved = pattern.days?.find((d) => d.day === day);
    if (!saved?.isWorkingDay) {
      return { day, isWorkingDay: false, slots: [] };
    }
    const slots = daySlots(saved);
    if (slots.length > 0) {
      return { day, isWorkingDay: true, slots: slots.map((s) => ({ ...s })) };
    }
    // Patterns saved before times were recorded only have hours; open them
    // as a 09:00 start lasting those hours, for the admin to correct.
    return {
      day,
      isWorkingDay: true,
      slots: [
        {
          startTime: DEFAULT_START,
          endTime: minutesToTime(9 * 60 + Math.round((saved.hours || 0) * 60))
        }
      ]
    };
  });

/**
 * The name to show for a colleague. `name` is built from the title and the
 * names, but it is empty on records that have never been edited, so the parts
 * are put together here, with the email as the last resort.
 */
const displayName = (user: any): string =>
  user?.name ||
  [user?.title, user?.firstName, user?.lastName].filter(Boolean).join(' ') ||
  user?.email ||
  'Unnamed';

interface SettingsTabProps {
  formData: any;
  onSelectChange: (fieldName: string, value: any) => void;
  isFieldSaving: Record<string, boolean>;
}

const SettingsTab: React.FC<SettingsTabProps> = ({
  formData,
  onSelectChange,
  isFieldSaving
}) => {
  const [designations, setDesignations] = useState<any[]>([]);
  const [departments, setDepartments] = useState<any[]>([]);
  const [lineManagers, setLineManagers] = useState<any[]>([]);
  const [currentWorkingPattern, setCurrentWorkingPattern] =
    useState<WorkingPattern | null>(null);
  const [isPatternLoading, setIsPatternLoading] = useState(false);
  const [isLoading, setIsLoading] = useState(true);

  // Modal States
  const [isAddOpen, setIsAddOpen] = useState<{
    type: 'designationId' | 'departmentId' | 'lineManagerId' | null;
  }>({ type: null });
  const [deleteConfirm, setDeleteConfirm] = useState<{
    type: string;
    id: string;
    name: string;
  } | null>(null);
  const [selectedToAdd, setSelectedToAdd] = useState<any>(null);
  const [isPatternDialogOpen, setIsPatternDialogOpen] = useState(false);
  const [patternDays, setPatternDays] = useState<DayDraft[]>(defaultDays);
  const [isPatternSaving, setIsPatternSaving] = useState(false);

  const user = useSelector((state: any) => state.auth?.user) || null;
  const { eid } = useParams();
  const { toast } = useToast();

  const fetchData = async () => {
    try {
      setIsLoading(true);
      const [designationRes, departmentRes, userRes] = await Promise.all([
        axiosInstance(`/designation?limit=all`),
        axiosInstance(`/department?limit=all`),
        // The people a line manager can be picked from.
        axiosInstance(
          `/users?limit=all&role=employee&role=teacher&role=staff`
        )
      ]);
      setDesignations(designationRes.data.data.result || []);
      setDepartments(departmentRes.data.data.result || []);
      setLineManagers(
        (userRes.data.data.result || []).map((u: any) => ({
          _id: u._id,
          name: displayName(u),
          email: u.email,
          status: u.status,
          designation: u.designationId?.[0]?.title
        }))
      );
    } catch (error) {
      console.error('Error fetching data:', error);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (user?._id) fetchData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?._id]);

  // Helpers to parse current values
  const getIds = (field: any) => {
    if (!field) return [];
    const list = Array.isArray(field) ? field : [field];
    return list
      .map((f: any) => (typeof f === 'object' && f !== null ? f._id : f))
      .filter(Boolean);
  };

  const currentDesignationIds = useMemo(
    () => getIds(formData?.designationId),
    [formData?.designationId]
  );
  const currentDepartmentIds = useMemo(
    () => getIds(formData?.departmentId),
    [formData?.departmentId]
  );
  const currentLineManagerIds = useMemo(
    () => getIds(formData?.lineManagerId),
    [formData?.lineManagerId]
  );

  const currentWorkingPatternId =
    typeof formData?.workingPatternId === 'object'
      ? formData?.workingPatternId?._id
      : formData?.workingPatternId;

  // Only this employee's own pattern is needed now that patterns are no
  // longer picked from a shared list.
  useEffect(() => {
    if (!currentWorkingPatternId) {
      setCurrentWorkingPattern(null);
      return;
    }
    if (currentWorkingPattern?._id === currentWorkingPatternId) return;
    setIsPatternLoading(true);
    axiosInstance
      .get(`/working-pattern/${currentWorkingPatternId}`)
      .then((res) => setCurrentWorkingPattern(res.data?.data || null))
      .catch(() => setCurrentWorkingPattern(null))
      .finally(() => setIsPatternLoading(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentWorkingPatternId]);

  const updatePatternDay = (day: WeekDay, patch: Partial<DayDraft>) =>
    setPatternDays((prev) =>
      prev.map((d) => (d.day === day ? { ...d, ...patch } : d))
    );

  /** Changes one slot of a day while it is being typed. */
  const updatePatternSlot = (
    day: WeekDay,
    index: number,
    patch: Partial<SlotDraft>
  ) =>
    setPatternDays((prev) =>
      prev.map((d) =>
        d.day === day
          ? {
              ...d,
              overlapError: undefined,
              slots: d.slots.map((s, i) => (i === index ? { ...s, ...patch } : s))
            }
          : d
      )
    );

  /** Tidies the time that was typed, then shows that day's errors. */
  const blurPatternTime = (
    day: WeekDay,
    index: number,
    field: 'startTime' | 'endTime',
    value: string
  ) =>
    setPatternDays((prev) =>
      prev.map((d) => {
        if (d.day !== day) return d;
        const slots = d.slots.map((s, i) =>
          i === index ? { ...s, [field]: handleTimeBlur(value) } : s
        );
        return withDayErrors({ ...d, slots });
      })
    );

  /** Adds an empty slot after the day's last one. */
  const addPatternSlot = (day: WeekDay) =>
    setPatternDays((prev) =>
      prev.map((d) =>
        d.day === day
          ? { ...d, overlapError: undefined, slots: [...d.slots, defaultSlot()] }
          : d
      )
    );

  const removePatternSlot = (day: WeekDay, index: number) =>
    setPatternDays((prev) =>
      prev.map((d) =>
        d.day === day
          ? withDayErrors({ ...d, slots: d.slots.filter((_, i) => i !== index) })
          : d
      )
    );

  /** Copies Monday's slots onto every other working day. */
  const applyMondayToAll = () => {
    const monday = patternDays.find((d) => d.day === 'monday');
    if (!monday) return;
    setPatternDays((prev) =>
      prev.map((d) =>
        d.isWorkingDay
          ? withDayErrors({
              ...d,
              slots: monday.slots.map((s) => ({
                startTime: s.startTime,
                endTime: s.endTime
              }))
            })
          : d
      )
    );
  };

  const invalidPatternDay = patternDays.find((d) => dayHoursOf(d) === null);
  const draftWeeklyHours = patternDays.reduce(
    (sum, d) => sum + (dayHoursOf(d) || 0),
    0
  );

  const openPatternEditor = () => {
    setPatternDays(
      currentWorkingPattern
        ? draftFromPattern(currentWorkingPattern)
        : defaultDays()
    );
    setIsPatternDialogOpen(true);
  };

  const getAvailableOptions = (
    type: 'designationId' | 'departmentId' | 'lineManagerId'
  ) => {
    if (type === 'designationId') {
      return designations
        .filter((d) => !currentDesignationIds.includes(d._id))
        .map((d) => ({ value: d._id, label: d.title }));
    }

    if (type === 'lineManagerId') {
      // An employee cannot be their own line manager, and a blocked account
      // cannot be picked.
      return lineManagers
        .filter((m) => m._id !== eid)
        .filter((m) => m.status !== 'block')
        .filter((m) => !currentLineManagerIds.includes(m._id))
        .map((m) => ({
          value: m._id,
          label: m.name,
          email: m.email,
          designation: m.designation
        }));
    }

    const options: any[] = [];
    const roots = departments.filter((d) => !d.parentDepartmentId);

    roots.forEach((root) => {
      const allChildrenOfThisRoot = departments.filter(
        (child) =>
          (child.parentDepartmentId?._id || child.parentDepartmentId) ===
          root._id
      );

      const availableChildren = allChildrenOfThisRoot.filter(
        (child) => !currentDepartmentIds.includes(child._id)
      );

      const isParentAlreadySelected = currentDepartmentIds.includes(root._id);

      if (!isParentAlreadySelected || availableChildren.length > 0) {
        options.push({
          value: root._id,
          label: root.departmentName,
          isChild: false,
          isDisabled: isParentAlreadySelected,
          isHeader: isParentAlreadySelected
        });

        availableChildren.forEach((child) => {
          options.push({
            value: child._id,
            label: child.departmentName,
            isChild: true,
            parentName: root.departmentName
          });
        });
      }
    });

    return options;
  };

  // --- Actions ---
  const handleAddConfirm = () => {
    if (!selectedToAdd || !isAddOpen.type) return;
    const currentIds =
      isAddOpen.type === 'designationId'
        ? currentDesignationIds
        : isAddOpen.type === 'departmentId'
          ? currentDepartmentIds
          : currentLineManagerIds;
    onSelectChange(isAddOpen.type, [...currentIds, selectedToAdd.value]);
    setIsAddOpen({ type: null });
    setSelectedToAdd(null);
  };

  // The server creates the employee's pattern or updates it, and assigns it.
  const handlePatternSave = async () => {
    if (isPatternSaving || !eid) return;
    if (invalidPatternDay) {
      setPatternDays((prev) => prev.map(withDayErrors));
      return;
    }
    setIsPatternSaving(true);
    try {
      const res = await axiosInstance.put(`/working-pattern/employee/${eid}`, {
        days: patternDays.map((d) => ({
          day: d.day,
          isWorkingDay: d.isWorkingDay,
          // The server works the hours out from these.
          slots: d.isWorkingDay
            ? d.slots.map((s) => ({ startTime: s.startTime, endTime: s.endTime }))
            : []
        }))
      });
      const saved: WorkingPattern = res.data?.data;
      setCurrentWorkingPattern(saved);
      // A new pattern means a new id on the employee; keep the form in step.
      if (saved?._id && saved._id !== currentWorkingPatternId) {
        onSelectChange('workingPatternId', saved._id);
      }
      setIsPatternDialogOpen(false);
      toast({ title: 'Working pattern saved' });
    } catch (error: any) {
      toast({
        title: error?.response?.data?.message || 'Failed to save working pattern',
        variant: 'destructive'
      });
    } finally {
      setIsPatternSaving(false);
    }
  };

  const handleRemove = () => {
    if (!deleteConfirm) return;
    const { type, id } = deleteConfirm;
    // An employee has one working pattern, so removing it clears the field.
    if (type === 'workingPatternId') {
      onSelectChange('workingPatternId', null);
      setDeleteConfirm(null);
      return;
    }
    const currentIds =
      type === 'designationId'
        ? currentDesignationIds
        : type === 'departmentId'
          ? currentDepartmentIds
          : currentLineManagerIds;
    onSelectChange(
      type,
      currentIds.filter((itemId: string) => itemId !== id)
    );
    setDeleteConfirm(null);
  };

  return (
    <div className="space-y-6 duration-500 animate-in fade-in">
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <SelectionCard
          title="Designations"
          icon={<Briefcase className="h-4 w-4" />}
          items={designations.filter((d) =>
            currentDesignationIds.includes(d._id)
          )}
          labelKey="title"
          isLoading={isLoading || isFieldSaving['designationId']}
          onAdd={() => setIsAddOpen({ type: 'designationId' })}
          onRemove={(item) =>
            setDeleteConfirm({
              type: 'designationId',
              id: item._id,
              name: item.title
            })
          }
        />

        <SelectionCard
          title="Departments"
          icon={<Building2 className="h-4 w-4" />}
          items={departments.filter((d) =>
            currentDepartmentIds.includes(d._id)
          )}
          labelKey="departmentName"
          isLoading={isLoading || isFieldSaving['departmentId']}
          onAdd={() => setIsAddOpen({ type: 'departmentId' })}
          onRemove={(item) =>
            setDeleteConfirm({
              type: 'departmentId',
              id: item._id,
              name: item.departmentName
            })
          }
        />
      </div>

      {/* --- Line Managers --- */}
      <SelectionCard
        title="Line Managers"
        icon={<UserRound className="h-4 w-4" />}
        items={lineManagers.filter((m) => currentLineManagerIds.includes(m._id))}
        labelKey="name"
        isLoading={isLoading || isFieldSaving['lineManagerId']}
        onAdd={() => setIsAddOpen({ type: 'lineManagerId' })}
        onRemove={(item) =>
          setDeleteConfirm({
            type: 'lineManagerId',
            id: item._id,
            name: item.name
          })
        }
      />

      {/* --- Working Pattern --- */}
      <Card className="border border-gray-200 bg-white shadow-sm">
        <CardHeader className="flex flex-row items-center justify-between space-y-0 rounded-t-xl border-gray-300 bg-gray-100 pb-2">
          <CardTitle className="flex items-center gap-2 text-sm font-bold uppercase tracking-wider text-black">
            <CalendarClock className="h-4 w-4" />
            Working Pattern
          </CardTitle>
          <Button
            size="sm"
            onClick={openPatternEditor}
            disabled={isPatternLoading || isFieldSaving['workingPatternId']}
            className="h-8 gap-1"
          >
            {currentWorkingPattern ? (
              <Pencil className="h-3.5 w-3.5" />
            ) : (
              <Plus className="h-3.5 w-3.5" />
            )}
            {currentWorkingPattern ? 'Edit' : 'Add'}
          </Button>
        </CardHeader>
        <CardContent className="pt-4">
          {currentWorkingPattern ? (
            <div className="overflow-hidden rounded-lg border border-gray-200">
              {/* Pattern summary */}
              <div className="flex items-center gap-3 border-b border-gray-200 px-4 py-3">
                <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-medicareLink text-white">
                  <CalendarClock className="h-4 w-4" />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="truncate text-sm font-semibold text-black">
                      {currentWorkingPattern.name}
                    </p>
                    <span className="rounded-md bg-gray-100 px-1.5 py-0.5 font-mono text-[11px] font-semibold text-black">
                      {currentWorkingPattern.patternId}
                    </span>
                  </div>
                  <p className="text-xs text-black">
                    {currentWorkingPattern.days.filter((d) => d.isWorkingDay).length}{' '}
                    working days a week
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-lg font-bold leading-none text-black">
                    {formatHours(currentWorkingPattern.totalWeeklyHours)}
                  </p>
                  <p className="mt-1 text-[11px] uppercase tracking-wider text-black">
                    hrs / week
                  </p>
                </div>
                <Button
                  variant="ghost"
                  size="icon"
                  title="Remove working pattern"
                  className="h-8 w-8 shrink-0 rounded-full text-black hover:bg-red-100 hover:text-red-600"
                  onClick={() =>
                    setDeleteConfirm({
                      type: 'workingPatternId',
                      id: currentWorkingPattern._id,
                      name: `${currentWorkingPattern.patternId} · ${currentWorkingPattern.name}`
                    })
                  }
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>

              {/* One tile per day, Monday first */}
              <div className="grid grid-cols-4 gap-2 p-3 sm:grid-cols-7">
                {WEEK_DAYS.map((day) => {
                  const d = currentWorkingPattern.days.find((x) => x.day === day);
                  const working = !!d?.isWorkingDay;
                  return (
                    <div
                      key={day}
                      className={`relative overflow-hidden rounded-md border px-2 pb-2 pt-2.5 text-center ${
                        working
                          ? 'border-gray-200 bg-white'
                          : 'border-dashed border-gray-200 bg-gray-50'
                      }`}
                    >
                      {working && (
                        <span className="absolute inset-x-0 top-0 h-1 bg-medicareLink" />
                      )}
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-black">
                        {day.slice(0, 3)}
                      </p>
                      <p className="mt-0.5 text-sm font-bold text-black">
                        {working ? formatHours(d?.hours) : 'Off'}
                      </p>
                      {working &&
                        daySlots(d).map((s, i) => (
                          <p
                            key={i}
                            className="mt-0.5 font-mono text-[10px] leading-tight text-gray-600"
                          >
                            {s.startTime} - {s.endTime}
                          </p>
                        ))}
                    </div>
                  );
                })}
              </div>
            </div>
          ) : (
            isPatternLoading || isFieldSaving['workingPatternId'] ? (
              <div className="flex justify-center py-6">
                <Loader2 className="h-6 w-6 animate-spin text-black" />
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center rounded-lg border-2 border-dashed border-gray-200 py-6 text-black">
                <AlertCircle className="mb-2 h-8 w-8 opacity-20" />
                <p className="text-xs">No working pattern assigned</p>
              </div>
            )
          )}
        </CardContent>
      </Card>

      {/* --- Add / Edit Working Pattern Dialog --- */}
      <Dialog
        open={isPatternDialogOpen}
        onOpenChange={(open) => !isPatternSaving && setIsPatternDialogOpen(open)}
      >
        <DialogContent className="max-h-[96vh] w-[calc(100%-1.5rem)] overflow-y-auto p-4 sm:max-w-4xl sm:p-6">
          <DialogHeader>
            <DialogTitle>
              {currentWorkingPattern ? 'Edit' : 'Add'} Working Pattern
            </DialogTitle>
          </DialogHeader>

          <div className="rounded-lg border border-gray-200">
            <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 border-b border-gray-200 bg-gray-50 px-3 py-2">
              <span className="text-xs font-semibold uppercase tracking-wider text-black">
                Weekly schedule
              </span>
              <button
                type="button"
                onClick={applyMondayToAll}
                className="text-xs font-medium text-medicareLink hover:underline"
              >
                Copy Monday to all working days
              </button>
            </div>

            <div className="divide-y divide-gray-100">
              {patternDays.map((d) => {
                const dayHours = d.isWorkingDay ? dayHoursOf(d) : null;
                return (
                  <div
                    key={d.day}
                    className="grid grid-cols-[1fr_auto] items-center gap-x-4 gap-y-2 px-3 py-3 sm:grid-cols-[140px_1fr_80px] sm:items-start sm:px-4"
                  >
                    <label className="order-1 flex items-center gap-2 sm:pt-6">
                      <Switch
                        checked={d.isWorkingDay}
                        onCheckedChange={(checked) =>
                          updatePatternDay(d.day, {
                            isWorkingDay: checked,
                            slots: (checked && d.slots.length === 0
                              ? [defaultSlot()]
                              : d.slots
                            ).map((s) => ({
                              ...s,
                              startTimeError: undefined,
                              endTimeError: undefined
                            })),
                            overlapError: undefined
                          })
                        }
                      />
                      <span className="text-sm font-medium capitalize text-black">
                        {d.day}
                      </span>
                    </label>

                    {d.isWorkingDay ? (
                      <div className="order-3 col-span-2 space-y-2 sm:order-2 sm:col-span-1">
                        {d.slots.map((s, i) => (
                          <div
                            key={i}
                            className="grid grid-cols-[1fr_1fr_32px] items-start gap-3"
                          >
                            <div>
                              {i === 0 && (
                                <label className="text-[10px] font-bold uppercase ">
                                  Start Time
                                </label>
                              )}
                              <Input
                                value={s.startTime}
                                placeholder="09:00"
                                maxLength={5}
                                className={`mt-1 border font-mono ${s.startTimeError ? 'border-red-400' : 'border-gray-200'}`}
                                onChange={(e) =>
                                  updatePatternSlot(d.day, i, {
                                    startTime: maskTimeInput(e.target.value, s.startTime),
                                    startTimeError: undefined
                                  })
                                }
                                onBlur={(e) =>
                                  blurPatternTime(d.day, i, 'startTime', e.target.value)
                                }
                                aria-label={`${d.day} slot ${i + 1} start time`}
                              />
                              {s.startTimeError && (
                                <p className="mt-1 text-[10px] text-red-500">
                                  {s.startTimeError}
                                </p>
                              )}
                            </div>
                            <div>
                              {i === 0 && (
                                <label className="text-[10px] font-bold uppercase ">
                                  End Time
                                </label>
                              )}
                              <Input
                                value={s.endTime}
                                placeholder="17:00"
                                maxLength={5}
                                className={`mt-1 border font-mono ${s.endTimeError ? 'border-red-400' : 'border-gray-200'}`}
                                onChange={(e) =>
                                  updatePatternSlot(d.day, i, {
                                    endTime: maskTimeInput(e.target.value, s.endTime),
                                    endTimeError: undefined
                                  })
                                }
                                onBlur={(e) =>
                                  blurPatternTime(d.day, i, 'endTime', e.target.value)
                                }
                                aria-label={`${d.day} slot ${i + 1} end time`}
                              />
                              {s.endTimeError && (
                                <p className="mt-1 text-[10px] text-red-500">
                                  {s.endTimeError}
                                </p>
                              )}
                            </div>
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon"
                              title="Remove time slot"
                              disabled={d.slots.length <= 1}
                              className={`h-8 w-8 rounded-full text-black hover:bg-red-100 hover:text-red-600 ${i === 0 ? 'mt-6' : 'mt-1'}`}
                              onClick={() => removePatternSlot(d.day, i)}
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </div>
                        ))}
                        {d.overlapError && (
                          <p className="text-[10px] text-red-500">{d.overlapError}</p>
                        )}
                        <button
                          type="button"
                          onClick={() => addPatternSlot(d.day)}
                          className="inline-flex items-center gap-1 text-xs font-medium text-medicareLink hover:underline"
                        >
                          <Plus className="h-3 w-3" />
                          Add time slot
                        </button>
                      </div>
                    ) : (
                      <span className="order-3 col-span-2 text-sm text-black sm:order-2 sm:col-span-1 sm:pt-6">
                        Day off
                      </span>
                    )}

                    <div className="order-2 text-right sm:order-3 sm:pt-5">
                      {d.isWorkingDay && (
                        <p className="text-sm font-bold text-black sm:flex sm:flex-col">
                          {dayHours !== null ? formatHours(dayHours) : '-'}
                          <span className="ml-1 text-[10px] font-normal uppercase tracking-wider text-black sm:ml-0">
                            hrs
                          </span>
                        </p>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="flex items-center justify-between border-t border-gray-200 bg-gray-50 px-3 py-2">
              <span className="inline-flex items-center gap-1.5 text-sm text-black">
                <Clock className="h-4 w-4" />
                Total weekly hours
              </span>
              <span className="text-sm font-bold text-black">
                {formatHours(draftWeeklyHours)} hrs
              </span>
            </div>
          </div>

          <DialogFooter className="gap-2">
            <Button
              variant="outline"
              onClick={() => setIsPatternDialogOpen(false)}
              disabled={isPatternSaving}
            >
              Cancel
            </Button>
            <Button
              onClick={handlePatternSave}
              disabled={isPatternSaving}
            >
              {isPatternSaving ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                'Save Pattern'
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* --- Add Departments/Designation/Line Manager Dialog --- */}
      <Dialog
        open={!!isAddOpen.type}
        onOpenChange={() => setIsAddOpen({ type: null })}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>
              Add{' '}
              {isAddOpen.type === 'designationId'
                ? 'Designation'
                : isAddOpen.type === 'departmentId'
                  ? 'Department'
                  : 'Line Manager'}
            </DialogTitle>
          </DialogHeader>
          <div className="py-4">
            <Select
              className="react-select-container"
              classNamePrefix="react-select"
              options={getAvailableOptions(isAddOpen.type!)}
              onChange={setSelectedToAdd}
              placeholder="Search and select..."
              isClearable
              isOptionDisabled={(option: any) => option.isDisabled}
              formatOptionLabel={(option: any) => {
                if (isAddOpen.type === 'departmentId') {
                  if (option.isChild) {
                    return (
                      <div className="ml-6 flex items-center gap-2 ">
                        <span className="">└─</span>
                        <span>{option.label}</span>
                      </div>
                    );
                  }
                  return (
                    <div
                      className={` ${option.isHeader ? 'text-xs uppercase tracking-wider text-black' : 'text-black'}`}
                    >
                      {option.label} {option.isHeader && '(Already Added)'}
                    </div>
                  );
                }
                if (isAddOpen.type === 'lineManagerId') {
                  return (
                    <div className="flex flex-col">
                      <span className="text-black">{option.label}</span>
                      <span className="text-xs text-black">
                        {[option.designation, option.email]
                          .filter(Boolean)
                          .join(' · ')}
                      </span>
                    </div>
                  );
                }
                return <span>{option.label}</span>;
              }}
              styles={{
                option: (base, state) => ({
                  ...base,
                  backgroundColor: state.isDisabled
                    ? 'transparent'
                    : base.backgroundColor,
                  cursor: state.isDisabled ? 'default' : 'pointer',
                  padding: state.data.isHeader
                    ? '8px 12px 4px 12px'
                    : '8px 12px'
                })
              }}
            />
          </div>
          <DialogFooter className='gap-2'>
            <Button
              variant="outline"
              onClick={() => setIsAddOpen({ type: null })}
            >
              Cancel
            </Button>
            <Button onClick={handleAddConfirm} disabled={!selectedToAdd}>
              Add to List
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* --- Delete Entity Assigned Items Confirmation --- */}
      <AlertDialog
        open={!!deleteConfirm}
        onOpenChange={() => setDeleteConfirm(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Are you absolutely sure?</AlertDialogTitle>
            <AlertDialogDescription>
              This will remove{' '}
              <span className="font-semibold">"{deleteConfirm?.name}"</span>{' '}
              from this record. This action can be undone by re-adding the item.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleRemove}
              className="bg-red-600 hover:bg-red-700"
            >
              Remove
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
};

// --- Sub-component for Cleaner Layout ---
interface SelectionCardProps {
  title: string;
  icon: React.ReactNode;
  items: any[];
  labelKey: string;
  isLoading: boolean;
  onAdd: () => void;
  onRemove: (item: any) => void;
}

const SelectionCard = ({
  title,
  icon,
  items,
  labelKey,
  isLoading,
  onAdd,
  onRemove
}: SelectionCardProps) => (
  <Card className="border border-gray-200 bg-white shadow-sm">
    <CardHeader className="flex flex-row items-center justify-between space-y-0 rounded-t-xl border-gray-300 bg-gray-100 pb-2">
      <CardTitle className="flex items-center gap-2 text-sm font-bold uppercase tracking-wider text-black">
        {icon}
        {title}
      </CardTitle>
      <Button size="sm" onClick={onAdd} className="h-8 gap-1">
        <Plus className="h-3.5 w-3.5" /> Add
      </Button>
    </CardHeader>
    <CardContent className="pt-4">
      {isLoading && items.length === 0 ? (
        <div className="flex justify-center py-6">
          <Loader2 className="h-6 w-6 animate-spin text-black" />
        </div>
      ) : items.length > 0 ? (
        <div className="flex flex-wrap gap-2">
          {items.map((item) => (
            <Badge
              key={item._id}
              className="items-center gap-1 text-black border-gray-200 bg-white py-1 pl-3 pr-1 text-sm font-normal"
            >
              {item[labelKey]}
              <Button
                variant="ghost"
                size="icon"
                className="h-5 w-5 rounded-full hover:bg-red-100 hover:text-red-600"
                onClick={() => onRemove(item)}
              >
                <Trash2 className="h-3.5 w-3.5" />
              </Button>
            </Badge>
          ))}
        </div>
      ) : (
        <div className="flex flex-col items-center justify-center rounded-lg border-2 border-dashed border-gray-200 py-6 text-black">
          <AlertCircle className="mb-2 h-8 w-8 opacity-20" />
          <p className="text-xs">No {title.toLowerCase()} assigned</p>
        </div>
      )}
    </CardContent>
  </Card>
);

export default SettingsTab;