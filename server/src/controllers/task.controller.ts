import { Response, NextFunction } from 'express';
import { Types } from 'mongoose';
import { Task } from '../models/Task.js';
import { ProjectMember } from '../models/ProjectMember.js';
import { AuthenticatedRequest } from '../types/index.js';
import { sendSuccess } from '../utils/apiResponse.js';
import { BadRequestError, ForbiddenError, NotFoundError } from '../utils/errors.js';
import { logActivity } from '../services/activity.service.js';
import { createNotification } from '../services/notification.service.js';
import { emitToProject } from '../socket/socket.server.js';

export const createTask = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { projectId } = req.params;
    const {
      title,
      description,
      assigneeId,
      status,
      priority,
      labels,
      dueDate,
      position,
    } = req.body;

    // Check if assignee is a member of the project
    if (assigneeId) {
      const isMember = await ProjectMember.exists({
        projectId,
        userId: assigneeId,
      });
      if (!isMember) {
        throw new BadRequestError('Assignee must be an existing member of this project');
      }
    }

    // Determine position if not supplied
    let taskPos = position;
    if (taskPos === undefined || taskPos === 0) {
      const lastTask = await Task.findOne({ projectId, status: status || 'TODO' })
        .sort({ position: -1 })
        .lean();
      taskPos = lastTask ? lastTask.position + 1 : 0;
    }

    const task = await Task.create({
      projectId,
      title,
      description: description || '',
      assigneeId: assigneeId || null,
      reporterId: req.user!._id,
      status: status || 'TODO',
      priority: priority || 'MEDIUM',
      labels: labels || [],
      dueDate: dueDate ? new Date(dueDate) : null,
      position: taskPos,
    });

    const populatedTask = await task.populate([
      { path: 'assigneeId', select: 'name email avatar' },
      { path: 'reporterId', select: 'name email avatar' },
    ]);

    await logActivity({
      projectId: new Types.ObjectId(projectId as string),
      actorId: req.user!._id,
      action: 'TASK_CREATED',
      entityType: 'TASK',
      entityId: task._id as Types.ObjectId,
      metadata: { title: task.title, status: task.status, priority: task.priority },
    });

    if (assigneeId && assigneeId !== req.user!._id.toString()) {
      await createNotification({
        userId: assigneeId,
        projectId: new Types.ObjectId(projectId as string),
        type: 'TASK_ASSIGNED',
        title: 'Task Assigned to You',
        message: `${req.user!.name} assigned you the task: "${task.title}"`,
        relatedResource: {
          entityType: 'TASK',
          entityId: task._id.toString(),
        },
      });
    }

    emitToProject(projectId as string, 'task:created', populatedTask);

    sendSuccess(res, 'Task created successfully', { task: populatedTask }, 201);
  } catch (error) {
    next(error);
  }
};

export const getProjectTasks = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { projectId } = req.params;
    const { status, assigneeId, priority, search } = req.query;

    const query: any = { projectId };

    if (status) query.status = status;
    if (assigneeId) query.assigneeId = assigneeId;
    if (priority) query.priority = priority;
    if (search) {
      query.$or = [
        { title: { $regex: search as string, $options: 'i' } },
        { description: { $regex: search as string, $options: 'i' } },
      ];
    }

    const tasks = await Task.find(query)
      .populate('assigneeId', 'name email avatar')
      .populate('reporterId', 'name email avatar')
      .sort({ position: 1, createdAt: 1 })
      .lean();

    sendSuccess(res, 'Tasks retrieved successfully', { tasks });
  } catch (error) {
    next(error);
  }
};

export const getTaskById = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { taskId } = req.params;

    const task = await Task.findById(taskId)
      .populate('assigneeId', 'name email avatar')
      .populate('reporterId', 'name email avatar')
      .populate('projectId', 'name slug');

    if (!task) {
      throw new NotFoundError('Task not found');
    }

    sendSuccess(res, 'Task details retrieved', { task });
  } catch (error) {
    next(error);
  }
};

