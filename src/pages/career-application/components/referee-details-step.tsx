import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import * as z from 'zod';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage
} from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { HelperTooltip } from '@/helper/HelperTooltip';

// Referee schema for professional referees (all required except fax)
const professionalRefereeSchema = z.object({
  name: z.string().min(1, 'Name is required'),
  position: z.string().min(1, 'Position is required'),
  relationship: z.string().min(1, 'Relationship is required'),
  organisation: z.string().min(1, 'Organisation is required'),
  address: z.string().min(1, 'Address is required'),
  tel: z.string().min(1, 'Tel number is required'),
  fax: z.string().optional(),
  email: z.string().email('Invalid email address')
});

// Referee schema for personal referee (some optional)
const personalRefereeSchema = z.object({
  name: z.string().min(1, 'Name is required'),
  position: z.string().min(1, 'Position is required'),
  relationship: z.string().min(1, 'Relationship is required'),
  organisation: z.string().optional(),
  address: z.string().optional(),
  tel: z.string().min(1, 'Tel number is required'),
  fax: z.string().optional(),
  email: z.string().email('Invalid email address')
});

// Updated schema for 3 referees
const refereeDetailsSchema = z.object({
  professionalReferee1: professionalRefereeSchema,
  professionalReferee2: professionalRefereeSchema,
  personalReferee: personalRefereeSchema
});

export type RefereeFormValues = z.infer<typeof refereeDetailsSchema>;

