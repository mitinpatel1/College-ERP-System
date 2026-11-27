const express = require('express');
const router = express.Router();
const {
  Employee, User, Attendance, Leave, Payroll, Notification, createRecord, plain
} = require('../models');
const { authenticateToken, authorizeRoles } = require('../middleware/auth');

router.get('/', authenticateToken, async (req, res) => {
  try {
    const filter = ['Admin', 'Manager'].includes(req.user.role)
      ? {}
      : { status: { $in: ['Active', 'Leave'] } };
    const employees = await Employee.find(filter).sort({ first_name: 1 }).lean();
    res.json(employees.map(employee => {
      const result = plain(employee);
      if (req.user.role === 'Employee') delete result.salary;
      return result;
    }));
  } catch (err) {
    console.error('Fetch employees error:', err);
    res.status(500).json({ error: 'Server error fetching employees list.' });
  }
});

router.get('/:id', authenticateToken, async (req, res) => {
  const id = Number(req.params.id);
  if (req.user.role === 'Employee' && req.user.employee_id !== id) {
    return res.status(403).json({ error: 'Access denied. You can only view your own profile.' });
  }
  try {
    const employee = await Employee.findOne({ id }).lean();
    if (!employee) return res.status(404).json({ error: 'Employee not found.' });
    res.json(plain(employee));
  } catch (err) {
    console.error('Fetch employee error:', err);
    res.status(500).json({ error: 'Server error fetching employee.' });
  }
});

router.post('/', authenticateToken, authorizeRoles('Admin', 'Manager'), async (req, res) => {
  const { first_name, last_name, email, phone, department, position, hire_date, salary, photo_url } = req.body;
  if (!first_name || !last_name || !email) {
    return res.status(400).json({ error: 'First name, last name, and email are required.' });
  }
  try {
    if (await Employee.exists({ email })) {
      return res.status(400).json({ error: 'An employee with this email already exists.' });
    }
    const employee = await createRecord(Employee, {
      first_name,
      last_name,
      email,
      phone: phone || '',
      department: department || 'General',
      position: position || 'Staff',
      hire_date: hire_date || new Date().toISOString().split('T')[0],
      salary: salary ? parseFloat(salary) : 3000,
      status: 'Active',
      photo_url: photo_url || ''
    });
    res.status(201).json(plain(employee));
  } catch (err) {
    console.error('Create employee error:', err);
    res.status(500).json({ error: 'Server error creating employee record.' });
  }
});

router.put('/:id', authenticateToken, async (req, res) => {
  const id = Number(req.params.id);
  const isSelf = req.user.employee_id === id;
  const isManagerial = ['Admin', 'Manager'].includes(req.user.role);
  if (!isSelf && !isManagerial) {
    return res.status(403).json({ error: 'Access denied. Unauthorized to edit this employee.' });
  }
  const { first_name, last_name, email, phone, department, position, hire_date, salary, status, photo_url } = req.body;

  try {
    const employee = await Employee.findOne({ id });
    if (!employee) return res.status(404).json({ error: 'Employee not found.' });

    if (isManagerial) {
      if (email && email !== employee.email && await Employee.exists({ email, id: { $ne: id } })) {
        return res.status(400).json({ error: 'An employee with this email already exists.' });
      }
      Object.assign(employee, {
        first_name: first_name || employee.first_name,
        last_name: last_name || employee.last_name,
        email: email || employee.email,
        phone: phone !== undefined ? phone : employee.phone,
        department: department || employee.department,
        position: position || employee.position,
        hire_date: hire_date || employee.hire_date,
        salary: salary ? parseFloat(salary) : employee.salary,
        status: status || employee.status,
        photo_url: photo_url !== undefined ? photo_url : employee.photo_url
      });
    } else {
      employee.phone = phone !== undefined ? phone : employee.phone;
      employee.photo_url = photo_url !== undefined ? photo_url : employee.photo_url;
    }
    await employee.save();
    res.json(plain(employee));
  } catch (err) {
    console.error('Update employee error:', err);
    res.status(500).json({ error: 'Server error updating employee.' });
  }
});

router.delete('/:id', authenticateToken, authorizeRoles('Admin'), async (req, res) => {
  const id = Number(req.params.id);
  try {
    const result = await Employee.deleteOne({ id });
    if (result.deletedCount === 0) return res.status(404).json({ error: 'Employee not found.' });
    const linkedUsers = await User.find({ employee_id: id }).select({ id: 1 }).lean();
    const linkedUserIds = linkedUsers.map(user => user.id);
    await User.deleteMany({ employee_id: id });
    await Promise.all([
      Notification.deleteMany({ user_id: { $in: linkedUserIds } }),
      Leave.updateMany({ approved_by: { $in: linkedUserIds } }, { $set: { approved_by: null } })
    ]);
    await Promise.all([
      Attendance.deleteMany({ employee_id: id }),
      Leave.deleteMany({ employee_id: id }),
      Payroll.deleteMany({ employee_id: id })
    ]);
    res.json({ message: 'Employee and linked user account deleted successfully.' });
  } catch (err) {
    console.error('Delete employee error:', err);
    res.status(500).json({ error: 'Server error deleting employee.' });
  }
});

module.exports = router;
