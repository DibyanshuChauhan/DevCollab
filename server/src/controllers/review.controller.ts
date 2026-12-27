import { Response, NextFunction } from 'express';
import { Types } from 'mongoose';
import { CodeReview } from '../models/CodeReview.js';
import { ReviewComment } from '../models/ReviewComment.js';
import { ProjectMember } from '../models/ProjectMember.js';
import { AuthenticatedRequest } from '../types/index.js';
import { sendSuccess } from '../utils/apiResponse.js';
import { BadRequestError, ForbiddenError, NotFoundError } from '../utils/errors.js';
import { logActivity } from '../services/activity.service.js';
import { createNotification } from '../services/notification.service.js';
import { emitToProject } from '../socket/socket.server.js';

export const createReview = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { projectId } = req.params;
    const {
      title,
      description,
      taskId,
      sourceBranch,
      targetBranch,
      repositoryUrl,
      codeDiff,
      reviewerId,
    } = req.body;

    if (reviewerId) {
      const isMember = await ProjectMember.exists({
        projectId,
        userId: reviewerId,
      });
      if (!isMember) {
        throw new BadRequestError('Assigned reviewer must be a project member');
      }
    }

    const review = await CodeReview.create({
      projectId,
      taskId: taskId || null,
      title,
      description: description || '',
      sourceBranch,
      targetBranch: targetBranch || 'main',
      repositoryUrl: repositoryUrl || '',
      codeDiff: codeDiff || '',
      authorId: req.user!._id,
      reviewerId: reviewerId || null,
      status: 'PENDING',
    });

    const populated = await review.populate([
      { path: 'authorId', select: 'name email avatar' },
      { path: 'reviewerId', select: 'name email avatar' },
      { path: 'taskId', select: 'title status priority' },
    ]);

    await logActivity({
      projectId: new Types.ObjectId(projectId as string),
      actorId: req.user!._id,
      action: 'REVIEW_REQUESTED',
      entityType: 'CODE_REVIEW',
      entityId: review._id as Types.ObjectId,
      metadata: { title: review.title, sourceBranch, targetBranch },
    });

    if (reviewerId && reviewerId !== req.user!._id.toString()) {
      await createNotification({
        userId: reviewerId,
        projectId: new Types.ObjectId(projectId as string),
        type: 'REVIEW_ASSIGNED',
        title: 'Code Review Request',
        message: `${req.user!.name} requested your review on: "${review.title}"`,
        relatedResource: {
          entityType: 'CODE_REVIEW',
          entityId: review._id.toString(),
        },
      });
    }

    emitToProject(projectId as string, 'review:created', populated);

    sendSuccess(res, 'Code review request created successfully', { review: populated }, 201);
  } catch (error) {
    next(error);
  }
};

export const getProjectReviews = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { projectId } = req.params;
    const { status, authorId, reviewerId } = req.query;

    const query: any = { projectId };
    if (status) query.status = status;
    if (authorId) query.authorId = authorId;
    if (reviewerId) query.reviewerId = reviewerId;

    const reviews = await CodeReview.find(query)
      .populate('authorId', 'name email avatar')
      .populate('reviewerId', 'name email avatar')
      .populate('taskId', 'title status')
      .sort({ createdAt: -1 })
      .lean();

    sendSuccess(res, 'Code reviews fetched successfully', { reviews });
  } catch (error) {
    next(error);
  }
};

export const getReviewById = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { reviewId } = req.params;

    const review = await CodeReview.findById(reviewId)
      .populate('authorId', 'name email avatar')
      .populate('reviewerId', 'name email avatar')
      .populate('taskId', 'title status priority')
      .populate('projectId', 'name slug');

    if (!review) {
      throw new NotFoundError('Code review not found');
    }

    // Check project membership
    const isMember = await ProjectMember.exists({
      projectId: review.projectId,
      userId: req.user!._id,
    });
    if (!isMember && req.user?.platformRole !== 'ADMIN') {
      throw new ForbiddenError('You are not a member of this project');
    }

    // Get comments on this review
    const comments = await ReviewComment.find({ reviewId: review._id })
      .populate('authorId', 'name email avatar')
      .sort({ createdAt: 1 })
      .lean();

    sendSuccess(res, 'Code review details fetched', {
      review,
      comments,
    });
  } catch (error) {
    next(error);
  }
};

