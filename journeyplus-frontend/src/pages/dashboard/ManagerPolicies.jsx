import React, { useState } from "react";
import { usePolicies, useGrades } from "../../hooks";
import { Button } from "../../components/ui/button";
import { DataTable } from "../../components/DataTable";
import { StatusBadge } from "../../components/StatusBadge";
import { formatCurrency } from "../../lib/utils";

export const ManagerPolicies = () => {
  const { data: policies, isLoading: policiesLoading } = usePolicies();
  const { data: grades } = useGrades();

  // Search and filters state
  const [policyGradeFilter, setPolicyGradeFilter] = useState("");
  const [policyTypeFilter, setPolicyTypeFilter] = useState("");

  const filteredPolicies = (policies || []).filter((p) => {
    const matchesGrade = !policyGradeFilter || p.gradeId === policyGradeFilter;
    const matchesType = !policyTypeFilter || p.travelType?.toUpperCase() === policyTypeFilter?.toUpperCase();
    return matchesGrade && matchesType;
  });

  const columns = [
    {
      header: "Policy ID",
      accessor: (p) => <span className="font-semibold">#{p.id}</span>,
    },
    {
      header: "Policy Name",
      accessor: (p) => (
        <div>
          <div className="font-semibold text-foreground">{p.policyName}</div>
          <div className="text-[10px] text-muted-foreground mt-0.5">{p.description}</div>
        </div>
      ),
    },
    {
      header: "Grade Scope",
      accessor: (p) => (
        <span className="px-1.5 py-0.5 bg-purple-50 dark:bg-purple-950/20 text-purple-600 dark:text-purple-400 font-bold rounded uppercase text-[9px]">
          {p.gradeId}
        </span>
      ),
    },
    {
      header: "Travel Type",
      accessor: (p) => (
        <span className="text-xs uppercase font-semibold text-blue-600 dark:text-blue-400">
          {p.travelType}
        </span>
      ),
    },
    {
      header: "Flight / Hotel Privileges",
      accessor: (p) => (
        <span className="text-xs text-muted-foreground">
          {p.flightClass} / {p.hotelCategory}
        </span>
      ),
    },
    {
      header: "Allowance Caps",
      accessor: (p) => (
        <div className="space-y-0.5 text-[11px]">
          <div>Per Diem: <span className="font-medium text-emerald-600">{formatCurrency(p.perDiemRate)}</span></div>
          <div>Conveyance: <span className="font-medium text-emerald-600">{formatCurrency(p.localConveyanceLimit)}</span></div>
        </div>
      ),
    },
    {
      header: "Max Trip Cap",
      accessor: (p) => <span className="font-bold text-primary">{formatCurrency(p.maxAmountPerTrip)}</span>,
    },
    {
      header: "Status",
      accessor: (p) => <StatusBadge status={p.status} />,
      align: "right",
    },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Eligible Travel Policies</h1>
        <p className="text-xs text-muted-foreground mt-1">
          View corporate compliance policies, flight and hotel entitlements, and per diem rates for each user grade level.
        </p>
      </div>

      {/* Filters Container */}
      <div className="flex flex-col sm:flex-row flex-wrap gap-4 p-4 bg-card border border-border rounded-lg shadow-sm text-xs">
        <div className="space-y-1.5">
          <label className="font-medium text-muted-foreground block text-xs">Filter by Grade</label>
          <select
            value={policyGradeFilter}
            onChange={(e) => setPolicyGradeFilter(e.target.value)}
            className="flex h-9 w-48 rounded-md border border-input bg-background/55 px-3 py-1 text-sm shadow-sm transition-colors text-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
          >
            <option value="">All Grades</option>
            {grades?.map((g) => (
              <option key={g.id} value={g.id}>
                {g.id} - {g.gradeName}
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-1.5">
          <label className="font-medium text-muted-foreground block text-xs">Filter by Travel Type</label>
          <select
            value={policyTypeFilter}
            onChange={(e) => setPolicyTypeFilter(e.target.value)}
            className="flex h-9 w-48 rounded-md border border-input bg-background/55 px-3 py-1 text-sm shadow-sm transition-colors text-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
          >
            <option value="">All Travel Types</option>
            <option value="DOMESTIC">Domestic</option>
            <option value="INTERNATIONAL">International</option>
          </select>
        </div>

        {(policyGradeFilter || policyTypeFilter) && (
          <div className="flex items-end">
            <Button
              size="sm"
              variant="ghost"
              className="h-9 px-3 text-xs text-muted-foreground hover:text-foreground"
              onClick={() => {
                setPolicyGradeFilter("");
                setPolicyTypeFilter("");
              }}
            >
              Reset Filters
            </Button>
          </div>
        )}
      </div>

      {/* Policies List via Shared DataTable Component */}
      <DataTable
        columns={columns}
        data={filteredPolicies}
        isLoading={policiesLoading}
        emptyMessage="No travel policies found matching current criteria."
      />
    </div>
  );
};

export default ManagerPolicies;
