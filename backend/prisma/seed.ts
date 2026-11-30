import { PrismaClient, ProficiencyLevel, PriorityLevel } from '@prisma/client';
import bcrypt from 'bcryptjs';
import { randomUUID } from 'crypto';

const prisma = new PrismaClient();

/**
 * Destructive demo seeder.
 *
 * Wipes every exchange request, skill and account, then rebuilds the world:
 * a 300+ skill catalog, 200 students (100 anime names, 100 English names) with
 * varied teach/learn profiles, and finally a fresh administrator.
 *
 * It refuses to touch a non-local database unless SEED_ALLOW_REMOTE=1 is set,
 * because running this against the deployed Neon branch would delete real data.
 */

const STUDENT_COUNT = 200;
const STUDENT_PASSWORD = 'Password123!';
const EMAIL_DOMAIN = 'msijanakpuri.com';

const SKILL_GROUPS: Array<[category: string, skills: Array<[name: string, description: string]>]> = [
  ['Programming & Web', [
    ['JavaScript', 'Core language, async patterns, and browser APIs'],
    ['TypeScript', 'Types, generics, and safe large codebases'],
    ['React', 'Components, hooks, and state architecture'],
    ['Next.js', 'App Router, SSR, and full-stack React'],
    ['Vue.js', 'Reactive components with the composition API'],
    ['Angular', 'Dependency injection and RxJS-driven SPAs'],
    ['Svelte', 'Compiled reactivity and lightweight components'],
    ['Node.js', 'Server runtime, streams, and async I/O'],
    ['Express.js', 'Minimal REST routing and middleware'],
    ['Python', 'Scripting, automation, and backend services'],
    ['Django', 'Batteries-included Python web framework'],
    ['Flask', 'Lightweight Python APIs and prototypes'],
    ['Java', 'OOP fundamentals and enterprise patterns'],
    ['Spring Boot', 'REST services, JPA, and dependency injection'],
    ['C++', 'Memory management and performance-critical code'],
    ['C#', 'NET application and service development'],
    ['PHP', 'Server-side scripting and legacy web apps'],
    ['Ruby on Rails', 'Convention-over-configuration web apps'],
    ['Go (Golang)', 'Concurrent services and simple deployment'],
    ['Rust', 'Memory safety without a garbage collector'],
    ['Kotlin', 'Modern JVM and Android language features'],
    ['Swift', 'Native Apple platform development'],
    ['GraphQL', 'Schema design, resolvers, and query planning'],
    ['REST API Design', 'Resources, status codes, and versioning'],
    ['WebSockets', 'Real-time bidirectional messaging'],
    ['HTML & CSS', 'Semantic markup and responsive layout'],
    ['Tailwind CSS', 'Utility-first styling and design tokens'],
    ['SASS & SCSS', 'Nesting, mixins, and stylesheet structure'],
    ['Web Accessibility (a11y)', 'Screen readers, focus order, and WCAG'],
    ['Redux State Management', 'Predictable global state and middleware'],
    ['Jest Unit Testing', 'Mocks, snapshots, and coverage'],
    ['Playwright End-to-End Testing', 'Browser automation and flaky-test control'],
  ]],
  ['Data & AI', [
    ['Machine Learning', 'Supervised and unsupervised model building'],
    ['Deep Learning', 'Neural network architectures and training'],
    ['PyTorch', 'Tensors, autograd, and model training loops'],
    ['TensorFlow & Keras', 'Production model pipelines'],
    ['Natural Language Processing', 'Tokenization, embeddings, and text models'],
    ['Computer Vision', 'OpenCV, detection, and image pipelines'],
    ['Data Structures & Algorithms', 'Complexity, graphs, and interview patterns'],
    ['SQL & Database Design', 'Joins, indexing, and normalization'],
    ['PostgreSQL', 'Advanced queries, extensions, and tuning'],
    ['MongoDB', 'Document modeling and aggregation'],
    ['Pandas & NumPy', 'Data wrangling and vectorized math'],
    ['Data Visualization', 'Charts that explain, not decorate'],
    ['Statistics for Data Science', 'Distributions, inference, and testing'],
    ['A/B Testing & Experimentation', 'Hypothesis design and analysis'],
    ['Time Series Forecasting', 'Trends, seasonality, and ARIMA'],
    ['Recommender Systems', 'Collaborative and content-based ranking'],
    ['MLOps', 'Model deployment, monitoring, and retraining'],
    ['Prompt Engineering', 'Reliable LLM instructions and evaluation'],
    ['Retrieval-Augmented Generation', 'Vector search plus grounded answers'],
    ['Vector Databases', 'Embeddings, indexes, and similarity search'],
    ['Data Cleaning & Preparation', 'Messy data, schema drift, and quality checks'],
    ['Excel & Spreadsheet Modeling', 'Formulas, pivots, and dashboards'],
    ['Power BI Dashboards', 'Data models and report design'],
    ['Tableau Visualization', 'Interactive analytics storytelling'],
  ]],
  ['Design & Creative', [
    ['UI/UX Design', 'Flows, heuristics, and interface structure'],
    ['Figma', 'Auto-layout, variants, and design systems'],
    ['Adobe XD Prototyping', 'Wireframes and clickable flows'],
    ['Graphic Design', 'Typography, hierarchy, and layout'],
    ['Adobe Illustrator', 'Vector illustration and logo work'],
    ['Adobe Photoshop', 'Retouching, masking, and composites'],
    ['Brand Identity Design', 'Logos, palettes, and voice'],
    ['Typography', 'Type pairing and readable hierarchy'],
    ['Color Theory', 'Contrast, harmony, and accessibility'],
    ['Motion Design', 'Easing, timing, and interface animation'],
    ['3D Modeling & Blender', 'Polygons, materials, and lighting'],
    ['Blender Animation', 'Rigging and character animation'],
    ['Digital Illustration', 'Digital painting and character art'],
    ['Character Design', 'Silhouette, expression, and consistency'],
    ['Comic & Manga Art', 'Panels, inking, and page rhythm'],
    ['Concept Art', 'Environment and prop ideation'],
    ['Interior Design Basics', 'Space planning and material boards'],
    ['Fashion Sketching', 'Croquis, fabric, and collection lines'],
    ['Print & Layout Design', 'Editorial grids and print production'],
    ['Design Systems', 'Tokens, components, and documentation'],
  ]],
  ['DevOps & Cloud', [
    ['Git & GitHub', 'Branching, reviews, and release flow'],
    ['Docker & Containers', 'Images, compose, and parity'],
    ['Kubernetes', 'Pods, services, and cluster operations'],
    ['CI/CD Pipelines', 'Automated build, test, and deploy'],
    ['GitHub Actions', 'Workflow automation for repositories'],
    ['Linux / Bash Scripting', 'Shell automation and server admin'],
    ['AWS Fundamentals', 'EC2, S3, IAM, and cost control'],
    ['Azure Fundamentals', 'Resource groups and cloud services'],
    ['Google Cloud Platform', 'Compute, storage, and data tools'],
    ['Terraform', 'Infrastructure as code and state'],
    ['Nginx & Reverse Proxies', 'Routing, TLS, and caching'],
    ['Server Monitoring', 'Logs, metrics, and alerting'],
    ['Performance Profiling', 'Finding and fixing bottlenecks'],
    ['Caching Strategies', 'Redis, CDN, and invalidation'],
    ['Message Queues', 'Kafka, RabbitMQ, and async workloads'],
    ['Microservices Architecture', 'Boundaries, contracts, and resilience'],
  ]],
  ['Cybersecurity', [
    ['Ethical Hacking', 'Recon, exploitation, and reporting'],
    ['Penetration Testing', 'Scoped assessments and evidence'],
    ['Web Application Security', 'OWASP Top 10 defenses'],
    ['Network Security', 'Firewalls, segmentation, and sniffing'],
    ['Cryptography Basics', 'Hashing, keys, and TLS'],
    ['Reverse Engineering', 'Binaries, disassembly, and analysis'],
    ['Digital Forensics', 'Disk, memory, and timeline analysis'],
    ['Malware Analysis', 'Sandboxes and behavior tracing'],
    ['CTF Problem Solving', 'Web, pwn, crypto, and forensics'],
    ['Secure Code Review', 'Input handling and trust boundaries'],
    ['Identity & Access Management', 'OAuth, SSO, and least privilege'],
    ['Cloud Security', 'Misconfiguration hunting and hardening'],
    ['Threat Modeling', 'Attack surfaces and mitigations'],
    ['Incident Response', 'Triage, containment, and postmortems'],
  ]],
  ['Mobile & Game Development', [
    ['Flutter', 'Cross-platform widgets and state'],
    ['React Native', 'Shared logic with native bridges'],
    ['Android with Kotlin', 'Activities, Compose, and lifecycle'],
    ['iOS with SwiftUI', 'Declarative Apple interfaces'],
    ['Firebase', 'Auth, Firestore, and push notifications'],
    ['Unity 3D', 'Scenes, physics, and C# scripting'],
    ['Unreal Engine', 'Blueprints and level design'],
    ['Godot Engine', 'Lightweight 2D and 3D projects'],
    ['Game Design Fundamentals', 'Loops, balance, and progression'],
    ['Level Design', 'Pacing, sightlines, and tutorials'],
    ['Pixel Art', 'Sprites, palettes, and animation frames'],
    ['Game Physics', 'Collisions, forces, and feel'],
    ['Mobile App Publishing', 'Store listings and release tracks'],
    ['AR & VR Development', 'Immersive scenes and interaction'],
  ]],
  ['Core Engineering', [
    ['Arduino & Embedded C', 'Microcontrollers, sensors, and interrupts'],
    ['Internet of Things (IoT)', 'ESP32, MQTT, and telemetry'],
    ['Raspberry Pi Projects', 'GPIO, services, and home automation'],
    ['PCB Design', 'Schematics, routing, and fabrication'],
    ['MATLAB & Simulink', 'Modeling, control, and signal work'],
    ['AutoCAD', 'Precise 2D drafting and 3D models'],
    ['SolidWorks', 'Parametric part and assembly design'],
    ['CATIA', 'Aerospace and automotive surface modeling'],
    ['Fusion 360', 'Product design and CAM basics'],
    ['Robotics & ROS', 'Kinematics, nodes, and navigation'],
    ['Control Systems', 'Feedback, stability, and tuning'],
    ['Digital Signal Processing', 'Filters and spectral analysis'],
    ['VLSI Design', 'Digital logic and layout basics'],
    ['Power Electronics', 'Converters and motor drives'],
    ['Structural Analysis', 'Load paths and member design'],
    ['Surveying & Site Planning', 'Levels, layouts, and setting out'],
  ]],
  ['Mathematics & Science', [
    ['Calculus', 'Limits, derivatives, and integrals'],
    ['Linear Algebra', 'Matrices, eigenvalues, and transformations'],
    ['Discrete Mathematics', 'Logic, sets, and combinatorics'],
    ['Probability Theory', 'Random variables and distributions'],
    ['Numerical Methods', 'Approximation and error analysis'],
    ['Physics Mechanics', 'Forces, motion, and energy'],
    ['Electromagnetism', 'Fields, circuits, and waves'],
    ['Thermodynamics', 'Cycles, entropy, and heat transfer'],
    ['Organic Chemistry', 'Reactions and mechanism drawing'],
    ['Inorganic Chemistry', 'Periodicity and coordination compounds'],
    ['Biology Fundamentals', 'Cells, genetics, and physiology'],
    ['Microbiology', 'Culture techniques and staining'],
    ['Biotechnology Basics', 'PCR, gels, and sterile practice'],
    ['Astronomy & Astrophysics', 'Orbits, spectra, and telescopes'],
    ['Environmental Science', 'Ecosystems and impact assessment'],
    ['Scientific Writing', 'Abstracts, citations, and figures'],
  ]],
  ['Business & Finance', [
    ['Financial Accounting', 'Journals, ledgers, and statements'],
    ['Corporate Finance', 'Valuation, capital, and risk'],
    ['Stock Market Investing', 'Analysis and portfolio basics'],
    ['Personal Finance', 'Budgeting, saving, and debt'],
    ['Cryptocurrency & Blockchain', 'Wallets, contracts, and risks'],
    ['Economics', 'Micro, macro, and policy reasoning'],
    ['Business Analytics', 'Metrics, cohorts, and decisions'],
    ['Product Management', 'Discovery, roadmap, and prioritization'],
    ['Startup Fundamentals', 'Validation and early traction'],
    ['Entrepreneurship Pitching', 'Deck narrative and Q&A'],
    ['Operations Management', 'Process flow and bottlenecks'],
    ['Supply Chain Basics', 'Inventory and logistics'],
    ['Human Resource Management', 'Hiring and performance cycles'],
    ['Business Law', 'Contracts and compliance basics'],
    ['Taxation Basics', 'Filing, deductions, and GST'],
    ['Actuarial Mathematics', 'Risk models and life tables'],
  ]],
  ['Marketing & Communication', [
    ['Digital Marketing', 'Funnels, channels, and measurement'],
    ['SEO', 'Technical audits, keywords, and content'],
    ['Content Marketing', 'Editorial planning and distribution'],
    ['Social Media Strategy', 'Platform fit and calendars'],
    ['Copywriting', 'Headlines, clarity, and persuasion'],
    ['Email Marketing', 'Lists, sequences, and deliverability'],
    ['Brand Strategy', 'Positioning and differentiation'],
    ['Market Research', 'Surveys, interviews, and synthesis'],
    ['Public Relations', 'Messaging and media handling'],
    ['Growth Hacking', 'Experiments and retention loops'],
    ['Influencer Marketing', 'Briefs and partnerships'],
    ['Advertising Analytics', 'Attribution and reporting'],
    ['Event Management', 'Run sheets and vendor coordination'],
    ['Negotiation Skills', 'Interests, anchors, and trade-offs'],
  ]],
  ['Music & Audio', [
    ['Guitar', 'Chords, strumming, and theory basics'],
    ['Piano & Keyboard', 'Scales, voicings, and practice routine'],
    ['Music Theory', 'Intervals, harmony, and progressions'],
    ['Singing & Vocal Technique', 'Breath support and range'],
    ['Drums & Percussion', 'Grooves, timing, and dynamics'],
    ['Music Production', 'DAW arrangement and mixing'],
    ['Sound Design', 'Synthesis and foley for media'],
    ['Audio Mixing & Mastering', 'Balance, EQ, and loudness'],
    ['Ableton Live', 'Session view and live performance'],
    ['FL Studio', 'Beat making and arrangement'],
    ['Music Composition', 'Melody, structure, and scoring'],
    ['Ukulele', 'Strum patterns and sing-along songs'],
    ['Violin', 'Bowing, intonation, and repertoire'],
    ['Podcast Production', 'Recording, editing, and publishing'],
  ]],
  ['Film & Photography', [
    ['Photography Fundamentals', 'Exposure, composition, and light'],
    ['Portrait Photography', 'Posing, lighting, and retouching'],
    ['Street Photography', 'Observation and decisive moments'],
    ['Video Editing', 'Timeline craft in Premiere or Resolve'],
    ['DaVinci Resolve Color Grading', 'Looks and consistency'],
    ['Cinematography', 'Lenses, movement, and lighting design'],
    ['Screenwriting', 'Structure, dialogue, and rewrites'],
    ['Documentary Filmmaking', 'Research and interview craft'],
    ['After Effects Motion Graphics', 'Keyframes and compositing'],
    ['Drone Videography', 'Flight planning and safe shots'],
    ['Studio Lighting', 'Key, fill, and modifiers'],
    ['Photo Retouching', 'Lightroom and Photoshop workflow'],
    ['Short Film Production', 'Crew roles and scheduling'],
    ['Storyboarding', 'Shot planning and visual continuity'],
  ]],
  ['Languages', [
    ['English Speaking', 'Fluency, rhythm, and confidence'],
    ['English Grammar & Writing', 'Structure and clarity'],
    ['Hindi Conversation', 'Everyday speaking and vocabulary'],
    ['Sanskrit Basics', 'Script, grammar, and shlokas'],
    ['French', 'Pronunciation and everyday phrases'],
    ['Spanish', 'Conversation and verb conjugation'],
    ['German', 'Cases, articles, and basic dialogue'],
    ['Japanese', 'Kana, kanji, and polite forms'],
    ['Korean', 'Hangul and conversational patterns'],
    ['Mandarin Chinese', 'Tones, pinyin, and characters'],
    ['Arabic', 'Script and introductory grammar'],
    ['Russian', 'Cyrillic and basic conversation'],
    ['Sign Language Basics', 'Fingerspelling and everyday signs'],
    ['Translation & Interpretation', 'Accuracy and register'],
  ]],
  ['Fitness & Sports', [
    ['Strength Training', 'Programming and safe form'],
    ['Yoga', 'Asana sequences and breathing'],
    ['Calisthenics', 'Bodyweight progressions'],
    ['Running & Endurance', 'Pacing and injury prevention'],
    ['Cricket', 'Batting, bowling, and match awareness'],
    ['Football', 'Positioning and passing patterns'],
    ['Basketball', 'Shooting form and team play'],
    ['Badminton', 'Footwork and stroke variety'],
    ['Table Tennis', 'Spin, serve, and rally control'],
    ['Chess', 'Openings, tactics, and endgames'],
    ['Swimming', 'Stroke technique and breathing'],
    ['Martial Arts Basics', 'Stance, footwork, and drills'],
    ['Sports Nutrition', 'Fueling and recovery'],
    ['Sports Analytics', 'Performance data and scouting'],
  ]],
  ['Culinary & Hospitality', [
    ['Cooking Basics', 'Knife skills and heat control'],
    ['Baking & Pastry', 'Doughs, laminations, and proofing'],
    ['Indian Cooking', 'Spices, tadka, and regional dishes'],
    ['Italian Cooking', 'Pasta, sauces, and risotto'],
    ['Bread Baking', 'Sourdough starters and shaping'],
    ['Cake Decorating', 'Frosting, piping, and tiers'],
    ['Coffee Brewing', 'Grind, ratio, and extraction'],
    ['Mixology & Mocktails', 'Balance and presentation'],
    ['Food Presentation', 'Plating and portion design'],
    ['Food Safety & Hygiene', 'Storage and cross-contamination'],
    ['Meal Planning', 'Budget, macros, and prep'],
    ['Hospitality Service', 'Guest handling and etiquette'],
  ]],
  ['Crafts & DIY', [
    ['Sketching & Drawing', 'Proportion, shading, and line'],
    ['Watercolor Painting', 'Washes and color layering'],
    ['Acrylic Painting', 'Texture and blending'],
    ['Calligraphy', 'Strokes and letterform consistency'],
    ['Pottery & Ceramics', 'Wheel throwing and glazing'],
    ['Knitting & Crochet', 'Stitches and pattern reading'],
    ['Embroidery', 'Stitch families and hoops'],
    ['Origami', 'Folds and modular pieces'],
    ['Woodworking', 'Joinery and finishing'],
    ['Resin Art', 'Pouring, pigments, and curing'],
    ['Jewellery Making', 'Beading and wire work'],
    ['Upcycling & Repairs', 'Reuse and simple fixes'],
  ]],
  ['Academic & Test Prep', [
    ['JEE Preparation', 'Physics, chemistry, and maths strategy'],
    ['NEET Preparation', 'Biology depth and revision cycles'],
    ['GATE Preparation', 'Core subject and aptitude'],
    ['CAT Preparation', 'Quant, verbal, and mocks'],
    ['GRE Preparation', 'Verbal, quant, and essays'],
    ['IELTS Preparation', 'Band-focused practice'],
    ['TOEFL Preparation', 'Integrated skills practice'],
    ['SAT Preparation', 'Sections and timing'],
    ['Olympiad Mathematics', 'Proofs and problem sets'],
    ['Research Methodology', 'Literature and design'],
    ['Thesis & Dissertation Writing', 'Structure and defense'],
    ['Academic Referencing', 'Citations and plagiarism checks'],
  ]],
  ['Professional & Academics', [
    ['Public Speaking & Presentations', 'Structure and delivery'],
    ['Resume & Interview Prep', 'Tailoring and mock rounds'],
    ['Technical Writing & Documentation', 'Clear docs and guides'],
    ['Project Management', 'Scope, timelines, and risks'],
    ['Agile & Scrum', 'Sprints, standups, and retros'],
    ['Leadership & Teamwork', 'Delegation and feedback'],
    ['Time Management', 'Planning and prioritization'],
    ['Critical Thinking', 'Arguments and evidence'],
    ['Data Storytelling', 'Insight to narrative'],
    ['Business Communication', 'Email and meeting etiquette'],
    ['Networking Skills', 'Building professional relationships'],
    ['Freelancing & Client Work', 'Scoping and invoicing'],
  ]],
  ['Gaming & Esports', [
    ['Valorant Strategy', 'Roles, utility, and comms'],
    ['CS2 Aim Training', 'Crosshair placement and recoil'],
    ['League of Legends', 'Lane fundamentals and macro'],
    ['Dota 2', 'Drafting and map control'],
    ['FIFA / EA FC', 'Build-up play and defending'],
    ['Minecraft Building', 'Redstone and megabuilds'],
    ['Speedrunning', 'Routes and consistency'],
    ['Esports Coaching', 'VOD review and practice plans'],
    ['Streaming Setup', 'OBS, overlays, and chat tools'],
    ['Game Analytics', 'Telemetry and balance insights'],
  ]],
  ['Lifestyle & Wellness', [
    ['Meditation & Mindfulness', 'Breathwork and focus'],
    ['Sleep Hygiene', 'Routine and recovery habits'],
    ['Digital Detox', 'Attention and habit design'],
    ['Study Skills', 'Notes, recall, and spaced repetition'],
    ['Personal Branding', 'Positioning and online presence'],
    ['Fashion Styling', 'Fit, palette, and wardrobe'],
    ['Gardening', 'Soil, seasons, and propagation'],
    ['Pet Care', 'Training and daily routines'],
    ['Travel Planning', 'Itineraries and budgets'],
    ['Home Organization', 'Storage systems and decluttering'],
  ]],
];

