import { useEmployeeAccess } from '@/routes/hooks/use-employee-access';
import React, { useState, useEffect, useRef } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow
} from '@/components/ui/table';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import {
  Users,
  Info,
  User,
  Search,
  RotateCcw,
  Clock,
  CheckCircle,
  Upload,
  FileText,
  AlertTriangle,
  Trash2,
  XCircle,
  Loader2
} from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogClose
} from '@/components/ui/dialog';
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger
} from '@/components/ui/tooltip';
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger
} from '@/components/ui/sheet';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

import ReactSelect from 'react-select';
import DatePicker from 'react-datepicker';
import 'react-datepicker/dist/react-datepicker.css';

import axiosInstance from '@/lib/axios';
import { useNavigate } from 'react-router-dom';
import { useToast } from '@/components/ui/use-toast';
import { BlinkingDots } from '@/components/shared/blinking-dots';
import moment from '@/lib/moment-setup';
import { DynamicPagination } from '@/components/shared/DynamicPagination';

import { z } from 'zod';
import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Textarea } from '@/components/ui/textarea';
import { useSelector } from 'react-redux';
import { cn } from '@/lib/utils';
import { formatHHmm } from '@/lib/hours';
import { formatSlots, parseHours, type TimeSlot } from '@/lib/working-pattern';
import LeaveRequestForEmployee from '@/components/leave/LeaveRequestForEmployee';

// --- INTERFACES ---
interface LeaveDay {
  leaveDate: string;
  leaveType: string;
  duration?: number;
  _id?: string;
}

interface LeaveDayUI {
  leaveDate: Date;
  leaveType: string;
  duration: number | string;
}

interface LeaveHistory {
  message: string;
  timestamp: string;
  userId: string | any;
  createdAt?: string;
}

interface LeaveRequest {
  _id: string;
  holidayYear: string;
  userId: {
    _id: string;
    name: string;
    firstName: string;
    lastName: string;
    image?: string;
  };
  startDate: string;
  endDate: string;
  title: string;
  reason: string;
  status: 'pending' | 'approved' | 'rejected';
  holidayType: string;
  totalDays: number;
  totalHours: number;
  documents?: string[];
  createdAt: string;
  updatedAt: string;
  leaveDays?: LeaveDay[];
  history?: LeaveHistory[];
  isBankHoliday?: boolean;
  /** The department manager's recommendation - never the final decision. */
  managerStatus?: 'pending' | 'approved' | 'rejected';
  approvals?: {
    userId?: { _id: string; name?: string; firstName?: string; lastName?: string } | string;
    role: 'admin' | 'manager' | 'system';
    action: 'approved' | 'rejected' | 'updated';
    createdAt?: string;
  }[];
}

interface WorkingPatternDay {
  day: string;
  isWorkingDay: boolean;
  slots?: TimeSlot[];
  startTime?: string;
  endTime?: string;
  hours: number;
}

interface WorkingPattern {
  _id: string;
  patternId: string;
  name: string;
  days: WorkingPatternDay[];
}

interface EmployeeOption {
  value: string;
  label: string;
}

interface DepartmentOption {
  value: string;
  label: string;
}

interface HolidayFormErrors {
  holidayYear?: string;
  reason?: string;
  holidayType?: string;
  dateRange?: string;
  totalDays?: string;
  totalHours?: string;
  employee?: string;
  uploadedFiles?: string;
}

// --- ZOD SCHEMAS ---
const leaveProcessSchema = z
  .object({
    totalDays: z.preprocess(
      (val) => (val === '' || Number.isNaN(Number(val)) ? NaN : Number(val)),
      z
        .number({ invalid_type_error: 'Number of days is required' })
        .min(1, 'Number of days must be at least 1')
    ),
    totalHours: z.preprocess(
      (val) => (val === '' || Number.isNaN(Number(val)) ? NaN : Number(val)),
      z.number().min(0, 'Hours cannot be negative')
    ),
    startDate: z
      .string({ required_error: 'Start date is required' })
      .min(1, 'Start date is required'),
    endDate: z.string({ required_error: 'End date is required' }).min(1, 'End date is required'),
    reason: z.string().optional()
  })
  .refine(
    (data) => {
      if (!data.startDate || !data.endDate) return true;
      return new Date(data.endDate).getTime() >= new Date(data.startDate).getTime();
    },
    {
      message: 'End date must be on or after start date',
      path: ['endDate']
    }
  );

type LeaveProcessFormValues = z.infer<typeof leaveProcessSchema>;

// --- CONSTANTS ---
const STATUS_OPTIONS = [
  { value: 'pending', label: 'Pending' },
  { value: 'approved', label: 'Approved' },
  { value: 'rejected', label: 'Rejected' }
];

const selectStyles = {
  control: (base: any, state: any) => ({
    ...base,
    minHeight: '40px',
    borderRadius: '6px',
    fontSize: '14px'
  }),
  placeholder: (base: any) => ({ ...base, color: '#94a3b8', fontSize: '14px' }),
  option: (base: any, state: any) => ({
    ...base,
    color: state.isSelected ? 'white' : '#1e293b',
    fontSize: '14px'
  }),
  singleValue: (base: any) => ({ ...base, fontSize: '14px' }),
  menu: (base: any) => ({ ...base, zIndex: 9999 })
};

/** Hours a day of leave is worth when the employee has no working pattern. */
const DEFAULT_HOURS_PER_DAY = 8;

const WEEK_DAYS = [
  'monday',
  'tuesday',
  'wednesday',
  'thursday',
  'friday',
  'saturday',
  'sunday'
];

/**
 * Hours a date is worth on the employee's working pattern: its day's hours,
 * 0 on a day off, or the default when they have no pattern.
 */
const hoursForDate = (pattern: WorkingPattern | null, date: Date): number => {
  if (!pattern) return DEFAULT_HOURS_PER_DAY;
  const weekday = WEEK_DAYS[moment(date).isoWeekday() - 1];
  const entry = pattern.days?.find((d) => d.day === weekday);
  return entry?.isWorkingDay ? Number(entry.hours) || 0 : 0;
};

/** The pattern's time slots for a date - "09:00 - 12:00, 13:00 - 17:00". */
const timesForDate = (pattern: WorkingPattern | null, date: Date): string => {
  if (!pattern) return '';
  const weekday = WEEK_DAYS[moment(date).isoWeekday() - 1];
  const entry = pattern.days?.find((d) => d.day === weekday);
  return entry?.isWorkingDay ? formatSlots(entry) : '';
};

/** The leave type a day is stored as, given its hours. */
/** Leave type labels - bankHoliday is booked by the system, never requested. */
const LEAVE_TYPE_LABELS: Record<string, string> = {
  holiday: 'Holiday',
  bankHoliday: 'Bank Holiday',
  absence: 'Absence',
  sick: 'Sick Leave',
  family: 'Family Leave'
};

const leaveTypeLabel = (type?: string) => (type ? LEAVE_TYPE_LABELS[type] || type : '-');

/** Paid leave types: annual leave and bank holidays. */
const isPaidLeaveType = (type: string) => type === 'holiday' || type === 'bankHoliday';

const dayLeaveType = (hours: number, holidayType: string) =>
  holidayType === 'bankHoliday'
    ? 'paid'
    : hours === 0
    ? 'dayoff'
    : isPaidLeaveType(holidayType)
    ? 'paid'
    : 'unpaid';

/** One entry per day from start to end, measured off the working pattern. */
const buildPatternDays = (
  start: Date,
  end: Date,
  holidayType: string,
  pattern: WorkingPattern | null
): LeaveDayUI[] => {
  const days: LeaveDayUI[] = [];
  const current = new Date(start);
  while (current <= end) {
    const hours = hoursForDate(pattern, current);
    days.push({
      leaveDate: new Date(current),
      leaveType: dayLeaveType(hours, holidayType),
      duration: hours
    });
    current.setDate(current.getDate() + 1);
  }
  return days;
};

/** A day's hours as a number - typed as HH:mm ("7:30") or held as decimal (7.5). */
const toHours = (value: number | string | undefined | null): number => {
  if (typeof value === 'number') return Number.isFinite(value) ? Math.max(0, value) : 0;
  const text = String(value ?? '').trim();
  if (!text) return 0;
  const parsed = text.includes(':') ? parseHours(text) : parseFloat(text);
  return parsed && Number.isFinite(parsed) ? Math.max(0, parsed) : 0;
};

const sumHours = (days: LeaveDayUI[]) =>
  parseFloat(days.reduce((acc, day) => acc + toHours(day.duration), 0).toFixed(2));

