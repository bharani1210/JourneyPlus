package com.journeyplus.analytics.service;

import lombok.extern.slf4j.Slf4j;
import com.journeyplus.advance.entity.AdvanceRequest;
import com.journeyplus.advance.entity.AdvanceSettlement;
import com.journeyplus.advance.entity.AdvanceStatus;
import com.journeyplus.advance.repository.AdvanceRequestRepository;
import com.journeyplus.advance.repository.AdvanceSettlementRepository;
import com.journeyplus.analytics.dto.TopTravellerResponse;
import com.journeyplus.analytics.dto.DashboardStatsResponse;
import com.journeyplus.analytics.entity.ReportScope;
import com.journeyplus.analytics.entity.TravelReport;
import com.journeyplus.analytics.repository.TravelReportRepository;
import com.journeyplus.config.AuditAction;
import com.journeyplus.expense.entity.ExpenseClaim;
import com.journeyplus.expense.entity.ExpenseLine;
import com.journeyplus.expense.entity.ExpenseLineStatus;
import com.journeyplus.expense.entity.ExpenseStatus;
import com.journeyplus.expense.repository.ExpenseClaimRepository;
import com.journeyplus.expense.repository.ExpenseLineRepository;
import com.journeyplus.iam.entity.User;
import com.journeyplus.trip.entity.TripRequest;
import com.journeyplus.trip.repository.TripRequestRepository;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.stream.Collectors;

@Service
@Slf4j
public class ReportService {

    private final TravelReportRepository travelReportRepository;
    private final TripRequestRepository tripRequestRepository;
    private final ExpenseClaimRepository expenseClaimRepository;
    private final ExpenseLineRepository expenseLineRepository;
    private final AdvanceRequestRepository advanceRequestRepository;
    private final AdvanceSettlementRepository advanceSettlementRepository;
    private final double budgetCap;

    public ReportService(
            TravelReportRepository travelReportRepository,
            TripRequestRepository tripRequestRepository,
            ExpenseClaimRepository expenseClaimRepository,
            ExpenseLineRepository expenseLineRepository,
            AdvanceRequestRepository advanceRequestRepository,
            AdvanceSettlementRepository advanceSettlementRepository,
            @Value("${app.analytics.budget-cap:100000.00}") double budgetCap) {
        this.travelReportRepository = travelReportRepository;
        this.tripRequestRepository = tripRequestRepository;
        this.expenseClaimRepository = expenseClaimRepository;
        this.expenseLineRepository = expenseLineRepository;
        this.advanceRequestRepository = advanceRequestRepository;
        this.advanceSettlementRepository = advanceSettlementRepository;
        this.budgetCap = budgetCap;
    }

    @Transactional
    @AuditAction(module = "ANALYTICS", action = "GENERATE_REPORT")
    public TravelReport generateReport(String title, String reportType, String parameters, String generatedBy) {
        String mockFileName = "report_" + reportType.toLowerCase() + "_" + UUID.randomUUID().toString().substring(0, 8) + ".csv";
        String localFilePath = "c:/journeyplus/reports/" + mockFileName;

        TravelReport report = new TravelReport(title, reportType, parameters, generatedBy, localFilePath);
        return travelReportRepository.save(report);
    }

