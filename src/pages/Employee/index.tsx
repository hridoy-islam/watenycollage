import { useEmployeeAccess } from '@/routes/hooks/use-employee-access';
import { useEffect, useState } from 'react';
import { DollarSign, Eye, Plus, Users2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow
} from '@/components/ui/table';
import axiosInstance from '@/lib/axios';
import { useToast } from '@/components/ui/use-toast';
import { BlinkingDots } from '@/components/shared/blinking-dots';
import { Input } from '@/components/ui/input';
import { DynamicPagination } from '@/components/shared/DynamicPagination';
import { useNavigate } from 'react-router-dom';
import Select from 'react-select';
import moment from '@/lib/moment-setup';
import {
  WEEK_DAYS,
  formatHours,
  type WorkingPattern
} from '@/lib/working-pattern';

interface OptionType {
  value: string;
  label: string;
}

export default function Employee() {
  const { canCreate } = useEmployeeAccess();
  const [employees, setEmployees] = useState<any[]>([]);
  const [initialLoading, setInitialLoading] = useState(true);
  const [isDownloading, setIsDownloading] = useState(false);
  const { toast } = useToast();
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [entriesPerPage, setEntriesPerPage] = useState(100);
  const [searchInput, setSearchInput] = useState('');
  const [searchTerm, setSearchTerm] = useState('');

  const [departments, setDepartments] = useState<OptionType[]>([]);
  const [designations, setDesignations] = useState<OptionType[]>([]);

  const [selectedDepartment, setSelectedDepartment] =
    useState<OptionType | null>(null);
  const [selectedDesignation, setSelectedDesignation] =
    useState<OptionType | null>(null);

  const navigate = useNavigate();

  const getCurrentHolidayYear = () => {
    const year = moment().year();
    return `${year}-${year + 1}`;
  };

  const fetchData = async () => {
    try {
      setInitialLoading(true);
      const params: any = {
        page: currentPage,
        limit: entriesPerPage,
        role: 'employee',
      };

      if (searchTerm) params.searchTerm = searchTerm;
      if (selectedDepartment) params.departmentId = selectedDepartment.value;
      if (selectedDesignation) params.designationId = selectedDesignation.value;

      const response = await axiosInstance.get('/users', { params });

      setEmployees(response.data.data.result || []);
      setTotalPages(response.data.data.meta?.totalPage || 1);
    } catch (error: any) {
      console.error('Error fetching employees:', error);
      toast({
        title: 'Error',
        description:
          error.response?.data?.message || 'Failed to load employees.',
        variant: 'destructive'
      });
    } finally {
      setInitialLoading(false);
    }
  };

  useEffect(() => {
    const fetchOptions = async () => {
      try {
        const [deptRes, desigRes] = await Promise.all([
          axiosInstance.get(`/department?limit=all`),
          axiosInstance.get(`/designation?limit=all`)
        ]);

        setDepartments(
          deptRes.data.data.result.map((d: any) => ({
            value: d._id,
            label: d.departmentName
          }))
        );
        setDesignations(
          desigRes.data.data.result.map((d: any) => ({
            value: d._id,
            label: d.title
          }))
        );
      } catch (error) {
        console.error('Error fetching filter options:', error);
        toast({
          title: 'Error',
          description: 'Failed to load filter options.',
          variant: 'destructive'
        });
      }
    };
    fetchOptions();
  }, [toast]);

  useEffect(() => {
    fetchData();
  }, [
    currentPage,
    entriesPerPage,
    searchTerm,
    selectedDepartment,
    selectedDesignation
  ]);

  const handleSearch = () => {
    setCurrentPage(1);
    setSearchTerm(searchInput);
  };

  const handleResetFilters = () => {
    setSearchInput('');
    setSearchTerm('');
    setSelectedDepartment(null);
    setSelectedDesignation(null);
    setCurrentPage(1);
  };

  const calculateAge = (dobString: string) => {
    if (!dobString) return '';
    return moment().diff(moment(dobString), 'years');
  };

 const handleDownloadReport = async () => {
    try {
      setIsDownloading(true);

      // 1. Fetch ALL matching employees for the report (ignoring pagination limits)
      const empParams: any = {
        limit: 'all',
        role: 'employee',
        
        status: 'active' // Only include active employees in the report
      };
      if (searchTerm) empParams.searchTerm = searchTerm;
      if (selectedDepartment) empParams.departmentId = selectedDepartment.value;
      if (selectedDesignation) empParams.designationId = selectedDesignation.value;

      const year = getCurrentHolidayYear();
      
      // 2. Fetch Employees, Holidays and Working Patterns concurrently.
      // Holidays and patterns are optional - if either fails, the report
      // still downloads with those columns blank or at 0.
      const [empRes, holRes, patternRes] = await Promise.all([
        axiosInstance.get('/users', { params: empParams }),
        axiosInstance
          .get(`/holidays?year=${year}&limit=all`)
          .catch((err) => {
            console.error('Error fetching holidays for report:', err);
            return null;
          }),
        axiosInstance.get('/working-pattern?limit=all').catch((err) => {
          console.error('Error fetching working patterns for report:', err);
          return null;
        })
      ]);

      const allEmployees = empRes.data?.data?.result || [];
      const allHolidays = holRes?.data?.data?.result || [];
      const allPatterns: WorkingPattern[] =
        patternRes?.data?.data?.result || [];

      const patternMap = new Map<string, WorkingPattern>(
        allPatterns.map((p) => [p._id, p])
      );

      // "WP-001: Mon 7:30, Tue 7:30, ... (37:30 hrs/week)"
      const formatPattern = (patternId: any) => {
        const pattern = patternMap.get(patternId?._id || patternId);
        if (!pattern) return 'No working pattern';
        const days = WEEK_DAYS.map((day) => {
          const d = pattern.days?.find((x) => x.day === day);
          if (!d?.isWorkingDay) return null;
          const name = day.charAt(0).toUpperCase() + day.slice(1, 3);
          return `${name} ${formatHours(d.hours)}`;
        })
          .filter(Boolean)
          .join(', ');
        return `${pattern.patternId}: ${days || 'No working days'} (${formatHours(pattern.totalWeeklyHours)} hrs/week)`;
      };

      // 3. Map Holidays by UserId for quick lookup O(1)
      const holidayMap = new Map();
      allHolidays.forEach((hol: any) => {
        if (hol.userId?._id) {
          holidayMap.set(hol.userId._id, hol);
        }
      });

      // 4. Construct CSV Headers
      const headers = [
        "Full Name",
        "First Name",
        "Initial",
        "Last Name",
        "Date Of Birth",
        "Age",
        "Email",
        "Phone",
        "Address",
        "Department",
        "Designation",
        "Site",
        "Continuous Service",
        "Working Pattern",
        "Annual Entitlement (hours)",
        "Carry Forward (hours)"
      ];

      const csvRows = [headers.join(',')];

      // Helper to escape values for CSV
      const escapeCSV = (value: any) => {
        if (value === null || value === undefined) return '""';
        return `"${value.toString().replace(/"/g, '""')}"`;
      };

      // Helper to strictly parse and format dates, adding \t to prevent Excel auto-formatting
      const formatCSVDate = (dateString: string | null) => {
        if (!dateString) return '';
        const parsed = moment(dateString, [
          'YYYY-MM-DD', 
          'DD-MM-YYYY', 
          'MM/DD/YYYY', 
          'M/D/YYYY', 
          moment.ISO_8601
        ]);
        return parsed.isValid() ? `\t${parsed.format('DD-MM-YYYY')}` : '';
      };

      // 5. Populate Data Rows
      allEmployees.forEach((emp: any) => {
        const userHoliday = holidayMap.get(emp._id) || {};
        
        // Formulate details
        const fullName = `${emp.title || ''} ${emp.firstName || ''} ${emp.initial || ''} ${emp.lastName || ''}`.replace(/\s+/g, ' ').trim();
        
        // Format dates robustly
        const dob = formatCSVDate(emp.dateOfBirth);
        const continousService = formatCSVDate(emp.createdAt);
        const age = calculateAge(emp.dateOfBirth);
        const site = emp.company?.name || '';
        
        const deptNames = Array.isArray(emp.departmentId) 
          ? emp.departmentId.map((d: any) => d.departmentName).join(', ') 
          : '';
          
        const desigNames = Array.isArray(emp.designationId) 
          ? emp.designationId.map((d: any) => d.title).join(', ') 
          : '';

        const rowData = [
          escapeCSV(fullName),
          escapeCSV(emp.firstName || ''),
          escapeCSV(emp.initial || ''),
          escapeCSV(emp.lastName || ''),
          escapeCSV(dob),
          escapeCSV(age),
          escapeCSV(emp.email || ''),
          escapeCSV(emp.phone || emp.mobilePhone || ''),
          escapeCSV(emp.address || ''),
          escapeCSV(deptNames),
          escapeCSV(desigNames),
          escapeCSV(site),
          escapeCSV(continousService),
          escapeCSV(formatPattern(emp.workingPatternId)),
          escapeCSV(userHoliday.holidayEntitlement ?? 0),
          escapeCSV(userHoliday.carryForward ?? 0)
        ];

        csvRows.push(rowData.join(','));
      });

      // 6. Trigger Download
      const csvString = csvRows.join('\n');
      const blob = new Blob([csvString], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `Employees_Report_${year}.csv`);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      
    } catch (error) {
      console.error('Error generating CSV report:', error);
      toast({
        title: 'Error',
        description: 'Failed to generate the report. Please try again.',
        variant: 'destructive'
      });
    } finally {
      setIsDownloading(false);
    }
  };

  return (
    <div className="space-y-3">
      {/* Search & Filter Section */}
      <div className="space-y-5 rounded-lg bg-white p-5 shadow-md w-full border border-gray-300">
        <div className="flex items-center justify-between">
          <h2 className="flex items-center gap-2 text-2xl font-bold text-black">
            <Users2 className="h-6 w-6" />
            All Employees
          </h2>
          {canCreate('hr', 'employee') && (
          <Button
            onClick={() => navigate('create')}
            className="flex h-9 items-center gap-1 bg-medicareLink text-white hover:bg-medicareLink/90"
            size="sm"
          >
            <Plus className="h-4 w-4" />
            Add Employee
          </Button>
          )}
        </div>
   
        
        {/* Responsive Grid for Filters */}
        <div className="flex flex-col gap-4 xl:flex-row xl:items-center">
          <div className="grid w-full grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 flex-1">
            <div className="w-full">
              <Input
                type="text"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Search by name, email"
                className="h-10 w-full text-sm"
              />
            </div>
            <div className="w-full">
              <Select
                options={departments}
                value={selectedDepartment}
                onChange={setSelectedDepartment}
                placeholder="Department"
                isClearable
                className="text-sm w-full"
                menuPortalTarget={document.body}
                styles={{ menuPortal: (base) => ({ ...base, zIndex: 9999 }) }}
              />
            </div>
            <div className="w-full">
              <Select
                options={designations}
                value={selectedDesignation}
                onChange={setSelectedDesignation}
                placeholder="Designation"
                isClearable
                className="text-sm w-full"
                menuPortalTarget={document.body}
                styles={{ menuPortal: (base) => ({ ...base, zIndex: 9999 }) }}
              />
            </div>
          </div>
          
          {/* Responsive Buttons Container */}
          <div className="flex flex-wrap items-center gap-3 w-full xl:w-auto">
            <Button
              onClick={handleSearch}
              className="flex h-9 items-center gap-1 bg-medicareLink text-white hover:bg-medicareLink/90 flex-1 sm:flex-none justify-center"
              size="sm"
            >
              Search
            </Button>
            <Button
              variant="outline"
              onClick={handleResetFilters}
              size="sm"
              className="flex h-9 items-center gap-1 flex-1 sm:flex-none justify-center"
            >
              Reset Filters
            </Button>
            <Button
              onClick={handleDownloadReport}
              disabled={isDownloading}
              className="flex h-9 items-center gap-1 bg-medicareLink text-white hover:bg-medicareLink/90 w-full sm:w-auto justify-center"
              size="sm"
            >
              {isDownloading ? 'Generating...' : 'Download Employees Report'}
            </Button>
          </div>
        </div>

        {/* Employee Table */}
        {initialLoading ? (
          <div className="flex justify-center py-8">
            <BlinkingDots size="large" color="bg-medicareLink" />
          </div>
        ) : employees.length === 0 ? (
          <div className="flex justify-center py-8 text-black">
            No employees found matching your criteria.
          </div>
        ) : (
          <div className="w-full overflow-x-auto mt-4">
            <Table className="min-w-[800px]">
              <TableHeader>
                <TableRow>
                  <TableHead className="whitespace-nowrap">Name</TableHead>
                  <TableHead className="w-40 whitespace-nowrap">Phone</TableHead>
                  <TableHead className="whitespace-nowrap">Department</TableHead>
                  <TableHead className="whitespace-nowrap">Designation</TableHead>
                  <TableHead className="whitespace-nowrap">Employee Status</TableHead>
                  <TableHead className="text-right whitespace-nowrap">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {employees.map((employee) => (
                  <TableRow key={employee._id} className="cursor-pointer">
                    <TableCell onClick={() => navigate(`${employee._id}`)}>
                      <div className="flex flex-col min-w-[150px]">
                        <span className="text-black font-medium">
                          {employee.title} {employee.firstName} {employee.initial}{' '}
                          {employee.lastName}
                        </span>
                        {/* <span className="text-xs text-black">
                          {employee.email}
                        </span> */}
                      </div>
                    </TableCell>
                    
                    <TableCell onClick={() => navigate(`${employee._id}`)}>
                      {employee.phone || employee.mobilePhone || '–'}
                    </TableCell>
                    <TableCell onClick={() => navigate(`${employee._id}`)}>
                      {Array.isArray(employee.departmentId) &&
                      employee.departmentId.length > 0
                        ? employee.departmentId
                            .map((dep: any) => dep.departmentName)
                            .join(', ')
                        : '–'}
                    </TableCell>

                    <TableCell onClick={() => navigate(`${employee._id}`)}>
                      {Array.isArray(employee.designationId) &&
                      employee.designationId.length > 0
                        ? employee.designationId
                            .map((des: any) => des.title)
                            .join(', ')
                        : '–'}
                    </TableCell>

                    {/* Full Time / Part Time - from the employee's current
                        employment; "–" when they are not currently employed. */}
                    <TableCell
                      className="whitespace-nowrap"
                      onClick={() => navigate(`${employee._id}`)}
                    >
                      {employee.isEmployed === 'yes'
                        ? employee.currentEmployment?.employmentType || '–'
                        : '–'}
                    </TableCell>
                    <TableCell>
                      <div className="flex justify-end gap-2">
                        {/* <Button
                          variant="ghost"
                          size="sm"
                          className="bg-medicareLink text-white hover:bg-medicareLink/90 whitespace-nowrap"
                          onClick={() =>
                            navigate(`${employee._id}/employee-rate`, {
                              state: employee
                            })
                          }
                        >
                          <DollarSign className="mr-1 h-4 w-4" /> Pay Rate
                        </Button> */}
                        <Button
                          variant="ghost"
                          size="sm"
                          className="bg-medicareLink text-white hover:bg-medicareLink/90 whitespace-nowrap"
                          onClick={() => navigate(`${employee._id}`)}
                        >
                          View
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            {totalPages > 1 && (
              <div className="mt-6 p-4">
                <DynamicPagination
                  pageSize={entriesPerPage}
                  setPageSize={setEntriesPerPage}
                  currentPage={currentPage}
                  totalPages={totalPages}
                  onPageChange={setCurrentPage}
                />
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}