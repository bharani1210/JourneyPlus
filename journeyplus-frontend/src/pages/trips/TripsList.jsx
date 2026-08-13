import React, { useState, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { useAuth } from "../../lib/auth-context";
import { useTrips, useCreateTrip, useCompleteTrip, usePolicies, useCityTiers, useApprovers } from "../../hooks";
import { uploadReceipt } from "../../api/expenses";
import { useToast } from "../../components/ui/toast";
import { Button } from "../../components/ui/button";
import { Input } from "../../components/ui/input";
import { Label } from "../../components/ui/label";
import { DataTable } from "../../components/DataTable";
import { StatusBadge } from "../../components/StatusBadge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "../../components/ui/dialog";
import { formatCurrency, formatDate, getErrorMessage } from "../../lib/utils";
import { Plus, Search, Paperclip, FileText, X } from "lucide-react";

const tripSchema = z.object({
  purpose: z
    .string()
    .min(3, "Purpose must be at least 3 characters")
    .max(25, "Purpose must not exceed 25 characters")
    .regex(/^[^0-9]*$/, "Purpose must not contain numbers"),
  destination: z.string().min(2, "Destination is required"),
  departureDate: z.string().min(1, "Departure date is required"),
  returnDate: z.string().min(1, "Return date is required"),
  travelType: z.enum(["DOMESTIC", "INTERNATIONAL"]),
  estimatedCost: z.coerce.number().min(1, "Estimated cost must be greater than 0"),
  comments: z.string().optional().or(z.literal("")),
  approverUsername: z.string().min(1, "Approver is required"),
  passportDocumentId: z.coerce.number().optional().nullable(),
});

export const TripsList = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { toast } = useToast();
  const [filterText, setFilterText] = useState("");
  const [filterType, setFilterType] = useState("ALL");
  const [isDialogOpen, setIsDialogOpen] = useState(false);

  // Selector states
  const [selectedDest, setSelectedDest] = useState("");
  const [manualDest, setManualDest] = useState("");
  const [showPolicyGuidelines, setShowPolicyGuidelines] = useState(false);

  const [passportFileName, setPassportFileName] = useState("");
  const [isUploadingPassport, setIsUploadingPassport] = useState(false);
  const passportInputRef = useRef(null);

  const handlePassportUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.type !== "application/pdf") {
      toast("Only PDF files are allowed for passport", "error", "Invalid File Type");
      if (passportInputRef.current) passportInputRef.current.value = "";
      return;
    }

    setIsUploadingPassport(true);
    try {
      const uploadRes = await uploadReceipt(file);
      setValue("passportDocumentId", uploadRes.id, { shouldValidate: true });
      setPassportFileName(file.name);
      toast("Passport uploaded successfully", "success", "Uploaded");
    } catch (err) {
      toast("Passport upload failed", "error", "Error");
    } finally {
      setIsUploadingPassport(false);
    }
  };

  const handleRemovePassport = () => {
    setValue("passportDocumentId", null);
    setPassportFileName("");
    if (passportInputRef.current) passportInputRef.current.value = "";
  };

  const { data: trips, isLoading } = useTrips(user?.role || "EMPLOYEE");
  const { data: policies } = usePolicies();
  const { data: cityTiers } = useCityTiers();
  const { data: approvers } = useApprovers();

  const createMutation = useCreateTrip();
  const completeMutation = useCompleteTrip();
  const isTD = user?.role === "TRAVEL_DESK";

  const getGradeIdByRole = (role) => {
    if (!role) return "G1";
    const r = role.toUpperCase();
    if (r === "APPROVING_MANAGER" || r === "MANAGER") return "G3";
    if (r === "FINANCE") return "G4";
    if (r === "COMPLIANCE") return "G5";
    if (r === "ADMIN") return "G6";
    return "G1";
  };

  const {
    register,
    handleSubmit,
    reset,
    setValue,
    watch,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(tripSchema),
    defaultValues: {
      travelType: "DOMESTIC",
      estimatedCost: 100,
    },
  });

  const watchedTravelType = watch("travelType", "DOMESTIC");

  const handleSelectDestChange = (val) => {
    setSelectedDest(val);
    if (val !== "OTHER") {
      setValue("destination", val, { shouldValidate: true });
    } else {
      setValue("destination", manualDest, { shouldValidate: true });
    }
  };

  const handleManualDestChange = (val) => {
    setManualDest(val);
    setValue("destination", val, { shouldValidate: true });
  };

  const handleCreateTrip = (data) => {
    const dep = new Date(data.departureDate);
    const ret = new Date(data.returnDate);
    if (ret < dep) {
      toast("Return date must be after or on departure date", "error", "Validation Error");
      return;
    }

    if (data.travelType === "INTERNATIONAL" && !data.passportDocumentId) {
      toast("Passport PDF is required for international travel", "error", "Validation Error");
      return;
    }

    createMutation.mutate(data, {
      onSuccess: () => {
        toast("Trip request created successfully", "success", "Created");
        setIsDialogOpen(false);
        reset();
        setSelectedDest("");
        setManualDest("");
        setShowPolicyGuidelines(false);
        setPassportFileName("");
      },
      onError: (err) => {
        const msg = getErrorMessage(err, "Failed to create trip");
        toast(msg, "error", "Error");
      },
    });
  };

  // Item 1: Mark an APPROVED trip as COMPLETED directly from the list view.
  // This mutates the trip status and relies on useCompleteTrip's cache
  // invalidation (via react-query) to refresh the local `trips` list.
  const handleCompleteTrip = (tripId) => {
    completeMutation.mutate(tripId, {
      onSuccess: () => {
        toast("Trip marked as Completed", "success", "Success");
      },
      onError: (err) => {
        const msg = getErrorMessage(err, "Failed to complete trip");
        toast(msg, "error", "Error");
      },
    });
  };

  const filteredTrips = trips?.filter((t) => {
    const matchesSearch =
      t.purpose.toLowerCase().includes(filterText.toLowerCase()) ||
      t.destination.toLowerCase().includes(filterText.toLowerCase());
    const matchesType = filterType === "ALL" || t.travelType === filterType;
    return matchesSearch && matchesType;
  });

  const columns = [
    {
      header: "Trip ID",
      accessor: (t) => <span className="font-semibold">#{t.id}</span>,
    },
    {
      header: "Destination",
      accessor: (t) => <span>{t.destination}</span>,
    },
    {
      header: "Purpose",
      accessor: (t) => <span className="text-xs text-muted-foreground line-clamp-1">{t.purpose}</span>,
    },
    {
      header: "Dates",
      accessor: (t) => (
        <span className="text-xs">
          {formatDate(t.departureDate)} - {formatDate(t.returnDate)}
        </span>
      ),
    },
    {
      header: "Type",
      accessor: (t) => (
        <span className="text-xs font-semibold">{t.travelType}</span>
      ),
    },
    {
      header: "Est. Cost",
      accessor: (t) => <span>{formatCurrency(t.estimatedCost)}</span>,
    },
    {
      header: "Status",
      accessor: (t) => <StatusBadge status={t.status} />,
    },
    {
      header: "Actions",
      accessor: (t) => (
        <div className="flex justify-end gap-2">
          {/* Item 1: show a Complete button next to any APPROVED trip (Employee owner only) */}
          {(t.employee?.id === user?.id || t.employee?.username === user?.username) && t.status === "APPROVED" && (
            <Button
              size="sm"
              className="bg-purple-600 hover:bg-purple-700"
              disabled={completeMutation.isPending}
              onClick={(e) => {
                e.stopPropagation();
                handleCompleteTrip(t.id);
              }}
            >
              Complete
            </Button>
          )}
          <Button size="sm" variant="outline" onClick={() => navigate(`/trips/${t.id}`)}>
            View
          </Button>
        </div>
      ),
      align: "right",
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Trip Requests</h1>
          <p className="text-xs text-muted-foreground">
            Manage your draft, submitted, and approved trip requests.
          </p>
        </div>

        {user?.role === "EMPLOYEE" && (
          <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
            <DialogTrigger asChild>
              <Button className="gap-2">
                <Plus className="h-4 w-4" /> Create Trip
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
              <DialogHeader>
                <DialogTitle>New Trip Request</DialogTitle>
              </DialogHeader>
              <form onSubmit={handleSubmit(handleCreateTrip)} className="space-y-4">
                <input type="hidden" {...register("destination")} />
                <input type="hidden" {...register("passportDocumentId")} />
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1">
                    <Label htmlFor="destinationSelect">Destination</Label>
                    <select
                      id="destinationSelect"
                      className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-sm transition-colors text-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                      value={selectedDest}
                      onChange={(e) => handleSelectDestChange(e.target.value)}
                    >
                      <option value="">Select Destination</option>
                      {cityTiers?.map((ct) => (
                        <option key={ct.id} value={ct.cityName}>
                          {ct.cityName} ({ct.tier})
                        </option>
                      ))}
                      <option value="OTHER">Others (Enter manually)</option>
                    </select>
                    {errors.destination && <p className="text-xs text-destructive">{errors.destination.message}</p>}
                  </div>

                  <div className="space-y-1">
                    <Label htmlFor="travelType">Travel Type</Label>
                    <select
                      id="travelType"
                      className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring text-foreground"
                      {...register("travelType")}
                    >
                      <option value="DOMESTIC">Domestic</option>
                      <option value="INTERNATIONAL">International</option>
                    </select>
                    {errors.travelType && <p className="text-xs text-destructive">{errors.travelType.message}</p>}
                  </div>
                </div>

                {selectedDest === "OTHER" && (
                  <div className="space-y-1">
                    <Label htmlFor="destinationManual">Enter Destination Name</Label>
                    <Input
                      id="destinationManual"
                      placeholder="e.g. Pondicherry"
                      required
                      value={manualDest}
                      onChange={(e) => handleManualDestChange(e.target.value)}
                    />
                  </div>
                )}

                {watchedTravelType === "INTERNATIONAL" && (
                  <div className="space-y-1">
                    <Label>Passport PDF (Required for International Travel)</Label>
                    <input
                      ref={passportInputRef}
                      type="file"
                      accept=".pdf"
                      onChange={handlePassportUpload}
                      disabled={isUploadingPassport}
                      className="hidden"
                    />

                    {!passportFileName ? (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="gap-1.5 h-8 text-xs w-full justify-center border-dashed"
                        disabled={isUploadingPassport}
                        onClick={() => passportInputRef.current?.click()}
                      >
                        <Paperclip className="h-3.5 w-3.5 text-muted-foreground" />
                        {isUploadingPassport ? "Uploading Passport..." : "Upload Passport PDF"}
                      </Button>
                    ) : (
                      <div className="flex items-center justify-between gap-2 p-2 border rounded-md bg-muted/20">
                        <div className="flex items-center gap-2 min-w-0">
                          <FileText className="h-4 w-4 text-red-500 shrink-0" />
                          <span className="text-[11px] text-foreground truncate">{passportFileName}</span>
                        </div>
                        <button
                          type="button"
                          onClick={handleRemovePassport}
                          className="text-muted-foreground hover:text-destructive shrink-0"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    )}
                  </div>
                )}

                {selectedDest && selectedDest !== "OTHER" && (
                  (() => {
                    const ct = cityTiers?.find(
                      (c) => c.cityName && c.cityName.toLowerCase() === selectedDest.toLowerCase()
                    );
                    return ct ? (
                      <div className="p-3 bg-muted/40 border border-border rounded space-y-1 text-[11px] text-muted-foreground">
                        <div className="flex justify-between font-semibold text-foreground mb-1">
                          <span>Destination City Limits: {ct.cityName}</span>
                          <span className="px-1.5 py-0.5 bg-primary/10 text-primary rounded uppercase text-[9px] font-bold">{ct.tier}</span>
                        </div>
                        <div className="flex justify-between">
                          <span>City Per Diem Allowance:</span>
                          <span className="font-medium text-foreground">${Number(ct.perDiemRate || 0).toFixed(2)} / Day</span>
                        </div>
                        <div className="flex justify-between">
                          <span>Hotel Cap Per Night:</span>
                          <span className="font-medium text-foreground">${Number(ct.hotelCapPerNight || 0).toFixed(2)}</span>
                        </div>
                      </div>
                    ) : null;
                  })()
                )}

                {/* Show Policy Button */}
                <div>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="text-xs text-primary hover:text-primary/80 font-medium px-0"
                    onClick={() => setShowPolicyGuidelines(!showPolicyGuidelines)}
                  >
                    {showPolicyGuidelines ? "Hide Eligible Policy Guidelines" : "Show Eligible Policy Guidelines"}
                  </Button>

                  {showPolicyGuidelines && (
                    (() => {
                      const currentGrade = user?.grade?.id || user?.gradeId || getGradeIdByRole(user?.role);
                      const currentPolicy = policies?.find(
                        (p) =>
                          p.gradeId === currentGrade &&
                          p.travelType?.toUpperCase() === watchedTravelType?.toUpperCase() &&
                          p.status === "ACTIVE"
                      );
                      return currentPolicy ? (
                        <div className="mt-2 p-3 bg-primary/5 border border-primary/20 rounded space-y-1 text-[11px] text-muted-foreground">
                          <div className="font-semibold text-foreground mb-1">{currentPolicy.policyName} ({currentPolicy.travelType})</div>
                          <div className="flex justify-between">
                            <span>Flight Booking Class:</span>
                            <span className="font-medium text-foreground">{currentPolicy.flightClass}</span>
                          </div>
                          <div className="flex justify-between">
                            <span>Hotel Class Stars:</span>
                            <span className="font-medium text-foreground">{currentPolicy.hotelCategory}</span>
                          </div>
                          <div className="flex justify-between">
                            <span>Daily Per Diem Cap:</span>
                            <span className="font-medium text-foreground">${Number(currentPolicy.perDiemRate || 0).toFixed(2)}</span>
                          </div>
                          <div className="flex justify-between">
                            <span>Max Trip Cap limit:</span>
                            <span className="font-medium text-foreground">${Number(currentPolicy.maxAmountPerTrip || 0).toFixed(2)}</span>
                          </div>
                        </div>
                      ) : (
                        <div className="mt-2 p-2 bg-yellow-50 dark:bg-yellow-950/20 text-yellow-700 dark:text-yellow-400 rounded text-[11px]">
                          No active policy matches your Grade {currentGrade} and selected Travel Type.
                        </div>
                      );
                    })()
                  )}
                </div>

                <div className="space-y-1">
                  <Label htmlFor="purpose">Purpose of Travel</Label>
                  <Input id="purpose" placeholder="Client onboarding workshop" maxLength={25} {...register("purpose")} />
                  {errors.purpose && <p className="text-xs text-destructive">{errors.purpose.message}</p>}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1">
                    <Label htmlFor="departureDate">Departure Date</Label>
                    <Input id="departureDate" type="date" {...register("departureDate")} />
                    {errors.departureDate && <p className="text-xs text-destructive">{errors.departureDate.message}</p>}
                  </div>

                  <div className="space-y-1">
                    <Label htmlFor="returnDate">Return Date</Label>
                    <Input id="returnDate" type="date" {...register("returnDate")} />
                    {errors.returnDate && <p className="text-xs text-destructive">{errors.returnDate.message}</p>}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1">
                    <Label htmlFor="estimatedCost">Estimated Cost (USD)</Label>
                    <Input id="estimatedCost" type="number" {...register("estimatedCost")} />
                    {errors.estimatedCost && <p className="text-xs text-destructive">{errors.estimatedCost.message}</p>}
                  </div>

                  <div className="space-y-1">
                    <Label htmlFor="approverUsername">Approver Manager</Label>
                    {/* Select an approving manager from the list so the name is always valid. */}
                    <select
                      id="approverUsername"
                      className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring text-foreground"
                      {...register("approverUsername")}
                    >
                      <option value="">— Select your manager —</option>
                      {(approvers || []).map((m) => (
                        <option key={m.id} value={m.username}>
                          {m.name ? `${m.name} (${m.username})` : m.username}
                        </option>
                      ))}
                    </select>
                    {errors.approverUsername && <p className="text-xs text-destructive">{errors.approverUsername.message}</p>}
                  </div>
                </div>

                <div className="space-y-1">
                  <Label htmlFor="comments">Additional Comments</Label>
                  <textarea
                    id="comments"
                    className="flex min-h-[60px] w-full rounded-md border border-input bg-transparent px-3 py-2 text-sm shadow-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring text-foreground"
                    placeholder="Provide details about client meetings, local conveyance needs, etc."
                    {...register("comments")}
                  />
                </div>

                <div className="flex justify-end gap-2 pt-2">
                  <Button type="button" variant="outline" onClick={() => setIsDialogOpen(false)}>
                    Cancel
                  </Button>
                  <Button type="submit" disabled={createMutation.isPending}>
                    {createMutation.isPending ? "Creating..." : "Submit"}
                  </Button>
                </div>
              </form>
            </DialogContent>
          </Dialog>
        )}
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search by purpose or destination..."
            value={filterText}
            onChange={(e) => setFilterText(e.target.value)}
            className="pl-9"
          />
        </div>
        <select
          value={filterType}
          onChange={(e) => setFilterType(e.target.value)}
          className="flex h-9 w-full sm:w-48 rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring text-foreground"
        >
          <option value="ALL">All Types</option>
          <option value="DOMESTIC">Domestic</option>
          <option value="INTERNATIONAL">International</option>
        </select>
      </div>

      {/* Data Table */}
      <DataTable columns={columns} data={filteredTrips} isLoading={isLoading} emptyMessage="No trip requests matches criteria." />
    </div>
  );
};

export default TripsList;