    @Transactional
    @AuditAction(module = "ANALYTICS", action = "GENERATE_REPORT")
    public TravelReport generateTravelReport(ReportScope scope, String scopeValue, String generatedBy) {
        log.info("Generating travel report for scope: {}, value: {}", scope, scopeValue);

        List<TripRequest> allTrips = tripRequestRepository.findAll();
        List<ExpenseClaim> allClaims = expenseClaimRepository.findAll();

        List<TripRequest> trips = allTrips.stream().filter(t -> {
            if (scope == ReportScope.Department) {
                return t.getEmployee() != null && scopeValue.equalsIgnoreCase(t.getEmployee().getDepartmentId());
            }
            if (scope == ReportScope.Grade) {
                return t.getEmployee() != null && t.getEmployee().getGrade() != null && scopeValue.equalsIgnoreCase(t.getEmployee().getGrade().getId());
            }
            if (scope == ReportScope.Destination) {
                return scopeValue.equalsIgnoreCase(t.getDestination());
            }
            if (scope == ReportScope.Period) {
                if (t.getDepartureDate() != null) {
                    String period = t.getDepartureDate().getYear() + "-" + String.format("%02d", t.getDepartureDate().getMonthValue());
                    return scopeValue.equals(period);
                }
            }
            return true;
        }).toList();

        List<ExpenseClaim> claims = allClaims.stream().filter(c -> {
            if (scope == ReportScope.Department) {
                return c.getEmployee() != null && scopeValue.equalsIgnoreCase(c.getEmployee().getDepartmentId());
            }
            if (scope == ReportScope.Grade) {
                return c.getEmployee() != null && c.getEmployee().getGrade() != null && scopeValue.equalsIgnoreCase(c.getEmployee().getGrade().getId());
            }
            if (scope == ReportScope.Destination) {
                return c.getTripRequest() != null && scopeValue.equalsIgnoreCase(c.getTripRequest().getDestination());
            }
            if (scope == ReportScope.Period) {
                if (c.getSubmittedDate() != null) {
                    String period = c.getSubmittedDate().getYear() + "-" + String.format("%02d", c.getSubmittedDate().getMonthValue());
                    return scopeValue.equals(period);
                }
            }
            return true;
        }).toList();

        long tripCount = trips.size();
        BigDecimal totalSpend = BigDecimal.ZERO;
        for (ExpenseClaim c : claims) {
            if (c.getStatus() == ExpenseStatus.APPROVED ||
                c.getStatus() == ExpenseStatus.PAID ||
                c.getStatus() == ExpenseStatus.PARTIALLY_PAID) {
                totalSpend = totalSpend.add(c.getUsdEquivalent());
            }
        }

        BigDecimal avgCostPerTrip = BigDecimal.ZERO;
        if (tripCount > 0) {
            avgCostPerTrip = totalSpend.divide(BigDecimal.valueOf(tripCount), 2, RoundingMode.HALF_UP);
        }

        BigDecimal totalDisbursedAdvancesUsd = BigDecimal.ZERO;
        BigDecimal totalSettledUtilisedAdvancesUsd = BigDecimal.ZERO;

        for (TripRequest t : trips) {
            List<AdvanceRequest> advRequests = advanceRequestRepository.findByTripRequest_Id(t.getId());
            for (AdvanceRequest adv : advRequests) {
                if (adv.getStatus() == AdvanceStatus.DISBURSED ||
                    adv.getStatus() == AdvanceStatus.SETTLED) {
                    BigDecimal advAmt = adv.getUsdEquivalent() != null ? adv.getUsdEquivalent() : adv.getRequestedAmount();
                    totalDisbursedAdvancesUsd = totalDisbursedAdvancesUsd.add(advAmt);

                    List<AdvanceSettlement> settlements = advanceSettlementRepository.findByAdvanceRequest_Id(adv.getId());
                    for (AdvanceSettlement set : settlements) {
                        BigDecimal rate = adv.getUsdEquivalent() != null && adv.getRequestedAmount().compareTo(BigDecimal.ZERO) > 0 ?
                            adv.getUsdEquivalent().divide(adv.getRequestedAmount(), 4, RoundingMode.HALF_UP) : BigDecimal.ONE;
                        totalSettledUtilisedAdvancesUsd = totalSettledUtilisedAdvancesUsd.add(set.getAmountUtilised().multiply(rate));
                    }
                }
            }
        }

        BigDecimal advanceSettlementRate = BigDecimal.ZERO;
        if (totalDisbursedAdvancesUsd.compareTo(BigDecimal.ZERO) > 0) {
            advanceSettlementRate = totalSettledUtilisedAdvancesUsd.divide(totalDisbursedAdvancesUsd, 4, RoundingMode.HALF_UP);
        }

        long totalLines = 0;
        long flaggedLines = 0;
        for (ExpenseClaim c : claims) {
            List<ExpenseLine> lines = expenseLineRepository.findByExpenseClaim_Id(c.getId());
            totalLines += lines.size();
            flaggedLines += lines.stream().filter(l -> l.getStatus() == ExpenseLineStatus.FLAGGED ||
                                                       l.getStatus() == ExpenseLineStatus.REJECTED).count();
        }

        BigDecimal policyExceptionRate = BigDecimal.ZERO;
        if (totalLines > 0) {
            policyExceptionRate = BigDecimal.valueOf(flaggedLines).divide(BigDecimal.valueOf(totalLines), 4, RoundingMode.HALF_UP);
        }

        BigDecimal budgetUtilisation = BigDecimal.ZERO;
        BigDecimal cap = BigDecimal.valueOf(budgetCap);
        if (cap.compareTo(BigDecimal.ZERO) > 0) {
            budgetUtilisation = totalSpend.divide(cap, 4, RoundingMode.HALF_UP);
        }

        List<TravelReport> existing = travelReportRepository.findAll().stream()
                .filter(r -> r.getScope() == scope && scopeValue.equalsIgnoreCase(r.getScopeValue()))
                .toList();

        TravelReport report;
        if (!existing.isEmpty()) {
            report = existing.get(0);
            if (existing.size() > 1) {
                for (int i = 1; i < existing.size(); i++) {
                    travelReportRepository.delete(existing.get(i));
                }
            }
        } else {
            report = new TravelReport();
        }

        report.setTitle("Travel Spend Report - " + scope + " (" + scopeValue + ")");
        report.setReportType("METRICS_" + scope.name().toUpperCase());
        report.setParameters("scopeValue=" + scopeValue);
        report.setGeneratedBy(generatedBy);
        report.setGeneratedAt(LocalDateTime.now());
        report.setFilePath("N/A - Database Record");
        report.setScope(scope);
        report.setScopeValue(scopeValue);
        report.setTripCount(tripCount);
        report.setTotalSpend(totalSpend);
        report.setAvgCostPerTrip(avgCostPerTrip);
        report.setAdvanceSettlementRate(advanceSettlementRate);
        report.setPolicyExceptionRate(policyExceptionRate);
        report.setBudgetUtilisation(budgetUtilisation);
        report.setGeneratedDate(LocalDateTime.now());

        return travelReportRepository.save(report);
    }

