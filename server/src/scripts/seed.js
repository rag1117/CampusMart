import '../config/env.js';
import mongoose from 'mongoose';
import { connectDatabase } from '../config/db.js';
import { User } from '../models/User.js';
import { Product } from '../models/Product.js';

const sampleProducts = [
  {
    title: 'Engineering Mathematics Textbook',
    description: 'Third semester syllabus, light pencil notes. Good for quick revision.',
    price: 350,
    category: 'Books',
    condition: 'Good',
    images: [],
  },
  {
    title: 'USB-C Laptop Charger 65W',
    description: 'Works with most modern laptops. Selling because I upgraded.',
    price: 800,
    category: 'Electronics',
    condition: 'Like New',
    images: [],
  },
  {
    title: 'Study Desk Lamp',
    description: 'Adjustable arm, warm white LED. Perfect for hostel desk.',
    price: 450,
    category: 'Furniture',
    condition: 'Good',
    images: [],
  },
];

async function seed() {
  await connectDatabase();

  await Product.deleteMany({});
  await User.deleteMany({ email: 'demo.student@campusmart.test' });

  const demoUser = await User.create({
    name: 'Demo Student',
    email: 'demo.student@campusmart.test',
    password: 'demo123',
    college: 'Sample City College',
  });

  for (const item of sampleProducts) {
    await Product.create({
      ...item,
      seller: demoUser._id,
      contactEmail: demoUser.email,
    });
  }

  console.log('Seed complete. Demo login: demo.student@campusmart.test / demo123');
  await mongoose.connection.close();
}

seed().catch((err) => {
  console.error(err);
  process.exit(1);
});
