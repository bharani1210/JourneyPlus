import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useExceptions, useResolveException, useClaims, useApproveClaim, useRejectClaim, useComplianceApproveClaim, useComplianceRejectClaim, usePolicies } from "../../hooks";
import { useToast } from "../../components/ui/toast";
import { Button } from "../../components/ui/button";
import { Input } from "../../components/ui/input";
import { Label } from "../../components/ui/label";
import { DataTable } from "../../components/DataTable";
import { StatusBadge } from "../../components/StatusBadge";
import { formatCurrency, formatDate, getErrorMessage } from "../../lib/utils";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "../../components/ui/dialog";
import { Eye, AlertTriangle, CheckCircle, XCircle, FileText, ShieldCheck } from "lucide-react";
import { getUnderReviewLines, complianceApproveLine, complianceRejectLine, downloadDocument } from "../../api/expenses";

export const Exceptions = () => {
  const navigate = useNavigate();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  // ── Per-line review state ──────────────────────────────────────────────
  const [lineNotes, setLineNotes] = useState({});
  const [lineLoading, setLineLoading] = useState({});

  const { data: underReviewLines = [], isLoading: linesLoading, refetch: refetchLines } =
    useQuery({
      queryKey: ["under-review-lines"],
      queryFn: getUnderReviewLines,
      refetchInterval: 15000, // poll every 15s
    });

  const handleLineReview = async (line, approved) => {
    const claimId = line.expenseClaimId;
    if (!claimId) {
      toast("Cannot determine claim ID for this line", "error");
      return;
    }
    setLineLoading(prev => ({ ...prev, [line.id]: true }));
    try {
      const notes = lineNotes[line.id] || "";
      if (approved) {
        await complianceApproveLine(claimId, line.id, notes);
        toast(`${line.category} line approved — now INCLUDED`, "success", "Approved");
      } else {
        await complianceRejectLine(claimId, line.id, notes);
        toast(`${line.category} line rejected — back to FLAGGED`, "success", "Rejected");
      }
      setLineNotes(prev => ({ ...prev, [line.id]: "" }));
      refetchLines();
      queryClient.invalidateQueries({ queryKey: ["claim-lines"] });
    } catch (err) {
      toast(err.response?.data?.message || "Action failed", "error");
    } finally {
      setLineLoading(prev => ({ ...prev, [line.id]: false }));
    }
  };

  // ── FLAGGED Expense Claims review state ──────────────────────────────
  const [claimNotes, setClaimNotes] = useState({});
  const { data: allClaims = [], isLoading: claimsLoading } = useClaims("COMPLIANCE");
  const { data: policies } = usePolicies();
  const approveClaimMutation = useComplianceApproveClaim();
  const rejectClaimMutation = useComplianceRejectClaim();

  // Active policy cap default
  const defaultPolicyCap = policies?.[0]?.maxAmountPerTrip || 1000;

  // Filter claims that are FLAGGED, UNDER_REVIEW, or exceed policy limit
  const flaggedClaims = allClaims.filter(
    (c) => c.status === "FLAGGED" || c.status === "UNDER_REVIEW" || (c.totalAmount || 0) > defaultPolicyCap
  );

  const handleClaimReview = (claim, approve) => {
    const notes = claimNotes[claim.id] || (approve ? "Compliance Officer approved policy limit breach." : "Rejected due to policy limit violation.");
    const mutation = approve ? approveClaimMutation : rejectClaimMutation;

    mutation.mutate(
      { id: claim.id, comments: notes },
      {
        onSuccess: () => {
          toast(
            approve
              ? `Claim #${claim.id} approved by Compliance Officer — Passed to Financial Manager`
              : `Claim #${claim.id} rejected by Compliance Officer`,
            "success",
            approve ? "Compliance Approved" : "Rejected"
          );
          setClaimNotes((prev) => ({ ...prev, [claim.id]: "" }));
          queryClient.invalidateQueries({ queryKey: ["claims"] });
        },
        onError: (err) => {
          toast(err.response?.data?.message || "Action failed", "error");
        },
      }
    );
  };

  // ── Policy Exception queue (old flow) ─────────────────────────────────
  const [selectedExcId, setSelectedExcId] = useState(null);
  const [actionInput, setActionInput] = useState("APPROVE");
  const [justification, setJustification] = useState("");
  const [isDialogOpen, setIsDialogOpen] = useState(false);

  const { data: pendingExceptions, isLoading } = useExceptions("PENDING");
  const resolveMutation = useResolveException();

  const selectedException = pendingExceptions?.find((e) => e.id === selectedExcId);

  const handleResolve = (e) => {
    e.preventDefault();
    if (!selectedExcId) return;
    resolveMutation.mutate(
      { id: selectedExcId, action: actionInput, justification },
      {
        onSuccess: () => {
          toast("Exception resolved successfully", "success", "Resolved");
          setSelectedExcId(null);
          setJustification("");
          setIsDialogOpen(false);
        },
        onError: (err) => {
          toast(getErrorMessage(err, "Failed to resolve exception"), "error");
        },
      }
    );
  };

  const policyColumns = [
    {
      header: "Exception ID",
      accessor: (e) => <span className="font-semibold">#{e.id}</span>,
    },
    {
      header: "Violation Type",
      accessor: (e) => <span className="font-semibold text-destructive">{e.violationType}</span>,
    },
    {
      header: "Amount Exceeded",
      accessor: (e) => <span className="font-semibold text-primary">{formatCurrency(e.amountExceeded)}</span>,
    },
    {
      header: "Linked Line Item",
      accessor: (e) => (
        <span className="text-xs text-muted-foreground">
          {e.expenseLine?.category || "Expense Receipt"} {e.claimId != null && <>(Claim #{e.claimId})</>}
        </span>
      ),
    },
    {
      header: "Policy Details",
      accessor: (e) =>
        e.policy ? (
          <div className="text-[11px] text-muted-foreground">
            <div className="font-medium text-foreground">{e.policy.policyName}</div>
            <div>Per Diem: {formatCurrency(e.policy.perDiemRate)} | Conveyance Limit: {formatCurrency(e.policy.localConveyanceLimit)}</div>
            <div>Max/Trip: {formatCurrency(e.policy.maxAmountPerTrip)}</div>
          </div>
        ) : (
          <span className="text-xs text-muted-foreground">—</span>
        ),
    },
    {
      header: "Status",
      accessor: (e) => <StatusBadge status={e.approvalStatus || "PENDING"} />,
    },
    {
      header: "Action",
      accessor: (e) => (
        <div className="flex gap-2 justify-end">
          {e.claimId != null && (
            <Button size="sm" variant="outline" className="gap-1" onClick={() => navigate(`/expenses/${e.claimId}`)}>
              <Eye className="h-3.5 w-3.5" /> View Claim
            </Button>
          )}
          <Button
            size="sm"
            onClick={() => {
              setSelectedExcId(e.id);
              setActionInput("APPROVE");
              setIsDialogOpen(true);
            }}
          >
            Resolve
          </Button>
        </div>
      ),
      align: "right",
    },
  ];

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Compliance Exceptions Queue</h1>
        <p className="text-xs text-muted-foreground">
          Review policy limit breaches and audit exceptions flagged during employee claim submissions. Approved claims advance directly to the Financial Manager for reimbursement.
        </p>
      </div>

      {/* ── SECTION 0: Flagged Expense Claims (Policy Limit Breach) ──────── */}
      <div className="space-y-3">
        <div className="flex items-center gap-2">
          <AlertTriangle className="h-5 w-5 text-amber-600" />
          <h2 className="text-base font-semibold">Flagged Expense Claims (Policy Limit Exceeded)</h2>
          {flaggedClaims.length > 0 && (
            <span className="bg-amber-100 text-amber-800 text-[10px] font-bold px-2 py-0.5 rounded-full border border-amber-300">
              {flaggedClaims.length} Action Needed
            </span>
          )}
        </div>

        {claimsLoading ? (
          <div className="flex h-16 items-center justify-center">
            <div className="h-5 w-5 animate-spin rounded-full border-4 border-primary border-t-transparent"></div>
          </div>
        ) : flaggedClaims.length === 0 ? (
          <div className="border rounded-lg p-6 text-center text-xs text-muted-foreground bg-card">
            No expense claims flagged for policy breaches.
          </div>
        ) : (
          <div className="space-y-4">
            {flaggedClaims.map((claim) => {
              const notes = claimNotes[claim.id] ?? "";
              const claimedVal = claim.totalAmount || 0;
              const excessVal = Math.max(0, claimedVal - defaultPolicyCap);

              return (
                <div
                  key={claim.id}
                  className="border rounded-lg p-4 bg-amber-50/40 dark:bg-amber-950/10 border-amber-200 dark:border-amber-900 shadow-sm space-y-3 text-xs"
                >
                  <div className="flex items-center justify-between gap-3 pb-2 border-b border-amber-200 dark:border-amber-900">
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-sm">{claim.claimTitle}</span>
                      <StatusBadge status={claim.status} />
                      <span className="font-bold text-primary">{formatCurrency(claimedVal, claim.originalCurrency)}</span>
                      {excessVal > 0 && (
                        <span className="text-[10px] font-semibold text-amber-700 bg-amber-100 dark:bg-amber-900/40 px-2 py-0.5 rounded">
                          +${excessVal} over ${defaultPolicyCap} cap
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-2">
                      <Button
                        size="sm"
                        variant="outline"
                        className="h-7 text-xs px-2.5 gap-1"
                        onClick={() => navigate(`/expenses/${claim.id}`)}
                      >
                        <Eye className="h-3.5 w-3.5" /> View Claim Details
                      </Button>
                    </div>
                  </div>

                  <div className="text-xs text-amber-800 dark:text-amber-300 space-y-1">
                    <p className="font-semibold flex items-center gap-1.5">
                      <AlertTriangle className="h-4 w-4 text-amber-600 shrink-0" />
                      Policy Breach: Claim total ({formatCurrency(claimedVal)}) exceeds policy limit cap ({formatCurrency(defaultPolicyCap)}).
                    </p>
                    {claim.flaggedReason && (
                      <p className="italic text-[11px] text-muted-foreground">Reason: "{claim.flaggedReason}"</p>
                    )}
                  </div>

                  <div className="pt-2 border-t border-amber-200 dark:border-amber-900 flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                    <Input
                      placeholder="Compliance officer notes/justification..."
                      value={notes}
                      onChange={(e) => setClaimNotes((prev) => ({ ...prev, [claim.id]: e.target.value }))}
                      className="h-9 text-xs flex-1"
                    />
                    <div className="flex gap-2">
                      <Button
                        size="sm"
                        className="bg-indigo-600 hover:bg-indigo-700 text-white gap-1 text-xs h-9 px-3"
                        disabled={approveClaimMutation.isPending}
                        onClick={() => handleClaimReview(claim, true)}
                      >
                        <ShieldCheck className="h-3.5 w-3.5" /> Compliance Approve → Pass to Financial Manager
                      </Button>
                      <Button
                        size="sm"
                        variant="destructive"
                        className="gap-1 text-xs h-9 px-3"
                        disabled={rejectClaimMutation.isPending}
                        onClick={() => handleClaimReview(claim, false)}
                      >
                        <XCircle className="h-3.5 w-3.5" /> Reject Claim
                      </Button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* ── SECTION 1: Per-line Justification Reviews ──────────────────── */}
      <div className="space-y-3">
        <div className="flex items-center gap-2">
          <AlertTriangle className="h-4 w-4 text-indigo-600" />
          <h2 className="text-base font-semibold">Pending Line Justification Reviews</h2>
          {underReviewLines.length > 0 && (
            <span className="bg-indigo-100 text-indigo-700 text-[10px] font-bold px-2 py-0.5 rounded-full">
              {underReviewLines.length}
            </span>
          )}
        </div>

        {linesLoading ? (
          <div className="flex h-16 items-center justify-center">
            <div className="h-5 w-5 animate-spin rounded-full border-4 border-primary border-t-transparent"></div>
          </div>
        ) : underReviewLines.length === 0 ? (
          <div className="border rounded-lg p-6 text-center text-xs text-muted-foreground bg-card">
            No expense lines pending compliance review.
          </div>
        ) : (
          <div className="space-y-4">
            {underReviewLines.map((line) => {
              const claimId = line.expenseClaimId;
              const notes = lineNotes[line.id] ?? "";
              const isLoading = !!lineLoading[line.id];

              return (
                <div
                  key={line.id}
                  className="border rounded-lg p-4 bg-card shadow-sm space-y-3 text-xs"
                >
                  {/* Top Header Row */}
                  <div className="flex items-center justify-between gap-3 pb-2 border-b border-border">
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-sm">{line.category}</span>
                      <StatusBadge status={line.status || "UNDER_REVIEW"} />
                      <span className="font-semibold text-primary">{formatCurrency(line.amount, line.originalCurrency)}</span>
                    </div>
                    <div className="flex items-center gap-3 text-muted-foreground">
                      <span>Date: {formatDate(line.expenseDate)}</span>
                      {claimId && (
                        <Button
                          size="sm"
                          variant="outline"
                          className="h-7 text-xs px-2.5 gap-1"
                          onClick={() => navigate(`/expenses/${claimId}`)}
                        >
                          <Eye className="h-3.5 w-3.5" /> Claim #{claimId}
                        </Button>
                      )}
                    </div>
                  </div>

                  {/* Violation Details */}
                  {(() => {
                    const hasReceipt = Boolean(line.receiptPath && String(line.receiptPath).trim().length > 0);
                    const lineCategoryCap = line.category === "MEALS" ? 100 : line.category === "TRANSPORT" ? 50 : 1000;
                    const exceedsCap = (line.amount || 0) > lineCategoryCap;

                    const remarks = line.complianceRemarks || "";
                    const isReceiptError = !hasReceipt;
                    const isExpenseError = exceedsCap || remarks.toLowerCase().includes("exceed") || remarks.toLowerCase().includes("limit") || remarks.toLowerCase().includes("expense limit error") || remarks.toLowerCase().includes("per diem");

                    return (
                      <div className="space-y-1">
                        {isReceiptError && (
                          <div className="text-xs text-red-600 dark:text-red-400 font-semibold flex items-center gap-1.5">
                            <AlertTriangle className="h-4 w-4 text-red-500 shrink-0" />
                            <span>Receipt Error: Receipt document is missing.</span>
                          </div>
                        )}
                        {isExpenseError && (
                          <div className="text-xs text-amber-700 dark:text-amber-400 font-semibold flex items-center gap-1.5">
                            <AlertTriangle className="h-4 w-4 text-amber-500 shrink-0" />
                            <span>
                              Expense Error: Amount ({formatCurrency(line.amount)}) exceeds policy limit cap ({formatCurrency(lineCategoryCap)}).
                            </span>
                          </div>
                        )}
                        {remarks && !isReceiptError && !isExpenseError && (
                          <div className="text-xs text-amber-700 dark:text-amber-400 font-medium flex items-center gap-1.5">
                            <AlertTriangle className="h-4 w-4 text-amber-500 shrink-0" />
                            <span>{remarks}</span>
                          </div>
                        )}
                      </div>
                    );
                  })()}

                  {/* Employee's Justification */}
                  {line.justifiedReason && (
                    <div className="bg-muted/40 p-3 rounded-md border border-border space-y-1">
                      <span className="text-[11px] font-semibold text-muted-foreground block">Employee Justification</span>
                      <p className="text-xs text-foreground font-medium">{line.justifiedReason}</p>
                    </div>
                  )}

                  {/* Receipt Download */}
                  {line.receiptPath && (
                    <div className="pt-1">
                      <Button
                        type="button"
                        variant="link"
                        className="h-auto p-0 text-xs text-primary flex items-center gap-1.5 font-medium hover:underline"
                        onClick={() => {
                          const docId = Number(line.receiptPath);
                          if (!isNaN(docId)) downloadDocument(docId, `receipt-line-${line.id}.pdf`);
                          else window.open(line.receiptPath, "_blank");
                        }}
                      >
                        <FileText className="h-3.5 w-3.5" /> Download Uploaded Receipt
                      </Button>
                    </div>
                  )}

                  {/* Compliance Review Action Form */}
                  <div className="pt-2 border-t border-border flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                    <Input
                      placeholder="Add compliance notes (optional)..."
                      value={notes}
                      onChange={(e) => setLineNotes(prev => ({ ...prev, [line.id]: e.target.value }))}
                      className="h-9 text-xs flex-1"
                    />
                    <div className="flex gap-2">
                      <Button
                        size="sm"
                        className="bg-green-600 hover:bg-green-700 gap-1 text-xs h-9 px-3"
                        disabled={isLoading}
                        onClick={() => handleLineReview(line, true)}
                      >
                        <CheckCircle className="h-3.5 w-3.5" /> Approve
                      </Button>
                      <Button
                        size="sm"
                        variant="destructive"
                        className="gap-1 text-xs h-9 px-3"
                        disabled={isLoading}
                        onClick={() => handleLineReview(line, false)}
                      >
                        <XCircle className="h-3.5 w-3.5" /> Reject
                      </Button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* ── SECTION 2: Policy Exception Queue ─────────────────────────── */}
      <div className="space-y-3">
        <h2 className="text-base font-semibold flex items-center gap-2">
          Policy Violation Records
        </h2>
        <DataTable
          columns={policyColumns}
          data={pendingExceptions}
          isLoading={isLoading}
          emptyMessage="No pending policy exceptions flagged."
        />
      </div>

      <Dialog
        open={isDialogOpen && !!selectedExcId}
        onOpenChange={(op) => {
          setIsDialogOpen(op);
          if (!op) setSelectedExcId(null);
        }}
      >
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Resolve Exception</DialogTitle>
          </DialogHeader>

          {selectedException && (
            <div className="text-xs space-y-1 pb-2 mb-2 border-b">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Violation:</span>
                <span className="font-semibold text-destructive">{selectedException.violationType}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Amount Exceeded:</span>
                <span className="font-semibold">{formatCurrency(selectedException.amountExceeded)}</span>
              </div>
              {selectedException.policy && (
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Policy Limit:</span>
                  <span className="font-medium">{selectedException.policy.policyName}</span>
                </div>
              )}
              {selectedException.claimId != null && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="w-full h-7 text-xs mt-1"
                  onClick={() => navigate(`/expenses/${selectedException.claimId}`)}
                >
                  View Full Claim & Trip Details
                </Button>
              )}
            </div>
          )}

          <form onSubmit={handleResolve} className="space-y-3 text-xs">
            <div className="space-y-1">
              <Label>Resolution Action</Label>
              <select
                className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-sm transition-colors text-foreground"
                value={actionInput}
                onChange={(e) => setActionInput(e.target.value)}
              >
                <option value="APPROVE">Approve with Justification</option>
                <option value="REJECT">Reject Violation & Deduct</option>
              </select>
            </div>

            <div className="space-y-1">
              <Label>Justification / Reason</Label>
              <textarea
                required
                className="flex min-h-[60px] w-full rounded-md border border-input bg-transparent px-3 py-2 text-sm shadow-sm text-foreground"
                placeholder="e.g. Approved by Vice President for key client onboarding."
                value={justification}
                onChange={(e) => setJustification(e.target.value)}
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  setIsDialogOpen(false);
                  setSelectedExcId(null);
                }}
              >
                Cancel
              </Button>
              <Button type="submit">Confirm Resolve</Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default Exceptions;
