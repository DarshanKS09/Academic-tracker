import mongoose from 'mongoose';

const reportSchema = new mongoose.Schema({
  title: {
    type: String,
    required: true,
    trim: true
  },
  description: {
    type: String,
    required: true
  },
  reportType: {
    type: String,
    enum: ['admission', 'academic', 'financial', 'attendance', 'event', 'custom'],
    required: true
  },
  school: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'School',
    required: true
  },
  createdBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  data: {
    type: mongoose.Schema.Types.Mixed,
    required: true
  },
  filters: {
    dateRange: {
      start: Date,
      end: Date
    },
    grade: String,
    status: String,
    category: String
  },
  metrics: [{
    name: String,
    value: Number,
    unit: String,
    trend: {
      type: String,
      enum: ['up', 'down', 'stable']
    }
  }],
  charts: [{
    type: {
      type: String,
      enum: ['bar', 'line', 'pie', 'table']
    },
    title: String,
    data: mongoose.Schema.Types.Mixed,
    config: mongoose.Schema.Types.Mixed
  }],
  isPublic: {
    type: Boolean,
    default: false
  },
  accessLevel: {
    type: String,
    enum: ['public', 'teachers', 'admin'],
    default: 'teachers'
  },
  generatedAt: {
    type: Date,
    default: Date.now
  },
  lastViewed: Date,
  viewCount: {
    type: Number,
    default: 0
  }
}, {
  timestamps: true
});

// Index for efficient queries
reportSchema.index({ school: 1, reportType: 1 });
reportSchema.index({ createdBy: 1 });
reportSchema.index({ generatedAt: -1 });

export default mongoose.model('Report', reportSchema);
