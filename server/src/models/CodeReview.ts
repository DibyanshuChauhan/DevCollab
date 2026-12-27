import mongoose, { Document, Schema, Types } from 'mongoose';
import { ReviewStatus } from '../types/index.js';

export interface ICodeReview extends Document {
  projectId: Types.ObjectId;
  taskId?: Types.ObjectId;
  title: string;
  description: string;
  sourceBranch: string;
  targetBranch: string;
  repositoryUrl?: string;
  codeDiff?: string;
  authorId: Types.ObjectId;
  reviewerId?: Types.ObjectId;
  status: ReviewStatus;
  createdAt: Date;
  updatedAt: Date;
}

const CodeReviewSchema = new Schema<ICodeReview>(
  {
    projectId: {
      type: Schema.Types.ObjectId,
      ref: 'Project',
      required: true,
      index: true,
    },
    taskId: {
      type: Schema.Types.ObjectId,
      ref: 'Task',
      default: null,
      index: true,
    },
    title: {
      type: String,
      required: [true, 'Review title is required'],
      trim: true,
      maxlength: [150, 'Title cannot exceed 150 characters'],
    },
    description: {
      type: String,
      default: '',
      maxlength: [3000, 'Description cannot exceed 3000 characters'],
    },
    sourceBranch: {
      type: String,
      required: [true, 'Source branch is required'],
      trim: true,
    },
    targetBranch: {
      type: String,
      required: [true, 'Target branch is required'],
      trim: true,
      default: 'main',
    },
    repositoryUrl: {
      type: String,
      trim: true,
      default: '',
    },
    codeDiff: {
      type: String,
      default: '',
    },
    authorId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    reviewerId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      default: null,
      index: true,
    },
    status: {
      type: String,
      enum: ['PENDING', 'APPROVED', 'CHANGES_REQUESTED'],
      default: 'PENDING',
      index: true,
    },
  },
  {
    timestamps: true,
  }
);

CodeReviewSchema.index({ projectId: 1, status: 1 });

export const CodeReview = mongoose.model<ICodeReview>('CodeReview', CodeReviewSchema);
