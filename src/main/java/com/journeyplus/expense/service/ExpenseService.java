package com.journeyplus.expense.service;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.util.List;

import lombok.extern.slf4j.Slf4j;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.journeyplus.compliance.service.PolicyComplianceEngine;
import com.journeyplus.config.AuditAction;
import com.journeyplus.event.StatusChangeEvent;
import com.journeyplus.expense.entity.ExpenseClaim;
import com.journeyplus.expense.entity.ExpenseLine;
import com.journeyplus.expense.entity.ExpenseStatus;
import com.journeyplus.expense.entity.Reimbursement;
import com.journeyplus.expense.repository.ExpenseClaimRepository;
import com.journeyplus.expense.repository.ExpenseLineRepository;
import com.journeyplus.expense.repository.ReimbursementRepository;
import com.journeyplus.iam.entity.User;
import com.journeyplus.iam.repository.UserRepository;
import com.journeyplus.expense.dto.ExpenseLineRequest;
import com.journeyplus.advance.repository.AdvanceRequestRepository;

@Service
@Slf4j
public class ExpenseService {

    private final ExpenseClaimRepository expenseClaimRepository;
    private final ExpenseLineRepository expenseLineRepository;
    private final ReimbursementRepository reimbursementRepository;
    private final AdvanceRequestRepository advanceRequestRepository;
    private final com.journeyplus.trip.repository.TripRequestRepository tripRequestRepository;
    private final com.journeyplus.advance.repository.AdvanceSettlementRepository advanceSettlementRepository;
    private final PolicyComplianceEngine complianceEngine;
    private final ApplicationEventPublisher eventPublisher;
    private final UserRepository userRepository;
    private final com.journeyplus.policy.repository.TravelPolicyRepository travelPolicyRepository;
    private final com.journeyplus.compliance.repository.ComplianceAuditRepository complianceAuditRepository;

    public ExpenseService(
            ExpenseClaimRepository expenseClaimRepository,
            ExpenseLineRepository expenseLineRepository,
            ReimbursementRepository reimbursementRepository,
            AdvanceRequestRepository advanceRequestRepository,
            com.journeyplus.trip.repository.TripRequestRepository tripRequestRepository,
            com.journeyplus.advance.repository.AdvanceSettlementRepository advanceSettlementRepository,
            PolicyComplianceEngine complianceEngine,
            ApplicationEventPublisher eventPublisher,
            UserRepository userRepository,
            com.journeyplus.policy.repository.TravelPolicyRepository travelPolicyRepository,
            com.journeyplus.compliance.repository.ComplianceAuditRepository complianceAuditRepository) {
        this.expenseClaimRepository = expenseClaimRepository;
        this.expenseLineRepository = expenseLineRepository;
        this.reimbursementRepository = reimbursementRepository;
        this.advanceRequestRepository = advanceRequestRepository;
        this.tripRequestRepository = tripRequestRepository;
        this.advanceSettlementRepository = advanceSettlementRepository;
        this.complianceEngine = complianceEngine;
        this.eventPublisher = eventPublisher;
        this.userRepository = userRepository;
        this.travelPolicyRepository = travelPolicyRepository;
        this.complianceAuditRepository = complianceAuditRepository;
    }

    // Standard static conversion rates for multi-currency conversion to USD
    private BigDecimal getExchangeRateToUsd(String currency) {
        if (currency == null) return BigDecimal.ONE;
        return switch (currency.toUpperCase()) {
            case "INR" -> new BigDecimal("0.012");
            case "EUR" -> new BigDecimal("1.08");
            case "GBP" -> new BigDecimal("1.25");
            case "JPY" -> new BigDecimal("0.0064");
            case "CAD" -> new BigDecimal("0.73");
            default -> BigDecimal.ONE;
        };
    }

