import { useState, useEffect, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import axiosInstance from '@/lib/axios';
import moment from '@/lib/moment-setup';
import { useToast } from '@/components/ui/use-toast';
import type { ScheduleCheckKey } from './NotRequiredCheck';

/**
 * Countries and nationalities are held as slugs - "united-kingdom", "british".
 * Records saved from the older editEmployee selects hold the display name
 * instead, so both shapes are folded to the slug on load and every save from
 * here writes the slug.
 */
const toCountrySlug = (value?: string) =>
  typeof value === 'string' && value.trim()
    ? value.trim().toLowerCase().replace(/\s+/g, '-')
    : '';

/**
 * The line managers, as a list of ids. The record holds a list of users, but
 * a manager can come back populated (an object) or as a bare id, and a record
 * saved before the field was a list holds a single one.
 */
const toIdList = (value: any): string[] => {
  if (!value) return [];
  const list = Array.isArray(value) ? value : [value];
  return list
    .map((item: any) =>
      typeof item === 'object' && item !== null ? item._id : item
    )
    .filter(Boolean);
};

export const useEditEmployee = () => {
  const { id, eid } = useParams();
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('personal');
  const [isFieldSaving, setIsFieldSaving] = useState<Record<string, boolean>>(
    {}
  );
  const { toast } = useToast();
  const navigate = useNavigate();

  // Form state
  const [formData, setFormData] = useState({
    // Personal Information
    title: '',
    firstName: '',
    initial: '',
    lastName: '',
    dateOfBirth: '',
    gender: '',
    maritalStatus: '',
    ethnicOrigin: '',
    drivingLicenceNo: '',
    drivingLicenceExpiry: null as moment.Moment | null,
    image: '',

    // Contact Information
    email: '',
    homePhone: '',
    // `phone` is the canonical number - the one the career application writes.
    phone: '',
    mobilePhone: '',
    otherPhone: '',
    address: '',
    cityOrTown: '',
    stateOrProvince: '',
    postCode: '',
    country: '',

    // Employment Details
    employmentType: '',
    // Full Time / Part Time - shown as Employee Status.
    employeeType: '',
    position: '',
    source: '',
    branch: '',
    applicationDate: null as moment.Moment | null,
    availableFromDate: null as moment.Moment | null,
    startDate: null as moment.Moment | null,
    contractAmount: 0,
    contractHours: 0,
    carTravelAllowance: false,
    recruitmentEmploymentType: '',
    area: '',

    // Identification
    nationalInsuranceNumber: '',
    nhsNumber: '',

    // Right to Work
    rightToWork: {
      hasExpiry: false,
      expiryDate: null as moment.Moment | null
    },

    // Payroll
    payroll: {
      payrollNumber: '',
      paymentMethod: '',
      bankName: '',
      accountNumber: '',
      sortCode: '',
      beneficiary: '',
    },

    // Equality Information
    equalityInformation: {
      nationality: '',
      religion: '',
      hasDisability: undefined,
      disabilityDetails: ''
    },

    // Disability Information
    // Merged into form with exact JobApplicantDetail fields below

    // Beneficiary
    beneficiary: {
      fullName: '',
      relationship: '',
      email: '',
      mobile: '',
      sameAddress: undefined,
      address: {
        line1: '',
        line2: '',
        city: '',
        state: '',
        postCode: '',
        country: ''
      }
    },

    // Bank Details
    accountNo: '',
    sortCode: '',

    // Department, Designation, Training
    designationId: '',
    departmentId: '',
    // The people this employee reports to - a list, like the departments.
    lineManagerId: [] as string[],
    workingPatternId: '' as string,
    notRequiredChecks: [] as ScheduleCheckKey[],
    training: [] as string[],
    passportNo: '',
    passportExpiry: '' as string | null,

    // Notes
    notes: '',

    // Job Applicant / Application Details
    shareCode: '',
    countryOfResidence: '',
    nationality: '',
    postalAddressLine1: '',
    postalAddressLine2: '',
    postalCity: '',
    postalPostCode: '',
    postalCountry: '',
    prevPostalAddressLine1: '',
    prevPostalAddressLine2: '',
    prevPostalCity: '',
    prevPostalPostCode: '',
    prevPostalCountry: '',
    referralEmployee: '',
    isStudent: false,
    isUnderStatePensionAge: false,
    isOver18: false,
    isSubjectToImmigrationControl: false,
    canWorkInUK: false,
    availability: {
      monday: false,
      tuesday: false,
      wednesday: false,
      thursday: false,
      friday: false,
      saturday: false,
      sunday: false
    },

    // Emergency Contact
    emergencyFullName: '',
    emergencyRelationship: '',
    emergencyContactNumber: '',
    emergencyEmail: '',
    emergencyAddress: '',

    // Education
    educationData: [] as Array<{
      institution: string;
      qualification: string;
      awardDate: string | null;
      grade: string;
      certificate: string;
    }>,

    // Employment
    isEmployed: '',
    currentEmployment: {
      employer: '',
      jobTitle: '',
      startDate: '',
      employmentType: '',
      responsibilities: ''
    },
    hasPreviousEmployment: '',
    previousEmployments: [] as Array<{
      employer: string;
      jobTitle: string;
      startDate: string;
      endDate: string;
      reasonForLeaving: string;
      responsibilities: string;
      contactPermission: string;
    }>,
    hasEmploymentGaps: '',
    employmentGapsExplanation: '',

    // Disability
    hasDisability: false,
    disabilityDetails: '',
    needsReasonableAdjustment: false,
    reasonableAdjustmentDetails: '',

    // Consent & Permissions - the declarations given on the career
    // application. Undefined rather than false: an unanswered question must
    // not read back as a refusal.
    declarationCorrectUpload: undefined,
    declarationContactReferee: undefined,
    criminalConviction: undefined,
    criminalConvictionDetails: '',
    appliedBefore: undefined,
    termsAccepted: undefined,
    dataProcessingAccepted: undefined,

    // References
    referee1: {
      name: '',
      organisation: '',
      address: '',
      relationship: '',
      otherRelationship: '',
      email: '',
      phone: ''
    },
    referee2: {
      name: '',
      organisation: '',
      address: '',
      relationship: '',
      otherRelationship: '',
      email: '',
      phone: ''
    }
  });

  useEffect(() => {
    const fetchEmployee = async () => {
      try {
        setLoading(true);
        const response = await axiosInstance.get(`/users/${eid}`);
        const data = response.data.data;

        // Set form data
        setFormData({
          // Personal Information
          title: data.title || '',
          firstName: data.firstName || '',
          initial: data.initial || '',
          lastName: data.lastName || '',
          dateOfBirth: data.dateOfBirth ? moment(data.dateOfBirth) : '',
          gender: data.gender || '',
          maritalStatus: data.maritalStatus || '',
          ethnicOrigin: data.ethnicOrigin || '',
          image: data.image || '',
          // Contact Information
          email: data.email || '',
          homePhone: data.homePhone || '',
          // Employees reached this record two ways: a career application, which
          // writes `phone`, and Create Employee, which used to write
          // `mobilePhone`. Reading through to the old field keeps the numbers
          // already on file visible, and every save from here writes `phone`,
          // so records converge on it as they are edited.
          phone: data.phone || data.mobilePhone || '',
          mobilePhone: data.mobilePhone || '',
          otherPhone: data.otherPhone || '',
          address: data.address || '',
          cityOrTown: data.cityOrTown || '',
          stateOrProvince: data.stateOrProvince || '',
          postCode: data.postCode || '',
          country: data.country || '',
          drivingLicenceNo: data.drivingLicenceNo || '',

          drivingLicenceExpiry: data.drivingLicenceExpiry
            ? moment(data.drivingLicenceExpiry)
            : null,
          // Employment Details
          employmentType: data.employmentType || '',
          employeeType: data.employeeType || '',
          position: data.position || '',
          source: data.source || '',
          branch: data.branch || '',
          applicationDate: data.applicationDate
            ? moment(data.applicationDate)
            : null,
          availableFromDate: data.availableFromDate
            ? moment(data.availableFromDate)
            : null,
          startDate: data.startDate ? moment(data.startDate) : null,
          contractHours: data.contractHours || 0,
          contractAmount: data.contractAmount || 0,
          carTravelAllowance: data.carTravelAllowance || false,
          recruitmentEmploymentType: data.recruitmentEmploymentType || '',
          area: data.area || '',

          // Identification
          nationalInsuranceNumber: data.nationalInsuranceNumber || '',
          nhsNumber: data.nhsNumber || '',

          // Right to Work
          rightToWork: {
            hasExpiry: data.rightToWork?.hasExpiry || false,
            expiryDate: data.rightToWork?.expiryDate
              ? moment(data.rightToWork.expiryDate)
              : null
          },

          // Payroll
          payroll: {
            payrollNumber: data.payroll?.payrollNumber || '',
            paymentMethod: data.payroll?.paymentMethod || '',
            bankName: data?.payroll?.bankName || '',
            accountNumber: data?.payroll?.accountNumber || '',
            sortCode: data?.payroll?.sortCode || '',
            beneficiary: data?.payroll?.beneficiary || '',
          },

          // Equality Information
          equalityInformation: {
            nationality: data.equalityInformation?.nationality || '',
            religion: data.equalityInformation?.religion || '',
            hasDisability: data.equalityInformation?.hasDisability || false,
            disabilityDetails: data.equalityInformation?.disabilityDetails || ''
          },

          // Disability Information
          hasDisability: data.hasDisability || false,
          disabilityDetails: data.disabilityDetails || '',
          needsReasonableAdjustment: data.needsReasonableAdjustment || false,
          reasonableAdjustmentDetails: data.reasonableAdjustmentDetails || '',

          // Consent & Permissions. Passed through as they are - `|| false`
          // would turn "not answered" into "No" on every record that predates
          // the career application.
          declarationCorrectUpload: data.declarationCorrectUpload,
          declarationContactReferee: data.declarationContactReferee,
          criminalConviction: data.criminalConviction,
          criminalConvictionDetails: data.criminalConvictionDetails || '',
          appliedBefore: data.appliedBefore,
          termsAccepted: data.termsAccepted,
          dataProcessingAccepted: data.dataProcessingAccepted,

          // Beneficiary
          beneficiary: {
            fullName: data.beneficiary?.fullName || '',
            relationship: data.beneficiary?.relationship || '',
            email: data.beneficiary?.email || '',
            mobile: data.beneficiary?.mobile || '',
            sameAddress: data.beneficiary?.sameAddress || false,
            address: {
              line1: data.beneficiary?.address?.line1 || '',
              line2: data.beneficiary?.address?.line2 || '',
              city: data.beneficiary?.address?.city || '',
              state: data.beneficiary?.address?.state || '',
              postCode: data.beneficiary?.address?.postCode || '',
              country: data.beneficiary?.address?.country || ''
            }
          },

          // Bank Details
          accountNo: data.accountNo || '',
          sortCode: data.sortCode || '',

          // Department, Designation, Training
          designationId: Array.isArray(data.designationId)
            ? data.designationId
            : [],
          departmentId: Array.isArray(data.departmentId)
            ? data.departmentId
            : [],
          lineManagerId: toIdList(data.lineManagerId),
          workingPatternId:
            (typeof data.workingPatternId === 'object'
              ? data.workingPatternId?._id
              : data.workingPatternId) || '',
          notRequiredChecks: Array.isArray(data.notRequiredChecks)
            ? data.notRequiredChecks
            : [],
          training: Array.isArray(data.training) ? data.training : [],
          passportNo: data.passportNo || '',
          passportExpiry: data.passportExpiry
            ? moment(data.passportExpiry)
            : '',
          // Notes
          notes: data.notes || '',

          // Job Applicant / Application Details
          shareCode: data.shareCode || '',
          countryOfResidence: toCountrySlug(data.countryOfResidence),
          nationality: toCountrySlug(data.nationality),
          postalAddressLine1: data.postalAddressLine1 || '',
          postalAddressLine2: data.postalAddressLine2 || '',
          postalCity: data.postalCity || '',
          postalPostCode: data.postalPostCode || '',
          postalCountry: toCountrySlug(data.postalCountry),
          prevPostalAddressLine1: data.prevPostalAddressLine1 || '',
          prevPostalAddressLine2: data.prevPostalAddressLine2 || '',
          prevPostalCity: data.prevPostalCity || '',
          prevPostalPostCode: data.prevPostalPostCode || '',
          prevPostalCountry: toCountrySlug(data.prevPostalCountry),
          referralEmployee: data.referralEmployee || '',
          isStudent: data.isStudent || false,
          isUnderStatePensionAge: data.isUnderStatePensionAge || false,
          isOver18: data.isOver18 || false,
          isSubjectToImmigrationControl: data.isSubjectToImmigrationControl || false,
          canWorkInUK: data.canWorkInUK || false,
          availability: data.availability || {
            monday: false, tuesday: false, wednesday: false, thursday: false,
            friday: false, saturday: false, sunday: false
          },

          // Emergency Contact
          emergencyFullName: data.emergencyFullName || '',
          emergencyRelationship: data.emergencyRelationship || '',
          emergencyContactNumber: data.emergencyContactNumber || '',
          emergencyEmail: data.emergencyEmail || '',
          emergencyAddress: data.emergencyAddress || '',

          // Education
          educationData: Array.isArray(data.educationData)
            ? data.educationData.map((ed: any) => ({
                institution: ed.institution || '',
                qualification: ed.qualification || '',
                awardDate: ed.awardDate || null,
                grade: ed.grade || '',
                certificate: ed.certificate || ''
              }))
            : [],

          // Employment
          isEmployed: data.isEmployed || '',
          currentEmployment: data.currentEmployment || {
            employer: '', jobTitle: '', startDate: '', employmentType: '', responsibilities: ''
          },
          hasPreviousEmployment: data.hasPreviousEmployment || '',
          previousEmployments: Array.isArray(data.previousEmployments)
            ? data.previousEmployments
            : [],
          hasEmploymentGaps: data.hasEmploymentGaps || '',
          employmentGapsExplanation: data.employmentGapsExplanation || '',

          // Disability
          // hasDisability: data.hasDisability || false,
          // disabilityDetails: data.disabilityDetails || '',
          // needsReasonableAdjustment: data.needsReasonableAdjustment || false,
          // reasonableAdjustmentDetails: data.reasonableAdjustmentDetails || '',

          // References
          referee1: data.referee1 || {
            name: '', organisation: '', address: '', relationship: '', otherRelationship: '', email: '', phone: ''
          },
          referee2: data.referee2 || {
            name: '', organisation: '', address: '', relationship: '', otherRelationship: '', email: '', phone: ''
          }
        });
      } catch (error) {
        toast({
          variant: 'destructive',
          title: 'Error',
          description: 'Failed to fetch employee data'
        });
      } finally {
        setLoading(false);
      }
    };

    fetchEmployee();
  }, [eid, toast]);

  // In useEditEmployee.tsx - fix serializeMoments
  const serializeMoments = (obj: any): any => {
    if (moment.isMoment(obj)) {
      return obj.toISOString();
    }

    if (Array.isArray(obj)) {
      return obj.map(serializeMoments); // ✅ arrays preserved as-is (strings pass through)
    }

    if (obj && typeof obj === 'object') {
      const result: Record<string, any> = {};
      for (const [key, val] of Object.entries(obj)) {
        // ❌ BUG: skipping null/undefined causes array fields set to [] to be lost
        // when the whole updateData object is processed — but more critically,
        // empty arrays ARE falsy in some checks. Preserve them explicitly:
        if (val !== null && val !== undefined) {
          result[key] = serializeMoments(val);
        } else {
          result[key] = val; // keep null/undefined as-is instead of dropping
        }
      }
      return result;
    }

    return obj;
  };

  // In useEditEmployee.tsx - updateField, fix the setFormData update for arrays
  const updateField = useCallback(
    async (fieldName: string, value: any) => {
      try {
        setIsFieldSaving((prev) => ({ ...prev, [fieldName]: true }));
        if (fieldName === 'contractHours') {
          value = Number(value);
        }

        let updateData;
        if (fieldName.includes('.')) {
          const [parentField, childField] = fieldName.split('.');
          updateData = {
            [parentField]: {
              ...(formData[parentField as keyof typeof formData] as object),
              [childField]: serializeMoments(value)
            }
          };
        } else {
          // ✅ FIX: Preserve arrays explicitly — don't let serializeMoments drop empty arrays
          updateData = {
            [fieldName]: Array.isArray(value) ? value : serializeMoments(value)
          };
        }

        await axiosInstance.patch(`/users/${eid}`, updateData);

        setFormData((prev) => ({
          ...prev,
          ...(fieldName.includes('.')
            ? {
                [fieldName.split('.')[0]]: {
                  ...(prev[
                    fieldName.split('.')[0] as keyof typeof prev
                  ] as object),
                  [fieldName.split('.')[1]]: value
                }
              }
            : { [fieldName]: value })
        }));
      } catch (error) {
        toast({
          variant: 'destructive',
          title: error?.response?.data?.message || 'Update failed'
        });
      } finally {
        setIsFieldSaving((prev) => ({ ...prev, [fieldName]: false }));
      }
    },
    [eid, toast, formData]
  );

  // Returns the save, so a caller can act once it has landed.
  const handleFieldUpdate = useCallback(
    (fieldName: string, value: any) => updateField(fieldName, value),
    [updateField]
  );

  const handleNestedFieldUpdate = useCallback(
    (parentField: string, fieldName: string, value: any) => {
      const currentParentData =
        formData[parentField as keyof typeof formData] || {};
      const updatedData = {
        ...currentParentData,
        [fieldName]: value
      };

      updateField(parentField, updatedData);
    },
    [formData, updateField]
  );

  const handleDateChange = useCallback(
    (fieldName: string, dateStr: string) => {
      const parsedDate = dateStr ? moment(dateStr, 'YYYY-MM-DD') : null;
      updateField(fieldName, parsedDate);
    },
    [updateField]
  );

  const handleSelectChange = useCallback(
    (fieldName: string, value: string) => {
      updateField(fieldName, value);
    },
    [updateField]
  );

  const handleCheckboxChange = useCallback(
    (fieldName: string, checked: boolean) => {
      updateField(fieldName, checked);
    },
    [updateField]
  );

  return {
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
  };
};
