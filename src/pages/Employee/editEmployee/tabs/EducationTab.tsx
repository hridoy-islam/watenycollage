import React, { useState } from 'react';
import { EditableField } from '../EditableField';
import { Loader2, GraduationCap, Plus, Trash2 } from 'lucide-react';
import { useSelector } from 'react-redux';
import moment from '@/lib/moment-setup';
import { DocumentUploader } from './components/document-uploader';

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

interface EducationTabProps {
  formData: any;
  onUpdate: (fieldName: string, value: any) => void;
  isFieldSaving: Record<string, boolean>;
}

export default function EducationTab({ formData, onUpdate, isFieldSaving }: EducationTabProps) {
  const { user } = useSelector((state: any) => state.auth);
  const educationData = formData.educationData || [];
  const [uploadState, setUploadState] = useState({ isOpen: false, index: 0, field: 'certificate' });

  const handleAdd = () => {
    const newData = [
      ...(educationData || []),
      { institution: '', qualification: '', awardDate: null, grade: '', certificate: '' }
    ];
    onUpdate('educationData', newData);
  };

  const handleRemove = (index: number) => {
    const newData = educationData.filter((_: any, i: number) => i !== index);
    onUpdate('educationData', newData);
  };

  const handleNestedChange = (index: number, field: string, value: any) => {
    const updated = [...educationData];
    updated[index] = { ...updated[index], [field]: value };
    onUpdate('educationData', updated);
  };

  const handleUploadComplete = (response: any) => {
    const { index, field } = uploadState;
    if (response?.data?.fileUrl) {
      handleNestedChange(index, field, response.data.fileUrl);
    }
    setUploadState({ isOpen: false, index: 0, field: 'certificate' });
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      <div className="rounded-lg border border-gray-200 bg-white shadow-sm h-fit">
        <SectionHeader icon={GraduationCap} title="Education" />
        <div className="p-4 space-y-6">
          {educationData.length > 0 ? (
            educationData.map((entry: any, index: number) => (
              <div key={index} className="mb-6 rounded-md border border-gray-300 bg-white p-4 shadow-sm">
                <div className="mb-2 flex items-center justify-between">
                  <h4 className="text-md font-semibold text-black">Education {index + 1}</h4>
                  <button
                    type="button"
                    onClick={() => handleRemove(index)}
                    className="rounded-md bg-red-500 p-1.5 text-white hover:bg-red-600"
                    title="Remove"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>

                <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
                  <FormRow label="Institution" isSaving={isFieldSaving[`educationData.${index}.institution`]}>
                    <EditableField
                      id={`education-${index}-institution`}
                      label=""
                      value={entry.institution || ''}
                      onUpdate={(val) => handleNestedChange(index, 'institution', val)}
                      isSaving={!!isFieldSaving[`educationData.${index}.institution`]}
                    />
                  </FormRow>

                  <FormRow label="Qualification" isSaving={isFieldSaving[`educationData.${index}.qualification`]}>
                    <EditableField
                      id={`education-${index}-qualification`}
                      label=""
                      value={entry.qualification || ''}
                      onUpdate={(val) => handleNestedChange(index, 'qualification', val)}
                      isSaving={!!isFieldSaving[`educationData.${index}.qualification`]}
                    />
                  </FormRow>

                  <FormRow label="Award Date" isSaving={isFieldSaving[`educationData.${index}.awardDate`]}>
                    <EditableField
                      id={`education-${index}-award`}
                      label=""
                      value={entry.awardDate ? new Date(entry.awardDate).toISOString().split('T')[0] : ''}
                      type="date"
                      onUpdate={(val) => handleNestedChange(index, 'awardDate', val ? val + 'T00:00:00.000Z' : null)}
                      isSaving={!!isFieldSaving[`educationData.${index}.awardDate`]}
                    />
                  </FormRow>

                  <FormRow label="Grade" isSaving={isFieldSaving[`educationData.${index}.grade`]}>
                    <EditableField
                      id={`education-${index}-grade`}
                      label=""
                      value={entry.grade || ''}
                      onUpdate={(val) => handleNestedChange(index, 'grade', val)}
                      isSaving={!!isFieldSaving[`educationData.${index}.grade`]}
                    />
                  </FormRow>

                  <div className="md:col-span-2">
                    <label className="block text-sm font-medium text-black">Certificate</label>
                    <div className="mt-1">
                      {entry.certificate ? (
                        <a
                          href={entry.certificate}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-block text-xs text-blue-600 underline"
                        >
                          View Certificate
                        </a>
                      ) : (
                        <span className="text-xs text-black">No certificate uploaded</span>
                      )}
                      <button
                        type="button"
                        onClick={() => setUploadState({ isOpen: true, index, field: 'certificate' })}
                        className="ml-3 rounded-md bg-medicareLink px-3 py-1.5 text-xs font-medium text-white hover:bg-medicareLink/90"
                      >
                        Upload Certificate
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            ))
          ) : (
            <p className="text-black">No education records</p>
          )}

          <button
            type="button"
            onClick={handleAdd}
            className="inline-flex items-center rounded-md bg-medicareLink px-4 py-2 text-sm font-medium text-white hover:bg-medicareLink/90 focus:outline-none focus:ring-2"
          >
            <Plus size={16} className="mr-1" /> Add Education
          </button>
        </div>
      </div>

      <DocumentUploader
        open={uploadState.isOpen}
        onOpenChange={(isOpen) => setUploadState({ ...uploadState, isOpen })}
        onUploadComplete={handleUploadComplete}
        entityId={'123456'}
      />
    </div>
  );
}
