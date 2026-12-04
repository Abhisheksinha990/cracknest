// Skill dictionary used by the deterministic ATS engine.
// Each entry: canonical name -> aliases (matched case-insensitively on token boundaries).
// "ambiguous" skills (single letters / common words) are only counted in list-like context.

const SKILLS = {
  // Languages
  'JavaScript': ['javascript', 'js', 'es6', 'ecmascript'],
  'TypeScript': ['typescript', 'ts'],
  'Python': ['python', 'python3'],
  'Java': ['java'],
  'C++': ['c++', 'cpp'],
  'C#': ['c#', 'csharp'],
  'C': { aliases: ['c'], ambiguous: true },
  'Go': { aliases: ['golang', 'go'], ambiguous: true },
  'Rust': ['rust'],
  'Kotlin': ['kotlin'],
  'Swift': ['swift'],
  'Dart': ['dart'],
  'PHP': ['php'],
  'Ruby': ['ruby'],
  'Scala': ['scala'],
  'R': { aliases: ['r'], ambiguous: true },
  'MATLAB': ['matlab'],
  'SQL': ['sql'],
  'Bash': ['bash', 'shell scripting', 'shell script'],
  'HTML': ['html', 'html5'],
  'CSS': ['css', 'css3'],

  // Frontend
  'React': ['react', 'react.js', 'reactjs'],
  'Next.js': ['next.js', 'nextjs'],
  'Angular': ['angular', 'angularjs'],
  'Vue.js': ['vue', 'vue.js', 'vuejs'],
  'Redux': ['redux', 'redux toolkit'],
  'Tailwind CSS': ['tailwind', 'tailwindcss', 'tailwind css'],
  'Bootstrap': ['bootstrap'],
  'Sass': ['sass', 'scss'],
  'jQuery': ['jquery'],
  'Webpack': ['webpack'],
  'Vite': ['vite'],
  'Responsive Design': ['responsive design', 'responsive web design', 'mobile-first'],
  'Accessibility': ['accessibility', 'a11y', 'wcag'],

  // Backend
  'Node.js': ['node.js', 'nodejs', 'node js'],
  'Express.js': ['express', 'express.js', 'expressjs'],
  'Django': ['django'],
  'Flask': ['flask'],
  'FastAPI': ['fastapi'],
  'Spring Boot': ['spring boot', 'springboot', 'spring framework', 'spring mvc'],
  'Hibernate': ['hibernate', 'jpa'],
  '.NET': ['.net', 'asp.net', 'dotnet', '.net core'],
  'Laravel': ['laravel'],
  'Ruby on Rails': ['rails', 'ruby on rails'],
  'REST APIs': ['restful', 'rest api', 'rest apis', 'restful api', 'restful apis'],
  'GraphQL': ['graphql'],
  'gRPC': ['grpc'],
  'Microservices': ['microservices', 'microservice', 'micro-services'],
  'WebSockets': ['websocket', 'websockets', 'socket.io'],
  'Authentication': ['jwt', 'oauth', 'oauth2', 'authentication', 'authorization'],

  // Databases
  'MySQL': ['mysql'],
  'PostgreSQL': ['postgresql', 'postgres'],
  'MongoDB': ['mongodb', 'mongo', 'mongoose'],
  'Redis': ['redis'],
  'Oracle DB': ['oracle', 'pl/sql'],
  'SQLite': ['sqlite'],
  'Cassandra': ['cassandra'],
  'DynamoDB': ['dynamodb'],
  'Firebase': ['firebase', 'firestore'],
  'Elasticsearch': ['elasticsearch', 'elastic search', 'opensearch'],
  'DBMS': ['dbms', 'database management', 'rdbms'],

  // Cloud / DevOps
  'AWS': ['aws', 'amazon web services', 'ec2', 's3', 'lambda'],
  'Azure': ['azure', 'microsoft azure'],
  'GCP': ['gcp', 'google cloud', 'google cloud platform'],
  'Docker': ['docker', 'containerization', 'dockerized'],
  'Kubernetes': ['kubernetes', 'k8s'],
  'Terraform': ['terraform'],
  'Ansible': ['ansible'],
  'Jenkins': ['jenkins'],
  'CI/CD': ['ci/cd', 'cicd', 'continuous integration', 'continuous deployment', 'github actions', 'gitlab ci'],
  'Linux': ['linux', 'unix', 'ubuntu'],
  'Nginx': ['nginx'],
  'Prometheus': ['prometheus'],
  'Grafana': ['grafana'],
  'Monitoring': ['monitoring', 'observability', 'logging'],
  'Networking': ['networking', 'tcp/ip', 'dns', 'http', 'computer networks'],
  'Kafka': ['kafka'],
  'RabbitMQ': ['rabbitmq'],

  // Tools / practices
  'Git': ['git', 'github', 'gitlab', 'bitbucket', 'version control'],
  'Agile': ['agile', 'scrum', 'kanban', 'sprint'],
  'Jira': ['jira'],
  'Unit Testing': ['unit testing', 'unit tests', 'jest', 'junit', 'pytest', 'mocha', 'vitest', 'test-driven', 'tdd'],
  'Selenium': ['selenium'],
  'Cypress': ['cypress'],
  'Playwright': ['playwright'],
  'Postman': ['postman'],
  'Manual Testing': ['manual testing', 'test cases', 'test plans', 'regression testing'],
  'Automation Testing': ['automation testing', 'test automation', 'automated testing'],
  'API Testing': ['api testing'],
  'System Design': ['system design', 'scalability', 'distributed systems', 'high availability', 'load balancing'],
  'Data Structures': ['data structures', 'dsa'],
  'Algorithms': ['algorithms', 'algorithm design'],
  'OOP': ['oop', 'oops', 'object oriented', 'object-oriented', 'object oriented programming'],
  'Design Patterns': ['design patterns', 'solid principles'],
  'Operating Systems': ['operating systems', 'operating system'],
  'Multithreading': ['multithreading', 'concurrency', 'multi-threading'],
  'Caching': ['caching', 'cache'],

  // Data / ML
  'Pandas': ['pandas'],
  'NumPy': ['numpy'],
  'scikit-learn': ['scikit-learn', 'sklearn', 'scikit learn'],
  'TensorFlow': ['tensorflow', 'keras'],
  'PyTorch': ['pytorch', 'torch'],
  'Machine Learning': ['machine learning', 'ml'],
  'Deep Learning': ['deep learning', 'neural networks', 'neural network', 'cnn', 'rnn', 'lstm'],
  'NLP': ['nlp', 'natural language processing'],
  'Computer Vision': ['computer vision', 'opencv', 'image processing'],
  'LLMs': ['llm', 'llms', 'large language models', 'generative ai', 'genai', 'gpt', 'gemini', 'langchain', 'rag', 'prompt engineering', 'transformers', 'hugging face', 'huggingface'],
  'Statistics': ['statistics', 'statistical analysis', 'hypothesis testing', 'probability', 'a/b testing'],
  'Data Analysis': ['data analysis', 'data analytics', 'exploratory data analysis', 'eda'],
  'Data Visualization': ['data visualization', 'matplotlib', 'seaborn', 'plotly', 'visualization', 'dashboards', 'dashboard'],
  'Excel': ['excel', 'ms excel', 'microsoft excel', 'vlookup', 'pivot tables', 'pivot table', 'spreadsheets'],
  'Power BI': ['power bi', 'powerbi', 'dax'],
  'Tableau': ['tableau'],
  'Looker': ['looker', 'looker studio'],
  'Spark': ['spark', 'pyspark', 'apache spark'],
  'Hadoop': ['hadoop', 'hive', 'hdfs'],
  'Airflow': ['airflow'],
  'ETL': ['etl', 'elt', 'data pipelines', 'data pipeline'],
  'Data Warehousing': ['data warehouse', 'data warehousing', 'snowflake', 'bigquery', 'redshift', 'databricks'],
  'Feature Engineering': ['feature engineering'],
  'MLOps': ['mlops', 'mlflow', 'model deployment'],
  'Jupyter': ['jupyter', 'jupyter notebook', 'colab'],

  // Mobile
  'Android': ['android', 'android studio', 'jetpack compose'],
  'iOS': ['ios', 'swiftui', 'xcode'],
  'React Native': ['react native'],
  'Flutter': ['flutter'],

  // Security
  'Cybersecurity': ['cybersecurity', 'cyber security', 'information security', 'infosec'],
  'Penetration Testing': ['penetration testing', 'pentesting', 'pen testing', 'vapt', 'ethical hacking'],
  'OWASP': ['owasp', 'xss', 'sql injection', 'csrf'],
  'Network Security': ['network security', 'firewalls', 'firewall', 'siem', 'wireshark', 'nmap', 'burp suite'],
  'Cryptography': ['cryptography', 'encryption', 'ssl/tls', 'tls'],

  // Product / business
  'Product Management': ['product management', 'product roadmap', 'prd', 'product requirements'],
  'User Research': ['user research', 'user interviews', 'usability testing'],
  'Figma': ['figma'],
  'UI/UX': ['ui/ux', 'ux', 'ui design', 'user experience', 'wireframing', 'wireframes', 'prototyping'],
  'SEO': ['seo', 'search engine optimization'],
  'Google Analytics': ['google analytics', 'ga4'],
  'Stakeholder Management': ['stakeholder management', 'stakeholders'],
};

