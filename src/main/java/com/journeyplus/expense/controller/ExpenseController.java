package com.journeyplus.expense.controller;

import com.journeyplus.expense.entity.ExpenseClaim;
import com.journeyplus.expense.entity.ExpenseLine;
import com.journeyplus.expense.entity.ExpenseStatus;
import com.journeyplus.expense.entity.Reimbursement;
import com.journeyplus.expense.service.ExpenseService;
import com.journeyplus.iam.entity.User;
import com.journeyplus.iam.repository.UserRepository;
import com.journeyplus.trip.entity.TripRequest;
import com.journeyplus.trip.service.TripService;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;
import io.swagger.v3.oas.annotations.Operation;

import java.util.List;

@RestController
@RequestMapping("/api/expenses")
public class ExpenseController {

    private final ExpenseService expenseService;
    private final TripService tripService;
    private final UserRepository userRepository;

    public ExpenseController(ExpenseService expenseService, TripService tripService, UserRepository userRepository) {
        this.expenseService = expenseService;
        this.tripService = tripService;
        this.userRepository = userRepository;
    }

    @PostMapping
    @PreAuthorize("hasRole('EMPLOYEE')")
    @Operation(summary = "Create an expense claim", description = "Create an expense claim for a trip. Provide 'tripRequestId' as request parameter and claim fields in the JSON body.")
    public ResponseEntity<ExpenseClaim> createExpenseClaim(
            @RequestParam Long tripRequestId,
            @RequestBody com.journeyplus.expense.dto.ExpenseClaimRequest claimRequest,
            @AuthenticationPrincipal User employee) {

        TripRequest trip = tripService.getTripRequest(tripRequestId);
        if (!trip.getEmployee().getId().equals(employee.getId())) {
            throw new IllegalArgumentException("Trip request does not belong to the authenticated employee");
        }

        ExpenseClaim claim = new ExpenseClaim();
        claim.setTripRequest(trip);
        claim.setEmployee(employee);
        claim.setClaimTitle(claimRequest.getClaimTitle());
        claim.setSubmittedDate(claimRequest.getSubmittedDate());
        if (claimRequest.getTotalAmount() != null) claim.setTotalAmount(new java.math.BigDecimal(claimRequest.getTotalAmount().toString()));
        claim.setOriginalCurrency(claimRequest.getOriginalCurrency());

        // Approver: use an explicitly-provided approverUsername if given,
        // otherwise default to the trip's own approver (the claim is filed
        // against this trip, so its approving manager is already known and
        // shouldn't need to be re-entered/re-resolved by the employee).
        if (claimRequest.getApproverUsername() != null && !claimRequest.getApproverUsername().isBlank()) {
            User mgr = userRepository.findByUsername(claimRequest.getApproverUsername())
                    .orElseThrow(() -> new IllegalArgumentException("Approving manager not found: " + claimRequest.getApproverUsername()));
            claim.setApprover(mgr);
        } else if (trip.getApprover() != null) {
            claim.setApprover(trip.getApprover());
        }

        return ResponseEntity.ok(expenseService.createExpenseClaim(claim, claimRequest.getExpenseLines()));
    }

    @PostMapping("/{claimId}/lines")
    @PreAuthorize("hasRole('EMPLOYEE')")
    @Operation(summary = "Add an expense line", description = "Add an expense line to an existing claim. Provide expense line JSON in the request body.")
    public ResponseEntity<ExpenseLine> addExpenseLine(
            @PathVariable Long claimId,
            @RequestBody com.journeyplus.expense.dto.ExpenseLineRequest lineRequest) {
        ExpenseLine line = new ExpenseLine();
        line.setExpenseDate(lineRequest.getExpenseDate());
        line.setCategory(lineRequest.getCategory());
        line.setAmount(lineRequest.getAmount());
        line.setOriginalCurrency(lineRequest.getOriginalCurrency());
        line.setReceiptPath(lineRequest.getReceiptPath());

        return ResponseEntity.ok(expenseService.addExpenseLine(claimId, line));
    }

    @PostMapping("/{claimId}/lines/{lineId}/submit")
    @PreAuthorize("hasRole('EMPLOYEE')")
    @Operation(summary = "Submit an expense line for compliance re-check", description = "Trigger compliance re-check and persist the expense line. This does not submit the entire claim.")
    public ResponseEntity<ExpenseLine> submitExpenseLine(
            @PathVariable Long claimId,
            @PathVariable Long lineId) {
        return ResponseEntity.ok(expenseService.submitExpenseLine(claimId, lineId));
    }

