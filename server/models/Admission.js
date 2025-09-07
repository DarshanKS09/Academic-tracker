import mongoose from 'mongoose';

const admissionSchema = new mongoose.Schema({
  student: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  school: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'School',
    required: true
  },
  applicationType: {
    type: String,
    enum: ['online', 'offline', 'transfer'],
    default: 'online'
  },
  status: {
    type: String,
    enum: ['pending', 'under_review', 'accepted', 'rejected', 'waitlisted'],
    default: 'pending'
  },
  academicYear: {
    type: String,
    required: true
  },
  grade: {
    type: String,
    required: true
  },
  previousSchool: {
    type: String,
    default: ''
  },
  documents: [{
    name: String,
    url: String,
    uploadedAt: {
      type: Date,
      default: Date.now
    }
  }],
  personalInfo: {
    fullName: String,
    dateOfBirth: Date,
    gender: {
      type: String,
      enum: ['male', 'female', 'other']
    },
    address: String,
    emergencyContact: {
      name: String,
      relationship: String,
      phone: String
    }
  },
  academicInfo: {
    previousGrades: [{
      subject: String,
      grade: String,
      year: String
    }],
    achievements: [String],
    extracurricular: [String]
  },
  notes: {
    type: String,
    default: ''
  },
  reviewedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  },
  reviewedAt: Date,
  rejectionReason: String,
  admissionFee: {
    amount: Number,
    paid: {
      type: Boolean,
      default: false
    },
    paidAt: Date
  }
}, {
  timestamps: true
});

// Index for efficient queries
admissionSchema.index({ student: 1, school: 1 });
admissionSchema.index({ status: 1 });
admissionSchema.index({ academicYear: 1 });

export default mongoose.model('Admission', admissionSchema);
