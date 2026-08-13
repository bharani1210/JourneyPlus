import React, { useState } from "react";
import { useClaims, useReimburseClaim } from "../../hooks";
import { useToast } from "../../components/ui/toast";
import { Button } from "../../components/ui/button";
import { Input } from "../../components/ui/input";
import { Label } from "../../components/ui/label";
import { DataTable } from "../../components/DataTable";
import { formatCurrency } from "../../lib/utils";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "../../components/ui/dialog";
import { ShieldCheck, CheckCircle } from "lucide-react";

export const ExpensesQueue = () => {
  const { toast } = useToast();
  const [selectedClaimId, setSelectedClaimId] = useState(null);

  // Form fields
  const [paymentMethod, setPaymentMethod] = useState("BANK_TRANSFER");
  const [txnRef, setTxnRef] = useState("");
  const [amount, setAmount] = useState(0);

  const { data: claims, isLoading } = useClaims("FINANCE");
  const reimburseMutation = useReimburseClaim();

  // Show approved (reimbursable) claims plus any already processed ones so the
  // action state (Process Payment -> Processed/Completed) stays visible to Finance.
  const approvedClaims =
    claims?.filter((c) => ["APPROVED", "PAID", "PARTIALLY_PAID"].includes(c.status)) || [];

  const selectedClaim = approvedClaims.find((c) => c.id === selectedClaimId);
  const isRefund = selectedClaim && (selectedClaim.netReimbursable ?? selectedClaim.totalAmount) < 0;
  const targetAmount = selectedClaim ? Math.abs(selectedClaim.netReimbursable ?? selectedClaim.totalAmount) : 0;

  const handleReimburse = (e) => {
    e.preventDefault();
    if (!selectedClaimId) return;

    reimburseMutation.mutate(
      {
        claimId: selectedClaimId,
        paymentMethod,
        transactionReference: txnRef,
        amount: Number(amount),
      },
      {
        onSuccess: () => {
          toast(
            isRefund
              ? "Refund amount recorded and settled successfully"
              : "Expense claim reimbursed successfully",
            "success",
            isRefund ? "Refund Settled" : "Paid"
          );
          setSelectedClaimId(null);
          setTxnRef("");
          setIsDialogOpen(false);
        },
        onError: (err) => {
          toast(err.response?.data?.message || "Submission failed", "error");
        },
      }
    );
  };

  const columns = [
    {
      header: "Claim ID",
      accessor: (c) => <span className="font-semibold">#{c.id}</span>,
    },
    {
      header: "Title",
      accessor: (c) => (
        <div className="space-y-1">
          <div className="font-medium text-foreground">{c.claimTitle}</div>
          {c.flaggedReason || c.complianceNotes || c.totalAmount > 1000 ? (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-indigo-50 text-indigo-700 dark:bg-indigo-950/30 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800">
              <ShieldCheck className="h-3 w-3" /> Compliance Approved
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium bg-emerald-50 text-emerald-700 dark:bg-emerald-950/20 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-900">
              <CheckCircle className="h-3 w-3" /> Standard Policy Verified
            </span>
          )}
        </div>
      ),
    },
    {
      header: "Claim Calculation",
      accessor: (c) => {
        const net = c.netReimbursable ?? c.totalAmount;
        const refundRequired = net < 0;
        return (
          <div className="text-xs space-y-0.5">
            <div>Total Claimed: <span className="font-medium">{formatCurrency(c.totalAmount, c.originalCurrency)}</span></div>
            {c.advanceAdjusted > 0 && (
              <div className="text-muted-foreground">
                Advance Deducted: <span className="text-amber-600">-{formatCurrency(c.advanceAdjusted, c.originalCurrency)}</span>
              </div>
            )}
            <div className={refundRequired ? "text-amber-600 font-semibold" : "text-green-700 font-semibold"}>
              {refundRequired ? "Refund Due:" : "Net Payable:"} {formatCurrency(Math.abs(net), c.originalCurrency)}
            </div>
          </div>
        );
      },
    },
    {
      header: "Action",
      accessor: (c) => {
        const net = c.netReimbursable ?? c.totalAmount;
        const refundRequired = net < 0;
        const isProcessed = c.status === "PAID" || c.status === "PARTIALLY_PAID";
        if (isProcessed) {
          return (
            <div className="flex justify-end">
              <Button
                size="sm"
                disabled
                className="bg-emerald-600 hover:bg-emerald-600 disabled:opacity-100 cursor-default"
              >
                {c.status === "PAID" ? "Completed" : "Processed"}
              </Button>
            </div>
          );
        }
        return (
          <div className="flex justify-end">
            <Button
              size="sm"
              onClick={() => {
                setSelectedClaimId(c.id);
                setAmount(Math.abs(net));
                setIsDialogOpen(true);
              }}
              className={refundRequired ? "bg-amber-600 hover:bg-amber-700" : "bg-purple-600 hover:bg-purple-700"}
            >
              {refundRequired ? "Confirm Refund" : "Process Payment"}
            </Button>
          </div>
        );
      },
      align: "right",
    },
  ];

  const [isDialogOpen, setIsDialogOpen] = useState(false);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Expenses Reimbursement Queue</h1>
        <p className="text-xs text-muted-foreground">
          Finance workspace for processing payments and settling advanced balances on approved employee expense claims.
        </p>
      </div>

      <DataTable
        columns={columns}
        data={approvedClaims}
        isLoading={isLoading}
        emptyMessage="No approved expense claims pending reimbursement or settlement."
      />

      <Dialog
        open={isDialogOpen && !!selectedClaimId}
        onOpenChange={(op) => {
          setIsDialogOpen(op);
          if (!op) setSelectedClaimId(null);
        }}
      >
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>
              {isRefund ? "Confirm Refund Receipt" : "Disburse Reimbursement"}
            </DialogTitle>
          </DialogHeader>
          <form onSubmit={handleReimburse} className="space-y-3 text-xs">
            {isRefund ? (
              <p className="text-muted-foreground text-[11px] leading-relaxed">
                The employee spent less than the cash advance allowance. Confirm that you have received the refund balance of <strong>{formatCurrency(targetAmount)}</strong> from cooperation.
              </p>
            ) : (
              <p className="text-muted-foreground text-[11px] leading-relaxed">
                Please enter transaction details for the disbursement of <strong>{formatCurrency(targetAmount)}</strong> to the employee.
              </p>
            )}

            <div className="space-y-1">
              <Label>{isRefund ? "Refund Source Method" : "Payment Mode"}</Label>
              <select
                className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-sm transition-colors text-foreground"
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value)}
              >
                <option value="BANK_TRANSFER">Bank Wire / Transfer</option>
                <option value="CREDIT_CARD">{isRefund ? "Card Refund / Credit" : "Credit Card transfer"}</option>
                <option value="CASH">Petty Cash</option>
              </select>
            </div>

            <div className="space-y-1">
              <Label>Transaction Reference ID</Label>
              <Input
                required
                placeholder={isRefund ? "REF123456789" : "TXN123456789"}
                value={txnRef}
                onChange={(e) => setTxnRef(e.target.value)}
              />
            </div>

            <div className="space-y-1">
              <Label>
                {isRefund ? "Refund Balance Amount (USD)" : "Reimbursement Amount (USD)"}
              </Label>
              <Input
                type="number"
                required
                value={amount}
                onChange={(e) => setAmount(Number(e.target.value))}
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  setIsDialogOpen(false);
                  setSelectedClaimId(null);
                }}
              >
                Cancel
              </Button>
              <Button type="submit" className={isRefund ? "bg-amber-600 hover:bg-amber-700" : ""}>
                {isRefund ? "Confirm Settle Refund" : "Submit Disbursement"}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default ExpensesQueue;
