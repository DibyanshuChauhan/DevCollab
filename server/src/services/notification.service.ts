import { Types } from 'mongoose';
import { Notification, INotification } from '../models/Notification.js';
import { NotificationType } from '../types/index.js';
import { emitToUser } from '../socket/socket.server.js';
import { logger } from '../config/logger.js';

interface CreateNotificationParams {
  userId: Types.ObjectId | string;
  projectId?: Types.ObjectId | string;
  type: NotificationType;
  title: string;
  message: string;
  relatedResource?: {
    entityType: string;
    entityId: string;
    url?: string;
  };
}

export const createNotification = async (
  params: CreateNotificationParams
): Promise<INotification | null> => {
  try {
    const notification = await Notification.create({
      userId: params.userId,
      projectId: params.projectId || null,
      type: params.type,
      title: params.title,
      message: params.message,
      relatedResource: params.relatedResource,
      isRead: false,
    });

    emitToUser(params.userId.toString(), 'notification:new', notification);

    return notification;
  } catch (err: any) {
    logger.error(`Failed to create notification: ${err.message}`);
    return null;
  }
};
