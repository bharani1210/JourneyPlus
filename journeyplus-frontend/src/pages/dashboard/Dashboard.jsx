import React from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../../lib/auth-context";
import {
  useTrips,
  useAdvances,
  useClaims,
  usePendingUsers,
  useExceptions,
  useAllAdvances,
  useComplianceAudits,
  useUnderReviewLines,
  useGrades,
  usePolicies,
  useAuditLogs,
  useTravelDeskStats,
} from "../../hooks";
import {
  Plane,
  Coins,
  Receipt,
  ArrowRight,
  TrendingUp,
  AlertTriangle,
  FolderLock,
  Calendar,
  CheckCircle,
  UserCheck,
  Plus,
} from "lucide-react";
import { Button } from "../../components/ui/button";
import { StatusBadge } from "../../components/StatusBadge";
import { formatCurrency, formatDate } from "../../lib/utils";

export const Dashboard = () => {
  const { user } = useAuth();
  const navigate = useNavigate();

  // Queries (enabled based on roles to prevent unnecessary 403s)
  const isEmployee = user?.role === "EMPLOYEE";
  const isManager = user?.role === "APPROVING_MANAGER";
  const isFinance = user?.role === "FINANCE";
  const isCompliance = user?.role === "COMPLIANCE";
  const isAdmin = user?.role === "ADMIN";
  const isTravelDesk = user?.role === "TRAVEL_DESK";

  const { data: trips, isLoading: tripsLoading } = useTrips(user?.role || "EMPLOYEE");
  const { data: advances, isLoading: advLoading } = useAdvances(user?.role || "EMPLOYEE");
  const { data: claims, isLoading: claimsLoading } = useClaims(user?.role || "EMPLOYEE");
  const { data: allAdvances } = useAllAdvances();

  const { data: pendingUsers, isLoading: pUsersLoading } = usePendingUsers(isAdmin);
  const { data: exceptions, isLoading: exceptionsLoading } = useExceptions("PENDING", isCompliance);
  const { data: complianceAudits } = useComplianceAudits(isCompliance);
  const { data: underReviewLines } = useUnderReviewLines(isCompliance);

  const { data: grades } = useGrades(isAdmin);
  const { data: policies } = usePolicies(isAdmin);
  const { data: auditLogs } = useAuditLogs(isAdmin);

  if (!user) return null;

  // Render Employee Dashboard
  const renderEmployee = () => {
    const recentTrips = trips?.slice(0, 3) || [];
    const recentClaims = claims?.slice(0, 3) || [];
    const activeAdvanceAmount = advances
      ?.filter((a) => a.status === "DISBURSED")
      ?.reduce((acc, curr) => acc + curr.requestedAmount, 0) || 0;

    return (
      <div className="space-y-6 animate-in fade-in-50 duration-200">
        {/* Top Banner */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between p-6 bg-card border border-border rounded-lg gap-4 shadow-sm">
          <div className="space-y-1">
            <h1 className="text-xl font-bold">Welcome back, {user.name}</h1>
            <p className="text-xs text-muted-foreground">
              Request new trips, upload receipts, and check your active travel advances.
            </p>
            {user.grade && (
              <div className="flex items-center gap-2 mt-2">
                <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-primary/10 text-primary border border-primary/20">
                  Grade: {user.grade.gradeName} ({user.grade.id})
                </span>
                {user.grade.description && (
                  <span className="text-[10px] text-muted-foreground">{user.grade.description}</span>
                )}
              </div>
            )}
          </div>
          <Button onClick={() => navigate("/trips")} className="gap-2 shrink-0">
            <Plus className="h-4 w-4" /> New Trip Request
          </Button>
        </div>

        {/* Stats Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="p-4 bg-card border border-border rounded-lg shadow-sm flex items-center justify-between">
            <div className="space-y-1">
              <span className="text-[10px] uppercase font-bold text-muted-foreground">My Total Trips</span>
              <p className="text-2xl font-bold">{trips?.length || 0}</p>
            </div>
            <div className="p-2 bg-primary/10 rounded-full text-primary">
              <Plane className="h-5 w-5" />
            </div>
          </div>

          <div className="p-4 bg-card border border-border rounded-lg shadow-sm flex items-center justify-between">
            <div className="space-y-1">
              <span className="text-[10px] uppercase font-bold text-muted-foreground">Active Cash Advance</span>
              <p className="text-2xl font-bold">{formatCurrency(activeAdvanceAmount)}</p>
            </div>
            <div className="p-2 bg-purple-50 dark:bg-purple-950/20 rounded-full text-purple-600">
              <Coins className="h-5 w-5" />
            </div>
          </div>

          <div className="p-4 bg-card border border-border rounded-lg shadow-sm flex items-center justify-between">
            <div className="space-y-1">
              <span className="text-[10px] uppercase font-bold text-muted-foreground">Pending Claims</span>
              <p className="text-2xl font-bold">
                {claims?.filter((c) => c.status === "SUBMITTED").length || 0}
              </p>
            </div>
            <div className="p-2 bg-yellow-50 dark:bg-yellow-950/20 rounded-full text-yellow-600">
              <Receipt className="h-5 w-5" />
            </div>
          </div>
        </div>

        {/* Recent Activity lists */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Trips list */}
          <div className="p-4 bg-card border border-border rounded-lg space-y-4 shadow-sm">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold">Recent Trip Requests</h2>
              <Link to="/trips" className="text-xs text-primary hover:underline flex items-center gap-1">
                View all <ArrowRight className="h-3 w-3" />
              </Link>
            </div>
            <div className="divide-y divide-border">
              {recentTrips.length === 0 ? (
                <p className="text-xs text-muted-foreground py-4 text-center">No trips created yet.</p>
              ) : (
                recentTrips.map((t) => (
                  <div
                    key={t.id}
                    className="py-3 flex items-center justify-between hover:bg-muted/10 cursor-pointer rounded px-1"
                    onClick={() => navigate(`/trips/${t.id}`)}
                  >
                    <div className="flex flex-col gap-0.5">
                      <span className="font-medium text-xs">{t.destination}</span>
                      <span className="text-[10px] text-muted-foreground">{formatDate(t.departureDate)}</span>
                    </div>
                    <StatusBadge status={t.status} />
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Expenses list */}
          <div className="p-4 bg-card border border-border rounded-lg space-y-4 shadow-sm">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold">Recent Expense Claims</h2>
              <Link to="/expenses" className="text-xs text-primary hover:underline flex items-center gap-1">
                View all <ArrowRight className="h-3 w-3" />
              </Link>
            </div>
            <div className="divide-y divide-border">
              {recentClaims.length === 0 ? (
                <p className="text-xs text-muted-foreground py-4 text-center">No expense claims filed yet.</p>
              ) : (
                recentClaims.map((c) => (
                  <div
                    key={c.id}
                    className="py-3 flex items-center justify-between hover:bg-muted/10 cursor-pointer rounded px-1"
                    onClick={() => navigate(`/expenses/${c.id}`)}
                  >
                    <div className="flex flex-col gap-0.5">
                      <span className="font-medium text-xs">{c.claimTitle}</span>
                      <span className="text-[10px] text-muted-foreground">{formatCurrency(c.totalAmount, c.originalCurrency)}</span>
                    </div>
                    <StatusBadge status={c.status} />
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>
    );
  };

  // Render Manager Dashboard
  const renderManager = () => {
    const pendingTrips = trips?.filter((t) => t.status === "SUBMITTED") || [];
    const pendingAdvances = advances?.filter((a) => a.status === "REQUESTED") || [];
    // Claims wait list (for this demo we fetch claims and filter by status)
    const pendingClaims = claims?.filter((c) => c.status === "SUBMITTED") || [];

    return (
      <div className="space-y-6 animate-in fade-in-50 duration-200">
        <h1 className="text-2xl font-bold">Approver Dashboard</h1>

        {/* Counts */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="p-4 bg-card border border-border rounded-lg shadow-sm flex items-center justify-between">
            <div className="space-y-1">
              <span className="text-[10px] uppercase font-bold text-muted-foreground">Pending Trips</span>
              <p className="text-2xl font-bold">{pendingTrips.length}</p>
            </div>
            <div className="p-2 bg-blue-50 dark:bg-blue-950/20 rounded-full text-blue-600">
              <Plane className="h-5 w-5" />
            </div>
          </div>

          <div className="p-4 bg-card border border-border rounded-lg shadow-sm flex items-center justify-between">
            <div className="space-y-1">
              <span className="text-[10px] uppercase font-bold text-muted-foreground">Pending Advances</span>
              <p className="text-2xl font-bold">{pendingAdvances.length}</p>
            </div>
            <div className="p-2 bg-purple-50 dark:bg-purple-950/20 rounded-full text-purple-600">
              <Coins className="h-5 w-5" />
            </div>
          </div>

          <div className="p-4 bg-card border border-border rounded-lg shadow-sm flex items-center justify-between">
            <div className="space-y-1">
              <span className="text-[10px] uppercase font-bold text-muted-foreground">Pending Claims</span>
              <p className="text-2xl font-bold">{pendingClaims.length}</p>
            </div>
            <div className="p-2 bg-yellow-50 dark:bg-yellow-950/20 rounded-full text-yellow-600">
              <Receipt className="h-5 w-5" />
            </div>
          </div>
        </div>

        <Button onClick={() => navigate("/approvals")} className="w-full sm:w-auto gap-2">
          View Approvals Queue <ArrowRight className="h-4 w-4" />
        </Button>
      </div>
    );
  };

  // Render Finance Dashboard
  const renderFinance = () => {
    // ── Advances ──
    const disbursedAdvances = allAdvances?.filter((a) => a.status === "DISBURSED") || [];
    const totalDisbursedAdvances = disbursedAdvances.reduce((acc, a) => acc + a.requestedAmount, 0);
    const pendingAdvancesList = allAdvances?.filter((a) => a.status === "APPROVED") || [];

    // ── Expense Claims (REIMBURSED) ──
    const reimbursedClaims = claims?.filter((c) => c.status === "REIMBURSED") || [];
    const totalDisbursedExpenses = reimbursedClaims.reduce((acc, c) => {
      const net = c.netReimbursable ?? c.totalAmount;
      return acc + Math.abs(net);
    }, 0);

    // ── Pending expense claims (APPROVED = waiting for payment) ──
    const pendingExpenseClaims = claims?.filter((c) => c.status === "APPROVED") || [];

    // ── Combined ──
    const totalDisbursedAll = totalDisbursedAdvances + totalDisbursedExpenses;
    const totalPending = pendingAdvancesList.length + pendingExpenseClaims.length;

    return (
      <div className="space-y-6 animate-in fade-in-50 duration-200">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between p-6 bg-card border border-border rounded-lg gap-4 shadow-sm">
          <div className="space-y-1">
            <h1 className="text-xl font-bold">Finance Dashboard</h1>
            <p className="text-xs text-muted-foreground">
              Monitor travel investments, process advance cash handouts and reimburse claims.
            </p>
          </div>
          <div className="flex gap-2 shrink-0">
            <Button onClick={() => navigate("/finance/advances")} size="sm" className="gap-1">
              Disburse Advances <ArrowRight className="h-3 w-3" />
            </Button>
            <Button onClick={() => navigate("/finance/expenses")} size="sm" variant="outline" className="gap-1">
              Reimburse Expenses <ArrowRight className="h-3 w-3" />
            </Button>
          </div>
        </div>

        {/* 4 Stat Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {/* Total Disbursed Advances */}
          <div className="p-4 bg-card border border-border rounded-lg shadow-sm flex items-center justify-between">
            <div className="space-y-1">
              <span className="text-[10px] uppercase font-bold text-muted-foreground">Total Disbursed Advances</span>
              <p className="text-2xl font-bold text-green-600">{formatCurrency(totalDisbursedAdvances)}</p>
              <p className="text-[10px] text-muted-foreground">{disbursedAdvances.length} advance{disbursedAdvances.length !== 1 ? "s" : ""}</p>
            </div>
            <div className="p-2 bg-green-50 dark:bg-green-950/20 rounded-full text-green-600">
              <Coins className="h-5 w-5" />
            </div>
          </div>

          {/* Total Disbursed Expenses */}
          <div className="p-4 bg-card border border-border rounded-lg shadow-sm flex items-center justify-between">
            <div className="space-y-1">
              <span className="text-[10px] uppercase font-bold text-muted-foreground">Total Disbursed Expenses</span>
              <p className="text-2xl font-bold text-purple-600">{formatCurrency(totalDisbursedExpenses)}</p>
              <p className="text-[10px] text-muted-foreground">{reimbursedClaims.length} claim{reimbursedClaims.length !== 1 ? "s" : ""}</p>
            </div>
            <div className="p-2 bg-purple-50 dark:bg-purple-950/20 rounded-full text-purple-600">
              <Receipt className="h-5 w-5" />
            </div>
          </div>

          {/* Total Combined Disbursed */}
          <div className="p-4 bg-card border border-border rounded-lg shadow-sm flex items-center justify-between">
            <div className="space-y-1">
              <span className="text-[10px] uppercase font-bold text-muted-foreground">Total Combined Disbursed</span>
              <p className="text-2xl font-bold text-primary">{formatCurrency(totalDisbursedAll)}</p>
              <p className="text-[10px] text-muted-foreground">Advances + Expenses</p>
            </div>
            <div className="p-2 bg-primary/10 rounded-full text-primary">
              <TrendingUp className="h-5 w-5" />
            </div>
          </div>

          {/* Pending to Process */}
          <div className="p-4 bg-card border border-border rounded-lg shadow-sm flex items-center justify-between">
            <div className="space-y-1">
              <span className="text-[10px] uppercase font-bold text-muted-foreground">Pending to Process</span>
              <p className="text-2xl font-bold text-amber-600">{totalPending}</p>
              <p className="text-[10px] text-muted-foreground">
                {pendingAdvancesList.length} advance{pendingAdvancesList.length !== 1 ? "s" : ""}, {pendingExpenseClaims.length} claim{pendingExpenseClaims.length !== 1 ? "s" : ""}
              </p>
            </div>
            <div className="p-2 bg-amber-50 dark:bg-amber-950/20 rounded-full text-amber-600">
              <AlertTriangle className="h-5 w-5" />
            </div>
          </div>
        </div>

        {/* History Tables */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Disbursed Advances History */}
          <div className="p-4 bg-card border border-border rounded-lg space-y-3 shadow-sm">
            <div className="flex items-center justify-between border-b pb-2">
              <h2 className="text-sm font-semibold flex items-center gap-2">
                <Coins className="h-4 w-4 text-green-600" /> Disbursed Advances History
              </h2>
              <span className="text-[10px] font-bold text-green-700 bg-green-50 dark:bg-green-950/30 px-2 py-0.5 rounded-full border border-green-200/50">
                {disbursedAdvances.length} total
              </span>
            </div>
            <div className="divide-y divide-border">
              {disbursedAdvances.length === 0 ? (
                <p className="text-xs text-muted-foreground py-4 text-center">No disbursed advances yet.</p>
              ) : (
                disbursedAdvances.map((a) => (
                  <div
                    key={a.id}
                    className="py-3 flex items-center justify-between hover:bg-muted/10 cursor-pointer rounded px-1"
                    onClick={() => navigate("/finance/advances")}
                  >
                    <div className="flex flex-col gap-0.5">
                      <span className="font-medium text-xs">Trip #{a.tripRequestId} — Advance #{a.id}</span>
                      <span className="text-[10px] text-muted-foreground">
                        {a.purposeDetails || "—"} · Disbursed: {a.disbursementDate ? formatDate(a.disbursementDate) : "N/A"}
                      </span>
                    </div>
                    <span className="text-xs font-bold text-green-600 shrink-0">{formatCurrency(a.requestedAmount, a.currency)}</span>
                  </div>
                ))
              )}
            </div>
            {disbursedAdvances.length > 0 && (
              <div className="pt-1 border-t flex justify-between text-xs font-semibold">
                <span className="text-muted-foreground">Total</span>
                <span className="text-green-600">{formatCurrency(totalDisbursedAdvances)}</span>
              </div>
            )}
          </div>

          {/* Disbursed Expense Claims History */}
          <div className="p-4 bg-card border border-border rounded-lg space-y-3 shadow-sm">
            <div className="flex items-center justify-between border-b pb-2">
              <h2 className="text-sm font-semibold flex items-center gap-2">
                <Receipt className="h-4 w-4 text-purple-600" /> Disbursed Expense Claims History
              </h2>
              <span className="text-[10px] font-bold text-purple-700 bg-purple-50 dark:bg-purple-950/30 px-2 py-0.5 rounded-full border border-purple-200/50">
                {reimbursedClaims.length} total
              </span>
            </div>
            <div className="divide-y divide-border">
              {reimbursedClaims.length === 0 ? (
                <p className="text-xs text-muted-foreground py-4 text-center">No reimbursed expense claims yet.</p>
              ) : (
                reimbursedClaims.map((c) => {
                  const net = c.netReimbursable ?? c.totalAmount;
                  return (
                    <div
                      key={c.id}
                      className="py-3 flex items-center justify-between hover:bg-muted/10 cursor-pointer rounded px-1"
                      onClick={() => navigate(`/expenses/${c.id}`)}
                    >
                      <div className="flex flex-col gap-0.5">
                        <span className="font-medium text-xs">{c.claimTitle} — Claim #{c.id}</span>
                        <span className="text-[10px] text-muted-foreground">
                          Submitted: {formatDate(c.submittedDate)} · Paid: {formatCurrency(Math.abs(net), c.originalCurrency)}
                        </span>
                      </div>
                      <span className="text-xs font-bold text-purple-600 shrink-0">{formatCurrency(Math.abs(net), c.originalCurrency)}</span>
                    </div>
                  );
                })
              )}
            </div>
            {reimbursedClaims.length > 0 && (
              <div className="pt-1 border-t flex justify-between text-xs font-semibold">
                <span className="text-muted-foreground">Total</span>
                <span className="text-purple-600">{formatCurrency(totalDisbursedExpenses)}</span>
              </div>
            )}
          </div>
        </div>
      </div>
    );
  };

  // Render Compliance Dashboard
  const renderCompliance = () => {
    const totalOpenExceptions = (exceptions?.length || 0) + (underReviewLines?.length || 0);
    const totalAuditsCount = complianceAudits?.length || 0;
    const recentAuditsList = complianceAudits?.slice(0, 5) || [];

    return (
      <div className="space-y-6 animate-in fade-in-50 duration-200">
        <h1 className="text-2xl font-bold">Compliance Dashboard</h1>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="p-4 bg-card border border-border rounded-lg shadow-sm flex items-center justify-between">
            <div className="space-y-1">
              <span className="text-[10px] uppercase font-bold text-muted-foreground">Open Policy Exceptions</span>
              <p className="text-2xl font-bold text-destructive">{totalOpenExceptions}</p>
              <p className="text-[10px] text-muted-foreground">
                {underReviewLines?.length || 0} line justification{underReviewLines?.length !== 1 ? "s" : ""}, {exceptions?.length || 0} exception{exceptions?.length !== 1 ? "s" : ""}
              </p>
            </div>
            <div className="p-2 bg-destructive/10 rounded-full text-destructive">
              <AlertTriangle className="h-5 w-5" />
            </div>
          </div>

          <div className="p-4 bg-card border border-border rounded-lg shadow-sm flex items-center justify-between">
            <div className="space-y-1">
              <span className="text-[10px] uppercase font-bold text-muted-foreground">Recent Claim Audits</span>
              <p className="text-2xl font-bold text-green-600">{totalAuditsCount}</p>
              <p className="text-[10px] text-muted-foreground">Compliance audit records completed</p>
            </div>
            <div className="p-2 bg-green-50 dark:bg-green-950/20 rounded-full text-green-600">
              <FolderLock className="h-5 w-5" />
            </div>
          </div>
        </div>

        <div>
          <Button onClick={() => navigate("/compliance/exceptions")} className="gap-2">
            Resolve Exceptions Queue <ArrowRight className="h-4 w-4" />
          </Button>
        </div>

        {/* Audit Log Table */}
        <div className="p-4 bg-card border border-border rounded-lg space-y-3 shadow-sm">
          <div className="flex items-center justify-between border-b pb-2">
            <h2 className="text-sm font-semibold flex items-center gap-2">
              <FolderLock className="h-4 w-4 text-green-600" /> Recent Compliance Audit Log
            </h2>
            <span className="text-[10px] font-bold text-green-700 bg-green-50 dark:bg-green-950/30 px-2 py-0.5 rounded-full border border-green-200/50">
              {totalAuditsCount} total audits
            </span>
          </div>
          <div className="divide-y divide-border">
            {recentAuditsList.length === 0 ? (
              <p className="text-xs text-muted-foreground py-4 text-center">No compliance audit records created yet.</p>
            ) : (
              recentAuditsList.map((a) => (
                <div key={a.id} className="py-3 flex items-center justify-between hover:bg-muted/10 rounded px-1 text-xs">
                  <div className="flex flex-col gap-0.5">
                    <span className="font-medium">
                      Audit #{a.id} — {a.expenseLine ? `Line #${a.expenseLine.id} (${a.expenseLine.category})` : `Claim #${a.claim?.id || 'N/A'}`}
                    </span>
                    <span className="text-[10px] text-muted-foreground">
                      Status: <span className="font-semibold text-foreground">{a.complianceStatus || a.status}</span> · Date: {a.auditDate ? formatDate(a.auditDate) : 'Recently'}
                      {a.auditNotes && ` · Remarks: "${a.auditNotes}"`}
                    </span>
                  </div>
                  <span className={`font-bold px-2 py-0.5 rounded text-[10px] ${a.complianceStatus === 'PASSED' ? 'bg-green-50 text-green-700 border border-green-200' : 'bg-amber-50 text-amber-700 border border-amber-200'}`}>
                    {a.auditOutcome || a.complianceStatus}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    );
  };

  // Render Admin Dashboard
  const renderAdmin = () => {
    return (
      <div className="space-y-6 animate-in fade-in-50 duration-200">
        {/* KPIs */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="p-4 bg-card border border-border rounded-lg shadow-sm space-y-1">
            <span className="text-[10px] uppercase font-bold text-muted-foreground">Pending Approvals</span>
            <p className="text-2xl font-bold text-primary">{pendingUsers?.length || 0}</p>
          </div>

          <div className="p-4 bg-card border border-border rounded-lg shadow-sm space-y-1">
            <span className="text-[10px] uppercase font-bold text-muted-foreground">Active Grades</span>
            <p className="text-2xl font-bold text-foreground">{grades?.length || 0}</p>
          </div>

          <div className="p-4 bg-card border border-border rounded-lg shadow-sm space-y-1">
            <span className="text-[10px] uppercase font-bold text-muted-foreground">Active Travel Policies</span>
            <p className="text-2xl font-bold text-foreground">{policies?.length || 0}</p>
          </div>

          <div className="p-4 bg-card border border-border rounded-lg shadow-sm space-y-1">
            <span className="text-[10px] uppercase font-bold text-muted-foreground">Audit Logs Generated</span>
            <p className="text-2xl font-bold text-foreground">{auditLogs?.length || 0}</p>
          </div>
        </div>

        <div className="flex flex-wrap gap-4">
          <Button onClick={() => navigate("/admin/users")} className="gap-2">
            <UserCheck className="h-4 w-4" /> Manage Users ({pendingUsers?.length || 0} pending)
          </Button>
          <Button onClick={() => navigate("/admin/policies")} variant="outline">
            Configure Entitlements
          </Button>
        </div>
      </div>
    );
  };

  // Render Travel Desk Dashboard
  const renderTravelDesk = () => {
    const { data: statsObject, isLoading: statsLoading } = useTravelDeskStats(isTravelDesk);

    const pendingItineraryLegs = statsObject?.pendingItineraryLegsCount ?? 0;
    const approvedItineraryLegs = statsObject?.approvedItineraryLegsCount ?? 0;
    const domesticTrips = statsObject?.domesticTripCount ?? 0;
    const internationalTrips = statsObject?.internationalTripCount ?? 0;

    return (
      <div className="space-y-6 animate-in fade-in-50 duration-200">
        {/* Top Banner */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between p-6 bg-card border border-border rounded-lg gap-4 shadow-sm">
          <div className="space-y-1">
            <h1 className="text-xl font-bold">Travel Desk Dashboard</h1>
            <p className="text-xs text-muted-foreground">
              Manage flight and transport itineraries, verify bookings, and track global travel logistics.
            </p>
          </div>
          <Button onClick={() => navigate("/trips")} className="gap-2 shrink-0">
            <Plane className="h-4 w-4" /> View All Trips
          </Button>
        </div>

        {/* Stats Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {/* Pending Itinerary Legs */}
          <div className="p-4 bg-card border border-border rounded-lg shadow-sm flex items-center justify-between">
            <div className="space-y-1">
              <span className="text-[10px] uppercase font-bold text-muted-foreground">Pending Itinerary Legs</span>
              <p className="text-2xl font-bold text-amber-600">{statsLoading ? "..." : pendingItineraryLegs}</p>
              <p className="text-[10px] text-muted-foreground">Awaiting booking confirmations</p>
            </div>
            <div className="p-2 bg-amber-50 dark:bg-amber-950/20 rounded-full text-amber-600">
              <Calendar className="h-5 w-5" />
            </div>
          </div>

          {/* Approved Itinerary Legs */}
          <div className="p-4 bg-card border border-border rounded-lg shadow-sm flex items-center justify-between">
            <div className="space-y-1">
              <span className="text-[10px] uppercase font-bold text-muted-foreground">Approved Itinerary Legs</span>
              <p className="text-2xl font-bold text-green-600">{statsLoading ? "..." : approvedItineraryLegs}</p>
              <p className="text-[10px] text-muted-foreground">Confirmed leg bookings</p>
            </div>
            <div className="p-2 bg-green-50 dark:bg-green-950/20 rounded-full text-green-600">
              <CheckCircle className="h-5 w-5" />
            </div>
          </div>

          {/* Domestic Trips */}
          <div className="p-4 bg-card border border-border rounded-lg shadow-sm flex items-center justify-between">
            <div className="space-y-1">
              <span className="text-[10px] uppercase font-bold text-muted-foreground">Domestic Trips</span>
              <p className="text-2xl font-bold text-blue-600">{statsLoading ? "..." : domesticTrips}</p>
              <p className="text-[10px] text-muted-foreground">Active intra-country travels</p>
            </div>
            <div className="p-2 bg-blue-50 dark:bg-blue-950/20 rounded-full text-blue-600">
              <Plane className="h-5 w-5" />
            </div>
          </div>

          {/* International Trips */}
          <div className="p-4 bg-card border border-border rounded-lg shadow-sm flex items-center justify-between">
            <div className="space-y-1">
              <span className="text-[10px] uppercase font-bold text-muted-foreground">International Trips</span>
              <p className="text-2xl font-bold text-purple-600">{statsLoading ? "..." : internationalTrips}</p>
              <p className="text-[10px] text-muted-foreground">Cross-border global travels</p>
            </div>
            <div className="p-2 bg-purple-50 dark:bg-purple-950/20 rounded-full text-purple-600">
              <Plane className="h-5 w-5 rotate-45" />
            </div>
          </div>
        </div>
      </div>
    );
  };

  // Display based on roles
  if (isEmployee) return renderEmployee();
  if (isManager) return renderManager();
  if (isFinance) return renderFinance();
  if (isCompliance) return renderCompliance();
  if (isAdmin) return renderAdmin();
  if (isTravelDesk) return renderTravelDesk();

  // Fallback
  return (
    <div className="p-6 text-center space-y-2 bg-card border rounded-lg border-border">
      <h1 className="text-xl font-bold">Welcome, {user.name}</h1>
      <p className="text-xs text-muted-foreground">Logged in as {user.role}</p>
    </div>
  );
};

export default Dashboard;