/**
 * Exchange domains. Students are grouped into these, and each domain is paired
 * with another one it trades with: a Software student teaches Software skills
 * and wants Design skills, while a Design student teaches Design and wants
 * Software. Without this structure the mutual-match rules leave a campus of
 * random skill picks almost entirely unmatchable.
 */
const DOMAINS: Array<{ name: string; categories: string[]; signature: string[] }> = [
  {
    name: 'Software & Web',
    categories: ['Programming & Web'],
    signature: ['JavaScript', 'TypeScript', 'React', 'Node.js', 'Python', 'Django', 'Java', 'C++', 'Go (Golang)', 'HTML & CSS', 'Next.js', 'REST API Design'],
  },
  {
    name: 'Design & Media',
    categories: ['Design & Creative', 'Film & Photography'],
    signature: ['UI/UX Design', 'Figma', 'Graphic Design', 'Adobe Photoshop', 'Adobe Illustrator', '3D Modeling & Blender', 'Motion Design', 'Typography', 'Brand Identity Design', 'Photography Fundamentals', 'Video Editing', 'Cinematography'],
  },
  {
    name: 'Data, AI & Math',
    categories: ['Data & AI', 'Mathematics & Science'],
    signature: ['Machine Learning', 'Deep Learning', 'PyTorch', 'Data Structures & Algorithms', 'SQL & Database Design', 'Pandas & NumPy', 'Statistics for Data Science', 'Data Visualization', 'Linear Algebra', 'Calculus', 'Probability Theory', 'Prompt Engineering'],
  },
  {
    name: 'Cloud & Security',
    categories: ['DevOps & Cloud', 'Cybersecurity'],
    signature: ['Docker & Containers', 'Kubernetes', 'Linux / Bash Scripting', 'AWS Fundamentals', 'CI/CD Pipelines', 'Terraform', 'Ethical Hacking', 'Penetration Testing', 'Web Application Security', 'Network Security', 'Cryptography Basics', 'Cloud Security'],
  },
  {
    name: 'Hardware & Engineering',
    categories: ['Core Engineering'],
    signature: ['Arduino & Embedded C', 'Internet of Things (IoT)', 'Raspberry Pi Projects', 'PCB Design', 'MATLAB & Simulink', 'AutoCAD', 'SolidWorks', 'Fusion 360', 'Robotics & ROS', 'Control Systems', 'Digital Signal Processing', 'VLSI Design'],
  },
  {
    name: 'Business & Marketing',
    categories: ['Business & Finance', 'Marketing & Communication'],
    signature: ['Financial Accounting', 'Corporate Finance', 'Stock Market Investing', 'Product Management', 'Startup Fundamentals', 'Business Analytics', 'Digital Marketing', 'SEO', 'Copywriting', 'Brand Strategy', 'Market Research', 'Negotiation Skills'],
  },
  {
    name: 'Music & Craft',
    categories: ['Music & Audio', 'Crafts & DIY'],
    signature: ['Guitar', 'Piano & Keyboard', 'Music Theory', 'Music Production', 'Drums & Percussion', 'Audio Mixing & Mastering', 'Singing & Vocal Technique', 'Ukulele', 'Sketching & Drawing', 'Watercolor Painting', 'Calligraphy', 'Pottery & Ceramics'],
  },
  {
    name: 'Languages & Academics',
    categories: ['Languages', 'Academic & Test Prep'],
    signature: ['English Speaking', 'English Grammar & Writing', 'Hindi Conversation', 'French', 'Spanish', 'German', 'Japanese', 'Korean', 'IELTS Preparation', 'GRE Preparation', 'JEE Preparation', 'Research Methodology'],
  },
  {
    name: 'Sports & Wellness',
    categories: ['Fitness & Sports', 'Lifestyle & Wellness', 'Culinary & Hospitality'],
    signature: ['Strength Training', 'Yoga', 'Calisthenics', 'Running & Endurance', 'Cricket', 'Football', 'Basketball', 'Badminton', 'Chess', 'Meditation & Mindfulness', 'Cooking Basics', 'Baking & Pastry'],
  },
  {
    name: 'Career & Gaming',
    categories: ['Professional & Academics', 'Gaming & Esports', 'Mobile & Game Development'],
    signature: ['Public Speaking & Presentations', 'Resume & Interview Prep', 'Technical Writing & Documentation', 'Project Management', 'Agile & Scrum', 'Leadership & Teamwork', 'Valorant Strategy', 'CS2 Aim Training', 'Esports Coaching', 'Unity 3D', 'Flutter', 'React Native'],
  },
];

