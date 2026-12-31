const ActivityLog = require("../models/ActivityLog");

// Plain-language labels for the activity log screen.
const ACTIONS = Object.freeze({
  "user.created": "Created a person",
  "user.activated": "Activated a person",
  "user.deactivated": "Deactivated a person",
  "user.deleted": "Deleted a person",
  "user.password_reset": "Reset a password",
  "user.modules_changed": "Changed module access",
  "user.owner_changed": "Changed owner status",
  "user.service_access_changed": "Changed client service access",
  "user.month_end_changed": "Changed month-end payment",
  "user.invite_created": "Created an invite link",
  "user.invite_accepted": "Set a password from an invite",
  "hr.hiring_process_updated": "Updated the hiring process page",
  "hr.billing_form_updated": "Updated the billing form",
  "hr.billing_response_updated": "Edited a billing response",
  "hr.billing_response_deleted": "Deleted a billing response",
  "hr.billing_exported": "Downloaded the billing responses",
  "hr.billing_backup_changed": "Changed the billing backup sheet",
  "hr.candidate_added": "Added a candidate",
  "hr.candidate_updated": "Updated a candidate",
  "hr.candidate_removed": "Removed a candidate",
  "tasks.assigned": "Gave someone a task",
  "tasks.deleted": "Deleted a task",
  "tasks.schedule_changed": "Changed someone's report schedule",
  "tasks.settings_changed": "Changed the report settings",
  "tasks.holiday_added": "Added a holiday",
  "tasks.review_saved": "Wrote a month-end review",
  "tasks.month_exported": "Downloaded the month-end report",
});

/**
 * Records one event. Never throws: a failed log write must not fail the change
 * the person just made, so errors are reported to the server log instead.
 */
const logActivity = async (req, { action, module = "core", target, details } = {}) => {
  try {
    await ActivityLog.create({
      actor: req?.user?._id,
      actorName: req?.user?.name,
      action,
      module,
      targetUser: target?._id,
      targetName: target?.name,
      details,
      ip: req?.ip,
    });
  } catch (error) {
    console.error("Activity log write failed:", action, error.message);
  }
};

module.exports = { ACTIONS, logActivity };
