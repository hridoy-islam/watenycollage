import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import DatePicker from 'react-datepicker';
import 'react-datepicker/dist/react-datepicker.css';
import Select from 'react-select';
import { ArrowLeft, Coffee, RefreshCw, Search } from 'lucide-react';

import moment from '@/lib/moment-setup';
import axiosInstance from '@/lib/axios';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow
} from '@/components/ui/table';
import { BlinkingDots } from '@/components/shared/blinking-dots';

type LiveStatus =
  | 'absent'
  | 'late'
  | 'notStarted'
  | 'present'
  | 'onLeave'
  | 'dayOff'
  | 'noPattern';

interface LiveStaffRow {
  _id: string;
  name: string;
  email?: string;
  employeeId?: string;
  departments: string[];
  designations: string[];
  workingPattern: { _id: string; patternId: string; name: string } | null;
  scheduledStart: string | null;
  scheduledEnd: string | null;
  status: LiveStatus;
  lateMinutes: number;
  isUnscheduled: boolean;
  firstClockIn: string | null;
  lastClockOut: string | null;
  isClockedIn: boolean;
  isOnBreak: boolean;
  leaveType: string | null;
}

interface LiveStaffResponse {
  date: string;
  isToday: boolean;
  generatedAt: string;
  graceMinutes: number;
  bankHoliday: string | null;
  summary: Record<LiveStatus, number> & {
    total: number;
    expected: number;
    clockedInNow: number;
  };
  result: LiveStaffRow[];
}

/** The status filter; "all" (the default) lists every employee. */
type Filter = LiveStatus | 'all';

const STATUS_META: Record<
  LiveStatus,
  { label: string; badge: string; tile: string }
> = {
  absent: {
    label: 'Absent',
    badge: 'bg-red-100 text-red-700',
    tile: 'border-red-200 bg-red-50 text-red-700'
  },
  late: {
    label: 'Late',
    badge: 'bg-amber-100 text-amber-700',
    tile: 'border-amber-200 bg-amber-50 text-amber-700'
  },
  notStarted: {
    label: 'Not Started Yet',
    badge: 'bg-slate-100 text-slate-700',
    tile: 'border-slate-200 bg-slate-50 text-slate-700'
  },
  present: {
    label: 'Present',
    badge: 'bg-emerald-100 text-emerald-700',
    tile: 'border-emerald-200 bg-emerald-50 text-emerald-700'
  },
  onLeave: {
    label: 'On Leave',
    badge: 'bg-blue-100 text-blue-700',
    tile: 'border-blue-200 bg-blue-50 text-blue-700'
  },
  dayOff: {
    label: 'Day Off',
    badge: 'bg-gray-100 text-gray-600',
    tile: 'border-gray-200 bg-gray-50 text-gray-600'
  },
  noPattern: {
    label: 'No Working Pattern',
    badge: 'bg-purple-100 text-purple-700',
    tile: 'border-purple-200 bg-purple-50 text-purple-700'
  }
};

const STATUS_ORDER = Object.keys(STATUS_META) as LiveStatus[];

const LEAVE_LABELS: Record<string, string> = {
  holiday: 'Holiday',
  bankHoliday: 'Bank Holiday',
  absence: 'Absence',
  sick: 'Sick',
  family: 'Family'
};

const isFilter = (value: string | null): value is Filter =>
  !!value &&
  (value === 'all' || (STATUS_ORDER as string[]).includes(value));

const formatTime = (iso: string | null) =>
  iso ? moment(iso).format('HH:mm') : '--';

const formatLateness = (minutes: number) => {
  if (minutes < 60) return `${minutes} min late`;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return m ? `${h}h ${m}m late` : `${h}h late`;
};

// Today's board refreshes itself so it stays "live".
const REFRESH_MS = 60_000;