    @Transactional(readOnly = true)
    public List<TopTravellerResponse> getTopTravellers() {
        log.info("Calculating Top Travellers list");
        List<ExpenseClaim> allClaims = expenseClaimRepository.findAll();
        Map<Long, BigDecimal> employeeSpends = new HashMap<>();
        Map<Long, User> employeeCache = new HashMap<>();

        for (ExpenseClaim c : allClaims) {
            if (c.getStatus() == ExpenseStatus.APPROVED ||
                c.getStatus() == ExpenseStatus.PAID ||
                c.getStatus() == ExpenseStatus.PARTIALLY_PAID) {
                User emp = c.getEmployee();
                if (emp != null) {
                    Long empId = emp.getId();
                    employeeSpends.put(empId, employeeSpends.getOrDefault(empId, BigDecimal.ZERO).add(c.getUsdEquivalent()));
                    employeeCache.put(empId, emp);
                }
            }
        }

        return employeeSpends.entrySet().stream()
                .map(entry -> {
                    User emp = employeeCache.get(entry.getKey());
                    return new TopTravellerResponse(
                        emp.getId(),
                        emp.getName(),
                        emp.getEmail(),
                        emp.getDepartmentId(),
                        entry.getValue()
                    );
                })
                .sorted(Comparator.comparing(TopTravellerResponse::getTotalSpend).reversed())
                .limit(10)
                .toList();
    }