export const updateReview = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { reviewId } = req.params;
    const review = await CodeReview.findById(reviewId);

    if (!review) {
      throw new NotFoundError('Code review not found');
    }

    if (
      review.authorId.toString() !== req.user!._id.toString() &&
      req.user?.platformRole !== 'ADMIN'
    ) {
      throw new ForbiddenError('Only the review author can update review details');
    }

    const {
      title,
      description,
      sourceBranch,
      targetBranch,
      repositoryUrl,
      codeDiff,
      reviewerId,
    } = req.body;

    if (title) review.title = title;
    if (description !== undefined) review.description = description;
    if (sourceBranch) review.sourceBranch = sourceBranch;
    if (targetBranch) review.targetBranch = targetBranch;
    if (repositoryUrl !== undefined) review.repositoryUrl = repositoryUrl;
    if (codeDiff !== undefined) review.codeDiff = codeDiff;
    if (reviewerId !== undefined) review.reviewerId = reviewerId || null;

    await review.save();

    const populated = await review.populate([
      { path: 'authorId', select: 'name email avatar' },
      { path: 'reviewerId', select: 'name email avatar' },
    ]);

    emitToProject(review.projectId.toString(), 'review:updated', populated);

    sendSuccess(res, 'Code review updated successfully', { review: populated });
  } catch (error) {
    next(error);
  }
};

export const updateReviewStatus = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { reviewId } = req.params;
    const { status, comment } = req.body;

    const review = await CodeReview.findById(reviewId);
    if (!review) {
      throw new NotFoundError('Code review not found');
    }

    // Verify user can review: must be Owner/Maintainer or assigned reviewer
    const member = await ProjectMember.findOne({
      projectId: review.projectId,
      userId: req.user!._id,
    });

    const isAssignedReviewer =
      review.reviewerId && review.reviewerId.toString() === req.user!._id.toString();
    const isLead = member && ['OWNER', 'MAINTAINER'].includes(member.role);

    if (!isAssignedReviewer && !isLead && req.user?.platformRole !== 'ADMIN') {
      throw new ForbiddenError(
        'You must be the assigned reviewer or a project Maintainer/Owner to approve or request changes'
      );
    }

    review.status = status;
    await review.save();

    // If an optional comment was provided with the review verdict, record it
    if (comment) {
      await ReviewComment.create({
        reviewId: review._id,
        authorId: req.user!._id,
        content: `[Verdict: ${status}] ${comment}`,
      });
    }

    const populated = await review.populate([
      { path: 'authorId', select: 'name email avatar' },
      { path: 'reviewerId', select: 'name email avatar' },
    ]);

    const action =
      status === 'APPROVED' ? 'REVIEW_APPROVED' : 'REVIEW_CHANGES_REQUESTED';

    await logActivity({
      projectId: review.projectId,
      actorId: req.user!._id,
      action,
      entityType: 'CODE_REVIEW',
      entityId: review._id,
      metadata: { status, title: review.title },
    });

    // Notify review author
    if (review.authorId.toString() !== req.user!._id.toString()) {
      await createNotification({
        userId: review.authorId,
        projectId: review.projectId,
        type: 'REVIEW_STATUS_CHANGED',
        title: `Code Review ${status === 'APPROVED' ? 'Approved' : 'Changes Requested'}`,
        message: `${req.user!.name} updated review "${review.title}" status to ${status}`,
        relatedResource: {
          entityType: 'CODE_REVIEW',
          entityId: review._id.toString(),
        },
      });
    }

    emitToProject(review.projectId.toString(), 'review:status_updated', populated);

    sendSuccess(res, `Review status set to ${status}`, { review: populated });
  } catch (error) {
    next(error);
  }
};

export const addReviewComment = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { reviewId } = req.params;
    const { content, filePath, lineNumber } = req.body;

    const review = await CodeReview.findById(reviewId);
    if (!review) {
      throw new NotFoundError('Code review not found');
    }

    // Verify membership
    const isMember = await ProjectMember.exists({
      projectId: review.projectId,
      userId: req.user!._id,
    });
    if (!isMember && req.user?.platformRole !== 'ADMIN') {
      throw new ForbiddenError('You are not a member of this project');
    }

    const comment = await ReviewComment.create({
      reviewId: review._id,
      authorId: req.user!._id,
      content,
      filePath: filePath || '',
      lineNumber: lineNumber !== undefined ? lineNumber : null,
    });

    const populated = await comment.populate('authorId', 'name email avatar');

    // Notify author if someone else commented
    if (review.authorId.toString() !== req.user!._id.toString()) {
      await createNotification({
        userId: review.authorId,
        projectId: review.projectId,
        type: 'REVIEW_FEEDBACK',
        title: 'Feedback on Your Code Review',
        message: `${req.user!.name} commented on review "${review.title}"`,
        relatedResource: {
          entityType: 'CODE_REVIEW',
          entityId: review._id.toString(),
        },
      });
    }

    emitToProject(review.projectId.toString(), 'review:comment_new', {
      reviewId: review._id,
      comment: populated,
    });

    sendSuccess(res, 'Review comment added', { comment: populated }, 201);
  } catch (error) {
    next(error);
  }
};