/** Symmetric domain pairing: index i trades with DOMAIN_PARTNER[i]. */
const DOMAIN_PARTNER = [1, 0, 3, 2, 9, 7, 8, 5, 6, 4];

const ANIME_NAMES = [
  'Naruto Uzumaki', 'Sasuke Uchiha', 'Sakura Haruno', 'Kakashi Hatake', 'Itachi Uchiha',
  'Hinata Hyuga', 'Shikamaru Nara', 'Tsunade Senju', 'Monkey D. Luffy', 'Roronoa Zoro',
  'Nami', 'Sanji Vinsmoke', 'Nico Robin', 'Trafalgar Law', 'Portgas D. Ace',
  'Eren Yeager', 'Mikasa Ackerman', 'Levi Ackerman', 'Armin Arlert', 'Historia Reiss',
  'Tanjiro Kamado', 'Nezuko Kamado', 'Zenitsu Agatsuma', 'Inosuke Hashibira', 'Giyu Tomioka',
  'Shinobu Kocho', 'Kyojuro Rengoku', 'Izuku Midoriya', 'Katsuki Bakugo', 'Shoto Todoroki',
  'Ochaco Uraraka', 'Tenya Iida', 'All Might', 'Yuji Itadori', 'Megumi Fushiguro',
  'Nobara Kugisaki', 'Satoru Gojo', 'Ryomen Sukuna', 'Light Yagami', 'L Lawliet',
  'Misa Amane', 'Edward Elric', 'Alphonse Elric', 'Roy Mustang', 'Winry Rockbell',
  'Ichigo Kurosaki', 'Rukia Kuchiki', 'Toshiro Hitsugaya', 'Kenpachi Zaraki', 'Kirito Kirigaya',
  'Asuna Yuuki', 'Sinon Asada', 'Goku Son', 'Vegeta Briefs', 'Bulma Briefs',
  'Gohan Son', 'Ken Kaneki', 'Touka Kirishima', 'Gon Freecss', 'Killua Zoldyck',
  'Kurapika', 'Leorio Paradinight', 'Hisoka Morow', 'Anya Forger', 'Loid Forger',
  'Yor Forger', 'Denji Hayakawa', 'Makima', 'Power', 'Aki Hayakawa',
  'Thorfinn Karlsefni', 'Askeladd', 'Okabe Rintaro', 'Kurisu Makise', 'Lelouch Lamperouge',
  'Suzaku Kururugi', 'Kallen Stadtfeld', 'Shinji Ikari', 'Rei Ayanami', 'Asuka Langley',
  'Usagi Tsukino', 'Mamoru Chiba', 'Ash Ketchum', 'Misty Waterflower', 'Brock Harrison',
  'Shoyo Hinata', 'Tobio Kageyama', 'Kenma Kozume', 'Saitama', 'Genos',
  'Shigeo Kageyama', 'Frieren', 'Fern', 'Stark', 'Ai Hoshino',
  'Aqua Hoshino', 'Ruby Hoshino', 'Violet Evergarden', 'Taki Tachibana', 'Mitsuha Miyamizu',
];

