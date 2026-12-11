import { useEffect, useState } from 'react';
import { ArrowLeft } from 'lucide-react';
import { useNavigate, useParams } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { useToast } from '@/components/ui/use-toast';
import { BlinkingDots } from '@/components/shared/blinking-dots';
import axiosInstance from '@/lib/axios';
import {
  formValuesToPayload,
  JobForm,
  JobFormValues,
  jobToFormValues
} from '../components/job-form';

export default function EditJobPage() {
  const navigate = useNavigate();
  const { toast } = useToast();
  const { id } = useParams<{ id: string }>();
  const [initialValues, setInitialValues] = useState<JobFormValues | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchJob = async () => {
      try {
        const res = await axiosInstance.get(`/jobs/${id}`);
        const job = res.data?.data;
        setInitialValues(job ? jobToFormValues(job) : null);
      } catch {
        toast({
          title: 'Failed to load job',
          className: 'bg-red-500 border-none text-white'
        });
      } finally {
        setLoading(false);
      }
    };
    if (id) fetchJob();
  }, [id]);

  const handleSubmit = async (values: JobFormValues) => {
    try {
      const res = await axiosInstance.patch(
        `/jobs/${id}`,
        formValuesToPayload(values)
      );
      toast({
        title: res.data?.message || 'Job updated successfully',
        className: 'bg-medicareLink border-none text-white'
      });
      navigate('/dashboard/recruitment/jobs');
    } catch (error: any) {
      toast({
        title: error?.response?.data?.message || 'Failed to update job',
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
          <h1 className="text-2xl font-semibold text-black">Edit Job</h1>
          <p className="text-sm text-muted-foreground">
            Update the selected job posting
          </p>
        </div>
      </div>

      <div className="rounded-md bg-white p-6 shadow-2xl">
        {loading ? (
          <div className="flex justify-center py-6">
            <BlinkingDots size="large" color="bg-medicareLink" />
          </div>
        ) : !initialValues ? (
          <div className="flex justify-center py-6 text-black">Job not found.</div>
        ) : (
          <JobForm
            initialValues={initialValues}
            submitLabel="Save Changes"
            submittingLabel="Saving..."
            onSubmit={handleSubmit}
          />
        )}
      </div>
    </div>
  );
}