/** Days that carry hours - the working days of the leave. */
const countWorkingDays = (days: LeaveDayUI[]) =>
  days.filter((day) => toHours(day.duration) > 0).length;

const fetchWorkingPattern = async (userId: string): Promise<WorkingPattern | null> => {
  try {
    const res = await axiosInstance.get(`/leave/working-pattern/${userId}`);
    return res.data?.data?.pattern || null;
  } catch (err) {
    console.error('Failed to load working pattern:', err);
    return null;
  }
};

const personName = (person: any) => {
  if (!person || typeof person !== 'object') return 'Someone';
  return (
    [person.firstName, person.lastName].filter(Boolean).join(' ') || person.name || 'Someone'
  );
};

const getFileNameFromUrl = (url: string) => {
  if (!url) return 'Document';
  try {
    const decoded = decodeURIComponent(url);
    const parts = decoded.split('/');
    const filenameWithPrefix = parts[parts.length - 1];
    const match = filenameWithPrefix.match(/^\d+-(.+)$/);
    return match ? match[1] : filenameWithPrefix;
  } catch (e) {
    return 'Document';
  }
};

// --- COMPONENTS ---
interface LeaveApprovalPageProps {
  /**
   * 'admin' lists every employee's leave. 'manager' lists only the staff of
   * the departments the signed-in user heads - a department manager approves,
   * rejects and edits their staff's leave from this same page.
   */
  scope?: 'admin' | 'manager';
  /**
   * Render only the process sheet and its confirmations, for another page to
   * open a single request in - My Staff's "Check" button does this.
   */
  sheetOnly?: boolean;
  /** The request to open in the sheet. */
  focusLeaveId?: string;
  /** Bump to open the same request again after its sheet was closed. */
  focusNonce?: number;
  /** Called once an approve, reject, update or delete has gone through. */
  onDone?: () => void;
}

