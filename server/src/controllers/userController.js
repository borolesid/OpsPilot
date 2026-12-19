const User = require('../models/User');
const Incident = require('../models/Incident');
const { isValidObjectId } = require('../utils/validators');

async function listUsers(req, res, next) {
  try {
    const [users, counts] = await Promise.all([
      User.find().select('-passwordHash').sort({ role: 1, name: 1 }).lean(),
      Incident.aggregate([
        { $match: { assignedTo: { $ne: null }, status: { $in: ['Open', 'In Progress'] } } },
        { $group: { _id: '$assignedTo', activeIncidents: { $sum: 1 } } },
      ]),
    ]);

    const countMap = new Map(counts.map((c) => [c._id.toString(), c.activeIncidents]));

    const result = users.map((u) => ({
      id: u._id,
      name: u.name,
      email: u.email,
      role: u.role,
      isActive: u.isActive,
      activeIncidents: countMap.get(u._id.toString()) || 0,
      createdAt: u.createdAt,
    }));

    return res.json({ users: result });
  } catch (err) {
    return next(err);
  }
}

async function updateUserRole(req, res, next) {
  try {
    const { id } = req.params;
    const { role } = req.body;

    if (!isValidObjectId(id)) {
      return res.status(400).json({ message: 'Invalid user ID.' });
    }
    if (!['admin', 'engineer'].includes(role)) {
      return res.status(400).json({ message: 'Role must be either admin or engineer.' });
    }
    if (id === req.user._id.toString() && role !== 'admin') {
      return res.status(400).json({ message: 'You cannot remove your own admin role.' });
    }

    const user = await User.findByIdAndUpdate(
      id,
      { role },
      { new: true, runValidators: true }
    ).select('-passwordHash');

    if (!user) {
      return res.status(404).json({ message: 'User not found.' });
    }

    return res.json({
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        isActive: user.isActive,
        createdAt: user.createdAt,
      },
    });
  } catch (err) {
    return next(err);
  }
}

module.exports = { listUsers, updateUserRole };
