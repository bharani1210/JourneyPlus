import React, { useState, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { registerUser, getPublicGrades } from "../../api/auth";
import { useToast } from "../../components/ui/toast";
import { Button } from "../../components/ui/button";
import { Input } from "../../components/ui/input";
import { Label } from "../../components/ui/label";
import { Shield, Award } from "lucide-react";
import { getErrorMessage } from "../../lib/utils";

const PASSWORD_REGEX = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&#])[A-Za-z\d@$!%*?&#]{8,}$/;

const registerSchema = z.object({
  username: z
    .string()
    .min(3, "Username must be at least 3 characters")
    .max(20, "Username must not exceed 20 characters")
    .regex(/^[A-Za-z]+$/, "Username must contain only letters (no numbers or symbols)"),
  email: z.string().email("Invalid email address"),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters")
    .regex(
      PASSWORD_REGEX,
      "Must contain uppercase, lowercase, number & special character (@$!%*?&#)"
    ),
  name: z
    .string()
    .min(1, "Full Name is required")
    .max(20, "Full Name must not exceed 20 characters")
    .regex(/^[A-Za-z ]+$/, "Full Name must contain only letters (no numbers or symbols)"),
  phone: z.string().regex(/^\d{10}$/, "Phone number must be exactly 10 digits"),
  role: z.enum(["EMPLOYEE", "TRAVEL_DESK", "APPROVING_MANAGER", "FINANCE", "COMPLIANCE", "ADMIN"]),
  departmentId: z.string().min(1, "Department is required"),
  gradeId: z.string().optional(),
});

export const Register = () => {
  const { toast } = useToast();
  const navigate = useNavigate();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [successInfo, setSuccessInfo] = useState(null);
  const [grades, setGrades] = useState([]);
  const [gradesLoading, setGradesLoading] = useState(false);

  const {
    register,
    handleSubmit,
    watch,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      role: "EMPLOYEE",
      departmentId: "DEPT-GEN",
      gradeId: "",
    },
  });

  const selectedRole = watch("role");

  // Load grades from the backend when the component mounts (public endpoint)
  useEffect(() => {
    setGradesLoading(true);
    getPublicGrades()
      .then((data) => {
        // Only show Active grades in the selection
        setGrades((data || []).filter((g) => g.status === "Active"));
      })
      .catch(() => {
        // Silently handle — grades may not be loaded if backend is down
        setGrades([]);
      })
      .finally(() => setGradesLoading(false));
  }, []);

  const onSubmit = async (data) => {
    setIsSubmitting(true);
    try {
      // For non-employee roles, the gradeId is assigned server-side; omit it from the payload
      const payload = { ...data };
      if (data.role !== "EMPLOYEE") {
        delete payload.gradeId;
      }
      await registerUser(payload);
      setSuccessInfo({ submitted: true });
      toast("Registration submitted for admin approval.", "success", "Registration Complete");
    } catch (e) {
      console.error(e);
      const errMsg = getErrorMessage(e, "Registration failed. Try again.");
      toast(errMsg, "error", "Error");
    } finally {
      setIsSubmitting(false);
    }
  };

  if (successInfo?.submitted) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-muted/30 p-4">
        <div className="w-full max-w-md rounded-lg border border-border bg-card p-8 shadow-lg text-center space-y-4">
          <div className="mx-auto h-14 w-14 rounded-full bg-amber-100 dark:bg-amber-900/30 flex items-center justify-center text-amber-600 dark:text-amber-400 text-2xl font-bold">
            ⏳
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">Registration Submitted!</h1>
          <p className="text-sm text-muted-foreground leading-relaxed">
            Your account is <strong>pending admin approval</strong>. An administrator will review your registration and activate your account. You will be able to sign in once your account has been approved.
          </p>
          <div className="p-3 bg-amber-50 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-800 rounded-lg text-xs text-amber-800 dark:text-amber-300">
            Please contact your administrator if approval is taking too long.
          </div>
          <Button onClick={() => navigate("/login")} className="w-full">
            Back to Login
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen bg-background">
      {/* Left panel - split view branding */}
      <div className="hidden lg:flex lg:w-1/2 bg-gradient-to-tr from-indigo-950 via-slate-900 to-slate-950 p-12 text-white flex-col justify-between relative overflow-hidden border-r">
        {/* Glow overlay */}
        <div className="absolute top-0 right-0 w-[500px] h-[500px] bg-primary/10 rounded-full blur-[120px] -z-0" />
        
        <div className="relative z-10 flex items-center gap-2">
          <div className="h-9 w-9 rounded-full bg-primary/10 flex items-center justify-center text-primary backdrop-blur-md border border-primary/20">
            <Shield className="h-5 w-5" />
          </div>
          <span className="text-lg font-bold tracking-tight bg-gradient-to-r from-primary to-indigo-400 bg-clip-text text-transparent">JourneyPlus</span>
        </div>

        <div className="relative z-10 my-auto max-w-lg space-y-6">
          <h1 className="text-3xl font-extrabold tracking-tight leading-tight">
            "Travel Smarter, Work Better"
          </h1>
          <p className="text-sm text-indigo-200/70">
            Secure, end-to-end corporate workflow automation for employee entitlements, approvals, and dynamic reporting.
          </p>

          {/* Grade info panel */}
          <div className="mt-4 rounded-lg border border-indigo-800/50 bg-indigo-900/30 p-4 space-y-2">
            <div className="flex items-center gap-2 text-indigo-300 text-xs font-semibold uppercase tracking-wide">
              <Award className="h-3.5 w-3.5" />
              Grade-Based Policies
            </div>
            <p className="text-xs text-indigo-200/60">
              Each employee grade maps to a specific travel policy — controlling flight class, hotel category, per diem rates, and maximum trip budgets. Choose your grade during registration.
            </p>
          </div>
        </div>
      </div>

      {/* Right panel - Form container */}
      <div className="w-full lg:w-1/2 flex items-center justify-center p-4 sm:p-8 bg-muted/10">
        <div className="w-full max-w-lg rounded-lg border border-border bg-card p-8 shadow-sm">
          {/* Header */}
          <div className="flex flex-col items-center gap-2 text-center mb-6">
            <div className="h-10 w-10 rounded-full bg-primary/10 flex items-center justify-center text-primary lg:hidden font-semibold">
              <Shield className="h-5 w-5" />
            </div>
            <h1 className="text-2xl font-bold tracking-tight text-foreground">Create your account</h1>
            <p className="text-xs text-muted-foreground">
              Sign up for the JourneyPlus Corporate Expense System
            </p>
          </div>

          {/* Form */}
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1">
                <Label htmlFor="username">Username</Label>
                <Input id="username" placeholder="e.g. jdoe" maxLength={20} {...register("username")} />
                {errors.username && <p className="text-xs text-destructive">{errors.username.message}</p>}
              </div>

              <div className="space-y-1">
                <Label htmlFor="name">Full Name</Label>
                <Input id="name" placeholder="John Doe" maxLength={20} {...register("name")} />
                {errors.name && <p className="text-xs text-destructive">{errors.name.message}</p>}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1">
                <Label htmlFor="email">Email</Label>
                <Input id="email" type="email" placeholder="john@example.com" {...register("email")} />
                {errors.email && <p className="text-xs text-destructive">{errors.email.message}</p>}
              </div>

              <div className="space-y-1">
                <Label htmlFor="phone">Phone</Label>
                <Input
                  id="phone"
                  placeholder="1234567890"
                  inputMode="numeric"
                  maxLength={10}
                  onInput={(e) => {
                    e.target.value = e.target.value.replace(/\D/g, "").slice(0, 10);
                  }}
                  {...register("phone")}
                />
                {errors.phone && <p className="text-xs text-destructive">{errors.phone.message}</p>}
              </div>
            </div>

            <div className="space-y-1">
              <Label htmlFor="password">Password</Label>
              <Input id="password" type="password" placeholder="e.g. MyPass@123" {...register("password")} />
              {errors.password ? (
                <p className="text-xs text-destructive">{errors.password.message}</p>
              ) : (
                <p className="text-xs text-muted-foreground">
                  Min 8 chars · uppercase · lowercase · number · special char (@$!%*?&#)
                </p>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1">
                <Label htmlFor="role">Role</Label>
                <select
                  id="role"
                  className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring text-foreground"
                  {...register("role")}
                >
                  <option value="EMPLOYEE">Employee</option>
                  <option value="TRAVEL_DESK">Travel Desk</option>
                  <option value="APPROVING_MANAGER">Manager</option>
                  <option value="FINANCE">Finance</option>
                  <option value="COMPLIANCE">Compliance</option>
                </select>
                {errors.role && <p className="text-xs text-destructive">{errors.role.message}</p>}
              </div>

              <div className="space-y-1">
                <Label htmlFor="departmentId">Department</Label>
                <select
                  id="departmentId"
                  className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring text-foreground"
                  {...register("departmentId")}
                >
                  <option value="DEPT-GEN">General</option>
                  <option value="DEPT-IT">IT Services</option>
                  <option value="DEPT-HR">Human Resources</option>
                  <option value="DEPT-FIN">Finance &amp; Accounting</option>
                </select>
                {errors.departmentId && <p className="text-xs text-destructive">{errors.departmentId.message}</p>}
              </div>
            </div>

            {/* Grade dropdown — only shown for EMPLOYEE role */}
            {selectedRole === "EMPLOYEE" && (
              <div className="space-y-1">
                <Label htmlFor="gradeId" className="flex items-center gap-1.5">
                  <Award className="h-3.5 w-3.5 text-muted-foreground" />
                  Employee Grade Band
                </Label>
                <select
                  id="gradeId"
                  className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring text-foreground"
                  {...register("gradeId")}
                >
                  <option value="">
                    {gradesLoading ? "Loading grades…" : "— Select your grade —"}
                  </option>
                  {grades.map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.gradeName} ({g.id}){g.description ? ` — ${g.description}` : ""}
                    </option>
                  ))}
                </select>
                <p className="text-xs text-muted-foreground">
                  Your grade determines travel entitlements (flight class, hotel tier, per diem). If unsure, leave blank to use the default.
                </p>
                {errors.gradeId && <p className="text-xs text-destructive">{errors.gradeId.message}</p>}
              </div>
            )}

            <Button type="submit" className="w-full mt-4" disabled={isSubmitting}>
              {isSubmitting ? "Creating account..." : "Register"}
            </Button>
          </form>

          {/* Footer */}
          <div className="mt-6 text-center text-xs text-muted-foreground">
            Already have an account?{" "}
            <Link to="/login" className="font-semibold text-primary hover:underline">
              Sign in here
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Register;
