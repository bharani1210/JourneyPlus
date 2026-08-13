import React from "react";
import {
  useTopTravellers,
  useReports,
  useGenerateMetricsReport,
  useDashboardStats,
} from "../../hooks";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  PieChart,
  Pie,
  Cell,
  LineChart,
  Line,
} from "recharts";
import { DataTable } from "../../components/DataTable";
import { formatCurrency, formatDate } from "../../lib/utils";
import { TrendingUp, Award, FileText, Plus, RefreshCw, Download } from "lucide-react";
import { Button } from "../../components/ui/button";
import { Input } from "../../components/ui/input";
import { Label } from "../../components/ui/label";
import { useToast } from "../../components/ui/toast";

export const Analytics = () => {
  const { toast } = useToast();
  const { data: topTravellers, isLoading: isTopLoading } = useTopTravellers();
  const { data: dashboardStats, isLoading: isStatsLoading, refetch: refetchStats } = useDashboardStats();
  const { data: reports, isLoading: isReportsLoading, refetch: refetchReports } = useReports();
  const generateReportMutation = useGenerateMetricsReport();

  const [scope, setScope] = React.useState("Department");
  const [scopeValue, setScopeValue] = React.useState("DEPT-GEN");

  React.useEffect(() => {
    if (scope === "Department") setScopeValue("DEPT-GEN");
    else if (scope === "Grade") setScopeValue("G2");
    else if (scope === "Destination") setScopeValue("London");
    else if (scope === "Period") setScopeValue("2026-07");
  }, [scope]);

  const handleGenerate = async (e) => {
    e.preventDefault();
    if (!scopeValue.trim()) return;
    try {
      await generateReportMutation.mutateAsync({ scope, scopeValue });
      toast("Travel analytics report generated successfully", "success", "Report Generated");
      refetchReports();
    } catch (err) {
      toast(err?.response?.data?.detail || "Failed to generate report", "error");
    }
  };

  const handleDownloadReport = (r) => {
    try {
      const textContent = `=========================================
TRAVEL EXPENSE METRICS REPORT
=========================================
Report ID:               #${r.id}
Report Title:            ${r.title || "Travel Report"}
Scope Filter:            ${r.scope || "N/A"}
Scope Value:             ${r.scopeValue || "N/A"}
Total Trips:             ${r.tripCount ?? 0}
Total Spend:             ${formatCurrency(r.totalSpend ?? 0)}
Average Cost Per Trip:    ${formatCurrency(r.avgCostPerTrip ?? 0)}
Advance Settlement Rate:  ${((r.advanceSettlementRate ?? 0) * 100).toFixed(1)}%
Policy Exception Rate:    ${((r.policyExceptionRate ?? 0) * 100).toFixed(1)}%
Budget Utilisation Rate:  ${((r.budgetUtilisation ?? 0) * 100).toFixed(1)}%
Generated Date:          ${formatDate(r.generatedDate || r.generatedAt)}
=========================================`;

      const element = document.createElement("a");
      const file = new Blob([textContent], { type: "text/plain;charset=utf-8" });
      element.href = URL.createObjectURL(file);
      element.download = `travel_report_${r.id}_${r.scopeValue || "export"}.txt`;
      document.body.appendChild(element);
      element.click();
      document.body.removeChild(element);
      
      toast("Report text file downloaded successfully", "success", "Download Complete");
    } catch (err) {
      toast("Failed to download text file", "error");
    }
  };

  // Premium HSL-tailored colors for chart cells
  const COLORS = ["#3b82f6", "#8b5cf6", "#10b981", "#f59e0b", "#ef4444"];

  // Dynamic rates (no static fallbacks)
  const budgetUtilPct = dashboardStats?.budgetUtilisationRate !== undefined
    ? (Number(dashboardStats.budgetUtilisationRate) * 100).toFixed(1)
    : "0.0";
  const advSettlementPct = dashboardStats?.advanceSettlementRate !== undefined
    ? (Number(dashboardStats.advanceSettlementRate) * 100).toFixed(1)
    : "0.0";
  const policyExceptionPct = dashboardStats?.policyComplianceExceptionRate !== undefined
    ? (Number(dashboardStats.policyComplianceExceptionRate) * 100).toFixed(1)
    : "0.0";

  // Dynamic department spend
  const deptData = dashboardStats?.spendByDepartment
    ? dashboardStats.spendByDepartment.map(d => ({ name: d.name, amount: Number(d.amount) }))
    : [];

  // Dynamic category distribution
  const categoryData = dashboardStats?.spendByCategory
    ? dashboardStats.spendByCategory.map(c => ({ name: c.name, value: Number(c.value) }))
    : [];

  // Dynamic monthly expenditures trend
  const trendData = dashboardStats?.monthlyTrend
    ? dashboardStats.monthlyTrend.map(t => ({ month: t.month, amount: Number(t.amount) })).filter(
        t => t.amount > 0 || ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul"].includes(t.month)
      )
    : [];

  // Dynamically filter compiled reports list to ONLY show the currently selected scope/value
  const filteredReports = (reports || []).filter(
    (r) => r.scope === scope && r.scopeValue === scopeValue
  );

  // Columns for Top Travellers metrics table
  const columns = [
    {
      header: "Rank",
      accessor: (_, idx) => <span className="font-semibold text-muted-foreground">#{idx !== undefined ? idx + 1 : 1}</span>,
    },
    {
      header: "Traveller Name",
      accessor: (t) => <span className="font-semibold">{t.name || t.user?.name || t.user?.username || "Test Traveller"}</span>,
    },
    {
      header: "Email",
      accessor: (t) => <span className="text-xs text-muted-foreground">{t.email || "N/A"}</span>,
    },
    {
      header: "Department",
      accessor: (t) => <span className="text-xs font-medium uppercase tracking-wider">{t.departmentId || t.user?.departmentId || "N/A"}</span>,
    },
    {
      header: "Total Cost Incurred",
      accessor: (t) => <span className="font-bold text-primary">{formatCurrency(t.totalSpend || t.totalCost || 0)}</span>,
    },
  ];

  // Columns for Travel Reports list table
  const reportColumns = [
    {
      header: "ID",
      accessor: (r) => <span className="font-semibold text-muted-foreground">#{r.id}</span>,
    },
    {
      header: "Report Title",
      accessor: (r) => <span className="font-medium text-foreground">{r.title || "Travel Report"}</span>,
    },
    {
      header: "Scope Filter",
      accessor: (r) => (
        <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 bg-secondary text-secondary-foreground rounded border border-border">
          {r.scope} : {r.scopeValue}
        </span>
      ),
    },
    {
      header: "Trips",
      accessor: (r) => <span className="font-semibold">{r.tripCount ?? 0}</span>,
    },
    {
      header: "Total Spend",
      accessor: (r) => <span className="font-bold text-blue-600 dark:text-blue-400">{formatCurrency(r.totalSpend ?? 0)}</span>,
    },
    {
      header: "Avg/Trip",
      accessor: (r) => <span>{formatCurrency(r.avgCostPerTrip ?? 0)}</span>,
    },
    {
      header: "Adv. Settlement",
      accessor: (r) => <span className="text-xs font-semibold">{((r.advanceSettlementRate ?? 0) * 100).toFixed(1)}%</span>,
    },
    {
      header: "Exception Rate",
      accessor: (r) => (
        <span className={`text-xs font-semibold ${r.policyExceptionRate > 0.1 ? "text-destructive" : ""}`}>
          {((r.policyExceptionRate ?? 0) * 100).toFixed(1)}%
        </span>
      ),
    },
    {
      header: "Budget Util.",
      accessor: (r) => <span className="text-xs font-semibold">{((r.budgetUtilisation ?? 0) * 100).toFixed(1)}%</span>,
    },
    {
      header: "Generated Date",
      accessor: (r) => <span className="text-[11px] text-muted-foreground">{formatDate(r.generatedDate || r.generatedAt)}</span>,
    },
    {
      header: "Actions",
      accessor: (r) => (
        <Button
          size="sm"
          variant="outline"
          className="h-7 px-2 text-xs flex items-center gap-1 border-muted hover:border-primary transition-all duration-300"
          onClick={() => handleDownloadReport(r)}
        >
          <Download className="h-3.5 w-3.5" /> Download
        </Button>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Analytics & Reports</h1>
          <p className="text-xs text-muted-foreground">
            Visual budget utilisation charts, department expenditures, and top corporate travelers list.
          </p>
        </div>
        <div className="flex gap-2">
          <Button
            size="sm"
            variant="outline"
            className="gap-2"
            onClick={() => {
              refetchStats();
              refetchReports();
              toast("Data refreshed", "success");
            }}
          >
            <RefreshCw className="h-4 w-4" /> Refresh Data
          </Button>
        </div>
      </div>

      {/* Top row cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="p-4 bg-card border border-border rounded-lg shadow-sm">
          <span className="text-[10px] uppercase font-bold text-muted-foreground">Budget Utilisation Rate</span>
          <p className="text-2xl font-bold">{budgetUtilPct}%</p>
          <div className="w-full bg-muted h-2 rounded-full mt-2 overflow-hidden">
            <div className="bg-blue-600 h-full transition-all duration-500" style={{ width: `${Math.min(Number(budgetUtilPct), 100)}%` }} />
          </div>
        </div>

        <div className="p-4 bg-card border border-border rounded-lg shadow-sm">
          <span className="text-[10px] uppercase font-bold text-muted-foreground">Advance Settlement Rate</span>
          <p className="text-2xl font-bold">{advSettlementPct}%</p>
          <div className="w-full bg-muted h-2 rounded-full mt-2 overflow-hidden">
            <div className="bg-green-600 h-full transition-all duration-500" style={{ width: `${Math.min(Number(advSettlementPct), 100)}%` }} />
          </div>
        </div>

        <div className="p-4 bg-card border border-border rounded-lg shadow-sm">
          <span className="text-[10px] uppercase font-bold text-muted-foreground">Policy Compliance Exception Rate</span>
          <p className={`text-2xl font-bold ${Number(policyExceptionPct) > 10 ? "text-destructive" : ""}`}>{policyExceptionPct}%</p>
          <div className="w-full bg-muted h-2 rounded-full mt-2 overflow-hidden">
            <div className="bg-destructive h-full transition-all duration-500" style={{ width: `${Math.min(Number(policyExceptionPct), 100)}%` }} />
          </div>
        </div>
      </div>

      {/* Report Generation Form Panel */}
      <div className="p-4 bg-card border border-border rounded-lg shadow-sm space-y-4">
        <h2 className="text-sm font-semibold flex items-center gap-2">
          <FileText className="h-4 w-4 text-muted-foreground" /> Generate Travel Scope Report
        </h2>
        <form onSubmit={handleGenerate} className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-end text-xs">
          <div className="space-y-1.5">
            <Label className="text-muted-foreground">Filter Scope</Label>
            <select
              className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-sm transition-colors text-foreground focus:outline-none focus:ring-1 focus:ring-ring"
              value={scope}
              onChange={(e) => setScope(e.target.value)}
            >
              <option value="Department">Department</option>
              <option value="Grade">Grade Scope</option>
              <option value="Destination">Destination Location</option>
              <option value="Period">Period Month (YYYY-MM)</option>
            </select>
          </div>

          <div className="space-y-1.5">
            <Label className="text-muted-foreground">Scope Value</Label>
            {scope === "Department" && (
              <select
                className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-sm transition-colors text-foreground focus:outline-none focus:ring-1 focus:ring-ring"
                value={scopeValue}
                onChange={(e) => setScopeValue(e.target.value)}
              >
                <option value="DEPT-GEN">General</option>
                <option value="DEPT-IT">IT Services</option>
                <option value="DEPT-HR">Human Resources</option>
                <option value="DEPT-FIN">Finance & Accounting</option>
              </select>
            )}
            {scope === "Grade" && (
              <select
                className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-sm transition-colors text-foreground focus:outline-none focus:ring-1 focus:ring-ring"
                value={scopeValue}
                onChange={(e) => setScopeValue(e.target.value)}
              >
                <option value="G1">G1 Band</option>
                <option value="G2">G2 Band</option>
                <option value="G3">G3 Band</option>
                <option value="G4">G4 Band</option>
              </select>
            )}
            {(scope === "Destination" || scope === "Period") && (
              <Input
                type="text"
                required
                placeholder={scope === "Destination" ? "e.g. London" : "e.g. 2026-07"}
                value={scopeValue}
                onChange={(e) => setScopeValue(e.target.value)}
              />
            )}
          </div>

          <div>
            <Button type="submit" className="w-full gap-2" disabled={generateReportMutation.isPending}>
              <Plus className="h-4 w-4" />
              {generateReportMutation.isPending ? "Generating..." : "Generate & Compile Metrics"}
            </Button>
          </div>
        </form>
      </div>

      {/* Generated Reports Table (Dynamic) */}
            <div className="p-4 bg-card border border-border rounded-lg shadow-sm space-y-4">
              <h2 className="text-sm font-semibold flex items-center gap-2">
                <FileText className="h-4 w-4 text-muted-foreground" /> Compiled Travel Scope Reports
              </h2>
              <DataTable
                columns={reportColumns}
                data={filteredReports}
                isLoading={isReportsLoading}
                emptyMessage="No metric reports generated yet. Use the form above to compile filters."
              />
            </div>


      {/* Charts Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Spend by Department */}
        <div className="p-4 bg-card border border-border rounded-lg shadow-sm space-y-4">
          <h2 className="text-sm font-semibold flex items-center gap-2">
            <TrendingUp className="h-4 w-4 text-muted-foreground" /> Spend by Department (USD)
          </h2>
          <div className="h-64">
            {isStatsLoading ? (
              <div className="h-full flex items-center justify-center text-xs text-muted-foreground">Loading chart data...</div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={deptData}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} />
                  <XAxis dataKey="name" />
                  <YAxis />
                  <Tooltip formatter={(value) => formatCurrency(Number(value))} />
                  <Bar dataKey="amount" fill="#3b82f6" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        {/* Spend Category Distribution */}
        <div className="p-4 bg-card border border-border rounded-lg shadow-sm space-y-4">
          <h2 className="text-sm font-semibold">Spend Categories Distribution</h2>
          <div className="h-64 flex flex-col sm:flex-row items-center justify-between">
            {isStatsLoading ? (
              <div className="h-full w-full flex items-center justify-center text-xs text-muted-foreground">Loading distribution...</div>
            ) : (
              <>
                <div className="w-full sm:w-1/2 h-full animate-fade-in">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={categoryData}
                        cx="50%"
                        cy="50%"
                        innerRadius={60}
                        outerRadius={80}
                        paddingAngle={4}
                        dataKey="value"
                      >
                        {categoryData.map((_, index) => (
                          <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                        ))}
                      </Pie>
                      <Tooltip formatter={(value) => formatCurrency(Number(value))} />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
                <div className="w-full sm:w-1/2 flex flex-col gap-2 text-xs">
                  {categoryData.map((item, index) => (
                    <div key={item.name} className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <span className="h-3 w-3 rounded-full shrink-0" style={{ backgroundColor: COLORS[index % COLORS.length] }} />
                        <span>{item.name}</span>
                      </div>
                      <span className="font-semibold">{formatCurrency(item.value)}</span>
                    </div>
                  ))}
                </div>
              </>
            )}
          </div>
        </div>

        {/* Spending Monthly Trend */}
        <div className="p-4 bg-card border border-border rounded-lg shadow-sm space-y-4 lg:col-span-2">
          <h2 className="text-sm font-semibold">Travel Expenditures Monthly Trend</h2>
          <div className="h-64">
            {isStatsLoading ? (
              <div className="h-full flex items-center justify-center text-xs text-muted-foreground">Loading trend...</div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={trendData}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} />
                  <XAxis dataKey="month" />
                  <YAxis />
                  <Tooltip formatter={(value) => formatCurrency(Number(value))} />
                  <Line type="monotone" dataKey="amount" stroke="#8b5cf6" strokeWidth={2} dot={{ r: 4 }} />
                </LineChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>
      </div>



      {/* Top Travellers Board */}
      <div className="p-4 bg-card border border-border rounded-lg shadow-sm space-y-4">
        <h2 className="text-sm font-semibold flex items-center gap-2">
          <Award className="h-4 w-4 text-muted-foreground" /> Top Traveller Metrics
        </h2>
        <DataTable
          columns={columns}
          data={topTravellers || []}
          isLoading={isTopLoading}
          emptyMessage="No top traveller metrics compiled by the server."
        />
      </div>
    </div>
  );
};

export default Analytics;
