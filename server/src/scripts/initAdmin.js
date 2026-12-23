import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import { connectDatabase, disconnectDatabase } from '../config/db.js';
import { User, SiteSetting } from '../models/index.js';
import { ACCOUNT_STATUS, ROLES } from '../constants/index.js';
import { normalizeEmail } from '../utils/strings.js';

const initAdmin = async () => {
  await connectDatabase();

  const name = process.env.INIT_ADMIN_NAME || 'ShabdBan Admin';
  const email = normalizeEmail(
    process.env.INIT_ADMIN_EMAIL || 'admin@shabdban.local'
  );
  let password = process.env.INIT_ADMIN_PASSWORD || '';
  let generated = false;

  if (!password) {
    password = crypto.randomBytes(12).toString('base64url');
    generated = true;
  }

  const existing = await User.findOne({ email });
  if (existing) {
    console.log(`Admin user already exists: ${email} (role: ${existing.role})`);
  } else {
    const passwordHash = await bcrypt.hash(password, 12);
    await User.create({
      fullName: name,
      email,
      passwordHash,
      role: ROLES.ADMIN,
      accountStatus: ACCOUNT_STATUS.ACTIVE,
      emailVerified: true,
    });
    console.log(`Created initial Admin account: ${email}`);
    if (generated) {
      console.log(`Generated temporary password (save this now): ${password}`);
    }
  }

  await SiteSetting.findOneAndUpdate(
    { key: 'main' },
    { $setOnInsert: { key: 'main' } },
    { upsert: true }
  );

  await disconnectDatabase();
};

initAdmin().catch((err) => {
  console.error('Failed to initialize Admin:', err);
  process.exit(1);
});
