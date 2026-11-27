const express = require('express');
const router = express.Router();
const { Attendance, Employee, createRecord, plain } = require('../models');
const { authenticateToken } = require('../middleware/auth');

router.get('/', authenticateToken, async (req, res) => {
  const { date, employee_id } = req.query;
  const filter = {};
  if (req.user.role === 'Employee') {
    filter.employee_id = req.user.employee_id;
  } else if (employee_id) {
    filter.employee_id = Number(employee_id);
  }
  if (date) filter.date = date;
  try {
    const records = await Attendance.find(filter).sort({ date: -1, check_in: -1 }).lean();
    const employeeIds = [...new Set(records.map(record => record.employee_id))];
    const employees = await Employee.find({ id: { $in: employeeIds } }).lean();
    const employeesById = new Map(employees.map(employee => [employee.id, employee]));
    res.json(records.map(record => {
      const employee = employeesById.get(record.employee_id);
      return {
        ...plain(record),
        first_name: employee?.first_name,
        last_name: employee?.last_name,
        department: employee?.department,
        position: employee?.position
      };
    }));
  } catch (err) {
    console.error('Fetch attendance error:', err);
    res.status(500).json({ error: 'Server error fetching attendance logs.' });
  }
});

router.get('/today', authenticateToken, async (req, res) => {
  if (!req.user.employee_id) {
    return res.status(400).json({ error: 'User is not linked to an employee profile.' });
  }
  try {
    const today = new Date().toISOString().split('T')[0];
    const record = await Attendance.findOne({ employee_id: req.user.employee_id, date: today }).lean();
    res.json(plain(record));
  } catch (err) {
    console.error('Fetch today attendance error:', err);
    res.status(500).json({ error: 'Server error fetching status.' });
  }
});

router.post('/check-in', authenticateToken, async (req, res) => {
  if (!req.user.employee_id) {
    return res.status(400).json({ error: 'User is not linked to an employee profile.' });
  }
  const now = new Date();
  const today = now.toISOString().split('T')[0];
  const checkInTime = now.toTimeString().split(' ')[0];
  const status = now.getHours() > 9 || (now.getHours() === 9 && now.getMinutes() > 15)
    ? 'Late'
    : 'Present';
  try {
    if (await Attendance.exists({ employee_id: req.user.employee_id, date: today })) {
      return res.status(400).json({ error: 'Already checked in for today.' });
    }
    const record = await createRecord(Attendance, {
      employee_id: req.user.employee_id,
      date: today,
      check_in: checkInTime,
      status
    });
    res.status(201).json(plain(record));
  } catch (err) {
    console.error('Check-in error:', err);
    res.status(500).json({ error: 'Server error checking in.' });
  }
});

router.post('/check-out', authenticateToken, async (req, res) => {
  if (!req.user.employee_id) {
    return res.status(400).json({ error: 'User is not linked to an employee profile.' });
  }
  const now = new Date();
  const today = now.toISOString().split('T')[0];
  const checkOutTime = now.toTimeString().split(' ')[0];
  try {
    const record = await Attendance.findOne({ employee_id: req.user.employee_id, date: today });
    if (!record) return res.status(400).json({ error: 'You must check-in first.' });
    if (record.check_out) return res.status(400).json({ error: 'Already checked out for today.' });
    const checkInDate = new Date(`${today}T${record.check_in}`);
    const checkOutDate = new Date(`${today}T${checkOutTime}`);
    record.check_out = checkOutTime;
    record.work_hours = Math.round(((checkOutDate - checkInDate) / (1000 * 60 * 60)) * 100) / 100;
    await record.save();
    res.json(plain(record));
  } catch (err) {
    console.error('Check-out error:', err);
    res.status(500).json({ error: 'Server error checking out.' });
  }
});

module.exports = router;
