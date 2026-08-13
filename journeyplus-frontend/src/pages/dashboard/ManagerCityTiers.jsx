import React, { useState } from "react";
import { useCityTiers } from "../../hooks";
import { Button } from "../../components/ui/button";
import { Input } from "../../components/ui/input";
import { DataTable } from "../../components/DataTable";
import { formatCurrency } from "../../lib/utils";

export const ManagerCityTiers = () => {
  const { data: cityTiers, isLoading: cityTiersLoading } = useCityTiers();

  // Search and filters state
  const [citySearchFilter, setCitySearchFilter] = useState("");
  const [cityTierFilter, setCityTierFilter] = useState("");

  const filteredCityTiers = (cityTiers || []).filter((ct) => {
    const matchesSearch = !citySearchFilter || 
      ct.cityName?.toLowerCase().includes(citySearchFilter.toLowerCase()) ||
      ct.country?.toLowerCase().includes(citySearchFilter.toLowerCase());
    const matchesTier = !cityTierFilter || ct.tier === cityTierFilter;
    return matchesSearch && matchesTier;
  });

  const columns = [
    {
      header: "City ID",
      accessor: (ct) => <span className="font-semibold">#{ct.id}</span>,
    },
    {
      header: "Location",
      accessor: (ct) => <span className="font-semibold text-foreground">{ct.cityName}, {ct.country}</span>,
    },
    {
      header: "Tier Assignment",
      accessor: (ct) => (
        <span className="px-1.5 py-0.5 bg-blue-50 dark:bg-blue-950/20 text-blue-600 dark:text-blue-400 font-bold rounded uppercase text-[9px]">
          {ct.tier}
        </span>
      ),
    },
    {
      header: "Per Diem rate Limit",
      accessor: (ct) => <span className="font-semibold text-emerald-600">{formatCurrency(ct.perDiemRate)} / day</span>,
    },
    {
      header: "Hotel allowance Cap",
      accessor: (ct) => <span className="font-semibold text-emerald-600">{formatCurrency(ct.hotelCapPerNight)} / night</span>,
      align: "right",
    },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">City Destination Tiers</h1>
        <p className="text-xs text-muted-foreground mt-1">
          Reference city classifications, tiers, and associated allowances like maximum hotel rates and daily allowance cap.
        </p>
      </div>

      {/* Filters Container */}
      <div className="flex flex-col sm:flex-row flex-wrap gap-4 p-4 bg-card border border-border rounded-lg shadow-sm text-xs">
        <div className="space-y-1.5 flex-1 min-w-[200px]">
          <label className="font-medium text-muted-foreground block text-xs">Search City or Country</label>
          <Input
            placeholder="e.g. Pune, India"
            value={citySearchFilter}
            onChange={(e) => setCitySearchFilter(e.target.value)}
            className="h-9 text-sm bg-background/55"
          />
        </div>

        <div className="space-y-1.5">
          <label className="font-medium text-muted-foreground block text-xs">Filter by Tier</label>
          <select
            value={cityTierFilter}
            onChange={(e) => setCityTierFilter(e.target.value)}
            className="flex h-9 w-48 rounded-md border border-input bg-background/55 px-3 py-1 text-sm shadow-sm transition-colors text-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
          >
            <option value="">All Tiers</option>
            <option value="TIER1">Tier 1 - High Expense Metro</option>
            <option value="TIER2">Tier 2 - Mid Expense Metro</option>
            <option value="TIER3">Tier 3 - Regional/Suburban</option>
            <option value="INTERNATIONAL">International</option>
          </select>
        </div>

        {(citySearchFilter || cityTierFilter) && (
          <div className="flex items-end">
            <Button
              size="sm"
              variant="ghost"
              className="h-9 px-3 text-xs text-muted-foreground hover:text-foreground"
              onClick={() => {
                setCitySearchFilter("");
                setCityTierFilter("");
              }}
            >
              Reset Filters
            </Button>
          </div>
        )}
      </div>

      {/* City Tiers List via Shared DataTable Component */}
      <DataTable
        columns={columns}
        data={filteredCityTiers}
        isLoading={cityTiersLoading}
        emptyMessage="No location city tiers found matching current criteria."
      />
    </div>
  );
};

export default ManagerCityTiers;
