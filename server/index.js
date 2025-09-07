import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';
import multer from 'multer';
import mongoose from 'mongoose';
import fs from 'fs';
import School from './models/School.js';
import User from './models/User.js';
import Admission from './models/Admission.js';
import Event from './models/Event.js';
import Report from './models/Report.js';
import jwt from 'jsonwebtoken';

// Load environment variables
dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = process.env.PORT || 5002;

// Middleware
app.use(cors({
  origin: ['http://localhost:3000', 'http://127.0.0.1:3000'],
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization']
}));
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));
app.use(express.static(path.join(__dirname, '../public')));

// Create uploads directory if it doesn't exist
const uploadsDir = path.join(__dirname, '../public/schoolImages');
if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir, { recursive: true });
}

// Configure multer for file uploads
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, uploadsDir);
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    cb(null, uniqueSuffix + path.extname(file.originalname));
  }
});

const upload = multer({
  storage: storage,
  limits: {
    fileSize: 5 * 1024 * 1024 // 5MB limit
  },
  fileFilter: (req, file, cb) => {
    if (file.mimetype.startsWith('image/')) {
      cb(null, true);
    } else {
      cb(new Error('Only image files are allowed!'), false);
    }
  }
});

// MongoDB connection
const connectDB = async () => {
  try {
    const mongoURI = process.env.MONGODB_URI || 'mongodb://localhost:27017/schooldb';
    console.log('Attempting to connect to MongoDB...');
    console.log('MongoDB URI:', mongoURI);
    
    await mongoose.connect(mongoURI);
    console.log('✅ MongoDB connected successfully');
  } catch (error) {
    console.error('❌ MongoDB connection failed:', error.message);
    console.error('Full error:', error);
    
    // Don't exit the process, just log the error
    // This allows the server to start even if MongoDB is not available
    console.log('⚠️  Server will continue without MongoDB connection');
  }
};

// Connect to MongoDB
connectDB();

// JWT Secret
const JWT_SECRET = process.env.JWT_SECRET || 'fallback_secret_key';

// Authentication middleware
const authenticateToken = (req, res, next) => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];

  if (!token) {
    return res.status(401).json({ error: 'Access token required' });
  }

  jwt.verify(token, JWT_SECRET, (err, user) => {
    if (err) {
      return res.status(403).json({ error: 'Invalid or expired token' });
    }
    req.user = user;
    next();
  });
};

// Role-based middleware
const requireRole = (roles) => {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ error: 'Authentication required' });
    }
    
    if (!roles.includes(req.user.role)) {
      return res.status(403).json({ error: 'Insufficient permissions' });
    }
    
    next();
  };
};

// Routes

// Health check endpoint
app.get('/api/health', (req, res) => {
  const isConnected = mongoose.connection.readyState === 1;
  res.json({
    status: 'OK',
    timestamp: new Date().toISOString(),
    mongodb: isConnected ? 'Connected' : 'Disconnected',
    uptime: process.uptime()
  });
});

// Authentication Routes

// POST /api/auth/register - Register new user
app.post('/api/auth/register', async (req, res) => {
  try {
    const { username, email, password, firstName, lastName, role } = req.body;

    // Validate required fields
    if (!username || !email || !password || !firstName || !lastName || !role) {
      return res.status(400).json({ error: 'All fields are required' });
    }

    // Validate role
    if (!['teacher', 'student'].includes(role)) {
      return res.status(400).json({ error: 'Role must be either teacher or student' });
    }

    // Check if user already exists
    const existingUser = await User.findOne({
      $or: [{ email }, { username }]
    });

    if (existingUser) {
      return res.status(400).json({ error: 'User with this email or username already exists' });
    }

    // Create new user
    const user = new User({
      username,
      email,
      password,
      firstName,
      lastName,
      role
    });

    await user.save();

    // Generate JWT token
    const token = jwt.sign(
      { 
        userId: user._id, 
        username: user.username, 
        role: user.role 
      },
      JWT_SECRET,
      { expiresIn: '24h' }
    );

    res.status(201).json({
      message: 'User registered successfully',
      token,
      user: {
        id: user._id,
        username: user.username,
        email: user.email,
        firstName: user.firstName,
        lastName: user.lastName,
        role: user.role
      }
    });

  } catch (error) {
    console.error('Registration error:', error);
    res.status(500).json({ error: 'Failed to register user' });
  }
});

