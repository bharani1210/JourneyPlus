import React, { useState, useEffect } from "react";
import { Link, useNavigate, useLocation } from "react-router-dom";
import { useAuth } from "../lib/auth-context";
import { NotificationBell } from "./NotificationBell";
import {
  LayoutDashboard,
  Plane,
  Coins,
  Receipt,
  ShieldCheck,
  BarChart3,
  Settings,
  LogOut,
  ChevronLeft,
  ChevronRight,
  Sun,
  Moon,
  Users,
  Compass,
  FileText,
  History,
  MapPin,
} from "lucide-react";
import { Button } from "./ui/button";

export const AppShell = ({ children }) => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [collapsed, setCollapsed] = useState(false);
  const [darkMode, setDarkMode] = useState(() => {
    return document.documentElement.classList.contains("light");
  });
  const [approvalsExpanded, setApprovalsExpanded] = useState(
    location.pathname.startsWith("/approvals") || location.pathname.startsWith("/manager")
  );
  const [profileDropdownOpen, setProfileDropdownOpen] = useState(false);
  const [profileModalOpen, setProfileModalOpen] = useState(false);

  useEffect(() => {
    if (location.pathname.startsWith("/approvals") || location.pathname.startsWith("/manager")) {
      setApprovalsExpanded(true);
    }
  }, [location.pathname]);

  const toggleDarkMode = () => {
    const nextDark = !darkMode;
    setDarkMode(nextDark);
    if (nextDark) {
      document.documentElement.classList.add("dark");
      localStorage.setItem("theme", "dark");
    } else {
      document.documentElement.classList.remove("dark");
      localStorage.setItem("theme", "light");
    }
  };

  const handleLogout = () => {
    logout();
    navigate("/login");
  };

  const getNavItems = () => {
    if (!user) return [];
    const common = [{ name: "Dashboard", path: "/", icon: LayoutDashboard }];

    switch (user.role) {
      case "EMPLOYEE":
        return [
          ...common,
          { name: "My Trips", path: "/trips", icon: Plane },
          { name: "My Advances", path: "/advances", icon: Coins },
          { name: "Expense Claims", path: "/expenses", icon: Receipt },
          { name: "Notifications", path: "/notifications", icon: BellIcon },
        ];
      case "TRAVEL_DESK":
        return [
          ...common,
          { name: "Trips & Bookings", path: "/trips", icon: Plane },
        ];
      case "APPROVING_MANAGER":
        return [
          ...common,
          {
            name: "Approvals",
            path: "/approvals",
            icon: ShieldCheck,
            children: [
              { name: "Travel Policies", path: "/manager/policies" },
              { name: "City Tiers", path: "/manager/city-tiers" },
            ],
          },
        ];
      case "FINANCE":
        return [
          ...common,
          { name: "Advances Queue", path: "/finance/advances", icon: Coins },
          { name: "Expenses Queue", path: "/finance/expenses", icon: Receipt },
          { name: "Analytics", path: "/analytics", icon: BarChart3 },
        ];
      case "COMPLIANCE":
        return [
          ...common,
          { name: "Exceptions", path: "/compliance/exceptions", icon: ShieldCheck },
          { name: "Claims Auditing", path: "/compliance/auditing", icon: FileText },
          { name: "System Analytics", path: "/analytics", icon: BarChart3 },
        ];
      case "ADMIN":
        return [
          ...common,
          { name: "Users & Delegation", path: "/admin/users", icon: Users },
          { name: "Grade Grid", path: "/admin/grades", icon: Settings },
          { name: "City Tiers", path: "/admin/city-tiers", icon: Compass },
          { name: "Travel Policies", path: "/admin/policies", icon: FileText },
          { name: "Audit Trail", path: "/admin/audit", icon: History },
        ];
      default:
        return common;
    }
  };

  const navItems = getNavItems();

  const getRoleBadge = (role) => {
    const map = {
      EMPLOYEE: { label: "Employee", color: "bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-300" },
      APPROVING_MANAGER: { label: "Manager", color: "bg-purple-100 text-purple-700 dark:bg-purple-900/40 dark:text-purple-300" },
      FINANCE: { label: "Finance", color: "bg-green-100 text-green-700 dark:bg-green-900/40 dark:text-green-300" },
      COMPLIANCE: { label: "Compliance", color: "bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300" },
      ADMIN: { label: "Admin", color: "bg-rose-100 text-rose-700 dark:bg-rose-900/40 dark:text-rose-300" },
      TRAVEL_DESK: { label: "Travel Desk", color: "bg-cyan-100 text-cyan-700 dark:bg-cyan-900/40 dark:text-cyan-300" },
    };
    return map[role] || { label: role, color: "bg-muted text-muted-foreground" };
  };

  const badge = getRoleBadge(user?.role);

  return (
    <div className="flex h-screen w-screen overflow-hidden bg-background text-foreground">
      {/* ── Sidebar ────────────────────────────────────── */}
      <aside
        className={`flex flex-col border-r border-border bg-card transition-all duration-300 ease-in-out shadow-sm ${
          collapsed ? "w-[64px]" : "w-[240px]"
        }`}
        style={{ minWidth: collapsed ? 64 : 240 }}
      >
        {/* Logo */}
        <div
          className={`flex h-[60px] items-center border-b border-border px-4 shrink-0 ${
            collapsed ? "justify-center" : "justify-between"
          }`}
        >
          {!collapsed && (
            <Link to="/" className="flex items-center gap-2 select-none">
              {/* Plane logo mark */}
              <div className="h-8 w-8 rounded-lg bg-primary flex items-center justify-center shadow-md shadow-primary/30">
                <Plane className="h-4 w-4 text-white rotate-45" />
              </div>
              <div className="flex flex-col leading-tight">
                <span className="text-[15px] font-bold tracking-tight text-foreground" style={{ fontFamily: "Poppins, sans-serif" }}>
                  Journey<span className="text-primary">Plus</span>
                </span>
                <span className="text-[9px] text-muted-foreground font-medium uppercase tracking-widest">
                  Travel Management
                </span>
              </div>
            </Link>
          )}
          {collapsed && (
            <div className="h-8 w-8 rounded-lg bg-primary flex items-center justify-center shadow-md shadow-primary/30">
              <Plane className="h-4 w-4 text-white rotate-45" />
            </div>
          )}
          <button
            onClick={() => setCollapsed(!collapsed)}
            className={`h-7 w-7 rounded-md flex items-center justify-center text-muted-foreground hover:bg-muted hover:text-foreground transition-colors ${
              collapsed ? "hidden" : "ml-auto"
            }`}
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
        </div>

        {/* Expand toggle when collapsed */}
        {collapsed && (
          <button
            onClick={() => setCollapsed(false)}
            className="mx-auto mt-3 h-7 w-7 rounded-md flex items-center justify-center text-muted-foreground hover:bg-muted hover:text-foreground transition-colors"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        )}

        {/* User mini-profile (expanded only) */}
        {!collapsed && (
          <div className="mx-3 mt-4 mb-2 p-3 rounded-xl bg-primary/5 border border-primary/10 flex items-center gap-3">
            <div className="h-9 w-9 rounded-full bg-primary/15 border-2 border-primary/30 flex items-center justify-center text-sm font-bold text-primary shrink-0">
              {user?.name ? user.name.substring(0, 2).toUpperCase() : "U"}
            </div>
            <div className="min-w-0">
              <p className="text-[12px] font-semibold text-foreground truncate leading-tight">{user?.name}</p>
              <span className={`inline-block mt-0.5 text-[9px] font-bold uppercase tracking-wide px-1.5 py-0.5 rounded-full ${badge.color}`}>
                {badge.label}
              </span>
            </div>
          </div>
        )}

        {/* Navigation */}
        <nav className={`flex-1 overflow-y-auto py-2 px-2 space-y-0.5`}>
          {navItems.map((item) => {
            const Icon = item.icon;
            const hasChildren = !!item.children;
            const isActive = location.pathname === item.path;
            const isChildActive = item.children?.some((c) => location.pathname === c.path);

            if (hasChildren) {
              const isOpen = approvalsExpanded;
              return (
                <div key={item.name}>
                  <button
                    onClick={() => {
                      if (!collapsed) setApprovalsExpanded(!approvalsExpanded);
                      navigate(item.path);
                    }}
                    className={`w-full flex items-center ${collapsed ? "justify-center" : "justify-between"} gap-3 px-3 py-2.5 rounded-xl text-[13px] font-medium transition-all duration-150 ${
                      isActive || isChildActive
                        ? "bg-primary text-primary-foreground shadow-sm shadow-primary/20"
                        : "text-muted-foreground hover:bg-muted hover:text-foreground"
                    }`}
                    title={collapsed ? item.name : undefined}
                  >
                    <div className="flex items-center gap-3">
                      <Icon className="h-4 w-4 shrink-0" />
                      {!collapsed && <span>{item.name}</span>}
                    </div>
                    {!collapsed && (
                      <span className="text-[10px] opacity-60">
                        {isOpen ? "▾" : "▸"}
                      </span>
                    )}
                  </button>

                  {isOpen && !collapsed && (
                    <div className="pl-3 mt-0.5 mb-1 border-l-2 border-primary/20 ml-5 space-y-0.5">
                      {item.children?.map((sub) => {
                        const isSubActive = location.pathname === sub.path;
                        return (
                          <Link
                            key={sub.name}
                            to={sub.path}
                            className={`flex items-center px-3 py-2 rounded-lg text-[12px] font-medium transition-colors ${
                              isSubActive
                                ? "bg-primary/10 text-primary font-semibold"
                                : "text-muted-foreground hover:bg-muted hover:text-foreground"
                            }`}
                          >
                            <span className={`h-1 w-1 rounded-full mr-2 ${isSubActive ? "bg-primary" : "bg-muted-foreground"}`} />
                            {sub.name}
                          </Link>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            }

            return (
              <Link
                key={item.name}
                to={item.path}
                title={collapsed ? item.name : undefined}
                className={`flex items-center ${collapsed ? "justify-center" : ""} gap-3 px-3 py-2.5 rounded-xl text-[13px] font-medium transition-all duration-150 ${
                  isActive
                    ? "bg-primary text-primary-foreground shadow-sm shadow-primary/20"
                    : "text-muted-foreground hover:bg-muted hover:text-foreground"
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                {!collapsed && <span>{item.name}</span>}
              </Link>
            );
          })}
        </nav>

        {/* Bottom controls */}
        <div className={`p-2 border-t border-border space-y-0.5 shrink-0`}>
          <button
            onClick={toggleDarkMode}
            title={darkMode ? "Switch to Light" : "Switch to Dark"}
            className={`w-full flex items-center ${collapsed ? "justify-center" : "gap-3"} px-3 py-2.5 rounded-xl text-[13px] font-medium text-muted-foreground hover:bg-muted hover:text-foreground transition-colors`}
          >
            {darkMode
              ? <Sun className="h-4 w-4 shrink-0" />
              : <Moon className="h-4 w-4 shrink-0" />}
            {!collapsed && <span>{darkMode ? "Light Mode" : "Dark Mode"}</span>}
          </button>

          <button
            onClick={handleLogout}
            title="Sign Out"
            className={`w-full flex items-center ${collapsed ? "justify-center" : "gap-3"} px-3 py-2.5 rounded-xl text-[13px] font-medium text-destructive hover:bg-destructive/10 transition-colors`}
          >
            <LogOut className="h-4 w-4 shrink-0" />
            {!collapsed && <span>Sign Out</span>}
          </button>
        </div>
      </aside>

      {/* ── Main Content ───────────────────────────────── */}
      <div className="flex-1 flex flex-col overflow-hidden">
        {/* Top Header */}
        <header className="h-[60px] border-b border-border bg-card/95 backdrop-blur-sm flex items-center justify-between px-6 shrink-0 shadow-sm z-20">
          {/* Breadcrumb */}
          <div className="flex items-center gap-2">
            <MapPin className="h-3.5 w-3.5 text-primary" />
            <span className="text-[12px] font-medium text-muted-foreground">
              JourneyPlus
            </span>
            <span className="text-[12px] text-border mx-1">/</span>
            <span className="text-[12px] font-semibold text-foreground capitalize">
              {location.pathname === "/" ? "Dashboard" : location.pathname.split("/").filter(Boolean).join(" › ")}
            </span>
          </div>

          {/* Right controls */}
          <div className="flex items-center gap-3">
            <NotificationBell />
            <div className="h-5 w-px bg-border" />

            {/* Profile dropdown */}
            <div className="relative">
              <button
                onClick={() => setProfileDropdownOpen(!profileDropdownOpen)}
                className="flex items-center gap-2.5 px-2 py-1.5 rounded-xl hover:bg-muted/60 transition-colors cursor-pointer focus:outline-none"
              >
                <div className="hidden sm:flex flex-col text-right">
                  <span className="text-[13px] font-semibold leading-tight">{user?.name}</span>
                  <span className={`text-[9px] font-bold uppercase tracking-wide px-1.5 py-0.5 rounded-full mt-0.5 inline-block ${badge.color}`}>
                    {badge.label}
                  </span>
                </div>
                <div className="h-8 w-8 rounded-full bg-primary/10 border-2 border-primary/30 flex items-center justify-center text-xs font-bold text-primary">
                  {user?.name ? user.name.substring(0, 2).toUpperCase() : "U"}
                </div>
              </button>

              {profileDropdownOpen && (
                <>
                  <div className="fixed inset-0 z-30" onClick={() => setProfileDropdownOpen(false)} />
                  <div className="absolute right-0 top-full mt-2 w-56 rounded-xl border border-border bg-card shadow-xl shadow-black/10 py-1.5 z-40 overflow-hidden">
                    {/* Profile info */}
                    <div className="px-4 py-3 border-b border-border bg-primary/3">
                      <p className="font-semibold text-[13px] text-foreground truncate">{user?.name}</p>
                      <p className="text-[11px] text-muted-foreground truncate">{user?.email}</p>
                      {user?.grade && (
                        <span className="mt-1.5 inline-block text-[9px] font-bold px-2 py-0.5 bg-primary/10 text-primary rounded-full uppercase tracking-wide">
                          {user.grade.gradeName} ({user.grade.id})
                        </span>
                      )}
                    </div>

                    <button
                      onClick={() => { setProfileModalOpen(true); setProfileDropdownOpen(false); }}
                      className="w-full text-left px-4 py-2.5 text-[12px] text-foreground hover:bg-muted font-medium flex items-center gap-2.5 transition-colors"
                    >
                      <Settings className="h-3.5 w-3.5 text-muted-foreground" />
                      Profile &amp; Settings
                    </button>

                    <div className="border-t border-border my-1" />

                    <button
                      onClick={() => { setProfileDropdownOpen(false); handleLogout(); }}
                      className="w-full text-left px-4 py-2.5 text-[12px] text-destructive hover:bg-destructive/8 font-semibold flex items-center gap-2.5 transition-colors"
                    >
                      <LogOut className="h-3.5 w-3.5" />
                      Sign Out
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>
        </header>

        {/* Main Scrollable Body */}
        <main className="flex-1 overflow-y-auto bg-background">
          <div className="max-w-6xl mx-auto p-6 space-y-6 page-enter">
            {children}
          </div>
        </main>
      </div>

      {/* ── Profile Modal ──────────────────────────────── */}
      {profileModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
          <div className="w-full max-w-sm rounded-2xl border border-border bg-card shadow-2xl overflow-hidden">
            {/* Modal header gradient */}
            <div className="h-20 bg-gradient-to-br from-primary via-primary/80 to-[hsl(25,100%,56%)] relative">
              <div className="absolute -bottom-8 left-1/2 -translate-x-1/2">
                <div className="h-16 w-16 rounded-full border-4 border-card bg-primary/10 flex items-center justify-center text-xl font-bold text-primary shadow-lg">
                  {user?.name ? user.name.substring(0, 2).toUpperCase() : "U"}
                </div>
              </div>
            </div>

            <div className="pt-12 px-6 pb-6 space-y-4">
              <div className="text-center space-y-1">
                <h2 className="text-lg font-bold text-foreground">{user?.name}</h2>
                <span className={`inline-flex items-center rounded-full px-3 py-0.5 text-[10px] font-bold uppercase tracking-wider ${badge.color}`}>
                  {badge.label}
                </span>
              </div>

              <div className="border border-border rounded-xl divide-y divide-border text-[12px]">
                {[
                  { label: "Username", value: user?.username },
                  { label: "Email", value: user?.email },
                  { label: "Phone", value: user?.phone || "Not provided" },
                  user?.grade && { label: "Grade", value: `${user.grade.gradeName} (${user.grade.id})` },
                  user?.departmentId && {
                    label: "Department",
                    value: {
                      "DEPT-GEN": "General",
                      "DEPT-IT": "IT Services",
                      "DEPT-HR": "Human Resources",
                      "DEPT-FIN": "Finance & Accounting",
                    }[user.departmentId] || user.departmentId,
                  },
                ].filter(Boolean).map(({ label, value }) => (
                  <div key={label} className="flex justify-between px-4 py-2.5">
                    <span className="text-muted-foreground font-medium">{label}</span>
                    <span className="font-semibold text-foreground text-right max-w-[60%] truncate">{value}</span>
                  </div>
                ))}
              </div>

              <Button onClick={() => setProfileModalOpen(false)} className="w-full" size="lg">
                Close
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

// Bell icon component
const BellIcon = (props) => (
  <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24"
    fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" {...props}>
    <path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9" />
    <path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" />
  </svg>
);

export default AppShell;