    public void calculateAdvanceAndNetReimbursable(ExpenseClaim claim) {
        if (claim.getTripRequest() == null) {
            claim.setAdvanceAdjusted(BigDecimal.ZERO);
            claim.setNetReimbursable(claim.getTotalAmount());
            return;
        }

        // Find all advance requests for the trip
        List<com.journeyplus.advance.entity.AdvanceRequest> advances =
            advanceRequestRepository.findByTripRequest_Id(claim.getTripRequest().getId());

        BigDecimal totalAdvanceUsd = BigDecimal.ZERO;
        for (com.journeyplus.advance.entity.AdvanceRequest adv : advances) {
            if (adv.getStatus() == com.journeyplus.advance.entity.AdvanceStatus.DISBURSED ||
                adv.getStatus() == com.journeyplus.advance.entity.AdvanceStatus.SETTLED ||
                adv.getStatus() == com.journeyplus.advance.entity.AdvanceStatus.APPROVED) {
                // Check if there are settlements for this advance request
                List<com.journeyplus.advance.entity.AdvanceSettlement> settlements =
                    advanceSettlementRepository.findByAdvanceRequest_Id(adv.getId());
                if (!settlements.isEmpty()) {
                    for (com.journeyplus.advance.entity.AdvanceSettlement set : settlements) {
                        BigDecimal rate = getExchangeRateToUsd(adv.getCurrency());
                        BigDecimal usd = set.getAmountUtilised().multiply(rate);
                        totalAdvanceUsd = totalAdvanceUsd.add(usd);
                    }
                } else {
                    // Fallback to full requested amount if not settled yet
                    if (adv.getUsdEquivalent() != null) {
                        totalAdvanceUsd = totalAdvanceUsd.add(adv.getUsdEquivalent());
                    } else {
                        BigDecimal rate = getExchangeRateToUsd(adv.getCurrency());
                        BigDecimal usd = adv.getRequestedAmount().multiply(rate);
                        totalAdvanceUsd = totalAdvanceUsd.add(usd);
                    }
                }
            }
        }

        // Convert totalAdvanceUsd to claim's original currency
        BigDecimal claimRate = getExchangeRateToUsd(claim.getOriginalCurrency());
        BigDecimal totalAdvanceClaimCurrency = BigDecimal.ZERO;
        if (claimRate.compareTo(BigDecimal.ZERO) > 0) {
            totalAdvanceClaimCurrency = totalAdvanceUsd.divide(claimRate, 2, RoundingMode.HALF_UP);
        }

        claim.setAdvanceAdjusted(totalAdvanceClaimCurrency);

        // ── Net Payable Calculation ──────────────────────────────────────────────
        // Formula: Net Payable = max(0, min(totalClaimed, policyLimit)) - advanceDeducted
        //
        // Step 1: Determine the effective policy cap for this trip/grade.
        //         Defaults to 10,000 if no matching active policy is found.
        BigDecimal policyCap = new BigDecimal("10000.00");
        if (claim.getTripRequest() != null) {
            policyCap = getTripBudgetLimit(claim.getTripRequest());
        }

        // Step 2: The claimable amount is the LESSER of what was claimed and the policy cap.
        //         If total claimed is 0 (no lines added yet), claimable is also 0.
        BigDecimal claimable = claim.getTotalAmount().min(policyCap);
        if (claimable.compareTo(BigDecimal.ZERO) < 0) {
            claimable = BigDecimal.ZERO;
        }

        // Step 3: Net payable = claimable − advance already deducted.
        //         Cannot go below zero (employee won't owe money to the company from claims).
        BigDecimal net = claimable.subtract(totalAdvanceClaimCurrency);
        if (net.compareTo(BigDecimal.ZERO) < 0) {
            net = BigDecimal.ZERO;
        }

        claim.setNetReimbursable(net);
    }

    @Transactional
    @AuditAction(module = "EXPENSE", action = "CREATE_EXPENSE_CLAIM")
    public ExpenseClaim createExpenseClaim(ExpenseClaim claim) {
        return createExpenseClaim(claim, null);
    }

    @Transactional
    @AuditAction(module = "EXPENSE", action = "CREATE_EXPENSE_CLAIM")
    public ExpenseClaim createExpenseClaim(ExpenseClaim claim, List<ExpenseLineRequest> lineRequests) {
        log.info("Attempting to create expense claim with title: '{}'", claim.getClaimTitle());
        if (claim.getTripRequest() == null || claim.getTripRequest().getId() == null) {
            throw new IllegalArgumentException("Trip request is required for creating an expense claim");
        }
        com.journeyplus.trip.entity.TripRequest trip = tripRequestRepository.findById(claim.getTripRequest().getId())
                .orElseThrow(() -> new IllegalArgumentException("Associated Trip Request not found"));
        if (trip.getStatus() != com.journeyplus.trip.entity.TripStatus.COMPLETED) {
            throw new IllegalStateException("Expense claims can only be raised against COMPLETED trip requests");
        }

        // Check if expense lines already exist for this trip
        List<ExpenseClaim> existingClaims = expenseClaimRepository.findByTripRequest_Id(trip.getId());
        for (ExpenseClaim existingClaim : existingClaims) {
            if (!expenseLineRepository.findByExpenseClaim_Id(existingClaim.getId()).isEmpty()) {
                throw new IllegalStateException("Expense lines have already been created for this trip. Duplicate expense line creation is not allowed.");
            }
        }

        claim.setTripRequest(trip);

        claim.setStatus(ExpenseStatus.DRAFT);
        claim.setTotalAmount(BigDecimal.ZERO);
        claim.setUsdEquivalent(BigDecimal.ZERO);
        calculateAdvanceAndNetReimbursable(claim);
        ExpenseClaim saved = expenseClaimRepository.save(claim);
        log.info("Expense claim successfully created with ID: {}", saved.getId());

        if (lineRequests != null && !lineRequests.isEmpty()) {
            for (ExpenseLineRequest lineReq : lineRequests) {
                ExpenseLine line = new ExpenseLine();
                line.setExpenseDate(lineReq.getExpenseDate());
                line.setCategory(lineReq.getCategory());
                line.setAmount(lineReq.getAmount());
                line.setOriginalCurrency(lineReq.getOriginalCurrency());
                line.setReceiptPath(lineReq.getReceiptPath());

                line.setId(null);
                line.setExpenseClaim(saved);
                line.setPolicyComplianceStatus("COMPLIANT");
                line.setComplianceRemarks(null);

                if (line.getAmount() == null) {
                    throw new IllegalArgumentException("Expense line amount is required");
                }
                if (line.getOriginalCurrency() == null) {
                    line.setOriginalCurrency(saved.getOriginalCurrency());
                }

                BigDecimal rate = getExchangeRateToUsd(line.getOriginalCurrency());
                BigDecimal usdEquivalent = line.getAmount().multiply(rate).setScale(2, RoundingMode.HALF_UP);
                line.setUsdEquivalent(usdEquivalent);

                ExpenseLine savedLine = expenseLineRepository.save(line);
                complianceEngine.runComplianceCheck(savedLine);
                expenseLineRepository.save(savedLine);
            }
            recomputeClaimTotals(saved);
            saved = expenseClaimRepository.findById(saved.getId()).orElse(saved);
        }

        return saved;
    }

