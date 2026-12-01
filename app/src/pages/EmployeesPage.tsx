import React, { useEffect, useState } from 'react';
import { CrudListPage } from '../components/CrudListPage';
import { FormField } from '../components/EntityFormDialog';
import { employeesApi } from '../services/api';
import { Employee } from '../types';


const employeeFields = (employees: Employee[], editing: Employee | null): FormField[] => [
  { name: 'first_name', label: 'First name', required: true, maxLength: 20, half: true },
  { name: 'last_name', label: 'Last name', required: true, maxLength: 20, half: true },
  { name: 'title', label: 'Title', maxLength: 30, half: true },
  {
    name: 'reports_to',
    label: 'Reports to',
    type: 'select',
    half: true,
    // Anyone but themselves.
    options: employees
      .filter((e) => e.employee_id !== editing?.employee_id)
      .map((e) => ({ value: e.employee_id, label: `${e.first_name} ${e.last_name}` })),
  },
  { name: 'email', label: 'Email', type: 'email', maxLength: 60 },
  { name: 'phone', label: 'Phone', maxLength: 24, half: true },
  { name: 'fax', label: 'Fax', maxLength: 24, half: true },
  { name: 'birth_date', label: 'Birth date', type: 'date', half: true },
  { name: 'hire_date', label: 'Hire date', type: 'date', half: true },
  { name: 'address', label: 'Address', maxLength: 70 },
  { name: 'city', label: 'City', maxLength: 40, half: true },
  { name: 'state', label: 'State / province', maxLength: 40, half: true },
  { name: 'country', label: 'Country', maxLength: 40, half: true },
  { name: 'postal_code', label: 'Postal code', maxLength: 10, half: true },
];

export const EmployeesPage: React.FC = () => {
  // Everyone, for the "Reports to" picker (the table shows one page at a time).
  const [employees, setEmployees] = useState<Employee[]>([]);
  useEffect(() => {
    employeesApi.getAll(0, 1000).then(setEmployees).catch((e) => console.error('Error fetching employees:', e));
  }, []);

  return (
    <CrudListPage<Employee>
      title="Employees"
      subtitle="Staff directory."
      noun="employee"
      columns={[
        { id: 'employee_id', label: 'ID', minWidth: 50, width: 80, align: 'right' },
        { id: 'first_name', label: 'First name', minWidth: 120 },
        { id: 'last_name', label: 'Last name', minWidth: 120 },
        { id: 'title', label: 'Title', minWidth: 150 },
        { id: 'email', label: 'Email', minWidth: 200 },
        { id: 'city', label: 'City', minWidth: 100 },
      ]}
      api={employeesApi}
      idOf={(e) => e.employee_id}
      labelOf={(e) => `${e.first_name} ${e.last_name}`}
      fields={(editing) => employeeFields(employees, editing)}
      searchPlaceholder="Search employees"
      deleteNote="Employees who manage staff or support customers can't be deleted."
    />
  );
};