export const updateTask = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { taskId } = req.params;
    const { title, description, assigneeId, status, priority, labels, dueDate, position } =
      req.body;

    const task = await Task.findById(taskId);
    if (!task) {
      throw new NotFoundError('Task not found');
    }

    if (assigneeId && assigneeId !== task.assigneeId?.toString()) {
      const isMember = await ProjectMember.exists({
        projectId: task.projectId,
        userId: assigneeId,
      });
      if (!isMember) {
        throw new BadRequestError('Assignee must be a member of this project');
      }
      task.assigneeId = new Types.ObjectId(assigneeId);

      if (assigneeId !== req.user!._id.toString()) {
        await createNotification({
          userId: assigneeId,
          projectId: task.projectId,
          type: 'TASK_ASSIGNED',
          title: 'Task Assigned to You',
          message: `${req.user!.name} assigned you the task: "${task.title}"`,
          relatedResource: {
            entityType: 'TASK',
            entityId: task._id.toString(),
          },
        });
      }
    } else if (assigneeId === null) {
      task.assigneeId = undefined;
    }

    if (title) task.title = title;
    if (description !== undefined) task.description = description;
    if (status) task.status = status;
    if (priority) task.priority = priority;
    if (labels !== undefined) task.labels = labels;
    if (dueDate !== undefined) task.dueDate = dueDate ? new Date(dueDate) : undefined;
    if (position !== undefined) task.position = position;

    await task.save();

    const populated = await task.populate([
      { path: 'assigneeId', select: 'name email avatar' },
      { path: 'reporterId', select: 'name email avatar' },
    ]);

    await logActivity({
      projectId: task.projectId,
      actorId: req.user!._id,
      action: 'TASK_UPDATED',
      entityType: 'TASK',
      entityId: task._id,
      metadata: { title: task.title },
    });

    emitToProject(task.projectId.toString(), 'task:updated', populated);

    sendSuccess(res, 'Task updated successfully', { task: populated });
  } catch (error) {
    next(error);
  }
};

export const updateTaskStatus = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { taskId } = req.params;
    const { status, position } = req.body;

    const task = await Task.findById(taskId);
    if (!task) {
      throw new NotFoundError('Task not found');
    }

    const previousStatus = task.status;
    task.status = status;
    if (position !== undefined) {
      task.position = position;
    }
    await task.save();

    const populated = await task.populate([
      { path: 'assigneeId', select: 'name email avatar' },
      { path: 'reporterId', select: 'name email avatar' },
    ]);

    const isComplete = status === 'DONE';
    await logActivity({
      projectId: task.projectId,
      actorId: req.user!._id,
      action: isComplete ? 'TASK_COMPLETED' : 'TASK_STATUS_CHANGED',
      entityType: 'TASK',
      entityId: task._id,
      metadata: { previousStatus, newStatus: status, title: task.title },
    });

    // Notify assignee if someone else moved it
    if (
      task.assigneeId &&
      task.assigneeId._id.toString() !== req.user!._id.toString()
    ) {
      await createNotification({
        userId: task.assigneeId._id,
        projectId: task.projectId,
        type: 'TASK_UPDATED',
        title: 'Task Status Updated',
        message: `${req.user!.name} changed "${task.title}" status to ${status}`,
        relatedResource: {
          entityType: 'TASK',
          entityId: task._id.toString(),
        },
      });
    }

    emitToProject(task.projectId.toString(), 'task:status_updated', {
      taskId: task._id,
      status: task.status,
      position: task.position,
      task: populated,
    });

    sendSuccess(res, 'Task status updated successfully', { task: populated });
  } catch (error) {
    next(error);
  }
};

export const deleteTask = async (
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

    // Role check: Only Owner, Maintainer, or task reporter can delete
    const member = req.projectMember;
    const isOwnerOrMaintainer = member && ['OWNER', 'MAINTAINER'].includes(member.role);
    const isReporter = task.reporterId.toString() === req.user!._id.toString();

    if (!isOwnerOrMaintainer && !isReporter) {
      throw new ForbiddenError('You do not have permission to delete this task');
    }

    await Task.findByIdAndDelete(taskId);

    await logActivity({
      projectId: task.projectId,
      actorId: req.user!._id,
      action: 'TASK_DELETED',
      entityType: 'TASK',
      entityId: task._id,
      metadata: { title: task.title },
    });

    emitToProject(task.projectId.toString(), 'task:deleted', { taskId });

    sendSuccess(res, 'Task deleted successfully');
  } catch (error) {
    next(error);
  }
};
