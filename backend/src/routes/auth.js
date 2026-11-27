const express = require('express');
const router = express.Router();
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const {
  User,
  Employee,
  Notification,
  createRecord,
  plain
} = require('../models');
const { authenticateToken } = require('../middleware/auth');

const JWT_SECRET = process.env.JWT_SECRET || 'supersecretkeyerp_system_12345';

router.post('/login', async (req, res) => {
  const { username, password } = req.body;
  if (!username || !password) {
    return res.status(400).json({ error: 'Username and password are required.' });
  }

  try {
    const user = await User.findOne({ $or: [{ username }, { email: username }] });
    if (!user || !(await bcrypt.compare(password, user.password))) {
      return res.status(400).json({ error: 'Invalid username or password.' });
    }

    const employee = user.employee_id
      ? await Employee.findOne({ id: user.employee_id })
      : null;
    const token = jwt.sign({
      id: user.id,
      username: user.username,
      role: user.role,
      employee_id: user.employee_id
    }, JWT_SECRET, { expiresIn: '24h' });

    res.json({
      token,
      user: {
        id: user.id,
        username: user.username,
        email: user.email,
        role: user.role,
        employee_id: user.employee_id,
        first_name: employee?.first_name || 'System',
        last_name: employee?.last_name || 'User',
        department: employee?.department || 'N/A',
        position: employee?.position || 'N/A'
      }
    });
  } catch (err) {
    console.error('Login error:', err);
    res.status(500).json({ error: 'Server error during login.' });
  }
});

router.post('/register', async (req, res) => {
  const { username, password, email, role, first_name, last_name, department, position, salary } = req.body;
  if (!username || !password || !email || !role || !first_name || !last_name) {
    return res.status(400).json({ error: 'All primary fields are required.' });
  }
  if (!['Admin', 'Manager', 'Employee'].includes(role)) {
    return res.status(400).json({ error: 'Invalid role.' });
  }

  let employee;
  let registeredUser;
  try {
    const existing = await User.findOne({ $or: [{ username }, { email }] });
    if (existing || await Employee.exists({ email })) {
      return res.status(400).json({ error: 'Username or email already exists.' });
    }

    employee = await createRecord(Employee, {
      first_name,
      last_name,
      email,
      department: department || 'General',
      position: position || 'Associate',
      salary: salary ? parseFloat(salary) : 3500,
      hire_date: new Date().toISOString().split('T')[0],
      status: 'Active'
    });
    const hashedPassword = await bcrypt.hash(password, 10);
    registeredUser = await createRecord(User, {
      username,
      password: hashedPassword,
      email,
      role,
      employee_id: employee.id
    });

    const admins = await User.find({ role: 'Admin' }).select({ id: 1 });
    if (admins.length) {
      await Promise.all(admins.map(admin => createRecord(Notification, {
        user_id: admin.id,
        title: 'New User Registered',
        message: `User ${username} (${role}) registered and employee profile was created.`,
        type: 'system'
      })));
    }
    res.status(201).json({ message: 'User registered successfully!' });
  } catch (err) {
    if (registeredUser) await User.deleteOne({ id: registeredUser.id }).catch(cleanupError => {
      console.error('Registration user cleanup error:', cleanupError);
    });
    if (employee) await Employee.deleteOne({ id: employee.id }).catch(cleanupError => {
      console.error('Registration cleanup error:', cleanupError);
    });
    console.error('Registration error:', err);
    res.status(500).json({ error: 'Server error during registration.' });
  }
});

router.get('/profile', authenticateToken, async (req, res) => {
  try {
    const user = await User.findOne({ id: req.user.id }).lean();
    if (!user) return res.status(404).json({ error: 'User profile not found.' });
    const employee = user.employee_id
      ? await Employee.findOne({ id: user.employee_id }).lean()
      : null;
    res.json({
      id: user.id,
      username: user.username,
      email: user.email,
      role: user.role,
      employee_id: user.employee_id,
      created_at: user.created_at,
      first_name: employee?.first_name,
      last_name: employee?.last_name,
      department: employee?.department,
      position: employee?.position,
      phone: employee?.phone,
      salary: employee?.salary,
      emp_status: employee?.status
    });
  } catch (err) {
    console.error('Profile fetch error:', err);
    res.status(500).json({ error: 'Server error fetching profile.' });
  }
});

router.get('/notifications', authenticateToken, async (req, res) => {
  try {
    const userFilter = { user_id: req.user.id };
    if (['Admin', 'Manager'].includes(req.user.role)) {
      userFilter.$or = [{ user_id: req.user.id }, { user_id: null }];
      delete userFilter.user_id;
    }
    const notifications = await Notification.find(userFilter)
      .sort({ created_at: -1 })
      .limit(20)
      .lean();
    res.json(notifications.map(plain));
  } catch (err) {
    console.error('Fetch user notifications error:', err);
    res.status(500).json({ error: 'Server error fetching notifications.' });
  }
});

router.put('/notifications/:id/read', authenticateToken, async (req, res) => {
  try {
    const notification = await Notification.findOne({ id: Number(req.params.id) });
    if (!notification) return res.status(404).json({ error: 'Notification not found.' });
    if (notification.user_id && notification.user_id !== req.user.id) {
      return res.status(403).json({ error: 'Access denied.' });
    }
    notification.read_status = 1;
    await notification.save();
    res.json({ message: 'Notification marked as read.' });
  } catch (err) {
    console.error('Mark notification read error:', err);
    res.status(500).json({ error: 'Server error updating notification.' });
  }
});

module.exports = router;
