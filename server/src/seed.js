require('dotenv').config();
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const User = require('./models/User');
const Ticket = require('./models/Ticket');

async function seed() {
  await mongoose.connect(process.env.MONGODB_URI );
  const password = await bcrypt.hash(process.env.SEED_PASSWORD || 'DeskDemo2026!', 12);
  const people = [
    { name: 'Olivia Rhye', email: 'admin@supportdesk.test', role: 'admin' },
    { name: 'Phoenix Baker', email: 'agent@supportdesk.test', role: 'agent' },
    { name: 'Lana Steiner', email: 'employee1@supportdesk.test', role: 'employee' },
    { name: 'Demi Wilkinson', email: 'employee2@supportdesk.test', role: 'employee' },
  ];
  const users = {};
  for (const person of people) {
    users[person.role + (person.email.includes('2@') ? '2' : person.email.includes('1@') ? '1' : '')] = await User.findOneAndUpdate(
      { email: person.email }, { $set: { ...person, password } }, { upsert: true, new: true, setDefaultsOnInsert: true },
    );
  }
  if (!await Ticket.exists({})) {
    await Ticket.insertMany([
      { title: 'Can’t access my account', description: 'I’m locked out after resetting my password. The verification code never arrives in my inbox.', priority: 'high', status: 'open', createdBy: users.employee1._id, assignedTo: users.agent._id, comments: [{ body: 'I’m looking into the verification service now.', author: users.agent._id }] },
      { title: 'Request for design software', description: 'Could I get access to the design workspace for the new project starting next week?', priority: 'medium', status: 'in-progress', createdBy: users.employee2._id, assignedTo: users.agent._id },
      { title: 'Laptop running very slowly', description: 'My computer has been taking several minutes to start up since the latest update.', priority: 'low', status: 'resolved', createdBy: users.employee1._id, assignedTo: users.agent._id },
    ]);
  }
  console.log('Seeded 1 admin, 1 agent, and 2 employees. Sample tickets are added only to an empty ticket database.');
  console.log('Demo password:', process.env.SEED_PASSWORD || 'DeskDemo2026!');
  await mongoose.disconnect();
}

seed().catch((error) => { console.error(error); process.exit(1); });
