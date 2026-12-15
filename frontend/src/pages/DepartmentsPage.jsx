import { useCallback, useEffect, useState } from 'react';
import { Building2, Plus, Pencil, Trash2, Users } from 'lucide-react';
import { useToast } from '../context/ToastContext';
import {
  createDepartmentApi,
  deleteDepartmentApi,
  getDepartmentsApi,
  updateDepartmentApi,
} from '../api/departmentApi';
import { getEmployeesApi } from '../api/employeeApi';
import LoadingSpinner from '../components/LoadingSpinner';
import EmptyState from '../components/EmptyState';
import ModalDialog from '../components/ModalDialog';
import ConfirmDialog from '../components/ConfirmDialog';
import StatusBadge from '../components/StatusBadge';

export default function DepartmentsPage() {
  const toast = useToast();

  const [departments, setDepartments] = useState([]);
  const [loading, setLoading] = useState(true);

  const [formOpen, setFormOpen] = useState(false);
  const [editingDept, setEditingDept] = useState(null);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const [membersModal, setMembersModal] = useState({ open: false, dept: null, members: [], loading: false });

  const loadDepartments = useCallback(async () => {
    setLoading(true);
    try {
      setDepartments(await getDepartmentsApi());
    } catch (err) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    loadDepartments();
  }, [loadDepartments]);

  const openCreate = () => {
    setEditingDept(null);
    setName('');
    setDescription('');
    setFormError('');
    setFormOpen(true);
  };

  const openEdit = (dept) => {
    setEditingDept(dept);
    setName(dept.department_name);
    setDescription(dept.description || '');
    setFormError('');
    setFormOpen(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFormError('');
    setSaving(true);
    try {
      if (editingDept) {
        await updateDepartmentApi(editingDept.id, {
          department_name: name.trim(),
          description: description.trim() || null,
        });
        toast.success('Department updated.');
      } else {
        await createDepartmentApi({
          department_name: name.trim(),
          description: description.trim() || null,
        });
        toast.success('Department created.');
      }
      setFormOpen(false);
      await loadDepartments();
    } catch (err) {
      setFormError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await deleteDepartmentApi(deleteTarget.id);
      toast.success(`Department "${deleteTarget.department_name}" deleted.`);
      setDeleteTarget(null);
      await loadDepartments();
    } catch (err) {
      toast.error(err.message);
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  };

  const openMembers = async (dept) => {
    setMembersModal({ open: true, dept, members: [], loading: true });
    try {
      const res = await getEmployeesApi({ departmentId: dept.id, limit: 100 });
      setMembersModal({ open: true, dept, members: res.employees, loading: false });
    } catch (err) {
      toast.error(err.message);
      setMembersModal({ open: false, dept: null, members: [], loading: false });
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">Department Management</h2>
          <p className="text-sm text-slate-500">
            Organize workforce units and inspect assigned department rosters.
          </p>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center gap-2 rounded-lg bg-blue-800 px-4 py-2.5 text-sm font-semibold text-white shadow-xs hover:bg-blue-900"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          Add Department
        </button>
      </div>

      {loading ? (
        <LoadingSpinner label="Loading departments..." />
      ) : departments.length === 0 ? (
        <EmptyState title="No departments configured" />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {departments.map((dept) => (
            <div
              key={dept.id}
              className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 shadow-xs"
            >
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-blue-50 text-blue-700">
                      <Building2 className="h-4 w-4" aria-hidden="true" />
                    </div>
                    <div>
                      <h3 className="text-sm font-semibold text-slate-900">
                        {dept.department_name}
                      </h3>
                      <p className="text-xs text-slate-500">
                        {dept.employee_count} {Number(dept.employee_count) === 1 ? 'employee' : 'employees'}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => openEdit(dept)}
                      aria-label={`Edit ${dept.department_name}`}
                      className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-blue-700"
                    >
                      <Pencil className="h-4 w-4" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(dept)}
                      aria-label={`Delete ${dept.department_name}`}
                      className="rounded-lg p-1.5 text-slate-500 hover:bg-rose-50 hover:text-rose-700"
                    >
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                </div>

                <p className="mt-3 text-sm text-slate-600">
                  {dept.description || 'No description provided.'}
                </p>
              </div>

              <div className="mt-5 border-t border-slate-100 pt-3">
                <button
                  type="button"
                  onClick={() => openMembers(dept)}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-700 hover:text-blue-800"
                >
                  <Users className="h-3.5 w-3.5" aria-hidden="true" />
                  View Department Employees
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Add / Edit Department Modal */}
      <ModalDialog
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editingDept ? 'Edit Department' : 'Create Department'}
      >
        {formError && (
          <div role="alert" className="mb-4 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-800">
            {formError}
          </div>
        )}
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="dept-name" className="block text-xs font-medium text-slate-700">
              Department Name <span className="text-rose-600">*</span>
            </label>
            <input
              id="dept-name"
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-2 focus:outline-blue-700"
            />
          </div>
          <div>
            <label htmlFor="dept-desc" className="block text-xs font-medium text-slate-700">
              Description
            </label>
            <textarea
              id="dept-desc"
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-2 focus:outline-blue-700"
            />
          </div>
          <div className="flex justify-end gap-2.5">
            <button
              type="button"
              onClick={() => setFormOpen(false)}
              className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-lg bg-blue-800 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-900 disabled:opacity-60"
            >
              {saving ? 'Saving...' : editingDept ? 'Save Changes' : 'Create Department'}
            </button>
          </div>
        </form>
      </ModalDialog>

      {/* Department Members Modal */}
      <ModalDialog
        open={membersModal.open}
        onClose={() => setMembersModal({ open: false, dept: null, members: [], loading: false })}
        title={membersModal.dept ? `${membersModal.dept.department_name} Roster` : 'Department Roster'}
        subtitle="Employees currently assigned to this department"
        maxWidthClass="max-w-xl"
      >
        {membersModal.loading ? (
          <LoadingSpinner label="Loading roster..." />
        ) : membersModal.members.length === 0 ? (
          <EmptyState title="No employees assigned" description="Assign employees to this department from Employee Management." />
        ) : (
          <ul className="divide-y divide-slate-100">
            {membersModal.members.map((m) => (
              <li key={m.id} className="flex items-center justify-between py-3">
                <div>
                  <p className="text-sm font-medium text-slate-900">{m.name}</p>
                  <p className="text-xs text-slate-500">
                    {m.designation} · {m.email}
                  </p>
                </div>
                <StatusBadge value={m.role} />
              </li>
            ))}
          </ul>
        )}
      </ModalDialog>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        loading={deleting}
        title="Delete Department"
        message={
          deleteTarget
            ? `Are you sure you want to delete "${deleteTarget.department_name}"? Departments with assigned employees cannot be deleted.`
            : ''
        }
        confirmLabel="Delete Department"
      />
    </div>
  );
}

