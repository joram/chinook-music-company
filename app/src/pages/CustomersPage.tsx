import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { CrudListPage } from '../components/CrudListPage';
import { FormField } from '../components/EntityFormDialog';
import { customersApi, employeesApi } from '../services/api';
import { Customer, Employee } from '../types';

const loadCustomers = () => customersApi.getAll(0, 5000);

export const CustomersPage: React.FC = () => {
  const navigate = useNavigate();
  const [employees, setEmployees] = useState<Employee[]>([]);

  useEffect(() => {
    employeesApi.getAll(0, 1000).then(setEmployees).catch((e) => console.error('Error fetching employees:', e));
  }, []);

  const fields: FormField[] = [
    { name: 'first_name', label: 'First name', required: true, maxLength: 40, half: true },
    { name: 'last_name', label: 'Last name', required: true, maxLength: 20, half: true },
    { name: 'email', label: 'Email', type: 'email', required: true, maxLength: 60 },
    { name: 'company', label: 'Company', maxLength: 80 },
    { name: 'phone', label: 'Phone', maxLength: 24, half: true },
    { name: 'fax', label: 'Fax', maxLength: 24, half: true },
    { name: 'address', label: 'Address', maxLength: 70 },
    { name: 'city', label: 'City', maxLength: 40, half: true },
    { name: 'state', label: 'State / province', maxLength: 40, half: true },
    { name: 'country', label: 'Country', maxLength: 40, half: true },
    { name: 'postal_code', label: 'Postal code', maxLength: 10, half: true },
    {
      name: 'support_rep_id',
      label: 'Support rep',
      type: 'select',
      options: employees.map((e) => ({ value: e.employee_id, label: `${e.first_name} ${e.last_name}` })),
    },
  ];

  return (
    <CrudListPage<Customer>
      title="Customers"
      subtitle="Select a customer to see their contact details and purchase history."
      noun="customer"
      columns={[
        { id: 'customer_id', label: 'ID', minWidth: 50, width: 80, align: 'right' },
        { id: 'first_name', label: 'First name', minWidth: 120 },
        { id: 'last_name', label: 'Last name', minWidth: 120 },
        { id: 'email', label: 'Email', minWidth: 200 },
        { id: 'city', label: 'City', minWidth: 100 },
        { id: 'country', label: 'Country', minWidth: 100 },
      ]}
      load={loadCustomers}
      api={customersApi}
      idOf={(c) => c.customer_id}
      labelOf={(c) => `${c.first_name} ${c.last_name}`}
      fields={fields}
      onRowClick={(c) => navigate(`/customers/${c.customer_id}`)}
      defaultSort={{ column: 'last_name', direction: 'asc' }}
      searchPlaceholder="Search name, email, city or country"
      deleteNote="Customers with invoices can't be deleted."
    />
  );
};
