import { useEffect, useState } from 'react';
import { Plus, Pen, MoveLeft, Eye } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import { Badge } from '@/components/ui/badge';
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
import { DataTablePagination } from '@/components/shared/data-table-pagination';
import moment from 'moment';
import { useNavigate } from 'react-router-dom';
import { DATE_FORMAT } from '@/lib/date-utils';

export default function JobPage() {
  const [jobs, setJobs] = useState<any>([]);
  const [initialLoading, setInitialLoading] = useState(true);
  const { toast } = useToast();
  const [searchTerm, setSearchTerm] = useState('');

  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [entriesPerPage, setEntriesPerPage] = useState(100);

  const fetchData = async (page, entriesPerPage, searchTerm = '') => {
    try {
      if (initialLoading) setInitialLoading(true);
      const response = await axiosInstance.get(`/jobs`, {
        params: {
          page,
          limit: entriesPerPage,
          ...(searchTerm ? { searchTerm } : {})
        }
      });
      setJobs(response.data.data.result);
      setTotalPages(response.data.data.meta.totalPage);
    } catch (error) {
      console.error('Error fetching institutions:', error);
    } finally {
      setInitialLoading(false); // Disable initial loading after the first fetch
    }
  };

  const handleSearch = () => {
    fetchData(currentPage, entriesPerPage, searchTerm);
  };

  const handleStatusChange = async (id, status) => {
    try {
      const updatedStatus = status ? '1' : '0';
      await axiosInstance.patch(`/jobs/${id}`, { status: updatedStatus });
      toast({
        title: 'Record updated successfully',
        className: 'bg-medicareLink border-none text-white'
      });
      fetchData(currentPage, entriesPerPage);
    } catch (error) {
      console.error('Error updating status:', error);
    }
  };


  useEffect(() => {
    fetchData(currentPage, entriesPerPage); // Refresh data
  }, [currentPage, entriesPerPage]);

  const navigate = useNavigate();
  const handleApply = (jobId: string) => {
    navigate(`/dashboard/recruitment/job-application/${jobId}`);
  };

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text).then(
      () => {
        toast({
          title: 'URL copied to clipboard',
          className: 'bg-medicareLink border-none text-white'
        });
      },
      (err) => {
        console.error('Could not copy text: ', err);
        toast({
          title: 'Failed to copy URL',
          className: 'bg-red-500 border-none text-white'
        });
      }
    );
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <div className="flex flex-row items-center gap-4 ">
          <h1 className="text-2xl font-semibold">All jobs</h1>
          <div className="flex items-center space-x-4">
            <Input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search by job Name"
              className="max-w-[400px]"
            />
            <Button
              onClick={handleSearch}
              className="min-w-[100px] border-none bg-medicareLink text-white hover:bg-medicareLink/90"
            >
              Search
            </Button>
          </div>
        </div>
        <div className="flex flex-row items-center gap-4">
          <Button
            className="border-none bg-medicareLink text-white hover:bg-medicareLink/90"
            onClick={() => navigate(-1)}
          >
            <MoveLeft className="mr-2 h-4 w-4" />
            Back
          </Button>
          <Button
            className="border-none bg-medicareLink text-white hover:bg-medicareLink/90"
            onClick={() => navigate('/dashboard/recruitment/jobs/add')}
          >
            <Plus className="mr-2 h-4 w-4" />
            New job
          </Button>
        </div>
      </div>

      <div className="rounded-md bg-white p-4 shadow-2xl">
        {initialLoading ? (
          <div className="flex justify-center py-6">
            <BlinkingDots size="large" color="bg-medicareLink" />
          </div>
        ) : jobs.length === 0 ? (
          <div className="flex justify-center py-6 text-black">
            No records found.
          </div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Job Title</TableHead>
                <TableHead>Application Deadline</TableHead>
                <TableHead>View Applicant</TableHead>
                <TableHead className="w-32 text-center">Status</TableHead>
                <TableHead className="w-32 text-center">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {jobs.map((job) => (
                <TableRow key={job._id}>
                  <TableCell>
                    <div className="flex items-center justify-start gap-4">
                      <span>{job.jobTitle}</span>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="border-none bg-blue-100 text-blue-600 hover:bg-blue-200"
                        onClick={() =>
                          copyToClipboard(
                            `${window.location.origin}/jobs/apply/${job._id}`
                          )
                        }
                        title="Copy application link"
                      >
                        <svg
                          xmlns="http://www.w3.org/2000/svg"
                          width="16"
                          height="16"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="2"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        >
                          <rect
                            x="9"
                            y="9"
                            width="13"
                            height="13"
                            rx="2"
                            ry="2"
                          ></rect>
                          <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"></path>
                        </svg>
                      </Button>
                    </div>
                  </TableCell>
                  <TableCell>
                    {moment(job.applicationDeadline).format(DATE_FORMAT)}
                  </TableCell>
                  <TableCell>
                    <Button
                      variant="ghost"
                      className="w-[100px] border-none bg-medicareLink text-white hover:bg-medicareLink/90"
                      size="icon"
                      onClick={() => navigate(`/dashboard/recruitment/jobs/${job._id}`)}
                    >
                      View{' '}
                    </Button>
                  </TableCell>
                  <TableCell className="text-center">
                    <div className="flex items-center justify-center gap-2">
                      <Switch
                        checked={job.status == 1}
                        onCheckedChange={(checked) =>
                          handleStatusChange(job._id, checked)
                        }
                      />
                      {job.status == 1 ? (
                        <Badge className="bg-green-500 text-white hover:bg-green-500">
                          Active
                        </Badge>
                      ) : (
                        <Badge className="bg-red-500 text-white hover:bg-red-500">
                          Inactive
                        </Badge>
                      )}
                    </div>
                  </TableCell>
                  <TableCell className="flex flex-row items-center justify-center gap-4 text-center">
                    <Button
                      variant="ghost"
                      className="border-none bg-medicareLink text-white hover:bg-medicareLink/90"
                      size="icon"
                      onClick={() => handleApply(job._id)}
                    >
                      <Eye className="h-4 w-4" />
                    </Button>
                    <Button
                      variant="ghost"
                      className="border border-solid border-black bg-black text-white hover:bg-black/90 hover:text-white"
                      size="icon"
                      onClick={() =>
                        navigate(`/dashboard/recruitment/jobs/edit/${job._id}`)
                      }
                    >
                      <Pen className="h-4 w-4" />
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}

{totalPages > 1 && (
  <div className='mt-5'>
    <DataTablePagination
      pageSize={entriesPerPage}
      setPageSize={setEntriesPerPage}
      currentPage={currentPage}
      totalPages={totalPages}
      onPageChange={setCurrentPage}
    />
  </div>
)}

      </div>
    </div>
  );
}
