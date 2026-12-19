
const Notification = require('../models/Notification');
const { isValidObjectId } = require('../utils/validators');

async function listNotifications(req, res, next) {
  try {
    const [notifications, unreadCount] = await Promise.all([
      Notification.find({ recipient: req.user._id })
        .populate('relatedIncident', '_id incidentCode title')
        .populate('relatedService', '_id name')
        .sort({ createdAt: -1 })
        .limit(40)
        .lean(),

      Notification.countDocuments({
        recipient: req.user._id,
        isRead: false,
      }),
    ]);

    return res.json({ notifications, unreadCount });
  } catch (err) {
    return next(err);
  }
}

async function markAsRead(req, res, next) {
  try {
    const { id } = req.params;

    if (!isValidObjectId(id)) {
      return res.status(400).json({
        message: 'Invalid notification ID.',
      });
    }

    const notification = await Notification.findOneAndUpdate(
      { _id: id, recipient: req.user._id },
      { isRead: true },
      { new: true }
    );

    if (!notification) {
      return res.status(404).json({
        message: 'Notification not found.',
      });
    }

    return res.json({ notification });
  } catch (err) {
    return next(err);
  }
}

async function markAllAsRead(req, res, next) {
  try {
    await Notification.updateMany(
      { recipient: req.user._id, isRead: false },
      { isRead: true }
    );

    return res.json({
      message: 'All notifications marked as read.',
    });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  listNotifications,
  markAsRead,
  markAllAsRead,
};