    @Transactional
    @AuditAction(module = "EXPENSE", action = "ADD_EXPENSE_LINE")
    public ExpenseLine addExpenseLine(Long claimId, ExpenseLine line) {
        log.info("Attempting to add expense line of category '{}', amount '{}' {} to claim ID: {}",
                line.getCategory(), line.getAmount(), line.getOriginalCurrency(), claimId);

        ExpenseClaim claim = expenseClaimRepository.findById(claimId)
                .orElseThrow(() -> new IllegalArgumentException("Expense claim not found"));

        if (claim.getStatus() != ExpenseStatus.DRAFT) {
            throw new IllegalStateException("Can only add expense lines to DRAFT claims");
        }

        line.setId(null);
        line.setExpenseClaim(claim);
        line.setPolicyComplianceStatus("COMPLIANT");
        line.setComplianceRemarks(null);

        if (line.getAmount() == null) {
            throw new IllegalArgumentException("Expense line amount is required");
        }
        if (line.getOriginalCurrency() == null) line.setOriginalCurrency(claim.getOriginalCurrency());

        BigDecimal rate = getExchangeRateToUsd(line.getOriginalCurrency());
        BigDecimal usdEquivalent = line.getAmount().multiply(rate).setScale(2, RoundingMode.HALF_UP);
        line.setUsdEquivalent(usdEquivalent);

        ExpenseLine savedLine = expenseLineRepository.save(line);
        complianceEngine.runComplianceCheck(savedLine);
        savedLine = expenseLineRepository.save(savedLine);

        recomputeClaimTotals(claim);
        return savedLine;
    }

    @Transactional
    public void recomputeClaimTotals(ExpenseClaim claim) {
        List<ExpenseLine> lines = expenseLineRepository.findByExpenseClaim_Id(claim.getId());
        BigDecimal totalClaimed = BigDecimal.ZERO;
        BigDecimal usdTotal = BigDecimal.ZERO;
        for (ExpenseLine l : lines) {
            if (l.getAmount() != null) {
                totalClaimed = totalClaimed.add(l.getAmount());
                usdTotal = usdTotal.add(l.getUsdEquivalent() != null ? l.getUsdEquivalent() : BigDecimal.ZERO);
            }
        }
        claim.setTotalAmount(totalClaimed);
        claim.setUsdEquivalent(usdTotal);
        calculateAdvanceAndNetReimbursable(claim);
        expenseClaimRepository.save(claim);
    }

    public BigDecimal getTripBudgetLimit(com.journeyplus.trip.entity.TripRequest trip) {
        if (trip == null || trip.getEmployee() == null || trip.getEmployee().getGrade() == null) {
            return new BigDecimal("10000.00");
        }
        String gradeId = trip.getEmployee().getGrade().getId();
        String tType = trip.getTravelType();
        com.journeyplus.policy.entity.TravelType travelType = com.journeyplus.policy.entity.TravelType.DOMESTIC;
        if (tType != null && ("INTERNATIONAL".equalsIgnoreCase(tType) || "INTL".equalsIgnoreCase(tType))) {
            travelType = com.journeyplus.policy.entity.TravelType.INTERNATIONAL;
        }
        java.time.LocalDateTime tripDateTime = trip.getDepartureDate().atStartOfDay();
        List<com.journeyplus.policy.entity.TravelPolicy> policies = travelPolicyRepository.findListByGrade_IdAndTravelTypeAndStatus(gradeId, travelType, com.journeyplus.policy.entity.PolicyStatus.ACTIVE)
                .stream()
                .filter(p -> p.getEffectiveDate() != null && !p.getEffectiveDate().isAfter(tripDateTime))
                .sorted(java.util.Comparator.comparing(com.journeyplus.policy.entity.TravelPolicy::getEffectiveDate).reversed())
                .toList();
        if (!policies.isEmpty()) {
            return policies.get(0).getMaxAmountPerTrip();
        }
        return new BigDecimal("10000.00");
    }

