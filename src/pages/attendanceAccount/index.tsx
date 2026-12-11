import { useEmployeeAccess } from '@/routes/hooks/use-employee-access';
import { useEffect, useState } from 'react';
import { Users, Pen, Plus } from 'lucide-react';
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
import { BlinkingDots } from '@/components/shared/blinking-dots';
import { Input } from '@/components/ui/input';
import { DynamicPagination } from '@/components/shared/DynamicPagination';
import { AttendanceDialog } from './components/AttendanceDialog';

export default function AttendanceAccountPage() {
  const { canCreate, canEdit } = useEmployeeAccess();
  const [attendees, setAttendees] = useState<any[]>([]);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<any>();
  const [initialLoading, setInitialLoading] = useState(true);

  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [entriesPerPage, setEntriesPerPage] = useState(10);
  const [searchTerm, setSearchTerm] = useState('');

  const fetchData = async (page: number, limit: number, search = '') => {
    try {
      // Fetch users with the role 'attendance'
      const response = await axiosInstance.get(`/users`, {
        params: {
          page,
          limit,
          role: 'attendance',
          ...(search ? { searchTerm: search } : {})
        }
      });
      setAttendees(response.data?.data?.result || []);
      setTotalPages(response.data?.data?.meta?.totalPage || 1);
    } catch (error) {
      console.error('Error fetching attendance users:', error);
    } finally {
      setInitialLoading(false);
    }
  };

  useEffect(() => {
    fetchData(currentPage, entriesPerPage, searchTerm);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentPage, entriesPerPage]);

  const handleSearch = () => {
    setCurrentPage(1);
    fetchData(1, entriesPerPage, searchTerm);
  };

  const handleEdit = (user: any) => {
    setEditingUser(user);
    setDialogOpen(true);
  };

  return (
    <div className="space-y-3 rounded-md bg-white p-6 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-4">
          <h2 className="flex items-center gap-2 text-2xl font-bold text-gray-900">
            <Users className="h-6 w-6" />
            Attendance Accounts
          </h2>
          <div className="flex items-center space-x-4">
            <Input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleSearch()}
              placeholder="Search by Name or Email"
              className="h-8 min-w-[250px]"
            />
            <Button
              onClick={handleSearch}
              size="sm"
              className="min-w-[100px] border-none bg-medicareLink text-white hover:bg-medicareLink/90"
            >
              Search
            </Button>
          </div>
        </div>
        {canCreate('hr', 'settings') && (
        <Button
          className="bg-medicareLink text-white hover:bg-medicareLink/90"
          size="sm"
          onClick={() => setDialogOpen(true)}
        >
          <Plus className="mr-2 h-4 w-4" />
          New Account
        </Button>
        )}
      </div>

      <div>
        {initialLoading ? (
          <div className="flex justify-center py-6">
            <BlinkingDots size="large" color="bg-medicareLink" />
          </div>
        ) : attendees.length === 0 ? (
          <div className="flex justify-center py-6 text-gray-500">
            No records found.
          </div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Name</TableHead>
                <TableHead>Email</TableHead>
                <TableHead className="text-right">Action</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {attendees.map((user) => (
                <TableRow key={user._id}>
                  <TableCell className="font-medium text-gray-900">
                    {user.name ||
                      `${user.firstName || ''} ${user.lastName || ''}`.trim()}
                  </TableCell>
                  <TableCell>{user.email}</TableCell>
                  <TableCell className="text-right">
                    {canEdit('hr', 'settings') && (
                    <Button size="icon" onClick={() => handleEdit(user)}>
                      <Pen className="h-4 w-4" />
                    </Button>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}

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

      <AttendanceDialog
        open={dialogOpen}
        onOpenChange={(open) => {
          setDialogOpen(open);
          if (!open) setEditingUser(undefined);
        }}
        initialData={editingUser}
        onSuccess={() => fetchData(currentPage, entriesPerPage, searchTerm)}
      />
    </div>
  );
}
