import { useEffect, useState } from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Badge } from "@/components/ui/badge"
import { Plus, Edit, Trash2, Search, Calendar, User, Loader2 } from "lucide-react"
import Select from "react-select"
import axiosInstance from "@/lib/axios"
import { useToast } from "@/components/ui/use-toast"
import { useSelector } from "react-redux"
import moment from "moment"
import { useEmployeeAccess } from "@/routes/hooks/use-employee-access"

interface Note {
  _id: string
  title: string
  description: string
  category: string
  submittedBy: any
  studentId?: string
  applicantId?: string
  employeeId?: string
  jobApplicantId?: string
  createdAt: string
  updatedAt: string
}

type NoteOwnerField = "studentId" | "applicantId" | "employeeId" | "jobApplicantId"

/**
 * Notes on one record - a student, applicant, employee or job applicant.
 * `ownerField` says which, `ownerId` is that record's id. `permission` is the
 * access-control item that gates adding, editing and deleting here.
 *
 * A student's list also carries the notes taken while they were an applicant,
 * and an employee's the ones taken while they were a job applicant; those are
 * badged so it is clear where they came from.
 */
interface NotesSectionProps {
  ownerField: NoteOwnerField
  ownerId?: string
  permission: {
    module: "sms" | "hr"
    item: "studentNote" | "applicantNote" | "employeeNote" | "jobApplicantNote"
  }
}

const carriedOverBadge: Partial<Record<NoteOwnerField, { from: NoteOwnerField; label: string }>> = {
  studentId: { from: "applicantId", label: "Admission" },
  employeeId: { from: "jobApplicantId", label: "Recruitment" },
}

const categoryOptions = [
  { value: "general", label: "General" },
  { value: "academic", label: "Academic" },
  { value: "personal", label: "Personal" },
  { value: "urgent", label: "Urgent" },
]

const customSelectStyles = {
  control: (base: any, state: any) => ({
    ...base,
    minHeight: '36px',
    fontSize: '14px',
    borderRadius: '0.375rem',
    borderColor: state.isFocused ? '#000' : '#e5e7eb',
    boxShadow: state.isFocused ? '0 0 0 1px #000' : 'none',
    '&:hover': { borderColor: state.isFocused ? '#000' : '#d1d5db' }
  }),
  menu: (base: any) => ({ ...base, fontSize: '14px', zIndex: 50 }),
  option: (base: any, state: any) => ({
    ...base,
    backgroundColor: state.isSelected ? '#0f172a' : state.isFocused ? '#f1f5f9' : 'white',
    color: state.isSelected ? 'white' : '#0f172a',
    cursor: 'pointer',
  }),
  indicatorSeparator: () => ({ display: 'none' }),
}