    @Transactional
    @AuditAction(module = "EXPENSE", action = "SUBMIT_EXPENSE_CLAIM")
    public ExpenseClaim submitExpenseClaim(Long claimId) {
        log.info("Attempting to submit expense claim ID: {}", claimId);
        ExpenseClaim claim = expenseClaimRepository.findById(claimId)
                .orElseThrow(() -> {
                    log.warn("Failed to submit: Expense claim ID {} not found", claimId);
                    return new IllegalArgumentException("Expense claim not found");
                });

        if (claim.getStatus() != ExpenseStatus.DRAFT) {
            log.warn("Failed to submit: Claim ID {} is in state {}, only DRAFT claims can be submitted", claimId, claim.getStatus());
            throw new IllegalStateException("Only DRAFT claims can be submitted");
        }

        List<com.journeyplus.expense.entity.ExpenseLine> allLines = expenseLineRepository.findByExpenseClaim_Id(claimId);
        if (allLines.isEmpty()) {
            throw new IllegalStateException("Cannot submit a claim with no expense lines");
        }

        // Check if all lines are still FLAGGED or UNDER_REVIEW - cannot submit until at least one is INCLUDED
        long includedCount = allLines.stream()
                .filter(l -> l.getStatus() == com.journeyplus.expense.entity.ExpenseLineStatus.INCLUDED)
                .count();
        if (includedCount == 0) {
            throw new IllegalStateException("At least one expense line must be INCLUDED (compliance-cleared) before submitting the claim.");
        }

        // Recompute totals using only INCLUDED lines
        recomputeClaimTotals(claim);
        claim.setStatus(ExpenseStatus.INCLUDED);
        claim.setSubmittedDate(LocalDate.now());
        ExpenseClaim saved = expenseClaimRepository.save(claim);
        log.info("Expense claim ID: {} submitted as INCLUDED (with {} INCLUDED lines out of {} total) - forwarded to manager", claimId, includedCount, allLines.size());

        // Notify Manager
        User approver = claim.getApprover();
        if (approver == null && claim.getTripRequest() != null) {
            approver = claim.getTripRequest().getApprover();
        }
        if (approver == null && claim.getTripRequest() != null) {
            approver = claim.getTripRequest().getApprovingManager();
        }
        if (approver != null) {
            long flaggedCount = allLines.size() - includedCount;
            String flaggedNote = flaggedCount > 0 ? " Note: " + flaggedCount + " line(s) are still pending compliance review and excluded from this submission." : "";
            eventPublisher.publishEvent(new StatusChangeEvent(
                approver.getId(),
                "Expense Claim Submitted",
                "An expense claim titled '" + claim.getClaimTitle() + "' has been submitted by " +
                claim.getEmployee().getUsername() + " and is awaiting your review." + flaggedNote,
                claim.getEmployee() != null ? claim.getEmployee().getId() : null,
                claim.getEmployee() != null ? claim.getEmployee().getUsername() : null,
                com.journeyplus.notification.entity.NotificationCategory.ExpenseClaim
            ));
        }
        return saved;
    }

    @Transactional
    public ExpenseClaim submitFlaggedJustification(Long claimId, String reason) {
        log.info("Submitting justification for flagged claim ID: {}", claimId);
        ExpenseClaim claim = expenseClaimRepository.findById(claimId)
                .orElseThrow(() -> new IllegalArgumentException("Expense claim not found"));

        if (claim.getStatus() != ExpenseStatus.FLAGGED) {
            throw new IllegalStateException("Only FLAGGED claims can submit a justification");
        }

        claim.setStatus(ExpenseStatus.UNDER_REVIEW);
        claim.setFlaggedReason(reason);
        ExpenseClaim saved = expenseClaimRepository.save(claim);

        // Notify Compliance
        try {
            List<User> complianceUsers = userRepository.findAll().stream()
                .filter(u -> u.getRole() == com.journeyplus.iam.entity.Role.COMPLIANCE)
                .toList();
            for (User comp : complianceUsers) {
                eventPublisher.publishEvent(new StatusChangeEvent(
                    comp.getId(),
                    "Flagged Expense Claim Review",
                    "A flagged expense claim '" + claim.getClaimTitle() + "' has been submitted by " +
                    claim.getEmployee().getUsername() + " with justification: \"" + reason + "\". Pending compliance review.",
                    claim.getEmployee().getId(),
                    claim.getEmployee().getUsername(),
                    com.journeyplus.notification.entity.NotificationCategory.ExpenseClaim
                ));
            }
        } catch (Exception e) {
            log.warn("Failed to notify Compliance users: {}", e.getMessage());
        }

        return saved;
    }

