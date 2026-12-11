import React from 'react';
import { EditableField } from '../EditableField';
import { Loader2, Briefcase, Plus, Trash2 } from 'lucide-react';
import moment from '@/lib/moment-setup';

const SectionHeader = ({ icon: Icon, title }: { icon: any; title: string }) => (
  <div className="flex items-center gap-2 border-b border-gray-200 bg-gray-50/80 px-4 py-3">
    <Icon className="h-4 w-4 text-medicareLink" />
    <h3 className="text-sm font-bold uppercase tracking-wide text-black">{title}</h3>
  </div>
);

const FormRow = ({ label, children, isSaving }: { label: string; children: React.ReactNode; isSaving?: boolean }) => (
  <div className="group flex flex-col border-b border-gray-100 last:border-0 sm:flex-row">
    <div className="flex items-center justify-between bg-gray-50/30 px-4 py-3 sm:w-1/3 lg:w-2/5 xl:w-1/3">
      <span className="text-sm font-medium text-black">{label}</span>
      {isSaving && <Loader2 className="h-3.5 w-3.5 animate-spin text-medicareLink" />}
    </div>
    <div className="flex items-center bg-white px-4 py-2 sm:w-2/3 lg:w-3/5 xl:w-2/3">
      <div className="w-full">{children}</div>
    </div>
  </div>
);

const yesNoOptions = [
  { value: 'yes', label: 'Yes' },
  { value: 'no', label: 'No' }
];

const employmentTypeOptions = [
  { value: 'Full-Time', label: 'Full-Time' },
  { value: 'Part-Time', label: 'Part-Time' },
  { value: 'Self-Employed', label: 'Self-Employed' },
  { value: 'Casual', label: 'Casual' },
  { value: 'Internship', label: 'Internship' },
  { value: 'Freelance', label: 'Freelance' }
];

interface EmploymentTabProps {
  formData: any;
  onUpdate: (fieldName: string, value: any) => void;
  onNestedUpdate?: (parentField: string, fieldName: string, value: any) => void;
  onSelectChange: (fieldName: string, value: string) => void;
  onCheckboxChange: (fieldName: string, checked: boolean) => void;
  onDateChange: (fieldName: string, dateStr: string) => void;
  isFieldSaving: Record<string, boolean>;
}