    public List<TravelReport> getReportsByType(String reportType) {
        return travelReportRepository.findByReportType(reportType);
    }

    public List<TravelReport> getAllReports() {
        return travelReportRepository.findAll();
    }

    @Transactional(readOnly = true)
    public DashboardStatsResponse getDashboardStats() {
        log.info("Calculating dynamic dashboard stats");
        
        List<ExpenseClaim> allClaims = expenseClaimRepository.findAll();
        List<TripRequest> trips = tripRequestRepository.findAll();

        // 1. Budget Utilisation
        BigDecimal totalSpend = BigDecimal.ZERO;
        for (ExpenseClaim c : allClaims) {
            if (c.getStatus() == ExpenseStatus.APPROVED ||
                c.getStatus() == ExpenseStatus.PAID ||
                c.getStatus() == ExpenseStatus.PARTIALLY_PAID) {
                totalSpend = totalSpend.add(c.getUsdEquivalent());
            }
        }
        
        BigDecimal budgetUtilisationRate = BigDecimal.ZERO;
        BigDecimal cap = BigDecimal.valueOf(budgetCap);
        if (cap.compareTo(BigDecimal.ZERO) > 0) {
            budgetUtilisationRate = totalSpend.divide(cap, 4, RoundingMode.HALF_UP);
        }

        // 2. Advance Settlement Rate
        BigDecimal totalDisbursedAdvancesUsd = BigDecimal.ZERO;
        BigDecimal totalSettledUtilisedAdvancesUsd = BigDecimal.ZERO;

        for (TripRequest t : trips) {
            List<AdvanceRequest> advRequests = advanceRequestRepository.findByTripRequest_Id(t.getId());
            for (AdvanceRequest adv : advRequests) {
                if (adv.getStatus() == AdvanceStatus.DISBURSED ||
                    adv.getStatus() == AdvanceStatus.SETTLED) {
                    BigDecimal advAmt = adv.getUsdEquivalent() != null ? adv.getUsdEquivalent() : adv.getRequestedAmount();
                    totalDisbursedAdvancesUsd = totalDisbursedAdvancesUsd.add(advAmt);

                    List<AdvanceSettlement> settlements = advanceSettlementRepository.findByAdvanceRequest_Id(adv.getId());
                    for (AdvanceSettlement set : settlements) {
                        BigDecimal rate = adv.getUsdEquivalent() != null && adv.getRequestedAmount().compareTo(BigDecimal.ZERO) > 0 ?
                            adv.getUsdEquivalent().divide(adv.getRequestedAmount(), 4, RoundingMode.HALF_UP) : BigDecimal.ONE;
                        totalSettledUtilisedAdvancesUsd = totalSettledUtilisedAdvancesUsd.add(set.getAmountUtilised().multiply(rate));
                    }
                }
            }
        }

        BigDecimal advanceSettlementRate = BigDecimal.ZERO;
        if (totalDisbursedAdvancesUsd.compareTo(BigDecimal.ZERO) > 0) {
            advanceSettlementRate = totalSettledUtilisedAdvancesUsd.divide(totalDisbursedAdvancesUsd, 4, RoundingMode.HALF_UP);
        }

        // 3. Policy Exception Rate
        long totalLines = 0;
        long flaggedLines = 0;
        for (ExpenseClaim c : allClaims) {
            List<ExpenseLine> lines = expenseLineRepository.findByExpenseClaim_Id(c.getId());
            totalLines += lines.size();
            flaggedLines += lines.stream().filter(l -> l.getStatus() == ExpenseLineStatus.FLAGGED ||
                                                       l.getStatus() == ExpenseLineStatus.REJECTED).count();
        }

        BigDecimal policyExceptionRate = BigDecimal.ZERO;
        if (totalLines > 0) {
            policyExceptionRate = BigDecimal.valueOf(flaggedLines).divide(BigDecimal.valueOf(totalLines), 4, RoundingMode.HALF_UP);
        }

        // 4. Spend by Department
        Map<String, BigDecimal> deptSpends = new HashMap<>();
        for (ExpenseClaim c : allClaims) {
            if (c.getStatus() == ExpenseStatus.APPROVED ||
                c.getStatus() == ExpenseStatus.PAID ||
                c.getStatus() == ExpenseStatus.PARTIALLY_PAID) {
                String dept = c.getEmployee() != null ? c.getEmployee().getDepartmentId() : "Unknown";
                if (dept == null) dept = "Unknown";
                deptSpends.put(dept, deptSpends.getOrDefault(dept, BigDecimal.ZERO).add(c.getUsdEquivalent()));
            }
        }
        List<Map<String, Object>> spendByDepartment = deptSpends.entrySet().stream().map(entry -> {
            Map<String, Object> map = new HashMap<>();
            map.put("name", entry.getKey());
            map.put("amount", entry.getValue());
            return map;
        }).collect(Collectors.toList());

        // 5. Spend by Category
        Map<String, BigDecimal> catSpends = new HashMap<>();
        for (ExpenseClaim c : allClaims) {
            if (c.getStatus() == ExpenseStatus.APPROVED ||
                c.getStatus() == ExpenseStatus.PAID ||
                c.getStatus() == ExpenseStatus.PARTIALLY_PAID) {
                List<ExpenseLine> lines = expenseLineRepository.findByExpenseClaim_Id(c.getId());
                for (ExpenseLine l : lines) {
                    String cat = l.getCategory() != null ? l.getCategory() : "Misc";
                    BigDecimal lineAmt = l.getUsdEquivalent() != null ? l.getUsdEquivalent() : l.getAmount();
                    catSpends.put(cat, catSpends.getOrDefault(cat, BigDecimal.ZERO).add(lineAmt));
                }
            }
        }
        List<Map<String, Object>> spendByCategory = catSpends.entrySet().stream().map(entry -> {
            Map<String, Object> map = new HashMap<>();
            String displayName = entry.getKey();
            if (displayName.length() > 0) {
                displayName = displayName.substring(0, 1).toUpperCase() + displayName.substring(1).toLowerCase();
            }
            map.put("name", displayName);
            map.put("value", entry.getValue());
            return map;
        }).collect(Collectors.toList());

        // 6. Monthly Trend
        Map<String, BigDecimal> monthSpends = new HashMap<>();
        String[] monthNames = {"Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"};
        for (ExpenseClaim c : allClaims) {
            if (c.getStatus() == ExpenseStatus.APPROVED ||
                c.getStatus() == ExpenseStatus.PAID ||
                c.getStatus() == ExpenseStatus.PARTIALLY_PAID) {
                LocalDate date = c.getSubmittedDate();
                if (date == null && c.getTripRequest() != null) {
                    date = c.getTripRequest().getDepartureDate();
                }
                if (date != null) {
                    String monthName = monthNames[date.getMonthValue() - 1];
                    monthSpends.put(monthName, monthSpends.getOrDefault(monthName, BigDecimal.ZERO).add(c.getUsdEquivalent()));
                }
            }
        }
        
        List<Map<String, Object>> monthlyTrend = new ArrayList<>();
        for (String m : monthNames) {
            Map<String, Object> map = new HashMap<>();
            map.put("month", m);
            map.put("amount", monthSpends.getOrDefault(m, BigDecimal.ZERO));
            monthlyTrend.add(map);
        }

        return new DashboardStatsResponse(
            budgetUtilisationRate,
            advanceSettlementRate,
            policyExceptionRate,
            spendByDepartment,
            spendByCategory,
            monthlyTrend
        );
    }
}
