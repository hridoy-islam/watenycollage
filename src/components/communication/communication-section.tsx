import { useState, useEffect } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import * as z from "zod";
import axiosInstance from "@/lib/axios";
import moment from "@/lib/moment-setup";
import Select from "react-select";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { FileText, Send, Eye, Loader2 } from "lucide-react";
import { useToast } from "@/components/ui/use-toast";
import { useSelector } from "react-redux";
import { EmailLogDialog } from "@/components/email/email-log-dialog";
import { EmailRenderPreview } from "@/components/email/email-render-preview";

const customSelectStyles = {
  control: (base: any, state: any) => ({
    ...base,
    minHeight: '36px',
    fontSize: '14px',
    borderRadius: '0.375rem',
    borderColor: state.isFocused ? '#000' : '#e5e7eb',
    boxShadow: state.isFocused ? '0 0 0 1px #000' : 'none',
    '&:hover': {
      borderColor: state.isFocused ? '#000' : '#d1d5db'
    }
  }),
  valueContainer: (base: any) => ({
    ...base,
    padding: '0 12px',
  }),
  input: (base: any) => ({
    ...base,
    margin: '0',
    padding: '0',
  }),
  placeholder: (base: any) => ({
    ...base,
    color: '#9ca3af'
  }),
  menu: (base: any) => ({
    ...base,
    fontSize: '14px',
    zIndex: 50
  }),
  option: (base: any, state: any) => ({
    ...base,
    backgroundColor: state.isSelected
      ? '#0f172a'
      : state.isFocused
      ? '#f1f5f9'
      : 'white',
    color: state.isSelected ? 'white' : '#0f172a',
    cursor: 'pointer',
    '&:active': {
      backgroundColor: state.isSelected ? '#0f172a' : '#e2e8f0'
    }
  }),
  indicatorSeparator: () => ({ display: 'none' }),
};

const formSchema = z.object({
  emailConfigId: z.string(),
  emailDraft: z.string().optional(),
  subject: z.string().min(1, "Subject is required"),
  body: z.string().min(1, "Body is required"),
});

// The sender is only asked for when the composer shows the From field.
const senderRequiredSchema = formSchema.extend({
  emailConfigId: z.string().min(1, "Sender configuration is required"),
});

/**
 * The Communication tab: everything this person has been emailed, by hand and
 * automated, and a composer to send them another.
 *
 * `recipient` is any record the email API can address - a student or
 * employee User, an applicant or a job applicant. The history follows the
 * person across records (applicant -> student, job applicant -> employee).
 * `applicationId` narrows a student/applicant's manual mail to one
 * application and fills in the course placeholders when sending.
 * `defaultSender` hides the From field and sends from the default
 * address - used for employees and job applicants.
 */
interface CommunicationSectionProps {
  recipient: any;
  applicationId?: string;
  defaultSender?: boolean;
}

