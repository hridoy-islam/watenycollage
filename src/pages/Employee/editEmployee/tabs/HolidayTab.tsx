import React, { useState, useEffect, useMemo } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  Select as ShadcnSelect,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@/components/ui/select';
import { Input } from '@/components/ui/input';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow
} from '@/components/ui/table';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter
} from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { CalendarDays, CalendarClock, Users, Edit2, Save, X, Info } from 'lucide-react';
import axiosInstance from '@/lib/axios';
import { useToast } from '@/components/ui/use-toast';
import { BlinkingDots } from '@/components/shared/blinking-dots';
import { useParams } from 'react-router-dom';
import moment from '@/lib/moment-setup';
import { formatHHmm } from '@/lib/hours';
import {
  WEEK_DAYS,
  formatHours,
  formatSlots,
  type WorkingPattern
} from '@/lib/working-pattern';

interface HolidayTabProps {
  formData?: any;
}

const HolidayTab: React.FC<HolidayTabProps> = ({ formData }) => {
  const [showEquation, setShowEquation] = useState(false);

  const getCurrentHolidayYear = () => {
    const year = moment().year();
    return `${year}-${year + 1}`;
  };

  // ── State ──
  const [selectedYear, setSelectedYear] = useState(getCurrentHolidayYear());
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const { toast } = useToast();
  const { eid } = useParams();

  // The pattern leave is measured by - the same one the server uses.
  const [workingPattern, setWorkingPattern] = useState<WorkingPattern | null>(null);
  const [defaultHoursPerDay, setDefaultHoursPerDay] = useState<number | null>(null);
  const [patternLoading, setPatternLoading] = useState(true);

  useEffect(() => {
    if (!eid) return;
    setPatternLoading(true);
    axiosInstance
      .get(`/leave/working-pattern/${eid}`)
      .then((res) => {
        setWorkingPattern(res.data?.data?.pattern || null);
        setDefaultHoursPerDay(res.data?.data?.defaultHoursPerDay ?? null);
      })
      .catch(() => setWorkingPattern(null))
      .finally(() => setPatternLoading(false));
    // The Settings tab can change the pattern, so follow the employee's id.
  }, [eid, formData?.workingPatternId]);

  const [holidays, setHolidays] = useState<any[]>([]);
  const [holidayRecordId, setHolidayRecordId] = useState<string | null>(null);

  const [leaveAllowance, setLeaveAllowance] = useState({
    holidayAllowance: 0,
    holidayEntitlement: 0,
    carryForward: 0,
    holidayAccured: 0,
    usedHours: 0,
    bookedHours: 0,
    requestedHours: 0,
    remainingHours: 0,
    unpaidLeaveTaken: 0,
    unpaidBookedHours: 0,
    unpaidLeaveRequest: 0
  });

  // ── Edit Dialog State ──
  const [isEditDialogOpen, setIsEditDialogOpen] = useState(false);
  const [editEntitlement, setEditEntitlement] = useState<number | string>(0);
  const [editCarryForward, setEditCarryForward] = useState<number | string>(0);
  const [carryForwardError, setCarryForwardError] = useState<string>('');
  const [previousYearRemainingHours, setPreviousYearRemainingHours] =
    useState<number>(0);
  const [isUpdating, setIsUpdating] = useState(false);

  // ── Fetch previous year's remaining hours for carry forward validation ──
  const fetchPreviousYearRemainingHours = async () => {
    try {
      const [startYear] = selectedYear.split('-').map(Number);
      const prevYear = `${startYear - 1}-${startYear}`;

      const response = await axiosInstance.get(
        `/holidays?userId=${eid}&year=${prevYear}&limit=all`
      );

      const responseData =
        response.data?.data?.result || response.data?.data || response.data;

      let prevRecord = null;
      if (Array.isArray(responseData)) {
        prevRecord = responseData.find((item: any) => item.year === prevYear);
      } else if (responseData?.year === prevYear) {
        prevRecord = responseData;
      }

      const prevRemaining = prevRecord?.remainingHours ?? 0;
      setPreviousYearRemainingHours(Math.max(0, prevRemaining));
    } catch (err) {
      console.error('Error fetching previous year holiday:', err);
      setPreviousYearRemainingHours(0);
    }
  };

  // ── Data Fetching ──
  const fetchHolidayAllowance = async () => {
    try {
      const response = await axiosInstance.get(
        `/holidays?userId=${eid}&year=${selectedYear}&limit=all`
      );

      const responseData =
        response.data?.data?.result || response.data?.data || response.data;

      let holidayRecord = null;
      if (Array.isArray(responseData)) {
        holidayRecord = responseData.find(
          (item: any) => item.year === selectedYear
        );
      } else if (responseData?.year === selectedYear) {
        holidayRecord = responseData;
      }

      if (holidayRecord) {
        setHolidayRecordId(holidayRecord._id);
        setLeaveAllowance({
          holidayAllowance: holidayRecord.holidayAllowance || 0,
          holidayEntitlement: holidayRecord.holidayEntitlement || 0,
          carryForward: holidayRecord.carryForward || 0,
          holidayAccured: holidayRecord.holidayAccured || 0,
          usedHours: holidayRecord.usedHours || 0,
          bookedHours: holidayRecord.bookedHours || 0,
          requestedHours: holidayRecord.requestedHours || 0,
          remainingHours: holidayRecord.remainingHours || 0,
          unpaidLeaveTaken: holidayRecord.unpaidLeaveTaken || 0,
          unpaidBookedHours: holidayRecord.unpaidBookedHours || 0,
          unpaidLeaveRequest: holidayRecord.unpaidLeaveRequest || 0
        });
        setEditEntitlement(holidayRecord.holidayEntitlement || 0);
        setEditCarryForward(holidayRecord.carryForward || 0);
      } else {
        setHolidayRecordId(null);
        setLeaveAllowance({
          holidayAllowance: 0,
          holidayEntitlement: 0,
          carryForward: 0,
          holidayAccured: 0,
          usedHours: 0,
          bookedHours: 0,
          requestedHours: 0,
          remainingHours: 0,
          unpaidLeaveTaken: 0,
          unpaidBookedHours: 0,
          unpaidLeaveRequest: 0
        });
        setEditEntitlement(0);
        setEditCarryForward(0);
      }
    } catch (err: any) {
      console.error('Error fetching holiday allowance:', err);
    }
  };

  const fetchLeaveRequests = async () => {
    try {
      const response = await axiosInstance.get(
        `/leave?userId=${eid}&holidayYear=${selectedYear}&limit=all`
      );
      let data =
        response.data.data?.result || response.data.data || response.data || [];

      const filteredData = data.filter(
        (item: any) => item.holidayYear === selectedYear
      );

      const mappedHolidays = filteredData.map((item: any, idx: number) => ({
        id: idx + 1,
        status: mapStatus(item.status),
        startDate: item.startDate,
        endDate: item.endDate,
        title: item.title,
        reason: item.reason,
        holidayType: item.holidayType,
        isBankHoliday: !!item.isBankHoliday,
        hours: formatHHmm(item.totalHours || 0),
        holidayYear: item.holidayYear
      }));

      setHolidays(mappedHolidays);
    } catch (err: any) {
      setError(err.response?.data?.message || 'Failed to load leave requests');
      console.error('Error fetching leave requests:', err);
    }
  };

  useEffect(() => {
    setLoading(true);
    Promise.all([fetchHolidayAllowance(), fetchLeaveRequests()])
      .catch(console.error)
      .finally(() => setLoading(false));
  }, [selectedYear]);

  // ── Open dialog: reset fields from current data + fetch prev year ──
  const handleOpenEditDialog = async () => {
    setEditEntitlement(leaveAllowance.holidayEntitlement);
    setEditCarryForward(leaveAllowance.carryForward);
    setCarryForwardError('');
    await fetchPreviousYearRemainingHours();
    setIsEditDialogOpen(true);
  };

  // ── Carry forward change with live validation ──
  const handleCarryForwardChange = (value: string) => {
    setEditCarryForward(value);
    const numValue = Number(value);

    if (numValue < 0) {
      setCarryForwardError('Carry forward cannot be negative.');
    } else {
      setCarryForwardError('');
    }
  };

  // ── Save dialog ──
  const handleUpdateAllowance = async () => {
    if (!holidayRecordId) {
      toast({
        title: 'No holiday record exists for this year to update yet.',
        variant: 'destructive'
      });
      return;
    }

    if (carryForwardError) return;

    const carryForwardNum = Math.max(0, Number(editCarryForward));
    const entitlementNum = Number(editEntitlement);

    setIsUpdating(true);
    try {
      await axiosInstance.patch(`/holidays/${holidayRecordId}`, {
        holidayEntitlement: entitlementNum,
        carryForward: carryForwardNum
      });

      toast({ title: 'Holiday allowance updated successfully!' });
      setIsEditDialogOpen(false);
      await fetchHolidayAllowance();
    } catch (err: any) {
      toast({
        title: err.response?.data?.message || 'Failed to update allowance',
        variant: 'destructive'
      });
      console.error('Error updating allowance:', err);
    } finally {
      setIsUpdating(false);
    }
  };

  // ── Helpers ──
  const mapStatus = (status: string): string => {
    switch (status?.toLowerCase()) {
      case 'approved':
        return 'Approved';
      case 'pending':
        return 'Pending';
      case 'rejected':
        return 'Rejected';
      default:
        return 'Pending';
    }
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'Approved':
        return <Badge className="bg-green-100 text-green-800">Approved</Badge>;
      case 'Pending':
        return <Badge className="bg-yellow-100 text-yellow-800">Pending</Badge>;
      case 'Rejected':
        return <Badge className="bg-red-100 text-red-800">Rejected</Badge>;
      default:
        return <Badge variant="destructive">{status}</Badge>;
    }
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('en-GB', {
      weekday: 'short',
      day: '2-digit',
      month: 'short',
      year: 'numeric'
    });
  };

  const generateHolidayYears = (backward = 20, forward = 50) => {
    const currentYear = moment().year();
    const years: string[] = [];
    for (let i = backward; i > 0; i--) {
      years.push(`${currentYear - i}-${currentYear - i + 1}`);
    }
    years.push(`${currentYear}-${currentYear + 1}`);
    for (let i = 1; i <= forward; i++) {
      years.push(`${currentYear + i}-${currentYear + i + 1}`);
    }
    return years;
  };

  const holidayYears = useMemo(() => generateHolidayYears(20, 50), []);

  /**
   * The balance, as HR works it out:
   *   Carry Forward (C) + Holiday Accrued (H) = Opening This Year (O)
   *   O - (Taken (T) + Booked (B)) = Balance Remaining
   */
  const openingThisYear = leaveAllowance.carryForward + leaveAllowance.holidayAccured;
  const balanceRemaining =
    openingThisYear - (leaveAllowance.usedHours + leaveAllowance.bookedHours);

  const allowanceStatsList = useMemo(
    () => [
      {
        label: 'Carry Forward From Last Year = C',
        value: leaveAllowance.carryForward,
        color: 'text-black'
      },
      {
        label: 'Present Year Holiday Entitlement',
        value: leaveAllowance.holidayEntitlement,
        color: 'text-black'
      },
      {
        label: 'Opening This Year O = (C + H)',
        value: openingThisYear,
        color: 'text-black'
      },
      {
        label: 'Holiday Accrued = H',
        value: leaveAllowance.holidayAccured,
        color: 'text-black'
      },
      {
        label: 'Taken = T',
        value: leaveAllowance.usedHours,
        color: 'text-black'
      },
      {
        label: 'Booked = B',
        value: leaveAllowance.bookedHours,
        color: 'text-black'
      },
      {
        label: 'Requested',
        value: leaveAllowance.requestedHours,
        color: 'text-black'
      },
      {
        label: 'Balance Remaining = O − (T + B)',
        value: balanceRemaining,
        color: 'text-black',
        isBold: true
      },
      {
        label: 'Unpaid Leave Taken',
        value: leaveAllowance.unpaidLeaveTaken,
        color: 'text-black'
      },
      {
        label: 'Unpaid Booked',
        value: leaveAllowance.unpaidBookedHours,
        color: 'text-black'
      },
      {
        label: 'Unpaid Requested',
        value: leaveAllowance.unpaidLeaveRequest,
        color: 'text-black'
      }
    ],
    [leaveAllowance, openingThisYear, balanceRemaining]
  );

  if (loading) {
    return (
      <div className="flex justify-center py-12">
        <BlinkingDots size="large" color="bg-medicareLink" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="p-8 text-center">
        <div className="mb-4 text-red-600">Error: {error}</div>
        <Button
          onClick={() => {
            fetchHolidayAllowance();
            fetchLeaveRequests();
          }}
        >
          Retry
        </Button>
      </div>
    );
  }

  return (
    <div className="">
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        {/* ── Left: Leave Requests Table ── */}
        <div className="lg:col-span-2">
          <Card className="shadow-sm">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <CalendarDays className="h-5 w-5 text-medicareLink" />
                {`${formData?.firstName || 'User'}'s`} Leave Requests
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="mb-4 flex items-center justify-start gap-4">
                <span className="font-semibold text-black">
                  Holiday Year:
                </span>
                <ShadcnSelect
                  value={selectedYear}
                  onValueChange={setSelectedYear}
                >
                  <SelectTrigger className="w-48">
                    <SelectValue placeholder="Select year" />
                  </SelectTrigger>
                  <SelectContent>
                    {holidayYears.map((year) => (
                      <SelectItem key={year} value={year}>
                        {year}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </ShadcnSelect>
              </div>

              <div className="space-y-4">
                {/* Pattern ID and working days, as on My HR > Holiday */}
                {patternLoading ? (
                  <div className="flex h-8 items-center">
                    <BlinkingDots size="small" color="bg-medicareLink" />
                  </div>
                ) : (
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-medicareLink/10 text-medicareLink">
                      <CalendarClock className="h-4 w-4" />
                    </span>
                    <span className="mr-1 text-sm font-semibold text-black">
                      {workingPattern
                        ? `Pattern ID: ${workingPattern.patternId}`
                        : 'No working pattern'}
                    </span>
                    {workingPattern &&
                      WEEK_DAYS.map((day) => {
                        const d = workingPattern.days?.find((x) => x.day === day);
                        if (!d?.isWorkingDay) return null;
                        return (
                          <span
                            key={day}
                            title={formatSlots(d) || undefined}
                            className="rounded-md border border-slate-200 bg-slate-50 px-2 py-1 text-xs font-medium capitalize text-black"
                          >
                            {day.slice(0, 3)} {formatHours(d.hours)}
                          </span>
                        );
                      })}
                    {workingPattern ? (
                      <span className="text-xs text-black">
                        ({formatHours(workingPattern.totalWeeklyHours)} hrs / week)
                      </span>
                    ) : (
                      defaultHoursPerDay !== null && (
                        <span className="text-xs text-black">
                          (every day counts as {formatHours(defaultHoursPerDay)})
                        </span>
                      )
                    )}
                  </div>
                )}

                <div className="grid grid-cols-2 gap-4 rounded-lg bg-blue-50 p-4 md:grid-cols-4">
                  <div className="text-center">
                    <div className="text-2xl font-bold text-black">
                      {formatHHmm(openingThisYear)}
                    </div>
                    <div className="text-sm text-black">Total Allowance</div>
                  </div>
                  <div className="text-center">
                    <div className="text-2xl font-bold text-black">
                      {formatHHmm(leaveAllowance.usedHours)}
                    </div>
                    <div className="text-sm text-black">Taken</div>
                  </div>
                  <div className="text-center">
                    <div className="text-2xl font-bold text-black">
                      {formatHHmm(leaveAllowance.bookedHours)}
                    </div>
                    <div className="text-sm text-black">Booked</div>
                  </div>
                  <div className="text-center">
                    <div className="text-2xl font-bold text-black">
                      {formatHHmm(balanceRemaining)}
                    </div>
                    <div className="text-sm text-black">
                      Remaining Balance
                    </div>
                  </div>
                </div>

                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Status</TableHead>
                        <TableHead>Holiday Type</TableHead>
                        <TableHead>Start Date</TableHead>
                        <TableHead>End Date</TableHead>
                        <TableHead className="w-[30%]">Reason</TableHead>
                        <TableHead className="w-[10%]">Hours</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {holidays.length > 0 ? (
                        holidays.map((holiday, index) => (
                          <TableRow
                            key={`${holiday.startDate}-${holiday.title}-${index}`}
                          >
                            <TableCell>
                              {getStatusBadge(holiday.status)}
                            </TableCell>
                            <TableCell>
                              {holiday.holidayType === 'bankHoliday'
                                ? 'Bank Holiday'
                                : holiday.holidayType.charAt(0).toUpperCase() +
                                    holiday.holidayType.slice(1) || '-'}
                              {holiday.isBankHoliday && (
                                <Badge className="ml-1 bg-blue-100 text-blue-800 hover:bg-blue-100">
                                  Auto-booked
                                </Badge>
                              )}
                            </TableCell>
                            <TableCell>
                              {formatDate(holiday.startDate)}
                            </TableCell>
                            <TableCell>{formatDate(holiday.endDate)}</TableCell>
                            <TableCell className="w-[30%] whitespace-pre-wrap font-medium">
                              {holiday?.reason || '-'}
                            </TableCell>
                            <TableCell>{holiday.hours}</TableCell>
                          </TableRow>
                        ))
                      ) : (
                        <TableRow>
                          <TableCell
                            colSpan={6}
                            className="text-center text-black"
                          >
                            No leave requests found for {selectedYear}.
                          </TableCell>
                        </TableRow>
                      )}
                    </TableBody>
                  </Table>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* ── Right: Allowance Card ── */}
        <div className="space-y-6">
          <Card className="shadow-sm">
            <CardHeader>
              <CardTitle className="flex items-center justify-between gap-2">
                <div className="flex flex-row items-center gap-2">
                  <Users className="h-5 w-5 text-green-600" />
                  Leave Allowance
                </div>
                <Button className="border border-solid border-black bg-black text-white hover:bg-black/90 hover:text-white" size="sm" onClick={handleOpenEditDialog}>
                  Edit
                </Button>
              </CardTitle>
            </CardHeader>

            <CardContent>
              <div className="space-y-4">
                {(
                  <div className="flex items-start justify-between gap-3 rounded-lg border border-gray-200 bg-white p-3">
                    <p className="text-xs leading-relaxed text-black">
  <span className="font-semibold">Calculation:</span>{" "}
  Carry Forward = C | Holiday Accrued = H | Opening This Year (C + H = O) |
  Taken = T | Booked = B | Balance Remaining = O − (T + B)
</p>
                    <button
                      type="button"
                      onClick={() => setShowEquation((prev) => !prev)}
                      className="shrink-0 rounded-full border border-gray-300 bg-white p-1 text-black shadow-sm transition-colors hover:bg-gray-100"
                      title={
                        showEquation
                          ? 'Hide formula'
                          : 'Show holiday balance formula'
                      }
                      aria-label="Show holiday balance formula"
                    >
                      <Info className="h-4 w-4" />
                    </button>
                  </div>
                )}

                {showEquation && (
                  <div className="rounded-lg border border-gray-300 bg-gray-50 p-3 text-xs text-black">
                    <p className="font-semibold text-black">
                      Holiday Balance Calculation
                    </p>
                    <p className="mt-1.5">
                      <span className="font-semibold">C + H = O</span> &rarr;
                      Carry Forward + Holiday Accrued = the Opening
                      balance for this year.
                    </p>
                    <p className="mt-1">
                      <span className="font-semibold">
                        O − (T + B) = Balance Remaining
                      </span>{' '}
                      &rarr; Opening balance - (Taken + Booked hours)
                      =  Remaining Balance.
                    </p>
                  </div>
                )}

                {allowanceStatsList.map(({ label, value, color }) => (
                  <div
                    key={label}
                    className="flex items-center justify-between border-b border-gray-300 py-2"
                  >
                    <span
                      className={`max-w-[60%] text-black ${label.startsWith('Balance Remaining') ? 'font-bold text-black' : ''}`}
                    >
                      {label}
                    </span>
                    <span className={`font-semibold ${color}`}>
                      {formatHHmm(value)}
                    </span>
                  </div>
                ))}
               
              </div>
            </CardContent>
          </Card>
        </div>
      </div>

      {/* ── Edit Dialog ── */}
      <Dialog open={isEditDialogOpen} onOpenChange={setIsEditDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Edit Holiday Allowance {selectedYear}</DialogTitle>
          </DialogHeader>

          <div className="space-y-5 py-2">
            <div className="space-y-1.5">
              <Label htmlFor="carryForward">
                Carry Forward from Last Year = C (hours)
              </Label>
              <Input
                id="carryForward"
                type="number"
                min={0}
                step={0.01}
                value={editCarryForward}
                onChange={(e) => handleCarryForwardChange(e.target.value)}
                disabled={isUpdating}
              />
              {carryForwardError && (
                <p className="text-xs font-medium text-red-600">
                  {carryForwardError}
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="entitlement">
                Present Year Holiday Entitlement (hours)
              </Label>
              <Input
                id="entitlement"
                type="number"
                min={0}
                step={1}
                value={editEntitlement}
                onChange={(e) => setEditEntitlement(e.target.value)}
                disabled={isUpdating}
              />
            </div>

          </div>

          <DialogFooter className="gap-2">
            <Button
              variant="outline"
              onClick={() => setIsEditDialogOpen(false)}
              disabled={isUpdating}
            >
              Cancel
            </Button>
            <Button
              onClick={handleUpdateAllowance}
              disabled={isUpdating || !!carryForwardError}
            >
              {isUpdating ? 'Saving...' : 'Save Changes'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default HolidayTab;