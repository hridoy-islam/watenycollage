

import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import * as z from 'zod';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle
} from '@/components/ui/card';
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage
} from '@/components/ui/form';
import { Textarea } from '@/components/ui/textarea';
import type { TCareer } from '@/types/career';
import { Checkbox } from '@/components/ui/checkbox';
import { HelperTooltip } from '@/helper/HelperTooltip';

const disabilityInfoSchema = z
  .object({
    hasDisability: z.boolean(),
    disabilityDetails: z.string().optional(),
    needsReasonableAdjustment: z.boolean(),
    reasonableAdjustmentDetails: z.string().optional()
  })
  .superRefine((data, ctx) => {
    if (data.hasDisability && data.needsReasonableAdjustment) {
      if (!data.disabilityDetails) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: 'Disability details are required.',
          path: ['disabilityDetails']
        });
      }

      if (!data.reasonableAdjustmentDetails) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: 'Details about adjustments are required.',
          path: ['reasonableAdjustmentDetails']
        });
      }
    }
  });

type DisabilityInfoFormValues = z.infer<typeof disabilityInfoSchema>;



export function DisabilityInfoStep({
  defaultValues,
  onSaveAndContinue,
  setCurrentStep,
  saveAndLogout
}) {
  const form = useForm<DisabilityInfoFormValues>({
    resolver: zodResolver(disabilityInfoSchema),
    defaultValues: {
      hasDisability: undefined,
      disabilityDetails: '',
      needsReasonableAdjustment: undefined,
      reasonableAdjustmentDetails: '',
      ...defaultValues
    }
  });

  function onSubmit(data: DisabilityInfoFormValues) {
    onSaveAndContinue(data);
  }

  function handleBack() {
    setCurrentStep(11);
  }

  return (
    <Card className="border-none shadow-none">
      <CardHeader>
        <CardTitle className="text-2xl">Disability Information</CardTitle>
        <CardDescription className='text-lg'>
          We are committed to creating an inclusive and supportive environment.
          The information you provide below helps us offer the appropriate
          support and make reasonable adjustments where necessary.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
            <FormField
              control={form.control}
              name="hasDisability"
              render={({ field }) => (
                <FormItem className="py-2">
                  <div className="flex flex-col space-y-3 sm:flex-row sm:items-center sm:space-x-6 sm:space-y-0">
                    <FormLabel className="text-lg font-medium">
                      <div>

                      Do you have any known disability?{' '}
                      <span className="text-red-500">*</span>
                      </div>

                      <HelperTooltip text="Let us know if you consider yourself to have a disability under the Equality Act 2010." />

                    </FormLabel>

                    <div className="flex space-x-6">
                      <div className="flex items-center">
                        <Checkbox
                          checked={field.value === true}
                          onCheckedChange={() => field.onChange(true)}
                        />
                        <FormLabel className="ml-2 text-lg">Yes</FormLabel>
                      </div>

                      <div className="flex items-center">
                        <Checkbox
                          checked={field.value === false}
                          onCheckedChange={() => field.onChange(false)}
                        />
                        <FormLabel className="ml-2 text-lg">No</FormLabel>
                      </div>
                    </div>
                  </div>

                  {/* <p className="mt-2 text-md text-gray-400">
                    Let us know if you consider yourself to have a disability
                    under the Equality Act 2010.
                  </p> */}
                  <FormMessage />
                </FormItem>
              )}
            />

            {form.watch('hasDisability') && (
              <FormField
                control={form.control}
                name="disabilityDetails"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel className='text-medicareLink'>
                      <div>

                      Please provide details about your disability{' '}
                      <span className="text-red-500">*</span>
                      </div>
                      <HelperTooltip text="Briefly describe your disability and how it may affect your ability to work or participate. Example: I have dyslexia, which affects my reading speed and short-term memory." />

                    </FormLabel>
                    <FormControl>
                      <Textarea
                        {...field}
                        placeholder="Briefly describe your disability and how it may affect your ability to work or participate."
                        className="min-h-[100px]  border border-gray-300 p-4 text-lg resize-none placeholder:text-gray-400"
                      />
                    </FormControl>
                    {/* <p className="mt-2 text-md text-gray-400">
                      Example: I have dyslexia, which affects my reading speed
                      and short-term memory.
                    </p> */}
                    <FormMessage />
                  </FormItem>
                )}
              />
            )}

            <FormField
              control={form.control}
              name="needsReasonableAdjustment"
              render={({ field }) => (
                <FormItem className="py-2">
                  <div className="flex flex-col space-y-3 sm:flex-row sm:items-center sm:space-x-6 sm:space-y-0">
                    <div className="space-y-1 leading-none">
                      <FormLabel className="text-lg font-medium">
                        <div>

                        Do you require any reasonable adjustments?{' '}
                        <span className="text-red-500">*</span>
                        </div>
                        <HelperTooltip text="Indicate whether you need any changes or accommodations during the application or employment process." />

                      </FormLabel>
                    </div>
                    <div className="flex space-x-6">
                      <div className="flex items-center">
                        <Checkbox
                          checked={field.value === true}
                          onCheckedChange={() => field.onChange(true)}
                        />
                        <FormLabel className="ml-2 text-lg">Yes</FormLabel>
                      </div>

                      <div className="flex items-center">
                        <Checkbox
                          checked={field.value === false}
                          onCheckedChange={() => field.onChange(false)}
                        />
                        <FormLabel className="ml-2 text-lg">No</FormLabel>
                      </div>
                    </div>
                  </div>

                  {/* <p className="mt-2 text-md text-gray-400">
                    Indicate whether you need any changes or accommodations
                    during the application or employment process.
                  </p> */}
                  <FormMessage />
                </FormItem>
              )}
            />

            {form.watch('needsReasonableAdjustment') && (
              <FormField
                control={form.control}
                name="reasonableAdjustmentDetails"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel className='text-medicareLink'>
                      <div>

                      Please provide details about the adjustments needed{' '}
                      <span className="text-red-500">*</span>
                      </div>
                      <HelperTooltip text="Specify what support or adjustments would help you perform at your best. Example: I require additional time during written assessments and access to screen-reading software." />
                    </FormLabel>
                    <FormControl>
                      <Textarea
                        {...field}
                        placeholder="Specify what support or adjustments would help you perform at your best"
                        className="min-h-[100px]  border border-gray-300 p-4 text-lg resize-none placeholder:text-gray-400"
                      />
                    </FormControl>
                    {/* <p className="mt-2 text-md text-gray-400">
                      Example: I require additional time during written
                      assessments and access to screen-reading software.
                    </p> */}
                    <FormMessage />
                  </FormItem>
                )}
              />
            )}

             <div className="flex flex-col gap-3 pt-4  sm:flex-row sm:justify-between">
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
