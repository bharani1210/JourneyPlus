package com.journeyplus.analytics.dto;

import io.swagger.v3.oas.annotations.media.Schema;
import java.math.BigDecimal;
import java.util.List;
import java.util.Map;

@lombok.Getter
@lombok.Setter
@Schema(description = "Response DTO for dynamic dashboard and analytics statistics")
public class DashboardStatsResponse {

    @Schema(description = "Overall budget utilisation rate", example = "0.782")
    private BigDecimal budgetUtilisationRate;

    @Schema(description = "Overall advance settlement rate", example = "0.924")
    private BigDecimal advanceSettlementRate;

    @Schema(description = "Overall policy compliance exception rate", example = "0.041")
    private BigDecimal policyComplianceExceptionRate;

    @Schema(description = "Total spend by department")
    private List<Map<String, Object>> spendByDepartment;

    @Schema(description = "Total spend by category")
    private List<Map<String, Object>> spendByCategory;

    @Schema(description = "Travel expenditures monthly trend")
    private List<Map<String, Object>> monthlyTrend;

    public DashboardStatsResponse() {}

    public DashboardStatsResponse(BigDecimal budgetUtilisationRate,
                                  BigDecimal advanceSettlementRate,
                                  BigDecimal policyComplianceExceptionRate,
                                  List<Map<String, Object>> spendByDepartment,
                                  List<Map<String, Object>> spendByCategory,
                                  List<Map<String, Object>> monthlyTrend) {
        this.budgetUtilisationRate = budgetUtilisationRate;
        this.advanceSettlementRate = advanceSettlementRate;
        this.policyComplianceExceptionRate = policyComplianceExceptionRate;
        this.spendByDepartment = spendByDepartment;
        this.spendByCategory = spendByCategory;
        this.monthlyTrend = monthlyTrend;
    }
}
