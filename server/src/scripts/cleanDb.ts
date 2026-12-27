import { connectDatabase, disconnectDatabase } from '../config/db.js';
import {
  User,
  Project,
  ProjectMember,
  Task,
  TaskComment,
  CodeReview,
  ReviewComment,
  CodeSnippet,
  Notification,
  ActivityLog,
  RefreshSession,
  Invitation,
} from '../models/index.js';
import { logger } from '../config/logger.js';

export const cleanDatabase = async () => {
  try {
    logger.info('Connecting to MongoDB to wipe all records...');
    await connectDatabase();

    const [
      users,
      projects,
      members,
      tasks,
      comments,
      reviews,
      reviewComments,
      snippets,
      notifications,
      activities,
      sessions,
      invitations,
    ] = await Promise.all([
      User.deleteMany({}),
      Project.deleteMany({}),
      ProjectMember.deleteMany({}),
      Task.deleteMany({}),
      TaskComment.deleteMany({}),
      CodeReview.deleteMany({}),
      ReviewComment.deleteMany({}),
      CodeSnippet.deleteMany({}),
      Notification.deleteMany({}),
      ActivityLog.deleteMany({}),
      RefreshSession.deleteMany({}),
      Invitation.deleteMany({}),
    ]);

    logger.info('Database wiped clean of all data:', {
      usersDeleted: users.deletedCount,
      projectsDeleted: projects.deletedCount,
      membersDeleted: members.deletedCount,
      tasksDeleted: tasks.deletedCount,
      commentsDeleted: comments.deletedCount,
      reviewsDeleted: reviews.deletedCount,
      reviewCommentsDeleted: reviewComments.deletedCount,
      snippetsDeleted: snippets.deletedCount,
      notificationsDeleted: notifications.deletedCount,
      activitiesDeleted: activities.deletedCount,
      sessionsDeleted: sessions.deletedCount,
      invitationsDeleted: invitations.deletedCount,
    });

    console.log('✓ DevCollab database is now 100% clean and free of all dummy/demo records.');
  } catch (error) {
    logger.error('Failed to clean database:', error);
    process.exit(1);
  } finally {
    await disconnectDatabase();
    process.exit(0);
  }
};

cleanDatabase();
