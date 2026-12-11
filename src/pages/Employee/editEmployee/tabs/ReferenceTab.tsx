import React from 'react';
import { EditableField } from '../EditableField';
import { Loader2, Users } from 'lucide-react';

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

interface ReferenceTabProps {
  formData: any;
  onUpdate: (fieldName: string, value: any) => void;
  isFieldSaving: Record<string, boolean>;
}

export default function ReferenceTab({ formData, onUpdate, isFieldSaving }: ReferenceTabProps) {
  const renderReferee = (key: 'referee1' | 'referee2', title: string) => {
    const referee = formData[key] || {};
    return (
      <div className="rounded-md ">
        <h4 className="mb-3 text-base font-semibold text-black">{title}</h4>
        <FormRow label="Name" isSaving={isFieldSaving[`${key}.name`]}>
          <EditableField
            id={`${key}-name`}
            label=""
            value={referee.name || ''}
            onUpdate={(val) => {
              onUpdate(key, { ...referee, name: val });
            }}
            isSaving={isFieldSaving[`${key}.name`] || false}
          />
        </FormRow>
        <FormRow label="Organisation" isSaving={isFieldSaving[`${key}.organisation`]}>
          <EditableField
            id={`${key}-organisation`}
            label=""
            value={referee.organisation || ''}
            onUpdate={(val) => {
              onUpdate(key, { ...referee, organisation: val });
            }}
            isSaving={isFieldSaving[`${key}.organisation`] || false}
          />
        </FormRow>
        <FormRow label="Address" isSaving={isFieldSaving[`${key}.address`]}>
          <EditableField
            id={`${key}-address`}
            label=""
            value={referee.address || ''}
            onUpdate={(val) => {
              onUpdate(key, { ...referee, address: val });
            }}
            isSaving={isFieldSaving[`${key}.address`] || false}
          />
        </FormRow>
        <FormRow label="Relationship" isSaving={isFieldSaving[`${key}.relationship`]}>
          <EditableField
            id={`${key}-relationship`}
            label=""
            value={referee.relationship || ''}
            onUpdate={(val) => {
              onUpdate(key, { ...referee, relationship: val });
            }}
            isSaving={isFieldSaving[`${key}.relationship`] || false}
          />
        </FormRow>
        {referee.relationship?.toLowerCase() === 'other' && (
          <FormRow label="Specify Other Relationship" isSaving={isFieldSaving[`${key}.otherRelationship`]}>
            <EditableField
              id={`${key}-otherRelationship`}
              label=""
              value={referee.otherRelationship || ''}
              onUpdate={(val) => {
                onUpdate(key, { ...referee, otherRelationship: val });
              }}
              isSaving={isFieldSaving[`${key}.otherRelationship`] || false}
            />
          </FormRow>
        )}
        <FormRow label="Email" isSaving={isFieldSaving[`${key}.email`]}>
          <EditableField
            id={`${key}-email`}
            label=""
            value={referee.email || ''}
            type="email"
            onUpdate={(val) => {
              onUpdate(key, { ...referee, email: val });
            }}
            isSaving={isFieldSaving[`${key}.email`] || false}
          />
        </FormRow>
        <FormRow label="Phone" isSaving={isFieldSaving[`${key}.phone`]}>
          <EditableField
            id={`${key}-phone`}
            label=""
            value={referee.phone || ''}
            onUpdate={(val) => {
              onUpdate(key, { ...referee, phone: val });
            }}
            isSaving={isFieldSaving[`${key}.phone`] || false}
          />
        </FormRow>
      </div>
    );
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      <div className="rounded-lg border border-gray-200 bg-white shadow-sm h-fit">
        <SectionHeader icon={Users} title="Reference Details" />
        <div className="grid grid-cols-1 gap-6 p-4 md:grid-cols-2">
          {renderReferee('referee1', 'Reference 1')}
          {renderReferee('referee2', 'Reference 2')}
        </div>
      </div>
    </div>
  );
}
