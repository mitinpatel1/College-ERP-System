const express = require('express');
const router = express.Router();
const {
  Payroll, Employee, User, Notification, createRecord, plain
} = require('../models');
const { authenticateToken, authorizeRoles } = require('../middleware/auth');

async function attachEmployee(slip) {
  const employee = await Employee.findOne({ id: slip.employee_id }).lean();
  return {
    ...plain(slip),
    first_name: employee?.first_name,
    last_name: employee?.last_name,
    department: employee?.department,
    position: employee?.position
  };
}

router.get('/', authenticateToken, async (req, res) => {
  const { month, year, employee_id } = req.query;
  const filter = {};
  if (req.user.role === 'Employee') {
    filter.employee_id = req.user.employee_id;
  } else if (employee_id) {
    filter.employee_id = Number(employee_id);
  }
  if (month) filter.month = parseInt(month, 10);
  if (year) filter.year = parseInt(year, 10);
  try {
    const slips = await Payroll.find(filter).sort({ year: -1, month: -1, employee_id: 1 }).lean();
    const employees = await Employee.find({
      id: { $in: slips.map(slip => slip.employee_id) }
    }).lean();
    const employeeMap = new Map(employees.map(employee => [employee.id, employee]));
    res.json(slips.map(slip => {
      const employee = employeeMap.get(slip.employee_id);
      return {
        ...plain(slip),
        first_name: employee?.first_name,
        last_name: employee?.last_name,
        department: employee?.department,
        position: employee?.position
      };
    }));
  } catch (err) {
    console.error('Fetch payroll error:', err);
    res.status(500).json({ error: 'Server error fetching payroll slips.' });
  }
});

router.post('/generate', authenticateToken, authorizeRoles('Admin', 'Manager'), async (req, res) => {
  const { employee_id, month, year, allowances, deductions } = req.body;
  if (!employee_id || !month || !year) {
    return res.status(400).json({ error: 'Employee ID, month, and year are required.' });
  }
  try {
    const employeeId = Number(employee_id);
    const monthValue = parseInt(month, 10);
    const yearValue = parseInt(year, 10);
    if (await Payroll.exists({ employee_id: employeeId, month: monthValue, year: yearValue })) {
      return res.status(400).json({ error: 'Payroll already generated for this period.' });
    }
    const employee = await Employee.findOne({ id: employeeId });
    if (!employee) return res.status(404).json({ error: 'Employee not found.' });
    const basicSalary = employee.salary || 3000;
    const allowanceValue = allowances ? parseFloat(allowances) : 0;
    const deductionValue = deductions ? parseFloat(deductions) : 0;
    const slip = await createRecord(Payroll, {
      employee_id: employeeId,
      month: monthValue,
      year: yearValue,
      basic_salary: basicSalary,
      allowances: allowanceValue,
      deductions: deductionValue,
      net_salary: basicSalary + allowanceValue - deductionValue,
      status: 'Draft'
    });
    res.status(201).json(await attachEmployee(slip));
  } catch (err) {
    console.error('Generate payroll error:', err);
    res.status(500).json({ error: 'Server error generating payroll slip.' });
  }
});

router.put('/:id', authenticateToken, authorizeRoles('Admin', 'Manager'), async (req, res) => {
  const { basic_salary, allowances, deductions, status } = req.body;
  try {
    const slip = await Payroll.findOne({ id: Number(req.params.id) });
    if (!slip) return res.status(404).json({ error: 'Payroll slip not found.' });
    const previousStatus = slip.status;
    slip.basic_salary = basic_salary ? parseFloat(basic_salary) : slip.basic_salary;
    if (allowances !== undefined) slip.allowances = parseFloat(allowances);
    if (deductions !== undefined) slip.deductions = parseFloat(deductions);
    slip.net_salary = slip.basic_salary + slip.allowances - slip.deductions;
    if (status) slip.status = status;
    if (slip.status === 'Paid' && previousStatus !== 'Paid') {
      slip.payment_date = new Date().toISOString().split('T')[0];
    }
    await slip.save();

    if (slip.status === 'Paid' && previousStatus !== 'Paid') {
      const employeeUser = await User.findOne({ employee_id: slip.employee_id }).select({ id: 1 });
      if (employeeUser) {
        await createRecord(Notification, {
          user_id: employeeUser.id,
          title: 'Payroll Disbursed',
          message: `Your salary for ${slip.month}/${slip.year} has been disbursed and marked as Paid.`,
          type: 'payroll_paid'
        });
      }
    }
    res.json(await attachEmployee(slip));
  } catch (err) {
    console.error('Update payroll error:', err);
    res.status(500).json({ error: 'Server error updating payroll slip.' });
  }
});

router.delete('/:id', authenticateToken, authorizeRoles('Admin'), async (req, res) => {
  try {
    const slip = await Payroll.findOne({ id: Number(req.params.id) });
    if (!slip) return res.status(404).json({ error: 'Payroll slip not found.' });
    if (slip.status === 'Paid') {
      return res.status(400).json({ error: 'Cannot delete a payroll slip that has already been paid.' });
    }
    await slip.deleteOne();
    res.json({ message: 'Payroll slip deleted successfully.' });
  } catch (err) {
    console.error('Delete payroll error:', err);
    res.status(500).json({ error: 'Server error deleting payroll slip.' });
  }
});

module.exports = router;