const ENGLISH_NAMES = [
  'Oliver Bennett', 'Amelia Clarke', 'Harry Whitfield', 'Sophie Turner', 'Jack Radcliffe',
  'Emily Sanderson', 'Noah Fletcher', 'Isabella Marsh', 'Liam Ashford', 'Charlotte Hayes',
  'Ethan Brooks', 'Ava Sinclair', 'Mason Carter', 'Mia Delaney', 'Lucas Grant',
  'Harper Quinn', 'Logan Mercer', 'Ella Winslow', 'James Holloway', 'Grace Ellison',
  'Benjamin Foster', 'Chloe Barrett', 'Henry Lawson', 'Lily Prescott', 'Alexander Reid',
  'Zoe Fairbanks', 'Daniel Whitaker', 'Ruby Callahan', 'Matthew Stevenson', 'Hannah Barlow',
  'Samuel Pierce', 'Natalie Granger', 'Owen Fitzgerald', 'Julia Monroe', 'Nathan Hughes',
  'Rachel Donovan', 'Caleb Simmons', 'Megan Ainsworth', 'Ryan Caldwell', 'Lauren Whitmore',
  'Jacob Shepard', 'Erin Gallagher', 'Andrew Kingsley', 'Paige Sutton', 'Joshua Hartman',
  'Claire Beaumont', 'Zachary Nolan', 'Brooke Ellery', 'Dylan Ramsey', 'Samantha Doyle',
  'Tyler Brennan', 'Katie Sullivan', 'Brandon Wheeler', 'Abigail Frost', 'Evan Langley',
  'Courtney Fields', 'Connor Bishop', 'Vanessa Sharpe', 'Ian McAllister', 'Rebecca Hollis',
  'Adrian Cole', 'Fiona Delacroix', 'Marcus Webb', 'Tessa Rowland', 'Patrick Kearney',
  'Holly Thorne', 'Sean Callaghan', 'Amber Locke', 'Victor Lang', 'Nina Petrova',
  'George Ashby', 'Daisy Whitlock', 'Thomas Redford', 'Lucy Fairchild', 'Peter Aldridge',
  'Alice Pemberton', 'Frank Dalton', 'Nora Blackwood', 'Simon Radley', 'Elena Vasquez',
  'Martin Frey', 'Georgia Mills', 'Philip Stanton', 'Caroline Byrd', 'Arthur Penn',
  'Beatrice Langford', 'Walter Nash', 'Josephine Hart', 'Edwin Cross', 'Margaret Vale',
  'Charles Ingram', 'Dorothy Hale', 'Frederick Bolton', 'Eleanor Vance', 'Harold Finch',
  'Ruth Palmer', 'Stanley Keene', 'Iris Whitcombe', 'Desmond Rao', 'Camille Fournier',
];

