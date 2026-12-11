import React from 'react';
import { EditableField } from '../EditableField';
import { Loader2, FileCheck, ShieldCheck } from 'lucide-react';

// --- Layout Components ---

const SectionHeader = ({ icon: Icon, title }: { icon: any; title: string }) => (
  <div className="flex items-center gap-2 border-b border-gray-200 bg-gray-50/80 px-4 py-3">
    <Icon className="h-4 w-4 text-medicareLink" />
    <h3 className="text-sm font-bold uppercase tracking-wide text-black">
      {title}
    </h3>
  </div>
);

interface FormRowProps {
  label: string;
  children: React.ReactNode;
  className?: string;
  required?: boolean;
  isSaving?: boolean;
}

const FormRow = ({
  label,
  children,
  className = '',
  required,
  isSaving
}: FormRowProps) => (
  <div
    className={`group flex flex-col border-b border-gray-100 last:border-0 sm:flex-row ${className}`}
  >
    {/* Label Column */}
    <div className="flex items-center justify-between bg-gray-50/30 px-4 py-3 sm:w-1/3 lg:w-2/5 xl:w-1/3">
      <div className="flex items-center">
        <span className="text-sm font-medium text-black transition-colors group-hover:text-black">
          {label}
        </span>
        {required && <span className="ml-1 text-red-500">*</span>}
      </div>
      {isSaving && <Loader2 className="h-3.5 w-3.5 animate-spin text-medicareLink" />}
    </div>
    {/* Input Column */}
    <div className="flex items-center bg-white px-4 py-2 sm:w-2/3 lg:w-3/5 xl:w-2/3">
      <div className="w-full">{children}</div>
    </div>
  </div>
);

// --- Main Component ---

interface ConsentTabProps {
  formData: any;
  onUpdate: (fieldName: string, value: any) => void;
  onCheckboxChange: (fieldName: string, checked: boolean) => void;
  isFieldSaving: Record<string, boolean>;
}

/**
 * Consent & Permissions - the declarations given with the career application.
 *
 * The applicant answers all of this when they apply and the API stores every
 * field on the user, but an employee record had nowhere to show it: once an
 * applicant was recruited, what they had declared and consented to disappeared
 * from view. Same seven fields, same wording, as the applicant detail page.
 */
const ConsentTab: React.FC<ConsentTabProps> = ({
  formData,
  onUpdate,
  onCheckboxChange,
  isFieldSaving
}) => {
  const yesNoOptions = [
    { label: 'Yes', value: 'true' },
    { label: 'No', value: 'false' }
  ];

  /**
   * An unanswered question and a "No" are different things, and both are
   * stored. `String(undefined)` is "undefined", which matches no option, so
   * the select shows empty rather than reading back as a refusal.
   */
  const boolValue = (value: unknown) =>
    value === undefined || value === null ? '' : String(value);

  const renderYesNo = (field: string, label: string) => (
    <FormRow label={label} isSaving={isFieldSaving[field]}>
      <EditableField
        id={field}
        label=""
        type="select"
        options={yesNoOptions}
        value={boolValue(formData[field])}
        onUpdate={(value: string | boolean) =>
          onCheckboxChange(field, value === 'true' || value === true)
        }
        isSaving={isFieldSaving[field]}
      />
    </FormRow>
  );

  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        {/* Left Column: Declarations */}
        <div className="h-fit rounded-lg border border-gray-200 bg-white shadow-sm">
          <SectionHeader icon={FileCheck} title="Declarations" />
          <div className="flex flex-col">
            {renderYesNo(
              'declarationCorrectUpload',
              'Uploaded documents are correct and authentic?'
            )}

            {renderYesNo(
              'declarationContactReferee',
              'Permission to contact referees?'
            )}

            {renderYesNo(
              'criminalConviction',
              'Has unspent criminal convictions?'
            )}

            {/* Only asked of someone who answered yes, so only shown for one. */}
            {formData.criminalConviction && (
              <FormRow
                label="Details of the conviction"
                isSaving={isFieldSaving['criminalConvictionDetails']}
              >
                <EditableField
                  id="criminalConvictionDetails"
                  label=""
                  type="textarea"
                  value={formData.criminalConvictionDetails}
                  onUpdate={(value) =>
                    onUpdate('criminalConvictionDetails', value)
                  }
                  isSaving={isFieldSaving['criminalConvictionDetails']}
                />
              </FormRow>
            )}

            {renderYesNo(
              'appliedBefore',
              'Previously applied to this organisation?'
            )}
          </div>
        </div>

        {/* Right Column: Consents */}
        <div className="h-fit rounded-lg border border-gray-200 bg-white shadow-sm">
          <SectionHeader icon={ShieldCheck} title="Consents" />
          <div className="flex flex-col">
            {renderYesNo(
              'termsAccepted',
              'Accepted the terms and conditions of the application process?'
            )}

            {renderYesNo(
              'dataProcessingAccepted',
              'Consented to data processing under UK GDPR and the Data Protection Act 2018?'
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default ConsentTab;
