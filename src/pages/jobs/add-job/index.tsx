import { ArrowLeft } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { useToast } from '@/components/ui/use-toast';
import axiosInstance from '@/lib/axios';
import { formValuesToPayload, JobForm, JobFormValues } from '../components/job-form';

export default function AddJobPage() {
  const navigate = useNavigate();
  const { toast } = useToast();

  const handleSubmit = async (values: JobFormValues) => {
    try {
      const res = await axiosInstance.post('/jobs', formValuesToPayload(values));
      toast({
        title: res.data?.message || 'Job created successfully',
        className: 'bg-medicareLink border-none text-white'
      });
      navigate('/dashboard/recruitment/jobs');
    } catch (error: any) {
      toast({
        title: error?.response?.data?.message || 'Failed to create job',
        className: 'bg-red-500 border-none text-white'
      });
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-4">
        <Button
          size="sm"
          onClick={() => navigate(-1)}
          className="border-none bg-medicareLink text-white hover:bg-medicareLink/90"
        >
          <ArrowLeft className="mr-2 h-4 w-4" />
          Back
        </Button>
        <div>
          <h1 className="text-2xl font-semibold text-black">Add Job</h1>
          <p className="text-sm text-muted-foreground">Create a new job posting</p>
        </div>
      </div>

      <div className="rounded-md bg-white p-6 shadow-2xl">
        <JobForm
          submitLabel="Create Job"
          submittingLabel="Creating..."
          onSubmit={handleSubmit}
        />
      </div>
    </div>
  );
}
