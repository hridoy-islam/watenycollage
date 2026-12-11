import { useState, useEffect } from 'react';
import {
  ArrowLeft,
  FileCheck,
  AlertCircle,
  CheckCircle2
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow
} from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { BlinkingDots } from '@/components/shared/blinking-dots';
import axiosInstance from '@/lib/axios';
import { useNavigate } from 'react-router-dom';
import { useEmployeeAccess } from '@/routes/hooks/use-employee-access';

// --- Interfaces ---

interface RequiredDocumentComplianceRow {
  _id: string; // User ID
  firstName: string;
  lastName: string;
  email: string;
  missingDocuments: string[];
  status: string;
}

const RequiredDocumentExpiryPage = () => {
  const navigate = useNavigate();
  const { canEdit } = useEmployeeAccess();
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<RequiredDocumentComplianceRow[]>([]);

  useEffect(() => {
    const fetchData = async () => {
      try {
        setLoading(true);
        const response = await axiosInstance.get(
          `/schedule-status/required-documents`
        );

        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const employees = response.data.data.map((item: any) => ({
          _id: item.employeeId._id,
          firstName: item.employeeId.firstName,
          lastName: item.employeeId.lastName,
          email: item.employeeId.email,
          missingDocuments: item.missingDocuments || [],
          status: item.status || 'missing'
        }));

        setData(employees);
      } catch (error) {
        console.error('Error fetching Required Documents status:', error);
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, []);

  const handleBack = () => {
    navigate(-1);
  };

  const handleEmployeeClick = (employeeId: string) => {
    navigate(`/dashboard/hr/employee/${employeeId}`, {
      state: { activeTab: 'required-documents' }
    });
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'missing':
        return (
          <Badge className="border-red-200 bg-red-100 text-red-800 hover:bg-red-100">
            <AlertCircle className="mr-1 h-3 w-3" />
            Missing Documents
          </Badge>
        );
      default:
        return (
          <Badge variant="outline" className="border-gray-300 text-black">
            {status}
          </Badge>
        );
    }
  };

  return (
    <div className="">
      <div className="space-y-3 rounded-xl border border-gray-200 bg-white p-6 shadow-sm">
        <div className="flex items-center justify-between gap-4">
          <div>
            <h1 className="flex items-center gap-2 text-2xl font-bold tracking-tight text-black">
              <FileCheck className="h-6 w-6 text-medicareLink" />
              Required Documents Status
            </h1>
          </div>
          <Button size="sm" onClick={handleBack}>
            <ArrowLeft className="mr-2 h-4 w-4" />
            back
          </Button>
        </div>
        <div className="">
          {loading ? (
            <div className="flex h-64 items-center justify-center">
              <BlinkingDots size="large" color="bg-medicareLink" />
            </div>
          ) : (
            <div className="">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="font-semibold text-black">
                      Employee
                    </TableHead>
                    
                    <TableHead className="font-semibold text-black">
                      Status
                    </TableHead>
                    <TableHead className="text-right font-semibold text-black">
                      Action
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {data.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={4} className="h-32 text-center">
                        <div className="flex flex-col items-center justify-center gap-2 text-black">
                          <CheckCircle2 className="h-8 w-8 text-green-500/50" />
                          <p>All employees have their required documents uploaded.</p>
                        </div>
                      </TableCell>
                    </TableRow>
                  ) : (
                    data.map((emp) => (
                      <TableRow
                        key={emp._id}
                        className="cursor-pointer transition-colors hover:bg-gray-50"
                        onClick={() => handleEmployeeClick(emp._id)}
                      >
                        <TableCell>
                          <div className="flex flex-col">
                            <span className="font-medium text-black">
                              {emp.firstName} {emp.lastName}
                            </span>
                            <span className="text-sm text-black">
                              {emp.email}
                            </span>
                          </div>
                        </TableCell>
                        {/* <TableCell>
                          <div className="flex flex-wrap gap-1">
                            {emp.missingDocuments.map((doc, idx) => (
                              <Badge
                                key={idx}
                                variant="outline"
                                className="border-red-200 text-red-700"
                              >
                                {doc}
                              </Badge>
                            ))}
                          </div>
                        </TableCell> */}
                        <TableCell>{getStatusBadge(emp.status)}</TableCell>
                        <TableCell className="text-right">
                          {canEdit('hr', 'requiredDocuments') && (
                            <Button
                              size="sm"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleEmployeeClick(emp._id);
                              }}
                              className="bg-medicareLink text-white hover:bg-medicareLink/90"
                            >
                              Manage
                            </Button>
                          )}
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default RequiredDocumentExpiryPage;
