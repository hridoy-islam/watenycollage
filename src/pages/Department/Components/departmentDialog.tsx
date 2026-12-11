import { useEffect, useState } from 'react';
import Select from 'react-select'; // Importing react-select
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import axiosInstance from '@/lib/axios';

const employeeName = (e: any) =>
  [e?.title, e?.firstName, e?.lastName].filter(Boolean).join(' ') ||
  e?.name ||
  e?.email ||
  'Unknown';

export function DepartmentDialog({
  open,
  onOpenChange,
  onSubmit,
  initialData,
  departments // Receive the flat list to create options
}: any) {
  const [departmentName, setDepartmentName] = useState('');
  const [parentDepartmentId, setParentDepartmentId] = useState<string | null>(
    null
  );
  const [departmentHead, setDepartmentHead] = useState<string | null>(null);
  const [employees, setEmployees] = useState<any[]>([]);

  // Only needed while the dialog is open; fetched once per opening.
  useEffect(() => {
    if (!open) return;
    axiosInstance
      .get('/users', {
        params: {
          role: 'employee',
          limit: 'all',
          fields: 'title,firstName,lastName,name,email'
        }
      })
      .then((res) => setEmployees(res.data?.data?.result || []))
      .catch((err) => console.error('Error fetching employees:', err));
  }, [open]);

  useEffect(() => {
    setDepartmentName(initialData?.departmentName || '');
    // Handle whether the backend populated it as an object or returned it as a string
    const parentId =
      initialData?.parentDepartmentId?._id ||
      initialData?.parentDepartmentId ||
      null;
    setParentDepartmentId(parentId);
    setDepartmentHead(
      initialData?.departmentHead?._id || initialData?.departmentHead || null
    );
  }, [initialData]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    const payload: any = { departmentName };
    if (parentDepartmentId) {
      payload.parentDepartmentId = parentDepartmentId;
    } else {
      payload.parentDepartmentId = null; // Important to nullify if removed
    }

    payload.departmentHead = departmentHead || null;

    onSubmit(payload);
    onOpenChange(false);
    setDepartmentName('');
    setParentDepartmentId(null);
    setDepartmentHead(null);
  };

  // Only root departments should be allowed as parents to keep a simple 1-level tree as per your request.
  // We also exclude the current department being edited to prevent circular assignment.
  const parentOptions =
    departments
      ?.filter((d: any) => !d.parentDepartmentId && d._id !== initialData?._id)
      .map((d: any) => ({
        value: d._id,
        label: d.departmentName
      })) || [];

  const headOptions = employees.map((e: any) => ({
    value: e._id,
    label: e.email ? `${employeeName(e)} (${e.email})` : employeeName(e)
  }));

  // Keep the saved head visible even before the employee list arrives.
  const headValue =
    headOptions.find((opt: any) => opt.value === departmentHead) ||
    (departmentHead && initialData?.departmentHead?._id === departmentHead
      ? {
          value: departmentHead,
          label: employeeName(initialData.departmentHead)
        }
      : null);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[425px]">
        <DialogHeader>
          <DialogTitle>{initialData ? 'Edit' : 'Add'} Department</DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-6">
          <div className="space-y-2">
            <Label htmlFor="name">
              Department Name <span className="text-red-500">*</span>
            </Label>
            <Input
              id="name"
              value={departmentName}
              onChange={(e) => setDepartmentName(e.target.value)}
              required
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="parentDepartment">
              Parent Department (Optional)
            </Label>
            <Select
              id="parentDepartment"
              options={parentOptions}
              value={
                parentOptions.find(
                  (opt: any) => opt.value === parentDepartmentId
                ) || null
              }
              onChange={(selectedOption: any) =>
                setParentDepartmentId(
                  selectedOption ? selectedOption.value : null
                )
              }
              isClearable
              placeholder="Select parent department..."
             
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="departmentHead">Department Head (Optional)</Label>
            <Select
              inputId="departmentHead"
              options={headOptions}
              value={headValue}
              onChange={(selectedOption: any) =>
                setDepartmentHead(selectedOption ? selectedOption.value : null)
              }
              isClearable
              placeholder="Select an employee..."
            />
            <p className="text-[11px] text-black">
              The head sees this department's staff under My HR &gt; My Staff.
            </p>
          </div>

          <div className="flex justify-end space-x-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              className="border-none bg-medicareLink text-white hover:bg-medicareLink/90"
            >
              Submit
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