const DEPARTMENTS = [
  { name: 'Computer Science', code: 'CS' },
  { name: 'Information Technology', code: 'IT' },
  { name: 'Artificial Intelligence & Data Science', code: 'AD' },
  { name: 'Electronics & Communication', code: 'EC' },
  { name: 'Electrical & Electronics', code: 'EE' },
  { name: 'Mechanical Engineering', code: 'ME' },
  { name: 'Civil Engineering', code: 'CE' },
  { name: 'Applied Mathematics & Computing', code: 'AM' },
  { name: 'Design & Media Systems', code: 'DM' },
  { name: 'Management & Business Studies', code: 'MB' },
  { name: 'Design & Architecture', code: 'DA' },
  { name: 'Biotechnology', code: 'BT' },
  { name: 'Chemical Engineering', code: 'CH' },
  { name: 'Physics', code: 'PH' },
  { name: 'Economics & Finance', code: 'EF' },
  { name: 'Psychology', code: 'PS' },
  { name: 'Cyber Security', code: 'CY' },
  { name: 'Computer Applications', code: 'CA' },
  { name: 'Fine Arts', code: 'FA' },
  { name: 'Performing Arts', code: 'PA' },
  { name: 'Languages & Literature', code: 'LL' },
  { name: 'Sports Science', code: 'SS' },
  { name: 'Robotics & Automation', code: 'RA' },
];