    @Transactional
    public ExpenseClaim complianceReviewClaim(Long claimId, boolean approved, String comments) {
        log.info("Compliance review for claim ID: {} - approved: {}", claimId, approved);
        ExpenseClaim claim = expenseClaimRepository.findById(claimId)
                .orElseThrow(() -> new IllegalArgumentException("Expense claim not found"));

        if (approved) {
            claim.setStatus(ExpenseStatus.APPROVED);
            claim.setManagerComments(comments);
            ExpenseClaim saved = expenseClaimRepository.save(claim);

            // Check if under-utilized
            BigDecimal totalClaimed = claim.getTotalAmount();
            BigDecimal advanceAdjusted = claim.getAdvanceAdjusted();
            if (advanceAdjusted.compareTo(totalClaimed) > 0) {
                BigDecimal remaining = advanceAdjusted.subtract(totalClaimed);
                // Notify Finance
                try {
                    List<User> financeUsers = userRepository.findAll().stream()
                        .filter(u -> u.getRole() == com.journeyplus.iam.entity.Role.FINANCE)
                        .toList();
                    for (User fin : financeUsers) {
                        eventPublisher.publishEvent(new StatusChangeEvent(
                            fin.getId(),
                            "Refund Request: Advance Under-utilized",
                            "Under-utilization for claim '" + claim.getClaimTitle() + "' has been approved by Compliance. Please request the refund of " + remaining + " USD from " + claim.getEmployee().getUsername() + ".",
                            null,
                            "Compliance",
                            com.journeyplus.notification.entity.NotificationCategory.ExpenseClaim
                        ));
                    }
                } catch (Exception e) {
                    log.warn("Failed to notify Finance for refund: {}", e.getMessage());
                }

                // Notify Employee
                eventPublisher.publishEvent(new StatusChangeEvent(
                    claim.getEmployee().getId(),
                    "Refund Request Notice",
                    "Compliance has approved your under-utilized advance claim. Please return the remaining " + remaining + " USD to Finance within the required period.",
                    null,
                    "Compliance",
                    com.journeyplus.notification.entity.NotificationCategory.ExpenseClaim
                ));
            }

            // Notify Manager
            if (claim.getApprover() != null) {
                eventPublisher.publishEvent(new StatusChangeEvent(
                    claim.getApprover().getId(),
                    "Expense Claim Approved by Compliance",
                    "Expense claim '" + claim.getClaimTitle() + "' by " + claim.getEmployee().getUsername() + " has been cleared and approved by Compliance.",
                    claim.getEmployee().getId(),
                    claim.getEmployee().getUsername(),
                    com.journeyplus.notification.entity.NotificationCategory.ExpenseClaim
                ));
            }

            return saved;
        } else {
            claim.setStatus(ExpenseStatus.REJECTED);
            claim.setManagerComments(comments);
            ExpenseClaim saved = expenseClaimRepository.save(claim);

            // Notify Employee
            eventPublisher.publishEvent(new StatusChangeEvent(
                claim.getEmployee().getId(),
                "Expense Claim Rejected by Compliance",
                "Your expense claim '" + claim.getClaimTitle() + "' was rejected by Compliance. Comments: " + comments,
                null,
                "Compliance",
                com.journeyplus.notification.entity.NotificationCategory.ExpenseClaim
            ));

            return saved;
        }
    }

    /**
     * Employee submits a justification for a single flagged expense line.
     * The line moves to UNDER_REVIEW so compliance can decide.
     */
    @Transactional
    public com.journeyplus.expense.entity.ExpenseLine submitLineJustification(Long claimId, Long lineId, String reason) {
        log.info("Employee submitting justification for line ID: {} on claim ID: {}", lineId, claimId);
        com.journeyplus.expense.entity.ExpenseLine line = expenseLineRepository.findById(lineId)
                .orElseThrow(() -> new IllegalArgumentException("Expense line not found"));

        if (!line.getExpenseClaim().getId().equals(claimId)) {
            throw new IllegalArgumentException("Line does not belong to this claim");
        }
        if (line.getStatus() != com.journeyplus.expense.entity.ExpenseLineStatus.FLAGGED) {
            throw new IllegalStateException("Only FLAGGED lines can be submitted for justification");
        }

        line.setJustifiedReason(reason);
        line.setStatus(com.journeyplus.expense.entity.ExpenseLineStatus.UNDER_REVIEW);
        com.journeyplus.expense.entity.ExpenseLine saved = expenseLineRepository.save(line);

        // Notify Compliance
        try {
            List<User> complianceUsers = userRepository.findAll().stream()
                .filter(u -> u.getRole() == com.journeyplus.iam.entity.Role.COMPLIANCE)
                .toList();
            ExpenseClaim claim = line.getExpenseClaim();
            for (User comp : complianceUsers) {
                eventPublisher.publishEvent(new StatusChangeEvent(
                    comp.getId(),
                    "Flagged Expense Line — Justification Submitted",
                    "Employee " + claim.getEmployee().getUsername() + " submitted a justification for a " +
                    line.getCategory() + " expense line on claim '" + claim.getClaimTitle() + "': \"" + reason + "\".",
                    claim.getEmployee().getId(),
                    claim.getEmployee().getUsername(),
                    com.journeyplus.notification.entity.NotificationCategory.ExpenseClaim
                ));
            }
        } catch (Exception e) {
            log.warn("Failed to notify Compliance for line justification: {}", e.getMessage());
        }

        return saved;
    }

