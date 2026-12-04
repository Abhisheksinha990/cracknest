// Interview blueprint: which kind of question to ask at each step, how a given company
// interviews, and what difficulty fits the candidate. Keeps AI questions realistic and varied.
const { pickRoleBank } = require('../ats/scorer');

// The kinds of question we can ask, and what a good answer shows
const CATEGORIES = {
  intro: { label: 'Introduction', focus: 'Clear, concise pitch: background, key skills, why this role.' },
  project: { label: 'Project Deep-Dive', focus: 'Ownership, technical decisions and trade-offs, measurable outcome.' },
  fundamentals: { label: 'Core Concepts', focus: 'Accurate definitions, how it works internally, when to use it.' },
  problem: { label: 'Problem Solving', focus: 'Clarify, give an approach, state time/space complexity, handle edge cases.' },
  design: { label: 'Design', focus: 'Requirements, components, data model, scaling and trade-offs.' },
  scenario: { label: 'Real-World Scenario', focus: 'Structured debugging/decision process, prioritisation, communication.' },
  behavioral: { label: 'Behavioural (STAR)', focus: 'Situation, Task, Action, Result, with your specific contribution.' },
  company: { label: 'Company Fit', focus: 'Genuine knowledge of the company and a convincing motivation.' },
};

// Which category to ask at question 1..5, per interview type
const PLANS = {
  'Mixed': ['intro', 'project', 'fundamentals', 'problem', 'behavioral'],
  'Technical': ['fundamentals', 'project', 'problem', 'design', 'scenario'],
  'HR/Behavioral': ['intro', 'behavioral', 'behavioral', 'scenario', 'company'],
};

const BEHAVIORAL_THEMES = ['a conflict with a teammate', 'a failure or mistake and what you learned', 'taking ownership beyond your role', 'working under a tight deadline', 'learning something difficult quickly'];

// How well-known companies interview (matched by name)
const COMPANY_STYLES = [
  { match: /amazon|aws/i, style: 'Amazon: every behavioural question maps to a Leadership Principle (Customer Obsession, Ownership, Dive Deep, Bias for Action, Deliver Results). Expect STAR answers with data. DSA is medium (arrays, trees, graphs, heaps). Bar-raiser style follow-ups.' },
  { match: /google|alphabet/i, style: 'Google: DSA medium-hard (graphs, DP, trees, strings) with emphasis on clean reasoning, complexity analysis and edge cases; "Googleyness" behavioural questions about ambiguity and collaboration.' },
  { match: /microsoft/i, style: 'Microsoft: DSA (linked lists, trees, strings), OOP/low-level design, and questions about collaboration and growth mindset. Interviewers probe projects in depth.' },
  { match: /meta|facebook/i, style: 'Meta: two fast-paced medium coding problems per round, product-minded design, behavioural focus on impact and conflict resolution.' },
  { match: /\b(tcs|tata consultancy|infosys|wipro|cognizant|accenture|capgemini|hcl|tech mahindra|ltimindtree|lti|mphasis|hexaware|deloitte|ibm|genpact|dxc|virtusa)\b/i, style: 'IT services company: technical round covers OOP pillars, DBMS & SQL queries, OS basics, one simple coding problem, and the final-year project. HR round asks about relocation, night shifts, service agreements, and why IT services. Clear communication matters as much as depth.' },
  { match: /zoho/i, style: 'Zoho: strong programming fundamentals in C/Java, logic and pattern problems, practical coding (string/array manipulation), and in-depth questions about how you built your projects.' },
  { match: /flipkart|swiggy|zomato|razorpay|phonepe|paytm|cred|zerodha|meesho|myntra|ola|uber|groww|dream11|atlassian|adobe|salesforce|oracle|intuit|walmart/i, style: 'Product company: DSA medium-hard, low-level design / machine coding (e.g. design a parking lot, rate limiter), scalability questions, and project deep-dives on real impact.' },
  { match: /goldman|jp ?morgan|jpmc|morgan stanley|deutsche|barclays|citi|wells fargo|hsbc|american express|amex|visa|mastercard/i, style: 'Bank / fintech: DSA medium, OOP, SQL, puzzles and probability, plus motivation for finance and handling of high-reliability systems.' },
];

// What difficulty means for each experience level
const DIFFICULTY = {
  'Fresher': 'Campus-hire level: fundamentals and academic/personal projects. Coding problems easy-to-medium (arrays, strings, hashing, recursion, basic trees). Design questions should be small (e.g. design a URL shortener at a basic level).',
  '1-3 yrs': 'Early-career level: expect production experience. Coding medium. Design at component level (APIs, schema, caching). Ask about real incidents and trade-offs.',
  '3+ yrs': 'Experienced level: coding medium-hard, full system design with scale numbers, ownership of features end-to-end, mentoring and cross-team decisions.',
};

function companyStyle(company) {
  const hit = COMPANY_STYLES.find(c => c.match.test(company || ''));
  return hit ? hit.style : `Interview the way ${company} typically does for this role; keep questions realistic for an Indian campus/early-career hiring process.`;
}

// Category for question number `num` (1-based)
function categoryFor(interviewType, num) {
  const plan = PLANS[interviewType] || PLANS.Mixed;
  return plan[Math.min(num - 1, plan.length - 1)];
}

