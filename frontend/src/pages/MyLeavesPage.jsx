import { useCallback, useEffect, useState } from 'react';
import { CalendarPlus, Ban } from 'lucide-react';
import { useToast } from '../context/ToastContext';
import { cancelLeaveApi, getMyLeavesApi, submitLeaveApi } from '../api/leaveApi';
import StatusBadge from '../components/StatusBadge';
import LoadingSpinner from '../components/LoadingSpinner';
import EmptyState from '../components/EmptyState';
import Pagination from '../components/Pagination';
import ModalDialog from '../components/ModalDialog';
import ConfirmDialog from '../components/ConfirmDialog';
import { formatDate, getTodayInputValue, previewInclusiveDays } from '../utils/dateFormat';

export default function MyLeavesPage() {
  const toast = useToast();

  const [requests, setRequests] = useState([]);
  const [balances, setBalances] = useState([]);
  const [pagination, setPagination] = useState(null);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('');
  const [page, setPage] = useState(1);

  // Submit leave modal
  const [applyOpen, setApplyOpen] = useState(false);
  const [leaveType, setLeaveType] = useState('annual');
  const [startDate, setStartDate] = useState(getTodayInputValue());
  const [endDate, setEndDate] = useState(getTodayInputValue());
  const [reason, setReason] = useState('');
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Cancel confirmation
  const [cancelTarget, setCancelTarget] = useState(null);
  const [cancelling, setCancelling] = useState(false);

  const loadMyLeaves = useCallback(async () => {
    setLoading(true);
    try {
      const res = await getMyLeavesApi({
        status: statusFilter || undefined,
        page,
        limit: 10,
      });
      setRequests(res.leaveRequests);
      setBalances(res.balances || []);
      setPagination(res.pagination);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  }, [statusFilter, page, toast]);

  useEffect(() => {
    loadMyLeaves();
  }, [loadMyLeaves]);

  const computedDays = previewInclusiveDays(startDate, endDate);
  const selectedBalance = balances.find((b) => b.leave_type === leaveType);

  const handleSubmitLeave = async (e) => {
    e.preventDefault();
    setFormError('');
    setSubmitting(true);
    try {
      await submitLeaveApi({
        leave_type: leaveType,
        start_date: startDate,
        end_date: endDate,
        reason: reason.trim(),
      });
      toast.success('Leave request submitted for manager approval.');
      setApplyOpen(false);
      setReason('');
      await loadMyLeaves();
    } catch (err) {
      setFormError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmCancel = async () => {
    if (!cancelTarget) return;
    setCancelling(true);
    try {
      await cancelLeaveApi(cancelTarget.id);
      toast.info(`Leave request #${cancelTarget.id} cancelled.`);
      setCancelTarget(null);
      await loadMyLeaves();
    } catch (err) {
      toast.error(err.message);
      setCancelTarget(null);
    } finally {
      setCancelling(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">My Leave Requests &amp; Balances</h2>
          <p className="text-sm text-slate-500">
            Track your available balances, apply for leave, and manage pending requests.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setFormError('');
            setApplyOpen(true);
          }}
          className="inline-flex items-center gap-2 rounded-lg bg-blue-800 px-4 py-2.5 text-sm font-semibold text-white shadow-xs hover:bg-blue-900"
        >
          <CalendarPlus className="h-4 w-4" aria-hidden="true" />
          Apply for Leave
        </button>
      </div>

      {/* Balances */}
      <div className="grid gap-4 sm:grid-cols-3">
        {balances.map((bal) => {
          const pct = bal.total_days > 0 ? Math.round((bal.used_days / bal.total_days) * 100) : 0;
          return (
            <div key={bal.id} className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
              <div className="flex items-center justify-between">
                <StatusBadge value={bal.leave_type} />
                <span className="text-lg font-bold text-slate-900">{bal.remaining_days}d left</span>
              </div>
              <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-slate-100">
                <div className="h-full rounded-full bg-blue-700" style={{ width: `${pct}%` }} />
              </div>
              <div className="mt-2 flex justify-between text-xs text-slate-500">
                <span>Used: {bal.used_days} days</span>
                <span>Total: {bal.total_days} days</span>
              </div>
            </div>
          );
        })}
      </div>

      {/* History Table */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 py-4">
          <h3 className="text-sm font-semibold text-slate-900">Leave Request History</h3>
          <select
            aria-label="Filter my requests by status"
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
            className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm focus:outline-2 focus:outline-blue-700"
          >
            <option value="">All Statuses</option>
            <option value="pending">Pending</option>
            <option value="approved">Approved</option>
            <option value="rejected">Rejected</option>
            <option value="cancelled">Cancelled</option>
          </select>
        </div>

        {loading ? (
          <LoadingSpinner label="Loading your leave requests..." />
        ) : requests.length === 0 ? (
          <div className="p-6">
            <EmptyState
              title="No leave requests found"
              description="Click 'Apply for Leave' to submit a new leave request."
            />
          </div>
        ) : (
          <>
            <div tabIndex={0} role="region" aria-label="My leave requests" className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500">
                  <tr>
                    <th className="px-5 py-3.5 font-medium">Type</th>
                    <th className="px-4 py-3.5 font-medium">Period</th>
                    <th className="px-4 py-3.5 font-medium">Days</th>
                    <th className="px-4 py-3.5 font-medium">Reason</th>
                    <th className="px-4 py-3.5 font-medium">Status</th>
                    <th className="px-4 py-3.5 font-medium">Manager Remarks</th>
                    <th className="px-5 py-3.5 text-right font-medium">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {requests.map((req) => (
                    <tr key={req.id} className="hover:bg-slate-50/70">
                      <td className="px-5 py-3.5">
                        <StatusBadge value={req.leave_type} />
                      </td>
                      <td className="px-4 py-3.5 text-xs text-slate-600 whitespace-nowrap">
                        {formatDate(req.start_date)} – {formatDate(req.end_date)}
                      </td>
                      <td className="px-4 py-3.5 font-medium text-slate-800">{req.total_days}d</td>
                      <td className="max-w-xs truncate px-4 py-3.5 text-xs text-slate-600">
                        {req.reason}
                      </td>
                      <td className="px-4 py-3.5">
                        <StatusBadge value={req.status} />
                      </td>
                      <td className="max-w-xs truncate px-4 py-3.5 text-xs text-slate-500">
                        {req.remarks || '—'}
                      </td>
                      <td className="px-5 py-3.5 text-right whitespace-nowrap">
                        {req.status === 'pending' ? (
                          <button
                            type="button"
                            onClick={() => setCancelTarget(req)}
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-rose-50 hover:text-rose-700"
                          >
                            <Ban className="h-3.5 w-3.5" aria-hidden="true" />
                            Cancel
                          </button>
                        ) : (
                          <span className="text-xs text-slate-400">—</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Pagination pagination={pagination} onPageChange={setPage} />
          </>
        )}
      </div>

      {/* Apply Leave Modal */}
      <ModalDialog
        open={applyOpen}
        onClose={() => setApplyOpen(false)}
        title="Submit Leave Request"
        subtitle="Policy: Leave duration counts all calendar days inclusive (including weekends)."
      >
        {formError && (
          <div role="alert" className="mb-4 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-800">
            {formError}
          </div>
        )}

        <form onSubmit={handleSubmitLeave} className="space-y-4">
          <div>
            <label htmlFor="leave-type" className="block text-xs font-medium text-slate-700">
              Leave Type <span className="text-rose-600">*</span>
            </label>
            <select
              id="leave-type"
              value={leaveType}
              onChange={(e) => setLeaveType(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:outline-2 focus:outline-blue-700"
            >
              <option value="annual">Annual Leave</option>
              <option value="sick">Sick Leave</option>
              <option value="casual">Casual Leave</option>
            </select>
            {selectedBalance && (
              <p className="mt-1 text-xs text-slate-500">
                Available balance: <strong>{selectedBalance.remaining_days} day(s)</strong>
              </p>
            )}
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="leave-start" className="block text-xs font-medium text-slate-700">
                Start Date <span className="text-rose-600">*</span>
              </label>
              <input
                id="leave-start"
                type="date"
                required
                min={getTodayInputValue()}
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-2 focus:outline-blue-700"
              />
            </div>

            <div>
              <label htmlFor="leave-end" className="block text-xs font-medium text-slate-700">
                End Date <span className="text-rose-600">*</span>
              </label>
              <input
                id="leave-end"
                type="date"
                required
                min={startDate || getTodayInputValue()}
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-2 focus:outline-blue-700"
              />
            </div>
          </div>

          <div className="rounded-lg border border-blue-100 bg-blue-50/70 px-3.5 py-2.5 text-xs text-blue-900">
            Estimated duration: <strong>{computedDays} calendar day(s)</strong> (authoritative count
            is calculated on the backend).
          </div>

          <div>
            <label htmlFor="leave-reason" className="block text-xs font-medium text-slate-700">
              Reason <span className="text-rose-600">*</span>
            </label>
            <textarea
              id="leave-reason"
              rows={3}
              required
              minLength={3}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Briefly describe the reason for your leave..."
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-2 focus:outline-blue-700"
            />
          </div>

          <div className="flex justify-end gap-2.5">
            <button
              type="button"
              onClick={() => setApplyOpen(false)}
              className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded-lg bg-blue-800 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-900 disabled:opacity-60"
            >
              {submitting ? 'Submitting...' : 'Submit Request'}
            </button>
          </div>
        </form>
      </ModalDialog>

      <ConfirmDialog
        open={Boolean(cancelTarget)}
        onClose={() => setCancelTarget(null)}
        onConfirm={handleConfirmCancel}
        loading={cancelling}
        title="Cancel Pending Request"
        message={
          cancelTarget
            ? `Cancel your ${cancelTarget.leave_type} leave request (${formatDate(cancelTarget.start_date)} – ${formatDate(cancelTarget.end_date)})? Only pending requests can be cancelled.`
            : ''
        }
        confirmLabel="Cancel Request"
      />
    </div>
  );
}