    /**
     * Compliance approves or rejects a single line that is UNDER_REVIEW.
     * Approve → INCLUDED. Reject → back to FLAGGED (employee can re-justify).
     */
    @Transactional
    public com.journeyplus.expense.entity.ExpenseLine complianceReviewLine(Long claimId, Long lineId, boolean approved, String notes) {
        log.info("Compliance reviewing line ID: {} on claim ID: {} — approved: {}", lineId, claimId, approved);
        com.journeyplus.expense.entity.ExpenseLine line = expenseLineRepository.findById(lineId)
                .orElseThrow(() -> new IllegalArgumentException("Expense line not found"));

        if (!line.getExpenseClaim().getId().equals(claimId)) {
            throw new IllegalArgumentException("Line does not belong to this claim");
        }
        if (line.getStatus() != com.journeyplus.expense.entity.ExpenseLineStatus.UNDER_REVIEW) {
            throw new IllegalStateException("Only UNDER_REVIEW lines can be reviewed by Compliance");
        }

        line.setComplianceReviewNotes(notes);
        ExpenseClaim claim = line.getExpenseClaim();

        if (approved) {
            line.setStatus(com.journeyplus.expense.entity.ExpenseLineStatus.INCLUDED);
            line.setPolicyComplianceStatus("COMPLIANT");
            expenseLineRepository.save(line);
            recomputeClaimTotals(claim);

            // Notify Employee
            eventPublisher.publishEvent(new StatusChangeEvent(
                claim.getEmployee().getId(),
                "Expense Line Approved by Compliance",
                "Your " + line.getCategory() + " expense line on claim '" + claim.getClaimTitle() + "' has been cleared by Compliance and is now INCLUDED.",
                null,
                "Compliance",
                com.journeyplus.notification.entity.NotificationCategory.ExpenseClaim
            ));
        } else {
            // Reject: go back to FLAGGED so employee can re-justify
            line.setStatus(com.journeyplus.expense.entity.ExpenseLineStatus.FLAGGED);
            expenseLineRepository.save(line);

            // Notify Employee
            eventPublisher.publishEvent(new StatusChangeEvent(
                claim.getEmployee().getId(),
                "Expense Line Rejected by Compliance — Re-justification Required",
                "Your " + line.getCategory() + " expense line on claim '" + claim.getClaimTitle() + "' justification was rejected by Compliance. Please re-submit your justification. Notes: " + notes,
                null,
                "Compliance",
                com.journeyplus.notification.entity.NotificationCategory.ExpenseClaim
            ));
        }

        // Record ComplianceAudit entry
        try {
            com.journeyplus.compliance.entity.ComplianceAudit audit = new com.journeyplus.compliance.entity.ComplianceAudit();
            audit.setExpenseLine(line);
            audit.setClaim(claim);
            audit.setAuditNotes(notes);
            audit.setComplianceStatus(approved ? "PASSED" : "FLAG_BREACH");
            audit.setAuditOutcome(approved ? com.journeyplus.compliance.entity.AuditOutcome.Clean : com.journeyplus.compliance.entity.AuditOutcome.MajorException);
            audit.setStatus(com.journeyplus.compliance.entity.AuditStatus.Completed);
            audit.setAuditDate(java.time.LocalDateTime.now());
            complianceAuditRepository.save(audit);
        } catch (Exception ex) {
            log.warn("Failed to record ComplianceAudit entry: {}", ex.getMessage());
        }

        return line;
    }