// Soft skills are reported separately and weigh less (ATS tools rank them below hard skills).
const SOFT_SKILLS = {
  'Communication': ['communication', 'communicated', 'presented', 'presentation'],
  'Leadership': ['leadership', 'led', 'mentored', 'mentoring'],
  'Teamwork': ['teamwork', 'collaborated', 'collaboration', 'cross-functional'],
  'Problem Solving': ['problem solving', 'problem-solving', 'troubleshooting', 'debugging'],
  'Ownership': ['ownership', 'owned', 'end-to-end', 'end to end'],
  'Analytical Thinking': ['analytical', 'analysis'],
  'Time Management': ['time management', 'deadlines', 'prioritization'],
};

// Role banks: what typical job postings for a role ask for. Used when no JD is pasted.
// core = appears in most postings (weight 2), extra = frequently listed (weight 1).
const ROLE_BANKS = [
  { id: 'frontend', match: /front[\s-]?end|ui developer|react developer|angular developer|web developer/i, label: 'Frontend Developer',
    core: ['JavaScript', 'TypeScript', 'React', 'HTML', 'CSS', 'Git', 'REST APIs', 'Responsive Design'],
    extra: ['Next.js', 'Redux', 'Tailwind CSS', 'Unit Testing', 'Webpack', 'Accessibility', 'Figma', 'Vue.js', 'Angular', 'CI/CD'] },
  { id: 'backend', match: /back[\s-]?end|api developer|server[\s-]?side|java developer|python developer|node(\.js)? developer/i, label: 'Backend Developer',
    core: ['Java', 'Python', 'Node.js', 'SQL', 'REST APIs', 'Git', 'Data Structures', 'DBMS'],
    extra: ['Spring Boot', 'Express.js', 'Django', 'Microservices', 'MongoDB', 'PostgreSQL', 'Redis', 'Docker', 'AWS', 'System Design', 'Kafka', 'Unit Testing', 'Caching'] },
  { id: 'fullstack', match: /full[\s-]?stack|mern|mean/i, label: 'Full Stack Developer',
    core: ['JavaScript', 'React', 'Node.js', 'SQL', 'REST APIs', 'Git', 'HTML', 'CSS'],
    extra: ['TypeScript', 'Express.js', 'MongoDB', 'PostgreSQL', 'Docker', 'AWS', 'Next.js', 'Redux', 'Unit Testing', 'CI/CD', 'Authentication', 'System Design'] },
  { id: 'data-analyst', match: /data analyst|business analyst|bi developer|analytics|mis/i, label: 'Data Analyst',
    core: ['SQL', 'Excel', 'Python', 'Data Analysis', 'Data Visualization', 'Statistics', 'Power BI', 'Tableau'],
    extra: ['Pandas', 'NumPy', 'R', 'ETL', 'Data Warehousing', 'Looker', 'Google Analytics', 'Stakeholder Management'] },
  { id: 'data-science', match: /data scien|machine learning|ml engineer|\bai\b|artificial intelligence|deep learning|nlp|computer vision|research scientist/i, label: 'Data Scientist / ML Engineer',
    core: ['Python', 'Machine Learning', 'SQL', 'Statistics', 'Pandas', 'NumPy', 'scikit-learn', 'Deep Learning'],
    extra: ['TensorFlow', 'PyTorch', 'NLP', 'Computer Vision', 'LLMs', 'Feature Engineering', 'MLOps', 'Spark', 'Data Visualization', 'Docker', 'AWS', 'Jupyter'] },
  { id: 'data-engineer', match: /data engineer|big data|etl developer/i, label: 'Data Engineer',
    core: ['Python', 'SQL', 'ETL', 'Spark', 'Data Warehousing', 'Airflow', 'Git', 'AWS'],
    extra: ['Kafka', 'Hadoop', 'Scala', 'Docker', 'GCP', 'Azure', 'PostgreSQL', 'CI/CD'] },
  { id: 'devops', match: /devops|sre|site reliability|cloud engineer|platform engineer|infrastructure/i, label: 'DevOps / Cloud Engineer',
    core: ['Linux', 'Docker', 'Kubernetes', 'AWS', 'CI/CD', 'Git', 'Terraform', 'Bash'],
    extra: ['Azure', 'GCP', 'Ansible', 'Jenkins', 'Python', 'Monitoring', 'Prometheus', 'Grafana', 'Networking', 'Nginx'] },
  { id: 'android', match: /android|mobile developer|mobile engineer|flutter|react native|ios/i, label: 'Mobile Developer',
    core: ['Kotlin', 'Java', 'Android', 'Git', 'REST APIs', 'OOP'],
    extra: ['Flutter', 'React Native', 'Swift', 'iOS', 'Firebase', 'SQLite', 'Unit Testing', 'Design Patterns', 'CI/CD'] },
  { id: 'qa', match: /\bqa\b|quality|test(ing)? engineer|sdet|tester|automation engineer/i, label: 'QA / Test Engineer',
    core: ['Manual Testing', 'Automation Testing', 'Selenium', 'Java', 'Python', 'API Testing', 'SQL', 'Git'],
    extra: ['Cypress', 'Playwright', 'Postman', 'Jira', 'Agile', 'CI/CD', 'Unit Testing', 'Jenkins'] },
  { id: 'security', match: /secur|cyber|soc analyst|pentest|penetration/i, label: 'Cybersecurity Engineer',
    core: ['Cybersecurity', 'Network Security', 'Linux', 'Networking', 'OWASP', 'Python', 'Penetration Testing', 'Cryptography'],
    extra: ['Bash', 'AWS', 'Azure', 'Monitoring', 'Docker'] },
  { id: 'product', match: /product manager|product owner|\bapm\b|\bpm\b/i, label: 'Product Manager',
    core: ['Product Management', 'User Research', 'Agile', 'Data Analysis', 'SQL', 'Stakeholder Management', 'Jira'],
    extra: ['Figma', 'UI/UX', 'Google Analytics', 'Excel', 'Statistics'] },
  { id: 'design', match: /designer|ui\/ux|ux|product design/i, label: 'UI/UX Designer',
    core: ['Figma', 'UI/UX', 'User Research', 'Responsive Design', 'Accessibility'],
    extra: ['HTML', 'CSS', 'JavaScript', 'Agile'] },
  // Default: generic SDE / software engineer (incl. service-company roles like TCS/Infosys "Systems Engineer")
  { id: 'sde', match: /.*/, label: 'Software Engineer',
    core: ['Data Structures', 'Algorithms', 'OOP', 'Java', 'Python', 'C++', 'SQL', 'Git', 'DBMS'],
    extra: ['JavaScript', 'REST APIs', 'Operating Systems', 'Networking', 'System Design', 'Linux', 'Unit Testing', 'Docker', 'AWS', 'React', 'Node.js', 'Spring Boot', 'Agile'] },
];