// POST /api/auth/login - Login user
app.post('/api/auth/login', async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({ error: 'Email and password are required' });
    }

    // Find user by email
    const user = await User.findOne({ email });
    if (!user) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    // Check if user is active
    if (!user.isActive) {
      return res.status(401).json({ error: 'Account is deactivated' });
    }

    // Verify password
    const isPasswordValid = await user.comparePassword(password);
    if (!isPasswordValid) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    // Update last login
    user.lastLogin = new Date();
    await user.save();

    // Generate JWT token
    const token = jwt.sign(
      { 
        userId: user._id, 
        username: user.username, 
        role: user.role 
      },
      JWT_SECRET,
      { expiresIn: '24h' }
    );

    res.json({
      message: 'Login successful',
      token,
      user: {
        id: user._id,
        username: user.username,
        email: user.email,
        firstName: user.firstName,
        lastName: user.lastName,
        role: user.role
      }
    });

  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({ error: 'Failed to login' });
  }
});

// GET /api/auth/me - Get current user info
app.get('/api/auth/me', authenticateToken, async (req, res) => {
  try {
    const user = await User.findById(req.user.userId).select('-password');
    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }
    res.json(user);
  } catch (error) {
    console.error('Get user error:', error);
    res.status(500).json({ error: 'Failed to get user info' });
  }
});

// Admission Routes

// POST /api/admissions - Create new admission application
app.post('/api/admissions', authenticateToken, requireRole(['student']), async (req, res) => {
  try {
    const { schoolId, academicYear, grade, personalInfo, academicInfo, documents } = req.body;

    if (!schoolId || !academicYear || !grade) {
      return res.status(400).json({ error: 'School, academic year, and grade are required' });
    }

    // Check if student already applied to this school for the same academic year
    const existingApplication = await Admission.findOne({
      student: req.user.userId,
      school: schoolId,
      academicYear
    });

    if (existingApplication) {
      return res.status(400).json({ error: 'You have already applied to this school for this academic year' });
    }

    const admission = new Admission({
      student: req.user.userId,
      school: schoolId,
      academicYear,
      grade,
      personalInfo,
      academicInfo,
      documents: documents || []
    });

    await admission.save();
    await admission.populate('school', 'name city state');

    res.status(201).json({
      message: 'Admission application submitted successfully',
      admission
    });

  } catch (error) {
    console.error('Admission creation error:', error);
    res.status(500).json({ error: 'Failed to submit admission application' });
  }
});

// GET /api/admissions - Get admissions (role-based)
app.get('/api/admissions', authenticateToken, async (req, res) => {
  try {
    const { status, schoolId, page = 1, limit = 10 } = req.query;
    const user = await User.findById(req.user.userId);

    let query = {};
    
    if (user.role === 'student') {
      query.student = req.user.userId;
    } else if (user.role === 'teacher') {
      if (schoolId) {
        query.school = schoolId;
      }
    }

    if (status) {
      query.status = status;
    }

    const admissions = await Admission.find(query)
      .populate('student', 'firstName lastName email')
      .populate('school', 'name city state')
      .populate('reviewedBy', 'firstName lastName')
      .sort({ createdAt: -1 })
      .limit(limit * 1)
      .skip((page - 1) * limit);

    const total = await Admission.countDocuments(query);

    res.json({
      admissions,
      totalPages: Math.ceil(total / limit),
      currentPage: page,
      total
    });

  } catch (error) {
    console.error('Get admissions error:', error);
    res.status(500).json({ error: 'Failed to fetch admissions' });
  }
});