export default function EmploymentTab({
  formData,
  onUpdate,
  onSelectChange,
  onCheckboxChange,
  onDateChange,
  isFieldSaving
}: EmploymentTabProps) {
  const currentEmployment = formData.currentEmployment || {};
  const previousEmployments = formData.previousEmployments || [];

  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      <div className="rounded-lg border border-gray-200 bg-white shadow-sm h-fit">
        <SectionHeader icon={Briefcase} title="Employment Status" />
        <div className="flex flex-col">
          <FormRow label="Currently employed?" isSaving={isFieldSaving['isEmployed']}>
            <EditableField
              id="isEmployed"
              label=""
              value={formData.isEmployed || ''}
              type="select"
              options={yesNoOptions}
              onUpdate={(val) => onUpdate('isEmployed', val)}
              isSaving={isFieldSaving['isEmployed']}
            />
          </FormRow>
        </div>
      </div>

      {formData.isEmployed === 'yes' && (
        <div className="rounded-lg border border-gray-200 bg-white shadow-sm h-fit">
          <SectionHeader icon={Briefcase} title="Current Employment" />
          <div className="flex flex-col">
            <FormRow label="Employer Name" isSaving={isFieldSaving['currentEmployment.employer']}>
              <EditableField
                id="current-employer"
                label=""
                value={currentEmployment.employer || ''}
                onUpdate={(val) => onUpdate('currentEmployment', { ...currentEmployment, employer: val })}
                isSaving={isFieldSaving['currentEmployment.employer'] || false}
              />
            </FormRow>
            <FormRow label="Job Title" isSaving={isFieldSaving['currentEmployment.jobTitle']}>
              <EditableField
                id="current-jobTitle"
                label=""
                value={currentEmployment.jobTitle || ''}
                onUpdate={(val) => onUpdate('currentEmployment', { ...currentEmployment, jobTitle: val })}
                isSaving={isFieldSaving['currentEmployment.jobTitle'] || false}
              />
            </FormRow>
            <FormRow label="Start Date" isSaving={isFieldSaving['currentEmployment.startDate']}>
              <EditableField
                id="current-startDate"
                label=""
                value={currentEmployment.startDate ? moment(currentEmployment.startDate).format('YYYY-MM-DD') : ''}
                type="date"
                onUpdate={(val) => onUpdate('currentEmployment', { ...currentEmployment, startDate: val ? new Date(val).toISOString() : '' })}
                isSaving={isFieldSaving['currentEmployment.startDate'] || false}
              />
            </FormRow>
            <FormRow label="Employment Type" isSaving={isFieldSaving['currentEmployment.employmentType']}>
              <EditableField
                id="current-employmentType"
                label=""
                value={currentEmployment.employmentType || ''}
                type="select"
                options={employmentTypeOptions}
                onUpdate={(val) => onUpdate('currentEmployment', { ...currentEmployment, employmentType: val })}
                isSaving={isFieldSaving['currentEmployment.employmentType'] || false}
              />
            </FormRow>
            <FormRow label="Main Responsibilities" isSaving={isFieldSaving['currentEmployment.responsibilities']}>
              <EditableField
                id="current-responsibilities"
                label=""
                type="textarea"
                rows={3}
                value={currentEmployment.responsibilities || ''}
                onUpdate={(val) => onUpdate('currentEmployment', { ...currentEmployment, responsibilities: val })}
                isSaving={isFieldSaving['currentEmployment.responsibilities'] || false}
              />
            </FormRow>
          </div>
        </div>
      )}

      <div className="rounded-lg border border-gray-200 bg-white shadow-sm h-fit">
        <SectionHeader icon={Briefcase} title="Previous Employment" />
        <div className="flex flex-col p-4">
          <FormRow label="Previous employment?" isSaving={isFieldSaving['hasPreviousEmployment']}>
            <EditableField
              id="hasPreviousEmployment"
              label=""
              value={formData.hasPreviousEmployment || ''}
              type="select"
              options={yesNoOptions}
              onUpdate={(val) => onUpdate('hasPreviousEmployment', val)}
              isSaving={isFieldSaving['hasPreviousEmployment']}
            />
          </FormRow>
        </div>
      </div>

      {formData.hasPreviousEmployment === 'yes' && (
        <div className="rounded-lg border border-gray-200 bg-white shadow-sm h-fit">
          <SectionHeader icon={Briefcase} title="Previous Jobs" />
          <div className="p-4">
            {previousEmployments.map((job: any, index: number) => (
              <div key={index} className="mb-4 rounded-md border border-gray-200 bg-gray-50 p-4">
                <div className="mb-3 flex items-center justify-between">
                  <h4 className="font-semibold text-black">Previous Job {index + 1}</h4>
                  <button
                    type="button"
                    onClick={() => {
                      const updated = previousEmployments.filter((_: any, i: number) => i !== index);
                      onUpdate('previousEmployments', updated);
                    }}
                    className="rounded-md bg-red-500 p-1.5 text-white hover:bg-red-600"
                    title="Remove"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                  <FormRow label="Employer" isSaving={isFieldSaving[`previousEmployments.${index}.employer`]}>
                    <EditableField
                      id={`prev-${index}-employer`}
                      label=""
                      value={job.employer || ''}
                      onUpdate={(val) => {
                        const updated = [...previousEmployments];
                        updated[index] = { ...job, employer: val };
                        onUpdate('previousEmployments', updated);
                      }}
                      isSaving={isFieldSaving[`previousEmployments.${index}.employer`] || false}
                    />
                  </FormRow>
                  <FormRow label="Job Title" isSaving={isFieldSaving[`previousEmployments.${index}.jobTitle`]}>
                    <EditableField
                      id={`prev-${index}-jobTitle`}
                      label=""
                      value={job.jobTitle || ''}
                      onUpdate={(val) => {
                        const updated = [...previousEmployments];
                        updated[index] = { ...job, jobTitle: val };
                        onUpdate('previousEmployments', updated);
                      }}
                      isSaving={isFieldSaving[`previousEmployments.${index}.jobTitle`] || false}
                    />
                  </FormRow>
                  <FormRow label="Start Date" isSaving={isFieldSaving[`previousEmployments.${index}.startDate`]}>
                    <EditableField
                      id={`prev-${index}-start`}
                      label=""
                      value={job.startDate ? moment(job.startDate).format('YYYY-MM-DD') : ''}
                      type="date"
                      onUpdate={(val) => {
                        const updated = [...previousEmployments];
                        updated[index] = { ...job, startDate: val ? new Date(val).toISOString() : '' };
                        onUpdate('previousEmployments', updated);
                      }}
                      isSaving={isFieldSaving[`previousEmployments.${index}.startDate`] || false}
                    />
                  </FormRow>
                  <FormRow label="End Date" isSaving={isFieldSaving[`previousEmployments.${index}.endDate`]}>
                    <EditableField
                      id={`prev-${index}-end`}
                      label=""
                      value={job.endDate ? moment(job.endDate).format('YYYY-MM-DD') : ''}
                      type="date"
                      onUpdate={(val) => {
                        const updated = [...previousEmployments];
                        updated[index] = { ...job, endDate: val ? new Date(val).toISOString() : '' };
                        onUpdate('previousEmployments', updated);
                      }}
                      isSaving={isFieldSaving[`previousEmployments.${index}.endDate`] || false}
                    />
                  </FormRow>
                  <FormRow label="Reason for Leaving" isSaving={isFieldSaving[`previousEmployments.${index}.reasonForLeaving`]}>
                    <EditableField
                      id={`prev-${index}-reason`}
                      label=""
                      value={job.reasonForLeaving || ''}
                      onUpdate={(val) => {
                        const updated = [...previousEmployments];
                        updated[index] = { ...job, reasonForLeaving: val };
                        onUpdate('previousEmployments', updated);
                      }}
                      isSaving={isFieldSaving[`previousEmployments.${index}.reasonForLeaving`] || false}
                    />
                  </FormRow>
                </div>
              </div>
            ))}

            <button
              type="button"
              onClick={() => {
                const updated = [
                  ...(previousEmployments || []),
                  { employer: '', jobTitle: '', startDate: '', endDate: '', reasonForLeaving: '', responsibilities: '', contactPermission: '' }
                ];
                onUpdate('previousEmployments', updated);
              }}
              className="inline-flex items-center rounded-md bg-medicareLink px-3 py-2 text-sm font-medium text-white hover:bg-medicareLink/90"
            >
              <Plus size={16} className="mr-1" /> Add Previous Job
            </button>
          </div>
        </div>
      )}

      {formData.hasPreviousEmployment === 'yes' && (
        <div className="rounded-lg border border-gray-200 bg-white shadow-sm h-fit">
          <SectionHeader icon={Briefcase} title="Employment Gaps" />
          <div className="flex flex-col">
            <FormRow label="Gaps in employment history?" isSaving={isFieldSaving['hasEmploymentGaps']}>
              <EditableField
                id="hasEmploymentGaps"
                label=""
                value={formData.hasEmploymentGaps || ''}
                type="select"
                options={yesNoOptions}
                onUpdate={(val) => onUpdate('hasEmploymentGaps', val)}
                isSaving={isFieldSaving['hasEmploymentGaps']}
              />
            </FormRow>
            {formData.hasEmploymentGaps === 'yes' && (
              <FormRow label="Gaps Details" isSaving={isFieldSaving['employmentGapsExplanation']}>
                <EditableField
                  id="employmentGapsExplanation"
                  label=""
                  type="textarea"
                  rows={3}
                  value={formData.employmentGapsExplanation || ''}
                  onUpdate={(val) => onUpdate('employmentGapsExplanation', val)}
                  isSaving={isFieldSaving['employmentGapsExplanation']}
                />
              </FormRow>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
