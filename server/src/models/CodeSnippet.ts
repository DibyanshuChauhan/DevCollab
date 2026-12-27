import mongoose, { Document, Schema, Types } from 'mongoose';

export interface ICodeSnippet extends Document {
  projectId: Types.ObjectId;
  title: string;
  description: string;
  language: string;
  code: string;
  authorId: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const CodeSnippetSchema = new Schema<ICodeSnippet>(
  {
    projectId: {
      type: Schema.Types.ObjectId,
      ref: 'Project',
      required: true,
      index: true,
    },
    title: {
      type: String,
      required: [true, 'Snippet title is required'],
      trim: true,
      maxlength: [100, 'Title cannot exceed 100 characters'],
    },
    description: {
      type: String,
      default: '',
      maxlength: [1000, 'Description cannot exceed 1000 characters'],
    },
    language: {
      type: String,
      required: [true, 'Programming language is required'],
      lowercase: true,
      trim: true,
      default: 'javascript',
      index: true,
    },
    code: {
      type: String,
      required: [true, 'Code content is required'],
      maxlength: [50000, 'Code snippet cannot exceed 50000 characters'],
    },
    authorId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
  },
  {
    timestamps: true,
  }
);

CodeSnippetSchema.index({ projectId: 1, language: 1 });

export const CodeSnippet = mongoose.model<ICodeSnippet>('CodeSnippet', CodeSnippetSchema);
