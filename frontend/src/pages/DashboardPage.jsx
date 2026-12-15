import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Users,
  Building2,
  Clock,
  CheckCircle2,
  XCircle,
  CalendarDays,
  ArrowRight,
  UserPlus,
  FolderPlus,
  ClipboardCheck,
  CalendarPlus,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import {
  getAdminDashboardApi,
  getEmployeeDashboardApi,
  getManagerDashboardApi,
} from '../api/dashboardApi';
import { approveLeaveApi, rejectLeaveApi } from '../api/leaveApi';
import StatCard from '../components/StatCard';
import StatusBadge from '../components/StatusBadge';
import LoadingSpinner from '../components/LoadingSpinner';
import EmptyState from '../components/EmptyState';
import ModalDialog from '../components/ModalDialog';
import { formatDate } from '../utils/dateFormat';

export default function DashboardPage() {
  const { user } = useAuth();
  const toast = useToast();

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Manager quick-decision modal state
  const [decisionModal, setDecisionModal] = useState({ open: false, action: 'approve', request: null });
  const [remarks, setRemarks] = useState('');
  const [processingDecision, setProcessingDecision] = useState(false);

  const loadDashboard = useCallback(async () => {
    if (!user?.role) return;
    setLoading(true);
    setError('');
    try {
      if (user.role === 'admin') {
        setData(await getAdminDashboardApi());
      } else if (user.role === 'manager') {
        setData(await getManagerDashboardApi());
      } else {
        setData(await getEmployeeDashboardApi());
      }
    } catch (err) {
      setError(err.message || 'Failed to load dashboard statistics.');
    } finally {
      setLoading(false);
    }
  }, [user?.role]);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const openDecisionModal = (request, action) => {
    setRemarks('');
    setDecisionModal({ open: true, action, request });
  };

  const handleDecisionSubmit = async (e) => {
    e.preventDefault();
    if (!decisionModal.request) return;
    setProcessingDecision(true);
    try {
      if (decisionModal.action === 'approve') {
        await approveLeaveApi(decisionModal.request.id, remarks.trim() || null);
        toast.success(`Leave request #${decisionModal.request.id} approved.`);
      } else {
        await rejectLeaveApi(decisionModal.request.id, remarks.trim() || null);
        toast.info(`Leave request #${decisionModal.request.id} rejected.`);
      }
      setDecisionModal({ open: false, action: 'approve', request: null });
      await loadDashboard();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setProcessingDecision(false);
    }
  };

  if (loading) return <LoadingSpinner label="Loading workspace overview..." />;

  if (error) {
    return (
      <div className="rounded-xl border border-rose-200 bg-rose-50 p-6 text-rose-900">
        <p className="text-sm font-semibold">Unable to load dashboard</p>
        <p className="mt-1 text-sm text-rose-700">{error}</p>
        <button
          type="button"
          onClick={loadDashboard}
          className="mt-4 rounded-lg bg-rose-700 px-3.5 py-2 text-xs font-medium text-white hover:bg-rose-800"
        >
          Retry
        </button>
      </div>
    );
  }

  if (user?.role === 'admin' && data) {
    const maxDeptCount = Math.max(
      1,
      ...(data.departmentDistribution || []).map((d) => Number(d.employee_count || 0))
    );

    return (
      <div className="space-y-6">
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard
            title="Total Employees"
            value={data.summary.totalEmployees}
            subtitle="Active workforce records"
            icon={Users}
            tone="blue"
          />
          <StatCard
            title="Departments"
            value={data.summary.totalDepartments}
            subtitle="Organizational units"
            icon={Building2}
            tone="slate"
          />
          <StatCard
            title="Pending Requests"
            value={data.summary.pendingRequests}
            subtitle="Awaiting manager review"
            icon={Clock}
            tone="amber"
          />
          <StatCard
            title="Approved Leaves"
            value={data.summary.approvedRequests}
            subtitle="Processed & balance updated"
            icon={CheckCircle2}
            tone="emerald"
          />
        </div>

        <div className="grid gap-6 lg:grid-cols-12">
          {/* Department Distribution */}
          <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs lg:col-span-5">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-sm font-semibold text-slate-900">Department Distribution</h2>
                <p className="text-xs text-slate-500">Headcount across departments</p>
              </div>
              <Link
                to="/departments"
                className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 hover:text-blue-800"
              >
                Manage <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </div>

            <div className="mt-5 space-y-4">
              {data.departmentDistribution.length === 0 ? (
                <EmptyState title="No departments yet" />
              ) : (
                data.departmentDistribution.map((dept) => {
                  const pct = Math.round((Number(dept.employee_count) / maxDeptCount) * 100);
                  return (
                    <div key={dept.id}>
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-medium text-slate-700">{dept.department_name}</span>
                        <span className="font-semibold text-slate-900">
                          {dept.employee_count} {Number(dept.employee_count) === 1 ? 'member' : 'members'}
                        </span>
                      </div>
                      <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-slate-100">
                        <div
                          className="h-full rounded-full bg-blue-700 transition-all"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            <div className="mt-6 border-t border-slate-100 pt-4">
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Quick Actions
              </p>
              <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-3 lg:grid-cols-1 xl:grid-cols-3">
                <Link
                  to="/employees"
                  className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100"
                >
                  <UserPlus className="h-3.5 w-3.5 text-blue-700" aria-hidden="true" />
                  Employees
                </Link>
                <Link
                  to="/departments"
                  className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100"
                >
                  <FolderPlus className="h-3.5 w-3.5 text-blue-700" aria-hidden="true" />
                  Departments
                </Link>
                <Link
                  to="/leaves"
                  className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100"
                >
                  <ClipboardCheck className="h-3.5 w-3.5 text-blue-700" aria-hidden="true" />
                  All Leaves
                </Link>
              </div>
            </div>
          </section>

          {/* Recent Leave Requests */}
          <section className="rounded-xl border border-slate-200 bg-white shadow-xs lg:col-span-7">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
              <div>
                <h2 className="text-sm font-semibold text-slate-900">Recent Leave Requests</h2>
                <p className="text-xs text-slate-500">Latest organization-wide leave submissions</p>
              </div>
              <Link
                to="/leaves"
                className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 hover:text-blue-800"
              >
                View all <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </div>

            {data.recentLeaveRequests.length === 0 ? (
              <div className="p-5">
                <EmptyState title="No leave requests yet" />
              </div>
            ) : (
              <div tabIndex={0} role="region" aria-label="Recent leave requests" className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                    <tr>
                      <th className="px-5 py-3 font-medium">Employee</th>
                      <th className="px-4 py-3 font-medium">Type</th>
                      <th className="px-4 py-3 font-medium">Dates</th>
                      <th className="px-4 py-3 font-medium">Days</th>
                      <th className="px-5 py-3 font-medium">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {data.recentLeaveRequests.map((req) => (
                      <tr key={req.id} className="hover:bg-slate-50/70">
                        <td className="px-5 py-3">
                          <p className="font-medium text-slate-900">{req.employee_name}</p>
                          <p className="text-xs text-slate-500">{req.department_name || '—'}</p>
                        </td>
                        <td className="px-4 py-3">
                          <StatusBadge value={req.leave_type} />
                        </td>
                        <td className="px-4 py-3 text-xs text-slate-600 whitespace-nowrap">
                          {formatDate(req.start_date)} – {formatDate(req.end_date)}
                        </td>
                        <td className="px-4 py-3 font-medium text-slate-800">{req.total_days}d</td>
                        <td className="px-5 py-3">
                          <StatusBadge value={req.status} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>
      </div>
    );
  }

  if (user?.role === 'manager' && data) {
    return (
      <div className="space-y-6">
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard
            title="Team Members"
            value={data.summary.totalTeamMembers}
            subtitle="Direct reports assigned"
            icon={Users}
            tone="blue"
          />
          <StatCard
            title="Pending Approvals"
            value={data.summary.pendingApprovals}
            subtitle="Requires your action"
            icon={Clock}
            tone="amber"
          />
          <StatCard
            title="Approved Requests"
            value={data.summary.approvedRequests}
            subtitle="Team leaves approved"
            icon={CheckCircle2}
            tone="emerald"
          />
          <StatCard
            title="Rejected Requests"
            value={data.summary.rejectedRequests}
            subtitle="Team leaves declined"
            icon={XCircle}
            tone="rose"
          />
        </div>

        {/* Pending Approvals Table */}
        <section className="rounded-xl border border-slate-200 bg-white shadow-xs">
          <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">Pending Team Approvals</h2>
              <p className="text-xs text-slate-500">
                Review available balances and approve or reject with remarks
              </p>
            </div>
            <Link
              to="/leaves"
              className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 hover:text-blue-800"
            >
              Full queue <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>

          {data.pendingApprovals.length === 0 ? (
            <div className="p-6">
              <EmptyState
                title="All caught up"
                description="There are no pending leave requests waiting for your approval."
              />
            </div>
          ) : (
            <div tabIndex={0} role="region" aria-label="Pending team approvals" className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                  <tr>
                    <th className="px-5 py-3 font-medium">Employee</th>
                    <th className="px-4 py-3 font-medium">Leave Type</th>
                    <th className="px-4 py-3 font-medium">Period</th>
                    <th className="px-4 py-3 font-medium">Requested / Bal</th>
                    <th className="px-4 py-3 font-medium">Reason</th>
                    <th className="px-5 py-3 text-right font-medium">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {data.pendingApprovals.map((req) => (
                    <tr key={req.id} className="hover:bg-slate-50/70">
                      <td className="px-5 py-3.5">
                        <p className="font-medium text-slate-900">{req.employee_name}</p>
                        <p className="text-xs text-slate-500">{req.designation}</p>
                      </td>
                      <td className="px-4 py-3.5">
                        <StatusBadge value={req.leave_type} />
                      </td>
                      <td className="px-4 py-3.5 text-xs text-slate-600 whitespace-nowrap">
                        {formatDate(req.start_date)} – {formatDate(req.end_date)}
                      </td>
                      <td className="px-4 py-3.5 text-xs">
                        <span className="font-semibold text-slate-900">{req.total_days}d</span>
                        <span className="text-slate-400"> / </span>
                        <span className="text-slate-600">{req.remaining_balance ?? '—'}d left</span>
                      </td>
                      <td className="max-w-xs truncate px-4 py-3.5 text-xs text-slate-600">
                        {req.reason}
                      </td>
                      <td className="px-5 py-3.5 text-right whitespace-nowrap">
                        <div className="inline-flex gap-2">
                          <button
                            type="button"
                            onClick={() => openDecisionModal(req, 'approve')}
                            className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-emerald-700"
                          >
                            Approve
                          </button>
                          <button
                            type="button"
                            onClick={() => openDecisionModal(req, 'reject')}
                            className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-medium text-rose-700 hover:bg-rose-100"
                          >
                            Reject
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {/* Team Leave Activity */}
        <section className="rounded-xl border border-slate-200 bg-white shadow-xs">
          <div className="border-b border-slate-200 px-5 py-4">
            <h2 className="text-sm font-semibold text-slate-900">Recent Team Leave Activity</h2>
          </div>
          {data.teamLeaveActivity.length === 0 ? (
            <div className="p-6">
              <EmptyState title="No team leave activity yet" />
            </div>
          ) : (
            <div tabIndex={0} role="region" aria-label="Team leave activity" className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                  <tr>
                    <th className="px-5 py-3 font-medium">Employee</th>
                    <th className="px-4 py-3 font-medium">Type</th>
                    <th className="px-4 py-3 font-medium">Period</th>
                    <th className="px-4 py-3 font-medium">Days</th>
                    <th className="px-4 py-3 font-medium">Status</th>
                    <th className="px-5 py-3 font-medium">Remarks</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {data.teamLeaveActivity.map((item) => (
                    <tr key={item.id}>
                      <td className="px-5 py-3 font-medium text-slate-900">{item.employee_name}</td>
                      <td className="px-4 py-3">
                        <StatusBadge value={item.leave_type} />
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-600 whitespace-nowrap">
                        {formatDate(item.start_date)} – {formatDate(item.end_date)}
                      </td>
                      <td className="px-4 py-3 text-slate-800">{item.total_days}d</td>
                      <td className="px-4 py-3">
                        <StatusBadge value={item.status} />
                      </td>
                      <td className="max-w-xs truncate px-5 py-3 text-xs text-slate-500">
                        {item.remarks || '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <ModalDialog
          open={decisionModal.open}
          onClose={() => setDecisionModal({ open: false, action: 'approve', request: null })}
          title={decisionModal.action === 'approve' ? 'Approve Leave Request' : 'Reject Leave Request'}
          subtitle={
            decisionModal.request
              ? `${decisionModal.request.employee_name} · ${decisionModal.request.total_days} day(s) of ${decisionModal.request.leave_type} leave`
              : ''
          }
        >
          <form onSubmit={handleDecisionSubmit} className="space-y-4">
            <div>
              <label htmlFor="dash-remarks" className="block text-sm font-medium text-slate-700">
                Remarks {decisionModal.action === 'reject' ? '(recommended)' : '(optional)'}
              </label>
              <textarea
                id="dash-remarks"
                rows={3}
                value={remarks}
                onChange={(e) => setRemarks(e.target.value)}
                required={decisionModal.action === 'reject'}
                placeholder="Add decision notes for the employee and audit log..."
                className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:outline-2 focus:outline-blue-700"
              />
            </div>
            <div className="flex justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setDecisionModal({ open: false, action: 'approve', request: null })}
                className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={processingDecision}
                className={`rounded-lg px-4 py-2 text-sm font-medium text-white disabled:opacity-60 ${
                  decisionModal.action === 'approve'
                    ? 'bg-emerald-600 hover:bg-emerald-700'
                    : 'bg-rose-600 hover:bg-rose-700'
                }`}
              >
                {processingDecision
                  ? 'Saving...'
                  : decisionModal.action === 'approve'
                  ? 'Confirm Approval'
                  : 'Confirm Rejection'}
              </button>
            </div>
          </form>
        </ModalDialog>
      </div>
    );
  }

  // Employee Dashboard
  if (data) {
    return (
      <div className="space-y-6">
        {/* Profile Banner */}
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
          <div>
            <p className="text-xs font-medium uppercase tracking-wider text-slate-500">
              Employee Workspace
            </p>
            <h2 className="mt-1 text-lg font-semibold text-slate-900">{data.profile.name}</h2>
            <p className="text-sm text-slate-600">
              {data.profile.designation}
              {data.profile.department_name ? ` · ${data.profile.department_name}` : ''}
              {data.profile.manager_name ? ` · Reports to ${data.profile.manager_name}` : ''}
            </p>
          </div>
          <Link
            to="/my-leaves"
            className="inline-flex items-center gap-2 rounded-lg bg-blue-800 px-4 py-2.5 text-sm font-semibold text-white shadow-xs hover:bg-blue-900"
          >
            <CalendarPlus className="h-4 w-4" aria-hidden="true" />
            Apply for Leave
          </Link>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard
            title="Available Balance"
            value={`${data.summary.totalAvailable} days`}
            subtitle={`Out of ${data.summary.totalAllocated} allocated`}
            icon={CalendarDays}
            tone="blue"
          />
          <StatCard
            title="Used Leave"
            value={`${data.summary.totalUsed} days`}
            subtitle="Deducted on approval"
            icon={CheckCircle2}
            tone="emerald"
          />
          <StatCard
            title="Pending Requests"
            value={data.summary.pendingRequests}
            subtitle="Awaiting manager review"
            icon={Clock}
            tone="amber"
          />
          <StatCard
            title="Approved Requests"
            value={data.summary.approvedRequests}
            subtitle="Approved leave applications"
            icon={ClipboardCheck}
            tone="slate"
          />
        </div>

        <div className="grid gap-6 lg:grid-cols-12">
          {/* Leave Balances by Type */}
          <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs lg:col-span-4">
            <h2 className="text-sm font-semibold text-slate-900">Leave Balances by Type</h2>
            <p className="text-xs text-slate-500">Current year entitlement</p>
            <div className="mt-4 space-y-4">
              {data.balances.map((bal) => {
                const pct = bal.total_days > 0 ? Math.round((bal.used_days / bal.total_days) * 100) : 0;
                return (
                  <div key={bal.id} className="rounded-lg border border-slate-100 bg-slate-50/70 p-3.5">
                    <div className="flex items-center justify-between">
                      <StatusBadge value={bal.leave_type} />
                      <span className="text-sm font-semibold text-slate-900">
                        {bal.remaining_days} days left
                      </span>
                    </div>
                    <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-200">
                      <div className="h-full rounded-full bg-blue-700" style={{ width: `${pct}%` }} />
                    </div>
                    <p className="mt-1.5 text-xs text-slate-500">
                      {bal.used_days} used of {bal.total_days} total days
                    </p>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Recent Leave History */}
          <section className="rounded-xl border border-slate-200 bg-white shadow-xs lg:col-span-8">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
              <div>
                <h2 className="text-sm font-semibold text-slate-900">Recent Leave History</h2>
                <p className="text-xs text-slate-500">Your latest leave submissions and decisions</p>
              </div>
              <Link
                to="/my-leaves"
                className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 hover:text-blue-800"
              >
                Manage leaves <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </div>

            {data.recentHistory.length === 0 ? (
              <div className="p-6">
                <EmptyState
                  title="No leave history"
                  description="Submit your first leave request whenever you need time off."
                />
              </div>
            ) : (
              <div tabIndex={0} role="region" aria-label="Recent leave history" className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                    <tr>
                      <th className="px-5 py-3 font-medium">Type</th>
                      <th className="px-4 py-3 font-medium">Period</th>
                      <th className="px-4 py-3 font-medium">Days</th>
                      <th className="px-4 py-3 font-medium">Status</th>
                      <th className="px-5 py-3 font-medium">Remarks</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {data.recentHistory.map((item) => (
                      <tr key={item.id}>
                        <td className="px-5 py-3">
                          <StatusBadge value={item.leave_type} />
                        </td>
                        <td className="px-4 py-3 text-xs text-slate-600 whitespace-nowrap">
                          {formatDate(item.start_date)} – {formatDate(item.end_date)}
                        </td>
                        <td className="px-4 py-3 font-medium text-slate-800">{item.total_days}d</td>
                        <td className="px-4 py-3">
                          <StatusBadge value={item.status} />
                        </td>
                        <td className="max-w-xs truncate px-5 py-3 text-xs text-slate-500">
                          {item.remarks || '—'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>
      </div>
    );
  }

  return null;
}

