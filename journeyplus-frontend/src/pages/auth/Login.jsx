 import React, { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { useAuth } from "../../lib/auth-context";
import { useToast } from "../../components/ui/toast";
import { Button } from "../../components/ui/button";
import { Input } from "../../components/ui/input";
import { Label } from "../../components/ui/label";
import { Plane, Eye, EyeOff, MapPin, Shield, Coins } from "lucide-react";
import { getErrorMessage } from "../../lib/utils";

const loginSchema = z.object({
  username: z.string().min(1, "Username is required"),
  password: z.string().min(1, "Password is required"),
});

export const Login = () => {
  const { login } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm({ resolver: zodResolver(loginSchema) });

  const onSubmit = async (data) => {
    setIsSubmitting(true);
    try {
      await login(data.username, data.password);
      toast("Successfully logged in", "success", "Welcome");
      navigate("/");
    } catch (e) {
      const errMsg = getErrorMessage(e, "Invalid username or password");
      toast(errMsg, "error", "Login Failed");
    } finally {
      setIsSubmitting(false);
    }
  };

  const features = [
    { icon: Plane, text: "Smart trip request & approval workflows" },
    { icon: Coins, text: "Cash advance disbursement & settlement" },
    { icon: Shield, text: "Policy-compliant expense reimbursement" },
  ];

  return (
    <div className="flex min-h-screen bg-background">
      {/* ── Left branding panel ────────────────────────── */}
      <div className="hidden lg:flex lg:w-[46%] relative overflow-hidden flex-col justify-between p-12 text-white"
        style={{ background: "linear-gradient(145deg, #004fc4 0%, #0062e6 45%, #1a3a8f 100%)" }}>

        {/* Background decor */}
        <div className="absolute inset-0 overflow-hidden pointer-events-none">
          <div className="absolute -top-20 -right-20 h-80 w-80 rounded-full bg-white/5 blur-3xl" />
          <div className="absolute bottom-0 -left-10 h-64 w-64 rounded-full bg-[hsl(25,100%,56%)]/15 blur-3xl" />
          <div className="absolute top-1/2 right-10 h-48 w-48 rounded-full bg-white/3 blur-2xl" />
          {/* Grid dots */}
          <div className="absolute inset-0 opacity-[0.04]"
            style={{ backgroundImage: "radial-gradient(circle, white 1px, transparent 1px)", backgroundSize: "32px 32px" }} />
        </div>

        {/* Logo */}
        <div className="relative z-10 flex items-center gap-3">
          <div className="h-10 w-10 rounded-xl bg-white/15 backdrop-blur border border-white/20 flex items-center justify-center shadow-lg">
            <Plane className="h-5 w-5 text-white rotate-45" />
          </div>
          <div>
            <span className="text-xl font-bold tracking-tight" style={{ fontFamily: "Poppins, sans-serif" }}>
              Journey<span className="text-orange-300">Plus</span>
            </span>
            <p className="text-[10px] text-white/50 uppercase tracking-widest font-medium">Travel Management</p>
          </div>
        </div>

        {/* Hero copy */}
        <div className="relative z-10 space-y-6">
          <div className="space-y-3">
            <h1 className="text-4xl font-extrabold leading-tight" style={{ fontFamily: "Poppins, sans-serif" }}>
              Business Travel,
              <br />
              <span className="text-orange-300">Simplified.</span>
            </h1>
            <p className="text-sm text-white/65 leading-relaxed max-w-sm">
              End-to-end corporate travel management — from trip requests to reimbursements, all in one place.
            </p>
          </div>

          <div className="space-y-3">
            {features.map(({ icon: Icon, text }) => (
              <div key={text} className="flex items-center gap-3">
                <div className="h-8 w-8 rounded-lg bg-white/10 flex items-center justify-center shrink-0">
                  <Icon className="h-4 w-4 text-orange-300" />
                </div>
                <span className="text-sm text-white/80 font-medium">{text}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Bottom city tag */}
        <div className="relative z-10 flex items-center gap-2 text-white/40 text-xs">
          <MapPin className="h-3 w-3" />
          <span>Trusted by enterprise travel teams</span>
        </div>
      </div>

      {/* ── Right form panel ───────────────────────────── */}
      <div className="flex-1 flex items-center justify-center p-6 bg-muted/20 dark:bg-background">
        <div className="w-full max-w-[400px] space-y-6">

          {/* Mobile logo */}
          <div className="flex items-center gap-2 lg:hidden">
            <div className="h-8 w-8 rounded-lg bg-primary flex items-center justify-center">
              <Plane className="h-4 w-4 text-white rotate-45" />
            </div>
            <span className="text-lg font-bold" style={{ fontFamily: "Poppins, sans-serif" }}>
              Journey<span className="text-primary">Plus</span>
            </span>
          </div>

          {/* Card */}
          <div className="bg-card border border-border rounded-2xl p-8 shadow-lg shadow-black/5 dark:shadow-black/30">
            <div className="mb-6">
              <h1 className="text-2xl font-bold text-foreground">Welcome back 👋</h1>
              <p className="text-sm text-muted-foreground mt-1">Sign in to your JourneyPlus account</p>
            </div>

            <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="username" className="text-[13px] font-semibold">Username</Label>
                <Input
                  id="username"
                  placeholder="e.g. admin1"
                  disabled={isSubmitting}
                  className="h-10 rounded-lg border-border/80 focus:border-primary"
                  {...register("username")}
                />
                {errors.username && (
                  <p className="text-xs text-destructive">{errors.username.message}</p>
                )}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="password" className="text-[13px] font-semibold">Password</Label>
                <div className="relative">
                  <Input
                    id="password"
                    type={showPassword ? "text" : "password"}
                    placeholder="••••••••"
                    disabled={isSubmitting}
                    className="h-10 rounded-lg border-border/80 focus:border-primary pr-10"
                    {...register("password")}
                  />
                  <button
                    type="button"
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
                    onClick={() => setShowPassword(!showPassword)}
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
                {errors.password && (
                  <p className="text-xs text-destructive">{errors.password.message}</p>
                )}
              </div>

              <Button
                type="submit"
                size="lg"
                className="w-full mt-2 font-bold tracking-wide"
                disabled={isSubmitting}
              >
                {isSubmitting ? (
                  <span className="flex items-center gap-2">
                    <span className="h-4 w-4 rounded-full border-2 border-current border-t-transparent animate-spin" />
                    Signing in...
                  </span>
                ) : "Sign In"}
              </Button>
            </form>

            <div className="mt-5 text-center text-xs text-muted-foreground">
              Don't have an account?{" "}
              <Link to="/register" className="font-semibold text-primary hover:underline">
                Register here
              </Link>
            </div>
          </div>

          <p className="text-center text-[11px] text-muted-foreground">
            By signing in, you agree to the company's travel policy guidelines.
          </p>
        </div>
      </div>
    </div>
  );
};

export default Login;
