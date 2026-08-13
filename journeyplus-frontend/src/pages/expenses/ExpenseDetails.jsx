import React, { useRef, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { useAuth } from "../../lib/auth-context";
import {
  useClaim,
  useClaimLines,
  useAddClaimLine,
  useSubmitClaimLine,
  useJustifyClaimLine,
  useSubmitClaim,
  useApproveClaim,
  useRejectClaim,
  useReimburseClaim,
  useTrip,
  usePolicies,
} from "../../hooks";
import { uploadReceipt, downloadDocument } from "../../api/expenses";
import { useToast } from "../../components/ui/toast";
import { Button } from "../../components/ui/button";
import { Input } from "../../components/ui/input";
import { Label } from "../../components/ui/label";
import { StatusBadge } from "../../components/StatusBadge";
import { formatCurrency, formatDate } from "../../lib/utils";
import {
  Receipt,
  Plus,
  AlertTriangle,
  DollarSign,
  Paperclip,
  FileText,
  Image as ImageIcon,
  X,
  Briefcase,
  ShieldCheck,
} from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "../../components/ui/dialog";

// Item 4: allowed document formats for expense line attachments.
const ALLOWED_FILE_TYPES = ["application/pdf", "image/jpeg", "image/png"];
const ALLOWED_FILE_EXTENSIONS = ".pdf,.jpg,.jpeg,.png";

export const ExpenseDetails = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { toast } = useToast();
  const claimId = Number(id);

  const { data: claim, isLoading, error } = useClaim(claimId);
  const { data: lines, isLoading: linesLoading } = useClaimLines(claimId);
  const { data: linkedTrip } = useTrip(claim?.tripRequestId || 0);
  const { data: policies } = usePolicies();

  // Mutations
  const addLineMutation = useAddClaimLine(claimId);
  const submitLineMutation = useSubmitClaimLine(claimId);
  const justifyLineMutation = useJustifyClaimLine(claimId);
  const submitClaimMutation = useSubmitClaim();
  const approveClaimMutation = useApproveClaim();
  const rejectClaimMutation = useRejectClaim();
  const reimburseClaimMutation = useReimburseClaim();

  // State
  const [isLineDialogOpen, setIsLineDialogOpen] = useState(false);
  const [isReimburseDialogOpen, setIsReimburseDialogOpen] = useState(false);
  const [managerComment, setManagerComment] = useState("");
  const [complianceComment, setComplianceComment] = useState("");
  const [lineJustifications, setLineJustifications] = useState({});

  // Line Form states
  const [expenseDate, setExpenseDate] = useState("");
  const [category, setCategory] = useState("MEALS");
  const [amount, setAmount] = useState(0);
  const [receiptPath, setReceiptPath] = useState("");
  const [receiptFileName, setReceiptFileName] = useState("");
  const [receiptFileType, setReceiptFileType] = useState("");
  const [isUploading, setIsUploading] = useState(false);
  const fileInputRef = useRef(null);

  // Reimburse form states
  const [paymentMethod, setPaymentMethod] = useState("BANK_TRANSFER");
  const [txnRef, setTxnRef] = useState("");
  const [reimbAmount, setReimbAmount] = useState(0);

  if (isLoading) {
    return (
      <div className="flex h-64 items-center justify-center">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent"></div>
      </div>
    );
  }

  if (error || !claim) {
    return (
      <div className="p-6 text-center bg-card border rounded-lg border-border">
        <p className="text-sm text-destructive">Error loading expense claim details.</p>
        <Button onClick={() => navigate("/expenses")} className="mt-4">
          Back to List
        </Button>
      </div>
    );
  }

  const isEmployee = user?.role === "EMPLOYEE";
  const isApprover = user?.role === "APPROVING_MANAGER";
  const isFinance = user?.role === "FINANCE";
  const isCompliance = user?.role === "COMPLIANCE" || user?.role === "ADMIN";
  const expenseLines = lines || [];

  // Policy Limit Lookup — must be declared FIRST since policyCap is used below
  const employeeGradeId = user?.grade?.id || user?.gradeId;
  const matchedPolicy = policies?.find(
    (p) =>
      p.status === "ACTIVE" &&
      (employeeGradeId ? p.gradeId === employeeGradeId : true) &&
      (linkedTrip?.travelType ? p.travelType === linkedTrip.travelType : true)
  ) || policies?.find((p) => p.status === "ACTIVE" && (linkedTrip?.travelType ? p.travelType === linkedTrip.travelType : true)) || policies?.[0];

  const policyCap = matchedPolicy?.maxAmountPerTrip || 10000;
  const categoryCap =
    category === "MEALS"
      ? matchedPolicy?.perDiemRate || 100
      : category === "TRANSPORT"
      ? matchedPolicy?.localConveyanceLimit || 50
      : matchedPolicy?.maxAmountPerTrip || 10000;

  const advanceAdjusted = claim.advanceAdjusted ?? 0;
  const totalCalculatedClaim = expenseLines.reduce((sum, l) => sum + (l.amount || 0), 0);
  const claimTotalAmount = (claim.totalAmount && claim.totalAmount > 0) ? claim.totalAmount : totalCalculatedClaim;

  // Net Payable fallback (mirrors backend formula):
  //   Net Payable = max(0, min(totalClaimed, policyCap) - advanceDeducted)
  // Backend's netReimbursable is authoritative; this fallback is used only for
  // immediate display before the query re-fetches after a line is added.
  const effectiveClaimable = Math.max(0, Math.min(claimTotalAmount, policyCap));
  const netReimbursable = (claim.netReimbursable !== undefined && claim.netReimbursable !== null)
    ? claim.netReimbursable
    : Math.max(0, effectiveClaimable - advanceAdjusted);
  const approverUsername = claim.approverUsername || linkedTrip?.approver?.username || "—";

  const isExceedingPolicy = claimTotalAmount > policyCap || claim.status === "FLAGGED";

  const handleFileUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!ALLOWED_FILE_TYPES.includes(file.type)) {
      toast("Only PDF, JPEG, or PNG files are allowed", "error", "Invalid File Type");
      if (fileInputRef.current) fileInputRef.current.value = "";
      return;
    }

    setIsUploading(true);
    try {
      const data = await uploadReceipt(file);
      const uploadedPath = data.path || data.filePath || String(data.id || "");
      setReceiptPath(uploadedPath);
      setReceiptFileName(file.name);
      setReceiptFileType(file.type);
      toast("Receipt uploaded successfully", "success", "Uploaded");
    } catch (err) {
      toast("Receipt upload failed", "error", "Error");
    } finally {
      setIsUploading(false);
    }
  };

  const handleRemoveAttachment = () => {
    setReceiptPath("");
    setReceiptFileName("");
    setReceiptFileType("");
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const handleAddLine = (e) => {
    e.preventDefault();
    const lineAmt = Number(amount);
    const projectedTotal = totalCalculatedClaim + lineAmt;

    if (projectedTotal > policyCap || lineAmt > categoryCap) {
      toast(
        `Line amount ($${lineAmt}) or total ($${projectedTotal}) exceeds policy limit ($${policyCap}). Marked FLAGGED for Compliance Officer Review.`,
        "warning",
        "Policy Cap Exceeded"
      );
    }

    addLineMutation.mutate(
      {
        expenseDate,
        category,
        amount: lineAmt,
        originalCurrency: "USD",
        receiptPath,
      },
      {
        onSuccess: () => {
          toast("Expense line item added", "success", "Added");
          setIsLineDialogOpen(false);
          setExpenseDate("");
          setAmount(0);
          handleRemoveAttachment();
        },
        onError: (err) => {
          toast(err.response?.data?.message || "Failed to add line item", "error");
        },
      }
    );
  };

  const handleSubmitLine = (lineId) => {
    submitLineMutation.mutate(lineId, {
      onSuccess: () => {
        toast("Compliance check triggered for line", "success", "Checked");
      },
    });
  };

  const handleSendToCompliance = (lineId) => {
    const reason = lineJustifications[lineId];
    if (!reason || !reason.trim()) {
      toast("Please enter a justification reason before sending", "error", "Justification Required");
      return;
    }
    justifyLineMutation.mutate(
      { lineId, reason },
      {
        onSuccess: () => {
          toast("Justification submitted. Line sent for compliance review.", "success", "Submitted");
          setLineJustifications((prev) => ({ ...prev, [lineId]: "" }));
        },
        onError: (err) => {
          toast(err.response?.data?.message || "Failed to submit justification", "error");
        },
      }
    );
  };

  const handleSubmitClaim = () => {
    const claimTotal = claim.totalAmount || totalCalculatedClaim;
    const isOverLimit = claimTotal > policyCap;

    submitClaimMutation.mutate(claimId, {
      onSuccess: () => {
        if (isOverLimit) {
          toast(
            `Claim total ($${claimTotal}) exceeds Policy Limit ($${policyCap}). Status set to FLAGGED for Compliance Officer approval.`,
            "warning",
            "Flagged for Compliance"
          );
        } else {
          toast("Expense claim submitted to manager", "success", "Submitted");
        }
      },
      onError: (err) => {
        toast(err.response?.data?.message || "Failed to submit claim", "error");
      },
    });
  };

  const handleManagerAction = (approve) => {
    const mutation = approve ? approveClaimMutation : rejectClaimMutation;
    mutation.mutate(
      { id: claimId, comments: managerComment },
      {
        onSuccess: () => {
          toast(approve ? "Claim approved" : "Claim rejected", "success", "Success");
          setManagerComment("");
        },
        onError: (err) => {
          toast(err.response?.data?.message || "Action failed", "error");
        },
      }
    );
  };

  const handleComplianceAction = (approve) => {
    const mutation = approve ? approveClaimMutation : rejectClaimMutation;
    const comments = complianceComment || (approve ? "Compliance Officer approved policy limit override." : "Compliance Officer rejected policy breach.");
    mutation.mutate(
      { id: claimId, comments },
      {
        onSuccess: () => {
          toast(
            approve
              ? "Compliance Officer approved claim — Routed to Financial Manager for reimbursement."
              : "Claim rejected by Compliance Officer.",
            "success",
            approve ? "Compliance Approved" : "Rejected"
          );
          setComplianceComment("");
        },
        onError: (err) => {
          toast(err.response?.data?.message || "Compliance action failed", "error");
        },
      }
    );
  };

  const handleReimburseSubmit = (e) => {
    e.preventDefault();
    reimburseClaimMutation.mutate(
      {
        claimId,
        paymentMethod,
        transactionReference: txnRef,
        amount: Number(reimbAmount),
      },
      {
        onSuccess: () => {
          toast("Reimbursement payment processed", "success", "Paid");
          setIsReimburseDialogOpen(false);
          setTxnRef("");
        },
        onError: (err) => {
          toast(err.response?.data?.message || "Payment failed", "error");
        },
      }
    );
  };

  return (
    <div className="space-y-6">
      {/* Top Header Card */}
      <div className="p-6 bg-card border border-border rounded-lg shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <h1 className="text-xl font-bold">{claim.claimTitle}</h1>
            <StatusBadge status={claim.status} />
          </div>
          <p className="text-xs text-muted-foreground">
            ID: #{claim.id} {claim.tripRequestId != null && <>| Trip: #{claim.tripRequestId}</>} | Submitted: {formatDate(claim.submittedDate)}
          </p>
        </div>

        {/* Action controls */}
        <div className="flex flex-wrap gap-2">
          {isEmployee && claim.status === "DRAFT" && (
            <Button onClick={handleSubmitClaim} className="bg-blue-600 hover:bg-blue-700">
              Submit entire Claim
            </Button>
          )}

          {isApprover && claim.status === "SUBMITTED" && (
            <div className="flex flex-col gap-2 w-full sm:w-auto">
              <Input
                placeholder="Review comments..."
                value={managerComment}
                onChange={(e) => setManagerComment(e.target.value)}
                className="w-full sm:w-64 h-9"
              />
              <div className="flex gap-2">
                <Button onClick={() => handleManagerAction(true)} className="bg-green-600 hover:bg-green-700 flex-1 sm:flex-initial">
                  Approve
                </Button>
                <Button onClick={() => handleManagerAction(false)} variant="destructive" className="flex-1 sm:flex-initial">
                  Reject
                </Button>
              </div>
            </div>
          )}

          {/* Compliance Officer Controls on FLAGGED Claim */}
          {isCompliance && (claim.status === "FLAGGED" || claim.status === "UNDER_REVIEW") && (
            <div className="flex flex-col gap-2 w-full sm:w-auto">
              <Input
                placeholder="Compliance officer notes..."
                value={complianceComment}
                onChange={(e) => setComplianceComment(e.target.value)}
                className="w-full sm:w-64 h-9 text-xs"
              />
              <div className="flex gap-2">
                <Button
                  onClick={() => handleComplianceAction(true)}
                  className="bg-indigo-600 hover:bg-indigo-700 text-white flex-1 sm:flex-initial gap-1"
                >
                  <ShieldCheck className="h-4 w-4" /> Compliance Approve (Pass to Finance)
                </Button>
                <Button onClick={() => handleComplianceAction(false)} variant="destructive" className="flex-1 sm:flex-initial">
                  Reject Claim
                </Button>
              </div>
            </div>
          )}

          {isFinance && claim.status === "APPROVED" && (
            <Button
              onClick={() => {
                setReimbAmount(netReimbursable);
                setIsReimburseDialogOpen(true);
              }}
              className="bg-purple-600 hover:bg-purple-700"
            >
              Reimburse Claim
            </Button>
          )}

          <Button variant="outline" onClick={() => navigate("/expenses")}>
            Back
          </Button>
        </div>
      </div>

      {/* Main layout */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {/* Left Side: Summary figures */}
        <div className="md:col-span-1 space-y-4">
          <div className="p-4 bg-card border border-border rounded-lg shadow-sm space-y-4">
            <h2 className="text-sm font-semibold border-b pb-2 flex items-center gap-2">
              <DollarSign className="h-4 w-4 text-muted-foreground" /> Claim Calculation
            </h2>
            <div className="space-y-3 text-xs">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Total Claimed:</span>
                <span className="font-medium">{formatCurrency(claimTotalAmount, claim.originalCurrency)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Policy Limit Cap:</span>
                <span className="font-medium text-foreground">{formatCurrency(policyCap)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Advance Deducted:</span>
                <span className="font-medium text-amber-600">- {formatCurrency(advanceAdjusted, claim.originalCurrency)}</span>
              </div>
              <div className="flex justify-between border-t pt-2 mt-2">
                <span className="text-muted-foreground font-medium">Net Payable:</span>
                <span className="font-bold text-lg text-primary">{formatCurrency(netReimbursable, claim.originalCurrency)}</span>
              </div>
              <div className="flex justify-between border-t pt-2 mt-2">
                <span className="text-muted-foreground">Approver:</span>
                <span className="font-medium">{approverUsername}</span>
              </div>
            </div>
          </div>

          {/* Policy Breach Alert Card */}
          {isExceedingPolicy && (
            <div className="p-4 bg-amber-50 dark:bg-amber-950/20 border border-amber-300 dark:border-amber-800 rounded-lg shadow-sm space-y-2">
              <h2 className="text-xs font-bold text-amber-800 dark:text-amber-300 flex items-center gap-1.5">
                <AlertTriangle className="h-4 w-4 text-amber-600 shrink-0" />
                Policy Limit Breach Warning
              </h2>
              <p className="text-xs text-amber-900 dark:text-amber-200 leading-relaxed">
                The total claimed amount (<strong>{formatCurrency(claimTotalAmount)}</strong>) exceeds the assigned policy threshold (<strong>{formatCurrency(policyCap)}</strong>).
              </p>
              <div className="text-[11px] bg-amber-100/70 dark:bg-amber-900/40 p-2 rounded text-amber-950 dark:text-amber-200">
                <strong>Flow Status:</strong> Flagged → Routed to <strong>Compliance Officer</strong>. Once approved by Compliance Officer, it advances to the <strong>Financial Manager</strong> for disbursement.
              </div>
            </div>
          )}

          {claim.reimbursement && (
            <div className="p-4 bg-emerald-50 dark:bg-emerald-950/20 border border-emerald-200 dark:border-emerald-900 rounded-lg shadow-sm space-y-2">
              <h2 className="text-xs font-bold text-emerald-700 dark:text-emerald-400">Payment Processed</h2>
              <div className="space-y-1 text-[11px] text-emerald-800 dark:text-emerald-300">
                <p>Method: {claim.reimbursement.paymentMethod}</p>
                <p>Reference: {claim.reimbursement.transactionReference}</p>
                <p>Paid Amount: {formatCurrency(claim.reimbursement.amount)}</p>
              </div>
            </div>
          )}

          {claim.flaggedReason && (
            <div className="p-4 bg-amber-50 dark:bg-amber-950/10 border border-amber-200 dark:border-amber-900 rounded-lg shadow-sm space-y-2">
              <h2 className="text-xs font-bold text-amber-800 dark:text-amber-400 flex items-center gap-1">
                <AlertTriangle className="h-3.5 w-3.5" /> Flagged Reason
              </h2>
              <p className="text-xs italic text-amber-950 dark:text-amber-300">"{claim.flaggedReason}"</p>
            </div>
          )}

          {/* Trip Details card */}
          <div className="p-4 bg-card border border-border rounded-lg shadow-sm space-y-4">
            <h2 className="text-sm font-semibold border-b pb-2 flex items-center gap-2">
              <Briefcase className="h-4 w-4 text-muted-foreground" /> Trip Details
            </h2>
            {claim.tripRequestId == null ? (
              <p className="text-xs text-muted-foreground py-2 text-center">No trip linked to this claim.</p>
            ) : !linkedTrip ? (
              <div className="flex h-16 items-center justify-center">
                <div className="h-5 w-5 animate-spin rounded-full border-4 border-primary border-t-transparent"></div>
              </div>
            ) : (
              <div className="space-y-2 text-xs">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Trip ID:</span>
                  <span className="font-semibold">#{linkedTrip.id}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Destination:</span>
                  <span className="font-medium">{linkedTrip.destination}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Purpose:</span>
                  <span className="font-medium text-right max-w-[60%]">{linkedTrip.purpose}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Travel Dates:</span>
                  <span className="font-medium">{formatDate(linkedTrip.departureDate)} - {formatDate(linkedTrip.returnDate)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Travel Type:</span>
                  <span className="font-medium">{linkedTrip.travelType}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Trip Status:</span>
                  <StatusBadge status={linkedTrip.status} />
                </div>
                <div className="flex justify-between pt-2 border-t mt-2">
                  <span className="text-muted-foreground">Employee:</span>
                  <span className="font-medium">{linkedTrip.employee?.username || "—"}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Approver:</span>
                  <span className="font-medium">{linkedTrip.approver?.username || "—"}</span>
                </div>
                <div className="pt-2">
                  <Button
                    variant="outline"
                    size="sm"
                    className="w-full h-7 text-xs"
                    onClick={() => navigate(`/trips/${linkedTrip.id}`)}
                  >
                    Open Full Trip Record
                  </Button>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Right Side: Expense Line items */}
        <div className="md:col-span-2 space-y-4">
          <div className="p-4 bg-card border border-border rounded-lg shadow-sm space-y-4">
            <div className="flex items-center justify-between border-b pb-2">
              <h2 className="text-sm font-semibold flex items-center gap-2">
                <Receipt className="h-4 w-4 text-muted-foreground" /> Receipts & Invoices
              </h2>
              {isEmployee && claim.status === "DRAFT" && (
                <Dialog
                  open={isLineDialogOpen}
                  onOpenChange={(open) => {
                    setIsLineDialogOpen(open);
                    if (!open) handleRemoveAttachment();
                  }}
                >
                  <DialogTrigger asChild>
                    <Button size="sm" className="gap-1 h-7 text-xs bg-purple-600 hover:bg-purple-700">
                      <Plus className="h-3.5 w-3.5" /> Add Receipt
                    </Button>
                  </DialogTrigger>
                  <DialogContent className="max-w-sm">
                    <DialogHeader>
                      <DialogTitle>Add Expense Line</DialogTitle>
                    </DialogHeader>
                    <form onSubmit={handleAddLine} className="space-y-3 text-xs">
                      <div className="space-y-1">
                        <Label>Category</Label>
                        <select
                          className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-sm transition-colors text-foreground"
                          value={category}
                          onChange={(e) => setCategory(e.target.value)}
                        >
                          <option value="ACCOMMODATION">Accommodation</option>
                          <option value="MEALS">Meals / Food</option>
                          <option value="TRANSPORT">Transport / Conveyance</option>
                          <option value="VISA">Visa Fees</option>
                          <option value="MISC">Miscellaneous</option>
                        </select>
                      </div>

                      <div className="grid grid-cols-2 gap-3">
                        <div className="space-y-1">
                          <Label>Date</Label>
                          <Input type="date" required value={expenseDate} onChange={(e) => setExpenseDate(e.target.value)} />
                        </div>
                        <div className="space-y-1">
                          <Label>Amount (USD)</Label>
                          <Input type="number" required min={1} value={amount} onChange={(e) => setAmount(Number(e.target.value))} />
                        </div>
                      </div>

                      <div className="space-y-1">
                        <Label>Attachment</Label>
                        <input
                          ref={fileInputRef}
                          type="file"
                          accept={ALLOWED_FILE_EXTENSIONS}
                          onChange={handleFileUpload}
                          disabled={isUploading}
                          className="hidden"
                        />

                        {!receiptFileName ? (
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            className="gap-1.5 h-8 text-xs w-full justify-center"
                            disabled={isUploading}
                            onClick={() => fileInputRef.current?.click()}
                          >
                            <Paperclip className="h-3.5 w-3.5" />
                            {isUploading ? "Uploading..." : "Document Add"}
                          </Button>
                        ) : (
                          <div className="flex items-center justify-between gap-2 p-2 border rounded-md bg-muted/20">
                            <div className="flex items-center gap-2 min-w-0">
                              {receiptFileType === "application/pdf" ? (
                                <FileText className="h-4 w-4 text-red-500 shrink-0" />
                              ) : (
                                <ImageIcon className="h-4 w-4 text-blue-500 shrink-0" />
                              )}
                              <span className="text-[11px] text-foreground truncate">{receiptFileName}</span>
                            </div>
                            <button
                              type="button"
                              onClick={handleRemoveAttachment}
                              className="text-muted-foreground hover:text-destructive shrink-0"
                            >
                              <X className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        )}
                        <p className="text-[10px] text-muted-foreground">Accepted formats: PDF, JPEG, PNG.</p>
                      </div>

                      <div className="flex justify-end gap-2 pt-2">
                        <Button type="button" variant="outline" onClick={() => setIsLineDialogOpen(false)}>
                          Cancel
                        </Button>
                        <Button type="submit" disabled={addLineMutation.isPending || isUploading}>
                          Save item
                        </Button>
                      </div>
                    </form>
                  </DialogContent>
                </Dialog>
              )}
            </div>

            <div className="divide-y divide-border">
              {linesLoading ? (
                <div className="flex h-16 items-center justify-center">
                  <div className="h-5 w-5 animate-spin rounded-full border-4 border-primary border-t-transparent"></div>
                </div>
              ) : expenseLines.length === 0 ? (
                <p className="text-xs text-muted-foreground py-4 text-center">No lines added yet.</p>
              ) : (
                expenseLines.map((line) => {
                  const lineStatus = line.status || "INCLUDED";
                  const isFlagged = lineStatus === "FLAGGED" || lineStatus === "UNDER_REVIEW";

                  const hasReceipt = Boolean(line.receiptPath && String(line.receiptPath).trim().length > 0);
                  const lineCategoryCap = line.category === "MEALS" 
                    ? (matchedPolicy?.perDiemRate || 100) 
                    : line.category === "TRANSPORT" 
                    ? (matchedPolicy?.localConveyanceLimit || 50) 
                    : (matchedPolicy?.maxAmountPerTrip || 1000);
                  const exceedsCap = (line.amount || 0) > lineCategoryCap;

                  const remarks = line.complianceRemarks || "";
                  const isReceiptError = !hasReceipt;
                  const isExpenseError = exceedsCap || remarks.toLowerCase().includes("exceed") || remarks.toLowerCase().includes("limit") || remarks.toLowerCase().includes("expense limit error") || remarks.toLowerCase().includes("per diem");
                  const hasCustomRemarks = remarks && !remarks.toLowerCase().includes("receipt is missing") && !remarks.toLowerCase().includes("exceeds policy limit");

                  return (
                    <div key={line.id} className="py-4 border-b last:border-0 border-border space-y-3 text-xs">
                      <div className="flex items-start justify-between gap-3">
                        <div className="space-y-1">
                          <div className="flex items-center gap-2">
                            <span className="font-bold text-sm">{line.category}</span>
                            <StatusBadge status={lineStatus} />
                          </div>
                          <p className="text-xs text-muted-foreground">Date: {formatDate(line.expenseDate)}</p>
                          {line.receiptPath ? (
                            <p
                              className="text-xs text-purple-600 font-medium flex items-center gap-1 cursor-pointer hover:underline"
                              onClick={() => {
                                const docId = Number(line.receiptPath);
                                if (!isNaN(docId) && docId > 0) downloadDocument(docId, `receipt-${line.id}.pdf`);
                                else window.open(line.receiptPath, "_blank");
                              }}
                            >
                              <Paperclip className="h-3.5 w-3.5" /> Download Receipt
                            </p>
                          ) : null}

                          {lineStatus === "INCLUDED" || lineStatus === "CLAIMED" ? (
                            <p className="text-xs text-emerald-600 dark:text-emerald-400 flex items-center gap-1 font-medium pt-0.5">
                              <AlertTriangle className="h-3.5 w-3.5 text-emerald-500 shrink-0" />
                              {lineStatus === "CLAIMED" ? "Reimbursement disbursed. Claimed successfully." : "Automated check passed. All limits satisfied."}
                            </p>
                          ) : (
                            <div className="space-y-1 pt-1">
                              {isReceiptError && (
                                <p className="text-xs text-red-600 dark:text-red-400 flex items-center gap-1 font-semibold">
                                  <AlertTriangle className="h-3.5 w-3.5 text-red-500 shrink-0" />
                                  <span>Receipt Error: Receipt document is missing.</span>
                                </p>
                              )}
                              {isExpenseError && (
                                <p className="text-xs text-amber-700 dark:text-amber-400 flex items-center gap-1 font-semibold">
                                  <AlertTriangle className="h-3.5 w-3.5 text-amber-500 shrink-0" />
                                  <span>
                                    Expense Error: Amount ({formatCurrency(line.amount)}) exceeds policy limit cap ({formatCurrency(lineCategoryCap)}).
                                  </span>
                                </p>
                              )}
                              {hasCustomRemarks && !isReceiptError && !isExpenseError && (
                                <p className="text-xs text-amber-700 dark:text-amber-400 flex items-center gap-1 font-medium">
                                  <AlertTriangle className="h-3.5 w-3.5 text-amber-500 shrink-0" />
                                  <span>{remarks}</span>
                                </p>
                              )}
                            </div>
                          )}
                        </div>

                        <div className="flex items-center gap-3">
                          <span className="font-bold text-base text-primary">
                            {formatCurrency(line.amount, line.originalCurrency)}
                          </span>
                        </div>
                      </div>

                      {/* Inline Justification Box for FLAGGED lines */}
                      {isFlagged && (
                        <div className="p-3 bg-card border border-border rounded-lg space-y-2 text-xs">
                          <div className="flex items-center gap-1.5 text-foreground font-semibold text-xs">
                            <AlertTriangle className="h-4 w-4 text-amber-500 shrink-0" />
                            <span>This line is flagged. Add your justification to send for compliance review.</span>
                          </div>
                          <textarea
                            className="w-full min-h-[60px] p-2 text-xs rounded-md border border-input bg-transparent text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-ring"
                            placeholder="Explain why this expense was necessary despite the policy limit..."
                            value={lineJustifications[line.id] || ""}
                            onChange={(e) => setLineJustifications((prev) => ({ ...prev, [line.id]: e.target.value }))}
                          />
                          <div>
                            <Button
                              size="sm"
                              className="bg-blue-500 hover:bg-blue-600 text-white font-medium text-xs h-8 px-4"
                              disabled={justifyLineMutation.isPending}
                              onClick={() => handleSendToCompliance(line.id)}
                            >
                              Send to Compliance
                            </Button>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Reimbursement Payment Processing Dialog */}
      <Dialog open={isReimburseDialogOpen} onOpenChange={setIsReimburseDialogOpen}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Process Reimbursement Payment</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleReimburseSubmit} className="space-y-3 text-xs">
            <div className="space-y-1">
              <Label>Payment Mode</Label>
              <select
                className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-sm transition-colors text-foreground"
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value)}
              >
                <option value="BANK_TRANSFER">Bank Wire / Transfer</option>
                <option value="CREDIT_CARD">Corporate Card reimbursement</option>
                <option value="CASH">Petty Cash</option>
              </select>
            </div>

            <div className="space-y-1">
              <Label>Transaction Reference ID</Label>
              <Input
                required
                placeholder="TXN123456789"
                value={txnRef}
                onChange={(e) => setTxnRef(e.target.value)}
              />
            </div>

            <div className="space-y-1">
              <Label>Payment Amount (USD)</Label>
              <Input
                type="number"
                required
                value={reimbAmount}
                onChange={(e) => setReimbAmount(Number(e.target.value))}
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" onClick={() => setIsReimburseDialogOpen(false)}>
                Cancel
              </Button>
              <Button type="submit">Disburse Payment</Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default ExpenseDetails;
