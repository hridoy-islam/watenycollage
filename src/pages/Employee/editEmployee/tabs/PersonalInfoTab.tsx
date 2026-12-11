import React, { useEffect, useState } from 'react';
import { EditableField } from '../EditableField';
import moment from '@/lib/moment-setup';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input'; // Make sure this is installed
import {
  Camera,
  Loader2,
  Upload,
  AlertCircle,
  User,
  Phone,
  Lock
} from 'lucide-react';
import { useParams } from 'react-router-dom';
import axiosInstance from '@/lib/axios';
import { z } from 'zod';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle
} from '@/components/ui/dialog';
import { useToast } from '@/components/ui/use-toast';
import { countries, nationalities } from '@/types';
import { EMPLOYEE_TYPE_OPTIONS } from '@/lib/employee-type';

/**
 * Countries and nationalities are stored as slugs - "united-kingdom",
 * "british" - which is what the career application writes and what the
 * applicant detail page reads.
 *
 * These selects were built from the display names instead, so the option
 * values were "United Kingdom" and "British". Nothing matched the stored
 * value, and because both the dropdown and the read-only line resolve a value
 * by finding its option, Country of Residence, Nationality, Country and
 * Previous Country all showed as empty on a record that had them filled in.
 */
const toSlug = (value: string) => value.toLowerCase().replace(/\s/g, '-');

const countryOptions = countries.map((country) => ({
  value: toSlug(country),
  label: country
}));

const nationalityOptions = nationalities.map((nationality) => ({
  value: toSlug(nationality),
  label: nationality
}));

// --- Zod Schema for Password Validation ---
const passwordSchema = z
  .object({
    password: z.string().min(6, 'Password must be at least 6 characters'),
    confirmPassword: z.string()
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword']
  });

// --- Layout Components ---

const SectionHeader = ({ icon: Icon, title }: { icon: any; title: string }) => (
  <div className="flex items-center gap-2 border-b border-gray-200 bg-gray-50/80 px-4 py-3">
    <Icon className="h-4 w-4 text-medicareLink" />
    <h3 className="text-sm font-bold uppercase tracking-wide text-black">
      {title}
    </h3>
  </div>
);

const FormRow = ({
  label,
  children,
  className = '',
  labelAction
}: {
  label: string;
  children: React.ReactNode;
  className?: string;
  /** Shown beside the label, e.g. the Primary badge on an email. */
  labelAction?: React.ReactNode;
}) => (
  <div
    className={`group flex flex-col border-b border-gray-100 last:border-0 sm:flex-row ${className}`}
  >
    {/* Label Column */}
    <div className="flex items-center bg-gray-50/30 px-4 py-3 sm:w-1/3 lg:w-2/5 xl:w-1/3">
      <span className="text-sm font-medium text-black transition-colors group-hover:text-black">
        {label}
      </span>
      {labelAction && <span className="ml-2">{labelAction}</span>}
    </div>
    {/* Input Column */}
    <div className="flex items-center bg-white px-4 py-2 sm:w-2/3 lg:w-3/5 xl:w-2/3">
      <div className="w-full">{children}</div>
    </div>
  </div>
);

// --- Main Component ---

interface PersonalInfoTabProps {
  formData: any;
  onUpdate: (fieldName: string, value: any) => void;
  onDateChange: (fieldName: string, dateStr: string) => void;
  onSelectChange: (fieldName: string, value: string) => void;
  isFieldSaving: Record<string, boolean>;
}