const ACTION_VERBS = new Set(`accelerated achieved acquired adapted addressed administered advanced advised analyzed analysed architected arranged assembled assessed attained audited authored automated balanced boosted budgeted built calculated captured centralized chaired championed clarified coached coded collaborated collected compiled completed composed computed conceived conceptualized conducted configured consolidated constructed consulted contributed controlled converted coordinated created cultivated curated customized cut debugged decreased defined delivered demonstrated deployed designed detected developed devised diagnosed directed discovered dispatched documented doubled drafted drove earned eliminated enabled engineered enhanced established evaluated executed expanded expedited experimented explored extracted fabricated facilitated finalized fixed forecasted formulated founded generated grew guided handled headed identified implemented improved increased influenced initiated innovated inspected installed instituted integrated introduced invented investigated launched led leveraged maintained managed mapped maximized measured mentored merged migrated minimized modeled modelled modernized monitored motivated negotiated optimized orchestrated organized originated outperformed overhauled oversaw partnered performed piloted pioneered planned predicted prepared presented prioritized processed produced programmed promoted proposed prototyped provided published qualified quantified raised ran realized rebuilt recommended reconciled redesigned reduced refactored refined reorganized replaced reported researched resolved restructured revamped reviewed revised saved scaled scheduled scripted secured shipped simplified solved spearheaded standardized steered streamlined strengthened structured supervised supported surpassed synthesized tested tracked trained transformed translated tripled troubleshot tuned unified upgraded utilized validated visualized won wrote`.split(/\s+/));