// PUT /api/admissions/:id/status - Update admission status (teachers only)
app.put('/api/admissions/:id/status', authenticateToken, requireRole(['teacher']), async (req, res) => {
  try {
    const { id } = req.params;
    const { status, rejectionReason, notes } = req.body;

    if (!['pending', 'under_review', 'accepted', 'rejected', 'waitlisted'].includes(status)) {
      return res.status(400).json({ error: 'Invalid status' });
    }

    const admission = await Admission.findByIdAndUpdate(
      id,
      {
        status,
        rejectionReason: status === 'rejected' ? rejectionReason : undefined,
        notes,
        reviewedBy: req.user.userId,
        reviewedAt: new Date()
      },
      { new: true }
    ).populate('student', 'firstName lastName email')
     .populate('school', 'name city state');

    if (!admission) {
      return res.status(404).json({ error: 'Admission not found' });
    }

    res.json({
      message: 'Admission status updated successfully',
      admission
    });

  } catch (error) {
    console.error('Update admission error:', error);
    res.status(500).json({ error: 'Failed to update admission status' });
  }
});

// Event Routes

// POST /api/events - Create new event (teachers only)
app.post('/api/events', authenticateToken, requireRole(['teacher']), async (req, res) => {
  try {
    const { title, description, schoolId, eventType, startDate, endDate, location, isOnline, onlineLink, maxParticipants, requirements, targetAudience, registrationDeadline, contactInfo } = req.body;

    if (!title || !description || !schoolId || !startDate || !endDate || !location) {
      return res.status(400).json({ error: 'Required fields are missing' });
    }

    const event = new Event({
      title,
      description,
      school: schoolId,
      createdBy: req.user.userId,
      eventType: eventType || 'academic',
      startDate: new Date(startDate),
      endDate: new Date(endDate),
      location,
      isOnline: isOnline || false,
      onlineLink: onlineLink || '',
      maxParticipants: maxParticipants || null,
      requirements: requirements || [],
      targetAudience: targetAudience || 'all',
      registrationDeadline: registrationDeadline ? new Date(registrationDeadline) : null,
      contactInfo: contactInfo || {}
    });

    await event.save();
    await event.populate('school', 'name city state');
    await event.populate('createdBy', 'firstName lastName');

    res.status(201).json({
      message: 'Event created successfully',
      event
    });

  } catch (error) {
    console.error('Event creation error:', error);
    res.status(500).json({ error: 'Failed to create event' });
  }
});

// GET /api/events - Get events (role-based)
app.get('/api/events', authenticateToken, async (req, res) => {
  try {
    const { schoolId, eventType, status, page = 1, limit = 10 } = req.query;
    const user = await User.findById(req.user.userId);

    let query = { status: { $ne: 'draft' } };
    
    if (schoolId) {
      query.school = schoolId;
    }

    if (eventType) {
      query.eventType = eventType;
    }

    if (status) {
      query.status = status;
    }

    // Filter by target audience
    if (user.role === 'student') {
      query.$or = [
        { targetAudience: 'all' },
        { targetAudience: 'students' }
      ];
    } else if (user.role === 'teacher') {
      query.$or = [
        { targetAudience: 'all' },
        { targetAudience: 'teachers' }
      ];
    }

    const events = await Event.find(query)
      .populate('school', 'name city state')
      .populate('createdBy', 'firstName lastName')
      .sort({ startDate: 1 })
      .limit(limit * 1)
      .skip((page - 1) * limit);

    const total = await Event.countDocuments(query);

    res.json({
      events,
      totalPages: Math.ceil(total / limit),
      currentPage: page,
      total
    });

  } catch (error) {
    console.error('Get events error:', error);
    res.status(500).json({ error: 'Failed to fetch events' });
  }
});

