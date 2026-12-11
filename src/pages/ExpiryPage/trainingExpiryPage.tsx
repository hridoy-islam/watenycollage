import { useState, useEffect } from 'react';
import {
  ArrowLeft,
  GraduationCap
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
import moment from '@/lib/moment-setup';
import { useEmployeeAccess } from '@/routes/hooks/use-employee-access';

// --- Interfaces ---

interface TrainingComplianceRow {
  _id: string; // The EmployeeTraining document ID
  employeeId: {
    _id: string;
    firstName: string;
    lastName: string;
    email: string;
    avatar?: string;
  };
  trainingId: {
    _id: string;
    name: string;
  };
  assignedDate: string;
  expireDate: string;
  status?: string; // 'expiring' comes from backend, or we calc
}

const TrainingExpiryPage = () => {
  const navigate = useNavigate();
  const { canEdit } = useEmployeeAccess();
  const [loading, setLoading] = useState(true);
  const [records, setRecords] = useState<TrainingComplianceRow[]>([]);

  // --- 1. Fetch Training Status ---
  const fetchTrainingStatus = async () => {
    
    
    setLoading(true);
    try {
      const response = await axiosInstance.get(
        `/schedule-status/training`
      );

      // The backend returns a list of EmployeeTraining documents that are non-compliant
      // populated with employeeId and trainingId
      setRecords(response.data.data || []);
    } catch (error) {
      console.error('Failed to fetch Training list:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchTrainingStatus();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // --- 2. Helpers ---
  
  const getStatusBadge = (expiryDate: string) => {
    const now = moment().startOf('day');
    const target = moment(expiryDate).startOf('day');
    
    // If expired
    if (now.isAfter(target)) {
      return <Badge className="bg-red-600 text-white hover:bg-red-700">Expired</Badge>;
    } 
    // If expiring soon (future date but returned by backend as 'bad')
    return <Badge className="bg-amber-500 text-white hover:bg-amber-600">Expiring Soon</Badge>;
  };

  const formatDate = (dateString: string | null) => {
    if (!dateString) return 'N/A';
    return moment(dateString).format('DD MMM YYYY');
  };

  // --- 3. Handlers ---

  const handleNavigateToEmployee = (employeeId: string) => {
    // Navigate to employee profile with the 'training' tab active
    navigate(`/dashboard/hr/employee/${employeeId}`, {
      state: { activeTab: 'training' }
    });
  };

  return (
    <div className="">
      <div className="space-y-3">
        {/* Header */}
        <div className="space-y-3 rounded-xl border border-gray-200 bg-white p-4 shadow-lg">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-3">
              <div className="rounded-lg bg-rose-100 p-2">
                <GraduationCap className="h-6 w-6 text-rose-700" />
              </div>
              <div>
                <h1 className="text-2xl font-bold text-black">
                  Training Compliance
                </h1>
              </div>
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={() => navigate(-1)}
              className="bg-medicareLink hover:bg-medicareLink/90 flex items-center space-x-2 border-none text-white"
            >
              <ArrowLeft className="h-4 w-4" />
              <span>Back</span>
            </Button>
          </div>

        
         

          {/* Data Table */}
          {loading ? (
            <div className="flex justify-center py-12">
              <BlinkingDots size="large" color="bg-medicareLink" />
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow className="">
                    <TableHead>Employee</TableHead>
                    <TableHead>Training Module</TableHead>
                    <TableHead>Expiry Date</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Action</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {records.length === 0 ? (
                    <TableRow>
                      <TableCell
                        colSpan={5}
                        className="py-8 text-center text-black"
                      >
                        All employee trainings are compliant.
                      </TableCell>
                    </TableRow>
                  ) : (
                    records.map((record) => (
                      <TableRow
                        key={record._id}
                        className="cursor-pointer transition-colors hover:bg-gray-50"
                        onClick={() => handleNavigateToEmployee(record.employeeId._id)}
                      >
                        <TableCell>
                          <div className="flex flex-col">
                            <span className="font-medium text-black">
                              {record.employeeId.firstName} {record.employeeId.lastName}
                            </span>
                            <span className="text-sm text-black">
                              {record.employeeId.email}
                            </span>
                          </div>
                        </TableCell>
                        <TableCell>
                          <span className="font-medium text-black">
                            {record.trainingId?.name || 'Unknown Training'}
                          </span>
                        </TableCell>
                        <TableCell className="font-medium text-black">
                           {formatDate(record.expireDate)}
                        </TableCell>
                        <TableCell>
                          {getStatusBadge(record.expireDate)}
                        </TableCell>
                        <TableCell className="text-right">
                          {canEdit('hr', 'training') && (
                            <Button
                              size="sm"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleNavigateToEmployee(record.employeeId._id);
                              }}
                              className="bg-medicareLink hover:bg-medicareLink/90 text-white"
                            >
                              Update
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

export default TrainingExpiryPage;
