import bcrypt from 'bcryptjs';
import { User } from '../models/User.js';
import { Job } from '../models/Job.js';
import { Application } from '../models/Application.js';
import { Mentorship } from '../models/Mentorship.js';
import { Message } from '../models/Message.js';
import { Event } from '../models/Event.js';
import { Campaign } from '../models/Campaign.js';
import { Donation } from '../models/Donation.js';
import { Notification } from '../models/Notification.js';
import { InstitutionalRecord } from '../models/InstitutionalRecord.js';

/**
 * Isolated integration test fixtures (used exclusively by backend tests).
 */
export async function setupTestFixtures() {
  await Promise.all([
    User.deleteMany({}),
    Job.deleteMany({}),
    Application.deleteMany({}),
    Mentorship.deleteMany({}),
    Message.deleteMany({}),
    Event.deleteMany({}),
    Campaign.deleteMany({}),
    Donation.deleteMany({}),
    Notification.deleteMany({}),
    InstitutionalRecord.deleteMany({}),
  ]);

  const passwordHash = await bcrypt.hash('Demo@123', 10);

  const users = await User.insertMany([
    {
      name: 'Alex Johnson',
      email: 'alex.johnson@student.alumini.edu',
      passwordHash,
      role: 'student',
      avatarInitials: 'AJ',
      department: 'Computer Science & Engineering',
      graduationYear: 2026,
      rollNumber: '22CSE1042',
      skills: ['React', 'Node.js', 'Docker', 'AWS', 'Python', 'TypeScript', 'MongoDB', 'Tailwind CSS'],
      interests: ['Cloud Architecture', 'Full Stack Development'],
      cgpa: 8.9,
      verificationStatus: 'verified',
      verificationMethod: 'seeded',
    },
    {
      name: 'Priya Patel',
      email: 'priya.patel@student.alumini.edu',
      passwordHash,
      role: 'student',
      avatarInitials: 'PP',
      department: 'Computer Science & Engineering',
      graduationYear: 2026,
      rollNumber: '22CSE1087',
      skills: ['Python', 'TensorFlow', 'PyTorch', 'FastAPI', 'SQL', 'React', 'Machine Learning'],
      cgpa: 9.2,
      verificationStatus: 'verified',
      verificationMethod: 'seeded',
    },
    {
      name: 'Rohan Verma',
      email: 'rohan.verma@student.alumini.edu',
      passwordHash,
      role: 'student',
      avatarInitials: 'RV',
      department: 'Information Technology',
      graduationYear: 2027,
      rollNumber: '23IT2015',
      skills: ['Node.js', 'Go', 'MongoDB', 'Docker', 'PostgreSQL'],
      cgpa: 8.4,
      verificationStatus: 'verified',
      verificationMethod: 'seeded',
    },
    {
      name: 'Sneha Nair',
      email: 'sneha.nair@student.alumini.edu',
      passwordHash,
      role: 'student',
      avatarInitials: 'SN',
      department: 'Electronics & Communication',
      graduationYear: 2026,
      rollNumber: '22ECE3019',
      skills: ['React', 'JavaScript', 'TypeScript', 'Python'],
      cgpa: 8.7,
      verificationStatus: 'verified',
      verificationMethod: 'seeded',
    },
    {
      name: 'Sarah Jenkins',
      email: 'sarah.jenkins@alumni.alumini.edu',
      passwordHash,
      role: 'alumni',
      avatarInitials: 'SJ',
      department: 'Computer Science & Engineering',
      graduationYear: 2018,
      company: 'Google',
      jobTitle: 'Senior Cloud Architect',
      skills: ['AWS', 'Google Cloud', 'Kubernetes', 'Docker', 'Python', 'DevOps'],
      experienceYears: 8,
      isAvailableForMentorship: true,
      verificationStatus: 'verified',
      verificationMethod: 'seeded',
    },
    {
      name: 'Vrushabh Jain',
      email: 'vrushabh.jain@alumni.alumini.edu',
      passwordHash,
      role: 'alumni',
      avatarInitials: 'VJ',
      department: 'Computer Science & Engineering',
      graduationYear: 2017,
      company: 'Microsoft',
      jobTitle: 'Staff AI & Platform Engineer',
      skills: ['Python', 'Machine Learning', 'Node.js', 'Kubernetes'],
      experienceYears: 9,
      isAvailableForMentorship: true,
      verificationStatus: 'verified',
      verificationMethod: 'seeded',
    },
    {
      name: 'Rahul Verma',
      email: 'rahul.verma@alumni.alumini.edu',
      passwordHash,
      role: 'alumni',
      avatarInitials: 'RV',
      department: 'Information Technology',
      graduationYear: 2020,
      company: 'Stripe',
      jobTitle: 'Product Engineer',
      skills: ['React', 'TypeScript', 'Node.js', 'MongoDB'],
      experienceYears: 6,
      isAvailableForMentorship: true,
      verificationStatus: 'verified',
      verificationMethod: 'seeded',
    },
    {
      name: 'David Chen',
      email: 'david.chen@alumni.alumini.edu',
      passwordHash,
      role: 'alumni',
      avatarInitials: 'DC',
      department: 'Computer Science & Engineering',
      graduationYear: 2016,
      company: 'Morgan Stanley',
      jobTitle: 'Lead Full Stack Developer',
      skills: ['React', 'TypeScript', 'Node.js', 'Java'],
      experienceYears: 10,
      isAvailableForMentorship: true,
      verificationStatus: 'verified',
      verificationMethod: 'seeded',
    },
    {
      name: 'Ananya Sharma',
      email: 'ananya.sharma@alumni.alumini.edu',
      passwordHash,
      role: 'alumni',
      avatarInitials: 'AS',
      department: 'Computer Science & Engineering',
      graduationYear: 2019,
      company: 'Amazon',
      jobTitle: 'Senior Applied Scientist',
      skills: ['Python', 'Machine Learning', 'TensorFlow', 'AWS'],
      experienceYears: 7,
      isAvailableForMentorship: true,
      verificationStatus: 'verified',
      verificationMethod: 'seeded',
    },
    {
      name: 'Dr. Meera Krishnan',
      email: 'admin@alumini.edu',
      passwordHash,
      role: 'admin',
      avatarInitials: 'MK',
      department: 'Alumni Relations & Placement Cell',
      graduationYear: 2008,
      company: 'Institute of Technology',
      jobTitle: 'Dean of Alumni Relations',
      isAvailableForMentorship: false,
      verificationStatus: 'verified',
      verificationMethod: 'seeded',
    },
  ]);

  const byEmail = Object.fromEntries(users.map((u) => [u.email, u]));
  const alex = byEmail['alex.johnson@student.alumini.edu'];
  const priya = byEmail['priya.patel@student.alumini.edu'];
  const sarah = byEmail['sarah.jenkins@alumni.alumini.edu'];
  const vrushabh = byEmail['vrushabh.jain@alumni.alumini.edu'];
  const david = byEmail['david.chen@alumni.alumini.edu'];
  const rahul = byEmail['rahul.verma@alumni.alumini.edu'];
  const ananya = byEmail['ananya.sharma@alumni.alumini.edu'];
  const admin = byEmail['admin@alumini.edu'];

  await InstitutionalRecord.insertMany([
    {
      rollNumber: '22CSE1042',
      name: 'Alex Johnson',
      email: 'alex.johnson@student.alumini.edu',
      department: 'Computer Science & Engineering',
      graduationYear: 2026,
      recordType: 'student',
      claimedBy: alex._id,
    },
    {
      rollNumber: '22CSE1099',
      name: 'Ankit Sharma',
      email: 'ankit.sharma@gmail.com',
      department: 'Computer Science & Engineering',
      graduationYear: 2026,
      recordType: 'student',
      claimedBy: null,
    },
    {
      rollNumber: '17CSE0412',
      name: 'Ritu Deshmukh',
      email: 'ritu.college17@alumini.edu',
      department: 'Computer Science & Engineering',
      graduationYear: 2017,
      recordType: 'alumni',
      claimedBy: null,
    },
  ]);

  await Job.insertMany([
    {
      postedBy: sarah._id,
      title: 'Junior Cloud & DevOps Specialist',
      company: 'Google',
      location: 'Remote (India)',
      workMode: 'Remote',
      jobType: 'Full-Time',
      compensation: '₹12 - 18 LPA',
      description: 'Automate cloud infrastructure and container pipelines.',
      requiredSkills: ['AWS', 'Docker', 'Kubernetes', 'Python'],
      status: 'open',
      isReferral: true,
    },
  ]);

  await Mentorship.insertMany([
    {
      studentId: alex._id,
      mentorId: vrushabh._id,
      topic: 'System Design',
      goalDescription: 'Interview prep',
      aiMatchScore: 89,
      status: 'active',
    },
    {
      studentId: alex._id,
      mentorId: sarah._id,
      topic: 'Cloud Architecture & Kubernetes',
      goalDescription: 'Cloud career roadmap',
      aiMatchScore: 94,
      status: 'pending',
    },
    {
      studentId: priya._id,
      mentorId: ananya._id,
      topic: 'Applied ML',
      goalDescription: 'ML portfolio review',
      aiMatchScore: 95,
      status: 'accepted',
    },
  ]);

  await Event.insertMany([
    {
      createdBy: admin._id,
      title: 'Annual Alumni Reunion 2026',
      category: 'Alumni Reunion',
      description: 'Reconnect across campus.',
      eventDate: '2026-12-20',
      location: 'Main Auditorium',
      capacity: 300,
      status: 'upcoming',
      rsvps: [{ userId: sarah._id, status: 'going' }],
    },
    {
      createdBy: sarah._id,
      title: 'Cloud Native Workshop',
      category: 'Workshop',
      description: 'Kubernetes hands-on.',
      eventDate: '2026-12-14',
      location: 'Seminar Hall B',
      capacity: 120,
      status: 'upcoming',
      rsvps: [{ userId: alex._id, status: 'going' }],
    },
    {
      createdBy: admin._id,
      title: 'Career Fair 2027',
      category: 'Career Fair',
      description: 'Campus referral booths.',
      eventDate: '2027-01-08',
      location: 'Placement Atrium',
      capacity: 250,
      status: 'upcoming',
      rsvps: [{ userId: david._id, status: 'going' }],
    },
  ]);

  const campaigns = await Campaign.insertMany([
    {
      title: 'Merit-Cum-Means Student Scholarship Fund',
      category: 'Scholarships',
      description: 'Supports student tuition grants.',
      goalAmount: 1000000,
      status: 'active',
      createdBy: admin._id,
    },
  ]);

  await Donation.create({
    campaignId: campaigns[0]._id,
    donorId: rahul._id,
    amount: 75000,
    message: 'Glad to support students!',
    receiptCode: 'AC-RCPT-2026-1001',
  });
}