// POST /api/events/:id/register - Register for event (students only)
app.post('/api/events/:id/register', authenticateToken, requireRole(['student']), async (req, res) => {
  try {
    const { id } = req.params;
    const event = await Event.findById(id);

    if (!event) {
      return res.status(404).json({ error: 'Event not found' });
    }

    if (event.status !== 'published') {
      return res.status(400).json({ error: 'Event is not available for registration' });
    }

    if (event.registrationDeadline && new Date() > event.registrationDeadline) {
      return res.status(400).json({ error: 'Registration deadline has passed' });
    }

    // Check if already registered
    const alreadyRegistered = event.participants.some(p => p.user.toString() === req.user.userId);
    if (alreadyRegistered) {
      return res.status(400).json({ error: 'You are already registered for this event' });
    }

    // Check max participants
    if (event.maxParticipants && event.currentParticipants >= event.maxParticipants) {
      return res.status(400).json({ error: 'Event is full' });
    }

    event.participants.push({
      user: req.user.userId,
      status: 'registered'
    });
    event.currentParticipants += 1;

    await event.save();
    await event.populate('participants.user', 'firstName lastName email');

    res.json({
      message: 'Successfully registered for event',
      event
    });

  } catch (error) {
    console.error('Event registration error:', error);
    res.status(500).json({ error: 'Failed to register for event' });
  }
});

// DELETE /api/events/:id/register - Unregister from event
app.delete('/api/events/:id/register', authenticateToken, async (req, res) => {
  try {
    const { id } = req.params;
    const event = await Event.findById(id);

    if (!event) {
      return res.status(404).json({ error: 'Event not found' });
    }

    const participantIndex = event.participants.findIndex(p => p.user.toString() === req.user.userId);
    if (participantIndex === -1) {
      return res.status(400).json({ error: 'You are not registered for this event' });
    }

    event.participants.splice(participantIndex, 1);
    event.currentParticipants = Math.max(0, event.currentParticipants - 1);

    await event.save();

    res.json({
      message: 'Successfully unregistered from event',
      event
    });

  } catch (error) {
    console.error('Event unregistration error:', error);
    res.status(500).json({ error: 'Failed to unregister from event' });
  }
});

// Report Routes

// POST /api/reports - Generate report (teachers only)
app.post('/api/reports', authenticateToken, requireRole(['teacher']), async (req, res) => {
  try {
    const { title, description, reportType, schoolId, filters, metrics, charts } = req.body;

    if (!title || !reportType || !schoolId) {
      return res.status(400).json({ error: 'Title, report type, and school are required' });
    }

    // Generate report data based on type
    let data = {};
    
    switch (reportType) {
      case 'admission':
        data = await generateAdmissionReport(schoolId, filters);
        break;
      case 'academic':
        data = await generateAcademicReport(schoolId, filters);
        break;
      case 'event':
        data = await generateEventReport(schoolId, filters);
        break;
      default:
        data = { message: 'Report data generated' };
    }

    const report = new Report({
      title,
      description,
      reportType,
      school: schoolId,
      createdBy: req.user.userId,
      data,
      filters: filters || {},
      metrics: metrics || [],
      charts: charts || []
    });

    await report.save();
    await report.populate('school', 'name city state');
    await report.populate('createdBy', 'firstName lastName');

    res.status(201).json({
      message: 'Report generated successfully',
      report
    });

  } catch (error) {
    console.error('Report generation error:', error);
    res.status(500).json({ error: 'Failed to generate report' });
  }
});

// GET /api/reports - Get reports (role-based)
app.get('/api/reports', authenticateToken, async (req, res) => {
  try {
    const { schoolId, reportType, page = 1, limit = 10 } = req.query;
    const user = await User.findById(req.user.userId);

    let query = {};
    
    if (user.role === 'student') {
      query.isPublic = true;
    } else if (user.role === 'teacher') {
      if (schoolId) {
        query.school = schoolId;
      }
    }

    if (reportType) {
      query.reportType = reportType;
    }

    const reports = await Report.find(query)
      .populate('school', 'name city state')
      .populate('createdBy', 'firstName lastName')
      .sort({ generatedAt: -1 })
      .limit(limit * 1)
      .skip((page - 1) * limit);

    const total = await Report.countDocuments(query);

    res.json({
      reports,
      totalPages: Math.ceil(total / limit),
      currentPage: page,
      total
    });

  } catch (error) {
    console.error('Get reports error:', error);
    res.status(500).json({ error: 'Failed to fetch reports' });
  }
});

