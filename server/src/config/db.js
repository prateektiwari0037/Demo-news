import dns from 'node:dns';
import mongoose from 'mongoose';
import { env } from '../config/env.js';
import { logger } from '../utils/logger.js';

let supportsTransactions = false;

export const connectDatabase = async (uri = env.mongodbUri) => {
  mongoose.set('strictQuery', true);

  const databaseName = new URL(uri).pathname.slice(1);
  const options = {
    autoIndex: true,
    serverSelectionTimeoutMS: 8000,
    ...(databaseName ? {} : { dbName: 'shabdban' }),
  };

  try {
    await mongoose.connect(uri, options);
  } catch (error) {
    if (error.code !== 'ECONNREFUSED' || error.syscall !== 'querySrv') {
      throw error;
    }

    dns.setServers(env.mongodbDnsServers);
    logger.warn('System DNS refused MongoDB SRV lookup; retrying with fallback DNS', {
      dnsServers: env.mongodbDnsServers,
    });
    await mongoose.connect(uri, options);
  }

  try {
    const admin = mongoose.connection.db.admin();
    const hello = await admin.command({ hello: 1 });
    supportsTransactions = Boolean(hello.setName || hello.msg === 'isdbgrid');
    logger.info('MongoDB connected', {
      db: mongoose.connection.name,
      replicaSet: hello.setName || null,
      transactionsSupported: supportsTransactions,
    });
  } catch (err) {
    supportsTransactions = false;
    logger.warn('MongoDB connected; could not detect replica set status', {
      error: err.message,
    });
  }

  return mongoose.connection;
};

export const disconnectDatabase = async () => {
  await mongoose.disconnect();
};

export const isTransactionSupported = () => supportsTransactions;

/**
 * Runs callback inside a MongoDB multi-document transaction when connected to a replica set.
 * Falls back to running without a transaction session on standalone local MongoDB instances,
 * logging a warning so development remains frictionless while replica sets get full ACID guarantees.
 */
export const withTransaction = async (fn) => {
  if (!supportsTransactions) {
    return fn(null);
  }
  const session = await mongoose.startSession();
  try {
    let result;
    await session.withTransaction(async () => {
      result = await fn(session);
    });
    return result;
  } finally {
    await session.endSession();
  }
};
