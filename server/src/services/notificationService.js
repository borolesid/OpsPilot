const Notification = require('../models/Notification');
const User = require('../models/User');

async function notifyUser({
  recipient,
  type,
  severity = 'Info',
  title,
  message,
  relatedIncident = null,
  relatedService = null,
}) {
  if (!recipient) return null;
  try {
    return await Notification.create({
      recipient,
      type,
      severity,
      title,
      message,
      relatedIncident,
      relatedService,
    });
  } catch (err) {
    console.error('[Notification] Failed to create user notification:', err.message);
    return null;
  }
}

async function notifyAdmins({
  type,
  severity = 'Info',
  title,
  message,
  relatedIncident = null,
  relatedService = null,
}) {
  try {
    const admins = await User.find({ role: 'admin', isActive: true }).select('_id');
    if (!admins.length) return [];

    const docs = admins.map((admin) => ({
      recipient: admin._id,
      type,
      severity,
      title,
      message,
      relatedIncident,
      relatedService,
    }));

    return await Notification.insertMany(docs);
  } catch (err) {
    console.error('[Notification] Failed to notify admins:', err.message);
    return [];
  }
}

module.exports = { notifyUser, notifyAdmins };