// GET /api/reports/:id - Get specific report
app.get('/api/reports/:id', authenticateToken, async (req, res) => {
  try {
    const { id } = req.params;
    const user = await User.findById(req.user.userId);

    const report = await Report.findById(id)
      .populate('school', 'name city state')
      .populate('createdBy', 'firstName lastName');

    if (!report) {
      return res.status(404).json({ error: 'Report not found' });
    }

    // Check access permissions
    if (user.role === 'student' && !report.isPublic) {
      return res.status(403).json({ error: 'Access denied' });
    }

    // Update view count and last viewed
    report.viewCount += 1;
    report.lastViewed = new Date();
    await report.save();

    res.json(report);

  } catch (error) {
    console.error('Get report error:', error);
    res.status(500).json({ error: 'Failed to fetch report' });
  }
});

// Helper functions for report generation
async function generateAdmissionReport(schoolId, filters) {
  const query = { school: schoolId };
  
  if (filters?.dateRange) {
    query.createdAt = {
      $gte: new Date(filters.dateRange.start),
      $lte: new Date(filters.dateRange.end)
    };
  }

  const admissions = await Admission.find(query).populate('student', 'firstName lastName');
  
  const statusCounts = admissions.reduce((acc, admission) => {
    acc[admission.status] = (acc[admission.status] || 0) + 1;
    return acc;
  }, {});

  return {
    totalApplications: admissions.length,
    statusBreakdown: statusCounts,
    recentApplications: admissions.slice(0, 10),
    gradeDistribution: admissions.reduce((acc, admission) => {
      acc[admission.grade] = (acc[admission.grade] || 0) + 1;
      return acc;
    }, {})
  };
}

async function generateAcademicReport(schoolId, filters) {
  // This would typically include academic performance data
  // For now, returning mock data
  return {
    totalStudents: 150,
    averageGrade: 'B+',
    passRate: 85.5,
    topPerformers: [],
    subjectWisePerformance: {}
  };
}

async function generateEventReport(schoolId, filters) {
  const query = { school: schoolId };
  
  if (filters?.dateRange) {
    query.startDate = {
      $gte: new Date(filters.dateRange.start),
      $lte: new Date(filters.dateRange.end)
    };
  }

  const events = await Event.find(query);
  
  const eventTypeCounts = events.reduce((acc, event) => {
    acc[event.eventType] = (acc[event.eventType] || 0) + 1;
    return acc;
  }, {});

  return {
    totalEvents: events.length,
    eventTypeBreakdown: eventTypeCounts,
    totalParticipants: events.reduce((sum, event) => sum + event.currentParticipants, 0),
    upcomingEvents: events.filter(event => event.startDate > new Date()).slice(0, 5)
  };
}

// GET /api/schools - Fetch all schools
app.get('/api/schools', async (req, res) => {
  try {
    // Check if MongoDB is connected
    if (mongoose.connection.readyState !== 1) {
      console.log('MongoDB not connected, returning sample data');
      // Return sample data when MongoDB is not available
      const sampleSchools = [
        {
          _id: 'sample1',
          name: 'Greenwood High School',
          address: '123 Education Street, Near Central Park',
          city: 'Mumbai',
          state: 'Maharashtra',
          contact: '9876543210',
          email_id: 'info@greenwood.edu',
          image: null,
          createdAt: new Date(),
          updatedAt: new Date()
        },
        {
          _id: 'sample2',
          name: 'Riverside Academy',
          address: '456 Learning Avenue, Riverside District',
          city: 'Delhi',
          state: 'Delhi',
          contact: '9876543211',
          email_id: 'contact@riverside.edu',
          image: null,
          createdAt: new Date(),
          updatedAt: new Date()
        }
      ];
      return res.json(sampleSchools);
    }
    
    const schools = await School.find().sort({ createdAt: -1 });
    console.log(`Fetched ${schools.length} schools`);
    res.json(schools);
  } catch (error) {
    console.error('Database error:', error);
    res.status(500).json({ 
      error: 'Failed to fetch schools',
      details: error.message 
    });
  }
});

