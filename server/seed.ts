import bcrypt from 'bcryptjs';
import { db } from './db.js';

export function seedDatabase(): void {
  const existing = db.prepare('SELECT COUNT(*) AS count FROM Users').get() as { count: number };
  if (existing.count > 0) {
    return;
  }

  const passwordHash = bcrypt.hashSync('Password123!', 10);

  db.exec('BEGIN');
  try {
    // 1. Users: 1 Admin, 2 Instructors, 8 Students
    const insertUser = db.prepare(
      'INSERT INTO Users (Name, Email, Password, Role, IsActive, CreatedAt) VALUES (?, ?, ?, ?, ?, ?)'
    );

    const adminId = Number(
      insertUser.run('Claire Bennett', 'admin@ecms.edu', passwordHash, 'Admin', 1, '2026-09-01 09:00:00').lastInsertRowid
    );
    const eleanorId = Number(
      insertUser.run('Dr. Eleanor Vance', 'eleanor@ecms.edu', passwordHash, 'Instructor', 1, '2026-09-02 10:00:00').lastInsertRowid
    );
    const marcusId = Number(
      insertUser.run('Marcus Sterling', 'marcus@ecms.edu', passwordHash, 'Instructor', 1, '2026-09-03 10:30:00').lastInsertRowid
    );

    const studentSeeds = [
      ['Liam Chen', 'liam@ecms.edu', 1, '2026-09-10 09:15:00'],
      ['Sofia Rodriguez', 'sofia@ecms.edu', 1, '2026-09-11 11:20:00'],
      ['Amara Okafor', 'amara@ecms.edu', 1, '2026-09-12 14:05:00'],
      ['Noah Lindqvist', 'noah@ecms.edu', 1, '2026-09-14 08:45:00'],
      ['Yuki Tanaka', 'yuki@ecms.edu', 1, '2026-09-15 16:30:00'],
      ['Tariq Al-Mansoor', 'tariq@ecms.edu', 1, '2026-09-16 12:10:00'],
      ['Elena Petrova', 'elena@ecms.edu', 1, '2026-09-18 10:50:00'],
      ['Mateo Silva', 'mateo@ecms.edu', 1, '2026-09-20 15:25:00'],
    ] as const;

    const studentIds: number[] = [];
    for (const [name, email, active, created] of studentSeeds) {
      studentIds.push(
        Number(insertUser.run(name, email, passwordHash, 'Student', active, created).lastInsertRowid)
      );
    }

    // 2. Levels (4 CEFR-aligned levels)
    const insertLevel = db.prepare(
      'INSERT INTO Levels (LevelName, Description, SortOrder) VALUES (?, ?, ?)'
    );
    const levelBeginner = Number(
      insertLevel.run('Beginner (A1-A2)', 'Foundational vocabulary, everyday phrases, and core sentence grammar.', 1).lastInsertRowid
    );
    const levelIntermediate = Number(
      insertLevel.run('Intermediate (B1)', 'Fluent conversation, structured paragraph writing, and practical listening.', 2).lastInsertRowid
    );
    const levelUpper = Number(
      insertLevel.run('Upper-Intermediate (B2)', 'Professional communication, nuanced idioms, and analytical reading.', 3).lastInsertRowid
    );
    const levelAdvanced = Number(
      insertLevel.run('Advanced (C1-C2)', 'Academic rhetoric, persuasive debate, and IELTS/Cambridge mastery.', 4).lastInsertRowid
    );

    // 3. Courses (6 courses spread across the levels and 2 instructors)
    const insertCourse = db.prepare(
      'INSERT INTO Courses (CourseName, Description, LevelID, InstructorID, CreatedAt) VALUES (?, ?, ?, ?, ?)'
    );

    const c1 = Number(
      insertCourse.run(
        'English Foundations & Everyday Speaking',
        'Build confidence in daily greetings, shopping, travel conversations, and clear pronunciation from day one.',
        levelBeginner,
        eleanorId,
        '2026-09-05 09:00:00'
      ).lastInsertRowid
    );
    const c2 = Number(
      insertCourse.run(
        'Essential Grammar & Sentence Craft',
        'Master present, past, and future tenses, prepositions, and natural word order through guided drills.',
        levelBeginner,
        marcusId,
        '2026-09-06 09:00:00'
      ).lastInsertRowid
    );
    const c3 = Number(
      insertCourse.run(
        'Conversational Fluency & Listening Lab',
        'Strengthen real-world listening comprehension, phrasal verbs, and spontaneous discussion skills.',
        levelIntermediate,
        marcusId,
        '2026-09-07 09:00:00'
      ).lastInsertRowid
    );
    const c4 = Number(
      insertCourse.run(
        'Academic Reading & Paragraph Writing',
        'Learn how to summarize articles, organize cohesive topic sentences, and write clear opinion essays.',
        levelIntermediate,
        eleanorId,
        '2026-09-08 09:00:00'
      ).lastInsertRowid
    );
    const c5 = Number(
      insertCourse.run(
        'Business English & Executive Communication',
        'Write crisp workplace emails, lead structured meetings, and deliver persuasive client presentations.',
        levelUpper,
        marcusId,
        '2026-09-09 09:00:00'
      ).lastInsertRowid
    );
    const c6 = Number(
      insertCourse.run(
        'Advanced Rhetoric, Debate & IELTS Mastery',
        'Refine academic vocabulary, complex clause structures, and high-band speaking and essay strategies.',
        levelAdvanced,
        eleanorId,
        '2026-09-10 09:00:00'
      ).lastInsertRowid
    );

    // 4. Enrollments (Liam = studentIds[0] enrolled in c1, c3, c5 so c2, c4, c6 are available to browse & enroll!)
    const insertEnrollment = db.prepare(
      'INSERT INTO Enrollments (StudentID, CourseID, EnrollmentDate) VALUES (?, ?, ?)'
    );

    const enrollmentPairs: Array<[number, number, string]> = [
      [studentIds[0], c1, '2026-10-01'],
      [studentIds[0], c3, '2026-10-03'],
      [studentIds[0], c5, '2026-10-05'],

      [studentIds[1], c1, '2026-10-02'],
      [studentIds[1], c2, '2026-10-04'],
      [studentIds[1], c4, '2026-10-08'],

      [studentIds[2], c2, '2026-10-02'],
      [studentIds[2], c3, '2026-10-06'],
      [studentIds[2], c6, '2026-10-10'],

      [studentIds[3], c1, '2026-10-03'],
      [studentIds[3], c4, '2026-10-07'],
      [studentIds[3], c5, '2026-10-12'],

      [studentIds[4], c3, '2026-10-04'],
      [studentIds[4], c5, '2026-10-09'],
      [studentIds[4], c6, '2026-10-14'],

      [studentIds[5], c2, '2026-10-05'],
      [studentIds[5], c4, '2026-10-11'],

      [studentIds[6], c1, '2026-10-06'],
      [studentIds[6], c5, '2026-10-13'],
      [studentIds[6], c6, '2026-10-16'],

      [studentIds[7], c2, '2026-10-08'],
      [studentIds[7], c3, '2026-10-12'],
      [studentIds[7], c4, '2026-10-18'],
    ];

    for (const [sid, cid, date] of enrollmentPairs) {
      insertEnrollment.run(sid, cid, date);
    }

    // 5. Lessons (3 lessons per course = 18 lessons)
    const insertLesson = db.prepare(
      'INSERT INTO Lessons (CourseID, LessonTitle, Content, OrderIndex, DurationMinutes) VALUES (?, ?, ?, ?, ?)'
    );

    const lessonsData: Array<[number, string, string, number, number]> = [
      // C1
      [c1, 'Greetings, Introductions & Small Talk', 'Key expressions for meeting new people naturally:\n\n1. Formal vs. Casual Greetings: "Good morning, pleased to meet you" vs. "Hey, how is it going?"\n2. Introducing Yourself: Share your name, hometown, and current role clearly.\n3. Follow-up Questions: Keep the conversation flowing using open prompts like "What brings you here today?"\n\nPractice Tip: Record a 60-second self-introduction and check your pacing and stress on key nouns.', 1, 25],
      [c1, 'Ordering Food & Navigating City Life', 'Essential polite structures for cafes, restaurants, and transit:\n\n- Polite Requests: "Could I have...", "I would like to order...", "Excuse me, where is the nearest station?"\n- Countable vs. Uncountable Nouns: "a cup of coffee", "some water", "two tickets".\n- Clarifying Prices & Directions: Listen for numbers, street names, and landmarks.', 2, 30],
      [c1, 'Pronunciation Clinic: Vowel Clarity & Word Stress', 'Mastering long vs. short vowels (ship/sheep, live/leave) and two-syllable word stress.\n\nNotice how stress changes meaning in noun/verb pairs such as "PREsent" (gift) vs. "preSENT" (to show). Read the dialogue aloud twice focusing on rhythm.', 3, 35],

      // C2
      [c2, 'Present Simple vs. Present Continuous', 'Understand when to describe habits versus actions happening right now.\n\n- Present Simple: "She teaches English every Tuesday."\n- Present Continuous: "She is preparing today\'s grammar worksheet."\n- Stative Verbs: Verbs like "know", "believe", and "prefer" rarely take -ing.', 1, 30],
      [c2, 'Past Tenses & Storytelling Connectors', 'Combine Past Simple with Past Continuous to frame vivid stories.\n\nExample: "I was walking to the library when it started to rain." Use sequence words (first, meanwhile, eventually) to connect events smoothly.', 2, 35],
      [c2, 'Prepositions of Time, Place & Movement', 'Clear mental map for in / on / at:\n\n- Time: at 9:00 AM, on Monday, in November\n- Place: at the entrance, on the desk, in the classroom\n- Common collocations: arrive at, interested in, depend on.', 3, 25],

      // C3
      [c3, 'High-Frequency Phrasal Verbs in Conversation', 'Natural speakers rely on phrasal verbs daily:\n\n- "bring up" (mention a topic)\n- "figure out" (solve or understand)\n- "put off" (postpone)\n- "follow up" (check back later)\n\nPractice replacing formal Latinate verbs with phrasal verbs in casual dialogue.', 1, 30],
      [c3, 'Active Listening & Clarifying Meaning', 'Strategies for keeping up with fast natural speech:\n\n1. Connected speech & reductions ("going to" -> "gonna", "want to" -> "wanna" in casual talk).\n2. Polite clarification phrases: "Just to make sure I understood...", "Could you elaborate on that point?"', 2, 35],
      [c3, 'Expressing Opinions, Agreement & Nuance', 'Move beyond "I agree" or "I disagree":\n\n- Partial agreement: "I see where you are coming from, though..."\n- Softening disagreement: "That is a fair point; however, another perspective is..."\n- Supporting opinions with concise examples.', 3, 30],

      // C4
      [c4, 'Skimming, Scanning & Main Idea Detection', 'Read academic texts efficiently by identifying thesis statements, topic sentences, and signpost words (consequently, nevertheless, in contrast).\n\nExercise: Skim a 500-word article in 90 seconds and summarize its central argument in two sentences.', 1, 35],
      [c4, 'Building Cohesive PEEL Paragraphs', 'Structure academic paragraphs using Point, Evidence, Explanation, and Link:\n\n- Point: Clear topic sentence.\n- Evidence: Specific example or data.\n- Explanation: Why the evidence supports your claim.\n- Link: Transition smoothly to the next idea.', 2, 40],
      [c4, 'Avoiding Comma Splices & Run-On Sentences', 'Master coordination (FANBOYS), subordination (although, because, whereas), and semicolons to write crisp, grammatically sound academic prose.', 3, 30],

      // C5
      [c5, 'Executive Emails: Clarity, Tone & Action Items', 'Write emails busy stakeholders can scan in 15 seconds:\n\n- Informative subject lines\n- Bottom-Line Up Front (BLUF) opening sentence\n- Bullet points for decisions and deadlines\n- Courteous, direct closing call-to-action.', 1, 30],
      [c5, 'Leading Productive Meetings in English', 'Agenda setting, turn-taking, and summarizing decisions:\n\n- Opening: "Thanks everyone for joining. Our main goal today is..."\n- Redirecting: "Let us park that topic for Friday and stay focused on Q4."\n- Closing: Confirm owners and next steps.', 2, 35],
      [c5, 'Persuasive Presentations & Data Storytelling', 'Structure a 5-minute pitch using Hook -> Problem -> Solution -> Evidence -> Next Steps. Use strong signposting transitions when moving between slides.', 3, 40],

      // C6
      [c6, 'Rhetorical Devices & Hedging in Academic Prose', 'Use cautious academic language ("suggests", "appears to indicate", "to a certain extent") alongside emphatic structures such as inversion ("Not only did the policy reduce emissions, but it also...").', 1, 40],
      [c6, 'IELTS Task 2 Essay Architecture & Coherence', 'Analyze prompt types (Opinion, Discussion, Problem-Solution), plan balanced arguments in 5 minutes, and avoid repetitive vocabulary through precise lexical resource.', 2, 45],
      [c6, 'Structured Debate & Spontaneous Rebuttal', 'Respond to counterarguments calmly using concession + refutation ("While critics rightly note X, empirical evidence demonstrates Y").', 3, 40],
    ];

    const lessonIdsByCourse = new Map<number, number[]>();
    for (const [cid, title, content, order, mins] of lessonsData) {
      const lid = Number(insertLesson.run(cid, title, content, order, mins).lastInsertRowid);
      const list = lessonIdsByCourse.get(cid) ?? [];
      list.push(lid);
      lessonIdsByCourse.set(cid, list);
    }

    // Lesson completions for realistic F12 Progress
    const insertCompletion = db.prepare(
      'INSERT INTO LessonCompletions (StudentID, LessonID, CompletedAt) VALUES (?, ?, ?)'
    );
    // Liam completed 2/3 in c1, 2/3 in c3, 1/3 in c5
    const c1Lessons = lessonIdsByCourse.get(c1)!;
    const c3Lessons = lessonIdsByCourse.get(c3)!;
    const c5Lessons = lessonIdsByCourse.get(c5)!;
    insertCompletion.run(studentIds[0], c1Lessons[0], '2026-10-05 18:00:00');
    insertCompletion.run(studentIds[0], c1Lessons[1], '2026-10-09 19:20:00');
    insertCompletion.run(studentIds[0], c3Lessons[0], '2026-10-12 17:45:00');
    insertCompletion.run(studentIds[0], c3Lessons[1], '2026-10-18 20:10:00');
    insertCompletion.run(studentIds[0], c5Lessons[0], '2026-10-20 14:30:00');

    // Other students completions
    insertCompletion.run(studentIds[1], c1Lessons[0], '2026-10-06 10:00:00');
    insertCompletion.run(studentIds[1], c1Lessons[1], '2026-10-11 10:00:00');
    insertCompletion.run(studentIds[1], c1Lessons[2], '2026-10-16 10:00:00');
    insertCompletion.run(studentIds[2], c3Lessons[0], '2026-10-10 11:00:00');
    insertCompletion.run(studentIds[4], c5Lessons[0], '2026-10-15 15:00:00');
    insertCompletion.run(studentIds[4], c5Lessons[1], '2026-10-21 15:00:00');

    // 6. Assignments (2 per course = 12 assignments)
    const insertAssignment = db.prepare(
      'INSERT INTO Assignments (CourseID, Title, Description, DueDate, MaxMarks) VALUES (?, ?, ?, ?, ?)'
    );

    const assignmentsSeed: Array<[number, string, string, string, number]> = [
      [c1, 'Self-Introduction Script', 'Write a 150-word natural self-introduction covering your background, hobbies, and learning goals.', '2026-12-18', 100],
      [c1, 'Cafe Dialogue Roleplay', 'Draft a realistic 10-line dialogue between a customer and a barista using polite request forms.', '2026-12-26', 100],
      [c2, 'Tense Contrast Worksheet', 'Write 8 original sentences contrasting Present Simple and Present Continuous with time markers.', '2026-12-19', 100],
      [c2, 'Weekend Story Paragraph', 'Write a short narrative about an unexpected event using Past Simple and Past Continuous.', '2026-12-28', 100],
      [c3, 'Phrasal Verbs in Context', 'Compose a 200-word conversation naturally integrating at least 6 phrasal verbs from Lesson 1.', '2026-12-20', 100],
      [c3, 'Podcast Reflection Summary', 'Summarize a 5-minute English news clip and note 5 new idiomatic expressions.', '2026-12-29', 100],
      [c4, 'PEEL Paragraph Draft', 'Write one cohesive PEEL paragraph arguing for or against remote learning for language study.', '2026-12-21', 100],
      [c4, 'Article Synthesis Essay', 'Summarize two contrasting viewpoints on urban green spaces in 300 words.', '2027-01-04', 100],
      [c5, 'Executive Project Update Email', 'Write a BLUF-style status email informing a client of a 1-week schedule adjustment with solutions.', '2026-12-22', 100],
      [c5, 'Meeting Agenda & Action Plan', 'Draft a structured 30-minute quarterly review agenda with clear owners and outcomes.', '2027-01-05', 100],
      [c6, 'IELTS Task 2 Argument Essay', 'Write a 280-word essay discussing whether governments should subsidize public museums.', '2026-12-24', 100],
      [c6, 'Rhetorical Rebuttal Brief', 'Draft a 200-word rebuttal using concession clauses and at least one negative inversion.', '2027-01-08', 100],
    ];

    const assignmentIds: number[] = [];
    for (const [cid, title, desc, due, maxMarks] of assignmentsSeed) {
      assignmentIds.push(Number(insertAssignment.run(cid, title, desc, due, maxMarks).lastInsertRowid));
    }

    // 7. Submissions (mix of Graded and Submitted waiting for instructor review!)
    const insertSubmission = db.prepare(
      'INSERT INTO Submissions (AssignmentID, StudentID, SubmissionDate, Status, Content, Feedback, Grade) VALUES (?, ?, ?, ?, ?, ?, ?)'
    );

    // Liam's submissions: 1 graded, 1 submitted awaiting review, others open!
    insertSubmission.run(
      assignmentIds[0],
      studentIds[0],
      '2026-12-02 14:20:00',
      'Graded',
      'Hello everyone! My name is Liam Chen and I moved from Taipei to study software engineering. In my free time I enjoy cycling along the river and brewing pour-over coffee. My goal in this course is to speak naturally during team discussions.',
      'Warm, clear tone and excellent sentence rhythm. Watch article usage before singular nouns.',
      92
    );
    insertSubmission.run(
      assignmentIds[4],
      studentIds[0],
      '2026-12-08 16:45:00',
      'Submitted',
      'A: Did you manage to figure out why the projector broke? B: Not yet, we had to put off the demo until Marcus brings up the backup cable and we sort out the adapter.',
      '',
      null
    );

    // Sofia, Amara, Noah, Yuki submissions
    insertSubmission.run(
      assignmentIds[0],
      studentIds[1],
      '2026-12-03 09:10:00',
      'Graded',
      'Good morning! I am Sofia Rodriguez from Madrid. I work in digital design and love visiting art galleries on weekends. I hope to build confidence in everyday conversations.',
      'Very natural phrasing and great opening greeting.',
      95
    );
    insertSubmission.run(
      assignmentIds[1],
      studentIds[1],
      '2026-12-09 11:30:00',
      'Submitted',
      'Customer: Excuse me, could I have an oat milk latte to go, please? Barista: Of course! Would you like any pastry with that?',
      '',
      null
    );
    insertSubmission.run(
      assignmentIds[4],
      studentIds[2],
      '2026-12-07 18:05:00',
      'Graded',
      'During the team lunch, Sara brought up the new internship program, and we quickly figured out how to follow up with the coordinator.',
      'Strong natural integration of phrasal verbs.',
      88
    );
    insertSubmission.run(
      assignmentIds[8],
      studentIds[4],
      '2026-12-09 20:15:00',
      'Submitted',
      'Subject: Revised Timeline for Phase 2 Launch (New Target: Dec 18)\n\nDear Sarah,\nTo ensure full QA sign-off, we are adjusting the Phase 2 launch by five business days. All core features remain on track.',
      '',
      null
    );
    insertSubmission.run(
      assignmentIds[10],
      studentIds[6],
      '2026-12-08 13:40:00',
      'Submitted',
      'While online resources have broadened access to art, public museums remain irreplaceable civic spaces for shared cultural inquiry...',
      '',
      null
    );

    // 8. Quizzes (1 per course = 6 quizzes, each with 4 MCQ questions)
    const insertQuiz = db.prepare(
      'INSERT INTO Quizzes (CourseID, QuizTitle, TotalMarks, TimeLimitMinutes) VALUES (?, ?, ?, ?)'
    );
    const insertQuestion = db.prepare(
      'INSERT INTO QuizQuestions (QuizID, QuestionText, OptionsJson, CorrectIndex, Marks) VALUES (?, ?, ?, ?, ?)'
    );

    const quizDefs: Array<{
      courseId: number;
      title: string;
      totalMarks: number;
      timeLimit: number;
      questions: Array<[string, string[], number, number]>;
    }> = [
      {
        courseId: c1,
        title: 'Everyday Polite Expressions Check',
        totalMarks: 100,
        timeLimit: 10,
        questions: [
          ['Which phrase is the most polite way to order at a cafe?', ['Give me a coffee.', 'Could I have a coffee, please?', 'Coffee for me now.', 'I want coffee.'], 1, 25],
          ['How do you ask someone about their hometown naturally?', ['Where are you from?', 'What is your birth?', 'Where you live born?', 'Who is your city?'], 0, 25],
          ['Choose the correct countable/uncountable phrase:', ['two waters', 'a cup of tea', 'many informations', 'a bread'], 1, 25],
          ['In "PREsent" vs. "preSENT", which syllable is stressed for the noun (a gift)?', ['First syllable (PRE-sent)', 'Second syllable (pre-SENT)', 'Both equally', 'Neither'], 0, 25],
        ],
      },
      {
        courseId: c2,
        title: 'Tenses & Prepositions Mastery Quiz',
        totalMarks: 100,
        timeLimit: 15,
        questions: [
          ['Select the correct sentence for a daily habit:', ['She is walking to school every day.', 'She walks to school every day.', 'She walk to school every day.', 'She walking to school every day.'], 1, 25],
          ['Fill in the blank: "The workshop starts ___ Monday morning."', ['in', 'at', 'on', 'by'], 2, 25],
          ['Which verb is typically stative and not used in continuous form?', ['run', 'build', 'know', 'write'], 2, 25],
          ['Complete: "I ___ dinner when the phone rang."', ['cooked', 'was cooking', 'am cooking', 'cook'], 1, 25],
        ],
      },
      {
        courseId: c3,
        title: 'Phrasal Verbs & Fluency Checkpoint',
        totalMarks: 100,
        timeLimit: 12,
        questions: [
          ['What does "put off" mean in "Let us put off the meeting until Friday"?', ['Cancel permanently', 'Postpone to a later time', 'Start earlier', 'Take notes during'], 1, 25],
          ['Which phrase politely clarifies something you missed?', ['Speak slower!', 'Just to make sure I understood, did you mean...?', 'What?', 'Repeat everything.'], 1, 25],
          ['What does "figure out" mean?', ['To solve or understand', 'To argue loudly', 'To forget quickly', 'To leave early'], 0, 25],
          ['Which expression shows balanced partial agreement?', ['You are completely wrong.', 'I see where you are coming from, though...', 'No way.', 'Whatever you say.'], 1, 25],
        ],
      },
      {
        courseId: c4,
        title: 'Academic Paragraph & Cohesion Quiz',
        totalMarks: 100,
        timeLimit: 15,
        questions: [
          ['What does the "E" in PEEL stand for (twice)?', ['Example and Ending', 'Evidence and Explanation', 'Edit and Evaluate', 'Essay and Emphasis'], 1, 25],
          ['Which transition word signals contrast?', ['Furthermore', 'Consequently', 'Nevertheless', 'Similarly'], 2, 25],
          ['A comma splice occurs when:', ['Two independent clauses are joined only with a comma', 'A sentence ends with a period', 'A paragraph has four sentences', 'A colon introduces a list'], 0, 25],
          ['Which reading strategy helps locate a specific date or statistic quickly?', ['Scanning', 'Memorizing', 'Translating word-for-word', 'Proofreading'], 0, 25],
        ],
      },
      {
        courseId: c5,
        title: 'Executive Email & Meeting Etiquette Quiz',
        totalMarks: 100,
        timeLimit: 15,
        questions: [
          ['What does BLUF stand for in business writing?', ['Brief Letters Under Files', 'Bottom-Line Up Front', 'Business Language Usage Format', 'Balanced Layout Under Feedback'], 1, 25],
          ['Which subject line is clearest for an executive recipient?', ['Question', 'Hello', 'Action Required: Q4 Budget Approval by Thu 3 PM', 'Important Stuff'], 2, 25],
          ['How should you gently redirect an off-topic discussion in a meeting?', ['Stop talking about that.', 'Let us park that topic for Friday and stay focused on Q4.', 'Ignore the speaker.', 'End the meeting now.'], 1, 25],
          ['What should every meeting wrap-up explicitly confirm?', ['Font choices', 'Action owners and deadlines', 'Lunch menus', 'Office seating'], 1, 25],
        ],
      },
      {
        courseId: c6,
        title: 'Advanced Rhetoric & IELTS Band 8 Quiz',
        totalMarks: 100,
        timeLimit: 20,
        questions: [
          ['Which sentence uses negative inversion correctly?', ['Not only did the program succeed, but it also scaled.', 'Not only the program did succeed, but also scaled.', 'Not only succeeded the program, it scaled.', 'Did not only the program succeed.'], 0, 25],
          ['Which phrase demonstrates academic hedging?', ['This proves beyond any doubt that...', 'The findings appear to indicate that...', 'Everyone knows for certain that...', 'It is 100% guaranteed that...'], 1, 25],
          ['In a balanced rebuttal, "concession" means:', ['Ignoring opposing views', 'Acknowledging a valid point in the opposing argument before refuting', 'Repeating your thesis word-for-word', 'Using slang for emphasis'], 1, 25],
          ['Which linking phrase introduces a logical consequence?', ['Despite this', 'As a result', 'On the contrary', 'Regardless'], 1, 25],
        ],
      },
    ];

    const quizIds: number[] = [];
    for (const q of quizDefs) {
      const qid = Number(insertQuiz.run(q.courseId, q.title, q.totalMarks, q.timeLimit).lastInsertRowid);
      quizIds.push(qid);
      for (const [text, opts, correctIdx, marks] of q.questions) {
        insertQuestion.run(qid, text, JSON.stringify(opts), correctIdx, marks);
      }
    }

    // Quiz Attempts (Liam took Quiz 1; Quizzes 3 and 5 remain ready for Liam to take!)
    const insertAttempt = db.prepare(
      'INSERT INTO QuizAttempts (QuizID, StudentID, Score, TotalMarks, AnswersJson, SubmittedAt) VALUES (?, ?, ?, ?, ?, ?)'
    );
    insertAttempt.run(quizIds[0], studentIds[0], 100, 100, JSON.stringify([1, 0, 1, 0]), '2026-11-12 10:15:00');
    insertAttempt.run(quizIds[0], studentIds[1], 75, 100, JSON.stringify([1, 0, 0, 0]), '2026-11-13 11:00:00');
    insertAttempt.run(quizIds[2], studentIds[2], 100, 100, JSON.stringify([1, 1, 0, 1]), '2026-11-15 14:20:00');
    insertAttempt.run(quizIds[4], studentIds[4], 75, 100, JSON.stringify([1, 2, 1, 0]), '2026-11-18 16:40:00');

    // 9. Grades
    const insertGrade = db.prepare(
      'INSERT INTO Grades (StudentID, CourseID, AssessmentType, AssessmentTitle, Marks, MaxMarks, GradedAt) VALUES (?, ?, ?, ?, ?, ?, ?)'
    );

    const gradesSeed: Array<[number, number, string, string, number, number, string]> = [
      [studentIds[0], c1, 'Assignment', 'Self-Introduction Script', 92, 100, '2026-12-03 10:00:00'],
      [studentIds[0], c1, 'Quiz', 'Everyday Polite Expressions Check', 100, 100, '2026-11-12 10:15:00'],
      [studentIds[0], c3, 'Participation', 'Speaking Lab Week 4', 88, 100, '2026-11-25 15:00:00'],
      [studentIds[0], c5, 'Participation', 'Client Pitch Dry-Run', 90, 100, '2026-12-01 16:00:00'],

      [studentIds[1], c1, 'Assignment', 'Self-Introduction Script', 95, 100, '2026-12-04 09:30:00'],
      [studentIds[1], c1, 'Quiz', 'Everyday Polite Expressions Check', 75, 100, '2026-11-13 11:00:00'],
      [studentIds[1], c2, 'Participation', 'Grammar Drill Session', 86, 100, '2026-11-28 11:00:00'],

      [studentIds[2], c3, 'Assignment', 'Phrasal Verbs in Context', 88, 100, '2026-12-08 12:00:00'],
      [studentIds[2], c3, 'Quiz', 'Phrasal Verbs & Fluency Checkpoint', 100, 100, '2026-11-15 14:20:00'],

      [studentIds[3], c4, 'Participation', 'Reading Seminar', 84, 100, '2026-11-29 13:00:00'],
      [studentIds[4], c5, 'Quiz', 'Executive Email & Meeting Etiquette Quiz', 75, 100, '2026-11-18 16:40:00'],
      [studentIds[6], c6, 'Participation', 'Rhetoric Workshop', 93, 100, '2026-12-02 17:00:00'],
    ];
    for (const row of gradesSeed) {
      insertGrade.run(...row);
    }

    // 10. Attendance
    const insertAttendance = db.prepare(
      'INSERT INTO Attendance (StudentID, CourseID, Date, Status) VALUES (?, ?, ?, ?)'
    );

    const attendanceSeed: Array<[number, number, string, 'Present' | 'Absent' | 'Late']> = [
      [studentIds[0], c1, '2026-12-01', 'Present'],
      [studentIds[0], c1, '2026-12-04', 'Present'],
      [studentIds[0], c1, '2026-12-08', 'Late'],
      [studentIds[1], c1, '2026-12-01', 'Present'],
      [studentIds[1], c1, '2026-12-04', 'Present'],
      [studentIds[1], c1, '2026-12-08', 'Present'],
      [studentIds[3], c1, '2026-12-01', 'Absent'],
      [studentIds[3], c1, '2026-12-04', 'Present'],
      [studentIds[6], c1, '2026-12-01', 'Present'],

      [studentIds[0], c3, '2026-12-02', 'Present'],
      [studentIds[0], c3, '2026-12-09', 'Present'],
      [studentIds[2], c3, '2026-12-02', 'Present'],
      [studentIds[2], c3, '2026-12-09', 'Late'],
      [studentIds[4], c3, '2026-12-02', 'Present'],
      [studentIds[7], c3, '2026-12-09', 'Absent'],

      [studentIds[0], c5, '2026-12-03', 'Present'],
      [studentIds[0], c5, '2026-12-10', 'Present'],
      [studentIds[3], c5, '2026-12-03', 'Late'],
      [studentIds[4], c5, '2026-12-03', 'Present'],
      [studentIds[6], c5, '2026-12-10', 'Present'],
    ];
    for (const row of attendanceSeed) {
      insertAttendance.run(...row);
    }

    // 11. Notifications
    const insertNotification = db.prepare(
      'INSERT INTO Notifications (UserID, Message, Date, Status) VALUES (?, ?, ?, ?)'
    );

    const notificationsSeed: Array<[number, string, string, 'Unread' | 'Read']> = [
      [studentIds[0], 'Your assignment "Self-Introduction Script" was graded: 92/100.', '2026-12-03 10:05:00', 'Unread'],
      [studentIds[0], 'New quiz available in Conversational Fluency & Listening Lab: "Phrasal Verbs & Fluency Checkpoint".', '2026-12-06 09:00:00', 'Unread'],
      [studentIds[0], 'Reminder: "Phrasal Verbs in Context" due date is approaching (Dec 20).', '2026-12-09 08:30:00', 'Unread'],
      [studentIds[0], 'Welcome to Business English & Executive Communication! Lesson 1 is now live.', '2026-10-05 09:00:00', 'Read'],
      [studentIds[1], 'Your assignment "Self-Introduction Script" was graded: 95/100.', '2026-12-04 09:35:00', 'Unread'],
      [studentIds[2], 'Great work! You scored 100/100 on "Phrasal Verbs & Fluency Checkpoint".', '2026-11-15 14:25:00', 'Read'],
      [eleanorId, 'Elena Petrova submitted "IELTS Task 2 Argument Essay" for review.', '2026-12-08 13:45:00', 'Unread'],
      [marcusId, 'Liam Chen submitted "Phrasal Verbs in Context" for review.', '2026-12-08 16:50:00', 'Unread'],
      [adminId, 'Fall/Winter term enrollment reached 23 active course enrollments across 4 CEFR levels.', '2026-12-09 09:00:00', 'Unread'],
    ];
    for (const row of notificationsSeed) {
      insertNotification.run(...row);
    }

    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
}
