import React, { useState, useRef } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { useAuth } from "../../lib/auth-context";
import {
  useTrip,
  useUpdateTrip,
  useSubmitTrip,
  useApproveTrip,
  useRejectTrip,
  useCompleteTrip,
  useCancelTrip,
  useAddItineraryLeg,
  useDeleteItineraryLeg,
  useBookItineraryLeg,
  useAddVisaRequirement,
  useUpdateVisaRequirement,
  usePolicies,
  useCityTiers,
  useAdvances,
  useClaims,
} from "../../hooks";
import { uploadReceipt, downloadDocument } from "../../api/expenses";
import { useToast } from "../../components/ui/toast";
import { Button } from "../../components/ui/button";
import { Input } from "../../components/ui/input";
import { Label } from "../../components/ui/label";
import { StatusBadge } from "../../components/StatusBadge";
import { formatCurrency, formatDate, getErrorMessage } from "../../lib/utils";
import {
  Plane,
  DollarSign,
  Briefcase,
  FileText,
  Plus,
  Trash2,
  Bookmark,
  CheckCircle,
  FileCheck,
  Paperclip,
  X,
} from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "../../components/ui/dialog";

export const TripDetails = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { toast } = useToast();
  const tripId = Number(id);

  const { data: trip, isLoading, error } = useTrip(tripId);
  const { data: policies } = usePolicies();
  const { data: cityTiers } = useCityTiers();
  const { data: advances } = useAdvances(user?.role || "EMPLOYEE");
  const { data: claims } = useClaims(user?.role || "EMPLOYEE");

  const getGradeIdByRole = (role) => {
    if (!role) return "G1";
    const r = role.toUpperCase();
    if (r === "APPROVING_MANAGER" || r === "MANAGER") return "G3";
    if (r === "FINANCE") return "G4";
    if (r === "COMPLIANCE") return "G5";
    if (r === "ADMIN") return "G6";
    return "G1";
  };

  const employeeGradeId = trip?.employee?.gradeId || (trip ? getGradeIdByRole(trip.employee?.role) : "G1");
  const matchingPolicy = policies?.find(
    (p) =>
      p.gradeId === employeeGradeId &&
      p.travelType?.toUpperCase() === trip?.travelType?.toUpperCase() &&
      p.status === "ACTIVE"
  );

  const matchingCityTier = cityTiers?.find(
    (ct) => ct.cityName && trip?.destination && ct.cityName.toLowerCase() === trip.destination.toLowerCase()
  );

  // Mutations
  const updateTripMutation = useUpdateTrip(tripId);
  const submitMutation = useSubmitTrip();
  const approveMutation = useApproveTrip();
  const rejectMutation = useRejectTrip();
  const completeMutation = useCompleteTrip();
  const cancelMutation = useCancelTrip();
  const addLegMutation = useAddItineraryLeg(tripId);
  const deleteLegMutation = useDeleteItineraryLeg(tripId);
  const bookLegMutation = useBookItineraryLeg(tripId);
  const addVisaMutation = useAddVisaRequirement(tripId);
  const updateVisaMutation = useUpdateVisaRequirement(tripId);

  // States
  const [managerComment, setManagerComment] = useState("");
  const [isLegDialogOpen, setIsLegDialogOpen] = useState(false);
  const [isVisaDialogOpen, setIsVisaDialogOpen] = useState(false);
  const [isBookDialogOpen, setIsBookDialogOpen] = useState(false);
  const [selectedLegId, setSelectedLegId] = useState(null);

  // Leg Form state
  const [legOrigin, setLegOrigin] = useState("");
  const [legDest, setLegDest] = useState("");
  const [legType, setLegType] = useState("FLIGHT");
  const [legTravelDate, setLegTravelDate] = useState("");
  const [legDepTime, setLegDepTime] = useState("");
  const [legArrTime, setLegArrTime] = useState("");
  const [legCarrier, setLegCarrier] = useState("");
  const [legBookingRef, setLegBookingRef] = useState("");
  const [legCost, setLegCost] = useState(0);

  // Visa Form state
  const [visaCountry, setVisaCountry] = useState("");
  const [visaType, setVisaType] = useState("BUSINESS");
  const [visaNotes, setVisaNotes] = useState("");
  const [visaStatus, setVisaStatus] = useState("PENDING");
  const [visaApplicationDate, setVisaApplicationDate] = useState("");
  const [visaSubmittedDate, setVisaSubmittedDate] = useState("");

  const [isEditVisaDialogOpen, setIsEditVisaDialogOpen] = useState(false);
  const [editingVisaId, setEditingVisaId] = useState(null);
  const [editVisaCountry, setEditVisaCountry] = useState("");
  const [editVisaType, setEditVisaType] = useState("");
  const [editVisaNotes, setEditVisaNotes] = useState("");
  const [editVisaStatus, setEditVisaStatus] = useState("PENDING");
  const [editVisaApplicationDate, setEditVisaApplicationDate] = useState("");
  const [editVisaSubmittedDate, setEditVisaSubmittedDate] = useState("");

  // Book Form state
  const [bookingRefInput, setBookingRefInput] = useState("");

  // Edit Trip Form states
  const [isEditDialogOpen, setIsEditDialogOpen] = useState(false);
  const [editDestination, setEditDestination] = useState("");
  const [editTravelType, setEditTravelType] = useState("DOMESTIC");
  const [editPurpose, setEditPurpose] = useState("");
  const [editDepartureDate, setEditDepartureDate] = useState("");
  const [editReturnDate, setEditReturnDate] = useState("");
  const [editEstimatedCost, setEditEstimatedCost] = useState(0);
  const [editApproverUsername, setEditApproverUsername] = useState("");
  const [editComments, setEditComments] = useState("");
  const [selectedDest, setSelectedDest] = useState("");
  const [manualDest, setManualDest] = useState("");
  const [showPolicyGuidelines, setShowPolicyGuidelines] = useState(false);

  const [editPassportDocumentId, setEditPassportDocumentId] = useState(null);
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
      setEditPassportDocumentId(uploadRes.id);
      setPassportFileName(file.name);
      toast("Passport uploaded successfully", "success", "Uploaded");
    } catch (err) {
      toast("Passport upload failed", "error", "Error");
    } finally {
      setIsUploadingPassport(false);
    }
  };

  const handleRemovePassport = () => {
    setEditPassportDocumentId(null);
    setPassportFileName("");
    if (passportInputRef.current) passportInputRef.current.value = "";
  };

  const handleOpenEditDialog = () => {
    if (trip) {
      const isKnownCity = cityTiers?.some(
        (ct) => ct.cityName && trip.destination && ct.cityName.toLowerCase() === trip.destination.toLowerCase()
      );
      if (isKnownCity) {
        setSelectedDest(trip.destination || "");
        setManualDest("");
        setEditDestination(trip.destination || "");
      } else {
        setSelectedDest("OTHER");
        setManualDest(trip.destination || "");
        setEditDestination(trip.destination || "");
      }
      setEditTravelType(trip.travelType || "DOMESTIC");
      setEditPurpose(trip.purpose || "");
      setEditDepartureDate(trip.departureDate || "");
      setEditReturnDate(trip.returnDate || "");
      setEditEstimatedCost(trip.estimatedCost || 0);
      setEditApproverUsername(trip.approver?.username || "");
      setEditComments(trip.comments || "");
      setShowPolicyGuidelines(false);
      setEditPassportDocumentId(trip.passportDocumentId || null);
      setPassportFileName(trip.passportDocumentId ? `passport_${trip.passportDocumentId}.pdf` : "");
      setIsEditDialogOpen(true);
    }
  };

  const handleSelectDestChange = (val) => {
    setSelectedDest(val);
    if (val !== "OTHER") {
      setEditDestination(val);
    } else {
      setEditDestination(manualDest);
    }
  };

  const handleManualDestChange = (val) => {
    setManualDest(val);
    setEditDestination(val);
  };

   const handleUpdateTrip = (e) => {
    e.preventDefault();
    const dep = new Date(editDepartureDate);
    const ret = new Date(editReturnDate);
    if (ret < dep) {
      toast("Return date must be after or on departure date", "error", "Validation Error");
      return;
    }

    // Align dates at midnight to calculate exact duration days
    const depDateOnly = new Date(dep.getFullYear(), dep.getMonth(), dep.getDate());
    const retDateOnly = new Date(ret.getFullYear(), ret.getMonth(), ret.getDate());
    const oneDay = 24 * 60 * 60 * 1000;
    let durationDays = Math.round((retDateOnly.getTime() - depDateOnly.getTime()) / oneDay);
    if (durationDays <= 0) durationDays = 1;

    // Resolve matching policy for currently selected travel type
    const currentPolicy = policies?.find(
      (p) =>
        p.gradeId === employeeGradeId &&
        p.travelType?.toUpperCase() === editTravelType?.toUpperCase() &&
        p.status === "ACTIVE"
    );

    if (editTravelType === "INTERNATIONAL" && !editPassportDocumentId) {
      toast("Passport PDF is required for international travel", "error", "Validation Error");
      return;
    }

    // Resolve matching city tier for currently typed destination
    const currentCityTier = cityTiers?.find(
      (ct) =>
        ct.cityName &&
        editDestination &&
        ct.cityName.toLowerCase() === editDestination.trim().toLowerCase()
    );

    let dailyRate = Number(currentPolicy?.perDiemRate || 100);
    if (currentCityTier && Number(currentCityTier.perDiemRate) > 0) {
      dailyRate = Number(currentCityTier.perDiemRate);
    }

    const calculatedBase = dailyRate * durationDays;
    let budgetLimit = Number(currentPolicy?.maxAmountPerTrip || 0);
    if (budgetLimit <= 0) {
      budgetLimit = calculatedBase * 3.0;
    }

    if (Number(editEstimatedCost) > budgetLimit) {
      toast(
        `Estimated cost exceeds the maximum allowable policy budget limit of ${budgetLimit.toFixed(1)} USD for this trip duration and destination`,
        "error",
        "Policy Violation"
      );
      return;
    }

    updateTripMutation.mutate(
      {
        purpose: editPurpose,
        destination: editDestination,
        departureDate: editDepartureDate,
        returnDate: editReturnDate,
        travelType: editTravelType,
        estimatedCost: Number(editEstimatedCost),
        comments: editComments,
        approverUsername: editApproverUsername,
        passportDocumentId: editPassportDocumentId,
      },
      {
        onSuccess: () => {
          toast("Trip request updated successfully", "success", "Updated");
          setIsEditDialogOpen(false);
        },
        onError: (err) => {
          const msg = getErrorMessage(err, "Failed to update trip");
          toast(msg, "error", "Error");
        },
      }
    );
  };

  if (isLoading) {
    return (
      <div className="flex h-64 items-center justify-center">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent"></div>
      </div>
    );
  }

  if (error || !trip) {
    return (
      <div className="p-6 text-center bg-card border border-border rounded-lg">
        <p className="text-sm text-destructive">Error loading trip request details.</p>
        <Button onClick={() => navigate("/trips")} className="mt-4">
          Back to List
        </Button>
      </div>
    );
  }

  const isOwner = user?.username === trip.employee?.username;
  const isApprover = user?.username === trip.approver?.username || user?.role === "APPROVING_MANAGER";
  const isTD = user?.role === "TRAVEL_DESK";

  const handleAction = (mutation, actionName) => {
    mutation.mutate(tripId, {
      onSuccess: () => {
        toast(`Trip request status: ${actionName}`, "success", "Success");
      },
      onError: (err) => {
        const msg = getErrorMessage(err, `Failed to ${actionName.toLowerCase()} trip`);
        toast(msg, "error", "Error");
      },
    });
  };

  const handleManagerAction = (approve) => {
    const mutation = approve ? approveMutation : rejectMutation;
    mutation.mutate(
      { id: tripId, comments: managerComment },
      {
        onSuccess: () => {
          toast(approve ? "Trip Approved" : "Trip Rejected", "success", "Success");
          setManagerComment("");
        },
        onError: (err) => {
          const msg = getErrorMessage(err, "Action failed");
          toast(msg, "error", "Error");
        },
      }
    );
  };

  const handleAddLeg = (e) => {
    e.preventDefault();
    if (Number(legCost) <= 0) {
      toast("Itinerary Cost must be greater than 0", "error", "Validation Error");
      return;
    }
    addLegMutation.mutate(
      {
        origin: legOrigin,
        destination: legDest,
        legType,
        travelDate: legTravelDate,
        departureDateTime: legDepTime ? `${legTravelDate}T${legDepTime}:00.000Z` : undefined,
        arrivalDateTime: legArrTime ? `${legTravelDate}T${legArrTime}:00.000Z` : undefined,
        carrierDetails: legCarrier,
        bookingRef: legBookingRef,
        cost: Number(legCost),
        originalCurrency: "USD",
        usdEquivalent: Number(legCost),
      },
      {
        onSuccess: () => {
          toast("Itinerary leg added", "success", "Success");
          setIsLegDialogOpen(false);
          // reset form
          setLegOrigin("");
          setLegDest("");
          setLegCarrier("");
          setLegBookingRef("");
          setLegCost(0);
        },
        onError: (err) => {
          const msg = getErrorMessage(err, "Failed to add leg");
          toast(msg, "error", "Error");
        },
      }
    );
  };

  const handleAddVisa = (e) => {
    e.preventDefault();
    addVisaMutation.mutate(
      {
        country: visaCountry,
        visaType,
        requiresVisa: visaStatus !== "NOT_REQUIRED",
        notes: visaNotes,
        status: visaStatus,
        applicationDate: visaApplicationDate || undefined,
        submittedDate: visaSubmittedDate || undefined,
      },
      {
        onSuccess: () => {
          toast("Visa requirement added", "success", "Success");
          setIsVisaDialogOpen(false);
          setVisaCountry("");
          setVisaNotes("");
          setVisaStatus("PENDING");
          setVisaApplicationDate("");
          setVisaSubmittedDate("");
        },
        onError: (err) => {
          const msg = getErrorMessage(err, "Failed to add visa requirement");
          toast(msg, "error", "Error");
        },
      }
    );
  };

  const handleBookLeg = (e) => {
    e.preventDefault();
    if (!selectedLegId) return;
    bookLegMutation.mutate(
      {
        legId: selectedLegId,
        bookingReference: bookingRefInput,
        bookingStatus: "BOOKED",
      },
      {
        onSuccess: () => {
          toast("Itinerary leg booked successfully", "success", "Success");
          setIsBookDialogOpen(false);
          setBookingRefInput("");
          setSelectedLegId(null);
        },
        onError: (err) => {
          const msg = getErrorMessage(err, "Booking reference must be the same as the existing booking reference");
          toast(msg, "error", "Booking Failed");
        },
      }
    );
  };

  const handleResolveVisa = (visaId) => {
    updateVisaMutation.mutate(
      {
        visaId,
        data: { status: "GRANTED" },
      },
      {
        onSuccess: () => {
          toast("Visa status updated to GRANTED", "success", "Success");
        },
      }
    );
  };

  const handleUpdateVisa = (e) => {
    e.preventDefault();
    if (!editingVisaId) return;
    updateVisaMutation.mutate(
      {
        visaId: editingVisaId,
        data: {
          country: editVisaCountry,
          visaType: editVisaType,
          requiresVisa: editVisaStatus !== "NOT_REQUIRED",
          notes: editVisaNotes,
          status: editVisaStatus,
          applicationDate: editVisaApplicationDate || undefined,
          submittedDate: editVisaSubmittedDate || undefined,
        },
      },
      {
        onSuccess: () => {
          toast("Visa requirement updated successfully", "success", "Success");
          setIsEditVisaDialogOpen(false);
          setEditingVisaId(null);
        },
        onError: (err) => {
          const msg = getErrorMessage(err, "Failed to update visa requirement");
          toast(msg, "error", "Error");
        },
      }
    );
  };

  return (
    <div className="space-y-6">
      {/* Header Panel */}
      <div className="p-6 bg-card border border-border rounded-lg shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <h1 className="text-xl font-bold">Trip Request Details</h1>
            <StatusBadge status={trip.status} />
          </div>
          <p className="text-xs text-muted-foreground">ID: #{trip.id} | Purpose: {trip.purpose}</p>
        </div>

        {/* Dynamic Action Buttons based on status & role */}
        <div className="flex flex-wrap gap-2">
          {/* Employee actions */}
          {isOwner && trip.status === "DRAFT" && (
            <>
              <Button variant="outline" onClick={handleOpenEditDialog}>
                Edit Details
              </Button>
              <Button onClick={() => handleAction(submitMutation, "SUBMITTED")}>
                Submit for Approval
              </Button>
              <Button variant="destructive" onClick={() => handleAction(cancelMutation, "CANCELLED")}>
                Cancel Trip
              </Button>
            </>
          )}
          {isOwner && trip.status === "APPROVED" && (
            <Button variant="destructive" onClick={() => handleAction(cancelMutation, "CANCELLED")}>
              Cancel Trip
            </Button>
          )}

          {/* Travel Desk actions */}
          {/* Item 1: Complete button — shown only when status is APPROVED, Employee owner only */}
          {isOwner && trip.status === "APPROVED" && (
            <Button onClick={() => handleAction(completeMutation, "COMPLETED")} className="bg-purple-600 hover:bg-purple-700">
              Complete
            </Button>
          )}

          {/* Manager Approvals queue actions */}
          {isApprover && trip.status === "SUBMITTED" && (
            <div className="flex flex-col gap-2 w-full sm:w-auto">
              <Input
                placeholder="Approval/rejection comments..."
                value={managerComment}
                onChange={(e) => setManagerComment(e.target.value)}
                className="w-full sm:w-64"
              />
              <div className="flex gap-2">
                <Button onClick={() => handleManagerAction(true)} className="bg-green-600 hover:bg-green-700 flex-1 sm:flex-initial">
                  Approve
                </Button>
                <Button onClick={() => handleManagerAction(false)} variant="destructive" className="flex-1 sm:flex-initial">
                  Reject
                </Button>
              </div>
            </div>
          )}

          <Button variant="outline" onClick={() => navigate("/trips")}>
            Back
          </Button>
        </div>
      </div>

      {/* Main Info Blocks */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {/* Left column - Metadata */}
        <div className="md:col-span-1 space-y-4">
          <div className="p-4 bg-card border border-border rounded-lg shadow-sm space-y-4">
            <h2 className="text-sm font-semibold border-b pb-2 flex items-center gap-2">
              <Briefcase className="h-4 w-4 text-muted-foreground" /> Trip Metadata
            </h2>
            <div className="space-y-3 text-xs">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Destination:</span>
                <span className="font-medium">{trip.destination}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Travel Type:</span>
                <span className="font-medium">{trip.travelType}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Departure:</span>
                <span className="font-medium">{formatDate(trip.departureDate)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Return:</span>
                <span className="font-medium">{formatDate(trip.returnDate)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Estimated Cost:</span>
                <span className="font-semibold text-primary">{formatCurrency(trip.estimatedCost)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Employee:</span>
                {/* Backend's SimpleUserDTO for `employee` has no `name` field, only username/email/role/id - showing username here rather than a field that's never populated */}
                <span className="font-medium">{trip.employee?.username || "—"}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Employee Grade:</span>
                <span className="font-semibold text-purple-600 dark:text-purple-400">{employeeGradeId}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Approver Manager:</span>
                <span className="font-medium">{trip.approver?.username || "—"}</span>
              </div>
              {trip.passportDocumentId && (
                <div className="flex justify-between pt-2 border-t mt-2 items-center">
                  <span className="text-muted-foreground">Passport PDF:</span>
                  <Button
                    variant="link"
                    size="sm"
                    className="p-0 h-auto text-xs font-semibold text-primary flex items-center gap-1"
                    onClick={() => downloadDocument(trip.passportDocumentId, `passport_${trip.id}.pdf`)}
                  >
                    <FileText className="h-3.5 w-3.5" /> Download Passport
                  </Button>
                </div>
              )}
            </div>
          </div>

          {/* Quick Cash Advance request CTA/Status for APPROVED trips */}
          {isOwner && trip.status === "APPROVED" && (() => {
            const tripAdvance = advances?.find((a) => a.tripRequestId === tripId);
            if (!tripAdvance) {
              return (
                <div className="p-4 bg-card border border-primary/20 bg-primary/5 rounded-lg shadow-sm space-y-3">
                  <h2 className="text-sm font-semibold flex items-center gap-2">
                    <DollarSign className="h-4 w-4 text-primary" /> Request Travel Advance
                  </h2>
                  <p className="text-xs text-muted-foreground">
                    You can request a cash advance pocket allowance for this approved trip.
                  </p>
                  <Button onClick={() => navigate(`/advances`)} className="w-full h-8 text-xs">
                    Request Advance
                  </Button>
                </div>
              );
            }

            if (tripAdvance.status === "REQUESTED") {
              return (
                <div className="p-4 bg-card border border-yellow-250 bg-yellow-50 dark:bg-yellow-950/20 dark:border-yellow-900 rounded-lg shadow-sm space-y-2">
                  <h2 className="text-sm font-semibold flex items-center gap-2 text-yellow-700 dark:text-yellow-400">
                    <DollarSign className="h-4 w-4" /> Advance Cash Requested
                  </h2>
                  <p className="text-xs text-muted-foreground">
                    An advance of <span className="font-semibold text-foreground">{formatCurrency(tripAdvance.requestedAmount, tripAdvance.currency)}</span> has been requested and is awaiting manager approval.
                  </p>
                </div>
              );
            }

            if (tripAdvance.status === "APPROVED") {
              return (
                <div className="p-4 bg-card border border-blue-200 bg-blue-50 dark:bg-blue-950/20 dark:border-blue-900 rounded-lg shadow-sm space-y-2">
                  <h2 className="text-sm font-semibold flex items-center gap-2 text-blue-700 dark:text-blue-400">
                    <CheckCircle className="h-4 w-4" /> Advance Cash Approved
                  </h2>
                  <p className="text-xs text-muted-foreground">
                    Your advance request for <span className="font-semibold text-foreground">{formatCurrency(tripAdvance.requestedAmount, tripAdvance.currency)}</span> has been approved and is awaiting disbursement by Finance.
                  </p>
                </div>
              );
            }

            if (tripAdvance.status === "DISBURSED") {
              return (
                <div className="p-4 bg-card border border-green-200 bg-green-50 dark:bg-green-950/20 dark:border-green-900 rounded-lg shadow-sm space-y-2">
                  <h2 className="text-sm font-semibold flex items-center gap-2 text-green-700 dark:text-green-400">
                    <CheckCircle className="h-4 w-4" /> Advance Cash Disbursed
                  </h2>
                  <p className="text-xs text-muted-foreground">
                    Your pocket allowance of <span className="font-semibold text-foreground">{formatCurrency(tripAdvance.requestedAmount, tripAdvance.currency)}</span> has been disbursed to your account.
                  </p>
                </div>
              );
            }

            if (tripAdvance.status === "REJECTED") {
              return (
                <div className="p-4 bg-card border border-destructive/25 bg-destructive/5 rounded-lg shadow-sm space-y-2">
                  <h2 className="text-sm font-semibold flex items-center gap-2 text-destructive">
                    <DollarSign className="h-4 w-4" /> Advance Cash Rejected
                  </h2>
                  <p className="text-xs text-muted-foreground">
                    Your advance request was rejected. Reason: <span className="italic text-foreground">{tripAdvance.comments || "No comments"}</span>.
                  </p>
                  <Button onClick={() => navigate(`/advances`)} className="w-full h-8 text-xs" variant="outline">
                    Submit New Advance Request
                  </Button>
                </div>
              );
            }

            // Default fallback if settled/forfeited/etc
            return (
              <div className="p-4 bg-card border border-emerald-250 bg-emerald-50 dark:bg-emerald-950/20 dark:border-emerald-900 rounded-lg shadow-sm space-y-2">
                <h2 className="text-sm font-semibold flex items-center gap-2 text-emerald-800">
                  <CheckCircle className="h-4 w-4" /> Advance Status: {tripAdvance.status}
                </h2>
                <p className="text-xs text-muted-foreground">
                  The advance request status is currently {tripAdvance.status.toLowerCase()}.
                </p>
              </div>
            );
          })()}

          {/* Create Expense Claim CTA for COMPLETED trips */}
          {isOwner && trip.status === "COMPLETED" && (() => {
            const tripClaim = claims?.find((c) => c.tripRequestId === tripId);
            if (!tripClaim) {
              return (
                <div className="p-4 bg-card border border-purple-200 bg-purple-50 dark:bg-purple-950/20 dark:border-purple-900 rounded-lg shadow-sm space-y-3">
                  <h2 className="text-sm font-semibold flex items-center gap-2">
                    <FileCheck className="h-4 w-4 text-purple-600" /> Create Expense Claim
                  </h2>
                  <p className="text-xs text-muted-foreground">
                    This trip has completed. Create a claim to log your incurred receipts.
                  </p>
                  <Button onClick={() => navigate(`/expenses`)} className="w-full h-8 text-xs bg-purple-600 hover:bg-purple-700">
                    Log Expense Claim
                  </Button>
                </div>
              );
            }

            const net = (tripClaim.netReimbursable ?? tripClaim.totalAmount) || 0;
            const isRefund = net < 0;

            if (tripClaim.status === "DRAFT") {
              return (
                <div className="p-4 bg-card border border-purple-200 bg-purple-50 dark:bg-purple-950/20 dark:border-purple-900 rounded-lg shadow-sm space-y-3">
                  <h2 className="text-sm font-semibold flex items-center gap-2 text-purple-700 dark:text-purple-400 font-bold">
                    <FileCheck className="h-4 w-4 text-purple-600" /> Draft Expense Claim
                  </h2>
                  <p className="text-xs text-muted-foreground">
                    You have initialized a draft claim. Please finish adding your receipts and submit for approval.
                  </p>
                  <Button onClick={() => navigate(`/expenses/${tripClaim.id}`)} className="w-full h-8 text-xs bg-purple-600 hover:bg-purple-700">
                    Open Draft Claim
                  </Button>
                </div>
              );
            }

            if (tripClaim.status === "SUBMITTED") {
              return (
                <div className="p-4 bg-card border border-blue-200 bg-blue-50 dark:bg-blue-950/20 dark:border-blue-900 rounded-lg shadow-sm space-y-2">
                  <h2 className="text-sm font-semibold flex items-center gap-2 text-blue-700 dark:text-blue-400 font-bold">
                    <FileCheck className="h-4 w-4 text-blue-600" /> Claim Submitted
                  </h2>
                  <p className="text-xs text-muted-foreground">
                    Your claim of <span className="font-semibold text-foreground">{formatCurrency(tripClaim.totalAmount || 0, tripClaim.originalCurrency)}</span> has been submitted to your manager and is pending audit review.
                  </p>
                  <Button onClick={() => navigate(`/expenses/${tripClaim.id}`)} variant="outline" className="w-full h-8 text-xs">
                    View Submission
                  </Button>
                </div>
              );
            }

            if (tripClaim.status === "APPROVED") {
              if (isRefund) {
                const sub = tripClaim.submittedDate ? new Date(tripClaim.submittedDate) : new Date();
                sub.setDate(sub.getDate() + 7);
                const formattedDueDate = sub.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
                return (
                  <div className="p-4 bg-card border border-amber-200 bg-amber-50 dark:bg-amber-950/20 dark:border-amber-900 rounded-lg shadow-sm space-y-3">
                    <h2 className="text-sm font-semibold flex items-center gap-2 text-amber-700 dark:text-amber-400 font-bold">
                      <FileCheck className="h-4 w-4 text-amber-600" /> Refund Required
                    </h2>
                    <div className="text-xs space-y-2 text-muted-foreground">
                      <p>
                        Your claim has been approved. Since your advance of <strong className="text-foreground">{formatCurrency(tripClaim.advanceAdjusted || 0, tripClaim.originalCurrency)}</strong> exceeded your expenses of <strong className="text-foreground">{formatCurrency(tripClaim.totalAmount || 0, tripClaim.originalCurrency)}</strong>, you must return the balance of <strong className="text-destructive font-bold">{formatCurrency(Math.abs(net), tripClaim.originalCurrency)}</strong> to Finance.
                      </p>
                      <p className="text-[11px] text-amber-655 bg-amber-100/40 p-2 border border-amber-250 rounded">
                        <strong>🚨 Compliance Warning:</strong> Please submit the refund balance of <strong>{formatCurrency(Math.abs(net), tripClaim.originalCurrency)}</strong> to Finance by <strong>{formattedDueDate}</strong> to clear the outstanding escrow account.
                      </p>
                    </div>
                    <Button onClick={() => navigate(`/expenses/${tripClaim.id}`)} className="w-full h-8 text-xs bg-amber-600 hover:bg-amber-700">
                      Open Claim Details
                    </Button>
                  </div>
                );
              } else {
                return (
                  <div className="p-4 bg-card border border-green-200 bg-green-50 dark:bg-green-950/20 dark:border-green-905 rounded-lg shadow-sm space-y-2">
                    <h2 className="text-sm font-semibold flex items-center gap-2 text-green-700 dark:text-green-400 font-bold">
                      <FileCheck className="h-4 w-4 text-green-600" /> Claim Approved
                    </h2>
                    <p className="text-xs text-muted-foreground">
                      Your claim of <span className="font-semibold text-foreground">{formatCurrency(tripClaim.totalAmount || 0, tripClaim.originalCurrency)}</span> has been approved. A net reimbursement of <span className="font-bold text-primary">{formatCurrency(net, tripClaim.originalCurrency)}</span> is pending payout from Finance.
                    </p>
                    <Button onClick={() => navigate(`/expenses/${tripClaim.id}`)} variant="outline" className="w-full h-8 text-xs">
                      View Details
                    </Button>
                  </div>
                );
              }
            }

            if (tripClaim.status === "PAID") {
              if (isRefund) {
                return (
                  <div className="p-4 bg-card border border-green-200 bg-green-50 dark:bg-green-950/20 dark:border-green-905 rounded-lg shadow-sm space-y-2">
                    <h2 className="text-sm font-semibold flex items-center gap-2 text-green-700 dark:text-green-400 font-bold">
                      <CheckCircle className="h-4 w-4 text-green-600" /> Refund Settled
                    </h2>
                    <p className="text-xs text-muted-foreground">
                      The refund of <span className="font-semibold text-foreground">{formatCurrency(Math.abs(net), tripClaim.originalCurrency)}</span> has been successfully received, processed, and closed by Finance.
                    </p>
                    <Button onClick={() => navigate(`/expenses/${tripClaim.id}`)} variant="outline" className="w-full h-8 text-xs">
                      View Settled Claim
                    </Button>
                  </div>
                );
              } else {
                return (
                  <div className="p-4 bg-card border border-green-200 bg-green-50 dark:bg-green-950/20 dark:border-green-905 rounded-lg shadow-sm space-y-2">
                    <h2 className="text-sm font-semibold flex items-center gap-2 text-green-700 dark:text-green-400 font-bold">
                      <CheckCircle className="h-4 w-4 text-green-600" /> Reimbursement Paid
                    </h2>
                    <p className="text-xs text-muted-foreground">
                      Reimbursement payout of <span className="font-semibold text-foreground">{formatCurrency(net, tripClaim.originalCurrency)}</span> has been disbursed to your account by Finance.
                    </p>
                    <Button onClick={() => navigate(`/expenses/${tripClaim.id}`)} variant="outline" className="w-full h-8 text-xs">
                      View Payout Details
                    </Button>
                  </div>
                );
              }
            }

            return (
              <div className="p-4 bg-card border border-border rounded-lg shadow-sm space-y-2">
                <h2 className="text-sm font-semibold flex items-center gap-2 font-bold">
                  <FileCheck className="h-4 w-4" /> Claim ID: #{tripClaim.id}
                </h2>
                <p className="text-xs text-muted-foreground">
                  The claim status is currently {tripClaim.status.toLowerCase()}.
                </p>
                <Button onClick={() => navigate(`/expenses/${tripClaim.id}`)} variant="outline" className="w-full h-8 text-xs">
                  View Claim
                </Button>
              </div>
            );
          })()}
        </div>

        {/* Right column - Itinerary Legs & Visas */}
        <div className="md:col-span-2 space-y-6">
          {/* Itinerary Section */}
          <div className="p-4 bg-card border border-border rounded-lg shadow-sm space-y-4">
            <div className="flex items-center justify-between border-b pb-2">
              <h2 className="text-sm font-semibold flex items-center gap-2">
                <Plane className="h-4 w-4 text-muted-foreground" /> Itinerary Legs
              </h2>
              {isTD && trip.status === "APPROVED" && (
                <Dialog open={isLegDialogOpen} onOpenChange={setIsLegDialogOpen}>
                  <DialogTrigger asChild>
                    <Button size="sm" variant="outline" className="gap-1 h-7 text-xs">
                      <Plus className="h-3.5 w-3.5" /> Add Leg
                    </Button>
                  </DialogTrigger>
                  <DialogContent className="max-w-md">
                    <DialogHeader>
                      <DialogTitle>Add Itinerary Leg</DialogTitle>
                    </DialogHeader>
                    <form onSubmit={handleAddLeg} className="space-y-3 text-xs">
                      <div className="grid grid-cols-2 gap-3">
                        <div className="space-y-1">
                          <Label>Origin</Label>
                          <Input required value={legOrigin} onChange={(e) => setLegOrigin(e.target.value)} />
                        </div>
                        <div className="space-y-1">
                          <Label>Destination</Label>
                          <Input required value={legDest} onChange={(e) => setLegDest(e.target.value)} />
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-3">
                        <div className="space-y-1">
                          <Label>Leg Type</Label>
                          <select
                            className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-sm transition-colors text-foreground"
                            value={legType}
                            onChange={(e) => setLegType(e.target.value)}
                          >
                            <option value="FLIGHT">Flight</option>
                            <option value="TRAIN">Train</option>
                            <option value="BUS">Bus</option>
                            <option value="HOTEL">Hotel</option>
                            <option value="LOCAL_TRANSPORT">Local Transport</option>
                          </select>
                        </div>
                        <div className="space-y-1">
                          <Label>Cost (USD)</Label>
                          <Input type="number" required value={legCost} onChange={(e) => setLegCost(Number(e.target.value))} />
                        </div>
                      </div>

                      <div className="space-y-1">
                        <Label>Travel Date</Label>
                        <Input type="date" required value={legTravelDate} onChange={(e) => setLegTravelDate(e.target.value)} />
                      </div>

                      <div className="grid grid-cols-2 gap-3">
                        <div className="space-y-1">
                          <Label>Departure Time</Label>
                          <Input type="time" value={legDepTime} onChange={(e) => setLegDepTime(e.target.value)} />
                        </div>
                        <div className="space-y-1">
                          <Label>Arrival Time</Label>
                          <Input type="time" value={legArrTime} onChange={(e) => setLegArrTime(e.target.value)} />
                        </div>
                      </div>

                      <div className="space-y-1">
                        <Label>Carrier Details / Hotel Name</Label>
                        <Input placeholder="e.g. BA-173 / Marriott" value={legCarrier} onChange={(e) => setLegCarrier(e.target.value)} />
                      </div>

                      <div className="space-y-1">
                        <Label>Proposed Booking Reference</Label>
                        <Input placeholder="e.g. BKREF123" value={legBookingRef} onChange={(e) => setLegBookingRef(e.target.value)} />
                      </div>

                      <div className="flex justify-end gap-2 pt-2">
                        <Button type="button" variant="outline" onClick={() => setIsLegDialogOpen(false)}>
                          Cancel
                        </Button>
                        <Button type="submit">Add Leg</Button>
                      </div>
                    </form>
                  </DialogContent>
                </Dialog>
              )}
            </div>

            <div className="divide-y divide-border">
              {!trip.itineraryLegs || trip.itineraryLegs.length === 0 ? (
                <p className="text-xs text-muted-foreground py-4 text-center">No itinerary legs defined.</p>
              ) : (
                trip.itineraryLegs.map((leg) => (
                  <div key={leg.id} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                    <div className="space-y-0.5">
                      <div className="flex items-center gap-2">
                        <span className="font-semibold">{leg.origin} → {leg.destination}</span>
                        <span className="text-[10px] uppercase font-bold text-muted-foreground">({leg.legType})</span>
                      </div>
                      <p className="text-[10px] text-muted-foreground">
                        Date: {formatDate(leg.travelDate)} | Carrier: {leg.carrierDetails || "N/A"}
                      </p>
                      <p className="text-[10px] text-muted-foreground">
                        Booking Ref: <code className="px-1 bg-muted">{leg.bookingRef || leg.bookingReference || "None"}</code>
                      </p>
                    </div>

                    <div className="flex items-center gap-3 ml-auto sm:ml-0">
                      <span className="font-semibold text-primary">{formatCurrency(leg.cost)}</span>
                      <StatusBadge status={leg.status || leg.bookingStatus || "PLANNED"} />

                      {isTD && trip.status === "APPROVED" && leg.status !== "CONFIRMED" && leg.bookingStatus !== "CONFIRMED" && leg.status !== "BOOKED" && leg.bookingStatus !== "BOOKED" && (
                        <Button
                          size="sm"
                          onClick={() => {
                            setSelectedLegId(leg.id);
                            // Autofill the leg's defined bookingRef
                            setBookingRefInput(leg.bookingRef || "");
                            setIsBookDialogOpen(true);
                          }}
                        >
                          Book
                        </Button>
                      )}

                      {isTD && trip.status === "APPROVED" && leg.status !== "CONFIRMED" && leg.bookingStatus !== "CONFIRMED" && leg.status !== "BOOKED" && leg.bookingStatus !== "BOOKED" && (
                        <button
                          onClick={() => deleteLegMutation.mutate(leg.id)}
                          className="text-muted-foreground hover:text-destructive p-1 rounded transition-colors"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Visa Requirements Section (Only displayed for International travel type) */}
          {trip.travelType === "INTERNATIONAL" && (
            <div className="p-4 bg-card border border-border rounded-lg shadow-sm space-y-4">
              <div className="flex items-center justify-between border-b pb-2">
                <h2 className="text-sm font-semibold flex items-center gap-2">
                  <Bookmark className="h-4 w-4 text-muted-foreground" /> Visa Requirements
                </h2>
                {isTD && trip.status === "APPROVED" && (
                  <Dialog open={isVisaDialogOpen} onOpenChange={setIsVisaDialogOpen}>
                    <DialogTrigger asChild>
                      <Button size="sm" variant="outline" className="gap-1 h-7 text-xs">
                        <Plus className="h-3.5 w-3.5" /> Add Visa
                      </Button>
                    </DialogTrigger>
                    <DialogContent className="max-w-md">
                      <DialogHeader>
                        <DialogTitle>Add Visa Requirement</DialogTitle>
                      </DialogHeader>
                      <form onSubmit={handleAddVisa} className="space-y-3 text-xs">
                        <div className="space-y-1">
                          <Label>Country</Label>
                          <Input required placeholder="United States" value={visaCountry} onChange={(e) => setVisaCountry(e.target.value)} />
                        </div>
                        <div className="space-y-1">
                          <Label>Visa Type</Label>
                          <select
                            className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-sm transition-colors text-foreground"
                            value={visaType}
                            onChange={(e) => setVisaType(e.target.value)}
                          >
                            <option value="BUSINESS">Business</option>
                            <option value="TOURIST">Tourist</option>
                            <option value="WORK">Work</option>
                          </select>
                        </div>
                        <div className="space-y-1">
                          <Label>Status</Label>
                          <select
                            className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-sm transition-colors text-foreground"
                            value={visaStatus}
                            onChange={(e) => setVisaStatus(e.target.value)}
                          >
                            <option value="PENDING">Pending</option>
                            <option value="NOT_REQUIRED">Not Required</option>
                            <option value="APPLIED">Applied</option>
                            <option value="GRANTED">Granted</option>
                            <option value="REJECTED">Rejected</option>
                          </select>
                        </div>
                        <div className="grid grid-cols-2 gap-3">
                          <div className="space-y-1">
                            <Label>Application Date</Label>
                            <Input
                              type="date"
                              value={visaApplicationDate}
                              onChange={(e) => setVisaApplicationDate(e.target.value)}
                            />
                          </div>
                          <div className="space-y-1">
                            <Label>Submitted Date</Label>
                            <Input
                              type="date"
                              value={visaSubmittedDate}
                              onChange={(e) => setVisaSubmittedDate(e.target.value)}
                            />
                          </div>
                        </div>
                        <div className="space-y-1">
                          <Label>Additional Notes</Label>
                          <textarea
                            className="flex min-h-[60px] w-full rounded-md border border-input bg-transparent px-3 py-2 text-sm shadow-sm text-foreground"
                            placeholder="Embassy appointments, photo reqs..."
                            value={visaNotes}
                            onChange={(e) => setVisaNotes(e.target.value)}
                          />
                        </div>
                        <div className="flex justify-end gap-2 pt-2">
                          <Button type="button" variant="outline" onClick={() => setIsVisaDialogOpen(false)}>
                            Cancel
                          </Button>
                          <Button type="submit">Save</Button>
                        </div>
                      </form>
                    </DialogContent>
                  </Dialog>
                )}
              </div>

              <div className="divide-y divide-border">
                {!trip.visas || trip.visas.length === 0 ? (
                  <p className="text-xs text-muted-foreground py-4 text-center">No visa documentation required.</p>
                ) : (
                  trip.visas.map((v) => (
                    <div key={v.id} className="py-3 flex items-center justify-between text-xs">
                      <div>
                        <span className="font-semibold">{v.country}</span>
                        <span className="text-[10px] text-muted-foreground ml-2">({v.visaType})</span>
                        {v.notes && <p className="text-[10px] text-muted-foreground mt-0.5">{v.notes}</p>}
                        {v.applicationDate && (
                          <p className="text-[9px] text-muted-foreground mt-0.5">
                            Application Date: {formatDate(v.applicationDate)}
                          </p>
                        )}
                        {v.submittedDate && (
                          <p className="text-[9px] text-muted-foreground mt-0.5">
                            Submitted Date: {formatDate(v.submittedDate)}
                          </p>
                        )}
                      </div>
                      <div className="flex items-center gap-3">
                        <StatusBadge status={v.status} />
                        {isTD && trip.status === "APPROVED" && (v.status === "PENDING" || v.status === "APPLIED") && (
                          <Button
                            size="sm"
                            variant="outline"
                            className="gap-1 h-7 text-xs"
                            onClick={() => {
                              setEditingVisaId(v.id);
                              setEditVisaCountry(v.country);
                              setEditVisaType(v.visaType);
                              setEditVisaNotes(v.notes || "");
                              setEditVisaStatus(v.status);
                              setEditVisaApplicationDate(v.applicationDate || "");
                              setEditVisaSubmittedDate(v.submittedDate || "");
                              setIsEditVisaDialogOpen(true);
                            }}
                          >
                            Update
                          </Button>
                        )}
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Update Visa Requirement Dialog */}
      <Dialog open={isEditVisaDialogOpen} onOpenChange={setIsEditVisaDialogOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Update Visa Status & Details</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleUpdateVisa} className="space-y-3 text-xs">
            <div className="space-y-1">
              <Label>Country</Label>
              <Input required placeholder="United States" value={editVisaCountry} onChange={(e) => setEditVisaCountry(e.target.value)} />
            </div>
            <div className="space-y-1">
              <Label>Visa Type</Label>
              <select
                className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-sm transition-colors text-foreground"
                value={editVisaType}
                onChange={(e) => setEditVisaType(e.target.value)}
              >
                <option value="BUSINESS">Business</option>
                <option value="TOURIST">Tourist</option>
                <option value="WORK">Work</option>
              </select>
            </div>
            <div className="space-y-1">
              <Label>Status</Label>
              <select
                className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-sm transition-colors text-foreground"
                value={editVisaStatus}
                onChange={(e) => setEditVisaStatus(e.target.value)}
              >
                <option value="PENDING">Pending</option>
                <option value="NOT_REQUIRED">Not Required</option>
                <option value="APPLIED">Applied</option>
                <option value="GRANTED">Granted</option>
                <option value="REJECTED">Rejected</option>
              </select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label>Application Date</Label>
                <Input
                  type="date"
                  value={editVisaApplicationDate}
                  onChange={(e) => setEditVisaApplicationDate(e.target.value)}
                />
              </div>
              <div className="space-y-1">
                <Label>Submitted Date</Label>
                <Input
                  type="date"
                  value={editVisaSubmittedDate}
                  onChange={(e) => setEditVisaSubmittedDate(e.target.value)}
                />
              </div>
            </div>
            <div className="space-y-1">
              <Label>Additional Notes</Label>
              <textarea
                className="flex min-h-[60px] w-full rounded-md border border-input bg-transparent px-3 py-2 text-sm shadow-sm text-foreground"
                placeholder="Embassy appointments, photo reqs..."
                value={editVisaNotes}
                onChange={(e) => setEditVisaNotes(e.target.value)}
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" onClick={() => setIsEditVisaDialogOpen(false)}>
                Cancel
              </Button>
              <Button type="submit">Save Changes</Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Book Leg Reference Dialog */}
      <Dialog open={isBookDialogOpen} onOpenChange={setIsBookDialogOpen}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Confirm Booking Reference</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleBookLeg} className="space-y-3 text-xs">
            <p className="text-muted-foreground text-xs">
              Provide the confirmed ticket reference / confirmation ID. Note that it must match the pre-configured booking reference of the itinerary leg.
            </p>
            <div className="space-y-1">
              <Label>Booking Reference</Label>
              <Input
                required
                placeholder="e.g. BKREF123"
                value={bookingRefInput}
                onChange={(e) => setBookingRefInput(e.target.value)}
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" onClick={() => setIsBookDialogOpen(false)}>
                Cancel
              </Button>
              <Button type="submit">Confirm Booked</Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Edit Trip Details Dialog */}
      <Dialog open={isEditDialogOpen} onOpenChange={setIsEditDialogOpen}>
         <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Edit Trip Request</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleUpdateTrip} className="space-y-4 text-xs">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1">
                <Label htmlFor="editDestinationSelect">Destination</Label>
                <select
                  id="editDestinationSelect"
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
              </div>

              <div className="space-y-1">
                <Label htmlFor="editTravelType">Travel Type</Label>
                <select
                  id="editTravelType"
                  className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-sm transition-colors text-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                  value={editTravelType}
                  onChange={(e) => setEditTravelType(e.target.value)}
                >
                  <option value="DOMESTIC">Domestic</option>
                  <option value="INTERNATIONAL">International</option>
                </select>
              </div>
            </div>

            {selectedDest === "OTHER" && (
              <div className="space-y-1">
                <Label htmlFor="editDestinationManual">Enter Destination Name</Label>
                <Input
                  id="editDestinationManual"
                  placeholder="e.g. Pondicherry"
                  required
                  value={manualDest}
                  onChange={(e) => handleManualDestChange(e.target.value)}
                />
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
                  const currentGrade = user?.gradeId || getGradeIdByRole(user?.role);
                  const currentPolicy = policies?.find(
                    (p) =>
                      p.gradeId === currentGrade &&
                      p.travelType?.toUpperCase() === editTravelType?.toUpperCase() &&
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
              <Label htmlFor="editPurpose">Purpose of Travel</Label>
              <Input
                id="editPurpose"
                required
                value={editPurpose}
                onChange={(e) => setEditPurpose(e.target.value)}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1">
                <Label htmlFor="editDepartureDate">Departure Date</Label>
                <Input
                  id="editDepartureDate"
                  type="date"
                  required
                  value={editDepartureDate}
                  onChange={(e) => setEditDepartureDate(e.target.value)}
                />
              </div>

              <div className="space-y-1">
                <Label htmlFor="editReturnDate">Return Date</Label>
                <Input
                  id="editReturnDate"
                  type="date"
                  required
                  value={editReturnDate}
                  onChange={(e) => setEditReturnDate(e.target.value)}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1">
                <Label htmlFor="editEstimatedCost">Estimated Cost (USD)</Label>
                <Input
                  id="editEstimatedCost"
                  type="number"
                  required
                  value={editEstimatedCost}
                  onChange={(e) => setEditEstimatedCost(Number(e.target.value))}
                />
              </div>

              <div className="space-y-1">
                <Label htmlFor="editApproverUsername">Approver Manager</Label>
                <Input
                  id="editApproverUsername"
                  placeholder="e.g. manager username"
                  required
                  value={editApproverUsername}
                  onChange={(e) => setEditApproverUsername(e.target.value)}
                />
              </div>
            </div>

            <div className="space-y-1">
              <Label htmlFor="editComments">Additional Comments</Label>
              <textarea
                id="editComments"
                className="flex min-h-[60px] w-full rounded-md border border-input bg-transparent px-3 py-2 text-sm shadow-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring text-foreground"
                value={editComments}
                onChange={(e) => setEditComments(e.target.value)}
              />
            </div>

            {editTravelType === "INTERNATIONAL" && (
              <div className="space-y-1 text-xs">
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
                    className="gap-1.5 h-8 text-xs w-full justify-center border-dashed text-foreground"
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

            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" onClick={() => setIsEditDialogOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={updateTripMutation.isPending}>
                {updateTripMutation.isPending ? "Saving..." : "Save Changes"}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default TripDetails;