// DELETE /api/schools/:id - Delete school
app.delete('/api/schools/:id', authenticateToken, requireRole(['teacher']), async (req, res) => {
  try {
    const { id } = req.params;

    // Check if MongoDB is connected
    if (mongoose.connection.readyState !== 1) {
      console.log('MongoDB not connected, cannot delete school');
      return res.status(503).json({ 
        error: 'Database not available. Please try again later.' 
      });
    }

    // Find and delete the school
    const school = await School.findByIdAndDelete(id);
    
    if (!school) {
      return res.status(404).json({ error: 'School not found' });
    }

    // Delete the associated image file if it exists
    if (school.image) {
      const imagePath = path.join(__dirname, '../public', school.image);
      if (fs.existsSync(imagePath)) {
        fs.unlinkSync(imagePath);
        console.log('Deleted image file:', imagePath);
      }
    }

    console.log('School deleted successfully:', school.name);
    res.json({ 
      message: 'School deleted successfully',
      deletedSchool: {
        id: school._id,
        name: school.name
      }
    });

  } catch (error) {
    console.error('Error deleting school:', error);
    res.status(500).json({ 
      error: 'Failed to delete school',
      details: error.message 
    });
  }
});

// POST /api/schools - Add new school
app.post('/api/schools', upload.single('image'), async (req, res) => {
  try {
    // Check if MongoDB is connected
    if (mongoose.connection.readyState !== 1) {
      console.log('MongoDB not connected, simulating school addition');
      // Simulate successful addition when MongoDB is not available
      return res.status(201).json({ 
        message: 'School added successfully (simulated - MongoDB not connected)',
        id: 'simulated_' + Date.now()
      });
    }
    
    console.log('Received request body:', req.body);
    console.log('Received file:', req.file);
    
    const { name, address, city, state, contact, email_id } = req.body;
    
    // Validate required fields
    if (!name || !address || !city || !state || !contact || !email_id) {
      console.log('Validation failed: Missing required fields');
      return res.status(400).json({ error: 'All fields are required' });
    }

    let imagePath = null;
    
    // Handle file upload
    if (req.file) {
      imagePath = `/schoolImages/${req.file.filename}`;
      console.log('Image uploaded:', imagePath);
    }

    // Create new school document
    const school = new School({
      name,
      address,
      city,
      state,
      contact,
      email_id,
      image: imagePath
    });

    // Save to database
    const savedSchool = await school.save();
    console.log('School added successfully with ID:', savedSchool._id);

    res.status(201).json({ 
      message: 'School added successfully', 
      id: savedSchool._id 
    });
  } catch (error) {
    console.error('Error adding school:', error);
    
    // Handle validation errors
    if (error.name === 'ValidationError') {
      const errors = Object.values(error.errors).map(err => err.message);
      return res.status(400).json({ 
        error: 'Validation failed',
        details: errors 
      });
    }
    
    res.status(500).json({ 
      error: 'Failed to add school',
      details: error.message 
    });
  }
});

// Global error handler
app.use((err, req, res, next) => {
  console.error('Global error handler:', err);
  res.status(500).json({
    error: 'Internal server error',
    message: err.message
  });
});

// Serve React app for all other routes
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, '../dist/index.html'));
});

// Start server
app.listen(PORT, '0.0.0.0', () => {
  console.log(`🚀 Server running on port ${PORT}`);
  console.log(`📱 Health check: http://localhost:${PORT}/api/health`);
  console.log(`🌐 API endpoint: http://localhost:${PORT}/api/schools`);
  console.log(`📊 MongoDB status: ${mongoose.connection.readyState === 1 ? 'Connected' : 'Disconnected'}`);
});