const WEAK_PHRASES = [
  'responsible for', 'worked on', 'helped with', 'helped to', 'assisted in', 'assisted with', 'involved in',
  'participated in', 'duties included', 'tasked with', 'in charge of', 'was part of', 'got to', 'tried to',
];

const CLICHES = [
  'hardworking', 'hard-working', 'team player', 'go-getter', 'detail-oriented', 'detail oriented', 'self-motivated',
  'results-driven', 'results driven', 'think outside the box', 'synergy', 'dynamic individual', 'passionate',
  'quick learner', 'fast learner', 'best of breed', 'proactive', 'go-to person', 'motivated individual',
];

const SECTION_PATTERNS = {
  summary: /^(professional\s+)?(summary|profile|objective|career objective|about me|professional profile)\b/i,
  education: /^(education|academic(s| background| qualifications| details)?|qualifications|educational qualifications?)\b/i,
  experience: /^((work|professional|relevant|employment|industry)\s+)?(experience|history|internships?)\b|^internships?\b|^employment\b/i,
  projects: /^(academic\s+|personal\s+|key\s+|technical\s+|major\s+)?projects?\b/i,
  skills: /^((technical|key|core|relevant)\s+)?(skills|technologies|tech stack|competencies|skill set|tools)\b/i,
  certifications: /^(certifications?|certificates?|licenses|courses|training)\b/i,
  achievements: /^(achievements|awards|honou?rs|accomplishments|extra[\s-]?curricular|positions? of responsibility|activities|leadership)\b/i,
};

module.exports = { SKILLS, SOFT_SKILLS, ROLE_BANKS, ACTION_VERBS, WEAK_PHRASES, CLICHES, SECTION_PATTERNS };
