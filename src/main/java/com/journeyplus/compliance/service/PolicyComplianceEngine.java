package com.journeyplus.compliance.service;

import com.journeyplus.compliance.entity.ComplianceAudit;
import com.journeyplus.compliance.entity.PolicyException;
import com.journeyplus.compliance.repository.ComplianceAuditRepository;
import com.journeyplus.compliance.repository.PolicyExceptionRepository;
import com.journeyplus.expense.entity.ExpenseClaim;
import com.journeyplus.expense.entity.ExpenseLine;
import com.journeyplus.iam.entity.User;
import com.journeyplus.policy.entity.CityTier;
import com.journeyplus.policy.entity.TravelPolicy;
import com.journeyplus.policy.repository.CityTierRepository;
import com.journeyplus.policy.repository.TravelPolicyRepository;
import org.springframework.stereotype.Component;
import org.springframework.context.ApplicationEventPublisher;
import com.journeyplus.event.StatusChangeEvent;

import java.math.BigDecimal;
import java.util.Optional;
import java.util.List;
import java.time.LocalDate;

@Component
public class PolicyComplianceEngine {

    private final TravelPolicyRepository travelPolicyRepository;
    private final CityTierRepository cityTierRepository;
    private final ComplianceAuditRepository complianceAuditRepository;
    private final PolicyExceptionRepository policyExceptionRepository;
    private final ApplicationEventPublisher eventPublisher;

    public PolicyComplianceEngine(
            TravelPolicyRepository travelPolicyRepository,
            CityTierRepository cityTierRepository,
            ComplianceAuditRepository complianceAuditRepository,
            PolicyExceptionRepository policyExceptionRepository,
            ApplicationEventPublisher eventPublisher) {
        this.travelPolicyRepository = travelPolicyRepository;
        this.cityTierRepository = cityTierRepository;
        this.complianceAuditRepository = complianceAuditRepository;
        this.policyExceptionRepository = policyExceptionRepository;
        this.eventPublisher = eventPublisher;
    }

