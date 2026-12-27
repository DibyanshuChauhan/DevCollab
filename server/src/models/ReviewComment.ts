import mongoose, { Document, Schema, Types } from 'mongoose';

export interface IReviewComment extends Document {
  reviewId: Types.ObjectId;
  authorId: Types.ObjectId;
  content: string;
  filePath?: string;
  lineNumber?: number;
  createdAt: Date;
}

const ReviewCommentSchema = new Schema<IReviewComment>(
  {
    reviewId: {
      type: Schema.Types.ObjectId,
      ref: 'CodeReview',
      required: true,
      index: true,
    },
    authorId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    content: {
      type: String,
      required: [true, 'Review comment content is required'],
      trim: true,
      maxlength: [2000, 'Comment cannot exceed 2000 characters'],
    },
    filePath: {
      type: String,
      trim: true,
      default: '',
    },
    lineNumber: {
      type: Number,
      default: null,
    },
    createdAt: {
      type: Date,
      default: Date.now,
    },
  },
  {
    timestamps: false,
  }
);

export const ReviewComment = mongoose.model<IReviewComment>('ReviewComment', ReviewCommentSchema);
