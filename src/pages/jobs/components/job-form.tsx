import React, { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Loader2, Plus, Trash2 } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import ReactQuill from 'react-quill';
import 'react-quill/dist/quill.snow.css';
import DatePicker from 'react-datepicker';
import 'react-datepicker/dist/react-datepicker.css';
import Select from 'react-select';
import { z } from 'zod';
import axiosInstance from '@/lib/axios';
import { employeeTypeOptionsWith } from '@/lib/employee-type';

export type ListField = 'responsibilities' | 'requirements' | 'benefits';

export interface JobFormValues {
  jobTitle: string;
  type: string;
  salary: string;
  responsibilities: string[];
  requirements: string[];
  benefits: string[];
  hours: string;
  location: string;
  workType: string;
  applicationDeadline: Date | null;
  jobDetail: string;
  designationId: string;
}

export const emptyJobForm: JobFormValues = {
  jobTitle: '',
  type: '',
  salary: '',
  responsibilities: [''],
  requirements: [''],
  benefits: [''],
  hours: '',
  location: '',
  workType: '',
  applicationDeadline: null,
  jobDetail: '',
  designationId: ''
};

const jobSchema = z.object({
  jobTitle: z.string().trim().min(1, 'Job Title is required'),
  applicationDeadline: z.date({
    required_error: 'Application Deadline is required',
    invalid_type_error: 'Application Deadline is required'
  })
});

type FormErrors = Partial<Record<keyof JobFormValues, string>>;

const nonEmpty = (list: string[]) => list.map((s) => s.trim()).filter(Boolean);

const toUtcMidnight = (date: Date | null): string | undefined => {
  if (!date) return undefined;
  return new Date(
    Date.UTC(date.getFullYear(), date.getMonth(), date.getDate())
  ).toISOString();
};

/** Maps a job from the API into form values. */
export const jobToFormValues = (job: any): JobFormValues => {
  const list = (value: unknown) =>
    Array.isArray(value) && value.length ? (value as string[]) : [''];
  return {
    jobTitle: job?.jobTitle || '',
    type: job?.type || '',
    salary: job?.salary || '',
    responsibilities: list(job?.responsibilities),
    requirements: list(job?.requirements),
    benefits: list(job?.benefits),
    hours: job?.hours || '',
    location: job?.location || '',
    workType: job?.workType || '',
    applicationDeadline: job?.applicationDeadline
      ? new Date(job.applicationDeadline)
      : null,
    jobDetail: job?.jobDetail || '',
    designationId: (job?.designationId?._id || job?.designationId || '').toString()
  };
};

/** Builds the API payload in the shape of the job model. */
export const formValuesToPayload = (values: JobFormValues) => ({
  jobTitle: values.jobTitle.trim(),
  type: values.type,
  salary: values.salary,
  responsibilities: nonEmpty(values.responsibilities),
  requirements: nonEmpty(values.requirements),
  benefits: nonEmpty(values.benefits),
  hours: values.hours,
  location: values.location,
  workType: values.workType,
  applicationDeadline: toUtcMidnight(values.applicationDeadline),
  designationId: values.designationId || undefined,
  jobDetail: values.jobDetail
});

interface JobFormProps {
  initialValues?: JobFormValues;
  submitLabel: string;
  submittingLabel: string;
  onSubmit: (values: JobFormValues) => Promise<void>;
}

const LIST_FIELDS: { field: ListField; label: string; placeholder: string }[] = [
  { field: 'responsibilities', label: 'Responsibilities', placeholder: 'Add a responsibility' },
  { field: 'requirements', label: 'Requirements', placeholder: 'Add a requirement' },
  { field: 'benefits', label: 'Benefits', placeholder: 'Add a benefit' }
];

