import { useAuth } from "@/_core/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Switch } from "@/components/ui/switch";
import { useQuery, useMutation } from "convex/react";
import { api } from "../../../convex/_generated/api";
import { UserPlus, Activity, ArrowUpDown, Copy, ExternalLink, ChevronRight, FlaskConical } from "lucide-react";
import { UserMark } from "@/components/illustrations/appMarks";
import { Badge } from "@/components/ui/badge";
import { Link } from "wouter";
import { toast } from "sonner";
import { formatDateEU } from "@/lib/utils";
import { useState, useMemo } from "react";

export default function Admin() {
  const { user, loading: authLoading } = useAuth();
  const users = useQuery(api.admin.getAllUsers);
  const since24h = useMemo(() => Date.now() - 86400 * 1000, []);
  const stats24h = useQuery(api.admin.get24hStats, { since: since24h });
  const platformConfig = useQuery(api.platform.getPlatformConfig);
  const setBetaPhaseActive = useMutation(api.platform.setBetaPhaseActive);
  const isSuperadmin = user?.role === 'superadmin';

  const handleToggleBetaPhase = async (active: boolean) => {
    try {
      await setBetaPhaseActive({ betaPhaseActive: active });
      toast.success(active ? 'Beta phase enabled' : 'Beta phase ended');
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Failed to update beta phase');
    }
  };

  const usersLoading = users === undefined;
  const statsLoading = stats24h === undefined;

  const [sortField, setSortField] = useState<string>('_creationTime');
  const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>('desc');
  const [whitelistOnly, setWhitelistOnly] = useState(false);

  const sortedUsers = useMemo(() => {
    if (!users) return [];
    return [...users].sort((a: any, b: any) => {
      let aVal = a[sortField];
      let bVal = b[sortField];

      if (aVal === undefined || aVal === null) aVal = 0;
      if (bVal === undefined || bVal === null) bVal = 0;

      if (typeof aVal === 'string') aVal = aVal.toLowerCase();
      if (typeof bVal === 'string') bVal = bVal.toLowerCase();

      if (aVal < bVal) return sortDirection === 'asc' ? -1 : 1;
      if (aVal > bVal) return sortDirection === 'asc' ? 1 : -1;
      return 0;
    });
  }, [users, sortField, sortDirection]);

  const whitelistCount = useMemo(
    () => (users ?? []).filter((u: { newsletterWhitelist?: boolean }) => u.newsletterWhitelist === true).length,
    [users],
  );
  const visibleUsers = whitelistOnly
    ? sortedUsers.filter((u: { newsletterWhitelist?: boolean }) => u.newsletterWhitelist === true)
    : sortedUsers;

  const toggleSort = (field: string) => {
    if (sortField === field) {
      setSortDirection(sortDirection === 'asc' ? 'desc' : 'asc');
    } else {
      setSortField(field);
      setSortDirection('asc');
    }
  };

  const handleCopyClerkId = async (clerkId: string) => {
    try {
      if (!clerkId) return;
      await navigator.clipboard.writeText(clerkId);
      toast("Clerk ID copied to clipboard");
    } catch {
      toast.error("Failed to copy Clerk ID");
    }
  };

  const handleOpenClerkDashboard = () => {
    window.open("https://dashboard.clerk.com", "_blank", "noopener,noreferrer");
  };

  if (authLoading || usersLoading || statsLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary"></div>
      </div>
    );
  }

  if (!user || (user.role !== 'admin' && user.role !== 'superadmin')) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Card>
          <CardHeader>
            <CardTitle>Access Denied</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground mb-4">You don't have permission to access this page.</p>
            <Link href="/dashboard">
              <Button>Go to Dashboard</Button>
            </Link>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="container py-8">
      {/* Platform / Beta phase (superadmin master switch) */}
      <Card className="mb-8">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <FlaskConical className="h-4 w-4 text-muted-foreground" />
            Beta Phase
          </CardTitle>
          <CardDescription>
            Global switch. While active, beta testers get course_ai-level access with a
            monthly Energy budget. When ended, beta status no longer grants access &mdash;
            users need a package or an admin tier override.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium">
                Status:{" "}
                <span className={platformConfig?.betaPhaseActive ? "text-[color:var(--ink)]" : "text-muted-foreground"}>
                  {platformConfig === undefined
                    ? "Loading…"
                    : platformConfig.betaPhaseActive
                      ? "Beta phase active"
                      : "Beta phase ended"}
                </span>
              </p>
              {!isSuperadmin && (
                <p className="text-xs text-muted-foreground mt-1">Only a superadmin can change this.</p>
              )}
            </div>
            <Switch
              checked={platformConfig?.betaPhaseActive ?? true}
              onCheckedChange={handleToggleBetaPhase}
              disabled={!isSuperadmin || platformConfig === undefined}
              aria-label="Toggle beta phase"
            />
          </div>
        </CardContent>
      </Card>

      {/* 24h Statistics */}
      <div className="grid gap-4 md:grid-cols-3 mb-8">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Users</CardTitle>
            <UserMark className="h-4 w-4" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats24h?.totalUsers ?? 0}</div>
            <p className="text-xs text-muted-foreground">Registered users</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">New Registrations</CardTitle>
            <UserPlus className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats24h?.registrationsLast24h ?? 0}</div>
            <p className="text-xs text-muted-foreground">Last 24 hours</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Active Users</CardTitle>
            <Activity className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats24h?.activeUsersLast24h ?? 0}</div>
            <p className="text-xs text-muted-foreground">Last 24 hours</p>
          </CardContent>
        </Card>
      </div>

      {/* User Overview Table */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0">
          <CardTitle className="flex items-center gap-2">
            User Management
            <span className="text-sm font-normal text-muted-foreground">({stats24h?.totalUsers ?? 0} Total Users)</span>
          </CardTitle>
          <Button
            type="button"
            variant={whitelistOnly ? "default" : "outline"}
            size="sm"
            onClick={() => setWhitelistOnly((current) => !current)}
          >
            Whitelist ({whitelistCount})
          </Button>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>
                    <Button variant="ghost" size="sm" onClick={() => toggleSort('name')} className="h-8 px-2">
                      Name <ArrowUpDown className="ml-2 h-3 w-3" />
                    </Button>
                  </TableHead>
                  <TableHead>
                    <Button variant="ghost" size="sm" onClick={() => toggleSort('clerkId')} className="h-8 px-2">
                      ID <ArrowUpDown className="ml-2 h-3 w-3" />
                    </Button>
                  </TableHead>
                  <TableHead>
                    <Button variant="ghost" size="sm" onClick={() => toggleSort('email')} className="h-8 px-2">
                      Email <ArrowUpDown className="ml-2 h-3 w-3" />
                    </Button>
                  </TableHead>
                  <TableHead className="hidden md:table-cell">
                    <Button variant="ghost" size="sm" onClick={() => toggleSort('lastActiveDate')} className="h-8 px-2">
                      Last Login <ArrowUpDown className="ml-2 h-3 w-3" />
                    </Button>
                  </TableHead>
                  <TableHead className="hidden md:table-cell">
                    <Button variant="ghost" size="sm" onClick={() => toggleSort('_creationTime')} className="h-8 px-2">
                      Registered <ArrowUpDown className="ml-2 h-3 w-3" />
                    </Button>
                  </TableHead>
                  <TableHead className="text-right">Details</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {visibleUsers.map((u: any) => (
                  <TableRow key={u._id}>
                    <TableCell>
                      <div className="flex items-center gap-3">
                        <Avatar className="h-8 w-8 shrink-0">
                          <AvatarImage src={u.avatarUrl || undefined} alt={u.name || "User"} />
                          <AvatarFallback className="text-xs font-semibold">
                            {(u.name || u.email || "?").charAt(0).toUpperCase()}
                          </AvatarFallback>
                        </Avatar>
                        <div className="min-w-0">
                          <p className="font-medium truncate">{u.name || "N/A"}</p>
                          {u.newsletterWhitelist === true && (
                            <Badge variant="outline" className="mt-1">Whitelist</Badge>
                          )}
                          {u.publicNickname && (
                            <p className="text-xs text-muted-foreground truncate">{u.publicNickname}</p>
                          )}
                        </div>
                      </div>
                    </TableCell>
                    <TableCell>
                      {u.clerkId ? (
                        <div className="flex items-center gap-1 text-xs text-muted-foreground">
                          <span className="max-w-[160px] truncate font-mono" title={String(u.clerkId)}>
                            {u.clerkId}
                          </span>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            className="h-6 w-6 shrink-0"
                            onClick={() => handleCopyClerkId(String(u.clerkId))}
                            title="Copy Clerk ID"
                          >
                            <Copy className="h-3 w-3" />
                          </Button>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            className="h-6 w-6 shrink-0"
                            onClick={handleOpenClerkDashboard}
                            title="Open Clerk Dashboard"
                          >
                            <ExternalLink className="h-3 w-3" />
                          </Button>
                        </div>
                      ) : (
                        <span className="text-xs text-muted-foreground">—</span>
                      )}
                    </TableCell>
                    <TableCell>{u.email || 'N/A'}</TableCell>
                    <TableCell className="hidden md:table-cell">
                      {u.lastActiveDate ? formatDateEU(u.lastActiveDate) : 'Never'}
                    </TableCell>
                    <TableCell className="hidden md:table-cell">
                      {u._creationTime ? formatDateEU(u._creationTime) : '—'}
                    </TableCell>
                    <TableCell className="text-right">
                      <Link href={`/admin/users/${u._id}`}>
                        <Button variant="ghost" size="sm" className="gap-1">
                          Details <ChevronRight className="h-4 w-4" />
                        </Button>
                      </Link>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