const LiveStaffPage = () => {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const initialFilter = searchParams.get('status');
  const [filter, setFilter] = useState<Filter>(
    isFilter(initialFilter) ? initialFilter : 'all'
  );
  const [date, setDate] = useState<Date>(new Date());
  const [searchTerm, setSearchTerm] = useState('');
  const [data, setData] = useState<LiveStaffResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const dayKey = moment(date).format('YYYY-MM-DD');
  const isToday = dayKey === moment().format('YYYY-MM-DD');

  const fetchStatus = useCallback(
    async (showLoader = true) => {
      if (showLoader) setLoading(true);
      try {
        const res = await axiosInstance.get('/attendance/live-status', {
          params: { date: dayKey }
        });
        setData(res.data?.data || null);
        setError(null);
      } catch (err: any) {
        console.error('Failed to fetch live staff status:', err);
        setError(
          err?.response?.data?.message || 'Failed to load staff attendance'
        );
      } finally {
        setLoading(false);
      }
    },
    [dayKey]
  );

  useEffect(() => {
    fetchStatus();
    if (!isToday) return;
    const timer = setInterval(() => fetchStatus(false), REFRESH_MS);
    return () => clearInterval(timer);
  }, [fetchStatus, isToday]);

  const changeFilter = (next: Filter) => {
    setFilter(next);
    setSearchParams(next === 'all' ? {} : { status: next }, {
      replace: true
    });
  };

  const rows = useMemo(() => {
    const all = data?.result || [];
    const byFilter =
      filter === 'all' ? all : all.filter((r) => r.status === filter);

    const term = searchTerm.trim().toLowerCase();
    if (!term) return byFilter;
    return byFilter.filter((r) =>
      [r.name, r.email, r.employeeId, ...r.departments]
        .filter(Boolean)
        .some((v) => String(v).toLowerCase().includes(term))
    );
  }, [data, filter, searchTerm]);

  const summary = data?.summary;

  const filterOptions: { value: Filter; label: string }[] = [
    { value: 'all', label: 'All Staff' },
    ...STATUS_ORDER.map((s) => ({
      value: s as Filter,
      label: STATUS_META[s].label
    }))
  ];

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <div className="flex items-center gap-3">
          <Button
            size="icon"
            onClick={() => navigate('/dashboard/hr')}
            title="Back to dashboard"
          >
            <ArrowLeft className="h-4 w-4" />
          </Button>
          <div>
            <h1 className="text-xl font-bold text-gray-900">
              Live Staff Update
            </h1>
            <p className="text-xs text-gray-600">
              Tracked against each employee&apos;s working pattern
              {data ? ` · late after ${data.graceMinutes} min grace` : ''}
              {data && isToday
                ? ` · updated ${moment(data.generatedAt).format('HH:mm')}`
                : ''}
            </p>
          </div>
        </div>
      </div>

      {data?.bankHoliday && (
        <div className="rounded-md border border-blue-200 bg-blue-50 px-4 py-2 text-sm text-blue-800">
          {moment(data.date).format('DD MMM YYYY')} is a bank holiday (
          {data.bankHoliday}).
        </div>
      )}

      {summary && (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <SummaryTile
            label="Present"
            value={summary.present}
            className={STATUS_META.present.tile}
            onClick={() => changeFilter('present')}
          />
          <SummaryTile
            label="Late"
            value={summary.late}
            className={STATUS_META.late.tile}
            onClick={() => changeFilter('late')}
          />
          <SummaryTile
            label="Absent"
            value={summary.absent}
            className={STATUS_META.absent.tile}
            onClick={() => changeFilter('absent')}
          />
        </div>
      )}

      <Card>
        <CardContent className="space-y-4 p-4">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex flex-wrap items-center gap-2">
              <div className="w-full sm:w-56">
                <Select
                  options={filterOptions}
                  value={filterOptions.find((o) => o.value === filter)}
                  onChange={(opt) => changeFilter(opt?.value || 'all')}
                  isSearchable={false}
                />
              </div>
              <DatePicker
                selected={date}
                onChange={(d: Date | null) => d && setDate(d)}
                dateFormat="dd-MM-yyyy"
                maxDate={new Date()}
                className="flex h-10 w-32 rounded-md border border-gray-300 px-3 text-sm focus:outline-none focus:ring-1 focus:ring-medicareLink"
              />
              {!isToday && (
                <Button variant="outline" onClick={() => setDate(new Date())}>
                  Today
                </Button>
              )}
              <Button
                variant="outline"
                onClick={() => fetchStatus()}
                disabled={loading}
              >
                <RefreshCw
                  className={`mr-2 h-4 w-4 ${loading ? 'animate-spin' : ''}`}
                />
                Refresh
              </Button>
            </div>
            <div className="relative w-full lg:w-64">
              <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-gray-400" />
              <Input
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search staff..."
                className="pl-8"
              />
            </div>
          </div>

          {loading ? (
            <div className="flex items-center justify-center py-16">
              <BlinkingDots size="large" color="bg-medicareLink" />
            </div>
          ) : error ? (
            <p className="py-12 text-center text-sm text-red-600">{error}</p>
          ) : rows.length === 0 ? (
            <p className="py-12 text-center text-sm text-gray-500">
              No staff in this list.
            </p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Employee</TableHead>
                  <TableHead>Department</TableHead>
                  <TableHead>Scheduled</TableHead>
                  <TableHead>Clock In</TableHead>
                  <TableHead>Clock Out</TableHead>
                  <TableHead>Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((row) => (
                  <TableRow key={row._id}>
                    <TableCell>
                      <div className="flex flex-col">
                        <span className="text-sm font-medium">
                          {row.name || 'Unknown'}
                        </span>
                        <span className="text-xs ">
                          {row.employeeId ? `${row.employeeId} · ` : ''}
                           {row.workingPattern ? (
                          
                          <span className="text-xs">
                            {row.workingPattern.patternId}
                          </span>
                      
                      ) : (
                        '--'
                      )}
                        </span>
                      </div>
                    </TableCell>
                    <TableCell className="text-sm">
                      {row.departments.join(', ') || '--'}
                    </TableCell>
                   
                  
                    <TableCell className="font-mono text-sm">
                      {row.scheduledStart && row.scheduledEnd
                        ? `${row.scheduledStart} - ${row.scheduledEnd}`
                        : '--'}
                    </TableCell>
                    <TableCell className="font-mono text-sm">
                      {formatTime(row.firstClockIn)}
                    </TableCell>
                    <TableCell className="font-mono text-sm">
                      {row.isClockedIn ? (
                        <span className="text-emerald-700">In now</span>
                      ) : (
                        formatTime(row.lastClockOut)
                      )}
                    </TableCell>
                    <TableCell>
                      <div className="flex flex-wrap items-center gap-1">
                        <span
                          className={`rounded px-2 py-0.5 text-xs font-semibold ${STATUS_META[row.status].badge}`}
                        >
                          {row.status === 'late'
                            ? formatLateness(row.lateMinutes)
                            : row.status === 'onLeave' && row.leaveType
                              ? LEAVE_LABELS[row.leaveType] || 'On Leave'
                              : STATUS_META[row.status].label}
                        </span>
                        {row.isOnBreak && (
                          <span className="flex items-center gap-1 rounded bg-orange-100 px-2 py-0.5 text-xs font-semibold text-orange-700">
                            <Coffee className="h-3 w-3" /> On break
                          </span>
                        )}
                        {row.isUnscheduled && (
                          <span className="rounded bg-gray-100 px-2 py-0.5 text-xs font-semibold text-gray-600">
                            Unscheduled day
                          </span>
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
};

const SummaryTile = ({
  label,
  value,
  className,
  onClick
}: {
  label: string;
  value: string | number;
  className: string;
  onClick?: () => void;
}) => (
  <div
    onClick={onClick}
    className={`rounded-xl border p-4 shadow-sm ${className} ${
      onClick ? 'cursor-pointer hover:shadow-md' : ''
    }`}
  >
    <p className="text-xs font-semibold uppercase tracking-wider text-black">
      {label}
    </p>
    <p className="mt-1 text-2xl font-bold">{value}</p>
  </div>
);

export default LiveStaffPage;
