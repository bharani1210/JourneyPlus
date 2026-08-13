import React, { useState } from "react";
import {
  useApproveUser,
  useRejectUser,
  useGrades,
} from "../../hooks";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import * as adminApi from "../../api/admin";
import { useToast } from "../../components/ui/toast";
import { Button } from "../../components/ui/button";
import { Input } from "../../components/ui/input";
import { Label } from "../../components/ui/label";
import { DataTable } from "../../components/DataTable";
import { StatusBadge } from "../../components/StatusBadge";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "../../components/ui/tabs";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "../../components/ui/dialog";
import { Calendar, Pencil, X } from "lucide-react";
import { getErrorMessage } from "../../lib/utils";

export const Users = () => {
  const { toast } = useToast();
  const queryClient = useQueryClient();

  // Delegation state
  const [delegatorId, setDelegatorId] = useState("");
  const [delegateeId, setDelegateeId] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");

  // Edit user state
  const [editUser, setEditUser] = useState(null);
  const [editForm, setEditForm] = useState({});

  const approveMutation = useApproveUser();
  const rejectMutation = useRejectUser();
  const { data: grades } = useGrades(true);

  // Fetch all users
  const { data: users, isLoading: usersLoading } = useQuery({
    queryKey: ["admin", "users"],
    queryFn: () => adminApi.getUsers(),
  });

  const statusOf = (u) => (u.approvalStatus || "").toUpperCase();
  const pendingUsers = (users || []).filter((u) => statusOf(u) === "PENDING");
  const approvedUsers = (users || []).filter((u) => statusOf(u) === "APPROVED");
  const rejectedUsers = (users || []).filter((u) => statusOf(u) === "REJECTED");

  // Edit user mutation
  const editMutation = useMutation({
    mutationFn: ({ id, data }) => adminApi.updateUserProfile(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin", "users"] });
      toast("User updated successfully", "success", "Updated");
      setEditUser(null);
    },
    onError: (err) => {
      toast(getErrorMessage(err, "Failed to update user"), "error", "Error");
    },
  });

  const openEditModal = (u) => {
    setEditUser(u);
    setEditForm({
      name: u.name || "",
      email: u.email || "",
      phone: u.phone || "",
      departmentId: u.departmentId || "",
      role: u.role || "",
      gradeId: u.grade?.id || u.gradeId || "",
      status: u.status || "Active",
    });
  };

  const handleEditSave = () => {
    if (!editUser) return;
    editMutation.mutate({ id: editUser.id, data: editForm });
  };

  // Delegation mutation
  const delegateMutation = useMutation({
    mutationFn: adminApi.setupDelegation,
    onSuccess: () => {
      toast("Delegation configured successfully", "success", "Delegation Active");
      setDelegatorId("");
      setDelegateeId("");
      setStartDate("");
      setEndDate("");
    },
    onError: (err) => {
      toast(getErrorMessage(err, "Failed to setup delegation"), "error");
    },
  });

  const handleDelegationSubmit = (e) => {
    e.preventDefault();
    if (!delegateeId) {
      toast("Please select a delegate approver", "error");
      return;
    }
    delegateMutation.mutate({
      delegateApproverId: Number(delegateeId),
      delegationStart: `${startDate}T00:00:00.000Z`,
      delegationEnd: `${endDate}T23:59:59.000Z`,
    });
  };

  const pendingColumns = [
    {
      header: "Username",
      accessor: (u) => <span className="font-semibold">{u.username}</span>,
    },
    {
      header: "Name",
      accessor: (u) => <span>{u.name}</span>,
    },
    {
      header: "Email",
      accessor: (u) => <span className="text-xs text-muted-foreground">{u.email}</span>,
    },
    {
      header: "Requested Role",
      accessor: (u) => <span className="text-xs uppercase font-medium">{u.role}</span>,
    },
    {
      header: "Grade",
      accessor: (u) => (
        <span className="text-xs">
          {u.grade ? `${u.grade.gradeName} (${u.grade.id})` : "—"}
        </span>
      ),
    },
    {
      header: "Department",
      accessor: (u) => <span className="text-xs">{u.departmentId}</span>,
    },
    {
      header: "Actions",
      accessor: (u) => (
        <div className="flex gap-2">
          <Button
            size="sm"
            className="bg-green-600 hover:bg-green-700 text-xs"
            disabled={approveMutation.isPending}
            onClick={() =>
              approveMutation.mutate(u.id, {
                onSuccess: () => toast(`${u.username} approved`, "success"),
                onError: (e) => toast(getErrorMessage(e, "Approval failed"), "error"),
              })
            }
          >
            Approve
          </Button>
          <Button
            size="sm"
            variant="destructive"
            className="text-xs"
            disabled={rejectMutation.isPending}
            onClick={() =>
              rejectMutation.mutate(u.id, {
                onSuccess: () => toast(`${u.username} rejected`, "success"),
                onError: (e) => toast(getErrorMessage(e, "Rejection failed"), "error"),
              })
            }
          >
            Reject
          </Button>
        </div>
      ),
    },
  ];

  const userColumns = [
    {
      header: "Username",
      accessor: (u) => <span className="font-semibold">{u.username}</span>,
    },
    {
      header: "Name",
      accessor: (u) => <span>{u.name}</span>,
    },
    {
      header: "Email",
      accessor: (u) => <span className="text-xs text-muted-foreground">{u.email}</span>,
    },
    {
      header: "Role",
      accessor: (u) => <span className="text-xs uppercase font-medium">{u.role}</span>,
    },
    {
      header: "Grade",
      accessor: (u) => (
        <span className="text-xs">
          {u.grade ? `${u.grade.gradeName} (${u.grade.id})` : u.gradeId || "—"}
        </span>
      ),
    },
    {
      header: "Department",
      accessor: (u) => <span className="text-xs">{u.departmentId}</span>,
    },
    {
      header: "Status",
      accessor: (u) => <StatusBadge status={u.approvalStatus || ""} />,
    },
    {
      header: "Actions",
      accessor: (u) => (
        <Button
          size="sm"
          variant="outline"
          className="gap-1 text-xs"
          onClick={() => openEditModal(u)}
        >
          <Pencil className="h-3 w-3" /> Edit
        </Button>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Identity &amp; Approvals Workspace</h1>
        <p className="text-xs text-muted-foreground">
          Approve pending registration requests, configure user roles, and define temporary delegation schedules.
        </p>
      </div>

      {/* Edit User Modal */}
      <Dialog open={!!editUser} onOpenChange={(open) => { if (!open) setEditUser(null); }}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Edit User — {editUser?.username}</DialogTitle>
          </DialogHeader>
          <div className="space-y-3 text-sm">
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label>Full Name</Label>
                <Input value={editForm.name || ""} onChange={(e) => setEditForm((f) => ({ ...f, name: e.target.value }))} />
              </div>
              <div className="space-y-1">
                <Label>Email</Label>
                <Input type="email" value={editForm.email || ""} onChange={(e) => setEditForm((f) => ({ ...f, email: e.target.value }))} />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label>Phone</Label>
                <Input value={editForm.phone || ""} onChange={(e) => setEditForm((f) => ({ ...f, phone: e.target.value }))} />
              </div>
              <div className="space-y-1">
                <Label>Department</Label>
                <select
                  className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-sm text-foreground"
                  value={editForm.departmentId || ""}
                  onChange={(e) => setEditForm((f) => ({ ...f, departmentId: e.target.value }))}
                >
                  <option value="DEPT-GEN">General</option>
                  <option value="DEPT-IT">IT Services</option>
                  <option value="DEPT-HR">Human Resources</option>
                  <option value="DEPT-FIN">Finance &amp; Accounting</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label>Role</Label>
                <select
                  className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-sm text-foreground"
                  value={editForm.role || ""}
                  onChange={(e) => setEditForm((f) => ({ ...f, role: e.target.value }))}
                >
                  <option value="EMPLOYEE">Employee</option>
                  <option value="TRAVEL_DESK">Travel Desk</option>
                  <option value="APPROVING_MANAGER">Manager</option>
                  <option value="FINANCE">Finance</option>
                  <option value="COMPLIANCE">Compliance</option>
                  <option value="ADMIN">Admin</option>
                </select>
              </div>
              <div className="space-y-1">
                <Label>Grade Band</Label>
                <select
                  className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-sm text-foreground"
                  value={editForm.gradeId || ""}
                  onChange={(e) => setEditForm((f) => ({ ...f, gradeId: e.target.value }))}
                >
                  <option value="">— No Grade —</option>
                  {(grades || []).map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.gradeName} ({g.id})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="space-y-1">
              <Label>Account Status</Label>
              <select
                className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-sm text-foreground"
                value={editForm.status || "Active"}
                onChange={(e) => setEditForm((f) => ({ ...f, status: e.target.value }))}
              >
                <option value="Active">Active</option>
                <option value="Inactive">Inactive</option>
              </select>
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t">
              <Button variant="outline" onClick={() => setEditUser(null)}>Cancel</Button>
              <Button onClick={handleEditSave} disabled={editMutation.isPending}>
                {editMutation.isPending ? "Saving..." : "Save Changes"}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      <Tabs defaultValue="pending">
        <TabsList className="mb-4">
          <TabsTrigger value="pending">Pending Users ({pendingUsers.length})</TabsTrigger>
          <TabsTrigger value="approved">Approved Users ({approvedUsers.length})</TabsTrigger>
          <TabsTrigger value="rejected">Rejected Users ({rejectedUsers.length})</TabsTrigger>
          <TabsTrigger value="delegation">Delegation Settings</TabsTrigger>
        </TabsList>

        <TabsContent value="pending">
          <DataTable
            columns={pendingColumns}
            data={pendingUsers}
            isLoading={usersLoading}
            emptyMessage="No pending registration requests awaiting approval."
          />
        </TabsContent>

        <TabsContent value="approved">
          <DataTable
            columns={userColumns}
            data={approvedUsers}
            isLoading={usersLoading}
            emptyMessage="No approved users found."
          />
        </TabsContent>

        <TabsContent value="rejected">
          <DataTable
            columns={userColumns}
            data={rejectedUsers}
            isLoading={usersLoading}
            emptyMessage="No rejected users found."
          />
        </TabsContent>

        <TabsContent value="delegation">
          <div className="p-6 border border-border bg-card rounded-lg max-w-md shadow-sm">
            <h2 className="text-sm font-semibold border-b pb-2 mb-4 flex items-center gap-2">
              <Calendar className="h-4 w-4 text-muted-foreground" /> Delegate Approval Authority
            </h2>
            <form onSubmit={handleDelegationSubmit} className="space-y-3 text-xs">
              <p className="text-muted-foreground mb-4">
                Configure temporary delegation rules to forward pending trip/expense approvals to another active manager during absences.
              </p>

              <div className="space-y-1">
                <Label htmlFor="delegatee">Select Delegate Manager</Label>
                <select
                  id="delegatee"
                  required
                  className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-sm transition-colors text-foreground"
                  value={delegateeId}
                  onChange={(e) => setDelegateeId(e.target.value)}
                >
                  <option value="">Select a manager</option>
                  {users
                    ?.filter((u) => u.role === "APPROVING_MANAGER" && statusOf(u) !== "REJECTED")
                    ?.map((u) => (
                      <option key={u.id} value={u.id}>
                        {u.name} ({u.username})
                      </option>
                    ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <Label>Start Date</Label>
                  <Input type="date" required value={startDate} onChange={(e) => setStartDate(e.target.value)} />
                </div>
                <div className="space-y-1">
                  <Label>End Date</Label>
                  <Input type="date" required value={endDate} onChange={(e) => setEndDate(e.target.value)} />
                </div>
              </div>

              <Button type="submit" className="w-full mt-4" disabled={delegateMutation.isPending}>
                {delegateMutation.isPending ? "Configuring..." : "Configure Delegation"}
              </Button>
            </form>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
};

export default Users;
