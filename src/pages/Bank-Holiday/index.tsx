import { useEmployeeAccess } from '@/routes/hooks/use-employee-access';
import React, { useState, useEffect, useMemo } from 'react';
import { Plus, Trash2, Edit, Calendar as CalendarIcon } from 'lucide-react';
import axiosInstance from '@/lib/axios';
import { useToast } from '@/components/ui/use-toast';
import {
  Table,
  TableBody,
  TableHeader,
  TableCell,
  TableHead,
  TableRow
} from '@/components/ui/table';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import DatePicker from 'react-datepicker';
import 'react-datepicker/dist/react-datepicker.css';
import { BlinkingDots } from '@/components/shared/blinking-dots';
import moment from '@/lib/moment-setup';
import Select from 'react-select';

interface BankHoliday {
  _id: string;
  date: string;
  title: string;
  year: number;
}

interface ApiResponse {
  data: {
    result: BankHoliday[];
  };
}

interface YearOption {
  value: number;
  label: string;
}

const selectStyles = {
  control: (base: any) => ({
    ...base,
    minHeight: '36px',
    height: '38px',
    fontSize: '13px',
    borderColor: '#D1D5DB',
    borderRadius: '4px',
    boxShadow: 'none',
    '&:hover': { borderColor: '#9CA3AF' }
  }),
  valueContainer: (base: any) => ({
    ...base,
    height: '36px',
    padding: '0 10px'
  }),
  indicatorsContainer: (base: any) => ({ ...base, height: '36px' }),
  singleValue: (base: any) => ({ ...base, fontSize: '13px' }),
  input: (base: any) => ({ ...base, fontSize: '13px', margin: 0, padding: 0 }),
  menu: (base: any) => ({
    ...base,
    fontSize: '13px',
    zIndex: 9999,
    borderRadius: '8px',
    overflow: 'hidden'
  }),
  option: (base: any, state: any) => ({
    ...base,
    fontSize: '13px',
    padding: '8px 10px',
    backgroundColor: state.isSelected
      ? 'hsl(var(--medicareLink))'
      : state.isFocused
      ? '#F3F4F6'
      : 'white'
  }),
  placeholder: (base: any) => ({ ...base, fontSize: '13px', color: '#9CA3AF' }),
  menuPortal: (base: any) => ({ ...base, zIndex: 9999 })
};

