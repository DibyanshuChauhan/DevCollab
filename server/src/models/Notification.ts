import mongoose, { Document, Schema, Types } from 'mongoose';
import { NotificationType } from '../types/index.js';

export interface INotification extends Document {
  userId: Types.ObjectId;
  projectId?: Types.ObjectId;
  type: NotificationType;
  title: string;
  message: string;
  relatedResource?: {
    entityType: string;
    entityId: string;
    url?: string;
  };
  isRead: boolean;
  createdAt: Date;
}

const NotificationSchema = new Schema<INotification>(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    projectId: {
      type: Schema.Types.ObjectId,
      ref: 'Project',
      default: null,
      index: true,
    },
    type: {
      type: String,
      required: true,
    },
    title: {
      type: String,
      required: true,
      trim: true,
    },
    message: {
      type: String,
      required: true,
      trim: true,
    },
    relatedResource: {
      entityType: { type: String },
      entityId: { type: String },
      url: { type: String },
    },
    isRead: {
      type: Boolean,
      default: false,
      index: true,
    },
    createdAt: {
      type: Date,
      default: Date.now,
      index: true,
    },
  },
  {
    timestamps: false,
  }
);

NotificationSchema.index({ userId: 1, isRead: 1, createdAt: -1 });

export const Notification = mongoose.model<INotification>('Notification', NotificationSchema);
