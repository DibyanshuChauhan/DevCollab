import { Response, NextFunction } from 'express';
import { Types } from 'mongoose';
import { TaskComment } from '../models/TaskComment.js';
import { Task } from '../models/Task.js';
import { ProjectMember } from '../models/ProjectMember.js';
import { AuthenticatedRequest } from '../types/index.js';
import { sendSuccess } from '../utils/apiResponse.js';
import { ForbiddenError, NotFoundError } from '../utils/errors.js';
import { createNotification } from '../services/notification.service.js';
import { emitToProject } from '../socket/socket.server.js';
import { logActivity } from '../services/activity.service.js';

export const getTaskComments = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { taskId } = req.params;

    const task = await Task.findById(taskId);
    if (!task) {
      throw new NotFoundError('Task not found');
    }

    // Verify project membership
    const isMember = await ProjectMember.exists({
      projectId: task.projectId,
      userId: req.user!._id,
    });
    if (!isMember && req.user?.platformRole !== 'ADMIN') {
      throw new ForbiddenError('You are not a member of this project');
    }

    const comments = await TaskComment.find({ taskId })
      .populate('authorId', 'name email avatar')
      .sort({ createdAt: 1 })
      .lean();

    sendSuccess(res, 'Comments retrieved', { comments });
  } catch (error) {
    next(error);
  }
};

export const createComment = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { taskId } = req.params;
    const { content } = req.body;
    const authorId = req.user!._id;

    const task = await Task.findById(taskId);
    if (!task) {
      throw new NotFoundError('Task not found');
    }

    // Verify membership
    const isMember = await ProjectMember.exists({
      projectId: task.projectId,
      userId: authorId,
    });
    if (!isMember && req.user?.platformRole !== 'ADMIN') {
      throw new ForbiddenError('You are not a member of this project');
    }

    const comment = await TaskComment.create({
      taskId: task._id,
      projectId: task.projectId,
      authorId,
      content,
    });

    const populated = await comment.populate('authorId', 'name email avatar');

    // Notify task assignee if someone else comments
    if (
      task.assigneeId &&
      task.assigneeId.toString() !== authorId.toString()
    ) {
      await createNotification({
        userId: task.assigneeId,
        projectId: task.projectId,
        type: 'TASK_COMMENT',
        title: 'New Comment on Task',
        message: `${req.user!.name} commented on "${task.title}": "${content.slice(0, 80)}..."`,
        relatedResource: {
          entityType: 'TASK',
          entityId: task._id.toString(),
        },
      });
    }

    emitToProject(task.projectId.toString(), 'comment:new', {
      taskId: task._id,
      comment: populated,
    });

    sendSuccess(res, 'Comment posted successfully', { comment: populated }, 201);
  } catch (error) {
    next(error);
  }
};

export const updateComment = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { commentId } = req.params;
    const { content } = req.body;

    const comment = await TaskComment.findById(commentId);
    if (!comment) {
      throw new NotFoundError('Comment not found');
    }

    if (comment.authorId.toString() !== req.user!._id.toString()) {
      throw new ForbiddenError('You can only edit your own comments');
    }

    comment.content = content;
    await comment.save();

    const populated = await comment.populate('authorId', 'name email avatar');

    emitToProject(comment.projectId.toString(), 'comment:updated', {
      taskId: comment.taskId,
      comment: populated,
    });

    sendSuccess(res, 'Comment updated', { comment: populated });
  } catch (error) {
    next(error);
  }
};

export const deleteComment = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { commentId } = req.params;

    const comment = await TaskComment.findById(commentId);
    if (!comment) {
      throw new NotFoundError('Comment not found');
    }

    // Role check: Author or Project Owner/Maintainer or Platform Admin
    const isAuthor = comment.authorId.toString() === req.user!._id.toString();
    const member = await ProjectMember.findOne({
      projectId: comment.projectId,
      userId: req.user!._id,
    });
    const isOwnerOrMaintainer =
      member && ['OWNER', 'MAINTAINER'].includes(member.role);

    if (!isAuthor && !isOwnerOrMaintainer && req.user?.platformRole !== 'ADMIN') {
      throw new ForbiddenError('You do not have permission to delete this comment');
    }

    await TaskComment.findByIdAndDelete(commentId);

    emitToProject(comment.projectId.toString(), 'comment:deleted', {
      taskId: comment.taskId,
      commentId,
    });

    sendSuccess(res, 'Comment deleted successfully');
  } catch (error) {
    next(error);
  }
};
