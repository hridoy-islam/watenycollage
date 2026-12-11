import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { MoveLeft } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useToast } from '@/components/ui/use-toast';
import axiosInstance from '@/lib/axios';
import { StepIndicator } from './steps/step-indicator';
import { PersonalDetailsStep } from './steps/personal-details-step';
import { ApplicationDetailsStep } from './steps/application-details-step';
import { EmploymentStep } from './steps/employment-step';
import { ReviewStep } from './steps/review-step';

const employeeFormSteps = [
  { id: 1, label: 'Personal Details' },
  { id: 2, label: 'Employee Details' },
  { id: 3, label: 'Employment' },
  { id: 4, label: 'Consent & Permissions' }
];

/** Top level fields the steps store as dates. */
const DATE_FIELDS = ['dateOfBirth', 'availableFromDate'];

// Only the date part is kept, as UTC midnight, so no timezone can move it.
const serializeDateToUTC = (value: any) => {
  if (!value) return value;
  const date = new Date(value);
  if (isNaN(date.getTime())) return value;
  return new Date(
    Date.UTC(date.getFullYear(), date.getMonth(), date.getDate())
  ).toISOString();
};

/**
 * Adds an employee by hand.
 *
 * A four step form built from the career application's Personal Details,
 * Application Details, Employment and Consent steps, so a manually added
 * employee holds the same record a recruited one does. Each step validates
 * itself and merges into local state; the whole record goes to the API on the
 * last step.
 */
export default function CreateEmployee() {
  const navigate = useNavigate();
  const { toast } = useToast();

  const [currentStep, setCurrentStep] = useState(1);
  const [completedSteps, setCompletedSteps] = useState<number[]>([]);
  const [formData, setFormData] = useState<Record<string, any>>({});
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  }, [currentStep]);

  // Going back from the first step leaves the form.
  const goToStep = (step: number) => {
    if (step < 1) {
      navigate(-1);
      return;
    }
    setCurrentStep(step);
  };

  const saveStep = (step: number) => (data: any) => {
    setFormData((prev) => ({ ...prev, ...data }));
    setCompletedSteps((prev) => (prev.includes(step) ? prev : [...prev, step]));
    setCurrentStep(step + 1);
  };

  const handleSubmit = async (consentData: any) => {
    const data = { ...formData, ...consentData };

    const payload: Record<string, any> = {
      ...data,
      email: String(data.email ?? '').trim().toLowerCase(),
      name: [data.title, data.firstName, data.initial, data.lastName]
        .filter(Boolean)
        .join(' '),
      role: 'employee',
      authorized: true,
      isValided: true,
      isCompleted: true
    };

    DATE_FIELDS.forEach((field) => {
      if (payload[field]) payload[field] = serializeDateToUTC(payload[field]);
    });

    setSubmitting(true);
    try {
      await axiosInstance.post('/auth/signup', payload);
      toast({
        title: 'Employee Created Successfully',
        className: 'bg-medicareLink border-none text-white'
      });
      navigate('/dashboard/hr/employee');
    } catch (error: any) {
      console.error('Submission error:', error);
      toast({
        title: 'Submission Failed',
        description:
          error?.response?.data?.message ||
          'There was an error creating the employee.',
        variant: 'destructive'
      });
    } finally {
      setSubmitting(false);
    }
  };

  const renderStep = () => {
    switch (currentStep) {
      case 1:
        return (
          <PersonalDetailsStep
            defaultValues={formData}
            onSaveAndContinue={saveStep(1)}
            setCurrentStep={goToStep}
          />
        );
      case 2:
        return (
          <ApplicationDetailsStep
            defaultValues={formData}
            onSaveAndContinue={saveStep(2)}
            setCurrentStep={goToStep}
          />
        );
      case 3:
        return (
          <EmploymentStep
            defaultValues={formData}
            onSaveAndContinue={saveStep(3)}
            setCurrentStep={goToStep}
          />
        );
      case 4:
        return (
          <ReviewStep
            defaultValues={formData}
            formData={formData}
            onSaveAndContinue={handleSubmit}
            setCurrentStep={goToStep}
            submitting={submitting}
          />
        );
      default:
        return null;
    }
  };

  return (
    <div className="mx-auto rounded-md border border-gray-300 bg-white p-4 shadow-sm">
      <div className="mb-6 flex items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">Create Employee</h1>
          <p className="text-sm text-black">
            Step {currentStep} of {employeeFormSteps.length}
          </p>
        </div>
        <Button
          variant="outline"
          className="border-none bg-medicareLink text-white hover:bg-medicareLink/90"
          onClick={() => navigate(-1)}
          disabled={submitting}
        >
          <MoveLeft className="mr-2 h-4 w-4" />
          Back
        </Button>
      </div>

      <StepIndicator
        steps={employeeFormSteps}
        currentStep={currentStep}
        completedSteps={completedSteps}
        onStepClick={setCurrentStep}
      />

      {renderStep()}
    </div>
  );
}