    @Transactional
    @AuditAction(module = "EXPENSE", action = "APPROVE_REJECT_EXPENSE_CLAIM")
    public ExpenseClaim approveOrRejectExpenseClaim(Long claimId, ExpenseStatus newStatus, String comments, User manager) {
        log.info("Manager '{}' attempting to set status of claim ID: {} to {}", manager.getUsername(), claimId, newStatus);

        if (newStatus != ExpenseStatus.APPROVED && newStatus != ExpenseStatus.REJECTED) {
            throw new IllegalArgumentException("Target status must be APPROVED or REJECTED");
        }

        ExpenseClaim claim = expenseClaimRepository.findById(claimId)
                .orElseThrow(() -> {
                    log.warn("Failed to review: Expense claim ID {} not found", claimId);
                    return new IllegalArgumentException("Expense claim not found");
                });

        if (claim.getStatus() != ExpenseStatus.INCLUDED) {
            log.warn("Failed to review: Claim ID {} is in state {}, only INCLUDED claims can be approved or rejected by Manager", claimId, claim.getStatus());
            throw new IllegalStateException("Only INCLUDED claims can be approved or rejected by Manager");
        }

        // Validate that the manager is the assigned approver or their active delegate
        com.journeyplus.trip.entity.TripRequest trip = claim.getTripRequest();
        if (trip != null) {
            boolean isAssignedApprover = trip.getApprover() != null && trip.getApprover().getId().equals(manager.getId());
            boolean isDelegateApprover = trip.getApprover() != null && trip.getApprover().getDelegateApprover() != null
                    && trip.getApprover().getDelegateApprover().getId().equals(manager.getId())
                    && trip.getApprover().isDelegationActive();

            if (!isAssignedApprover && !isDelegateApprover) {
                throw new org.springframework.security.access.AccessDeniedException("Only the assigned approving manager or their active delegate can approve or reject this expense claim");
            }
        }

        claim.setStatus(newStatus);
        claim.setManagerComments(comments);
        ExpenseClaim saved = expenseClaimRepository.save(claim);
        log.info("Claim ID: {} status successfully updated to {} by manager", claimId, newStatus);

        // Notify Employee (actor = manager)
        log.info("Publishing status event to employee ID: {} for reviewed claim ID: {}", claim.getEmployee().getId(), claimId);
        eventPublisher.publishEvent(new StatusChangeEvent(
            claim.getEmployee().getId(),
            "Expense Claim " + newStatus.name(),
            "Your expense claim '" + claim.getClaimTitle() + "' has been " + newStatus.name().toLowerCase() + ".",
            manager != null ? manager.getId() : null,
            manager != null ? manager.getUsername() : null,
            com.journeyplus.notification.entity.NotificationCategory.ExpenseClaim
        ));

        // After Manager approval, notify Finance users so they can process reimbursement
        if (newStatus == ExpenseStatus.APPROVED) {
            try {
                List<User> financeUsers = userRepository.findAll().stream()
                    .filter(u -> u.getRole() == com.journeyplus.iam.entity.Role.FINANCE)
                    .toList();
                for (User fin : financeUsers) {
                    log.info("Publishing status event to Finance user ID: {} for approved claim ID: {}", fin.getId(), claimId);
                    eventPublisher.publishEvent(new StatusChangeEvent(
                        fin.getId(),
                        "Expense Claim Approved - Pending Reimbursement",
                        "Expense claim '" + claim.getClaimTitle() + "' by " + claim.getEmployee().getUsername() +
                        " has been approved by manager and is ready for reimbursement.",
                        manager != null ? manager.getId() : null,
                        manager != null ? manager.getUsername() : null,
                        com.journeyplus.notification.entity.NotificationCategory.ExpenseClaim
                    ));
                }
            } catch (Exception e) {
                log.warn("Failed to notify Finance users for approved claim ID: {}: {}", claimId, e.getMessage());
            }
        }

        return saved;
    }

    @Transactional
    @AuditAction(module = "EXPENSE", action = "PAY_REIMBURSEMENT")
    public ExpenseClaim payReimbursement(Long claimId, Reimbursement reimbursement) {
        log.info("Attempting to pay reimbursement for claim ID: {}, method: {}", claimId, reimbursement.getPaymentMethod());
        ExpenseClaim claim = expenseClaimRepository.findById(claimId)
                .orElseThrow(() -> {
                    log.warn("Failed to disburse payment: Expense claim ID {} not found", claimId);
                    return new IllegalArgumentException("Expense claim not found");
                });

        if (claim.getStatus() != ExpenseStatus.APPROVED) {
            log.warn("Failed to disburse payment: Claim ID {} is in state {}, only APPROVED claims can be PAID", claimId, claim.getStatus());
            throw new IllegalStateException("Reimbursements can only be disbursed for APPROVED claims");
        }

        calculateAdvanceAndNetReimbursable(claim);

        BigDecimal amountPaid = reimbursement.getAmount();
        if (amountPaid == null || amountPaid.compareTo(BigDecimal.ZERO) <= 0) {
            amountPaid = claim.getNetReimbursable();
        }

        if (reimbursement.getStatus() == null) {
            reimbursement.setStatus("PROCESSED");
        }

        String inputStatus = reimbursement.getStatus().toUpperCase();
        if ("PROCESSED".equalsIgnoreCase(inputStatus)) {
            if (amountPaid.compareTo(claim.getNetReimbursable()) >= 0) {
                claim.setStatus(ExpenseStatus.PAID);
            } else {
                claim.setStatus(ExpenseStatus.PARTIALLY_PAID);
            }

            // Update all expense lines to CLAIMED after payment disbursement
            List<ExpenseLine> lines = expenseLineRepository.findByExpenseClaim_Id(claim.getId());
            for (ExpenseLine line : lines) {
                if (line.getStatus() == com.journeyplus.expense.entity.ExpenseLineStatus.INCLUDED ||
                    line.getStatus() == com.journeyplus.expense.entity.ExpenseLineStatus.FLAGGED ||
                    line.getStatus() == com.journeyplus.expense.entity.ExpenseLineStatus.UNDER_REVIEW) {
                    line.setStatus(com.journeyplus.expense.entity.ExpenseLineStatus.CLAIMED);
                    expenseLineRepository.save(line);
                }
            }
        } else if ("FAILED".equalsIgnoreCase(inputStatus)) {
            claim.setStatus(ExpenseStatus.FAILED);
        } else if ("PENDING".equalsIgnoreCase(inputStatus)) {
            // Keep status as APPROVED (pending payout)
        }

        ExpenseClaim savedClaim = expenseClaimRepository.save(claim);

        reimbursement.setExpenseClaim(savedClaim);
        reimbursement.setRecipient(savedClaim.getEmployee());
        reimbursement.setAmount(amountPaid);
        reimbursement.setOriginalCurrency(savedClaim.getOriginalCurrency());
        BigDecimal rate = getExchangeRateToUsd(savedClaim.getOriginalCurrency());
        reimbursement.setUsdEquivalent(amountPaid.multiply(rate).setScale(2, RoundingMode.HALF_UP));
        reimbursement.setPaymentDate(LocalDate.now());
        if (reimbursement.getTransactionReference() == null) {
            reimbursement.setTransactionReference("TXN-" + System.currentTimeMillis());
        }
        reimbursementRepository.save(reimbursement);
        log.info("Reimbursement record created successfully for claim ID: {}, payment status: {}", claimId, reimbursement.getStatus());

        // Notify Employee
        log.info("Publishing status event to employee ID: {} for claim ID: {} with status {}", claim.getEmployee().getId(), claimId, claim.getStatus());
        eventPublisher.publishEvent(new StatusChangeEvent(
            claim.getEmployee().getId(),
            "Expense Claim Payment: " + reimbursement.getStatus(),
            "Your expense claim '" + claim.getClaimTitle() + "' payment has been updated to " +
            reimbursement.getStatus() + " via " + reimbursement.getPaymentMethod() + ".",
            null,
            null,
            com.journeyplus.notification.entity.NotificationCategory.ExpenseClaim
        ));

        return savedClaim;
    }

