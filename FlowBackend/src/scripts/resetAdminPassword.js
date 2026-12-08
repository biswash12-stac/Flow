// src/scripts/resetAdminPassword.js

import dotenv from 'dotenv';
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';

dotenv.config();

// 1. We are using MONGODB_URI to match your .env file
const MONGODB_URI = process.env.MONGODB_URI; 
const SALT_ROUNDS = 10;

async function main() {
  const [, , email, newPassword] = process.argv;

  if (!email || !newPassword) {
    console.error('❌ Usage: node src/scripts/resetAdminPassword.js <email> <newPassword>');
    process.exit(1);
  }

  // 2. Check for MONGODB_URI, not MONGO_URI
  if (!MONGODB_URI) {
    console.error('❌ MONGODB_URI is not set in your .env file');
    process.exit(1);
  }

  if (newPassword.length < 6) {
    console.error('❌ Password must be at least 6 characters');
    process.exit(1);
  }

  try {
    // 3. Connect using MONGODB_URI
    await mongoose.connect(MONGODB_URI);
    console.log('✅ Connected to MongoDB');

    const usersCollection = mongoose.connection.collection('users');

    const user = await usersCollection.findOne({ email: email.toLowerCase().trim() });

    if (!user) {
      console.error(`❌ No user found with email: ${email}`);
      process.exit(1);
    }

    if (user.role !== 'admin') {
      console.warn(`⚠️  User "${email}" exists but role is "${user.role}", not "admin". Resetting anyway...`);
    }

    const hashedPassword = await bcrypt.hash(newPassword, SALT_ROUNDS);

    const result = await usersCollection.updateOne(
      { _id: user._id },
      {
        $set: {
          password: hashedPassword,
          updatedAt: new Date(),
        },
      }
    );

    if (result.modifiedCount === 1) {
      console.log(`✅ Password reset successfully for: ${email}`);
      console.log(`   New password: ${newPassword}`);
    } else {
      console.error('❌ Update failed — no document modified');
    }
  } catch (err) {
    console.error('❌ Error:', err.message);
  } finally {
    await mongoose.connection.close();
    process.exit(0);
  }
}

main();