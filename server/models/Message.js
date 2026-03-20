const mongoose = require('mongoose');

const MessageSchema = new mongoose.Schema(
  {
    chat: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Chat',
      required: true,
      index: true,
    },
    sender: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    type: {
      type: String,
      enum: ['text', 'image', 'audio', 'file', 'system'],
      default: 'text',
    },
    content: {
      type: String,
      required: [true, 'Message content is required'],
      maxlength: [4096, 'Message cannot exceed 4096 characters'],
    },
    // For file/image/audio messages
    fileUrl: { type: String, default: null },
    fileName: { type: String, default: null },
    fileSize: { type: Number, default: null },
    // Reply-to reference
    replyTo: { type: mongoose.Schema.Types.ObjectId, ref: 'Message', default: null },
    // Delivery/read receipts
    deliveredTo: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
    readBy: [
      {
        user: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
        readAt: { type: Date, default: Date.now },
      },
    ],
    // Soft delete per user
    deletedFor: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
    // Hard delete (admin/moderation)
    isDeleted: { type: Boolean, default: false },
    deletedAt: { type: Date, default: null },
    // Edited
    isEdited: { type: Boolean, default: false },
    editedAt: { type: Date, default: null },
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  }
);

// Compound index for chat pagination
MessageSchema.index({ chat: 1, createdAt: -1 });

// Virtual: short preview (for chat list)
MessageSchema.virtual('preview').get(function () {
  if (this.type === 'image') return '📷 Photo';
  if (this.type === 'audio') return '🎤 Voice message';
  if (this.type === 'file') return `📎 ${this.fileName || 'File'}`;
  return this.content ? this.content.slice(0, 60) : '';
});

module.exports = mongoose.model('Message', MessageSchema);