    @PostMapping("/{claimId}/submit")
    @PreAuthorize("hasRole('EMPLOYEE')")
    public ResponseEntity<ExpenseClaim> submitExpenseClaim(@PathVariable Long claimId) {
        return ResponseEntity.ok(expenseService.submitExpenseClaim(claimId));
    }

    @PostMapping("/{claimId}/submit-justification")
    @PreAuthorize("hasRole('EMPLOYEE')")
    public ResponseEntity<ExpenseClaim> submitJustification(
            @PathVariable Long claimId,
            @RequestParam String reason) {
        return ResponseEntity.ok(expenseService.submitFlaggedJustification(claimId, reason));
    }

    // ── Per-line justification (employee) ───────────────────────────────────
    @PostMapping("/{claimId}/lines/{lineId}/justify")
    @PreAuthorize("hasRole('EMPLOYEE')")
    @Operation(summary = "Submit per-line justification", description = "Employee submits a justification reason for a single FLAGGED expense line. Moves the line to UNDER_REVIEW.")
    public ResponseEntity<ExpenseLine> submitLineJustification(
            @PathVariable Long claimId,
            @PathVariable Long lineId,
            @RequestParam String reason) {
        return ResponseEntity.ok(expenseService.submitLineJustification(claimId, lineId, reason));
    }

    // ── Per-line compliance review (compliance officer) ────────────────────
    @PostMapping("/{claimId}/lines/{lineId}/compliance-approve")
    @PreAuthorize("hasRole('COMPLIANCE')")
    @Operation(summary = "Compliance approves a line", description = "Compliance clears a single UNDER_REVIEW line. Moves it to INCLUDED.")
    public ResponseEntity<ExpenseLine> complianceApproveLine(
            @PathVariable Long claimId,
            @PathVariable Long lineId,
            @RequestParam(required = false) String notes) {
        return ResponseEntity.ok(expenseService.complianceReviewLine(claimId, lineId, true, notes));
    }

    @PostMapping("/{claimId}/lines/{lineId}/compliance-reject")
    @PreAuthorize("hasRole('COMPLIANCE')")
    @Operation(summary = "Compliance rejects a line", description = "Compliance rejects a single UNDER_REVIEW line. Moves it back to FLAGGED so the employee can re-justify.")
    public ResponseEntity<ExpenseLine> complianceRejectLine(
            @PathVariable Long claimId,
            @PathVariable Long lineId,
            @RequestParam(required = false) String notes) {
        return ResponseEntity.ok(expenseService.complianceReviewLine(claimId, lineId, false, notes));
    }


    @PostMapping("/{claimId}/compliance-approve")
    @PreAuthorize("hasAnyRole('COMPLIANCE', 'ADMIN')")
    public ResponseEntity<ExpenseClaim> complianceApprove(
            @PathVariable Long claimId,
            @RequestParam(required = false) String comments) {
        return ResponseEntity.ok(expenseService.complianceReviewClaim(claimId, true, comments));
    }

    @PostMapping("/{claimId}/compliance-reject")
    @PreAuthorize("hasAnyRole('COMPLIANCE', 'ADMIN')")
    public ResponseEntity<ExpenseClaim> complianceReject(
            @PathVariable Long claimId,
            @RequestParam(required = false) String comments) {
        return ResponseEntity.ok(expenseService.complianceReviewClaim(claimId, false, comments));
    }

    @PostMapping("/{claimId}/approve")
    @PreAuthorize("hasAnyRole('APPROVING_MANAGER', 'COMPLIANCE', 'ADMIN')")
    public ResponseEntity<ExpenseClaim> approveExpenseClaim(
            @PathVariable Long claimId,
            @RequestParam(required = false) String comments,
            @AuthenticationPrincipal User manager) {
        return ResponseEntity.ok(expenseService.approveOrRejectExpenseClaim(claimId, ExpenseStatus.APPROVED, comments, manager));
    }

    @PostMapping("/{claimId}/reject")
    @PreAuthorize("hasAnyRole('APPROVING_MANAGER', 'COMPLIANCE', 'ADMIN')")
    public ResponseEntity<ExpenseClaim> rejectExpenseClaim(
            @PathVariable Long claimId,
            @RequestParam(required = false) String comments,
            @AuthenticationPrincipal User manager) {
        return ResponseEntity.ok(expenseService.approveOrRejectExpenseClaim(claimId, ExpenseStatus.REJECTED, comments, manager));
    }

