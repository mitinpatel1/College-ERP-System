const express = require('express');
const router = express.Router();
const {
  Leave, Employee, User, createRecord, plain, notifyUsers
} = require('../models');
const { authenticateToken, authorizeRoles } = require('../middleware/auth');

router.get('/', authenticateToken, async (req, res) => {
  try {
    const filter = req.user.role === 'Employee' ? { employee_id: req.user.employee_id } : {};
    const leaves = await Leave.find(filter).sort({ id: -1 }).lean();
    const employeeIds = [...new Set(leaves.map(leave => leave.employee_id))];
    const employees = await Employee.find({ id: { $in: employeeIds } }).lean();
    const employeeMap = new Map(employees.map(employee => [employee.id, employee]));
    res.json(leaves.map(leave => {
      const employee = employeeMap.get(leave.employee_id);
      return {
        ...plain(leave),
        first_name: employee?.first_name,
        last_name: employee?.last_name,
        department: employee?.department,
        position: employee?.position
      };
    }));
  } catch (err) {
    console.error('Fetch leaves error:', err);
    res.status(500).json({ error: 'Server error fetching leave requests.' });
  }
});

router.post('/', authenticateToken, async (req, res) => {
  if (!req.user.employee_id) {
    return res.status(400).json({ error: 'User is not linked to an employee profile.' });
  }
  const { type, start_date, end_date, reason } = req.body;
  if (!type || !start_date || !end_date) {
    return res.status(400).json({ error: 'Type, start date, and end date are required.' });
  }
  try {
    const leave = await createRecord(Leave, {
      employee_id: req.user.employee_id,
      type,
      start_date,
      end_date,
      reason: reason || '',
      status: 'Pending'
    });
    const employee = await Employee.findOne({ id: req.user.employee_id });
    const employeeName = employee ? `${employee.first_name} ${employee.last_name}` : 'Employee';
    await notifyUsers(['Admin', 'Manager'], 'New Leave Request',
      `Leave request submitted by ${employeeName} (${type}).`, 'leave_request');
    res.status(201).json(plain(leave));
  } catch (err) {
    console.error('Submit leave error:', err);
    res.status(500).json({ error: 'Server error submitting leave request.' });
  }
});

router.put('/:id/status', authenticateToken, authorizeRoles('Admin', 'Manager'), async (req, res) => {
  const { status } = req.body;
  if (!['Approved', 'Rejected'].includes(status)) {
    return res.status(400).json({ error: 'Invalid status. Must be Approved or Rejected.' });
  }
  try {
    const leave = await Leave.findOne({ id: Number(req.params.id) });
    if (!leave) return res.status(404).json({ error: 'Leave request not found.' });
    leave.status = status;
    leave.approved_by = req.user.id;
    await leave.save();

    if (status === 'Approved') {
      const today = new Date().toISOString().split('T')[0];
      if (today >= leave.start_date && today <= leave.end_date) {
        await Employee.updateOne({ id: leave.employee_id }, { $set: { status: 'Leave' } });
      }
    }
    const targetUser = await User.findOne({ employee_id: leave.employee_id }).select({ id: 1 });
    if (targetUser) {
      await createRecord(Notification, {
        user_id: targetUser.id,
        title: 'Leave Request Updated',
        message: `Your leave request for ${leave.start_date} has been ${status.toLowerCase()}.`,
        type: 'leave_update'
      });
    }
    res.json({ message: `Leave request has been ${status.toLowerCase()}.` });
  } catch (err) {
    console.error('Update leave status error:', err);
    res.status(500).json({ error: 'Server error updating status.' });
  }
});

router.delete('/:id', authenticateToken, async (req, res) => {
  try {
    const leave = await Leave.findOne({ id: Number(req.params.id) });
    if (!leave) return res.status(404).json({ error: 'Leave request not found.' });
    if (req.user.role === 'Employee') {
      if (leave.employee_id !== req.user.employee_id) {
        return res.status(403).json({ error: 'Access denied. You can only delete your own requests.' });
      }
      if (leave.status !== 'Pending') {
        return res.status(400).json({ error: 'You can only cancel pending leave requests.' });
      }
    }
    await leave.deleteOne();
    res.json({ message: 'Leave request deleted/cancelled successfully.' });
  } catch (err) {
    console.error('Delete leave request error:', err);
    res.status(500).json({ error: 'Server error deleting leave request.' });
  }
});

module.exports = router;