/** The picked day as YYYY-MM-DD, in the browser's own calendar. */
const toDayKey = (date: Date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(
    date.getDate()
  ).padStart(2, '0')}`;

/** A stored holiday (midnight UTC) as a local date for the picker. */
const fromStoredDate = (value: string) => {
  const day = moment.utc(value);
  return new Date(day.year(), day.month(), day.date());
};

function BankHolidayPage() {
  const { canCreate, canEdit, canDelete } = useEmployeeAccess();
  const [holidays, setHolidays] = useState<BankHoliday[]>([]);
  const [date, setDate] = useState<Date | undefined>(undefined);
  const [title, setTitle] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingHoliday, setEditingHoliday] = useState<BankHoliday | null>(null);
  const { toast } = useToast();
  const [isLoadingHolidays, setIsLoadingHolidays] = useState(true);
  const [selectedYear, setSelectedYear] = useState<number>(
    new Date().getFullYear()
  );

  // Seven years either side of today - far enough back to keep the record of
  // past holidays reachable, far enough forward to plan the next intakes.
  const yearOptions = useMemo<YearOption[]>(() => {
    const thisYear = new Date().getFullYear();
    return Array.from({ length: 15 }, (_, i) => {
      const year = thisYear - 7 + i;
      return { value: year, label: String(year) };
    });
  }, []);

  // Fetch holidays filtered by selected year
  const fetchHolidays = async (year: number) => {
    setIsLoadingHolidays(true);
    try {
      const response = await axiosInstance.get<ApiResponse>(
        `/bank-holiday?year=${year}`
      );
      const holidaysData = response.data?.data?.result || [];
      setHolidays(holidaysData);
    } catch (error: any) {
      toast({
        title: 'Error',
        description: 'Failed to load holidays. Please try again later.',
        variant: 'destructive'
      });
      console.error('Error fetching holidays:', error);
      setHolidays([]);
    } finally {
      setIsLoadingHolidays(false);
    }
  };

  useEffect(() => {
    fetchHolidays(selectedYear);
  }, [selectedYear]);

  // Reset form fields
  const resetForm = () => {
    setDate(undefined);
    setTitle('');
    setEditingHoliday(null);
  };

  // Save holiday (create or update)
  const handleSaveHoliday = async () => {
    if (!date || !title.trim()) {
      toast({
        title: 'Validation Error',
        description: 'Please select a date and enter a title.',
        variant: 'destructive'
      });
      return;
    }
    setIsLoading(true);
    // The day picked, from the picker's own calendar. toISOString() turned it
    // into UTC first, which moved it back a day for anyone ahead of UTC.
    const formattedDate = toDayKey(date);
    const holidayData = {
      date: formattedDate,
      title: title.trim(),
      year: date.getFullYear()
    };

    try {
      if (editingHoliday) {
        await axiosInstance.patch(
          `/bank-holiday/${editingHoliday._id}`,
          holidayData
        );
        toast({ title: 'Holiday updated successfully!' });
      } else {
        await axiosInstance.post('/bank-holiday', holidayData);
        toast({ title: 'Holiday added successfully!' });
      }
      await fetchHolidays(selectedYear);
      resetForm();
      setIsDialogOpen(false);
    } catch (error: any) {
      toast({
        title: error.response?.data?.message || 'Failed to save holiday.',
        variant: 'destructive'
      });
      console.error('Error saving holiday:', error);
    } finally {
      setIsLoading(false);
    }
  };

  // Delete holiday
  const handleDeleteHoliday = async (id: string) => {
    try {
      await axiosInstance.delete(`/bank-holiday/${id}`);
      setHolidays((prev) => prev.filter((h) => h._id !== id));
      toast({ title: 'Holiday deleted successfully!' });
    } catch (error: any) {
      toast({
        title: error.response?.data?.message || 'Failed to delete holiday.',
        variant: 'destructive'
      });
      console.error('Error deleting holiday:', error);
    }
  };

  // Handle edit button click
  const handleEditClick = (holiday: BankHoliday) => {
    setEditingHoliday(holiday);
    setDate(fromStoredDate(holiday.date));
    setTitle(holiday.title);
    setIsDialogOpen(true);
  };

  // Format date for display
  // Stored as midnight UTC of the day, so it is read back in UTC.
  const formatDate = (dateString: string) =>
    moment.utc(dateString).format('dddd, DD MMM, YYYY');

  return (
    <div>
      <div className="rounded-lg bg-white p-4 shadow-sm border border-gray-200 space-y-6">
        {/* Header + Year Filter + Add Button */}
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-6">
          <div className="flex flex-col md:flex-row md:items-center gap-8">
            <h1 className="font-bold text-2xl text-gray-900">
              Bank Holiday Management
            </h1>

            {/* Year Filter */}
            <div className="flex items-center gap-2">
              <Label htmlFor="yearFilter" className="text-sm font-medium text-black">
                Year
              </Label>
              <div className="w-32">
                <Select<YearOption>
                  inputId="yearFilter"
                  options={yearOptions}
                  value={
                    yearOptions.find(
                      (option) => option.value === selectedYear
                    ) ?? null
                  }
                  onChange={(option) => {
                    // A year is always in play, so a null option here only
                    // comes from a stray clear - keep the current one.
                    if (option) setSelectedYear(option.value);
                  }}
                  classNamePrefix="select"
                  placeholder="Year"
                  isSearchable
                  styles={selectStyles}
                  menuPortalTarget={document.body}
                />
              </div>
            </div>
          </div>

          {/* Add Holiday Button */}
          <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
            {canCreate('hr', 'settings') && (
            <DialogTrigger asChild>
              <Button
                onClick={resetForm}
                className="bg-medicareLink text-white hover:bg-medicareLink/90"
              >
                <Plus className="mr-2 h-4 w-4" />
                Add Holiday
              </Button>
            </DialogTrigger>
            )}
            <DialogContent>
              <DialogHeader>
                <DialogTitle>
                  {editingHoliday ? 'Edit Holiday' : 'Add New Holiday'}
                </DialogTitle>
              </DialogHeader>

              <div className="grid gap-4 py-4">
                {/* Date Field */}
                <div className="grid grid-cols-4 items-center gap-4">
                  <Label htmlFor="date" className="text-right">Date</Label>
                  <div className="col-span-3">
                    <DatePicker
                      selected={date || null}
                      onChange={(newDate: Date | null) => setDate(newDate || undefined)}
                      dateFormat="dd-MM-yyyy"
                      customInput={
                        <button
                          type="button"
                          className="flex w-full items-center justify-start rounded-md border border-gray-300 bg-white px-3 py-2 text-sm text-gray-700 shadow-sm hover:border-gray-400 focus:outline-none focus:ring-2 focus:ring-medicareLink"
                        >
                          <CalendarIcon className="mr-2 h-4 w-4" />
                          {date ? (
                            date.toLocaleDateString('en-GB', { day: '2-digit', month: '2-digit', year: 'numeric' })
                          ) : (
                            <span>Pick a date</span>
                          )}
                        </button>
                      }
                      wrapperClassName="w-full"
                      showYearDropdown
                      showMonthDropdown
                      dropdownMode='select'
                      scrollableYearDropdown
                      yearDropdownItemNumber={15}
                      popperPlacement="bottom-start"
                      todayButton="Today"
                      placeholderText="Pick a date"
                      preventOpenOnFocus
                      // minDate={new Date(selectedYear, 0, 1)}
                      // maxDate={new Date(selectedYear, 11, 31)}
                    />
                  </div>
                </div>

                {/* Title Field */}
                <div className="grid grid-cols-4 items-center gap-4">
                  <Label htmlFor="title" className="text-right">Title</Label>
                  <Input
                    id="title"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    className="col-span-3"
                    placeholder="e.g., Christmas Day"
                  />
                </div>
              </div>

              {/* Actions */}
              <div className="flex justify-end gap-2">
                <Button
                  variant="outline"
                  onClick={() => {
                    resetForm();
                    setIsDialogOpen(false);
                  }}
                >
                  Cancel
                </Button>
                <Button
                  onClick={handleSaveHoliday}
                  disabled={isLoading || !date || !title.trim()}
                  className="bg-medicareLink text-white hover:bg-medicareLink/90"
                >
                  {isLoading ? (
                    <div className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
                  ) : editingHoliday ? (
                    'Update Holiday'
                  ) : (
                    'Save Holiday'
                  )}
                </Button>
              </div>
            </DialogContent>
          </Dialog>
        </div>

        {/* Holidays Table */}
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Title</TableHead>
                <TableHead>Date</TableHead>
                <TableHead>Year</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoadingHolidays ? (
                <TableRow>
                  <TableCell colSpan={4} className="h-24 text-center">
                    <BlinkingDots size="medium" color="bg-medicareLink" />
                  </TableCell>
                </TableRow>
              ) : holidays.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={4} className="h-24 text-center text-gray-500">
                    No holidays found for {selectedYear}. Add one using the button above.
                  </TableCell>
                </TableRow>
              ) : (
                holidays
                  .slice()
                  .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime())
                  .map((holiday) => (
                    <TableRow key={holiday._id}>
                      <TableCell className="font-medium">{holiday.title}</TableCell>
                      <TableCell>{formatDate(holiday.date)}</TableCell>
                      <TableCell>{holiday.year}</TableCell>
                      <TableCell className="text-right">
                        <div className="flex justify-end gap-2">
                          {canEdit('hr', 'settings') && (
                          <Button
                            variant="default"
                            size="icon"
                            onClick={() => handleEditClick(holiday)}
                            title="Edit holiday"
                            className="bg-medicareLink text-white hover:bg-medicareLink/90"
                          >
                            <Edit className="h-4 w-4" />
                          </Button>
                          )}
                          {canDelete('hr', 'settings') && (
                          <Button
                            variant="default"
                            size="icon"
                            onClick={() => handleDeleteHoliday(holiday._id)}
                            title="Delete holiday"
                            className="bg-destructive text-white hover:bg-destructive/90"
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                          )}
                        </div>
                      </TableCell>
                    </TableRow>
                  ))
              )}
            </TableBody>
          </Table>
        </div>
      </div>
    </div>
  );
}

export default BankHolidayPage;