export function RefereeDetailsStep({
  defaultValues,
  onSaveAndContinue,
  setCurrentStep,
  saveAndLogout
}) {
  const form = useForm<RefereeFormValues>({
    resolver: zodResolver(refereeDetailsSchema),
    defaultValues: {
      professionalReferee1: defaultValues?.professionalReferee1 ?? {
        name: '',
        position: '',
        relationship: '',
        organisation: '',
        address: '',
        tel: '',
        fax: '',
        email: ''
      },
      professionalReferee2: defaultValues?.professionalReferee2 ?? {
        name: '',
        position: '',
        relationship: '',
        organisation: '',
        address: '',
        tel: '',
        fax: '',
        email: ''
      },
      personalReferee: defaultValues?.personalReferee ?? {
        name: '',
        position: '',
        relationship: '',
        organisation: '',
        address: '',
        tel: '',
        fax: '',
        email: ''
      }
    }
  });

  const onSubmit = (data: RefereeFormValues) => {
    const normalizedData = {
      ...data,
      professionalReferee1: {
        ...data.professionalReferee1,
        email: data.professionalReferee1.email.toLowerCase()
      },
      professionalReferee2: {
        ...data.professionalReferee2,
        email: data.professionalReferee2.email.toLowerCase()
      },
      personalReferee: {
        ...data.personalReferee,
        email: data.personalReferee.email.toLowerCase()
      }
    };
    onSaveAndContinue(normalizedData);
  };

  function handleBack() {
    setCurrentStep(8);
  }

  // Helper to check if a field is required for a given referee type
  const isFieldRequired = (
    refKey: keyof RefereeFormValues,
    fieldName: string
  ): boolean => {
    if (refKey === 'personalReferee') {
      return ['name', 'relationship', 'tel', 'email','position'].includes(fieldName);
    }
    // For professional referees, all except 'fax' are required
    return fieldName !== 'fax';
  };

  const renderRefereeFields = (
    refKey: keyof RefereeFormValues,
    title: string,
    description: string
  ) => {
    return (
      <div className="space-y-4">
        <h3 className="text-lg font-semibold">
          {title} <span className="text-red-500">*</span>
        </h3>
        <p className="text-md text-gray-600">{description}</p>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {/* Name */}
          <FormField
            control={form.control}
            name={`${refKey}.name`}
            render={({ field }) => (
              <FormItem>
                <FormLabel className="text-lg font-medium">
                  <div>

                  Name{' '}
                  {isFieldRequired(refKey, 'name') && (
                    <span className="text-red-500">*</span>
                  )}
                  </div>
                  <HelperTooltip text="Enter the full name of the referee, e.g., Sarah Johnson." />

                </FormLabel>
                <FormControl>
                  <Input {...field} placeholder="Sarah Johnson" />
                </FormControl>
                {/* <p className="text-md text-gray-400">Example: Sarah Johnson</p> */}
                <FormMessage />
              </FormItem>
            )}
          />

          {/* Position */}
          <FormField
            control={form.control}
            name={`${refKey}.position`}
            render={({ field }) => (
              <FormItem>
                <FormLabel className="text-lg font-medium">
                  <div>

                  Position{' '}
                  {isFieldRequired(refKey, 'position') && (
                    <span className="text-red-500">*</span>
                  )}
                  </div>
                  <HelperTooltip text="State the referee's job title or position, e.g., Senior Manager." />

                </FormLabel>
                <FormControl>
                  <Input {...field} placeholder="Senior Manager" />
                </FormControl>
                {/* <p className="text-md text-gray-400">Example: Senior Manager</p> */}
                <FormMessage />
              </FormItem>
            )}
          />

          {/* Relationship */}
          <FormField
            control={form.control}
            name={`${refKey}.relationship`}
            render={({ field }) => (
              <FormItem>
                <FormLabel className="text-lg font-medium">
                  <div>

                  Relationship to you{' '}
                  {isFieldRequired(refKey, 'relationship') && (
                    <span className="text-red-500">*</span>
                  )}
                  </div>
                  <HelperTooltip text="Specify how this referee is related to you, e.g., Line Manager, Colleague, Friend." />

                </FormLabel>
                <FormControl>
                  <Input
                    {...field}
                    placeholder="Line Manager, Colleague, Friend"
                  />
                </FormControl>
                {/* <p className="text-md text-gray-400">Example: Line Manager</p> */}
                <FormMessage />
              </FormItem>
            )}
          />

          {/* Organisation */}
          <FormField
            control={form.control}
            name={`${refKey}.organisation`}
            render={({ field }) => (
              <FormItem>
                <FormLabel className="text-lg font-medium">
                  <div>

                  Organisation{' '}
                  {isFieldRequired(refKey, 'organisation') && (
                    <span className="text-red-500">*</span>
                  )}
                  </div>
                  <HelperTooltip text="Enter the full name of the referee's organisation, e.g., ABC Health Services Ltd." />

                </FormLabel>
                <FormControl>
                  <Input {...field} placeholder="ABC Health Services Ltd." />
                </FormControl>
                {/* <p className="text-md text-gray-400">
                  Example: ABC Health Services Ltd.
                </p> */}
                <FormMessage />
              </FormItem>
            )}
          />

          {/* Address */}
          <FormField
            control={form.control}
            name={`${refKey}.address`}
            render={({ field }) => (
              <FormItem>
                <FormLabel className="text-lg font-medium">
                  <div>

                  Address{' '}
                  {isFieldRequired(refKey, 'address') && (
                    <span className="text-red-500">*</span>
                  )}
                  </div>
                  <HelperTooltip text="Provide the full postal address of the referee, e.g., 123 High Street, London, W1A 1AA." />

                </FormLabel>
                <FormControl>
                  <Input
                    {...field}
                    placeholder="123 High Street, London, W1A 1AA"
                  />
                </FormControl>
                {/* <p className="text-md text-gray-400">
                  Example: 123 High Street, London, W1A 1AA
                </p> */}
                <FormMessage />
              </FormItem>
            )}
          />

          {/* Tel */}
          <FormField
            control={form.control}
            name={`${refKey}.tel`}
            render={({ field }) => (
              <FormItem>
                <FormLabel className="text-lg font-medium">
                  <div>

                  Tel No. (NOT Mobile){' '}
                  {isFieldRequired(refKey, 'tel') && (
                    <span className="text-red-500">*</span>
                  )}
                  </div>
                  <HelperTooltip text="Provide the referee's landline number, e.g., +44 20 1234 5678." />

                </FormLabel>
                <FormControl>
                  <Input {...field} placeholder="+44 20 1234 5678" />
                </FormControl>
                {/* <p className="text-md text-gray-400">
                  Example: +44 20 1234 5678
                </p> */}
                <FormMessage />
              </FormItem>
            )}
          />

          {/* FAX */}
          <FormField
            control={form.control}
            name={`${refKey}.fax`}
            render={({ field }) => (
              <FormItem>
                <FormLabel className="text-lg font-medium">
                  <div>

                  FAX No.{' '}
                  {isFieldRequired(refKey, 'fax') && (
                    <span className="text-red-500">*</span>
                  )}
                  </div>
                  <HelperTooltip text="Provide the fax number of the referee, e.g., +44 20 1234 5679." />

                </FormLabel>
                <FormControl>
                  <Input {...field} placeholder="+44 20 1234 5679" />
                </FormControl>
                {/* <p className="text-md text-gray-400">
                  Example: +44 20 1234 5679
                </p> */}
                <FormMessage />
              </FormItem>
            )}
          />

          {/* Email */}
          <FormField
            control={form.control}
            name={`${refKey}.email`}
            render={({ field }) => (
              <FormItem>
                <FormLabel className="text-lg font-medium">
                  <div>

                  Email Address{' '}
                  {isFieldRequired(refKey, 'email') && (
                    <span className="text-red-500">*</span>
                  )}
                  </div>
                  <HelperTooltip text="Enter a valid email address for the referee, e.g., s.johnson@abcservices.com." />

                </FormLabel>
                <FormControl>
                  <Input
                    {...field}
                    placeholder="s.johnson@abcservices.com"
                    type="email"
                  />
                </FormControl>
                {/* <p className="text-md text-gray-400">
                  Example: s.johnson@abcservices.com
                </p> */}
                <FormMessage />
              </FormItem>
            )}
          />
        </div>
      </div>
    );
  };

  return (
    <Card className="border-none shadow-none">
      <CardHeader>
        <h2 className="text-2xl font-semibold">Reference Details</h2>
        <p className="text-lg text-gray-400">
          Please give the names and addresses of three referees. Two of these
          must be your current and most recent employers. If this period of
          employment was for less than three month you will require a further
          referee from your next previous employer for whom you worked for a
          minimum of three months. A referee from your employment must be a
          senior line manager who knows you. Referees must not be
          family&nbsp;members.
        </p>
      </CardHeader>
      <CardContent>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-8">
            {renderRefereeFields(
              'professionalReferee1',
              'Reference 1',
              'Your current or most recent employer. Must be a senior line manager.'
            )}
            {renderRefereeFields(
              'professionalReferee2',
              'Reference 2',
              'Your previous employer. Must be a senior line manager.'
            )}
            {renderRefereeFields(
              'personalReferee',
              'Reference 3',
              'A personal referee who knows you and can speak to your character. Must not be a family member.'
            )}

            <div className="flex flex-col gap-3 pt-4 sm:flex-row sm:justify-between">
              <Button
                type="button"
                variant="outline"
                onClick={handleBack}
                className="w-full bg-medicareLink text-lg text-white hover:bg-medicareLink/90 sm:w-auto"
              >
                Back
              </Button>

              <Button
                onClick={() => saveAndLogout()}
                className="w-full bg-medicareLink text-white hover:bg-medicareLink/90 sm:w-auto"
              >
                Save And Exit
              </Button>

              <Button
                type="submit"
                className="w-full bg-medicareLink text-lg text-white hover:bg-medicareLink/90 sm:w-auto"
              >
                Save And Next
              </Button>
            </div>
          </form>
        </Form>
      </CardContent>
    </Card>
  );
}
