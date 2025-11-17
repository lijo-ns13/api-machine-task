#!/usr/bin/env node

/**
 * Setup verification script
 * Checks if all required environment variables and services are configured
 */

require('dotenv').config();
const { Pool } = require('pg');
const redis = require('redis');

const checks = {
  env: false,
  postgres: false,
  redis: false,
};

async function checkEnv() {
  console.log('Checking environment variables...');
  const required = ['DB_HOST', 'DB_NAME', 'DB_USER', 'DB_PASSWORD'];
  const missing = required.filter((key) => !process.env[key]);
  
  if (missing.length > 0) {
    console.log(`❌ Missing environment variables: ${missing.join(', ')}`);
    console.log('   Please check your .env file');
    return false;
  }
  
  console.log('✅ Environment variables configured');
  checks.env = true;
  return true;
}

async function checkPostgres() {
  console.log('Checking PostgreSQL connection...');
  const pool = new Pool({
    host: process.env.DB_HOST,
    port: process.env.DB_PORT || 5432,
    database: process.env.DB_NAME,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
  });

  try {
    await pool.query('SELECT NOW()');
    console.log('✅ PostgreSQL connection successful');
    checks.postgres = true;
    await pool.end();
    return true;
  } catch (error) {
    console.log(`❌ PostgreSQL connection failed: ${error.message}`);
    await pool.end();
    return false;
  }
}

async function checkRedis() {
  console.log('Checking Redis connection...');
  const client = redis.createClient({
    socket: {
      host: process.env.REDIS_HOST || 'localhost',
      port: process.env.REDIS_PORT || 6379,
    },
    password: process.env.REDIS_PASSWORD || undefined,
  });

  try {
    await client.connect();
    await client.ping();
    console.log('✅ Redis connection successful');
    checks.redis = true;
    await client.quit();
    return true;
  } catch (error) {
    console.log(`⚠️  Redis connection failed: ${error.message}`);
    console.log('   Application will work without caching');
    await client.quit().catch(() => {});
    return false;
  }
}

async function main() {
  console.log('🔍 Verifying setup...\n');
  
  await checkEnv();
  if (checks.env) {
    await checkPostgres();
  }
  await checkRedis();
  
  console.log('\n📊 Summary:');
  console.log(`   Environment: ${checks.env ? '✅' : '❌'}`);
  console.log(`   PostgreSQL: ${checks.postgres ? '✅' : '❌'}`);
  console.log(`   Redis: ${checks.redis ? '✅' : '⚠️  (optional)'}`);
  
  if (checks.env && checks.postgres) {
    console.log('\n✅ Setup verification complete! You can start the server with: npm start');
  } else {
    console.log('\n❌ Setup incomplete. Please fix the issues above.');
    process.exit(1);
  }
}

main().catch(console.error);

