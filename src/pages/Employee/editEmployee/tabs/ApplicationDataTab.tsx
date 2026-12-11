import React from 'react';
import { EditableField } from '../EditableField';
import { Loader2, FileText } from 'lucide-react';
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

interface ApplicationDataTabProps {
  formData: any;
  onUpdate: (fieldName: string, value: any) => void;
  onDateChange: (fieldName: string, dateStr: string) => void;
  onSelectChange: (fieldName: string, value: string) => void;
  onCheckboxChange: (fieldName: string, checked: boolean) => void;
  isFieldSaving: Record<string, boolean>;
}

const sourceOptions = [
  { value: 'website', label: 'Company Website' },
  { value: 'referral', label: 'Referral' },
  { value: 'linkedin', label: 'LinkedIn' },
  { value: 'indeed', label: 'Indeed' },
  { value: 'other', label: 'Other' }
];

const yesNoOptions = [
  { value: 'true', label: 'Yes' },
  { value: 'false', label: 'No' }
];

export default function ApplicationDataTab({
  formData,
  onUpdate,
  onDateChange,
  onSelectChange,
  onCheckboxChange,
  isFieldSaving
}: ApplicationDataTabProps) {
  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        <div className="rounded-lg border border-gray-200 bg-white shadow-sm h-fit">
          <SectionHeader icon={FileText} title="Application Details" />
          <div className="flex flex-col">
            <FormRow label="Available From Date" isSaving={isFieldSaving['availableFromDate']}>
              <EditableField
                id="availableFromDate"
                label=""
                value={formData.availableFromDate ? moment(formData.availableFromDate).format('YYYY-MM-DD') : ''}
                type="date"
                onUpdate={(value) => onDateChange('availableFromDate', value)}
                isSaving={isFieldSaving['availableFromDate']}
              />
            </FormRow>

            <FormRow label="How did you hear about us?" isSaving={isFieldSaving['source']}>
              <EditableField
                id="source"
                label=""
                value={formData.source || ''}
                type="select"
                options={sourceOptions}
                onUpdate={(value) => onSelectChange('source', value)}
                isSaving={isFieldSaving['source']}
              />
            </FormRow>

            {formData.source === 'referral' && (
              <FormRow label="Referral Employee" isSaving={isFieldSaving['referralEmployee']}>
                <EditableField
                  id="referralEmployee"
                  label=""
                  value={formData.referralEmployee || ''}
                  onUpdate={(val) => onUpdate('referralEmployee', val)}
                  isSaving={isFieldSaving['referralEmployee']}
                />
              </FormRow>
            )}

            <FormRow label="Is Student?" isSaving={isFieldSaving['isStudent']}>
              <EditableField
                id="isStudent"
                label=""
                type="select"
                options={yesNoOptions}
                value={formData.isStudent ? 'true' : 'false'}
                onUpdate={(value) => onCheckboxChange('isStudent', value === 'true')}
                isSaving={isFieldSaving['isStudent']}
              />
            </FormRow>

            <FormRow label="Under State Pension Age?" isSaving={isFieldSaving['isUnderStatePensionAge']}>
              <EditableField
                id="isUnderStatePensionAge"
                label=""
                type="select"
                options={yesNoOptions}
                value={formData.isUnderStatePensionAge ? 'true' : 'false'}
                onUpdate={(value) => onCheckboxChange('isUnderStatePensionAge', value === 'true')}
                isSaving={isFieldSaving['isUnderStatePensionAge']}
              />
            </FormRow>
          </div>
        </div>

        <div className="rounded-lg border border-gray-200 bg-white shadow-sm h-fit">
          <SectionHeader icon={FileText} title="Eligibility" />
          <div className="flex flex-col">
            <FormRow label="Aged 18 or over?" isSaving={isFieldSaving['isOver18']}>
              <EditableField
                id="isOver18"
                label=""
                type="select"
                options={yesNoOptions}
                value={formData.isOver18 ? 'true' : 'false'}
                onUpdate={(value) => onCheckboxChange('isOver18', value === 'true')}
                isSaving={isFieldSaving['isOver18']}
              />
            </FormRow>

            <FormRow label="Subject to Immigration Control?" isSaving={isFieldSaving['isSubjectToImmigrationControl']}>
              <EditableField
                id="isSubjectToImmigrationControl"
                label=""
                type="select"
                options={yesNoOptions}
                value={formData.isSubjectToImmigrationControl ? 'true' : 'false'}
                onUpdate={(value) => onCheckboxChange('isSubjectToImmigrationControl', value === 'true')}
                isSaving={isFieldSaving['isSubjectToImmigrationControl']}
              />
            </FormRow>

            <FormRow label="Free to remain & work in UK?" isSaving={isFieldSaving['canWorkInUK']}>
              <EditableField
                id="canWorkInUK"
                label=""
                type="select"
                options={yesNoOptions}
                value={formData.canWorkInUK ? 'true' : 'false'}
                onUpdate={(value) => onCheckboxChange('canWorkInUK', value === 'true')}
                isSaving={isFieldSaving['canWorkInUK']}
              />
            </FormRow>
          </div>
        </div>
      </div>

      {/* Weekly Availability */}
      <div className="rounded-lg border border-gray-200 bg-white shadow-sm h-fit">
        <SectionHeader icon={FileText} title="Weekly Availability" />
        <div className="grid grid-cols-2 gap-2 p-4 sm:grid-cols-3 md:grid-cols-4">
          {['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'].map((day) => (
            <div key={day} className="flex items-center gap-2">
              <label className="text-sm">{day}</label>
              <input
                type="checkbox"
                checked={formData.availability?.[day.toLowerCase()] || false}
                onChange={(e) => {
                  const newAvailability = { ...formData.availability, [day.toLowerCase()]: e.target.checked };
                  onUpdate('availability', newAvailability);
                }}
                className="h-4 w-4 rounded border-gray-300 text-indigo-600 focus:ring-indigo-500"
              />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
