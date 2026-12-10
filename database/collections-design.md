# AluminiConnect MongoDB Collections (D1 – D7 + Registry, Auth & Notifications)

Aligned with the Level 1 DFD and MERN System Architecture:

- **D1 — `users`**: Students, Verified/Pending Alumni, and Institute Admins (`name`, `email` sparse `unique`, `passwordHash`, `role`, `department`, `graduationYear`, `rollNumber`, `company`, `jobTitle`, `industry`, `location`, `bio`, `skills[]`, `interests[]`, `cgpa`, `experienceYears`, `isAvailableForMentorship`, `verificationStatus`, `verificationMethod`, `idProofImage`, `isActive`, `emailVerified`, `loginCount`, `lastActiveAt`).
- **`institutionalrecords`**: Official college registry (`rollNumber`, `name`, `email`, `department`, `graduationYear`, `recordType`, `claimedBy` -> `User`).
- **`otpverifications`**: 6-digit email verification OTPs with automatic TTL expiry (`email`, `otpCode`, `purpose`, `verified`, `expiresAt`).
- **D2 — `jobs`**: Job, Internship, and Alumni Referral postings (`postedBy` -> `User`, `title`, `company`, `location`, `workMode`, `jobType`, `compensation`, `description`, `requiredSkills[]`, `experienceLevel`, `status`, `closedAt`, `isReferral`).
- **D3 — `applications`**: Candidate job applications (`jobId` -> `Job`, `applicantId` -> `User`, `coverNote`, `resumeUrl`, `aiFitScore`, `matchedSkills[]`, `status`, `reviewerNotes`).
- **D4 — `mentorships`**: Student-Alumni mentorship requests & active pairs (`studentId` -> `User`, `mentorId` -> `User`, `topic`, `goalDescription`, `preferredSlot`, `aiMatchScore`, `status`, `mentorNotes`, `meetingLink`, `sessionsCompleted`).
- **D5 — `messages`**: Direct messages between verified connections (`senderId`, `receiverId`, `content`, `isRead`).
- **D6 — `events`**: Institutional & alumni events (`createdBy`, `title`, `category`, `description`, `eventDate`, `location`, `mode`, `capacity`, `status`, `rsvps[]`).
- **D7 — `campaigns` & `donations`**: Fundraising campaigns (`goalAmount`, `allowOverflow`, `autoCloseOnGoal`, `status`, `closedAt`) and payment-tracked donations with unique receipt codes (`campaignId`, `donorId`, `amount`, `message`, `isAnonymous`, `receiptCode`, `paymentStatus`).
- **`notifications`**: In-app alerts with automatic 3-day MongoDB TTL index (`userId`, `channel`, `title`, `body`, `link`, `isRead`).
