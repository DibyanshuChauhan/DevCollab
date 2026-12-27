import { Response, NextFunction } from 'express';
import { Types } from 'mongoose';
import { CodeSnippet } from '../models/CodeSnippet.js';
import { ProjectMember } from '../models/ProjectMember.js';
import { AuthenticatedRequest } from '../types/index.js';
import { sendSuccess } from '../utils/apiResponse.js';
import { ForbiddenError, NotFoundError } from '../utils/errors.js';
import { logActivity } from '../services/activity.service.js';
import { emitToProject } from '../socket/socket.server.js';

export const createSnippet = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { projectId } = req.params;
    const { title, description, language, code } = req.body;

    const snippet = await CodeSnippet.create({
      projectId,
      title,
      description: description || '',
      language,
      code,
      authorId: req.user!._id,
    });

    const populated = await snippet.populate('authorId', 'name email avatar');

    await logActivity({
      projectId: new Types.ObjectId(projectId as string),
      actorId: req.user!._id,
      action: 'SNIPPET_CREATED',
      entityType: 'SNIPPET',
      entityId: snippet._id as Types.ObjectId,
      metadata: { title: snippet.title, language: snippet.language },
    });

    emitToProject(projectId as string, 'snippet:created', populated);

    sendSuccess(res, 'Code snippet created successfully', { snippet: populated }, 201);
  } catch (error) {
    next(error);
  }
};

export const getProjectSnippets = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { projectId } = req.params;
    const { language, search } = req.query;

    const query: any = { projectId };
    if (language) query.language = (language as string).toLowerCase();
    if (search) {
      query.$or = [
        { title: { $regex: search as string, $options: 'i' } },
        { description: { $regex: search as string, $options: 'i' } },
      ];
    }

    const snippets = await CodeSnippet.find(query)
      .populate('authorId', 'name email avatar')
      .sort({ createdAt: -1 })
      .lean();

    sendSuccess(res, 'Code snippets fetched', { snippets });
  } catch (error) {
    next(error);
  }
};

export const getSnippetById = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { snippetId } = req.params;

    const snippet = await CodeSnippet.findById(snippetId)
      .populate('authorId', 'name email avatar')
      .populate('projectId', 'name slug');

    if (!snippet) {
      throw new NotFoundError('Code snippet not found');
    }

    // Verify project membership
    const isMember = await ProjectMember.exists({
      projectId: snippet.projectId,
      userId: req.user!._id,
    });
    if (!isMember && req.user?.platformRole !== 'ADMIN') {
      throw new ForbiddenError('You are not a member of this project');
    }

    sendSuccess(res, 'Snippet retrieved', { snippet });
  } catch (error) {
    next(error);
  }
};

export const updateSnippet = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { snippetId } = req.params;
    const { title, description, language, code } = req.body;

    const snippet = await CodeSnippet.findById(snippetId);
    if (!snippet) {
      throw new NotFoundError('Code snippet not found');
    }

    if (
      snippet.authorId.toString() !== req.user!._id.toString() &&
      req.user?.platformRole !== 'ADMIN'
    ) {
      throw new ForbiddenError('Only the author can update this code snippet');
    }

    if (title) snippet.title = title;
    if (description !== undefined) snippet.description = description;
    if (language) snippet.language = language;
    if (code) snippet.code = code;

    await snippet.save();

    const populated = await snippet.populate('authorId', 'name email avatar');

    emitToProject(snippet.projectId.toString(), 'snippet:updated', populated);

    sendSuccess(res, 'Snippet updated successfully', { snippet: populated });
  } catch (error) {
    next(error);
  }
};

export const deleteSnippet = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { snippetId } = req.params;

    const snippet = await CodeSnippet.findById(snippetId);
    if (!snippet) {
      throw new NotFoundError('Code snippet not found');
    }

    const isAuthor = snippet.authorId.toString() === req.user!._id.toString();
    const member = await ProjectMember.findOne({
      projectId: snippet.projectId,
      userId: req.user!._id,
    });
    const isOwnerOrMaintainer =
      member && ['OWNER', 'MAINTAINER'].includes(member.role);

    if (!isAuthor && !isOwnerOrMaintainer && req.user?.platformRole !== 'ADMIN') {
      throw new ForbiddenError('You do not have permission to delete this snippet');
    }

    await CodeSnippet.findByIdAndDelete(snippetId);

    emitToProject(snippet.projectId.toString(), 'snippet:deleted', { snippetId });

    sendSuccess(res, 'Snippet deleted successfully');
  } catch (error) {
    next(error);
  }
};
