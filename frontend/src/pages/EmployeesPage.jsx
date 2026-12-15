import { useCallback, useEffect, useState } from 'react';
import { Plus, Search, Pencil, Trash2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import {
  createEmployeeApi,
  deleteEmployeeApi,
  getEmployeesApi,
  updateEmployeeApi,
} from '../api/employeeApi';
import { getDepartmentsApi } from '../api/departmentApi';
import StatusBadge from '../components/StatusBadge';
import LoadingSpinner from '../components/LoadingSpinner';
import EmptyState from '../components/EmptyState';
import Pagination from '../components/Pagination';
import ModalDialog from '../components/ModalDialog';
import ConfirmDialog from '../components/ConfirmDialog';
import { formatDate, getTodayInputValue } from '../utils/dateFormat';

const INITIAL_FORM = {
  name: '',
  email: '',
  password: '',
  role: 'employee',
  department_id: '',
  manager_id: '',
  phone: '',
  designation: '',
  joining_date: getTodayInputValue(),
};

export default function EmployeesPage() {
  const { user } = useAuth();
  const toast = useToast();
  const isAdmin = user?.role === 'admin';

  const [employees, setEmployees] = useState([]);
  const [pagination, setPagination] = useState(null);
  const [departments, setDepartments] = useState([]);
  const [managers, setManagers] = useState([]);
  const [loading, setLoading] = useState(true);

  // Filters
  const [search, setSearch] = useState('');
  const [departmentId, setDepartmentId] = useState('');
  const [role, setRole] = useState('');
  const [page, setPage] = useState(1);

  // Modals
  const [formOpen, setFormOpen] = useState(false);
  const [editingEmployee, setEditingEmployee] = useState(null);
  const [formData, setFormData] = useState(INITIAL_FORM);
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const loadEmployees = useCallback(async () => {
    setLoading(true);
    try {
      const res = await getEmployeesApi({
        search: search.trim() || undefined,
        departmentId: departmentId || undefined,
        role: role || undefined,
        page,
        limit: 10,
      });
      setEmployees(res.employees);
      setPagination(res.pagination);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  }, [search, departmentId, role, page, toast]);

  const loadReferenceData = useCallback(async () => {
    try {
      const depts = await getDepartmentsApi();
      setDepartments(depts);
      if (isAdmin) {
        const [mgrRes, adminRes] = await Promise.all([
          getEmployeesApi({ role: 'manager', limit: 100 }),
          getEmployeesApi({ role: 'admin', limit: 100 }),
        ]);
        setManagers([...adminRes.employees, ...mgrRes.employees]);
      }
    } catch {
      // Non-critical reference fetch failure handled via main list
    }
  }, [isAdmin]);

  useEffect(() => {
    loadEmployees();
  }, [loadEmployees]);

  useEffect(() => {
    loadReferenceData();
  }, [loadReferenceData]);

  const openCreateModal = () => {
    setEditingEmployee(null);
    setFormData(INITIAL_FORM);
    setFormError('');
    setFormOpen(true);
  };

  const openEditModal = (emp) => {
    setEditingEmployee(emp);
    setFormData({
      name: emp.name || '',
      email: emp.email || '',
      password: '',
      role: emp.role || 'employee',
      department_id: emp.department_id ? String(emp.department_id) : '',
      manager_id: emp.manager_id ? String(emp.manager_id) : '',
      phone: emp.phone || '',
      designation: emp.designation || '',
      joining_date: emp.joining_date ? String(emp.joining_date).slice(0, 10) : '',
    });
    setFormError('');
    setFormOpen(true);
  };

  const handleFormSubmit = async (e) => {
    e.preventDefault();
    setFormError('');
    setSaving(true);

    try {
      const payload = {
        name: formData.name.trim(),
        email: formData.email.trim(),
        role: formData.role,
        department_id: formData.department_id ? Number(formData.department_id) : null,
        manager_id: formData.manager_id ? Number(formData.manager_id) : null,
        phone: formData.phone.trim() || null,
        designation: formData.designation.trim(),
        joining_date: formData.joining_date,
      };
      if (formData.password) {
        payload.password = formData.password;
      }

      if (editingEmployee) {
        await updateEmployeeApi(editingEmployee.id, payload);
        toast.success('Employee record updated.');
      } else {
        await createEmployeeApi(payload);
        toast.success('Employee created and leave balances initialized.');
      }

      setFormOpen(false);
      await Promise.all([loadEmployees(), loadReferenceData()]);
    } catch (err) {
      setFormError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await deleteEmployeeApi(deleteTarget.id);
      toast.success(`${deleteTarget.name} removed from directory.`);
      setDeleteTarget(null);
      await loadEmployees();
    } catch (err) {
      toast.error(err.message);
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Header & Action */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">
            {isAdmin ? 'Employee Management' : 'Assigned Team Members'}
          </h2>
          <p className="text-sm text-slate-500">
            {isAdmin
              ? 'Create, update, assign departments and reporting managers across the organization.'
              : 'Employees reporting directly to you.'}
          </p>
        </div>
        {isAdmin && (
          <button
            type="button"
            onClick={openCreateModal}
            className="inline-flex items-center gap-2 rounded-lg bg-blue-800 px-4 py-2.5 text-sm font-semibold text-white shadow-xs hover:bg-blue-900"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            Add Employee
          </button>
        )}
      </div>

      {/* Filters */}
      <search>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            setPage(1);
            loadEmployees();
          }}
          className="grid gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-xs sm:grid-cols-2 lg:grid-cols-4"
        >
          <div className="relative lg:col-span-2">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <input
              type="search"
              aria-label="Search employees"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search by name, email, or designation..."
              className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-2 focus:outline-blue-700"
            />
          </div>

          <select
            aria-label="Filter by department"
            value={departmentId}
            onChange={(e) => {
              setDepartmentId(e.target.value);
              setPage(1);
            }}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 focus:outline-2 focus:outline-blue-700"
          >
            <option value="">All Departments</option>
            {departments.map((d) => (
              <option key={d.id} value={d.id}>
                {d.department_name}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by role"
            value={role}
            onChange={(e) => {
              setRole(e.target.value);
              setPage(1);
            }}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 focus:outline-2 focus:outline-blue-700"
          >
            <option value="">All Roles</option>
            <option value="admin">Admin</option>
            <option value="manager">Manager</option>
            <option value="employee">Employee</option>
          </select>
        </form>
      </search>

      {/* Table */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs">
        {loading ? (
          <LoadingSpinner label="Loading employees..." />
        ) : employees.length === 0 ? (
          <div className="p-6">
            <EmptyState
              title="No employees match your filters"
              description="Adjust your search criteria or add a new employee record."
            />
          </div>
        ) : (
          <>
            <div tabIndex={0} role="region" aria-label="Employees table" className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500">
                  <tr>
                    <th className="px-5 py-3.5 font-medium">Employee</th>
                    <th className="px-4 py-3.5 font-medium">Role</th>
                    <th className="px-4 py-3.5 font-medium">Department</th>
                    <th className="px-4 py-3.5 font-medium">Manager</th>
                    <th className="px-4 py-3.5 font-medium">Joined</th>
                    {isAdmin && <th className="px-5 py-3.5 text-right font-medium">Actions</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {employees.map((emp) => (
                    <tr key={emp.id} className="hover:bg-slate-50/70">
                      <td className="px-5 py-3.5">
                        <p className="font-medium text-slate-900">{emp.name}</p>
                        <p className="text-xs text-slate-500">
                          {emp.email} · {emp.designation}
                        </p>
                      </td>
                      <td className="px-4 py-3.5">
                        <StatusBadge value={emp.role} />
                      </td>
                      <td className="px-4 py-3.5 text-slate-700">
                        {emp.department_name || 'Unassigned'}
                      </td>
                      <td className="px-4 py-3.5 text-slate-600">{emp.manager_name || '—'}</td>
                      <td className="px-4 py-3.5 text-xs text-slate-500 whitespace-nowrap">
                        {formatDate(emp.joining_date)}
                      </td>
                      {isAdmin && (
                        <td className="px-5 py-3.5 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => openEditModal(emp)}
                              aria-label={`Edit ${emp.name}`}
                              className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-100 hover:text-blue-700"
                            >
                              <Pencil className="h-4 w-4" aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              disabled={emp.id === user?.id}
                              onClick={() => setDeleteTarget(emp)}
                              aria-label={`Delete ${emp.name}`}
                              className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-rose-50 hover:text-rose-700 disabled:cursor-not-allowed disabled:opacity-40"
                            >
                              <Trash2 className="h-4 w-4" aria-hidden="true" />
                            </button>
                          </div>
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Pagination pagination={pagination} onPageChange={setPage} />
          </>
        )}
      </div>

      {/* Add / Edit Modal */}
      <ModalDialog
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editingEmployee ? 'Edit Employee' : 'Add New Employee'}
        subtitle={
          editingEmployee
            ? 'Update organizational assignment, role, or contact details.'
            : 'Default Annual (15d), Sick (10d), and Casual (7d) balances will be provisioned automatically.'
        }
        maxWidthClass="max-w-xl"
      >
        {formError && (
          <div role="alert" className="mb-4 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-800">
            {formError}
          </div>
        )}

        <form onSubmit={handleFormSubmit} className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="emp-name" className="block text-xs font-medium text-slate-700">
              Full Name <span className="text-rose-600">*</span>
            </label>
            <input
              id="emp-name"
              type="text"
              required
              value={formData.name}
              onChange={(e) => setFormData((p) => ({ ...p, name: e.target.value }))}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-2 focus:outline-blue-700"
            />
          </div>

          <div>
            <label htmlFor="emp-email" className="block text-xs font-medium text-slate-700">
              Work Email <span className="text-rose-600">*</span>
            </label>
            <input
              id="emp-email"
              type="email"
              required
              value={formData.email}
              onChange={(e) => setFormData((p) => ({ ...p, email: e.target.value }))}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-2 focus:outline-blue-700"
            />
          </div>

          <div>
            <label htmlFor="emp-password" className="block text-xs font-medium text-slate-700">
              Password {editingEmployee ? '(leave blank to keep)' : <span className="text-rose-600">*</span>}
            </label>
            <input
              id="emp-password"
              type="password"
              required={!editingEmployee}
              minLength={8}
              value={formData.password}
              onChange={(e) => setFormData((p) => ({ ...p, password: e.target.value }))}
              placeholder="Minimum 8 characters"
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-2 focus:outline-blue-700"
            />
          </div>

          <div>
            <label htmlFor="emp-role" className="block text-xs font-medium text-slate-700">
              Role <span className="text-rose-600">*</span>
            </label>
            <select
              id="emp-role"
              value={formData.role}
              onChange={(e) => setFormData((p) => ({ ...p, role: e.target.value }))}
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:outline-2 focus:outline-blue-700"
            >
              <option value="employee">Employee</option>
              <option value="manager">Manager</option>
              <option value="admin">Admin</option>
            </select>
          </div>

          <div>
            <label htmlFor="emp-dept" className="block text-xs font-medium text-slate-700">
              Department
            </label>
            <select
              id="emp-dept"
              value={formData.department_id}
              onChange={(e) => setFormData((p) => ({ ...p, department_id: e.target.value }))}
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:outline-2 focus:outline-blue-700"
            >
              <option value="">Unassigned</option>
              {departments.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.department_name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="emp-mgr" className="block text-xs font-medium text-slate-700">
              Reporting Manager
            </label>
            <select
              id="emp-mgr"
              value={formData.manager_id}
              onChange={(e) => setFormData((p) => ({ ...p, manager_id: e.target.value }))}
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:outline-2 focus:outline-blue-700"
            >
              <option value="">No manager</option>
              {managers
                .filter((m) => !editingEmployee || m.id !== editingEmployee.id)
                .map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name} ({m.role})
                  </option>
                ))}
            </select>
          </div>

          <div>
            <label htmlFor="emp-designation" className="block text-xs font-medium text-slate-700">
              Designation <span className="text-rose-600">*</span>
            </label>
            <input
              id="emp-designation"
              type="text"
              required
              value={formData.designation}
              onChange={(e) => setFormData((p) => ({ ...p, designation: e.target.value }))}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-2 focus:outline-blue-700"
            />
          </div>

          <div>
            <label htmlFor="emp-phone" className="block text-xs font-medium text-slate-700">
              Phone
            </label>
            <input
              id="emp-phone"
              type="tel"
              value={formData.phone}
              onChange={(e) => setFormData((p) => ({ ...p, phone: e.target.value }))}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-2 focus:outline-blue-700"
            />
          </div>

          <div className="sm:col-span-2">
            <label htmlFor="emp-joining" className="block text-xs font-medium text-slate-700">
              Joining Date <span className="text-rose-600">*</span>
            </label>
            <input
              id="emp-joining"
              type="date"
              required
              value={formData.joining_date}
              onChange={(e) => setFormData((p) => ({ ...p, joining_date: e.target.value }))}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-2 focus:outline-blue-700"
            />
          </div>

          <div className="mt-2 flex justify-end gap-2.5 sm:col-span-2">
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
              {saving ? 'Saving...' : editingEmployee ? 'Save Changes' : 'Create Employee'}
            </button>
          </div>
        </form>
      </ModalDialog>

      {/* Delete Confirmation */}
      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
        loading={deleting}
        title="Delete Employee Record"
        message={
          deleteTarget
            ? `Are you sure you want to delete ${deleteTarget.name}? Employees with leave requests or approval audit history cannot be deleted to preserve relational integrity.`
            : ''
        }
        confirmLabel="Delete Employee"
      />
    </div>
  );
}