export function JobForm({
  initialValues = emptyJobForm,
  submitLabel,
  submittingLabel,
  onSubmit
}: JobFormProps) {
  const navigate = useNavigate();
  const [formData, setFormData] = useState<JobFormValues>(initialValues);
  const [errors, setErrors] = useState<FormErrors>({});
  const [submitting, setSubmitting] = useState(false);
  const [designations, setDesignations] = useState<any[]>([]);
  const [designationsLoading, setDesignationsLoading] = useState(false);

  useEffect(() => {
    setFormData(initialValues);
  }, [initialValues]);

  useEffect(() => {
    const fetchDesignations = async () => {
      setDesignationsLoading(true);
      try {
        const res = await axiosInstance.get('/designation', {
          params: { limit: 'all' }
        });
        setDesignations(res.data?.data?.result || res.data?.result || []);
      } catch {
        setDesignations([]);
      } finally {
        setDesignationsLoading(false);
      }
    };
    fetchDesignations();
  }, []);

  const designationOptions = designations.map((d: any) => ({
    value: d._id,
    label: d.title
  }));
  const typeOptions = employeeTypeOptionsWith(formData.type);

  const handleChange = <K extends keyof JobFormValues>(
    field: K,
    value: JobFormValues[K]
  ) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
    if (errors[field]) setErrors((prev) => ({ ...prev, [field]: undefined }));
  };

  const updateListItem = (field: ListField, index: number, value: string) => {
    setFormData((prev) => {
      const list = [...prev[field]];
      list[index] = value;
      return { ...prev, [field]: list };
    });
  };

  const addListItem = (field: ListField) => {
    setFormData((prev) => ({ ...prev, [field]: [...prev[field], ''] }));
  };

  const removeListItem = (field: ListField, index: number) => {
    setFormData((prev) => {
      const list = prev[field].filter((_, i) => i !== index);
      return { ...prev, [field]: list.length ? list : [''] };
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const result = jobSchema.safeParse({
      jobTitle: formData.jobTitle,
      applicationDeadline: formData.applicationDeadline ?? undefined
    });
    if (!result.success) {
      const fieldErrors: FormErrors = {};
      result.error.errors.forEach((err) => {
        const key = err.path[0] as keyof JobFormValues;
        if (key) fieldErrors[key] = err.message;
      });
      setErrors(fieldErrors);
      return;
    }
    setErrors({});
    setSubmitting(true);
    try {
      await onSubmit(formData);
    } finally {
      setSubmitting(false);
    }
  };

  const errorClass = (field: keyof JobFormValues) =>
    errors[field] ? 'border-red-500 focus-visible:ring-red-500' : '';

  return (
    <form onSubmit={handleSubmit} className="space-y-6" noValidate>
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <div className="space-y-1">
          <Label htmlFor="jobTitle" className="text-black">
            Job Title <span className="text-red-500">*</span>
          </Label>
          <Input
            id="jobTitle"
            value={formData.jobTitle}
            onChange={(e) => handleChange('jobTitle', e.target.value)}
            className={errorClass('jobTitle')}
          />
          {errors.jobTitle && (
            <p className="text-xs text-red-500">{errors.jobTitle}</p>
          )}
        </div>

        <div className="space-y-1">
          <Label htmlFor="applicationDeadline" className="text-black">
            Application Deadline <span className="text-red-500">*</span>
          </Label>
          <DatePicker
            id="applicationDeadline"
            selected={formData.applicationDeadline}
            onChange={(date: Date | null) =>
              handleChange('applicationDeadline', date)
            }
            dateFormat="dd-MM-yyyy"
            wrapperClassName="w-full"
            calendarClassName="!bg-white !text-black"
            className={`flex h-10 w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-sm text-black ${
              errors.applicationDeadline ? 'border-red-500' : ''
            }`}
            placeholderText="DD-MM-YYYY"
            showMonthDropdown
            showYearDropdown
            dropdownMode="select"
          />
          {errors.applicationDeadline && (
            <p className="text-xs text-red-500">{errors.applicationDeadline}</p>
          )}
        </div>

        <div className="space-y-1">
          <Label htmlFor="type" className="text-black">
            Job Type
          </Label>
          {/* Recruiting from this job sets the employee's status to this type. */}
          <Select
            inputId="type"
            options={typeOptions}
            value={typeOptions.find((opt) => opt.value === formData.type) || null}
            onChange={(selected: any) => handleChange('type', selected?.value || '')}
            placeholder="Select job type..."
            isClearable
            className="react-select-container"
            classNamePrefix="react-select"
          />
        </div>

        <div className="space-y-1">
          <Label htmlFor="designationId" className="text-black">
            Designation
          </Label>
          <Select
            inputId="designationId"
            options={designationOptions}
            value={
              designationOptions.find(
                (opt) => opt.value === formData.designationId
              ) || null
            }
            onChange={(selected: any) =>
              handleChange('designationId', selected?.value || '')
            }
            placeholder="Select designation..."
            isClearable
            isLoading={designationsLoading}
            className="react-select-container"
            classNamePrefix="react-select"
          />
        </div>

        <div className="space-y-1">
          <Label htmlFor="salary" className="text-black">
            Salary
          </Label>
          <Input
            id="salary"
            value={formData.salary}
            onChange={(e) => handleChange('salary', e.target.value)}
            placeholder="e.g. £12.50 per hour"
          />
        </div>

        <div className="space-y-1">
          <Label htmlFor="hours" className="text-black">
            Hours
          </Label>
          <Input
            id="hours"
            value={formData.hours}
            onChange={(e) => handleChange('hours', e.target.value)}
            placeholder="e.g. 37.5 hours per week"
          />
        </div>

        <div className="space-y-1">
          <Label htmlFor="location" className="text-black">
            Location
          </Label>
          <Input
            id="location"
            value={formData.location}
            onChange={(e) => handleChange('location', e.target.value)}
          />
        </div>

        <div className="space-y-1">
          <Label htmlFor="workType" className="text-black">
            Work Type
          </Label>
          <Input
            id="workType"
            value={formData.workType}
            onChange={(e) => handleChange('workType', e.target.value)}
            placeholder="e.g. Remote, Hybrid, On-site"
          />
        </div>
      </div>

      <div className="space-y-1 pb-12">
        <Label htmlFor="jobDetail" className="text-black">
          Job Detail
        </Label>
        <ReactQuill
          theme="snow"
          value={formData.jobDetail}
          onChange={(value) => handleChange('jobDetail', value)}
          style={{ height: '220px' }}
        />
      </div>

      {LIST_FIELDS.map(({ field, label, placeholder }) => (
        <div key={field} className="space-y-2">
          <Label className="text-black">{label}</Label>
          {formData[field].map((item, idx) => (
            <div key={idx} className="flex items-center gap-2">
              <Input
                value={item}
                onChange={(e) => updateListItem(field, idx, e.target.value)}
                placeholder={placeholder}
                className="flex-1"
              />
              <Button
                type="button"
                variant="destructive"
                size="icon"
                onClick={() => removeListItem(field, idx)}
                disabled={formData[field].length === 1}
                title={`Remove ${label.toLowerCase()} item`}
              >
                <Trash2 className="h-4 w-4" />
              </Button>
            </div>
          ))}
          <Button
            type="button"
            size="sm"
            onClick={() => addListItem(field)}
            className="border-none bg-black text-white hover:bg-black/90"
          >
            <Plus className="mr-1 h-3 w-3" /> Add More
          </Button>
        </div>
      ))}

      <div className="flex justify-end gap-2">
        <Button type="button" variant="outline" onClick={() => navigate(-1)}>
          Cancel
        </Button>
        <Button
          type="submit"
          className="border-none bg-medicareLink text-white hover:bg-medicareLink/90"
          disabled={submitting}
        >
          {submitting ? (
            <>
              <Loader2 className="mr-2 h-4 w-4 animate-spin" /> {submittingLabel}
            </>
          ) : (
            submitLabel
          )}
        </Button>
      </div>
    </form>
  );
}
