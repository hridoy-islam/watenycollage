import React, { useEffect, useState } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { MoveLeft } from 'lucide-react';
import { Tabs } from './Tabs';
import PersonalInfoTab from './tabs/PersonalInfoTab';
import ContactInfoTab from './tabs/ContactInfoTab';
import EmploymentDetailsTab from './tabs/EmploymentDetailsTab';
import IdentificationTab from './tabs/IdentificationTab';
import RightToWorkTab from './tabs/RightToWorkTab';
import PayrollTab from './tabs/PayrollTab';
import EqualityInfoTab from './tabs/EqualityInfoTab';
import DisabilityInfoTab from './tabs/DisabilityInfoTab';
import ConsentTab from './tabs/ConsentTab';
import BeneficiaryTab from './tabs/BeneficiaryTab';
import NotesTab from './tabs/NotesTab';
import { useEditEmployee } from './useEditEmployee';
import axiosInstance from '@/lib/axios';
import SettingsTab from './tabs/settings';
import TrainingTab from './tabs/TrainingTab';
import HolidayTab from './tabs/HolidayTab';
import { BlinkingDots } from '@/components/shared/blinking-dots';
import EmployeeDocumentTab from './tabs/DocumentTab';
import VisaTab from './tabs/VisaTab';
import DbsTab from './tabs/DbsTab';
import PassportTab from './tabs/passportTab';
import ImmigrationTab from './tabs/ImmigrationTab';
import AppraisalTab from './tabs/AppraisalTab';
import SpotCheckTab from './tabs/SpotCheckTab';
import InductionTab from './tabs/InductionTab';
import DisciplinaryTab from './tabs/DisciplinaryTab';
import QACheckTab from './tabs/QATab';
import SupervisionTab from './tabs/SuperVisionCheckTab';
import SignatureDocumentTab from './tabs/SignatureDocumentTab';
import SickNoteTab from './tabs/SickNoteTab';
import LeaverTab from './tabs/leaverTab';
import ApplicationDataTab from './tabs/ApplicationDataTab';
import EmergencyContactTab from './tabs/EmergencyContactTab';
import EducationTab from './tabs/EducationTab';
import EmploymentTab from './tabs/EmploymentTab';
import ReferenceTab from './tabs/ReferenceTab';
import JobApplicationPdfButton from '@/components/pdf/JobApplicationPdfButton';
import { CommunicationSection } from '@/components/communication/communication-section';
import { NotesSection } from '@/components/notes/notes-section';
import { useEmployeeAccess } from '@/routes/hooks/use-employee-access';
import { NotRequiredCheck, type ScheduleCheckKey } from './NotRequiredCheck';
import { useScheduleStatus } from '@/context/scheduleStatusContext';

