import mongoose from 'mongoose';
import dotenv from 'dotenv';
import School from './server/models/School.js';

dotenv.config();

async function setupDatabase() {
  try {
    // Connect to MongoDB
    const mongoURI = process.env.MONGODB_URI || 'mongodb://localhost:27017/schooldb';
    console.log('🔌 Connecting to MongoDB...');
    console.log('📍 URI:', mongoURI);
    
    await mongoose.connect(mongoURI);
    console.log('✅ Connected to MongoDB successfully');

    // Clear existing schools (optional - remove this if you want to keep existing data)
    console.log('🧹 Clearing existing schools...');
    await School.deleteMany({});
    console.log('✅ Existing schools cleared');

    // Add sample schools data
    console.log('📚 Adding sample schools...');
    const sampleSchools = [
      {
        name: 'Greenwood High School',
        address: '123 Education Street, Near Central Park',
        city: 'Mumbai',
        state: 'Maharashtra',
        contact: '9876543210',
        email_id: 'info@greenwood.edu',
        image: null
      },
      {
        name: 'Riverside Academy',
        address: '456 Learning Avenue, Riverside District',
        city: 'Delhi',
        state: 'Delhi',
        contact: '9876543211',
        email_id: 'contact@riverside.edu',
        image: null
      },
      {
        name: 'Sunshine Public School',
        address: '789 Knowledge Road, Tech Hub Area',
        city: 'Bangalore',
        state: 'Karnataka',
        contact: '9876543212',
        email_id: 'admin@sunshine.edu',
        image: null
      },
      {
        name: 'Mountain View International',
        address: '321 Hillside Drive, Mountain View',
        city: 'Pune',
        state: 'Maharashtra',
        contact: '9876543213',
        email_id: 'admissions@mountainview.edu',
        image: null
      },
      {
        name: 'Coastal Learning Center',
        address: '654 Beach Road, Coastal Area',
        city: 'Chennai',
        state: 'Tamil Nadu',
        contact: '9876543214',
        email_id: 'info@coastal.edu',
        image: null
      }
    ];

    const createdSchools = await School.insertMany(sampleSchools);
    console.log(`✅ Successfully added ${createdSchools.length} sample schools`);
    
    console.log('\n🎉 MongoDB database setup completed successfully!');
    console.log('📊 Database name: schooldb');
    console.log('📁 Collection: schools');
    console.log('🔗 You can now start the application with: npm run dev');
    
  } catch (error) {
    console.error('❌ Error setting up database:', error.message);
    console.log('\n🔧 Troubleshooting steps:');
    console.log('1. Make sure MongoDB server is running (mongod)');
    console.log('2. Check if MongoDB is accessible on localhost:27017');
    console.log('3. Verify you have permission to create databases');
    console.log('\n📥 To install MongoDB:');
    console.log('1. Download from https://www.mongodb.com/try/download/community');
    console.log('2. Install and start the MongoDB service');
    console.log('3. Or use MongoDB Atlas (cloud) and update MONGODB_URI in .env');
    console.log('\n🌐 For MongoDB Atlas:');
    console.log('1. Go to https://www.mongodb.com/atlas');
    console.log('2. Create a free cluster');
    console.log('3. Get connection string and update MONGODB_URI in .env');
  } finally {
    if (mongoose.connection.readyState === 1) {
      await mongoose.disconnect();
      console.log('🔌 Disconnected from MongoDB');
    }
  }
}

setupDatabase();