    public void runComplianceCheck(ExpenseLine line) {
        ExpenseClaim claim = line.getExpenseClaim();
        User employee = claim.getEmployee();

        boolean hasBreach = false;
        StringBuilder violations = new StringBuilder();
        BigDecimal exceededAmount = BigDecimal.ZERO;
        TravelPolicy matchedPolicy = null;

        // Resolve Effective Policy for the trip date
        String gradeId = employee.getGrade() != null ? employee.getGrade().getId() : "G1";
        String tType = claim.getTripRequest().getTravelType();
        com.journeyplus.policy.entity.TravelType travelType = com.journeyplus.policy.entity.TravelType.DOMESTIC;
        if (tType != null && ("INTERNATIONAL".equalsIgnoreCase(tType) || "INTL".equalsIgnoreCase(tType))) {
            travelType = com.journeyplus.policy.entity.TravelType.INTERNATIONAL;
        }

        java.time.LocalDateTime tripDate = claim.getTripRequest().getDepartureDate().atStartOfDay();
        List<TravelPolicy> activePolicies = travelPolicyRepository.findListByGrade_IdAndTravelTypeAndStatus(gradeId, travelType, com.journeyplus.policy.entity.PolicyStatus.ACTIVE);
        if (activePolicies.isEmpty()) {
            activePolicies = travelPolicyRepository.findAll().stream()
                    .filter(p -> p.getStatus() == com.journeyplus.policy.entity.PolicyStatus.ACTIVE)
                    .toList();
        }

        if (!activePolicies.isEmpty()) {
            matchedPolicy = activePolicies.stream()
                    .filter(p -> p.getEffectiveDate() == null || !p.getEffectiveDate().isAfter(tripDate))
                    .max(java.util.Comparator.comparing(p -> p.getEffectiveDate() != null ? p.getEffectiveDate() : java.time.LocalDateTime.MIN))
                    .orElse(activePolicies.get(0));
        }

        // 1. Check Per-Category & Overall Policy Limits (OverEntitlement)
        boolean isOverEntitlement = false;
        BigDecimal maxCap = matchedPolicy != null && matchedPolicy.getMaxAmountPerTrip() != null 
                ? matchedPolicy.getMaxAmountPerTrip() 
                : new BigDecimal("1000.00");

        BigDecimal perDiem = matchedPolicy != null && matchedPolicy.getPerDiemRate() != null 
                ? matchedPolicy.getPerDiemRate() 
                : new BigDecimal("100.00");

        BigDecimal transportCap = matchedPolicy != null && matchedPolicy.getLocalConveyanceLimit() != null 
                ? matchedPolicy.getLocalConveyanceLimit() 
                : new BigDecimal("50.00");

        BigDecimal lineLimit = maxCap;
        if ("TRANSPORT".equalsIgnoreCase(line.getCategory())) {
            lineLimit = transportCap;
        } else if ("MEALS".equalsIgnoreCase(line.getCategory()) || "MISC".equalsIgnoreCase(line.getCategory())) {
            lineLimit = perDiem;
        } else {
            lineLimit = maxCap;
        }

        if (lineLimit != null && line.getUsdEquivalent().compareTo(lineLimit) > 0) {
            isOverEntitlement = true;
            BigDecimal diff = line.getUsdEquivalent().subtract(lineLimit);
            exceededAmount = exceededAmount.add(diff);
            violations.append("Expense Limit Error: Amount (").append(line.getUsdEquivalent())
                      .append(" USD) exceeds limit cap of ").append(lineLimit).append(" USD. ");
        } else if (maxCap != null && line.getUsdEquivalent().compareTo(maxCap) > 0) {
            isOverEntitlement = true;
            BigDecimal diff = line.getUsdEquivalent().subtract(maxCap);
            exceededAmount = exceededAmount.add(diff);
            violations.append("Expense Limit Error: Amount (").append(line.getUsdEquivalent())
                      .append(" USD) exceeds policy limit cap of ").append(maxCap).append(" USD. ");
        }

        // 2. Check City Tier Daily Allowance & Hotel Cap (OverEntitlement)
        String destination = claim.getTripRequest().getDestination();
        Optional<CityTier> cityTierOpt = cityTierRepository.findByCityNameIgnoreCase(destination);
        if (cityTierOpt.isPresent()) {
            CityTier tier = cityTierOpt.get();
            if ("ACCOMMODATION".equalsIgnoreCase(line.getCategory())) {
                BigDecimal hotelCap = tier.getHotelCapPerNight();
                if (hotelCap != null && line.getUsdEquivalent().compareTo(hotelCap) > 0) {
                    isOverEntitlement = true;
                    BigDecimal diff = line.getUsdEquivalent().subtract(hotelCap);
                    exceededAmount = exceededAmount.add(diff);
                    violations.append("Expense Limit Error: City tier hotel cap of ").append(hotelCap).append(" USD exceeded by ").append(diff).append(" USD. ");
                }
            } else if ("MEALS".equalsIgnoreCase(line.getCategory())) {
                BigDecimal dailyLimit = tier.getPerDiemRate();
                if (dailyLimit != null && line.getUsdEquivalent().compareTo(dailyLimit) > 0) {
                    isOverEntitlement = true;
                    BigDecimal diff = line.getUsdEquivalent().subtract(dailyLimit);
                    exceededAmount = exceededAmount.add(diff);
                    violations.append("Expense Limit Error: City tier daily allowance per-diem limit of ").append(dailyLimit).append(" USD exceeded by ").append(diff).append(" USD. ");
                }
            }
        }

        if (isOverEntitlement) {
            hasBreach = true;
        }

        // 3. Check for Missing Receipt
        boolean isMissingReceipt = (line.getReceiptPath() == null || line.getReceiptPath().isBlank());
        if (isMissingReceipt) {
            hasBreach = true;
            violations.append("Receipt Error: Receipt is missing for this expense. ");
        }

        // 4. Check for Late Claim (>30 days after trip return date)
        boolean isLateClaim = false;
        LocalDate returnDate = claim.getTripRequest().getReturnDate();
        LocalDate submissionDate = claim.getSubmittedDate() != null ? claim.getSubmittedDate() : LocalDate.now();
        if (submissionDate.isAfter(returnDate.plusDays(30))) {
            isLateClaim = true;
            hasBreach = true;
            violations.append("Submission Error: Late claim submission (submitted more than 30 days after trip return date). ");
        }

        if (hasBreach) {
            line.setPolicyComplianceStatus("NON_COMPLIANT");
            line.setComplianceRemarks(violations.toString());
            line.setPolicyCompliant(false);
            line.setStatus(com.journeyplus.expense.entity.ExpenseLineStatus.FLAGGED);

            ComplianceAudit audit = new ComplianceAudit(
                    line,
                    null, // System automated audit
                    "FLAG_BREACH",
                    violations.toString(),
                    "Automated policy compliance check failed."
            );
            ComplianceAudit savedAudit = complianceAuditRepository.save(audit);
            try {
                savedAudit.setClaim(claim);
                complianceAuditRepository.save(savedAudit);
            } catch (Exception e) {}

            // Save PolicyExceptions for each breach type
            if (isOverEntitlement) {
                PolicyException ex = new PolicyException(savedAudit, matchedPolicy, line, "OverEntitlement", exceededAmount);
                ex.setClaim(claim);
                policyExceptionRepository.save(ex);
            }
            if (isMissingReceipt) {
                PolicyException ex = new PolicyException(savedAudit, matchedPolicy, line, "MissingReceipt", BigDecimal.ZERO);
                ex.setClaim(claim);
                policyExceptionRepository.save(ex);
            }
            if (isLateClaim) {
                PolicyException ex = new PolicyException(savedAudit, matchedPolicy, line, "LateClaim", BigDecimal.ZERO);
                ex.setClaim(claim);
                policyExceptionRepository.save(ex);
            }

            // Notify Employee about the compliance exception
            try {
                eventPublisher.publishEvent(new StatusChangeEvent(
                    employee.getId(),
                    "Compliance Policy Exception Flagged",
                    "A policy compliance exception has been flagged on your expense claim: " + violations.toString(),
                    null,
                    "System Automated Compliance"
                ));
            } catch (Exception e) {}
        } else {
            line.setPolicyComplianceStatus("COMPLIANT");
            line.setComplianceRemarks("Automated check passed. All limits satisfied.");
            line.setPolicyCompliant(true);
            line.setStatus(com.journeyplus.expense.entity.ExpenseLineStatus.INCLUDED);

            ComplianceAudit audit = new ComplianceAudit(
                    line,
                    null,
                    "PASSED",
                    null,
                    "Automated policy compliance check passed successfully."
            );
            ComplianceAudit saved = complianceAuditRepository.save(audit);
            try {
                saved.setClaim(claim);
                complianceAuditRepository.save(saved);
            } catch (Exception e) {}
        }
    }
}
