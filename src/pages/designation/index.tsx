import { useState, useEffect, useMemo } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import {
  Edit,
  Plus,
  Loader2,
  Trash2,
  Award,
} from "lucide-react";
import axiosInstance from "@/lib/axios";
import { BlinkingDots } from "@/components/shared/blinking-dots";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/components/ui/use-toast";
import { useEmployeeAccess } from "@/routes/hooks/use-employee-access";

interface DesignationType {
  _id: string;
  title: string;
  description?: string;
}

interface FormState {
  title: string;
  description: string;
}

const emptyForm: FormState = { title: "", description: "" };

const byTitle = (a: DesignationType, b: DesignationType) =>
  a.title.localeCompare(b.title, undefined, { sensitivity: "base" });

export default function DesignationPage() {
  const [designations, setDesignations] = useState<DesignationType[]>([]);
  const [loading, setLoading] = useState(true);

  const [dialogOpen, setDialogOpen] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [selectedDesignation, setSelectedDesignation] = useState<DesignationType | null>(null);
  const [formData, setFormData] = useState<FormState>(emptyForm);
  const [saving, setSaving] = useState(false);

  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [selectedDeleteDesignation, setSelectedDeleteDesignation] = useState<DesignationType | null>(null);
  const [deleting, setDeleting] = useState(false);

  const { toast } = useToast();
  const { canCreate, canEdit, canDelete } = useEmployeeAccess();

  const fetchDesignations = async (showLoader = true) => {
    if (showLoader) setLoading(true);
    try {
      const res = await axiosInstance.get("/designation", { params: { limit: "all" } });
      setDesignations(res.data?.data?.result || []);
    } catch (error) {
      console.error("Failed to fetch designations:", error);
      toast({ title: "Error", description: "Failed to fetch designations.", variant: "destructive" });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDesignations();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const sortedDesignations = useMemo(() => [...designations].sort(byTitle), [designations]);

  /* ---------------------------------------------------------------- */
  /* Dialog                                                            */
  /* ---------------------------------------------------------------- */

  const handleAddNew = () => {
    setIsEditing(false);
    setSelectedDesignation(null);
    setFormData(emptyForm);
    setDialogOpen(true);
  };

  const handleEdit = (designation: DesignationType) => {
    setIsEditing(true);
    setSelectedDesignation(designation);
    setFormData({
      title: designation.title,
      description: designation.description || "",
    });
    setDialogOpen(true);
  };

  const handleDialogClose = () => {
    setDialogOpen(false);
    setFormData(emptyForm);
    setSelectedDesignation(null);
    setIsEditing(false);
  };

  const handleSave = async () => {
    if (!formData.title.trim()) {
      toast({ title: "Validation Error", description: "Title is required.", variant: "destructive" });
      return;
    }

    const payload = {
      title: formData.title.trim(),
      description: formData.description,
    };

    setSaving(true);
    try {
      if (isEditing && selectedDesignation) {
        await axiosInstance.patch(`/designation/${selectedDesignation._id}`, payload);
        toast({ title: "Success", description: "Designation updated successfully." });
      } else {
        await axiosInstance.post("/designation", payload);
        toast({ title: "Success", description: "Designation created successfully." });
      }
      handleDialogClose();
      await fetchDesignations(false);
    } catch (error: any) {
      toast({ title: "Error", description: error.response?.data?.message || "Failed to save designation.", variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteClick = (designation: DesignationType) => {
    setSelectedDeleteDesignation(designation);
    setDeleteDialogOpen(true);
  };

  const handleDeleteConfirm = async () => {
    if (!selectedDeleteDesignation) return;
    setDeleting(true);
    try {
      await axiosInstance.delete(`/designation/${selectedDeleteDesignation._id}`);
      toast({ title: "Success", description: `"${selectedDeleteDesignation.title}" deleted.` });
      setDeleteDialogOpen(false);
      setSelectedDeleteDesignation(null);
      await fetchDesignations(false);
    } catch (error) {
      toast({ title: "Error", description: "Failed to delete designation.", variant: "destructive" });
    } finally {
      setDeleting(false);
    }
  };

  /* ---------------------------------------------------------------- */
  /* Rows                                                              */
  /* ---------------------------------------------------------------- */

  const renderRows = () =>
    sortedDesignations.map((designation) => (
      <TableRow key={designation._id}>
        <TableCell className="text-xs">{designation.title}</TableCell>
        <TableCell className="text-xs">{designation.description || "�"}</TableCell>
        <TableCell className="text-right">
          <div className="flex items-center justify-end gap-2">
            {canEdit("hr", "settings") && (
              <Button variant="default" size="sm" onClick={() => handleEdit(designation)} className="flex items-center gap-2 bg-medicareLink text-white hover:bg-medicareLink/90 text-xs">
                <Edit className="h-4 w-4" /> Edit
              </Button>
            )}
            {canDelete("hr", "settings") && (
              <Button variant="destructive" size="sm" onClick={() => handleDeleteClick(designation)} className="flex items-center gap-2 text-xs">
                <Trash2 className="h-4 w-4" /> Delete
              </Button>
            )}
          </div>
        </TableCell>
      </TableRow>
    ));

  if (loading) {
    return (
      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-6">
          <div>
            <CardTitle className="text-2xl font-bold">Designation Management</CardTitle>
          </div>
        </CardHeader>
        <CardContent>
          <div className="flex items-center justify-center py-12"><BlinkingDots /></div>
        </CardContent>
      </Card>
    );
  }

  return (
    <>
      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-6">
          <div>
            <CardTitle className="text-2xl font-bold">Designation Management</CardTitle>
            <p className="mt-1 text-xs text-black">
              {designations.length} designation{designations.length === 1 ? "" : "s"}            </p>
          </div>
          <div className="flex items-center gap-2">
            {canCreate("hr", "settings") && (
              <Button onClick={() => handleAddNew()} className="flex items-center gap-2 text-xs bg-medicareLink text-white hover:bg-medicareLink/90">
                <Plus className="h-4 w-4" /> Add Designation
              </Button>
            )}
          </div>
        </CardHeader>
        <CardContent>
          {designations.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-12 text-center">
              <div className="rounded-full bg-gray-100 p-4 mb-4">
                <Award className="h-12 w-12 text-black" />
              </div>
              <h3 className="text-lg font-semibold text-black mb-1">No designations found</h3>
              <p className="text-black mb-4">Get started by adding your first designation.</p>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="text-xs">Title</TableHead>
                  <TableHead className="text-xs">Description</TableHead>
                  <TableHead className="text-right text-xs">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>{renderRows()}</TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <Dialog open={dialogOpen} onOpenChange={(open) => (open ? setDialogOpen(true) : handleDialogClose())}>
        <DialogContent className="sm:max-w-[425px]">
          <DialogHeader>
            <DialogTitle className="text-lg">{isEditing ? "Edit Designation" : "Add Designation"}</DialogTitle>
            <DialogDescription className="text-xs">
              {isEditing ? "Update the designation details below." : "Enter the details for the new designation."}
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 py-4">
            <div className="grid gap-2">
              <Label htmlFor="title" className="text-xs">Title <span className="text-red-500">*</span></Label>
              <Input id="title" value={formData.title} onChange={(e) => setFormData({ ...formData, title: e.target.value })} className="text-xs" placeholder="Enter designation title" />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="description" className="text-xs">Description</Label>
              <Input id="description" value={formData.description} onChange={(e) => setFormData({ ...formData, description: e.target.value })} className="text-xs" placeholder="Enter description (optional)" />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={handleDialogClose} disabled={saving} className="text-xs">Cancel</Button>
            <Button onClick={handleSave} disabled={saving} className="text-xs bg-medicareLink text-white hover:bg-medicareLink/90">
              {saving ? <><Loader2 className="mr-2 h-3 w-3 animate-spin" /> {isEditing ? "Updating..." : "Creating..."}</> : isEditing ? "Update" : "Create"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Are you sure?</AlertDialogTitle>
            <AlertDialogDescription>
              This will permanently delete <span className="font-semibold">"{selectedDeleteDesignation?.title}"</span>.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleting} className="text-xs">Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleDeleteConfirm} disabled={deleting} className="bg-destructive text-destructive-foreground hover:bg-destructive/90 text-xs">
              {deleting ? <><Loader2 className="mr-2 h-3 w-3 animate-spin" /> Deleting...</> : "Delete"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