export function NotesSection({ ownerField, ownerId, permission }: NotesSectionProps) {
  const ownerParams = { [ownerField]: ownerId }
  const badge = carriedOverBadge[ownerField]
  const [notes, setNotes] = useState<Note[]>([])
  const [loading, setLoading] = useState(true)
  const [searchQuery, setSearchQuery] = useState("")
  const [isDialogOpen, setIsDialogOpen] = useState(false)
  const [editingNote, setEditingNote] = useState<Note | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [noteForm, setNoteForm] = useState({ title: "", description: "", category: "general" })
  const { user } = useSelector((state: any) => state.auth)
  const { toast } = useToast()
  const { canCreate, canEdit, canDelete } = useEmployeeAccess()

  const fetchNotes = async () => {
    if (!ownerId) return
    setLoading(true)
    try {
      const res = await axiosInstance.get("/notes", { params: { ...ownerParams, limit: "all" } })
      setNotes(res.data?.data?.result || res.data?.data || [])
    } catch (error) {
      console.error("Error fetching notes:", error)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (ownerId) fetchNotes()
  }, [ownerId])

  const filteredNotes = notes.filter(
    (note) =>
      note.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      note.description.toLowerCase().includes(searchQuery.toLowerCase()),
  )

  const handleSaveNote = async () => {
    if (!noteForm.title || !noteForm.description) {
      toast({ title: "Error", description: "Title and content are required.", variant: "destructive" })
      return
    }

    setIsSubmitting(true)
    try {
      if (editingNote) {
        await axiosInstance.patch(`/notes/${editingNote._id}`, {
          title: noteForm.title,
          description: noteForm.description,
          category: noteForm.category,
        })
        toast({ title: "Success", description: "Note updated." })
      } else {
        await axiosInstance.post("/notes", {
          title: noteForm.title,
          description: noteForm.description,
          category: noteForm.category,
          submittedBy: user?._id,
          ...ownerParams,
        })
        toast({ title: "Success", description: "Note created." })
      }

      setIsDialogOpen(false)
      setEditingNote(null)
      setNoteForm({ title: "", description: "", category: "general" })
      fetchNotes()
    } catch (error) {
      console.error("Error saving note:", error)
      toast({ title: "Error", description: "Failed to save note.", variant: "destructive" })
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleEditNote = (note: Note) => {
    setEditingNote(note)
    setNoteForm({ title: note.title, description: note.description, category: note.category })
    setIsDialogOpen(true)
  }

  const handleDeleteNote = async (noteId: string) => {
    try {
      await axiosInstance.delete(`/notes/${noteId}`)
      setNotes((prev) => prev.filter((n) => n._id !== noteId))
      toast({ title: "Success", description: "Note deleted." })
    } catch (error) {
      console.error("Error deleting note:", error)
      toast({ title: "Error", description: "Failed to delete note.", variant: "destructive" })
    }
  }
const getCategoryBadge = (category: string) => {
  const variants: Record<string, string> = {
    general: "bg-gray-100 text-black",
    academic: "bg-blue-100 text-blue-800",
    personal: "bg-green-100 text-green-800",
    urgent: "bg-red-100 text-red-800",
  };

  const formattedCategory =
    category.charAt(0).toUpperCase() + category.slice(1);

  return (
    <Badge className={variants[category] || variants.general}>
      {formattedCategory}
    </Badge>
  );
};

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-black h-4 w-4" />
          <Input
            placeholder="Search notes..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-10"
          />
        </div>

        <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
          {canCreate(permission.module, permission.item) && (
          <DialogTrigger asChild>
            <Button
              onClick={() => {
                setEditingNote(null)
                setNoteForm({ title: "", description: "", category: "general" })
              }}
            >
              <Plus className="mr-2 h-4 w-4" />
              Add Note
            </Button>
          </DialogTrigger>
          )}
          <DialogContent className="max-w-2xl">
            <DialogHeader>
              <DialogTitle>{editingNote ? "Edit Note" : "Add New Note"}</DialogTitle>
            </DialogHeader>
            <div className="space-y-4">
              <div>
                <Label htmlFor="note-title">Title</Label>
                <Input
                  id="note-title"
                  value={noteForm.title}
                  onChange={(e) => setNoteForm((prev) => ({ ...prev, title: e.target.value }))}
                  placeholder="Enter note title"
                />
              </div>
              <div>
                <Label htmlFor="note-category">Category</Label>
                <Select
                  inputId="note-category"
                  options={categoryOptions}
                  value={categoryOptions.find((o) => o.value === noteForm.category)}
                  onChange={(option: any) =>
                    setNoteForm((prev) => ({ ...prev, category: option?.value || "general" }))
                  }
                  placeholder="Select category"
                  styles={customSelectStyles}
                />
              </div>
              <div>
                <Label htmlFor="note-content">Content</Label>
                <Textarea
                  id="note-content"
                  value={noteForm.description}
                  onChange={(e) => setNoteForm((prev) => ({ ...prev, description: e.target.value }))}
                  placeholder="Enter note content"
                  rows={8}
                />
              </div>
              <Button onClick={handleSaveNote} className="w-full" disabled={isSubmitting}>
                {isSubmitting ? (
                  <div className="flex items-center gap-2">
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Saving...
                  </div>
                ) : (
                  editingNote ? "Update Note" : "Save Note"
                )}
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>

      <div className="grid gap-4">
        {loading ? (
          <Card>
            <CardContent className="flex justify-center py-8">
              <Loader2 className="h-8 w-8 animate-spin text-black" />
            </CardContent>
          </Card>
        ) : filteredNotes.length === 0 ? (
          <Card>
            <CardContent className="text-center py-8">
              <p className="">No notes found</p>
            </CardContent>
          </Card>
        ) : (
          filteredNotes.map((note) => (
            <Card key={note._id}>
              <CardHeader className="pb-3">
                <div className="flex justify-between items-start">
                  <div className="space-y-2">
                    <CardTitle className="text-lg">{note.title}</CardTitle>
                    <div className="flex items-center gap-4 text-sm ">
                      <div className="flex items-center gap-1">
                        <User className="h-4 w-4" />
                        {note.submittedBy?.name || note.submittedBy || "Unknown"}
                      </div>
                      <div className="flex items-center gap-1">
                        <Calendar className="h-4 w-4" />
                        {moment(note.createdAt).format("DD MMM YYYY")}
                      </div>
                      {getCategoryBadge(note.category)}
                      {badge && note[badge.from] && (
                        <Badge className="bg-amber-100 text-amber-800">{badge.label}</Badge>
                      )}
                    </div>
                  </div>
                  <div className="flex gap-2">
                    {canEdit(permission.module, permission.item) && (
                      <Button variant="ghost" size="sm" onClick={() => handleEditNote(note)}>
                        <Edit className="h-4 w-4" />
                      </Button>
                    )}
                    {canDelete(permission.module, permission.item) && (
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => handleDeleteNote(note._id)}
                        className="text-red-600 hover:text-red-700"
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    )}
                  </div>
                </div>
              </CardHeader>
              <CardContent>
                <p className="text-sm leading-relaxed">{note.description}</p>
                {note.updatedAt !== note.createdAt && (
                  <p className="text-xs  mt-2">
                    Last modified: {moment(note.updatedAt).format("DD MMM YYYY")}
                  </p>
                )}
              </CardContent>
            </Card>
          ))
        )}
      </div>
    </div>
  )
}