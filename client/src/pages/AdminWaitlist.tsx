import { useAuth } from "@/_core/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { useQuery, useMutation } from "convex/react";
import { api } from "../../../convex/_generated/api";
import type { Doc, Id } from "../../../convex/_generated/dataModel";
import { Mail, CheckCircle, Bell, Loader2, Download, Trash2 } from "lucide-react";
import { ClockMark, UserMark } from "@/components/illustrations/appMarks";
import { toast } from "sonner";
import { useState, useEffect } from "react";
import { formatDateEU, formatDateTimeEU, formatTimeEU } from "@/lib/utils";
import { useTranslation } from "react-i18next";

type WaitlistEntry = Doc<"waitlist">;

export default function AdminWaitlist() {
  const { user, loading: authLoading } = useAuth();
  const { t } = useTranslation();
  const waitlistEntries = useQuery(api.waitlist.getAll) as WaitlistEntry[] | undefined;
  const stats = useQuery(api.waitlist.getStats);
  const notifyAllMutation = useMutation(api.waitlist.notifyAll);
  const removeMutation = useMutation(api.waitlist.remove);
  const markAsViewedMutation = useMutation(api.waitlist.markAllPendingAsViewed);
  const resendConfirmationMutation = useMutation(api.waitlist.resendConfirmationEmail);

  const [isNotifying, setIsNotifying] = useState(false);
  const [deletingId, setDeletingId] = useState<Id<"waitlist"> | null>(null);
  const [resendingId, setResendingId] = useState<Id<"waitlist"> | null>(null);

  // Markiere alle pending Einträge als gesehen beim Laden der Seite
  useEffect(() => {
    if (!authLoading && user && (user.role === 'admin' || user.role === 'superadmin')) {
      markAsViewedMutation().catch((err: unknown) => {
        console.error('Failed to mark waitlist as viewed:', err);
      });
    }
  }, [authLoading, user?.role]);

  // Check if user is admin
  if (authLoading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  if (!user || (user.role !== "admin" && user.role !== "superadmin")) {
    return (
      <div className="container py-8">
        <Card>
          <CardHeader>
            <CardTitle>{t("admin.common.accessDenied.title")}</CardTitle>
            <CardDescription>{t("admin.common.accessDenied.desc")}</CardDescription>
          </CardHeader>
        </Card>
      </div>
    );
  }

  const handleNotifyAll = async () => {
    setIsNotifying(true);
    try {
      const result = await notifyAllMutation();
      const ok = t("admin.waitlist.toast.notified", { count: result.successCount });
      const failed =
        result.errorCount > 0 ? ` ${t("admin.waitlist.toast.notifiedFailed", { count: result.errorCount })}` : "";
      toast.success(`${ok}${failed}`);
    } catch (error: any) {
      console.error("[AdminWaitlist] Error notifying users:", error);
      toast.error(error.message || t("admin.waitlist.toast.notifyFailed"));
    } finally {
      setIsNotifying(false);
    }
  };

  const handleDelete = async (waitlistId: Id<"waitlist">, email: string) => {
    setDeletingId(waitlistId);
    try {
      await removeMutation({ waitlistId });
      toast.success(t("admin.waitlist.toast.deleted", { email }));
    } catch (error: any) {
      console.error("[AdminWaitlist] Error deleting entry:", error);
      toast.error(error.message || t("admin.waitlist.toast.deleteFailed"));
    } finally {
      setDeletingId(null);
    }
  };

  const handleResendConfirmation = async (waitlistId: Id<"waitlist">, email: string) => {
    setResendingId(waitlistId);
    try {
      const result: any = await resendConfirmationMutation({ waitlistId });
      if (result?.success) {
        toast.success(`Confirmation email resent to ${email}`);
        return;
      }

      if (result?.reason === "rate_limited") {
        const nextAt =
          typeof result?.nextAllowedAt === "number"
            ? formatDateTimeEU(result.nextAllowedAt)
            : null;
        toast.warning(
          nextAt
            ? `Resend rate-limited. Try again after ${nextAt}.`
            : "Resend rate-limited. Please try again later."
        );
        return;
      }

      if (result?.reason === "not_pending") {
        toast("This entry is no longer pending.");
        return;
      }

      toast.error("Failed to resend confirmation email.");
    } catch (error: any) {
      console.error("[AdminWaitlist] Error resending confirmation email:", error);
      toast.error(error?.message || "Failed to resend confirmation email.");
    } finally {
      setResendingId(null);
    }
  };

  const handleExportCSV = () => {
    if (!waitlistEntries || waitlistEntries.length === 0) {
      toast.error(t("admin.waitlist.toast.noDataToExport"));
      return;
    }

    const headers = ["Email", "Name", "Status", "Wants Waitlist Updates", "Created At", "Confirmed At", "Notified At"];
    const rows = waitlistEntries.map((entry) => [
      entry.email,
      entry.name || "",
      entry.status,
      entry.wantsWaitlistUpdates ? "yes" : "no",
      formatDateTimeEU(entry.createdAt),
      entry.confirmedAt ? formatDateTimeEU(entry.confirmedAt) : "",
      entry.notifiedAt ? formatDateTimeEU(entry.notifiedAt) : "",
    ]);

    const csvContent = [
      headers.join(","),
      ...rows.map((row) => row.map((cell) => `"${cell}"`).join(",")),
    ].join("\n");

    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const link = document.createElement("a");
    const url = URL.createObjectURL(blob);
    link.setAttribute("href", url);
    link.setAttribute("download", `waitlist_${new Date().toISOString().split("T")[0]}.csv`);
    link.style.visibility = "hidden";
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    toast.success(t("admin.waitlist.toast.csvExported"));
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "pending":
        return <Badge variant="outline" className="bg-[color:var(--gold-soft)] text-[color:var(--ink)] border-[color:var(--line-soft)]"><ClockMark className="h-3 w-3 mr-1" />Pending</Badge>;
      case "confirmed":
        return <Badge variant="outline" className="bg-[color:var(--green-soft)] text-[color:var(--ink)] border-[color:var(--line-soft)]"><CheckCircle className="h-3 w-3 mr-1" />Confirmed</Badge>;
      case "notified":
        return <Badge variant="outline" className="bg-[color:var(--blue-soft)] text-[color:var(--ink)] border-[color:var(--line-soft)]"><Bell className="h-3 w-3 mr-1" />Notified</Badge>;
      default:
        return <Badge variant="outline">{status}</Badge>;
    }
  };

  const confirmedCount = stats?.confirmed || 0;
  const hasConfirmedUsers = confirmedCount > 0;

  return (
    <div className="container py-8 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">Waitlist Management</h1>
          <p className="text-muted-foreground">Manage users waiting for Beta launch</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={handleExportCSV} disabled={!waitlistEntries || waitlistEntries.length === 0}>
            <Download className="h-4 w-4 mr-2" />
            Export CSV
          </Button>
          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button
                disabled={!hasConfirmedUsers || isNotifying}
                className="bg-primary hover:bg-primary/90"
              >
                {isNotifying ? (
                  <>
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                    Notifying...
                  </>
                ) : (
                  <>
                    <Bell className="h-4 w-4 mr-2" />
                    Notify All ({confirmedCount})
                  </>
                )}
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Notify All Confirmed Users?</AlertDialogTitle>
                <AlertDialogDescription>
                  This will send the Beta Launch email to all {confirmedCount} confirmed users on the waitlist.
                  This action cannot be undone.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Cancel</AlertDialogCancel>
                <AlertDialogAction onClick={handleNotifyAll}>
                  Send Emails
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </div>
      </div>

      {/* Statistics Cards */}
      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total</CardTitle>
            <UserMark className="h-4 w-4" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats?.total || 0}</div>
            <p className="text-xs text-muted-foreground">All waitlist entries</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Pending</CardTitle>
            <ClockMark className="h-4 w-4" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats?.pending || 0}</div>
            <p className="text-xs text-muted-foreground">Awaiting confirmation</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Confirmed</CardTitle>
            <CheckCircle className="h-4 w-4 text-[color:var(--ink)]" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats?.confirmed || 0}</div>
            <p className="text-xs text-muted-foreground">Ready to notify</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Notified</CardTitle>
            <Bell className="h-4 w-4 text-[color:var(--ink)]" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats?.notified || 0}</div>
            <p className="text-xs text-muted-foreground">Beta launch sent</p>
          </CardContent>
        </Card>
      </div>

      {/* Waitlist Table */}
      <Card>
        <CardHeader>
          <CardTitle>Waitlist Entries</CardTitle>
          <CardDescription>All users who have registered for the waitlist</CardDescription>
        </CardHeader>
        <CardContent>
          {!waitlistEntries ? (
            <div className="flex justify-center py-8">
              <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
            </div>
          ) : waitlistEntries.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              <Mail className="h-12 w-12 mx-auto mb-4 opacity-50" />
              <p>No waitlist entries yet</p>
            </div>
          ) : (
            <div className="rounded-md border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Email</TableHead>
                    <TableHead>Name</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Updates</TableHead>
                    <TableHead>Created</TableHead>
                    <TableHead>Confirmed</TableHead>
                    <TableHead>Notified</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {waitlistEntries.map((entry) => (
                    <TableRow key={entry._id}>
                      <TableCell className="font-medium">{entry.email}</TableCell>
                      <TableCell>{entry.name || "-"}</TableCell>
                      <TableCell>{getStatusBadge(entry.status)}</TableCell>
                      <TableCell>
                        {entry.wantsWaitlistUpdates ? (
                          <Badge variant="outline" className="bg-[color:var(--purple-soft)] text-[color:var(--ink)] border-[color:var(--line-soft)]">
                            Yes
                          </Badge>
                        ) : (
                          <Badge variant="secondary">No</Badge>
                        )}
                      </TableCell>
                      <TableCell className="text-sm text-muted-foreground">
                        <div>{formatDateEU(entry.createdAt)}</div>
                        <div className="text-xs text-muted-foreground/80">
                          {formatTimeEU(entry.createdAt)}
                        </div>
                      </TableCell>
                      <TableCell className="text-sm text-muted-foreground">
                        {entry.confirmedAt ? (
                          <>
                            <div>{formatDateEU(entry.confirmedAt)}</div>
                            <div className="text-xs text-muted-foreground/80">
                              {formatTimeEU(entry.confirmedAt)}
                            </div>
                          </>
                        ) : (
                          "-"
                        )}
                      </TableCell>
                      <TableCell className="text-sm text-muted-foreground">
                        {entry.notifiedAt ? formatDateEU(entry.notifiedAt) : "-"}
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex justify-end gap-1">
                          {entry.status === "pending" ? (
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => handleResendConfirmation(entry._id, entry.email)}
                              disabled={resendingId === entry._id}
                              title="Resend confirmation email"
                              className="text-muted-foreground hover:text-foreground"
                            >
                              {resendingId === entry._id ? (
                                <Loader2 className="h-4 w-4 animate-spin" />
                              ) : (
                                <Mail className="h-4 w-4" />
                              )}
                            </Button>
                          ) : null}
                          <AlertDialog>
                          <AlertDialogTrigger asChild>
                            <Button
                              variant="ghost"
                              size="sm"
                              disabled={deletingId === entry._id}
                              className="text-[color:var(--ink)] hover:text-[color:var(--ink)] hover:bg-[color:var(--red-soft)]"
                            >
                              {deletingId === entry._id ? (
                                <Loader2 className="h-4 w-4 animate-spin" />
                              ) : (
                                <Trash2 className="h-4 w-4" />
                              )}
                            </Button>
                          </AlertDialogTrigger>
                          <AlertDialogContent>
                            <AlertDialogHeader>
                              <AlertDialogTitle>Delete Waitlist Entry?</AlertDialogTitle>
                              <AlertDialogDescription>
                                Are you sure you want to delete <strong>{entry.email}</strong> from the waitlist?
                                This action cannot be undone.
                              </AlertDialogDescription>
                            </AlertDialogHeader>
                            <AlertDialogFooter>
                              <AlertDialogCancel>Cancel</AlertDialogCancel>
                              <AlertDialogAction
                                onClick={() => handleDelete(entry._id, entry.email)}
                                className="bg-[color:var(--red-deep)] hover:bg-[color:var(--red-deep)]"
                              >
                                Yes, Delete
                              </AlertDialogAction>
                            </AlertDialogFooter>
                          </AlertDialogContent>
                          </AlertDialog>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