const PersonalInfoTab: React.FC<PersonalInfoTabProps> = ({
  formData,
  onUpdate,
  onDateChange,
  onSelectChange,
  isFieldSaving
}) => {
  const { eid: id } = useParams();

  // --- Upload State ---
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const fileInputRef = React.useRef<HTMLInputElement>(null);

  // --- Password State ---
  const [isPasswordDialogOpen, setIsPasswordDialogOpen] = useState(false);
  const [isUpdatingPassword, setIsUpdatingPassword] = useState(false);
  const [passwordData, setPasswordData] = useState({
    password: '',
    confirmPassword: ''
  });
  const [passwordErrors, setPasswordErrors] = useState<Record<string, string>>(
    {}
  );
  const { toast } = useToast();
  const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > 20 * 1024 * 1024) {
      setUploadError('File size must be less than 20MB');
      return;
    }

    const validTypes = ['image/jpeg', 'image/png', 'image/webp'];
    if (!validTypes.includes(file.type)) {
      setUploadError('Please upload a valid image (JPG, PNG, or WEBP)');
      return;
    }

    setUploadError(null);
    setIsUploading(true);

    const formDataUpload = new FormData();
    formDataUpload.append('file', file);

    try {
      const uploadRes = await axiosInstance.post('/documents', formDataUpload, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });

      const imageUrl = uploadRes.data?.data?.fileUrl || uploadRes.data.url;

      onUpdate('image', imageUrl);
      setIsDialogOpen(false);
    } catch (error) {
      console.error('Upload failed:', error);
      setUploadError('Failed to upload image. Please try again.');
    } finally {
      setIsUploading(false);
    }
  };

  const handlePasswordSubmit = async () => {
    try {
      // 1. Validate with Zod
      setPasswordErrors({});
      passwordSchema.parse(passwordData);

      // No employee yet (the create page) - the password goes out with the
      // rest of the new record instead.
      if (!id) {
        onUpdate('password', passwordData.password);
        setIsPasswordDialogOpen(false);
        setPasswordData({ password: '', confirmPassword: '' });
        return;
      }

      // 2. Make API Request
      setIsUpdatingPassword(true);
      await axiosInstance.patch(`/users/${id}`, {
        password: passwordData.password
      });

      setIsPasswordDialogOpen(false);
      setPasswordData({ password: '', confirmPassword: '' });
      toast({
        title: 'Password Updated Successfully'
      });
    } catch (error) {
      console.error('Password update failed:', error);
      toast({
        title: error?.response?.data.message || 'Password update failed',
        variant: 'destructive'
      });
    } finally {
      setIsUpdatingPassword(false);
    }
  };

  const resetPasswordForm = () => {
    setPasswordData({ password: '', confirmPassword: '' });
    setPasswordErrors({});
  };

  return (
    <div className="min-h-screen space-y-6 pb-10 duration-500 animate-in fade-in">
      {/* 1. Profile Photo Header */}
      <div className="flex items-center gap-6 rounded-lg border border-gray-200 bg-white p-6 shadow-sm">
        {/* Profile Image */}
        <div className="group relative shrink-0">
          <div className="h-24 w-24 overflow-hidden rounded-full border-4 border-white bg-gray-100 shadow-md ring-1 ring-gray-200">
            {formData.image ? (
              <img
                src={formData.image}
                alt="Profile"
                className="h-full w-full object-cover"
              />
            ) : (
              <User className="h-full w-full p-4 text-black" />
            )}
          </div>

          <button
            onClick={() => setIsDialogOpen(true)}
            className="absolute bottom-0 right-0 rounded-full bg-medicareLink p-2 text-white shadow-lg transition-transform hover:scale-110 hover:bg-medicareLink/90"
          >
            <Camera className="h-4 w-4" />
          </button>
        </div>

        {/* Name & Email */}
        <div className="flex flex-col justify-center text-left">
          <h2 className="text-xl font-bold">
            {formData.firstName} {formData.lastName}
          </h2>

          <p className="text-md text-black">{formData.email}</p>
        </div>
      </div>

      {/* 2. Main Content Grid */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        {/* Left Column: General Information, with Security beneath it */}
        <div className="flex flex-col gap-6">
        <div className=" h-fit rounded-lg border border-gray-200 bg-white shadow-sm">
          <SectionHeader icon={User} title="General Information" />
          <div className="flex flex-col">
            <FormRow label="Title">
              <EditableField
                id="title"
                label=""
                value={formData.title}
                type="select"
                options={[
                  { value: 'Mr', label: 'Mr' },
                  { value: 'Mrs', label: 'Mrs' },
                  { value: 'Miss', label: 'Miss' },
                  { value: 'Ms', label: 'Ms' },
                  { value: 'Dr', label: 'Dr' }
                ]}
                onUpdate={(val) => onSelectChange('title', val)}
                isSaving={isFieldSaving.title}
              />
            </FormRow>

            <FormRow label="First Name">
              <EditableField
                id="firstName"
                label=""
                value={formData.firstName}
                onUpdate={(val) => onUpdate('firstName', val)}
                isSaving={isFieldSaving.firstName}
                required
              />
            </FormRow>

            <FormRow label="Initial">
              <EditableField
                id="initial"
                label=""
                value={formData.initial}
                onUpdate={(val) => onUpdate('initial', val)}
                isSaving={isFieldSaving.initial}
                required
              />
            </FormRow>

            <FormRow label="Last Name">
              <EditableField
                id="lastName"
                label=""
                value={formData.lastName}
                onUpdate={(val) => onUpdate('lastName', val)}
                isSaving={isFieldSaving.lastName}
                required
              />
            </FormRow>
            {/* The email they sign in with. */}
            <FormRow label="Email">
              <EditableField
                id="email"
                label=""
                value={formData.email}
                type="email"
                onUpdate={(val) => onUpdate('email', val)}
                isSaving={isFieldSaving.email}
                required
              />
            </FormRow>


            <FormRow label="Employee Status">
              <EditableField
                id="employeeType"
                label=""
                value={formData.employeeType || ''}
                type="select"
                options={EMPLOYEE_TYPE_OPTIONS}
                onUpdate={(val) => onSelectChange('employeeType', val)}
                isSaving={isFieldSaving.employeeType}
              />
            </FormRow>

            {/*
                `phone` is the one number on an employee - it is what the
                career application writes and what the applicant detail page
                shows. Create Employee used to write `mobilePhone` instead, so
                the hook reads through to that for records already on file.
              */}
            <FormRow label="Phone Number">
              <EditableField
                id="phone"
                label=""
                value={formData.phone}
                type="phone"
                onUpdate={(val) => onUpdate('phone', val)}
                isSaving={isFieldSaving.phone}
                required
              />
            </FormRow>
            <FormRow label="Date of Birth">
              <EditableField
                id="dateOfBirth"
                label=""
                value={formData.dateOfBirth}
                type="date"
                onUpdate={(val) => onDateChange('dateOfBirth', val)}
                isSaving={isFieldSaving.dateOfBirth}
              />
            </FormRow>

            {/*
              Gender and Marital Status are not asked for on the career
              application, so there is nothing behind them for an employee who
              joined through it - the fields are kept out rather than shown
              permanently empty.
            */}

            <FormRow label="NI Number">
              <EditableField
                id="nationalInsuranceNumber"
                label=""
                value={formData.nationalInsuranceNumber}
                onUpdate={(val) => onUpdate('nationalInsuranceNumber', val)}
                isSaving={isFieldSaving.nationalInsuranceNumber}
              />
            </FormRow>

            <FormRow label="Share Code">
              <EditableField
                id="shareCode"
                label=""
                value={formData.shareCode || ''}
                onUpdate={(val) => onUpdate('shareCode', val)}
                isSaving={isFieldSaving.shareCode}
              />
            </FormRow>

            <FormRow label="Country of Residence">
              <EditableField
                id="countryOfResidence"
                label=""
                value={formData.countryOfResidence || ''}
                type="select"
                options={countryOptions}
                onUpdate={(val) => onSelectChange('countryOfResidence', val)}
                isSaving={isFieldSaving.countryOfResidence}
              />
            </FormRow>

            <FormRow label="Nationality">
              <EditableField
                id="nationality"
                label=""
                value={formData.nationality || ''}
                type="select"
                options={nationalityOptions}
                onUpdate={(val) => onSelectChange('nationality', val)}
                isSaving={isFieldSaving.nationality}
              />
            </FormRow>

            {/*
              Driving licence number and expiry are not collected by the career
              application either, so they go the same way as Gender and Marital
              Status above.
            */}

            <FormRow label="Are you british">
              <EditableField
                id="isBritish"
                label=""
                value={!!formData.isBritish}
                type="checkbox"
                onUpdate={(val) => onUpdate('isBritish', val)}
                isSaving={isFieldSaving.isBritish}
              />
            </FormRow>

            <FormRow label="No Need To Check Right To Work">
              <EditableField
                id="noRtwCheck"
                label=""
                value={formData.noRtwCheck}
                type="checkbox"
                onUpdate={(val) => onUpdate('noRtwCheck', val)}
                isSaving={isFieldSaving.noRtwCheck}
              />
            </FormRow>
          </div>
        </div>

        {/* Security is its own card, sitting under General Information. */}
        <div className="h-fit overflow-hidden rounded-lg border border-gray-200 bg-white shadow-sm">
          <SectionHeader icon={Lock} title="Security" />
          <div className="flex flex-col p-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h4 className="text-sm font-medium text-black">
                Account Password
              </h4>
              <p className="text-sm text-black">
                {id
                  ? 'Update the login password for this user.'
                  : formData.password
                    ? 'A password has been set for this user.'
                    : 'Set the login password for this user.'}
              </p>
            </div>
            <Button
              variant="outline"
              className="mt-3 sm:mt-0"
              onClick={() => setIsPasswordDialogOpen(true)}
            >
              Set Password
            </Button>
          </div>
        </div>
        </div>

        {/* Address Section in Personal Info */}
        <div className="h-fit rounded-lg border border-gray-200 bg-white shadow-sm">
          <SectionHeader icon={User} title="Address Details" />
          <div className="flex flex-col">
            <FormRow label="Address Line 1">
              <EditableField
                id="postalAddressLine1"
                label=""
                value={formData.postalAddressLine1 || ''}
                onUpdate={(val) => onUpdate('postalAddressLine1', val)}
                isSaving={isFieldSaving.postalAddressLine1}
              />
            </FormRow>
            <FormRow label="Address Line 2">
              <EditableField
                id="postalAddressLine2"
                label=""
                value={formData.postalAddressLine2 || ''}
                onUpdate={(val) => onUpdate('postalAddressLine2', val)}
                isSaving={isFieldSaving.postalAddressLine2}
              />
            </FormRow>
            <FormRow label="City">
              <EditableField
                id="postalCity"
                label=""
                value={formData.postalCity || ''}
                onUpdate={(val) => onUpdate('postalCity', val)}
                isSaving={isFieldSaving.postalCity}
              />
            </FormRow>
            <FormRow label="Post Code">
              <EditableField
                id="postalPostCode"
                label=""
                value={formData.postalPostCode || ''}
                onUpdate={(val) => onUpdate('postalPostCode', val)}
                isSaving={isFieldSaving.postalPostCode}
              />
            </FormRow>
            <FormRow label="Country">
              <EditableField
                id="postalCountry"
                label=""
                value={formData.postalCountry || ''}
                type="select"
                options={countryOptions}
                onUpdate={(val) => onSelectChange('postalCountry', val)}
                isSaving={isFieldSaving.postalCountry}
              />
            </FormRow>
          </div>

          {/* The previous address continues the same card rather than sitting
              in one of its own - it is the same address, one move ago. */}
          <div className="border-t border-gray-200 bg-gray-50/30 px-4 py-2">
            <span className="text-xs font-semibold uppercase tracking-wide text-black">
              Previous Address
            </span>
          </div>
          <div className="flex flex-col">
            <FormRow label="Previous Address Line 1">
              <EditableField
                id="prevPostalAddressLine1"
                label=""
                value={formData.prevPostalAddressLine1 || ''}
                onUpdate={(val) => onUpdate('prevPostalAddressLine1', val)}
                isSaving={isFieldSaving.prevPostalAddressLine1}
              />
            </FormRow>
            <FormRow label="Previous Address Line 2">
              <EditableField
                id="prevPostalAddressLine2"
                label=""
                value={formData.prevPostalAddressLine2 || ''}
                onUpdate={(val) => onUpdate('prevPostalAddressLine2', val)}
                isSaving={isFieldSaving.prevPostalAddressLine2}
              />
            </FormRow>
            <FormRow label="Previous City">
              <EditableField
                id="prevPostalCity"
                label=""
                value={formData.prevPostalCity || ''}
                onUpdate={(val) => onUpdate('prevPostalCity', val)}
                isSaving={isFieldSaving.prevPostalCity}
              />
            </FormRow>
            <FormRow label="Previous Post Code">
              <EditableField
                id="prevPostalPostCode"
                label=""
                value={formData.prevPostalPostCode || ''}
                onUpdate={(val) => onUpdate('prevPostalPostCode', val)}
                isSaving={isFieldSaving.prevPostalPostCode}
              />
            </FormRow>
            <FormRow label="Previous Country">
              <EditableField
                id="prevPostalCountry"
                label=""
                value={formData.prevPostalCountry || ''}
                type="select"
                options={countryOptions}
                onUpdate={(val) => onSelectChange('prevPostalCountry', val)}
                isSaving={isFieldSaving.prevPostalCountry}
              />
            </FormRow>
          </div>
        </div>

      </div>

      {/* --- Dialogs --- */}

      {/* Photo Upload Dialog (Existing) */}
      <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
        {/* ... (Kept exactly the same to save space, but standard implementation remains) ... */}
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Update Profile Photo</DialogTitle>
            <DialogDescription>
              Upload a new photo. Recommended size: 400x400px.
            </DialogDescription>
          </DialogHeader>

          <div className="grid gap-4 py-4">
            <div
              className={`flex cursor-pointer flex-col items-center justify-center rounded-lg border-2 border-dashed p-6 transition-colors ${
                isUploading
                  ? 'cursor-wait border-medicareLink bg-medicareLink/5'
                  : 'border-gray-300 hover:border-medicareLink hover:bg-gray-50'
              }`}
              onClick={() => !isUploading && fileInputRef.current?.click()}
            >
              <input
                ref={fileInputRef}
                type="file"
                className="hidden"
                accept="image/jpeg,image/png,image/webp"
                onChange={handleFileSelect}
                disabled={isUploading}
              />

              <div className="flex flex-col items-center text-center">
                {isUploading ? (
                  <>
                    <Loader2 className="mb-2 h-10 w-10 animate-spin text-medicareLink" />
                    <p className="text-sm font-medium text-medicareLink">
                      Uploading...
                    </p>
                  </>
                ) : (
                  <>
                    <div className="mb-3 rounded-full bg-white p-3 shadow-sm">
                      <Upload className="h-6 w-6 text-black" />
                    </div>
                    <p className="text-sm font-medium text-black">
                      Click to upload photo
                    </p>
                    <p className="mt-1 text-xs text-black">
                      JPG, PNG (Max 20MB)
                    </p>
                  </>
                )}

                {uploadError && (
                  <div className="mt-4 flex items-center gap-2 rounded-md bg-red-50 p-2 text-sm text-red-600">
                    <AlertCircle className="h-4 w-4" />
                    {uploadError}
                  </div>
                )}
              </div>
            </div>
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="secondary"
              onClick={() => setIsDialogOpen(false)}
              disabled={isUploading}
            >
              Cancel
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Password Update Dialog (New) */}
      <Dialog
        open={isPasswordDialogOpen}
        onOpenChange={(open) => {
          setIsPasswordDialogOpen(open);
          if (!open) resetPasswordForm();
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Set New Password</DialogTitle>
            <DialogDescription>
              Enter a new password for this account. Must be at least 6
              characters long.
            </DialogDescription>
          </DialogHeader>

          <div className="grid gap-4 py-4">
            <div className="space-y-2">
              <label className="text-sm font-medium text-black">
                New Password
              </label>
              <Input
                type="password"
                placeholder="••••••••"
                value={passwordData.password}
                onChange={(e) =>
                  setPasswordData({ ...passwordData, password: e.target.value })
                }
                className={
                  passwordErrors.password
                    ? 'border-red-500 focus-visible:ring-red-500'
                    : ''
                }
              />
              {passwordErrors.password && (
                <p className="text-xs font-medium text-red-500">
                  {passwordErrors.password}
                </p>
              )}
            </div>

            <div className="space-y-2">
              <label className="text-sm font-medium text-black">
                Confirm Password
              </label>
              <Input
                type="password"
                placeholder="••••••••"
                value={passwordData.confirmPassword}
                onChange={(e) =>
                  setPasswordData({
                    ...passwordData,
                    confirmPassword: e.target.value
                  })
                }
                className={
                  passwordErrors.confirmPassword
                    ? 'border-red-500 focus-visible:ring-red-500'
                    : ''
                }
              />
              {passwordErrors.confirmPassword && (
                <p className="text-xs font-medium text-red-500">
                  {passwordErrors.confirmPassword}
                </p>
              )}
            </div>

            {passwordErrors.root && (
              <div className="flex items-center gap-2 rounded-md bg-red-50 p-3 text-sm text-red-600">
                <AlertCircle className="h-4 w-4 shrink-0" />
                <p>{passwordErrors.root}</p>
              </div>
            )}
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="secondary"
              onClick={() => setIsPasswordDialogOpen(false)}
              disabled={isUpdatingPassword}
            >
              Cancel
            </Button>
            <Button
              type="button"
              onClick={handlePasswordSubmit}
              disabled={isUpdatingPassword}
            >
              {isUpdatingPassword ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Saving...
                </>
              ) : (
                'Save Password'
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default PersonalInfoTab;