const LeaveApprovalPage: React.FC<LeaveApprovalPageProps> = ({
  scope = 'admin',
  sheetOnly = false,
  focusLeaveId,
  focusNonce,
  onDone
}) => {
  const isManagerScope = scope === 'manager';
  const { canCreate, canEdit, canDelete } = useEmployeeAccess();
  // HR Leave Approval follows the designation's Leave Approval permission. The
  // manager scope (My Staff) has its own rules, so it is left unrestricted here.
  const canCreateLeave = isManagerScope || canCreate('hr', 'leaveApproval');
  const canEditLeave = isManagerScope || canEdit('hr', 'leaveApproval');
  const canDeleteLeave = isManagerScope || canDelete('hr', 'leaveApproval');
  /**
   * A department manager's approve/reject (My Staff) is a recommendation; only
   * a decision on HR Leave Approval approves the leave.
   */
  const approvalLevel = isManagerScope ? 'manager' : 'admin';
  const [leaves, setLeaves] = useState<LeaveRequest[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  // ── MODAL STATE ──
  const [showRejectConfirmModal, setShowRejectConfirmModal] = useState(false);
  const [showApproveConfirmModal, setShowApproveConfirmModal] = useState(false);
  // Pending form data captured when user clicks Approve, before confirmation
  const [pendingApproveData, setPendingApproveData] = useState<LeaveProcessFormValues | null>(null);
  // Reject an already-approved leave
  const [showRejectApprovedModal, setShowRejectApprovedModal] = useState(false);
  // Delete a rejected leave
  const [showDeleteRejectedModal, setShowDeleteRejectedModal] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [isRejecting, setIsRejecting] = useState(false);
  const [isUpdating, setIsUpdating] = useState(false);
  /** An approve/reject is on its way - the confirm buttons wait for it. */
  const [isSubmittingAction, setIsSubmittingAction] = useState(false);
  /**
   * Set the moment a request starts, before React re-renders the disabled
   * button, so a fast second click cannot send the same request twice.
   */
  const actionInFlight = useRef(false);
  const [showUpdateConfirmModal, setShowUpdateConfirmModal] = useState(false);
  const [pendingUpdateData, setPendingUpdateData] = useState<LeaveProcessFormValues | null>(null);

  // File Upload State
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [uploadedFiles, setUploadedFiles] = useState<{ name: string; url: string }[]>([]);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);

  // Approval Sheet State
  const [isSheetOpen, setIsSheetOpen] = useState(false);
  const [selectedLeave, setSelectedLeave] = useState<LeaveRequest | null>(null);
  const [editLeaveDays, setEditLeaveDays] = useState<LeaveDayUI[]>([]);
  const [approvalPattern, setApprovalPattern] = useState<WorkingPattern | null>(null);

  // Filter State
  const [employeeOptions, setEmployeeOptions] = useState<EmployeeOption[]>([]);
  const [selectedEmployee, setSelectedEmployee] = useState<EmployeeOption | null>(null);
  const [selectedDepartment, setSelectedDepartment] = useState<DepartmentOption | null>(null);
  const [selectedStatus, setSelectedStatus] = useState<{ value: string; label: string } | null>(
    { value: 'pending', label: 'Pending' }
  );
  const [dateRange, setDateRange] = useState<[Date | null, Date | null]>([null, null]);
  const [startDate, endDate] = dateRange;

  // --- CREATE LEAVE REQUEST STATE ---
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [formErrors, setFormErrors] = useState<HolidayFormErrors>({});
  const { toast } = useToast();
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [entriesPerPage, setEntriesPerPage] = useState(100);
  const navigate = useNavigate();
  const user = useSelector((state: any) => state.auth?.user) || null;

  // --- FORM SETUP ---
  const form = useForm<LeaveProcessFormValues>({
    resolver: zodResolver(leaveProcessSchema),
    defaultValues: {
      totalDays: 1,
      totalHours: 8,
      endDate: ''
    }
  });

  const isInitialLoad = useRef(true);

  const watchedStartDate = form.watch('startDate');
  const watchedEndDate = form.watch('endDate');
  const approvalStartDate = watchedStartDate
    ? new Date(watchedStartDate)
    : selectedLeave?.startDate
    ? new Date(selectedLeave.startDate)
    : null;
  const approvalEndDate = watchedEndDate
    ? new Date(watchedEndDate)
    : selectedLeave?.endDate
    ? new Date(selectedLeave.endDate)
    : null;

  // --- FILE UPLOAD LOGIC ---
  const handleFileSelect = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.target.files || []);
    if (!files.length) return;

    for (const file of files) {
      if (file.size > 20 * 1024 * 1024) {
        setUploadError(`File too large: ${file.name}. Must be less than 20MB.`);
        return;
      }
    }

    setIsUploading(true);
    setUploadError(null);
    setFormErrors((prev) => ({ ...prev, uploadedFiles: undefined }));

    try {
      const uploadPromises = files.map(async (file) => {
        const formData = new FormData();
        const targetUserId =
          selectedLeave?.userId?._id || user?._id;
        formData.append('entityId', targetUserId);
        formData.append('file_type', 'document');
        formData.append('file', file);

        const res = await axiosInstance.post('/documents', formData, {
          headers: { 'Content-Type': 'multipart/form-data' }
        });

        return { name: file.name, url: res.data?.data?.fileUrl };
      });

      const uploadedResults = await Promise.all(uploadPromises);
      setUploadedFiles((prev) => [...prev, ...uploadedResults]);

      if (isSheetOpen && selectedLeave) {
        setSelectedLeave((prev) =>
          prev
            ? {
                ...prev,
                documents: [
                  ...(prev.documents || []),
                  ...uploadedResults.map((f) => f.url)
                ]
              }
            : prev
        );
      }
    } catch (err) {
      setUploadError('Failed to upload one or more documents.');
    } finally {
      setIsUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleRemoveFile = (indexToRemove: number) => {
    setUploadedFiles((prev) => {
      const updated = prev.filter((_, index) => index !== indexToRemove);
      if (isSheetOpen && selectedLeave) {
        setSelectedLeave((curr) =>
          curr ? { ...curr, documents: updated.map((f) => f.url) } : curr
        );
      }
      return updated;
    });
  };

  const UploadSection = () => (
    <div className="space-y-2 mt-4">
      <Label className="text-sm font-semibold text-black">Attachments</Label>
      <div
        className={cn(
          'relative flex flex-col items-center justify-center rounded-xl h-28 border-2 border-dashed p-8 transition-all',
          isUploading
            ? 'border-medicareLink bg-medicareLink/5'
            : formErrors.uploadedFiles
            ? 'border-red-500 bg-red-50 hover:bg-red-100/50'
            : 'border-gray-300 bg-gray-50 hover:border-gray-400 hover:bg-gray-100/80'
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
            <div className="h-6 w-6 animate-spin rounded-full border-2 border-medicareLink border-t-transparent"></div>
            <p className="text-sm font-medium text-medicareLink">Uploading files...</p>
          </div>
        ) : (
          <div className="pointer-events-none flex flex-col items-center gap-2 text-center">
            <div className="mb-1 flex h-10 w-10 items-center justify-center rounded-full bg-white shadow-sm">
              <Upload
                className={cn(
                  'h-5 w-5',
                  formErrors.uploadedFiles ? 'text-red-500' : 'text-gray-500'
                )}
              />
            </div>
            <span
              className={cn(
                'text-sm font-semibold',
                formErrors.uploadedFiles ? 'text-red-600' : 'text-gray-700'
              )}
            >
              Click or drag to upload
            </span>
            <span className="text-xs text-gray-500">(Max 20MB)</span>
          </div>
        )}
      </div>

      {formErrors.uploadedFiles && !isUploading && (
        <p className="text-xs font-medium text-red-500">{formErrors.uploadedFiles}</p>
      )}
      {uploadError && (
        <p className="mt-2 flex items-center gap-1 text-sm font-medium text-red-500">
          <span className="h-1 w-1 rounded-full bg-red-500"></span> {uploadError}
        </p>
      )}

      {uploadedFiles.length > 0 && (
        <div className="mt-4 rounded-lg border border-gray-200 bg-gray-50/50 p-2">
          <ul className="max-h-[140px] space-y-2 overflow-y-auto pr-1">
            {uploadedFiles.map((file, index) => (
              <li
                key={index}
                className="flex items-center justify-between rounded-md border border-gray-200 bg-white px-3 py-2 text-sm shadow-sm"
              >
                <div className="flex items-center gap-2 overflow-hidden">
                  <FileText className="h-4 w-4 flex-shrink-0 text-medicareLink" />
                  <span className="truncate font-medium text-gray-700" title={file.name}>
                    {file.name}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => handleRemoveFile(index)}
                  className="ml-3 text-gray-400 transition-colors hover:text-red-500"
                >
                  &times;
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );

  // --- FETCH EMPLOYEES ---
  useEffect(() => {
    if (sheetOnly) return;
    const fetchFilterOptions = async () => {
      try {
        // A manager picks only from their own staff.
        const empRes = await axiosInstance.get(
          isManagerScope ? '/my-staff/staff' : `/users?limit=all&role=employee&status=active`
        );
        const employees = empRes.data.data?.result || empRes.data.data || [];
        setEmployeeOptions(
          employees.map((e: any) => ({
            value: e._id,
            label: `${e.firstName} ${e.lastName}`
          }))
        );
      } catch (err) {
        console.error('Failed to fetch filter options:', err);
      }
    };
    fetchFilterOptions();
  }, []);

  // WORKING PATTERN FOR APPROVAL MODE
  const selectedLeaveUserId = selectedLeave?.userId?._id;
  useEffect(() => {
    if (!selectedLeaveUserId) {
      setApprovalPattern(null);
      return;
    }
    let cancelled = false;
    fetchWorkingPattern(selectedLeaveUserId).then((pattern) => {
      if (!cancelled) setApprovalPattern(pattern);
    });
    return () => {
      cancelled = true;
    };
  }, [selectedLeaveUserId]);

  // --- FETCH LEAVE REQUESTS ---
  const fetchLeaveRequests = async (paramsOverride?: {
    employee?: EmployeeOption | null;
    department?: DepartmentOption | null;
    status?: { value: string; label: string } | null;
    from?: Date | null;
    to?: Date | null;
  }) => {

    const employee = paramsOverride?.employee ?? selectedEmployee;
    const status = paramsOverride?.status ?? selectedStatus;
    const from = paramsOverride?.from ?? startDate;
    const to = paramsOverride?.to ?? endDate;

    setLoading(true);
    try {
      const params: any = {
        page: currentPage,
        limit: entriesPerPage,
        status: status?.value || undefined,
        userId: employee?.value || undefined,
        fromDate: from
          ? `${from.getFullYear()}-${String(from.getMonth() + 1).padStart(2, '0')}-${String(from.getDate()).padStart(2, '0')}`
          : undefined,
        toDate: to
          ? `${to.getFullYear()}-${String(to.getMonth() + 1).padStart(2, '0')}-${String(to.getDate()).padStart(2, '0')}`
          : undefined
      };

      const res = await axiosInstance.get(isManagerScope ? '/my-staff/leaves' : `/leave`, {
        params
      });
      const apiResponse = res.data;
      if (apiResponse.success && apiResponse.data) {
        setLeaves(apiResponse.data.result || []);
        setTotalPages(apiResponse.data.meta?.totalPage || 1);
      }
    } catch (err) {
      setError('Unable to load leave requests.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (sheetOnly) return;
    fetchLeaveRequests();
  }, [currentPage, entriesPerPage]);

  /** After a decision: refresh the list, or hand back to the page that opened the sheet. */
  const refreshAfterAction = () => {
    if (sheetOnly) {
      onDone?.();
      return;
    }
    fetchLeaveRequests();
  };

  const handleSearch = () => {
    setCurrentPage(1);
    fetchLeaveRequests();
  };

  const handleReset = () => {
    const defaultStatus = { value: 'pending', label: 'Pending' };
    setSelectedEmployee(null);
    setSelectedDepartment(null);
    setSelectedStatus(defaultStatus);
    setDateRange([null, null]);
    setCurrentPage(1);
    fetchLeaveRequests({
      employee: null,
      department: null,
      status: defaultStatus,
      from: null,
      to: null
    });
  };

  // --- APPROVE / UPDATE / REJECT / DELETE ACTIONS ---

  /** A day's hours, typed as HH:mm. Kept as typed until blur tidies it. */
  const handleEditDayDurationChange = (index: number, newDuration: string) => {
    const updatedDays = [...editLeaveDays];
    updatedDays[index] = {
      ...updatedDays[index],
      duration: newDuration,
      leaveType: dayLeaveType(toHours(newDuration), selectedLeave?.holidayType || '')
    };
    setEditLeaveDays(updatedDays);
    form.setValue('totalHours', sumHours(updatedDays));
  };

  const toUTCDateISO = (inputDate: Date | string | undefined | null): string | undefined => {
    if (!inputDate) return undefined;
    const d = typeof inputDate === 'string' ? new Date(inputDate) : inputDate;
    return new Date(
      Date.UTC(d.getFullYear(), d.getMonth(), d.getDate())
    ).toISOString();
  };

  const rebuildApprovalLeaveDays = (startISO: string, endISO: string) => {
    if (!selectedLeave) return;
    const daysArr = buildPatternDays(
      new Date(startISO),
      new Date(endISO),
      selectedLeave.holidayType,
      approvalPattern
    );
    setEditLeaveDays(daysArr);
    form.setValue('totalDays', countWorkingDays(daysArr) || daysArr.length);
    form.setValue('totalHours', sumHours(daysArr));
  };

  const handleApprovalDateChange = (field: 'startDate' | 'endDate', date: Date | null) => {
    if (!date || !selectedLeave) return;
    const newISO = toUTCDateISO(date)!;
    let startISO =
      field === 'startDate' ? newISO : form.getValues('startDate') || selectedLeave.startDate;
    let endISO =
      field === 'endDate' ? newISO : form.getValues('endDate') || selectedLeave.endDate;
    if (new Date(startISO) > new Date(endISO)) {
      [startISO, endISO] = [endISO, startISO];
    }
    form.setValue('startDate', startISO);
    form.setValue('endDate', endISO);
    setSelectedLeave((prev) =>
      prev ? { ...prev, startDate: startISO, endDate: endISO } : prev
    );
    rebuildApprovalLeaveDays(startISO, endISO);
    form.trigger(['startDate', 'endDate']);
  };

  const handleActionSubmit = async (
    action: 'approved' | 'rejected' | 'update',
    formData?: LeaveProcessFormValues
  ) => {
    if (!selectedLeave) return;

    if ((action === 'approved' || action === 'update') && formData) {
      if (
        selectedLeave?.holidayType === 'holiday' &&
        !selectedLeave?.isBankHoliday &&
        formData.totalHours < 1
      ) {
        form.setError('totalHours', {
          type: 'manual',
          message: 'Total hours must be at least 1 for holidays'
        });
        return;
      }
    }

    if (actionInFlight.current) return;
    actionInFlight.current = true;
    setIsSubmittingAction(true);

    try {
      const payload: any = {};
      if (action !== 'update') payload.status = action;

      if ((action === 'approved' || action === 'update') && formData) {
        const payloadStart = toUTCDateISO(
          form.getValues('startDate') || selectedLeave.startDate
        );
        const payloadEnd = toUTCDateISO(formData.endDate);
        payload.totalDays = formData.totalDays;
        payload.totalHours = formData.totalHours;
        payload.startDate = payloadStart;
        payload.endDate = payloadEnd;
        payload.reason = formData.reason;
        payload.documents = uploadedFiles.map((f) => f.url);
        payload.leaveDays = filterDaysWithinRange(
          editLeaveDays,
          payloadStart,
          payloadEnd
        ).map((day) => ({
          leaveDate: day.leaveDate,
          leaveType: dayLeaveType(toHours(day.duration), selectedLeave?.holidayType || ''),
          duration: toHours(day.duration)
        }));
      }

      payload.actionUserId = user?._id;
      payload.approvalLevel = approvalLevel;
      await axiosInstance.patch(`/leave/${selectedLeave._id}`, payload);

      refreshAfterAction();
      toast({
        title:
          isManagerScope && action !== 'update'
            ? `Leave request ${action} as department manager - awaiting final approval`
            : `Leave request ${action === 'update' ? 'updated' : action} successfully`
      });
      setIsSheetOpen(false);
      setShowRejectConfirmModal(false);
      setShowApproveConfirmModal(false);
      setPendingApproveData(null);
    } catch (err: any) {
      toast({
        title: 'Failed to update leave request',
        description: err.response?.data?.message || 'Check console for details',
        variant: 'destructive'
      });
    } finally {
      actionInFlight.current = false;
      setIsSubmittingAction(false);
    }
  };

  // Reject an already-approved leave (patch status → rejected)
  const handleRejectApproved = async () => {
    if (!selectedLeave) return;
    if (actionInFlight.current) return;
    actionInFlight.current = true;
    setIsRejecting(true);
    try {
      await axiosInstance.patch(`/leave/${selectedLeave._id}`, {
        status: 'rejected',
        actionUserId: user?._id,
        approvalLevel
      });
      toast({ title: 'Leave request has been rejected successfully.' });
      setShowRejectApprovedModal(false);
      setIsSheetOpen(false);
      refreshAfterAction();
    } catch (err: any) {
      toast({
        title: 'Failed to reject leave request',
        description: err.response?.data?.message || 'Check console for details',
        variant: 'destructive'
      });
    } finally {
      actionInFlight.current = false;
      setIsRejecting(false);
    }
  };

  // Update an already-approved leave's details
  const handleUpdateApproved = async (formData: LeaveProcessFormValues) => {
    if (!selectedLeave) return;
    if (actionInFlight.current) return;
    actionInFlight.current = true;
    setIsUpdating(true);
    try {
      const payloadStart = toUTCDateISO(formData.startDate || selectedLeave.startDate);
      const payloadEnd = toUTCDateISO(formData.endDate || selectedLeave.endDate);
      const payload: any = {
        totalDays: formData.totalDays,
        totalHours: formData.totalHours,
        startDate: payloadStart,
        endDate: payloadEnd,
        reason: formData.reason,
        documents: uploadedFiles.map((f) => f.url),
        leaveDays: filterDaysWithinRange(editLeaveDays, payloadStart, payloadEnd).map(
          (day) => ({
            leaveDate: day.leaveDate,
            leaveType: dayLeaveType(toHours(day.duration), selectedLeave?.holidayType || ''),
            duration: toHours(day.duration)
          })
        ),
        actionUserId: user?._id,
        approvalLevel
      };

      await axiosInstance.patch(`/leave/${selectedLeave._id}`, payload);
      toast({ title: 'Leave details updated successfully.' });
      setShowUpdateConfirmModal(false);
      setPendingUpdateData(null);
      setIsSheetOpen(false);
      refreshAfterAction();
    } catch (err: any) {
      toast({
        title: 'Failed to update leave details',
        description: err.response?.data?.message || 'Check console for details',
        variant: 'destructive'
      });
    } finally {
      actionInFlight.current = false;
      setIsUpdating(false);
    }
  };

  // Delete a rejected leave
  const handleDeleteRejected = async () => {
    if (!selectedLeave) return;
    if (actionInFlight.current) return;
    actionInFlight.current = true;
    setIsDeleting(true);
    try {
      await axiosInstance.delete(`/leave/${selectedLeave._id}`);
      toast({ title: 'Leave request deleted successfully.' });
      setShowDeleteRejectedModal(false);
      setIsSheetOpen(false);
      refreshAfterAction();
    } catch (err: any) {
      toast({
        title: 'Failed to delete leave request',
        description: err.response?.data?.message || 'Check console for details',
        variant: 'destructive'
      });
    } finally {
      actionInFlight.current = false;
      setIsDeleting(false);
    }
  };

  const filterDaysWithinRange = (
    days: LeaveDayUI[],
    startISO?: string,
    endISO?: string
  ): LeaveDayUI[] => {
    if (!startISO || !endISO) return days;
    const rangeStart = moment(startISO).format('YYYY-MM-DD');
    const rangeEnd = moment(endISO).format('YYYY-MM-DD');
    return days.filter((day) => {
      const d = moment(day.leaveDate).format('YYYY-MM-DD');
      return d >= rangeStart && d <= rangeEnd;
    });
  };

  const openApprovalSheet = (request: LeaveRequest) => {
    setSelectedLeave(request);

    const rangeStart = moment(request.startDate).format('YYYY-MM-DD');
    const rangeEnd = moment(request.endDate).format('YYYY-MM-DD');
    const mappedDays =
      request.leaveDays
        ?.map((ld) => ({
          leaveDate: new Date(ld.leaveDate),
          leaveType: ld.leaveType,
          duration: ld.duration ?? 0
        }))
        .filter((day) => {
          const d = moment(day.leaveDate).format('YYYY-MM-DD');
          return d >= rangeStart && d <= rangeEnd;
        }) || [];
    setEditLeaveDays(mappedDays);

    let initialTotalHours = request.totalHours || 0;
    if (mappedDays.length > 0) {
      const daySum = mappedDays.reduce((acc, day) => {
        const v = parseFloat(String(day.duration));
        return acc + (isNaN(v) ? 0 : v);
      }, 0);
      if (daySum > 0) initialTotalHours = daySum;
    }

    if (request.documents && request.documents.length > 0) {
      setUploadedFiles(
        request.documents.map((url) => ({ name: getFileNameFromUrl(url), url }))
      );
    } else {
      setUploadedFiles([]);
    }

    form.reset({
      totalDays: request.totalDays || mappedDays.length || 1,
      totalHours: initialTotalHours,
      startDate: request.startDate,
      endDate: request.endDate,
      reason: request.reason || ''
    });

    setIsSheetOpen(true);
  };

  useEffect(() => {
    if (!focusLeaveId) return;
    let cancelled = false;
    axiosInstance
      .get(`/leave/${focusLeaveId}`)
      .then((res) => {
        const leave = res.data?.data;
        if (!cancelled && leave) openApprovalSheet(leave);
      })
      .catch((err) => {
        if (cancelled) return;
        toast({
          title: 'Could not open the leave request',
          description: err?.response?.data?.message || 'Please try again.',
          variant: 'destructive'
        });
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focusLeaveId, focusNonce]);

  const formatDate = (dateString: string) =>
    moment(dateString).startOf('day').format('DD MMM YYYY');

  /** Who last approved or rejected the request, and in what capacity. */
  /** The latest approve/reject taken at one stage. */
  const latestDecision = (request: LeaveRequest, roles: string[]) =>
    [...(request.approvals || [])]
      .reverse()
      .find(
        (a) => roles.includes(a.role) && (a.action === 'approved' || a.action === 'rejected')
      );

  /** The department manager's recommendation, e.g. "Approved by Jane Smith (Department manager)". */
  const managerDecisionText = (request: LeaveRequest) => {
    const decision = latestDecision(request, ['manager']);
    if (!decision) return '';
    const verb = decision.action === 'approved' ? 'Approved' : 'Rejected';
    return `${verb} by ${personName(decision.userId)} (Department manager)`;
  };

  /** The final decision, taken on HR Leave Approval. */
  const finalDecisionText = (request: LeaveRequest) => {
    const decision = latestDecision(request, ['admin', 'system']);
    if (!decision) return '';
    if (decision.role === 'system') return 'Booked automatically for the bank holiday';
    const verb = decision.action === 'approved' ? 'Approved' : 'Rejected';
    return `${verb} by ${personName(decision.userId)} (Admin)`;
  };

  /** Both stages, for the table and the sheet. */
  const lastDecision = (request: LeaveRequest) => {
    const manager = managerDecisionText(request);
    const final = finalDecisionText(request);
    if (request.status === 'pending') {
      return manager ? `${manager} - awaiting final approval` : '';
    }
    return [manager, final].filter(Boolean).join(' · ');
  };

  const getStatusBadgeClass = (status: string) => {
    if (status === 'approved') return 'bg-green-500 text-white hover:bg-green-500';
    if (status === 'rejected') return 'bg-red-500 text-white hover:bg-red-500';
    return 'bg-yellow-500 text-white hover:bg-yellow-500';
  };

  const LeaveTooltipContent = ({ request }: { request: LeaveRequest }) => {
    const [allowance, setAllowance] = useState<any>(null);
    const [loading, setLoading] = useState<boolean>(true);
    const currentYear = `${moment().format('YYYY')}-${moment().add(1, 'year').format('YYYY')}`;

    useEffect(() => {
      const fetchAllowance = async () => {
        if (!request.userId?._id) return;
        try {
          const res = await axiosInstance.get(
            `/holidays?userId=${request.userId._id}&year=${currentYear}`
          );
          const data = res.data.data?.result || res.data.data || res.data;
          let record = null;
          if (Array.isArray(data)) {
            record = data.find((item: any) => item.year === currentYear);
          } else if (data?.year === currentYear) {
            record = data;
          }

          if (record) {
            setAllowance({
              carryForward: record.carryForward || 0,
              holidayEntitlement: record.holidayEntitlement || 0,
              holidayAllowance: record.holidayAllowance || 0,
              holidayAccured: record.holidayAccured || 0,
              usedHours: record.usedHours || 0,
              bookedHours: record.bookedHours || 0,
              requestedHours: record.requestedHours || 0,
              remainingHours: record.remainingHours || 0,
              unpaidLeaveTaken: record.unpaidLeaveTaken || 0,
              unpaidBookedHours: record.unpaidBookedHours || 0,
              unpaidLeaveRequest: record.unpaidLeaveRequest || 0
            });
          }
        } catch (err) {
          setAllowance(null);
        } finally {
          setLoading(false);
        }
      };
      fetchAllowance();
    }, [request.userId?._id]);

    const allowanceStatsList = allowance
      ? [
          { label: 'Carry Forward From Last Year', value: allowance.carryForward, color: 'text-gray-900', labelClass: 'text-gray-500' },
          { label: 'Present Year Holiday Entitlement', value: allowance.holidayEntitlement, color: 'text-gray-900', labelClass: 'text-gray-500' },
          { label: 'Opening This Year', value: allowance.holidayAllowance, color: 'text-red-700', labelClass: 'text-gray-500' },
          { label: 'Holiday Accrued', value: allowance.holidayAccured, color: 'text-gray-900', labelClass: 'text-gray-500' },
          { label: 'Taken', value: allowance.usedHours, color: 'text-green-600', labelClass: 'text-gray-500' },
          { label: 'Booked', value: allowance.bookedHours, color: 'text-orange-600', labelClass: 'text-gray-500' },
          { label: 'Requested', value: allowance.requestedHours, color: 'text-yellow-500', labelClass: 'text-gray-500' },
          { label: 'Balance Remaining', value: allowance.remainingHours, color: 'text-red-700', labelClass: 'font-bold text-gray-900' },
          { label: 'Unpaid Leave Taken', value: allowance.unpaidLeaveTaken, color: 'text-cyan-500', labelClass: 'text-gray-500' },
          { label: 'Unpaid Booked', value: allowance.unpaidBookedHours, color: 'text-blue-600', labelClass: 'text-gray-500' },
          { label: 'Unpaid Requested', value: allowance.unpaidLeaveRequest, color: 'text-blue-600', labelClass: 'text-gray-500' }
        ]
      : [];

    return (
      <div className="w-auto space-y-3 rounded-lg bg-white p-1 shadow-lg">
        <div className="px-3 pb-2 text-[13px]">
          {loading ? (
            <div className="flex justify-center py-4">
              <BlinkingDots size="small" color="bg-medicareLink" />
            </div>
          ) : allowance ? (
            <div className="flex flex-col">
              {allowanceStatsList.map(({ label, value, color, labelClass }, index) => (
                <div
                  key={label}
                  className={`flex items-center justify-between py-[10px] ${
                    index !== allowanceStatsList.length - 1 ? 'border-b border-gray-200' : ''
                  }`}
                >
                  <span className={labelClass}>{label}</span>
                  <span className={`font-semibold ${color}`}>{formatHHmm(value)}</span>
                </div>
              ))}
            </div>
          ) : (
            <div className="py-4 text-center text-gray-500">No data available</div>
          )}
        </div>
      </div>
    );
  };

  // The process sheet and its confirmation dialogs.
  const processingUi = (
    <>
            {/* ── LEAVE APPROVAL / DETAIL SHEET ── */}
            <Sheet
              open={isSheetOpen}
              onOpenChange={(val) => {
                setIsSheetOpen(val);
                if (!val) setUploadError(null);
              }}
            >
              <SheetContent className="w-[90vw] overflow-y-auto sm:max-w-[800px]">
                {selectedLeave && (
                  <>
                    <SheetHeader className="mb-6">
                      <SheetTitle className="text-2xl font-bold">Process Leave Request</SheetTitle>
                        {/* Header Info */}
                      <div className="text-md flex items-center justify-between pb-4 font-semibold">
                        <div className="flex flex-row items-center gap-2">
                          <span>
                            Staff: {selectedLeave.userId?.firstName} {selectedLeave.userId?.lastName}
                          </span>
                          {selectedLeave?.holidayType && (
                            <span className="rounded-full bg-medicareLink px-3 py-1 text-sm font-medium text-white">
                              {leaveTypeLabel(selectedLeave.holidayType)}
                            </span>
                          )}
                        </div>
                      </div>
                      {lastDecision(selectedLeave) && (
                        <p className="-mt-2 text-sm text-gray-600">{lastDecision(selectedLeave)}</p>
                      )}
                      <div className="mt-3 grid grid-cols-1 gap-4 sm:grid-cols-2">
                        <div className="space-y-1">
                          <Label className="text-sm font-semibold ">
                            Start Date (DD-MM-YYYY)
                          </Label>
                          <DatePicker
                            selected={approvalStartDate}
                            onChange={(date) => handleApprovalDateChange('startDate', date)}
                            dateFormat="dd-MM-yyyy"
                            placeholderText="Select start date"
                            className={`h-10 w-full rounded-md border px-3 text-sm focus:border-medicareLink focus:outline-none focus:ring-1 focus:ring-medicareLink ${
                              form.formState.errors.startDate
                                ? 'border-red-500'
                                : 'border-gray-300'
                            }`}
                            wrapperClassName="w-full"
                            isClearable
                            showMonthDropdown
                            showYearDropdown
                            dropdownMode="select"
                            preventOpenOnFocus
                          />
                          {form.formState.errors.startDate && (
                            <p className="text-xs font-medium text-red-500">
                              {form.formState.errors.startDate.message}
                            </p>
                          )}
                        </div>
                        <div className="space-y-1">
                          <Label className="text-sm font-semibold ">
                            End Date (DD-MM-YYYY)
                          </Label>
                          <DatePicker
                            selected={approvalEndDate}
                            onChange={(date) => handleApprovalDateChange('endDate', date)}
                            dateFormat="dd-MM-yyyy"
                            placeholderText="Select end date"
                            className={`h-10 w-full rounded-md border px-3 text-sm focus:border-medicareLink focus:outline-none focus:ring-1 focus:ring-medicareLink ${
                              form.formState.errors.endDate ? 'border-red-500' : 'border-gray-300'
                            }`}
                            wrapperClassName="w-full"
                            isClearable
                            showMonthDropdown
                            showYearDropdown
                            dropdownMode="select"
                            preventOpenOnFocus
                          />
                          {form.formState.errors.endDate && (
                            <p className="text-xs font-medium text-red-500">
                              {form.formState.errors.endDate.message}
                            </p>
                          )}
                        </div>
                      </div>
                    </SheetHeader>

                    <div>
                    

                      {/* Reason Box */}
                      <div className="space-y-2 pb-6">
                        <Label htmlFor="reason">Reason</Label>
                        <Controller
                          name="reason"
                          control={form.control}
                          render={({ field }) => (
                            <Textarea
                              {...field}
                              id="reason"
                              placeholder="Employee's reason for leave..."
                              className="min-h-[80px] border-medicareLink/20 bg-medicareLink/5 focus-visible:ring-medicareLink/20"
                            />
                          )}
                        />
                      </div>

                      {/* Daily Duration Breakdown - every leave type is measured in hours */}
                      {editLeaveDays.length > 0 && (
                        <div className="mb-6 space-y-3 border-b border-gray-100 pb-6">
                          <Label className="block w-full text-sm font-semibold text-black">
                            Daily Duration Breakdown
                            <span className="ml-2 text-xs font-normal text-gray-500">
                              {selectedLeave.isBankHoliday
                                ? 'Bank holiday - booked automatically at 0 hours'
                                : approvalPattern
                                ? `Hours follow the working pattern: ${approvalPattern.name}`
                                : `No working pattern - ${DEFAULT_HOURS_PER_DAY} hours a day`}
                            </span>
                          </Label>
                          <div className="grid max-h-72 grid-cols-2 gap-3 overflow-y-auto rounded-lg border border-gray-200 bg-gray-50/50 p-3 sm:grid-cols-3">
                            {editLeaveDays.map((day: any, idx: number) => (
                              <div
                                key={idx}
                                className="flex flex-col items-center justify-center rounded-md border border-gray-100 bg-white p-3 shadow-sm"
                              >
                                <span className="mb-2 items-center text-center text-[13px] font-semibold text-gray-800">
                                  {moment(day.leaveDate).format('DD MMM, YYYY')}
                                  <br />
                                  {moment(day.leaveDate).format('dddd')}
                                  {timesForDate(approvalPattern, day.leaveDate) && (
                                    <span className="mt-1 block font-mono text-[10px] font-normal text-gray-500">
                                      {timesForDate(approvalPattern, day.leaveDate)}
                                    </span>
                                  )}
                                </span>
                                <Input
                                  aria-label="Hours (hh:mm)"
                                  placeholder="hh:mm"
                                  maxLength={5}
                                  className="h-8 w-24 text-center text-sm font-semibold"
                                  value={
                                    typeof day.duration === 'number'
                                      ? formatHHmm(day.duration)
                                      : day.duration
                                  }
                                  onChange={(e) => handleEditDayDurationChange(idx, e.target.value)}
                                  onBlur={() =>
                                    handleEditDayDurationChange(idx, formatHHmm(toHours(day.duration)))
                                  }
                                  disabled={
                                    selectedLeave.status !== 'pending' &&
                                    selectedLeave.status !== 'approved'
                                  }
                                />
                              </div>
                            ))}
                          </div>
                        </div>
                      )}

                      {/* Total Days / Hours */}
                      <div className="grid grid-cols-2 gap-6 pb-6">
                        <div className="space-y-2">
                          <Label htmlFor="totalDays">Number Of Days</Label>
                          <Controller
                            name="totalDays"
                            control={form.control}
                            render={({ field, fieldState }) => (
                              <>
                                <Input
                                  id="totalDays"
                                  type="number"
                                  min={0}
                                  step="0.5"
                                  {...field}
                                  value={
                                    field.value === 0 || Number.isNaN(field.value) ? '' : field.value
                                  }
                                  onChange={(e) => {
                                    const val = parseFloat(e.target.value);
                                    const newDays = isNaN(val) ? '' : val;
                                    field.onChange(newDays);

                                    if (newDays === '') {
                                      if (selectedLeave.holidayType === 'holiday') {
                                        form.setValue('totalHours', 0);
                                        setEditLeaveDays([]);
                                      }
                                      return;
                                    }

                                    if (newDays >= 1 && selectedLeave?.startDate) {
                                      const start = new Date(selectedLeave.startDate);
                                      const addedDays = Math.max(0, Math.ceil(Number(newDays)) - 1);
                                      const newEndDate = new Date(start);
                                      newEndDate.setDate(newEndDate.getDate() + addedDays);
                                      const newEndISO = newEndDate.toISOString();

                                      form.setValue('endDate', newEndISO);
                                      setSelectedLeave((prev) =>
                                        prev ? { ...prev, endDate: newEndISO } : prev
                                      );

                                      const daysArr = buildPatternDays(
                                        start,
                                        newEndDate,
                                        selectedLeave.holidayType,
                                        approvalPattern
                                      );
                                      setEditLeaveDays(daysArr);
                                      form.setValue('totalHours', sumHours(daysArr));
                                    }
                                  }}
                                />
                                {fieldState.error && (
                                  <span className="text-xs text-red-500">
                                    {fieldState.error.message}
                                  </span>
                                )}
                              </>
                            )}
                          />
                        </div>

                        {(
                          <div className="space-y-2">
                            <Label htmlFor="totalHours">Number Of Hours</Label>
                            <Controller
                              name="totalHours"
                              control={form.control}
                              render={({ field, fieldState }) => (
                                <>
                                  <Input
                                    id="totalHours"
                                    readOnly
                                    className="bg-gray-50"
                                    value={formatHHmm(Number(field.value) || 0)}
                                    title="The sum of each day's hours above"
                                  />
                                  {fieldState.error && (
                                    <span className="text-xs text-red-500">
                                      {fieldState.error.message}
                                    </span>
                                  )}
                                </>
                              )}
                            />
                          </div>
                        )}
                      </div>

                      {/* Upload for sick leave */}
                      {selectedLeave.holidayType === 'sick' && <UploadSection />}

                      {/* ── ACTION FOOTER ── */}
                      <div className="flex justify-between gap-3 border-t border-gray-100 pt-6 mt-6">
                        {/* PENDING: show Reject + Approve */}
                        {selectedLeave.status === 'pending' && (
                          <>
                            {canEditLeave ? (
                            <Button
                              variant="destructive"
                              onClick={() => {
                                setIsSheetOpen(false);
                                setShowRejectConfirmModal(true);
                              }}
                            >
                              Reject
                            </Button>
                            ) : <span />}
                            <div className="flex flex-row items-center gap-4">
                              <Button variant="outline" onClick={() => setIsSheetOpen(false)}>
                                Cancel
                              </Button>
                              {/* Approve click → open confirmation modal first */}
                              {canEditLeave && (
<Button
                                onClick={form.handleSubmit((data) => {
                                  // Validate before showing modal
                                  if (
                                    selectedLeave?.holidayType === 'holiday' &&
                                    !selectedLeave?.isBankHoliday &&
                                    data.totalHours < 1
                                  ) {
                                    form.setError('totalHours', {
                                      type: 'manual',
                                      message: 'Total hours must be at least 1 for holidays'
                                    });
                                    return;
                                  }
                                  setPendingApproveData(data);
                                  setShowApproveConfirmModal(true);
                                })}
                                disabled={isUploading}
                              >
                                Approve
                              </Button>
)}
                            </div>
                          </>
                        )}

                        {/* APPROVED: show Reject + Update buttons */}
                        {selectedLeave.status === 'approved' && (
                          <div className="flex w-full justify-between gap-3">
                            {canEditLeave ? (
                            <Button
                              variant="destructive"
                              onClick={() => {
                                setIsSheetOpen(false);
                                setShowRejectApprovedModal(true);
                              }}
                            >
                              <XCircle className="mr-2 h-4 w-4" />
                              Reject
                            </Button>
                            ) : <span />}
                            <div className="flex items-center gap-3">
                              <Button variant="outline" onClick={() => setIsSheetOpen(false)}>
                                Close
                              </Button>
                              {canEditLeave && (
<Button
                                onClick={async () => {
                                  const valid = await form.trigger();
                                  if (!valid) return;

                                  const totalDays = form.getValues('totalDays');
                                  const totalHours = form.getValues('totalHours');
                                  const reason = form.getValues('reason');
                                  const startDate = form.getValues('startDate') || selectedLeave.startDate;
                                  const endDate = form.getValues('endDate') || selectedLeave.endDate;

                                  if (
                                    selectedLeave?.holidayType === 'holiday' &&
                                    !selectedLeave?.isBankHoliday &&
                                    Number(totalHours) < 1
                                  ) {
                                    form.setError('totalHours', {
                                      type: 'manual',
                                      message: 'Total hours must be at least 1 for holidays'
                                    });
                                    return;
                                  }

                                  const data: LeaveProcessFormValues = {
                                    totalDays: Number(totalDays),
                                    totalHours: Number(totalHours),
                                    startDate,
                                    endDate,
                                    reason: reason || ''
                                  };

                                  setPendingUpdateData(data);
                                  setShowUpdateConfirmModal(true);
                                }}
                                disabled={isUploading || isUpdating}
                              >
                                <CheckCircle className="mr-2 h-4 w-4" />
                                Update
                              </Button>
)}
                            </div>
                          </div>
                        )}

                        {/* REJECTED: show Delete button */}
                        {selectedLeave.status === 'rejected' && (
                          <div className="flex w-full justify-between gap-3">
                            {canDeleteLeave ? (
                            <Button
                              variant="destructive"
                              onClick={() => {
                                setIsSheetOpen(false);
                                setShowDeleteRejectedModal(true);
                              }}
                            >
                              <Trash2 className="mr-2 h-4 w-4" />
                              Delete
                            </Button>
                            ) : <span />}
                            <Button variant="outline" onClick={() => setIsSheetOpen(false)}>
                              Close
                            </Button>
                          </div>
                        )}
                      </div>

                      {/* History Timeline */}
                      {selectedLeave.history && selectedLeave.history.length > 0 && (
                        <div className="mb-6 mt-8 space-y-4 rounded-lg">
                          <h3 className="mb-2 flex items-center gap-2 text-sm font-semibold uppercase tracking-wider">
                            <Clock className="h-4 w-4" /> Activity History
                          </h3>
                          <div className="space-y-3">
                            {[...selectedLeave.history].reverse().map((log: any, idx: number) => (
                              <div
                                key={idx}
                                className="flex flex-col border-l-2 border-medicareLink/30 pl-3 text-sm"
                              >
                                <span className="font-medium text-gray-800">
                                  {log.message}{' '}
                                  {moment(log?.createdAt).format('DD MMM YYYY, hh:mm')}
                                </span>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  </>
                )}
              </SheetContent>
            </Sheet>

            {/* ── MODAL: Confirm Reject (pending leave) ── */}
            <Dialog open={showRejectConfirmModal} onOpenChange={setShowRejectConfirmModal}>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle className="flex items-center gap-2">
                    <AlertTriangle className="h-5 w-5 text-red-500" />
                    Confirm Rejection
                  </DialogTitle>
                </DialogHeader>
                <p className="text-sm text-gray-600">
                  Are you sure you want to reject this leave request for{' '}
                  <strong>
                    {selectedLeave?.userId?.firstName} {selectedLeave?.userId?.lastName}
                  </strong>
                  ?
                </p>
                <DialogFooter className="mt-4">
                  <DialogClose asChild>
                    <Button
                      variant="outline"
                      onClick={() => setIsSheetOpen(true)}
                      disabled={isSubmittingAction}
                    >
                      Back
                    </Button>
                  </DialogClose>
                  <Button
                    onClick={() => handleActionSubmit('rejected')}
                    variant="destructive"
                    disabled={isSubmittingAction}
                  >
                    {isSubmittingAction ? (
                      <>
                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                        Rejecting...
                      </>
                    ) : (
                      'Confirm Rejection'
                    )}
                  </Button>
                </DialogFooter>
              </DialogContent>
            </Dialog>

            {/* ── MODAL: Confirm Approve ── */}
            <Dialog open={showApproveConfirmModal} onOpenChange={setShowApproveConfirmModal}>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle className="flex items-center gap-2">
                    <AlertTriangle className="h-5 w-5 text-amber-500" />
                    Confirm Approval
                  </DialogTitle>
                </DialogHeader>
                <div className="space-y-3">
                  <p className="text-sm text-gray-700">
                    You are about to approve the leave request for{' '}
                    <strong>
                      {selectedLeave?.userId?.firstName} {selectedLeave?.userId?.lastName}
                    </strong>
                    .
                  </p>
                  <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3">
                    <p className="flex items-start gap-2 text-sm font-medium text-amber-800">
                      <AlertTriangle className="mt-0.5 h-4 w-4 flex-shrink-0 text-amber-600" />
                      {isManagerScope
                        ? 'Your approval is recorded as the department manager. The leave is approved, and the rota updated, once HR gives the final approval on Leave Approval.'
                        : "This action will affect the rota and cannot be undone. The employee's schedule will be updated immediately."}
                    </p>
                  </div>
                </div>
                <DialogFooter className="mt-4">
                  <Button
                    variant="outline"
                    onClick={() => {
                      setShowApproveConfirmModal(false);
                      setPendingApproveData(null);
                      setIsSheetOpen(true);
                    }}
                    disabled={isSubmittingAction}
                  >
                    Cancel
                  </Button>
                  <Button
                    onClick={() => {
                      if (pendingApproveData) {
                        handleActionSubmit('approved', pendingApproveData);
                      }
                    }}
                    disabled={isSubmittingAction}
                  >
                    {isSubmittingAction ? (
                      <>
                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                        Approving...
                      </>
                    ) : (
                      'Confirm Approval'
                    )}
                  </Button>
                </DialogFooter>
              </DialogContent>
            </Dialog>

            {/* ── MODAL: Update an approved leave ── */}
            <Dialog open={showUpdateConfirmModal} onOpenChange={setShowUpdateConfirmModal}>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle className="flex items-center gap-2">
                    <AlertTriangle className="h-5 w-5 text-amber-500" />
                    Confirm Update
                  </DialogTitle>
                </DialogHeader>
                <div className="space-y-3">
                  <p className="text-sm text-gray-700">
                    You are about to update the approved leave details for{' '}
                    <strong>
                      {selectedLeave?.userId?.firstName} {selectedLeave?.userId?.lastName}
                    </strong>
                    .
                  </p>
                  
                </div>
                <DialogFooter className="mt-4">
                  <Button
                    variant="outline"
                    onClick={() => {
                      setShowUpdateConfirmModal(false);
                      setPendingUpdateData(null);
                      setIsSheetOpen(true);
                    }}
                    disabled={isUpdating}
                  >
                    Cancel
                  </Button>
                  <Button
                    onClick={() => {
                      if (pendingUpdateData) handleUpdateApproved(pendingUpdateData);
                    }}
                    disabled={isUpdating}
                  >
                    {isUpdating ? (
                      <>
                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                        Updating...
                      </>
                    ) : 'Confirm Update'}
                  </Button>
                </DialogFooter>
              </DialogContent>
            </Dialog>

            {/* ── MODAL: Reject an already-approved leave ── */}
            <Dialog open={showRejectApprovedModal} onOpenChange={setShowRejectApprovedModal}>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle className="flex items-center gap-2">
                    <AlertTriangle className="h-5 w-5 text-red-500" />
                    Reject Approved Leave
                  </DialogTitle>
                </DialogHeader>
                <div className="space-y-3">
                  <p className="text-sm text-gray-700">
                    You are about to reject a previously approved leave for{' '}
                    <strong>
                      {selectedLeave?.userId?.firstName} {selectedLeave?.userId?.lastName}
                    </strong>
                    .
                  </p>
                  <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3">
                    <p className="flex items-start gap-2 text-sm font-medium text-red-800">
                      <AlertTriangle className="mt-0.5 h-4 w-4 flex-shrink-0 text-red-600" />
                      This action will affect the rota and cannot be undone. The employee's
                      approved leave will be reversed and their allowance recalculated.
                    </p>
                  </div>
                </div>
                <DialogFooter className="mt-4">
                  <Button
                    variant="outline"
                    onClick={() => {
                      setShowRejectApprovedModal(false);
                      setIsSheetOpen(true);
                    }}
                    disabled={isRejecting}
                  >
                    Cancel
                  </Button>
                  <Button
                    variant="destructive"
                    onClick={handleRejectApproved}
                    disabled={isRejecting}
                  >
                    {isRejecting ? (
                      <>
                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                        Rejecting...
                      </>
                    ) : 'Confirm Rejection'}
                  </Button>
                </DialogFooter>
              </DialogContent>
            </Dialog>

            {/* ── MODAL: Delete a rejected leave ── */}
            <Dialog open={showDeleteRejectedModal} onOpenChange={setShowDeleteRejectedModal}>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle className="flex items-center gap-2">
                    <Trash2 className="h-5 w-5 text-red-500" />
                    Delete Leave Request
                  </DialogTitle>
                </DialogHeader>
                <div className="space-y-3">
                  <p className="text-sm text-gray-700">
                    You are about to permanently delete the rejected leave request for{' '}
                    <strong>
                      {selectedLeave?.userId?.firstName} {selectedLeave?.userId?.lastName}
                    </strong>
                    .
                  </p>
                  <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3">
                    <p className="flex items-start gap-2 text-sm font-medium text-red-800">
                      <AlertTriangle className="mt-0.5 h-4 w-4 flex-shrink-0 text-red-600" />
                      This is a permanent action and cannot be undone. The leave record will be
                      removed entirely.
                    </p>
                  </div>
                </div>
                <DialogFooter className="mt-4">
                  <Button
                    variant="outline"
                    onClick={() => {
                      setShowDeleteRejectedModal(false);
                      setIsSheetOpen(true);
                    }}
                    disabled={isDeleting}
                  >
                    Cancel
                  </Button>
                  <Button
                    variant="destructive"
                    onClick={handleDeleteRejected}
                    disabled={isDeleting}
                  >
                    {isDeleting ? (
                      <>
                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                        Deleting...
                      </>
                    ) : 'Confirm Delete'}
                  </Button>
                </DialogFooter>
              </DialogContent>
            </Dialog>
    </>
  );

  if (sheetOnly) {
    return <TooltipProvider>{processingUi}</TooltipProvider>;
  }

  return (
    <TooltipProvider>
      <div className="min-h-screen bg-gray-50">
        <Card className="border border-gray-200 shadow-sm">
          <CardHeader className="pb-4">
            <CardTitle className="flex items-center justify-between gap-2 text-2xl">
              <div className="flex flex-row items-center gap-2">
                <Users className="h-5 w-5 text-medicareLink" />
                {isManagerScope ? 'My Staff Leave Requests' : 'Leave Requests'}
              </div>
              <div className="flex gap-2">
                {/* CREATE LEAVE SHEET */}
                <Sheet
                  open={isDrawerOpen}
                  onOpenChange={(val) => {
                    setIsDrawerOpen(val);
                  }}
                >
                  {canCreateLeave && (
                  <SheetTrigger asChild>
                    <Button size="sm">Create Leave Request</Button>
                  </SheetTrigger>
                  )}

                  <SheetContent className="overflow-y-auto sm:max-w-[640px] max-h-screen">
                    <SheetHeader className="mb-4">
                      <SheetTitle className="flex items-center gap-2">
                        <CheckCircle className="h-5 w-5 text-medicareLink" />
                        Submit Leave Request
                      </SheetTitle>
                    </SheetHeader>

                    <LeaveRequestForEmployee
                      employeeOptions={employeeOptions}
                      onSubmitted={async () => {
                        setIsDrawerOpen(false);
                        await fetchLeaveRequests();
                      }}
                    />
                  </SheetContent>
                </Sheet>

                {!isManagerScope && (
                  <>
                    <Button size="sm" variant="outline" onClick={() => navigate('leave-report')}>Report</Button>
                    <Button size="sm" variant="outline" onClick={() => navigate('leave-calendar')}>Leave Calendar</Button>
                  </>
                )}
              </div>
            </CardTitle>
          </CardHeader>

          <CardContent>
            {/* FILTER BAR */}
            <div className="grid grid-cols-1 gap-4 pb-4 sm:grid-cols-2 lg:grid-cols-4">
              <div className="space-y-1">
                <label className="text-xs font-semibold uppercase tracking-wide">Employee</label>
                <ReactSelect
                  options={employeeOptions}
                  value={selectedEmployee}
                  onChange={(opt) => setSelectedEmployee(opt)}
                  placeholder="Select..."
                  isClearable
                  styles={selectStyles}
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold uppercase tracking-wide">Status</label>
                <ReactSelect
                  options={STATUS_OPTIONS}
                  value={selectedStatus}
                  onChange={(opt) => setSelectedStatus(opt)}
                  placeholder="Select..."
                  isClearable
                  styles={selectStyles}
                />
              </div>

              <div className="w-full space-y-1">
                <label className="text-xs font-semibold uppercase tracking-wide">Date Range (DD-MM-YYYY)</label>
                <DatePicker
                  selectsRange
                  startDate={startDate}
                  endDate={endDate}
                  onChange={(update) => {
                    const [start, end] = update as [Date | null, Date | null];
                    const safeStart = start
                      ? new Date(start.getFullYear(), start.getMonth(), start.getDate(), 12, 0, 0)
                      : null;
                    const safeEnd = end
                      ? new Date(end.getFullYear(), end.getMonth(), end.getDate(), 12, 0, 0)
                      : null;
                    setDateRange([safeStart, safeEnd]);
                  }}
                  dateFormat="dd-MM-yyyy"
                  placeholderText="Select date range"
                  className="h-10 w-full rounded-md border border-gray-200 px-3 text-sm focus:border-medicareLink focus:outline-none focus:ring-1 focus:ring-medicareLink"
                  wrapperClassName="w-full"
                  isClearable
                />
              </div>

              <div className="mt-6 flex items-center justify-start gap-2">
                <Button onClick={handleSearch} className="h-10 gap-2">
                  <Search className="h-4 w-4" />Search
                </Button>
                <Button variant="outline" onClick={handleReset} className="h-10 gap-2">
                  <RotateCcw className="h-4 w-4" />Reset
                </Button>
              </div>
            </div>

            {/* TABLE */}
            {loading ? (
              <div className="flex justify-center py-12">
                <BlinkingDots size="large" color="bg-medicareLink" />
              </div>
            ) : (
              <>
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Employee</TableHead>
                        <TableHead>Leave Type</TableHead>
                        <TableHead>From Date</TableHead>
                        <TableHead>To Date</TableHead>
                        <TableHead>Duration</TableHead>
                        <TableHead>Reason</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead className="text-right">Action</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {leaves.length === 0 ? (
                        <TableRow>
                          <TableCell colSpan={8} className="py-8 text-center">
                            No leave requests found.
                          </TableCell>
                        </TableRow>
                      ) : (
                        leaves.map((request) => (
                          <TableRow key={request._id} className="hover:bg-gray-50">
                            <TableCell>
                              <Tooltip>
                                <TooltipTrigger asChild>
                                  <div className="flex cursor-pointer items-center gap-3">
                                    <Avatar className="h-8 w-8">
                                      <AvatarImage
                                        src={request.userId?.image || '/placeholder.png'}
                                        alt={request.userId?.name || 'User Avatar'}
                                      />
                                      <AvatarFallback className="text-xs font-medium uppercase text-slate-700">
                                        {request.userId?.name?.substring(0, 2) || 'U'}
                                      </AvatarFallback>
                                    </Avatar>
                                    <span className="font-medium">
                                      {request.userId?.firstName} {request.userId?.lastName}
                                    </span>
                                    <Info className="h-4 w-4 text-gray-400" />
                                  </div>
                                </TooltipTrigger>
                                <TooltipContent side="right" className="max-w-xs p-3">
                                  <LeaveTooltipContent request={request} />
                                </TooltipContent>
                              </Tooltip>
                            </TableCell>
                            <TableCell>
                              <div className="flex flex-wrap items-center gap-1">
                                <span>{leaveTypeLabel(request.holidayType)}</span>
                                {request.isBankHoliday && (
                                  <Badge className="bg-blue-100 text-blue-800 hover:bg-blue-100">
                                    Auto-booked
                                  </Badge>
                                )}
                              </div>
                            </TableCell>
                            <TableCell className="text-sm">{formatDate(request.startDate)}</TableCell>
                            <TableCell className="text-sm">{formatDate(request.endDate)}</TableCell>
                            <TableCell>
                              {request.totalDays}d ({formatHHmm(request.totalHours)})
                            </TableCell>
                            <TableCell className="max-w-xs truncate text-sm">{request.reason}</TableCell>
                            <TableCell>
                              <Badge className={getStatusBadgeClass(request.status)}>
                                {request.status}
                              </Badge>
                              {lastDecision(request) && (
                                <p className="mt-1 text-[11px] text-gray-500">
                                  {lastDecision(request)}
                                </p>
                              )}
                            </TableCell>
                            <TableCell className="text-right">
                              <Button size="sm" onClick={() => openApprovalSheet(request)}>Check</Button>
                            </TableCell>
                          </TableRow>
                        ))
                      )}
                    </TableBody>
                  </Table>

                  {totalPages > 1 && (
                    <DynamicPagination
                      pageSize={entriesPerPage}
                      setPageSize={setEntriesPerPage}
                      currentPage={currentPage}
                      totalPages={totalPages}
                      onPageChange={setCurrentPage}
                    />
                  )}
                </div>
              </>
            )}

            {processingUi}
          </CardContent>
        </Card>
      </div>
    </TooltipProvider>
  );
};

export default LeaveApprovalPage;