const DEPARTMENT_CODE = new Map(DEPARTMENTS.map((department) => [department.name, department.code]));

/** Departments that plausibly belong to each exchange domain, in domain order. */
const DOMAIN_DEPARTMENTS: string[][] = [
  ['Computer Science', 'Information Technology', 'Computer Applications'],
  ['Design & Media Systems', 'Design & Architecture', 'Fine Arts'],
  ['Artificial Intelligence & Data Science', 'Applied Mathematics & Computing', 'Physics'],
  ['Computer Science', 'Information Technology', 'Cyber Security'],
  ['Electronics & Communication', 'Electrical & Electronics', 'Mechanical Engineering', 'Civil Engineering', 'Chemical Engineering', 'Robotics & Automation'],
  ['Management & Business Studies', 'Economics & Finance', 'Psychology'],
  ['Performing Arts', 'Fine Arts', 'Design & Media Systems'],
  ['Languages & Literature', 'Psychology', 'Applied Mathematics & Computing'],
  ['Sports Science', 'Biotechnology', 'Psychology'],
  ['Computer Applications', 'Management & Business Studies', 'Information Technology'],
];

const BIO_TEMPLATES: Array<(dept: string, teaches: string, learns: string) => string> = [
  (dept, teaches, learns) =>
    `${dept} student spending most of my time on ${teaches}. I can help you get started there and would love a hand with ${learns}.`,
  (dept, teaches, learns) =>
    `I build small ${teaches} projects outside class and document what I learn. Looking for someone to swap ${teaches} notes for ${learns} basics.`,
  (dept, teaches, learns) =>
    `${dept} student and ${teaches} is my comfort zone. Trying to pick up ${learns} this semester without drowning in tutorials.`,
  (dept, teaches, learns) =>
    `Most of my ${teaches} knowledge comes from club projects and late-night debugging. Happy to share it in exchange for structured ${learns} practice.`,
  (dept, teaches, learns) =>
    `${dept} student who learns best by teaching. I can walk you through ${teaches} step by step if you can help me with ${learns}.`,
];

const OFFERED_DESCRIPTIONS = [
  'Comfortable teaching the fundamentals and reviewing practice work.',
  'Project-tested: happy to walk you through my own builds.',
  'Can pair on exercises and give honest feedback on your attempts.',
  'I keep notes and examples from class that are easy to follow.',
];

const WANTED_NOTES = [
  'Want a structured starting point and someone to check my work.',
  'Trying to build a small project with it this semester.',
  'Need the basics down before placement season.',
  'Have been stuck on tutorials alone and want a real study partner.',
];