    public ExpenseClaim getExpenseClaim(Long id) {
        log.info("Retrieving expense claim ID: {}", id);
        return expenseClaimRepository.findById(id)
                .orElseThrow(() -> {
                    log.warn("Lookup failed: Expense claim ID {} not found", id);
                    return new IllegalArgumentException("Expense claim not found");
                });
    }

    public List<ExpenseClaim> getClaimsByEmployee(Long employeeId) {
        log.info("Retrieving expense claims for employee ID: {}", employeeId);
        return expenseClaimRepository.findByEmployee_Id(employeeId);
    }

    public List<ExpenseClaim> getClaimsByApprovingManager(Long managerId) {
        log.info("Retrieving expense claims for approving manager ID: {}", managerId);
        return expenseClaimRepository.findByApprover_IdOrTripRequest_Approver_Id(managerId, managerId);
    }


    public List<ExpenseClaim> getAllClaims() {
        log.info("Retrieving all expense claims");
        return expenseClaimRepository.findAll();
    }

    public List<ExpenseLine> getLinesByClaim(Long claimId) {
        log.info("Retrieving expense lines for claim ID: {}", claimId);
        return expenseLineRepository.findByExpenseClaim_Id(claimId);
    }

    /** Returns all expense lines with status UNDER_REVIEW for the Compliance review queue. */
    public List<ExpenseLine> getLinesUnderReview() {
        return expenseLineRepository.findByStatus(com.journeyplus.expense.entity.ExpenseLineStatus.UNDER_REVIEW);
    }


    @Transactional
    @AuditAction(module = "EXPENSE", action = "SUBMIT_EXPENSE_LINE")
    public ExpenseLine submitExpenseLine(Long claimId, Long lineId) {
        log.info("Attempting to submit expense line ID: {} for claim ID: {}", lineId, claimId);
        ExpenseClaim claim = expenseClaimRepository.findById(claimId)
                .orElseThrow(() -> new IllegalArgumentException("Expense claim not found"));

        ExpenseLine line = expenseLineRepository.findById(lineId)
                .orElseThrow(() -> new IllegalArgumentException("Expense line not found"));

        if (line.getExpenseClaim() == null || !line.getExpenseClaim().getId().equals(claim.getId())) {
            log.warn("Line {} does not belong to claim {}", lineId, claimId);
            throw new IllegalArgumentException("Expense line does not belong to the provided claim");
        }

        if (claim.getStatus() != ExpenseStatus.DRAFT) {
            log.warn("Cannot submit line: Claim {} is in state {}", claimId, claim.getStatus());
            throw new IllegalStateException("Can only submit lines for claims in DRAFT state");
        }

        // Re-run policy compliance to ensure line is evaluated before final claim submission
        complianceEngine.runComplianceCheck(line);
        ExpenseLine saved = expenseLineRepository.save(line);
        log.info("Expense line ID: {} re-checked and saved", saved.getId());
        return saved;
    }
}
