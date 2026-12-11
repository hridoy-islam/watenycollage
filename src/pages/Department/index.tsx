import React, { useEffect, useState } from 'react';
import { Building, Pen, Plus, Trash2, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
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
import { DepartmentDialog } from './Components/departmentDialog';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { useEmployeeAccess } from '@/routes/hooks/use-employee-access';

const headName = (dept: any) => {
  const head = dept?.departmentHead;
  if (!head || typeof head !== 'object') return '—';
  return (
    [head.title, head.firstName, head.lastName].filter(Boolean).join(' ') ||
    head.name ||
    head.email ||
    '—'
  );
};

export default function Department() {
  const [department, setDepartment] = useState<any[]>([]);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingDepartment, setEditingDepartment] = useState<any>();
  const [loading, setLoading] = useState(true);
  const { toast } = useToast();
  const { canCreate, canEdit, canDelete } = useEmployeeAccess();
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [entriesPerPage, setEntriesPerPage] = useState(100);
  const [searchTerm, setSearchTerm] = useState('');

  const fetchData = async (page: number, limit: number, search = '') => {
    setLoading(true);
    try {
      const response = await axiosInstance.get(`/department`, {
        params: {
          page,
          limit,
          ...(search ? { searchTerm: search } : {})
        }
      });
      setDepartment(response.data.data.result);
      setTotalPages(response.data.data.meta.totalPage);
    } catch (error) {
      console.error('Error fetching departments:', error);
    } finally {
      setLoading(false);
    }
  };

  const displayRoots = department.filter((dept) => {
    const parentId = dept.parentDepartmentId?._id || dept.parentDepartmentId;
    if (!parentId) return true;
    const parentInResults = department.some((d) => d._id === parentId);
    return !parentInResults;
  });

  const handleSubmit = async (data: any) => {
    try {
      let response;
      if (editingDepartment) {
        response = await axiosInstance.patch(
          `/department/${editingDepartment?._id}`,
          data
        );
      } else {
        response = await axiosInstance.post(`/department`, { ...data });
      }

      if (response.data && response.data.success === true) {
        toast({
          title: response.data.message || 'Record Updated successfully',
          className: 'bg-medicareLink border-none text-white'
        });
      } else {
        toast({
          title: response.data?.message || 'Operation failed',
          className: 'bg-red-500 border-none text-white'
        });
      }

      fetchData(currentPage, entriesPerPage);
      setEditingDepartment(undefined);
    } catch (error) {
      toast({
        title: 'An error occurred. Please try again.',
        className: 'bg-red-500 border-none text-white'
      });
    }
  };

  const handleEdit = (dept: any) => {
    setEditingDepartment(dept);
    setDialogOpen(true);
  };

  useEffect(() => {
    fetchData(currentPage, entriesPerPage);
  }, [currentPage, entriesPerPage]);

  const handleSearch = () => {
    fetchData(currentPage, entriesPerPage, searchTerm);
  };

  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [selectedDeleteDept, setSelectedDeleteDept] = useState<any>(null);
  const [deleting, setDeleting] = useState(false);

  const handleDeleteClick = (dept: any) => {
    setSelectedDeleteDept(dept);
    setDeleteDialogOpen(true);
  };

  const handleDeleteConfirm = async () => {
    if (!selectedDeleteDept) return;
    setDeleting(true);
    try {
      await axiosInstance.delete(`/department/${selectedDeleteDept._id}`);
      setDepartment((prev) => {
        const updated = prev.filter((d) => d._id !== selectedDeleteDept._id);
        if (updated.length === 0 && currentPage > 1) setCurrentPage((p) => p - 1);
        return updated;
      });
      toast({ title: 'Success', description: `"${selectedDeleteDept.departmentName}" deleted.` });
      setDeleteDialogOpen(false);
      setSelectedDeleteDept(null);
    } catch (error) {
      toast({ title: 'Error', description: 'Failed to delete department.', variant: 'destructive' });
    } finally {
      setDeleting(false);
    }
  };

  const rootDepartments = department.filter((dept) => !dept.parentDepartmentId);

  if (loading) {
    return (
      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-6">
          <div>
            <CardTitle className="text-2xl font-bold">Department Management</CardTitle>
          </div>
        </CardHeader>
        <CardContent>
          <div className="flex items-center justify-center py-12"><BlinkingDots /></div>
        </CardContent>
      </Card>
    );
  }

  return (
    <>
      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-6">
          <div className="flex flex-row items-center gap-4">
            <CardTitle className="text-2xl font-bold">Department Management</CardTitle>
            <div className="flex items-center space-x-4">
              <Input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search by Department Name"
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
              size={'sm'}
              onClick={() => setDialogOpen(true)}
            >
              <Plus className="mr-2 h-4 w-4" />
              New Department
            </Button>
          )}
        </CardHeader>
        <CardContent>
          {department.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-12 text-center">
              <div className="rounded-full bg-gray-100 p-4 mb-4">
                <Building className="h-12 w-12 text-black" />
              </div>
              <h3 className="text-lg font-semibold text-black mb-1">No departments found</h3>
              <p className="text-black mb-4">Get started by adding your first department.</p>
            </div>
          ) : (
            <>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Department Name</TableHead>
                    <TableHead>Department Head</TableHead>
                    <TableHead className="text-right">Action</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {displayRoots.map((rootDept) => (
                    <React.Fragment key={rootDept._id}>
                      <TableRow>
                        <TableCell className="font-medium text-black">
                          {rootDept.departmentName}
                        </TableCell>
                        <TableCell className="text-black">{headName(rootDept)}</TableCell>
                        <TableCell className="text-right">
                          <div className="flex flex-row items-center justify-end gap-2">
                            {canEdit('hr', 'settings') && (
                              <Button size="sm" variant="outline" onClick={() => handleEdit(rootDept)}>
                                <Pen className="h-4 w-4" />
                              </Button>
                            )}
                            {canDelete('hr', 'settings') && (
                              <Button size="sm" variant="destructive" onClick={() => handleDeleteClick(rootDept)}>
                                <Trash2 className="h-4 w-4" />
                              </Button>
                            )}
                          </div>
                        </TableCell>
                      </TableRow>

                      {department
                        .filter(
                          (childDept) =>
                            childDept.parentDepartmentId?._id === rootDept._id ||
                            childDept.parentDepartmentId === rootDept._id
                        )
                        .map((childDept) => (
                          <TableRow key={childDept._id}>
                            <TableCell>
                              <span className="ml-6 flex items-center gap-2">
                                â””â”€ {childDept.departmentName}
                              </span>
                            </TableCell>
                            <TableCell className="text-black">{headName(childDept)}</TableCell>
                            <TableCell className="text-right">
                              <div className="flex flex-row items-center justify-end gap-2">
                                {canEdit('hr', 'settings') && (
                                  <Button size="sm" variant="outline" onClick={() => handleEdit(childDept)}>
                                    <Pen className="h-4 w-4" />
                                  </Button>
                                )}
                                {canDelete('hr', 'settings') && (
                                  <Button size="sm" variant="destructive" onClick={() => handleDeleteClick(childDept)}>
                                    <Trash2 className="h-4 w-4" />
                                  </Button>
                                )}
                              </div>
                            </TableCell>
                          </TableRow>
                        ))}
                    </React.Fragment>
                  ))}
                </TableBody>
              </Table>
              {totalPages > 1 && (
                <div className="flex items-center justify-end gap-2 pt-2">
                  <DynamicPagination
                    pageSize={entriesPerPage}
                    setPageSize={setEntriesPerPage}
                    currentPage={currentPage}
                    totalPages={totalPages}
                    onPageChange={setCurrentPage}
                  />
                </div>
              )}
            </>
          )}
        </CardContent>
      </Card>

      <AlertDialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Are you sure?</AlertDialogTitle>
            <AlertDialogDescription>
              This will permanently delete <span className="font-semibold">"{selectedDeleteDept?.departmentName}"</span> and its sub-departments.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleting} className="text-xs">Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleDeleteConfirm} disabled={deleting} className="bg-destructive text-destructive-foreground hover:bg-destructive/90 text-xs">
              {deleting ? <><Loader2 className="mr-2 h-3 w-3 animate-spin" /> Deleting...</> : 'Delete'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <DepartmentDialog
        open={dialogOpen}
        departments={department}
        onOpenChange={(open) => {
          setDialogOpen(open);
          if (!open) setEditingDepartment(undefined);
        }}
        onSubmit={handleSubmit}
        initialData={editingDepartment}
      />
    </>
  );
}