/** Small deterministic PRNG so every reseed produces the same campus. */
function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const rng = mulberry32(0x5eed5eed);
const pick = <T>(items: T[]): T => items[Math.floor(rng() * items.length)];
const pickIndex = (length: number) => Math.floor(rng() * length);

function slugify(name: string) {
  return name
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '.')
    .replace(/^\.+|\.+$/g, '');
}

function weightedProficiency(): ProficiencyLevel {
  const roll = rng();
  if (roll < 0.15) return 'BEGINNER';
  if (roll < 0.5) return 'INTERMEDIATE';
  if (roll < 0.85) return 'ADVANCED';
  return 'EXPERT';
}

function weightedPriority(): PriorityLevel {
  const roll = rng();
  if (roll < 0.3) return 'LOW';
  if (roll < 0.75) return 'MEDIUM';
  return 'HIGH';
}

function assertSeedData() {
  const totalSkills = SKILL_GROUPS.reduce((sum, [, skills]) => sum + skills.length, 0);
  if (totalSkills < 250) throw new Error(`Skill catalog must have 250+ entries, found ${totalSkills}`);
  if (ANIME_NAMES.length !== 100) throw new Error(`Expected 100 anime names, found ${ANIME_NAMES.length}`);
  if (ENGLISH_NAMES.length !== 100) throw new Error(`Expected 100 English names, found ${ENGLISH_NAMES.length}`);

  const allNames = [...ANIME_NAMES, ...ENGLISH_NAMES];
  if (allNames.length !== STUDENT_COUNT) {
    throw new Error(`Expected ${STUDENT_COUNT} students, the name lists add up to ${allNames.length}`);
  }
  if (new Set(allNames).size !== allNames.length) throw new Error('Duplicate person name in seed data');

  const emails = allNames.map((name) => `${slugify(name)}@${EMAIL_DOMAIN}`);
  if (new Set(emails).size !== emails.length) throw new Error('Two seeded people would share an email address');

  const skillNames = SKILL_GROUPS.flatMap(([, skills]) => skills.map(([name]) => name));
  if (new Set(skillNames).size !== skillNames.length) throw new Error('Duplicate skill name in seed data');
}

