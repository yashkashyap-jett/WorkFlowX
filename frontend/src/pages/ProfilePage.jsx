import { useEffect, useState } from 'react';
import { Mail, Phone, Building2, UserCheck, Calendar } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { getEmployeeByIdApi } from '../api/employeeApi';
import StatusBadge from '../components/StatusBadge';
import LoadingSpinner from '../components/LoadingSpinner';
import { formatDate } from '../utils/dateFormat';

export default function ProfilePage() {
  const { user } = useAuth();
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!user?.id) return;
    let active = true;
    setLoading(true);
    getEmployeeByIdApi(user.id)
      .then((data) => {
        if (active) setProfile(data);
      })
      .catch((err) => {
        if (active) setError(err.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [user?.id]);

  if (loading) return <LoadingSpinner label="Loading profile..." />;
  if (error) {
    return (
      <div className="rounded-xl border border-rose-200 bg-rose-50 p-5 text-sm text-rose-800">
        {error}
      </div>
    );
  }
  if (!profile) return null;

  return (
    <div className="space-y-6">
      <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-100 pb-5">
          <div>
            <h2 className="text-xl font-semibold text-slate-900">{profile.name}</h2>
            <p className="mt-0.5 text-sm text-slate-600">{profile.designation}</p>
          </div>
          <StatusBadge value={profile.role} />
        </div>

        <dl className="mt-5 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          <div className="flex items-start gap-3">
            <Mail className="mt-0.5 h-4 w-4 text-slate-400" aria-hidden="true" />
            <div>
              <dt className="text-xs font-medium text-slate-500">Email</dt>
              <dd className="text-sm font-medium text-slate-900">{profile.email}</dd>
            </div>
          </div>
          <div className="flex items-start gap-3">
            <Phone className="mt-0.5 h-4 w-4 text-slate-400" aria-hidden="true" />
            <div>
              <dt className="text-xs font-medium text-slate-500">Phone</dt>
              <dd className="text-sm font-medium text-slate-900">{profile.phone || 'Not provided'}</dd>
            </div>
          </div>
          <div className="flex items-start gap-3">
            <Building2 className="mt-0.5 h-4 w-4 text-slate-400" aria-hidden="true" />
            <div>
              <dt className="text-xs font-medium text-slate-500">Department</dt>
              <dd className="text-sm font-medium text-slate-900">
                {profile.department_name || 'Unassigned'}
              </dd>
            </div>
          </div>
          <div className="flex items-start gap-3">
            <UserCheck className="mt-0.5 h-4 w-4 text-slate-400" aria-hidden="true" />
            <div>
              <dt className="text-xs font-medium text-slate-500">Reporting Manager</dt>
              <dd className="text-sm font-medium text-slate-900">
                {profile.manager_name || 'None'}
              </dd>
            </div>
          </div>
          <div className="flex items-start gap-3">
            <Calendar className="mt-0.5 h-4 w-4 text-slate-400" aria-hidden="true" />
            <div>
              <dt className="text-xs font-medium text-slate-500">Joining Date</dt>
              <dd className="text-sm font-medium text-slate-900">
                {formatDate(profile.joining_date)}
              </dd>
            </div>
          </div>
        </dl>
      </section>

      <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
        <h3 className="text-sm font-semibold text-slate-900">Leave Balance Entitlement</h3>
        <div className="mt-4 grid gap-4 sm:grid-cols-3">
          {(profile.leave_balances || []).map((bal) => (
            <div key={bal.id} className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
              <div className="flex items-center justify-between">
                <StatusBadge value={bal.leave_type} />
                <span className="text-lg font-bold text-slate-900">{bal.remaining_days}d</span>
              </div>
              <p className="mt-2 text-xs text-slate-500">
                Allocated: {bal.total_days} days · Used: {bal.used_days} days
              </p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