export function CommunicationSection({
  recipient,
  applicationId,
  defaultSender = false,
}: CommunicationSectionProps) {
  const [logs, setLogs] = useState<any[]>([]);
  const [emailConfigs, setEmailConfigs] = useState<any[]>([]);
  const [emailDrafts, setEmailDrafts] = useState<any[]>([]);
  const appId = applicationId;
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [selectedLog, setSelectedLog] = useState<any | null>(null);
  
  const [isLoading, setIsLoading] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [searchQuery] = useState("");
  const [statusFilter] = useState("all");
  const { user } = useSelector((state: any) => state.auth);
  const { toast } = useToast();

  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(defaultSender ? formSchema : senderRequiredSchema),
    defaultValues: {
      emailConfigId: "",
      emailDraft: "",
      subject: "",
      body: "",
    },
  });

  const fetchData = async () => {
    setIsLoading(true);
    try {
      const [logsRes, configsRes, draftsRes] = await Promise.all([
        // Everything this person was sent from here.
        axiosInstance.get("/email", {
          params: { userId: recipient?._id, limit: "all" },
        }),
        // Medicare Link sends from its one default account, so there are no
        // sender configs to choose from unless a sender has to be picked.
        defaultSender
          ? Promise.resolve({ data: { data: { result: [] } } })
          : axiosInstance.get("/email-configs?limit=all"),
        axiosInstance.get("/email-drafts?limit=all"),
      ]);

      setLogs(logsRes.data?.data?.result || logsRes.data?.data || []);
      setEmailConfigs(configsRes.data?.data?.result || []);
      setEmailDrafts(draftsRes.data?.data?.result || []);
    } catch (error) {
      console.error("Error fetching data:", error);
      toast({
        title: "Error",
        description: "Failed to fetch communication data.",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (recipient?._id) {
      fetchData();
    }
  }, [recipient?._id]);

  const handleDraftChange = (emailDraft: string) => {
    const selectedDraft = emailDrafts.find((draft) => draft._id === emailDraft);
    if (selectedDraft) {
      form.setValue("subject", selectedDraft.subject || "");
      form.setValue("body", selectedDraft.body || "");
      form.setValue("emailDraft", emailDraft);
    }
  };

  const handleSubmit = async (values: z.infer<typeof formSchema>) => {
    setIsSubmitting(true);
    try {
      const payload = {
        // Left out, the API sends from its default account.
        ...(!defaultSender && values.emailConfigId && { emailConfigId: values.emailConfigId }),
        subject: values.subject,
        body: values.body,
        userId: recipient._id,
        issuedBy: user._id,
        emailType: "normal",
        applicationId: appId,
        ...(values.emailDraft && { emailDraft: values.emailDraft }),
      };

      await axiosInstance.post("/email", payload);
      
      toast({ title: "Success", description: "Email sent successfully." });
      setIsDialogOpen(false);
      form.reset();
      fetchData();
    } catch (error) {
      console.error("Error sending email:", error);
      toast({
        title: "Error",
        description: "Failed to send email. Please try again.",
        variant: "destructive",
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const filteredLogs = logs.filter((item) => {
    const matchesSearch =
      item.subject?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (item.senderEmail || item.emailConfigId?.email)?.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesStatus = statusFilter === "all" || item.status === statusFilter;
    return matchesSearch && matchesStatus;
  });

  const getStatusBadge = (status: string) => {
    const variants: Record<string, string> = {
      sent: "bg-green-100 text-green-800",
      pending: "bg-yellow-100 text-yellow-800",
      failed: "bg-red-100 text-red-800",
    };
    return <Badge className={variants[status] || "bg-gray-100 text-black"}>{status}</Badge>;
  };

  const emailConfigOptions = emailConfigs.map((config) => ({
    value: config._id,
    label: config.email,
  }));

  const draftOptions = emailDrafts.map((draft) => ({
    value: draft._id,
    label: draft.subject,
  }));


  return (
    <div className="space-y-6 text-sm">
      <div className="flex justify-end gap-4">
        <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
          <DialogTrigger asChild>
            <Button className="bg-medicareLink hover:bg-medicareLink/90 text-white">
              <FileText className="mr-2 h-4 w-4" />
              Send Communication
            </Button>
          </DialogTrigger>
          <DialogContent className="flex h-[92vh] w-[95vw] max-w-7xl flex-col">
            <DialogHeader>
              <DialogTitle>Send Communication</DialogTitle>
              <DialogDescription>
                Compose and send an email to {recipient?.email}
              </DialogDescription>
            </DialogHeader>
            <div className="grid min-h-0 flex-1 gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
              <div className="min-h-0 overflow-y-auto px-1">
                <Form {...form}>
                  <form onSubmit={form.handleSubmit(handleSubmit)} className="space-y-4">
                    <div className={`grid gap-4 ${defaultSender ? "grid-cols-1" : "grid-cols-2"}`}>
                      {!defaultSender && (
                      <FormField
                        control={form.control}
                        name="emailConfigId"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>From (Sender Config) <span className="text-red-500">*</span></FormLabel>
                            <FormControl>
                              <Select
                                options={emailConfigOptions}
                                value={emailConfigOptions.find(opt => opt.value === field.value) || null}
                                onChange={(option: any) => field.onChange(option?.value || "")}
                                placeholder="Select sender email"
                                styles={customSelectStyles}
                              />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                      )}
                      <FormField
                        control={form.control}
                        name="emailDraft"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Template / Draft</FormLabel>
                            <FormControl>
                              <Select
                                options={draftOptions}
                                value={draftOptions.find(opt => opt.value === field.value) || null}
                                onChange={(option: any) => {
                                  const val = option?.value || "";
                                  field.onChange(val);
                                  handleDraftChange(val);
                                }}
                                placeholder="Select a template"
                                isClearable
                                styles={customSelectStyles}
                              />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                    </div>
                    <FormField
                      control={form.control}
                      name="subject"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Subject <span className="text-red-500">*</span></FormLabel>
                          <FormControl>
                            <Input placeholder="Enter email subject" {...field} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={form.control}
                      name="body"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Body <span className="text-red-500">*</span></FormLabel>
                          <FormControl>
                            <Textarea
                              placeholder="Enter email content"
                              className="min-h-[320px]"
                              {...field}
                            />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <DialogFooter>
                      <Button type="button" variant="outline" onClick={() => setIsDialogOpen(false)}>
                        Cancel
                      </Button>
                      <Button type="submit" disabled={isSubmitting} className="bg-medicareLink text-white hover:bg-medicareLink/90">
                        {isSubmitting ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Send className="mr-2 h-4 w-4" />}
                        {isSubmitting ? "Sending..." : "Send Email"}
                      </Button>
                    </DialogFooter>
                  </form>
                </Form>
              </div>
              <EmailRenderPreview
                subject={form.watch("subject")}
                body={form.watch("body")}
                userId={recipient?._id}
                applicantId={appId}
                emailType="normal"
              />
            </div>
          </DialogContent>
        </Dialog>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Communication Log</CardTitle>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="flex justify-center py-8">
              <Loader2 className="h-8 w-8 animate-spin text-black" />
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>From</TableHead>
                  <TableHead>Subject</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead>Sent At</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredLogs.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={6} className="text-center text-black py-8">
                      No communications found.
                    </TableCell>
                  </TableRow>
                ) : (
                  filteredLogs.map((log) => (
                    <TableRow
                      key={log._id}
                      onClick={() => setSelectedLog(log)}
                      className="cursor-pointer"
                    >
                      <TableCell className="font-medium">
                        {log.senderEmail || log.emailConfigId?.email || "—"}
                      </TableCell>
                      <TableCell>{log.subject}</TableCell>
                      <TableCell>
                        {log.source === "automated" ? (
                          <Badge className="bg-blue-100 text-blue-800">Automated</Badge>
                        ) : (
                          <Badge className="bg-gray-100 text-black">Manual</Badge>
                        )}
                      </TableCell>
                      <TableCell>
                        {log.createdAt
                          ? moment(log.createdAt).tz("Europe/London").format("MMM D, YYYY, h:mm A")
                          : "N/A"}
                      </TableCell>
                      <TableCell>{getStatusBadge(log.status)}</TableCell>
                      <TableCell className="text-right">
                        <Button
                          size="sm"
                          onClick={(e) => {
                            // the row opens it too - don't open it twice
                            e.stopPropagation();
                            setSelectedLog(log);
                          }}
                          title="View Details"
                        >
                          <Eye className="h-4 w-4" />
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>


      {/* Log Details Viewer Dialog */}

      <EmailLogDialog

        log={selectedLog}

        to={recipient?.email}

        onClose={() => setSelectedLog(null)}

      />
    </div>
  ); 
}