import { useCallback, useEffect, useState } from 'react';
import { Eye, CheckCircle2, XCircle } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { approveLeaveApi, getLeavesApi, rejectLeaveApi } from '../api/leaveApi';
import StatusBadge from '../components/StatusBadge';
import LoadingSpinner from '../components/LoadingSpinner';
import EmptyState from '../components/EmptyState';
import Pagination from '../components/Pagination';
import ModalDialog from '../components/ModalDialog';
import { formatDate, formatDateTime } from '../utils/dateFormat';

export default function LeavesPage() {
  const { user } = useAuth();
  const toast = useToast();

  const [leaves, setLeaves] = useState([]);
  const [pagination, setPagination] = useState(null);
  const [loading, setLoading] = useState(true);

  const [status, setStatus] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);

  const [detailModal, setDetailModal] = useState(null);
  const [decisionModal, setDecisionModal] = useState({ open: false, action: 'approve', request: null });
  const [remarks, setRemarks] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const loadLeaves = useCallback(async () => {
    setLoading(true);
    try {
      const res = await getLeavesApi({
        status: status || undefined,
        startDate: startDate || undefined,
        endDate: endDate || undefined,
        search: search.trim() || undefined,
        page,
        limit: 10,
      });
      setLeaves(res.leaveRequests);
      setPagination(res.pagination);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  }, [status, startDate, endDate, search, page, toast]);

  useEffect(() => {
    loadLeaves();
  }, [loadLeaves]);

  const canProcessRequest = (req) => {
    if (req.status !== 'pending') return false;
    if (req.employee_id === user?.id) return false;
    if (user?.role === 'admin') return true;
    if (user?.role === 'manager' && req.manager_id === user?.id) return true;
    return false;
  };

  const openDecision = (request, action) => {
    setRemarks('');
    setDecisionModal({ open: true, action, request });
  };

  const handleDecision = async (e) => {
    e.preventDefault();
    if (!decisionModal.request) return;
    setSubmitting(true);
    try {
      if (decisionModal.action === 'approve') {
        await approveLeaveApi(decisionModal.request.id, remarks.trim() || null);
        toast.success(`Leave request #${decisionModal.request.id} approved and balance deducted.`);
      } else {
        await rejectLeaveApi(decisionModal.request.id, remarks.trim() || null);
        toast.info(`Leave request #${decisionModal.request.id} rejected.`);
      }
      setDecisionModal({ open: false, action: 'approve', request: null });
      await loadLeaves();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-lg font-semibold text-slate-900">
          {user?.role === 'admin' ? 'Organization Leave Management' : 'Team Leave Approvals'}
        </h2>
        <p className="text-sm text-slate-500">
          {user?.role === 'admin'
            ? 'Review all leave requests, approval remarks, and decision audit history.'
            : 'Approve or reject pending leave requests submitted by your assigned team.'}
        </p>
      </div>

      {/* Filters */}
      <search>
        <div className="grid gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-xs sm:grid-cols-2 lg:grid-cols-4">
          <input
            type="search"
            aria-label="Search employee or reason"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Search employee or reason..."
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-2 focus:outline-blue-700"
          />

          <select
            aria-label="Filter by status"
            value={status}
            onChange={(e) => {
              setStatus(e.target.value);
              setPage(1);
            }}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:outline-2 focus:outline-blue-700"
          >
            <option value="">All Statuses</option>
            <option value="pending">Pending</option>
            <option value="approved">Approved</option>
            <option value="rejected">Rejected</option>
            <option value="cancelled">Cancelled</option>
          </select>

          <input
            type="date"
            aria-label="Filter from date"
            value={startDate}
            onChange={(e) => {
              setStartDate(e.target.value);
              setPage(1);
            }}
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-2 focus:outline-blue-700"
          />

          <input
            type="date"
            aria-label="Filter to date"
            value={endDate}
            onChange={(e) => {
              setEndDate(e.target.value);
              setPage(1);
            }}
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-2 focus:outline-blue-700"
          />
        </div>
      </search>

      {/* Table */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs">
        {loading ? (
          <LoadingSpinner label="Loading leave requests..." />
        ) : leaves.length === 0 ? (
          <div className="p-6">
            <EmptyState title="No leave requests found" description="Try adjusting the status or date filters." />
          </div>
        ) : (
          <>
            <div tabIndex={0} role="region" aria-label="Leave requests table" className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500">
                  <tr>
                    <th className="px-5 py-3.5 font-medium">Employee</th>
                    <th className="px-4 py-3.5 font-medium">Type</th>
                    <th className="px-4 py-3.5 font-medium">Dates</th>
                    <th className="px-4 py-3.5 font-medium">Days / Bal</th>
                    <th className="px-4 py-3.5 font-medium">Status</th>
                    <th className="px-4 py-3.5 font-medium">Remarks</th>
                    <th className="px-5 py-3.5 text-right font-medium">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {leaves.map((req) => (
                    <tr key={req.id} className="hover:bg-slate-50/70">
                      <td className="px-5 py-3.5">
                        <p className="font-medium text-slate-900">{req.employee_name}</p>
                        <p className="text-xs text-slate-500">
                          {req.department_name || '—'} · Mgr: {req.manager_name || '—'}
                        </p>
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
                        <span className="text-slate-600">{req.remaining_balance ?? '—'}d</span>
                      </td>
                      <td className="px-4 py-3.5">
                        <StatusBadge value={req.status} />
                      </td>
                      <td className="max-w-[180px] truncate px-4 py-3.5 text-xs text-slate-500">
                        {req.remarks || '—'}
                      </td>
                      <td className="px-5 py-3.5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setDetailModal(req)}
                            aria-label={`Inspect request #${req.id}`}
                            className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-100"
                          >
                            <Eye className="h-4 w-4" aria-hidden="true" />
                          </button>
                          {canProcessRequest(req) && (
                            <>
                              <button
                                type="button"
                                onClick={() => openDecision(req, 'approve')}
                                aria-label={`Approve request #${req.id}`}
                                className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1.5 text-xs font-medium text-white hover:bg-emerald-700"
                              >
                                <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                                Approve
                              </button>
                              <button
                                type="button"
                                onClick={() => openDecision(req, 'reject')}
                                aria-label={`Reject request #${req.id}`}
                                className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-xs font-medium text-rose-700 hover:bg-rose-100"
                              >
                                <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
                                Reject
                              </button>
                            </>
                          )}
                        </div>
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

      {/* Detail Modal */}
      <ModalDialog
        open={Boolean(detailModal)}
        onClose={() => setDetailModal(null)}
        title={detailModal ? `Leave Request #${detailModal.id}` : 'Leave Details'}
      >
        {detailModal && (
          <dl className="space-y-3 text-sm">
            <div className="flex justify-between border-b border-slate-100 pb-2">
              <dt className="text-slate-500">Employee</dt>
              <dd className="font-medium text-slate-900">{detailModal.employee_name}</dd>
            </div>
            <div className="flex justify-between border-b border-slate-100 pb-2">
              <dt className="text-slate-500">Department</dt>
              <dd className="text-slate-800">{detailModal.department_name || '—'}</dd>
            </div>
            <div className="flex justify-between border-b border-slate-100 pb-2">
              <dt className="text-slate-500">Leave Type</dt>
              <dd><StatusBadge value={detailModal.leave_type} /></dd>
            </div>
            <div className="flex justify-between border-b border-slate-100 pb-2">
              <dt className="text-slate-500">Dates</dt>
              <dd className="text-slate-800">
                {formatDate(detailModal.start_date)} – {formatDate(detailModal.end_date)} ({detailModal.total_days} days)
              </dd>
            </div>
            <div className="flex justify-between border-b border-slate-100 pb-2">
              <dt className="text-slate-500">Status</dt>
              <dd><StatusBadge value={detailModal.status} /></dd>
            </div>
            <div className="border-b border-slate-100 pb-2">
              <dt className="text-slate-500">Reason</dt>
              <dd className="mt-1 text-slate-800">{detailModal.reason}</dd>
            </div>
            {detailModal.decision && (
              <div className="rounded-lg bg-slate-50 p-3">
                <p className="text-xs font-semibold uppercase text-slate-500">Approval Audit</p>
                <p className="mt-1 text-xs text-slate-700">
                  Decision: <strong>{detailModal.decision}</strong> by {detailModal.decided_by_name} on{' '}
                  {formatDateTime(detailModal.decided_at)}
                </p>
                <p className="mt-1 text-xs text-slate-600">
                  Remarks: {detailModal.remarks || 'No remarks provided.'}
                </p>
              </div>
            )}
          </dl>
        )}
      </ModalDialog>

      {/* Approve / Reject Modal */}
      <ModalDialog
        open={decisionModal.open}
        onClose={() => setDecisionModal({ open: false, action: 'approve', request: null })}
        title={decisionModal.action === 'approve' ? 'Approve Leave Request' : 'Reject Leave Request'}
        subtitle={
          decisionModal.request
            ? `${decisionModal.request.employee_name} · ${decisionModal.request.total_days} day(s) (${formatDate(decisionModal.request.start_date)} – ${formatDate(decisionModal.request.end_date)})`
            : ''
        }
      >
        <form onSubmit={handleDecision} className="space-y-4">
          <div>
            <label htmlFor="leave-remarks" className="block text-sm font-medium text-slate-700">
              Decision Remarks {decisionModal.action === 'reject' ? '*' : '(optional)'}
            </label>
            <textarea
              id="leave-remarks"
              rows={3}
              required={decisionModal.action === 'reject'}
              value={remarks}
              onChange={(e) => setRemarks(e.target.value)}
              placeholder="Enter approval or rejection notes..."
              className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-2 focus:outline-blue-700"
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
              disabled={submitting}
              className={`rounded-lg px-4 py-2 text-sm font-semibold text-white disabled:opacity-60 ${
                decisionModal.action === 'approve'
                  ? 'bg-emerald-600 hover:bg-emerald-700'
                  : 'bg-rose-600 hover:bg-rose-700'
              }`}
            >
              {submitting
                ? 'Processing...'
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