    @PostMapping("/{claimId}/reimburse")
    @PreAuthorize("hasRole('FINANCE')")
    @Operation(summary = "Disburse reimbursement", description = "Create a reimbursement record for a claim. Provide reimbursement JSON in the request body.")
    public ResponseEntity<ExpenseClaim> disburseReimbursement(
            @PathVariable Long claimId,
            @RequestBody Reimbursement reimbursement) {
        return ResponseEntity.ok(expenseService.payReimbursement(claimId, reimbursement));
    }

    @GetMapping("/lines/under-review")
    @PreAuthorize("hasRole('COMPLIANCE')")
    @Operation(summary = "Get all UNDER_REVIEW expense lines", description = "Returns all expense lines awaiting compliance justification review.")
    public ResponseEntity<List<ExpenseLine>> getUnderReviewLines() {
        return ResponseEntity.ok(expenseService.getLinesUnderReview());
    }

    @GetMapping("/my-claims")
    @PreAuthorize("hasRole('EMPLOYEE')")
    public ResponseEntity<List<ExpenseClaim>> getMyClaims(@AuthenticationPrincipal User employee) {
        return ResponseEntity.ok(expenseService.getClaimsByEmployee(employee.getId()));
    }

    @GetMapping("/pending-approvals")
    @PreAuthorize("hasRole('APPROVING_MANAGER')")
    public ResponseEntity<List<ExpenseClaim>> getPendingApprovals(@AuthenticationPrincipal User manager) {
        return ResponseEntity.ok(expenseService.getClaimsByApprovingManager(manager.getId()));
    }

    @GetMapping
    @PreAuthorize("hasAnyRole('FINANCE', 'COMPLIANCE', 'ADMIN')")
    public ResponseEntity<List<ExpenseClaim>> getAllClaims() {
        return ResponseEntity.ok(expenseService.getAllClaims());
    }

    @GetMapping("/{claimId}")
    public ResponseEntity<ExpenseClaim> getExpenseClaim(@PathVariable Long claimId, @AuthenticationPrincipal User user) {
        ExpenseClaim claim = expenseService.getExpenseClaim(claimId);
        if (claim == null) throw new IllegalArgumentException("Expense claim not found");
        org.springframework.security.core.Authentication auth = org.springframework.security.core.context.SecurityContextHolder.getContext().getAuthentication();
        if (auth != null) {
            for (org.springframework.security.core.GrantedAuthority a : auth.getAuthorities()) {
                String r = a.getAuthority();
                if (r != null && (r.endsWith("ADMIN") || r.endsWith("COMPLIANCE") || r.endsWith("FINANCE"))) {
                    return ResponseEntity.ok(claim);
                }
            }
        }
        if (claim.getEmployee() != null && user != null && claim.getEmployee().getId().equals(user.getId())) {
            return ResponseEntity.ok(claim);
        }
        if (claim.getTripRequest() != null && claim.getTripRequest().getApprovingManager() != null && user != null && claim.getTripRequest().getApprovingManager().getId().equals(user.getId())) {
            return ResponseEntity.ok(claim);
        }
        throw new org.springframework.security.access.AccessDeniedException("You are not authorized to view this expense claim");
    }

    @GetMapping("/{claimId}/lines")
    public ResponseEntity<List<ExpenseLine>> getExpenseLines(@PathVariable Long claimId, @AuthenticationPrincipal User user) {
        ExpenseClaim claim = expenseService.getExpenseClaim(claimId);
        if (claim == null) throw new IllegalArgumentException("Expense claim not found");
        org.springframework.security.core.Authentication auth = org.springframework.security.core.context.SecurityContextHolder.getContext().getAuthentication();
        if (auth != null) {
            for (org.springframework.security.core.GrantedAuthority a : auth.getAuthorities()) {
                String r = a.getAuthority();
                if (r != null && (r.endsWith("ADMIN") || r.endsWith("COMPLIANCE") || r.endsWith("FINANCE"))) {
                    return ResponseEntity.ok(expenseService.getLinesByClaim(claimId));
                }
            }
        }
        if (claim.getEmployee() != null && user != null && claim.getEmployee().getId().equals(user.getId())) {
            return ResponseEntity.ok(expenseService.getLinesByClaim(claimId));
        }
        if (claim.getTripRequest() != null && claim.getTripRequest().getApprovingManager() != null && user != null && claim.getTripRequest().getApprovingManager().getId().equals(user.getId())) {
            return ResponseEntity.ok(expenseService.getLinesByClaim(claimId));
        }
        throw new org.springframework.security.access.AccessDeniedException("You are not authorized to view expense lines");
    }
}
