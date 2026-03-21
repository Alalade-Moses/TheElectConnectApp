const mongoose = require('mongoose');

const StatusSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    mediaUrl: {
      type: String,
      required: true,
    },
    mediaType: {
      type: String,
      enum: ['image', 'video'],
      default: 'image',
    },
    caption: {
      type: String,
      trim: true,
      maxlength: [200, 'Caption cannot exceed 200 characters'],
      default: '',
    },
    viewers: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
      }
    ],
    createdAt: {
      type: Date,
      default: Date.now,
      expires: 86400 // MongoDB TTL index: Document deletes automatically after 24 hours (86400 seconds)
    }
  },
  {
    timestamps: true,
  }
);

// Indexes for fast lookup
StatusSchema.index({ user: 1 });
StatusSchema.index({ createdAt: 1 });

module.exports = mongoose.model('Status', StatusSchema);