async function main() {
  const databaseUrl = process.env.DATABASE_URL ?? '';
  const isLocal = /localhost|127\.0\.0\.1/.test(databaseUrl);
  const maskedTarget = databaseUrl.replace(/:\/\/([^:]+):[^@]+@/, '://$1:***@');

  console.log('🌱 SkillSwap demo seeder');
  console.log(`   Target: ${maskedTarget || '(DATABASE_URL is not set)'}`);

  if (!isLocal && process.env.SEED_ALLOW_REMOTE !== '1') {
    throw new Error(
      'Refusing to seed a non-local database: this wipes every account and skill. ' +
        'Set SEED_ALLOW_REMOTE=1 only if you really mean to reset that database.'
    );
  }

  assertSeedData();

  // ---------------------------------------------------------------- wipe
  console.log('\n🧹 Removing existing data...');
  const removed = {
    exchanges: (await prisma.exchangeRequest.deleteMany()).count,
    offered: (await prisma.offeredSkill.deleteMany()).count,
    wanted: (await prisma.wantedSkill.deleteMany()).count,
    users: (await prisma.user.deleteMany()).count,
    skills: (await prisma.skill.deleteMany()).count,
  };
  console.log(
    `   deleted ${removed.exchanges} exchange requests, ${removed.users} accounts, ${removed.skills} skills`
  );

  // --------------------------------------------------------------- skills
  const skillRows = SKILL_GROUPS.flatMap(([category, skills]) =>
    skills.map(([name, description]) => ({ name, category, description }))
  );
  await prisma.skill.createMany({ data: skillRows });
  console.log(`\n📚 Seeded ${skillRows.length} skills across ${SKILL_GROUPS.length} categories`);

  const skillsByDomain = DOMAINS.map((domain) => {
    const pool = skillRows.filter((skill) => domain.categories.includes(skill.category));
    return {
      domain,
      signature: pool.filter((skill) => domain.signature.includes(skill.name)),
      extras: pool.filter((skill) => !domain.signature.includes(skill.name)),
    };
  });
  for (const entry of skillsByDomain) {
    const known = new Set(entry.signature.map((skill) => skill.name));
    const missing = entry.domain.signature.filter((name) => !known.has(name));
    if (missing.length > 0) throw new Error(`Domain "${entry.domain.name}" is missing: ${missing.join(', ')}`);
    if (entry.extras.length === 0) throw new Error(`Domain "${entry.domain.name}" has no non-signature skills`);
  }
  const skillIdByName = new Map(
    (await prisma.skill.findMany({ select: { id: true, name: true } })).map((skill) => [skill.name, skill.id])
  );

  // --------------------------------------------------------------- people
  const passwordHash = await bcrypt.hash(STUDENT_PASSWORD, 10);
  const people = [...ANIME_NAMES, ...ENGLISH_NAMES];

  interface PlannedUser {
    id: string;
    name: string;
    email: string;
    department: string;
    semester: number;
    rollNumber: string;
    bio: string;
    domainName: string;
    offered: Array<{ skillName: string; proficiency: ProficiencyLevel; description: string }>;
    wanted: Array<{ skillName: string; priority: PriorityLevel; notes: string }>;
  }

  const sampleSkills = (pool: typeof skillRows, count: number) => {
    const remaining = [...pool];
    const picked: typeof skillRows = [];
    while (picked.length < count && remaining.length > 0) {
      picked.push(remaining.splice(pickIndex(remaining.length), 1)[0]);
    }
    return picked;
  };

  const rollCounters = new Map<string, number>();
  const planned: PlannedUser[] = people.map((name, index) => {
    const domainIndex = index % DOMAINS.length;
    const domainDepartments = DOMAIN_DEPARTMENTS[domainIndex];
    const departmentName = domainDepartments[Math.floor(index / DOMAINS.length) % domainDepartments.length];
    const departmentCode = DEPARTMENT_CODE.get(departmentName)!;
    const year = 20 + (index % 4);
    const rollKey = `${year}-${departmentCode}`;
    const sequence = (rollCounters.get(rollKey) ?? 0) + 1;
    rollCounters.set(rollKey, sequence);

    const { domain, signature, extras } = skillsByDomain[domainIndex];

    // Teach from your own field: five headline skills plus two side skills.
    const offered = [...sampleSkills(signature, 5), ...sampleSkills(extras, 2)].map((skill) => ({
      skillName: skill.name,
      proficiency: weightedProficiency(),
      description: pick(OFFERED_DESCRIPTIONS),
    }));

    return {
      id: randomUUID(),
      name,
      email: `${slugify(name)}@${EMAIL_DOMAIN}`,
      department: departmentName,
      semester: 1 + pickIndex(8),
      rollNumber: `${year}${departmentCode}${String(sequence).padStart(3, '0')}`,
      bio: '',
      domainName: domain.name,
      offered,
      wanted: [],
    };
  });

  // How many people teach each skill? Used to keep learning goals answerable.
  const teacherCount = new Map<string, number>();
  for (const person of planned) {
    for (const item of person.offered) {
      teacherCount.set(item.skillName, (teacherCount.get(item.skillName) ?? 0) + 1);
    }
  }

  // Learn from the paired domain: the students who teach what you want are then
  // the same students who want what you teach, which is what makes a swap mutual.
  for (const [index, person] of planned.entries()) {
    const partner = skillsByDomain[DOMAIN_PARTNER[index % DOMAINS.length]];
    const ownOffered = new Set(person.offered.map((item) => item.skillName));

    const wanted: PlannedUser['wanted'] = sampleSkills(partner.signature, 4).map((skill) => ({
      skillName: skill.name,
      priority: weightedPriority(),
      notes: pick(WANTED_NOTES),
    }));

    const extraCandidates = partner.extras.filter(
      (skill) => !ownOffered.has(skill.name) && (teacherCount.get(skill.name) ?? 0) >= 2
    );
    const extraWant = extraCandidates.length > 0 ? pick(extraCandidates) : sampleSkills(partner.signature, 1)[0];
    if (extraWant && !wanted.some((item) => item.skillName === extraWant.name)) {
      wanted.push({ skillName: extraWant.name, priority: weightedPriority(), notes: pick(WANTED_NOTES) });
    }

    person.wanted = wanted;

    const teaches = person.offered[0].skillName;
    const learns = wanted[0]?.skillName ?? 'something new';
    person.bio = BIO_TEMPLATES[pickIndex(BIO_TEMPLATES.length)](person.department, teaches, learns);
  }

  await prisma.user.createMany({
    data: planned.map((person) => ({
      id: person.id,
      name: person.name,
      email: person.email,
      password: passwordHash,
      department: person.department,
      semester: person.semester,
      rollNumber: person.rollNumber,
      bio: person.bio,
      role: 'STUDENT' as const,
    })),
  });

  await prisma.offeredSkill.createMany({
    data: planned.flatMap((person) =>
      person.offered.map((item) => ({
        userId: person.id,
        skillId: skillIdByName.get(item.skillName)!,
        proficiency: item.proficiency,
        description: item.description,
      }))
    ),
  });

  await prisma.wantedSkill.createMany({
    data: planned.flatMap((person) =>
      person.wanted.map((item) => ({
        userId: person.id,
        skillId: skillIdByName.get(item.skillName)!,
        priority: item.priority,
        notes: item.notes,
      }))
    ),
  });

  const animeCount = ANIME_NAMES.length;
  console.log(`\n👥 Seeded ${planned.length} students (${animeCount} anime names, ${ENGLISH_NAMES.length} English names)`);
  console.log(`   ${planned.reduce((sum, person) => sum + person.offered.length, 0)} offered skills, ${planned.reduce((sum, person) => sum + person.wanted.length, 0)} learning goals`);
  const perDomain = new Map<string, number>();
  for (const person of planned) perDomain.set(person.domainName, (perDomain.get(person.domainName) ?? 0) + 1);
  console.log(`   exchange domains: ${[...perDomain.entries()].map(([name, count]) => `${name} (${count})`).join(', ')}`);

  // ---------------------------------------------------------------- admin
  const adminName = process.env.ADMIN_NAME?.trim() || 'College Administrator';
  const adminEmail = (process.env.ADMIN_EMAIL?.trim() || `admin@${EMAIL_DOMAIN}`).toLowerCase();
  const adminPassword = process.env.ADMIN_PASSWORD || 'Admin@SkillSwap2026';
  const adminRollNumber = (process.env.ADMIN_ROLL_NUMBER?.trim() || 'ADMIN-001').toUpperCase();

  if (adminPassword.length < 12) throw new Error('ADMIN_PASSWORD must be at least 12 characters long');

  const admin = await prisma.user.create({
    data: {
      name: adminName,
      email: adminEmail,
      password: await bcrypt.hash(adminPassword, 12),
      department: 'College Administration',
      semester: 1,
      rollNumber: adminRollNumber,
      role: 'ADMIN',
      // Left unset on purpose so the first /admin visit runs the onboarding form.
      adminOnboardedAt: null,
    },
    select: { id: true, email: true },
  });

  console.log(`\n🛡️  Seeded administrator ${admin.email} (${admin.id})`);
  console.log(`   Password: ${adminPassword}`);
  console.log('   First /admin visit will ask for name, designation, office, phone and bio.');

  // ------------------------------------------------------------ summary
  const [studentTotal, skillTotal, offeredTotal, wantedTotal] = await Promise.all([
    prisma.user.count({ where: { role: 'STUDENT' } }),
    prisma.skill.count(),
    prisma.offeredSkill.count(),
    prisma.wantedSkill.count(),
  ]);

  console.log('\n📊 Final state');
  console.log(`   students: ${studentTotal}`);
  console.log(`   skills:   ${skillTotal}`);
  console.log(`   offered:  ${offeredTotal}`);
  console.log(`   wanted:   ${wantedTotal}`);
  console.log(`   student login: any seeded email / ${STUDENT_PASSWORD}`);
  console.log('\n🎉 Seed complete.');
}

main()
  .catch((error) => {
    console.error('\n❌ Seeding failed:', error instanceof Error ? error.message : error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
