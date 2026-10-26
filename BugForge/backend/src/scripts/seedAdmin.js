import dotenv from 'dotenv';
import mongoose from 'mongoose';
import User from '../models/User.js';
import { connectDB, disconnectDB } from '../config/db.js';

dotenv.config();

const seedAdmin = async () => {
  console.log('--- BugForge Administrator Seed Script ---');

  const name = process.env.ADMIN_NAME || 'BugForge Administrator';
  const email = process.env.ADMIN_EMAIL;
  const password = process.env.ADMIN_PASSWORD;
  const college = process.env.ADMIN_COLLEGE || 'BugForge Security Team';

  if (!email || !password) {
    console.error('❌ Error: Both ADMIN_EMAIL and ADMIN_PASSWORD must be defined in your .env file.');
    console.error('Example in .env:');
    console.error('  ADMIN_EMAIL=admin@bugforge.college.edu');
    console.error('  ADMIN_PASSWORD=YourStrongSecretPassword123!');
    process.exit(1);
  }

  if (password.length < 8) {
    console.error('❌ Error: ADMIN_PASSWORD must be at least 8 characters long for security.');
    process.exit(1);
  }

  try {
    const conn = await connectDB();
    if (!conn) {
      console.error('❌ Could not connect to MongoDB. Please check your MONGODB_URI in .env.');
      process.exit(1);
    }

    const cleanEmail = email.toLowerCase().trim();
    let existing = await User.findOne({ email: cleanEmail }).select('+password');

    if (existing) {
      if (existing.role === 'ADMIN') {
        console.log(`ℹ️  Administrator with email [${cleanEmail}] already exists.`);
        console.log('Updating password to latest value provided in .env...');
        existing.password = password;
        existing.name = name;
        existing.college = college;
        await existing.save();
        console.log('✅ Administrator credentials updated successfully.');
      } else {
        console.log(`⚠️ User with email [${cleanEmail}] exists with role [${existing.role}]. Elevating to ADMIN...`);
        existing.role = 'ADMIN';
        existing.password = password;
        await existing.save();
        console.log('✅ User successfully promoted to ADMIN.');
      }
    } else {
      const admin = new User({
        name,
        email: cleanEmail,
        password,
        role: 'ADMIN',
        college,
        department: 'Security Operations',
      });

      await admin.save();
      console.log(`✅ Administrator account created successfully: ${cleanEmail}`);
    }

    console.log('-------------------------------------------');
  } catch (error) {
    console.error('❌ Error during admin seed:', error.message);
  } finally {
    await disconnectDB();
    process.exit(0);
  }
};

seedAdmin();
