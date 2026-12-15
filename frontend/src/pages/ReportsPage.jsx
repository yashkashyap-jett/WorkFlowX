import { useCallback, useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { getDepartmentSummaryReportApi, getLeaveSummaryReportApi } from '../api/reportApi';
import LoadingSpinner from '../components/LoadingSpinner';
import EmptyState from '../components/EmptyState';
import StatusBadge from '../components/StatusBadge';
import { formatDate, formatDateTime } from '../utils/dateFormat';

export default function ReportsPage() {
  const { user } = useAuth();
  const toast = useToast();

  const [deptSummary, setDeptSummary] = useState([]);
  const [leaveSummary, setLeaveSummary] = useState({ byTypeAndStatus: [], approvalHistory: [] });
  const [loading, setLoading] = useState(true);

  const loadReports = useCallback(async () => {
    setLoading(true);
    try {
      const [deptData, leaveData] = await Promise.all([
        getDepartmentSummaryReportApi(),
        getLeaveSummaryReportApi(),
      ]);
      setDeptSummary(deptData);
      setLeaveSummary(leaveData);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    loadReports();
  }, [loadReports]);

  if (loading) return <LoadingSpinner label="Generating SQL analytical reports..." />;

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-lg font-semibold text-slate-900">
          {user?.role === 'admin' ? 'Organization Reports & Audit Trail' : 'Team Leave Analytics'}
        </h2>
        <p className="text-sm text-slate-500">
          Live SQL aggregations across departments, leave types, and approval decisions.
        </p>
      </div>

      {/* Department Summary */}
      <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs">
        <div className="border-b border-slate-200 px-5 py-4">
          <h3 className="text-sm font-semibold text-slate-900">Department Summary</h3>
        </div>
        {deptSummary.length === 0 ? (
          <div className="p-6"><EmptyState title="No department data" /></div>
        ) : (
          <div tabIndex={0} role="region" aria-label="Department summary report" className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-5 py-3 font-medium">Department</th>
                  <th className="px-4 py-3 font-medium">Headcount</th>
                  <th className="px-4 py-3 font-medium">Pending</th>
                  <th className="px-4 py-3 font-medium">Approved</th>
                  <th className="px-4 py-3 font-medium">Rejected</th>
                  <th className="px-5 py-3 font-medium">Approved Days</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {deptSummary.map((row) => (
                  <tr key={row.department_id}>
                    <td className="px-5 py-3 font-medium text-slate-900">{row.department_name}</td>
                    <td className="px-4 py-3 text-slate-700">{row.total_employees}</td>
                    <td className="px-4 py-3 text-amber-700 font-medium">{row.pending_requests}</td>
                    <td className="px-4 py-3 text-emerald-700 font-medium">{row.approved_requests}</td>
                    <td className="px-4 py-3 text-rose-700 font-medium">{row.rejected_requests}</td>
                    <td className="px-5 py-3 font-semibold text-slate-900">{row.total_approved_days}d</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Leave Type & Status Aggregation */}
      <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs">
        <div className="border-b border-slate-200 px-5 py-4">
          <h3 className="text-sm font-semibold text-slate-900">Leave Breakdown by Type &amp; Status</h3>
        </div>
        {leaveSummary.byTypeAndStatus.length === 0 ? (
          <div className="p-6"><EmptyState title="No leave records yet" /></div>
        ) : (
          <div tabIndex={0} role="region" aria-label="Leave summary by type" className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-5 py-3 font-medium">Leave Type</th>
                  <th className="px-4 py-3 font-medium">Status</th>
                  <th className="px-4 py-3 font-medium">Requests</th>
                  <th className="px-5 py-3 font-medium">Total Days</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {leaveSummary.byTypeAndStatus.map((row, idx) => (
                  <tr key={`${row.leave_type}-${row.status}-${idx}`}>
                    <td className="px-5 py-3"><StatusBadge value={row.leave_type} /></td>
                    <td className="px-4 py-3"><StatusBadge value={row.status} /></td>
                    <td className="px-4 py-3 font-medium text-slate-800">{row.request_count}</td>
                    <td className="px-5 py-3 font-semibold text-slate-900">{row.total_days}d</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Approval Audit History */}
      <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs">
        <div className="border-b border-slate-200 px-5 py-4">
          <h3 className="text-sm font-semibold text-slate-900">Approval Decision Audit History</h3>
        </div>
        {leaveSummary.approvalHistory.length === 0 ? (
          <div className="p-6"><EmptyState title="No approval decisions recorded yet" /></div>
        ) : (
          <div tabIndex={0} role="region" aria-label="Approval history" className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-5 py-3 font-medium">Employee</th>
                  <th className="px-4 py-3 font-medium">Type &amp; Period</th>
                  <th className="px-4 py-3 font-medium">Decision</th>
                  <th className="px-4 py-3 font-medium">Decided By</th>
                  <th className="px-4 py-3 font-medium">Remarks</th>
                  <th className="px-5 py-3 font-medium">Decided At</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {leaveSummary.approvalHistory.map((item) => (
                  <tr key={item.approval_id}>
                    <td className="px-5 py-3">
                      <p className="font-medium text-slate-900">{item.employee_name}</p>
                      <p className="text-xs text-slate-500">{item.department_name || '—'}</p>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-700 whitespace-nowrap">
                      <StatusBadge value={item.leave_type} />{' '}
                      <span className="ml-1">
                        {formatDate(item.start_date)} – {formatDate(item.end_date)} ({item.total_days}d)
                      </span>
                    </td>
                    <td className="px-4 py-3"><StatusBadge value={item.decision} /></td>
                    <td className="px-4 py-3 text-slate-700">{item.decided_by_name}</td>
                    <td className="max-w-xs truncate px-4 py-3 text-xs text-slate-600">
                      {item.remarks || '—'}
                    </td>
                    <td className="px-5 py-3 text-xs text-slate-500 whitespace-nowrap">
                      {formatDateTime(item.decided_at)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}