// Pre-written questions used when the AI is unavailable.
// Picks one that hasn't been asked yet in this session.
function fallbackQuestion({ company, role, category, num, asked = [] }) {
  const bank = pickRoleBank(role);
  const pools = {
    intro: [
      `Walk me through your background and why you are applying for the ${role} role at ${company}.`,
      `Give me a two-minute introduction focused on what makes you a strong fit for ${role}.`,
    ],
    project: [
      'Pick the most technically challenging project on your resume. What was the hardest decision you made and what alternatives did you reject?',
      'Walk me through the architecture of your best project. Where would it break first if usage grew 100x?',
      'Tell me about a bug in one of your projects that took a long time to find. How did you track it down?',
    ],
    fundamentals: {
      frontend: ['Explain the browser event loop. How do microtasks differ from macrotasks?', 'How does React decide when to re-render a component, and how would you prevent unnecessary renders?', 'What happens from typing a URL in the browser to the page being painted?'],
      backend: ['How do database indexes work, and when can adding an index make performance worse?', 'Explain the difference between SQL transactions isolation levels with an example anomaly.', 'How would you make a REST API idempotent, and why does it matter for payments?'],
      fullstack: ['How does JWT-based authentication work end to end, and where should the token be stored on the client?', 'Explain how you would paginate a large list in both the API and the UI.', 'What is CORS, and why does the browser enforce it?'],
      'data-analyst': ['What is the difference between WHERE and HAVING? Give an example query using both.', 'How would you find and handle outliers in a sales dataset?', 'Explain a LEFT JOIN vs INNER JOIN and when a LEFT JOIN can silently duplicate rows.'],
      'data-science': ['Explain the bias-variance trade-off and how you would detect overfitting.', 'How would you handle a heavily imbalanced classification dataset?', 'What is the difference between precision and recall, and when would you optimise for each?'],
      'data-engineer': ['Explain the difference between batch and stream processing with an example of each.', 'How would you make a daily ETL job idempotent and recoverable?', 'What are partitioning and bucketing in Spark/Hive, and why do they matter?'],
      devops: ['Explain the difference between a container and a virtual machine.', 'Walk me through what happens when you run kubectl apply on a Deployment.', 'How would you design a zero-downtime deployment?'],
      android: ['Explain the Android activity lifecycle and what happens on screen rotation.', 'How would you avoid memory leaks in an Android app?', 'What is the difference between a coroutine and a thread?'],
      qa: ['How do you decide what to automate and what to test manually?', 'Write test cases for a login page. Which ones would you prioritise?', 'What makes an automated UI test flaky, and how do you fix it?'],
      security: ['Explain how SQL injection works and how to prevent it.', 'What is the difference between symmetric and asymmetric encryption? Where is each used in HTTPS?', 'How would you investigate a suspected compromised server?'],
      product: ['How would you prioritise between three feature requests from different stakeholders?', 'Pick a product you use daily. What metric would you use to measure its success?', 'How would you decide whether to kill an underperforming feature?'],
      design: ['Walk me through your design process from a vague brief to a final prototype.', 'How do you validate a design decision with users?', 'What accessibility checks do you run on your designs?'],
      sde: ['Explain the four pillars of OOP with a real example from code you wrote.', 'What is the difference between a process and a thread? When would you use each?', 'Explain normalisation in DBMS. When would you deliberately denormalise?', 'How does a HashMap work internally, and what happens on a collision?'],
    },
    problem: [
      'Given an array of integers and a target, return the indices of two numbers that add up to the target. Explain your approach and its complexity.',
      'How would you find the first non-repeating character in a string? What is the time and space complexity?',
      'Given a list of meeting intervals, how would you find the minimum number of rooms needed?',
      'How would you detect a cycle in a linked list without extra memory?',
      'Design an algorithm to find the k most frequent words in a large log file.',
    ],
    design: [
      'Design a URL shortener. Cover the API, data model and how you would handle high read traffic.',
      'Design a rate limiter for a public API. Which algorithm would you choose and why?',
      `Design the backend for a notification system that ${company} could use to send millions of alerts a day.`,
    ],
    scenario: [
      'Your service suddenly becomes slow in production after a deployment. Walk me through how you would investigate.',
      'You are two days from a deadline and realise the feature will not be ready. What do you do?',
      'A teammate keeps pushing code that breaks the build. How would you handle it?',
    ],
    behavioral: BEHAVIORAL_THEMES.map(th => `Tell me about a time you faced ${th}. What did you do and what was the result?`),
    company: [
      `Why ${company}? What do you know about the company and what would you want to work on here?`,
      `Where do you see yourself in three years, and how does ${company} fit into that plan?`,
      'Are you comfortable with relocation, shifts, or a service agreement if the role requires it?',
    ],
  };
  let pool = pools[category] || pools.project;
  if (!Array.isArray(pool)) pool = pool[bank.id] || pool.sde;
  const askedLower = asked.map(a => String(a).toLowerCase());
  const fresh = pool.filter(q => !askedLower.includes(q.toLowerCase()));
  const list = fresh.length ? fresh : pool;
  return list[num % list.length];
}

module.exports = { CATEGORIES, PLANS, DIFFICULTY, BEHAVIORAL_THEMES, companyStyle, categoryFor, fallbackQuestion, pickRoleBank };
