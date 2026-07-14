// Run with: npm run seed
// Wipes and re-populates departments, doctors, and inventory so the app
// has something to show immediately after setup.
require('dotenv').config();
const mongoose = require('mongoose');
const connectDB = require('./config/db');
const { seedDemoData } = require('./services/demoStore');
const Department = require('./models/Department');
const Doctor = require('./models/Doctor');
const InventoryItem = require('./models/InventoryItem');

const run = async () => {
  const connected = await connectDB();

  if (!connected) {
    seedDemoData();
    console.log('Demo seed data written');
    process.exit(0);
  }

  await Promise.all([Department.deleteMany({}), Doctor.deleteMany({}), InventoryItem.deleteMany({})]);

  const departments = await Department.insertMany([
    { name: 'General OPD', slug: 'general-opd', avgConsultMinutes: 6 },
    { name: 'Surgery', slug: 'surgery', avgConsultMinutes: 15 },
    { name: 'Orthopedics', slug: 'orthopedics', avgConsultMinutes: 10 },
    { name: 'Pediatrics', slug: 'pediatrics', avgConsultMinutes: 8 }
  ]);

  const bySlug = Object.fromEntries(departments.map((d) => [d.slug, d._id]));

  await Doctor.insertMany([
    { name: 'Dr. Sharma', department: bySlug['general-opd'], status: 'available' },
    { name: 'Dr. Verma', department: bySlug['surgery'], status: 'off' },
    { name: 'Dr. Singh', department: bySlug['orthopedics'], status: 'break' },
    { name: 'Dr. Gupta', department: bySlug['pediatrics'], status: 'available' }
  ]);

  await InventoryItem.insertMany([
    { name: 'Paracetamol 500mg', category: 'medicine', department: bySlug['general-opd'], quantity: 120, unit: 'strips', lowStockThreshold: 20 },
    { name: 'Surgical bandages', category: 'supply', department: bySlug['surgery'], quantity: 4, unit: 'rolls', lowStockThreshold: 10 },
    { name: 'IV fluid bags', category: 'supply', department: bySlug['surgery'], quantity: 0, unit: 'bags', lowStockThreshold: 5 },
    { name: 'Antiseptic solution', category: 'medicine', department: bySlug['orthopedics'], quantity: 30, unit: 'bottles', lowStockThreshold: 8 }
  ]);

  console.log('Seed data inserted');
  await mongoose.connection.close();
  process.exit(0);
};

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