const EditEmployee = () => {
  const navigate = useNavigate();
  const {
    loading,
    activeTab,
    setActiveTab,
    formData,
    handleFieldUpdate,
    handleNestedFieldUpdate,
    handleDateChange,
    handleSelectChange,
    handleCheckboxChange,
    isFieldSaving
  } = useEditEmployee();

  const location = useLocation();

  const { id,eid } = useParams();

  const [user, setUser] = useState<any>(null);
  const { canViewItem } = useEmployeeAccess();
  // The sidebar's schedule-check badges; refreshed after a Not Required change.
  const { refetchStatus } = useScheduleStatus();
  const canViewNotes = canViewItem('hr', 'employeeNote');
  /**
   * The job the employee was recruited for. It lives on the application, not
   * on the user, and the PDF prints its title - no status filter here, since
   * by this point the application is no longer 'applied'.
   */
  const [applicationJob, setApplicationJob] = useState<any>(null);

  const fetchEmployee = async () => {
    try {
      const response = await axiosInstance.get(`/users/${eid}`);

      setUser(response.data.data);
      fetchApplicationJob(response.data.data?.jobApplicantId);
    } catch (error) {
      console.error('Error fetching employee data:', error);
      throw error;
    }
  };

  // Applications belong to the JobApplicant the employee was recruited from,
  // linked on the User as `jobApplicantId`.
  const fetchApplicationJob = async (jobApplicantId?: string) => {
    if (!jobApplicantId) {
      setApplicationJob(null);
      return;
    }
    try {
      const response = await axiosInstance.get('/application-job', {
        params: { applicantId: jobApplicantId }
      });
      const result = response.data?.data?.result || [];
      setApplicationJob(result[0] || null);
    } catch (error) {
      // The employee may never have come through a job application; the PDF
      // just leaves the job title blank.
      console.error('Error fetching job application:', error);
      setApplicationJob(null);
    }
  };

  useEffect(() => {
    if (location.state?.activeTab) {
      setActiveTab(location.state.activeTab);
    }
  }, [location.state, setActiveTab]);

  useEffect(() => {
    fetchEmployee();
  }, [eid]);

  if (loading) {
    return (
      <div className="flex h-screen items-center justify-center">
        <div className="flex justify-center py-6">
          <BlinkingDots size="large" color="bg-medicareLink" />
        </div>
      </div>
    );
  }

  // A schedule-check tab with its "Not Required" box on top.
  const withNotRequired = (
    checkKey: ScheduleCheckKey,
    label: string,
    component: React.ReactNode
  ) => (
    <div className="space-y-4">
      <NotRequiredCheck
        checkKey={checkKey}
        label={label}
        value={formData.notRequiredChecks}
        onChange={async (next) => {
          await handleFieldUpdate('notRequiredChecks', next);
          refetchStatus();
        }}
        isSaving={isFieldSaving['notRequiredChecks']}
      />
      {component}
    </div>
  );

  const tabs = [
   
    {
      id: 'personal',
      label: 'Personal',
      component: (
        <PersonalInfoTab
          formData={formData}
          onUpdate={handleFieldUpdate}
          onDateChange={handleDateChange}
          onSelectChange={handleSelectChange}
          isFieldSaving={isFieldSaving}
        />
      )
    },
     {
      id: 'applicationDetails',
      label: 'Employee Details',
      component: (
        <ApplicationDataTab
          formData={formData}
          onUpdate={handleFieldUpdate}
          onDateChange={handleDateChange}
          onSelectChange={handleSelectChange}
          onCheckboxChange={handleCheckboxChange}
          isFieldSaving={isFieldSaving}
        />
      )
    },
    {
      id: 'emergencyContact',
      label: 'Emergency Contact',
      component: (
        <EmergencyContactTab
          formData={formData}
          onUpdate={handleFieldUpdate}
          onSelectChange={handleSelectChange}
          isFieldSaving={isFieldSaving}
        />
      )
    },
    {
      id: 'education',
      label: 'Education',
      component: (
        <EducationTab
          formData={formData}
          onUpdate={handleFieldUpdate}
          onNestedUpdate={handleNestedFieldUpdate}
          onDateChange={handleDateChange}
          isFieldSaving={isFieldSaving}
        />
      )
    },
    {
      id: 'employmentHistory',
      label: 'Employment History',
      component: (
        <EmploymentTab
          formData={formData}
          onUpdate={handleFieldUpdate}
          onSelectChange={handleSelectChange}
          onCheckboxChange={handleCheckboxChange}
          onDateChange={handleDateChange}
          isFieldSaving={isFieldSaving}
        />
      )
    },
    {
      id: 'reference',
      label: 'Reference',
      component: (
        <ReferenceTab
          formData={formData}
          onUpdate={handleFieldUpdate}
          isFieldSaving={isFieldSaving}
        />
      )
    },
    { id: 'document', label: 'Documents', component: <EmployeeDocumentTab /> },

    {
      id: 'rightToWork',
      label: 'Right To Work',
      component: withNotRequired(
        'rtw',
        'Right To Work',
        <RightToWorkTab
          formData={formData}
          onUpdate={handleNestedFieldUpdate}
          onCheckboxChange={handleCheckboxChange}
          onDateChange={handleDateChange}
          isFieldSaving={isFieldSaving}
        />
      )
    },
    {
      id: 'visa',
      label: 'Visa',
      component: withNotRequired(
        'visa',
        'Visa',
        <VisaTab
          formData={formData}
          onUpdate={handleNestedFieldUpdate}
          onCheckboxChange={handleCheckboxChange}
          onDateChange={handleDateChange}
          isFieldSaving={isFieldSaving}
        />
      )
    },
    {
      id: 'dbs',
      label: 'DBS',
      component: withNotRequired(
        'dbs',
        'DBS',
        <DbsTab
          formData={formData}
          onUpdate={handleNestedFieldUpdate}
          onCheckboxChange={handleCheckboxChange}
          onDateChange={handleDateChange}
          isFieldSaving={isFieldSaving}
        />
      )
    },
    {
      id: 'passport',
      label: 'Passport',
      component: withNotRequired(
        'passport',
        'Passport',
        <PassportTab
          formData={formData}
          onUpdate={handleNestedFieldUpdate}
          onCheckboxChange={handleCheckboxChange}
          onDateChange={handleDateChange}
          isFieldSaving={isFieldSaving}
        />
      )
    },
    {
      id: 'immigration',
      label: 'Immigration',
      component: withNotRequired(
        'immigration',
        'Immigration',
        <ImmigrationTab
          formData={formData}
          onUpdate={handleNestedFieldUpdate}
          onCheckboxChange={handleCheckboxChange}
          onDateChange={handleDateChange}
          isFieldSaving={isFieldSaving}
        />
      )
    },
    {
      id: 'appraisal',
      label: 'Appraisal',
      component: withNotRequired(
        'appraisal',
        'Appraisal',
        <AppraisalTab
          formData={formData}
          onUpdate={handleNestedFieldUpdate}
          onCheckboxChange={handleCheckboxChange}
          onDateChange={handleDateChange}
          isFieldSaving={isFieldSaving}
        />
      )
    },
    {
      id: 'spotcheck',
      label: 'Spot Check',
      component: withNotRequired(
        'spot',
        'Spot Check',
        <SpotCheckTab
          formData={formData}
          onUpdate={handleNestedFieldUpdate}
          onCheckboxChange={handleCheckboxChange}
          onDateChange={handleDateChange}
          isFieldSaving={isFieldSaving}
        />
      )
    },
    {
      id: 'induction',
      label: 'Induction',
      component: <InductionTab />
    },
    {
      id: 'qa',
      label: 'Quality Assurance',
      component: withNotRequired(
        'qa',
        'Quality Assurance',
        <QACheckTab
          formData={formData}
          onUpdate={handleNestedFieldUpdate}
          onCheckboxChange={handleCheckboxChange}
          onDateChange={handleDateChange}
          isFieldSaving={isFieldSaving}
        />
      )
    },
    {
      id: 'disciplinary',
      label: 'Disciplinary',
      component: withNotRequired(
        'disciplinary',
        'Disciplinary',
        <DisciplinaryTab
          formData={formData}
          onUpdate={handleNestedFieldUpdate}
          onCheckboxChange={handleCheckboxChange}
          onDateChange={handleDateChange}
          isFieldSaving={isFieldSaving}
        />
      )
    },
    {
      id: 'supervision',
      label: 'Supervision Check',
      component: withNotRequired(
        'supervision',
        'Supervision Check',
        <SupervisionTab
          formData={formData}
          onUpdate={handleNestedFieldUpdate}
          onCheckboxChange={handleCheckboxChange}
          onDateChange={handleDateChange}
          isFieldSaving={isFieldSaving}
        />
      )
    },
    {
      id: 'training',
      label: 'Training',
      component: (
        <TrainingTab
          formData={formData}
          onUpdate={handleFieldUpdate}
          isFieldSaving={isFieldSaving}
        />
      )
    },
    {
      id: 'holiday',
      label: 'Holiday',
      component: <HolidayTab formData={formData} />
    },
    {
      id: 'sicknote',
      label: 'Sick Note',
      component: <SickNoteTab  />
    },
    {
      id: 'contact',
      label: 'Address',
      component: (
        <ContactInfoTab
          formData={formData}
          onUpdate={handleFieldUpdate}
          onSelectChange={handleSelectChange}
          isFieldSaving={isFieldSaving}
        />
      )
    },
    {
      id: 'employment',
      label: 'Employment',
      component: (
        <EmploymentDetailsTab
          formData={formData}
          onUpdate={handleFieldUpdate}
          onDateChange={handleDateChange}
          onSelectChange={handleSelectChange}
          onCheckboxChange={handleCheckboxChange}
          isFieldSaving={isFieldSaving}
        />
      )
    },
    {
      id: 'identification',
      label: 'Identification',
      component: (
        <IdentificationTab
          formData={formData}
          onUpdate={handleFieldUpdate}
          isFieldSaving={isFieldSaving}
        />
      )
    },

    {
      id: 'payroll',
      label: 'Payroll',
      component: (
        <PayrollTab
          formData={formData}
          onUpdate={handleFieldUpdate}
          onNestedUpdate={handleNestedFieldUpdate}
          onSelectChange={handleSelectChange}
          isFieldSaving={isFieldSaving}
        />
      )
    },
    {
      id: 'equality',
      label: 'Equality',
      component: (
        <EqualityInfoTab
          formData={formData}
          onUpdate={handleNestedFieldUpdate}
          onSelectChange={handleSelectChange}
          onCheckboxChange={handleCheckboxChange}
          isFieldSaving={isFieldSaving}
        />
      )
    },
    {
      id: 'disability',
      label: 'Disability',
      component: (
        <DisabilityInfoTab
          formData={formData}
          onUpdate={handleFieldUpdate}
          onCheckboxChange={handleCheckboxChange}
          isFieldSaving={isFieldSaving}
        />
      )
    },
    {
      id: 'consent',
      label: 'Consent & Permissions',
      component: (
        <ConsentTab
          formData={formData}
          onUpdate={handleFieldUpdate}
          onCheckboxChange={handleCheckboxChange}
          isFieldSaving={isFieldSaving}
        />
      )
    },
    // {
    //   id: 'signature',
    //   label: 'Signature Documents',
    //   component: (
    //     <SignatureDocumentTab

    //     />
    //   )
    // },
    {
      id: 'beneficiary',
      label: 'Next Of Kin',
      component: (
        <BeneficiaryTab
          formData={formData}
          onUpdate={handleNestedFieldUpdate}
          onSelectChange={handleSelectChange}
          onCheckboxChange={handleCheckboxChange}
          isFieldSaving={isFieldSaving}
        />
      )
    },

    {
      id: 'leaver',
      label: 'Leaver',
      component: (
        <LeaverTab
          formData={formData}
          onDateChange={handleDateChange}
          onUpdate={handleNestedFieldUpdate}
          onSelectChange={handleSelectChange}
          onCheckboxChange={handleCheckboxChange}
          isFieldSaving={isFieldSaving}
        />
      )
    },
    {
      id: 'communication',
      label: 'Communication',
      // Includes the mail they were sent as a job applicant.
      component: user ? <CommunicationSection recipient={user} defaultSender /> : null
    },
    ...(canViewNotes
      ? [
          {
            id: 'notes',
            label: 'Notes',
            component: (
              <NotesSection
                ownerField="employeeId"
                ownerId={eid}
                permission={{ module: 'hr', item: 'employeeNote' }}
              />
            )
          }
        ]
      : []),
    {
      id: 'settings',
      label: 'Settings',
      component: (
        <SettingsTab
          formData={formData}
          onDateChange={handleDateChange}
          onUpdate={handleNestedFieldUpdate}
          onSelectChange={handleSelectChange}
          onCheckboxChange={handleCheckboxChange}
          isFieldSaving={isFieldSaving}
        />
      )
    }
  ];

  return (
    <div className="mx-auto rounded-md border border-gray-300 bg-white p-4 shadow-sm">
      <div className="mb-6 flex items-center justify-between">
        <h1 className="text-2xl font-bold">
          {user?.title} {user?.firstName} {user?.lastName}
        </h1>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            className="border-none bg-medicareLink text-white hover:bg-medicareLink/90"
            onClick={() => navigate(-1)}
          >
            <MoveLeft className="mr-2 h-4 w-4" />
            Back
          </Button>
          <JobApplicationPdfButton
            application={user}
            applicationJob={applicationJob}
          />

        </div>
      </div>

      <Tabs tabs={tabs} activeTab={activeTab} onChange={setActiveTab} />
    </div>
  );
};

export default EditEmployee;
