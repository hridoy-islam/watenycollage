import React from 'react';
import { EditableField } from '../EditableField';
import { Loader2, HeartHandshake } from 'lucide-react';
import { emergencyContactRelationships } from '@/types';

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

interface EmergencyContactTabProps {
  formData: any;
  onUpdate: (fieldName: string, value: any) => void;
  onSelectChange: (fieldName: string, value: string) => void;
  isFieldSaving: Record<string, boolean>;
}

const relationshipOptions = emergencyContactRelationships.map((r) => ({ value: r, label: r }));

export default function EmergencyContactTab({
  formData,
  onUpdate,
  onSelectChange,
  isFieldSaving
}: EmergencyContactTabProps) {
  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      <div className="rounded-lg border border-gray-200 bg-white shadow-sm h-fit">
        <SectionHeader icon={HeartHandshake} title="Emergency Contact" />
        <div className="flex flex-col">
          <FormRow label="Full Name" isSaving={isFieldSaving['emergencyFullName']}>
            <EditableField
              id="emergencyFullName"
              label=""
              value={formData.emergencyFullName || ''}
              onUpdate={(val) => onUpdate('emergencyFullName', val)}
              isSaving={isFieldSaving['emergencyFullName']}
            />
          </FormRow>
          <FormRow label="Relationship" isSaving={isFieldSaving['emergencyRelationship']}>
            <EditableField
              id="emergencyRelationship"
              label=""
              value={formData.emergencyRelationship || ''}
              type="select"
              options={relationshipOptions}
              onUpdate={(val) => onSelectChange('emergencyRelationship', val)}
              isSaving={isFieldSaving['emergencyRelationship']}
            />
          </FormRow>
          <FormRow label="Contact Number" isSaving={isFieldSaving['emergencyContactNumber']}>
            <EditableField
              id="emergencyContactNumber"
              label=""
              value={formData.emergencyContactNumber || ''}
              onUpdate={(val) => onUpdate('emergencyContactNumber', val)}
              isSaving={isFieldSaving['emergencyContactNumber']}
            />
          </FormRow>
          <FormRow label="Email" isSaving={isFieldSaving['emergencyEmail']}>
            <EditableField
              id="emergencyEmail"
              label=""
              value={formData.emergencyEmail || ''}
              type="email"
              onUpdate={(val) => onUpdate('emergencyEmail', val)}
              isSaving={isFieldSaving['emergencyEmail']}
            />
          </FormRow>
          <FormRow label="Address" isSaving={isFieldSaving['emergencyAddress']}>
            <EditableField
              id="emergencyAddress"
              label=""
              value={formData.emergencyAddress || ''}
              type="textarea"
              rows={2}
              onUpdate={(val) => onUpdate('emergencyAddress', val)}
              isSaving={isFieldSaving['emergencyAddress']}
            />
          </FormRow>
        </div>
      </div>
    </div>
  );
}
