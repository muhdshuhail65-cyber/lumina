import type {
  AdaptiveRecommendation,
  AnalysisResult,
  DayScheduleConfig,
  ExamCountdown,
  Flashcard,
  FocusSessionRecord,
  GamificationState,
  LibraryItem,
  PodcastEpisode,
  QuizAttempt,
  QuizQuestion,
  SavedTutorSession,
  SmartNote,
  StudyTask,
  SubjectItem,
  UnlockedAchievement,
  UserSettings,
} from '../types/lumina';
import { addDaysToIso } from '../utils/studyEngine';

export const ASSETS = {
  avatar: '/src/assets/images/avatar_student_elena_1796108306082.jpg',
  heroPrism: '/src/assets/images/hero_dark_liquid_prism_1796189594753.jpg',
  studioOrb: '/src/assets/images/studio_dark_obsidian_orb_1796189595655.jpg',
  quantumCover: '/src/assets/images/cover_quantum_physics_1796108306826.jpg',
  neuroCover: '/src/assets/images/cover_neuroscience_1796108307915.jpg',
  mathCover: '/src/assets/images/cover_calculus_architecture_1796108307756.jpg',
};

export const INITIAL_WEEKLY_SCHEDULE: DayScheduleConfig[] = [
  {
    day: 'Mon',
    isStudyDay: true,
    targetHours: 3.5,
    sessions: [
      { id: 'ws-mon-1', period: 'Morning', startTime: '08:30', durationMinutes: 60, subject: 'Quantum Physics', label: 'Wavefunction derivations' },
      { id: 'ws-mon-2', period: 'Evening', startTime: '18:30', durationMinutes: 60, subject: 'Linear Algebra', label: 'Spectral problem set' },
    ],
  },
  {
    day: 'Tue',
    isStudyDay: true,
    targetHours: 3,
    sessions: [
      { id: 'ws-tue-1', period: 'Afternoon', startTime: '14:00', durationMinutes: 75, subject: 'Cognitive Neuroscience', label: 'LTP & synaptic plasticity' },
    ],
  },
  {
    day: 'Wed',
    isStudyDay: true,
    targetHours: 3,
    sessions: [
      { id: 'ws-wed-1', period: 'Morning', startTime: '09:00', durationMinutes: 60, subject: 'Quantum Physics', label: 'Uncertainty & Fourier spread' },
      { id: 'ws-wed-2', period: 'Afternoon', startTime: '16:00', durationMinutes: 45, subject: 'Linear Algebra', label: 'SVD active recall' },
    ],
  },
  {
    day: 'Thu',
    isStudyDay: true,
    targetHours: 3.5,
    sessions: [
      { id: 'ws-thu-1', period: 'Morning', startTime: '10:00', durationMinutes: 75, subject: 'Quantum Physics', label: 'Timed midterm simulation' },
    ],
  },
  {
    day: 'Fri',
    isStudyDay: true,
    targetHours: 2.5,
    sessions: [
      { id: 'ws-fri-1', period: 'Afternoon', startTime: '15:00', durationMinutes: 60, subject: 'Cognitive Neuroscience', label: 'Spaced flashcard sweep' },
    ],
  },
  {
    day: 'Sat',
    isStudyDay: true,
    targetHours: 4,
    sessions: [
      { id: 'ws-sat-1', period: 'Morning', startTime: '09:30', durationMinutes: 90, subject: 'Linear Algebra', label: 'Full proof synthesis' },
      { id: 'ws-sat-2', period: 'Evening', startTime: '17:30', durationMinutes: 45, subject: 'Quantum Physics', label: 'Podcast review & notes' },
    ],
  },
  {
    day: 'Sun',
    isStudyDay: false,
    targetHours: 1,
    sessions: [
      { id: 'ws-sun-1', period: 'Evening', startTime: '18:00', durationMinutes: 30, subject: 'Cognitive Neuroscience', label: 'Light weekly preview' },
    ],
  },
];

export const INITIAL_SETTINGS: UserSettings = {
  studentName: 'Elena Vance',
  academicLevel: 'Undergraduate Honours — Physics & Cognitive Science',
  defaultDifficulty: 'Intermediate',
  defaultLanguage: 'English',
  dailyStudyGoalMinutes: 180,
  dailyFlashcardGoal: 20,
  glassIntensity: 'Ultra',
  ambientLighting: 76,
  themeMode: 'dark',
  accentColor: 'electric-blue',
  animationIntensity: 'Fluid',
  interfaceDensity: 'Balanced',
  reducedMotion: false,
  timezone: 'UTC',
  clockFormat: '24h',
  wakeUpTime: '06:45',
  studyStartTime: '08:30',
  studyEndTime: '21:00',
  breakDurationMinutes: 5,
  focusSessionMinutes: 25,
  weeklyGoalHours: 20,
  weeklySchedule: INITIAL_WEEKLY_SCHEDULE,
  notifications: {
    studyReminders: true,
    examReminders: true,
    revisionReminders: true,
    dailyGoalReminders: true,
    weeklySummaries: true,
    leadMinutes: 15,
  },
  learningPreferences: {
    learningStyle: 'Visual & Spatial',
    preferredSessionMode: 'Pomodoro',
    autoFlashcardsFromNotes: true,
  },
};

export const INITIAL_SUBJECTS: SubjectItem[] = [
  {
    id: 'sub-quantum',
    name: 'Quantum Physics',
    icon: 'atom',
    color: '#2563EB',
    priority: 'High',
    weeklyGoalMinutes: 420,
    chapters: [
      { id: 'ch-q1', title: 'Wave-Particle Duality & De Broglie', targetDate: '2026-12-04', completed: true },
      { id: 'ch-q2', title: 'Time-Independent Schrödinger Equation', targetDate: '2026-12-06', completed: false },
      { id: 'ch-q3', title: 'Uncertainty & Fourier Wave Packets', targetDate: '2026-12-07', completed: false },
    ],
  },
  {
    id: 'sub-neuro',
    name: 'Cognitive Neuroscience',
    icon: 'brain',
    color: '#7C3AED',
    priority: 'Medium',
    weeklyGoalMinutes: 300,
    chapters: [
      { id: 'ch-n1', title: 'Hippocampal Long-Term Potentiation', targetDate: '2026-12-05', completed: true },
      { id: 'ch-n2', title: 'AMPA / NMDA Receptor Trafficking', targetDate: '2026-12-09', completed: false },
    ],
  },
  {
    id: 'sub-linalg',
    name: 'Linear Algebra',
    icon: 'sigma',
    color: '#0284C7',
    priority: 'High',
    weeklyGoalMinutes: 360,
    chapters: [
      { id: 'ch-l1', title: 'Spectral Theorem & Orthogonal Matrices', targetDate: '2026-12-10', completed: false },
      { id: 'ch-l2', title: 'Singular Value Decomposition Geometry', targetDate: '2026-12-14', completed: false },
    ],
  },
];

export const INITIAL_ADAPTIVE_RECOMMENDATIONS: AdaptiveRecommendation[] = [
  {
    id: 'rec-1',
    category: 'exam',
    title: 'Prioritize Quantum Mechanics Midterm II revision slot',
    reason: 'Your Quantum Physics exam is approaching first and Chapter 2 still has uncompleted targets.',
    proposedActionLabel: 'Schedule 45m Quantum Revision on Tue 17:00',
    status: 'pending',
    suggestedTask: {
      title: 'Quantum Schrödinger Equation Deep Drill',
      subject: 'Quantum Physics',
      day: 'Tue',
      timeSlot: '17:00',
      durationMinutes: 45,
      priority: 'High',
      kind: 'Revision',
    },
  },
  {
    id: 'rec-2',
    category: 'break',
    title: 'Insert recovery break after Thursday morning simulation',
    reason: 'Your Thursday 75-minute timed midterm sprint runs directly without a cognitive cooldown.',
    proposedActionLabel: 'Add 25m active recall cooldown block',
    status: 'pending',
    suggestedTask: {
      title: 'Post-Simulation Error Log & Light Review',
      subject: 'Quantum Physics',
      day: 'Thu',
      timeSlot: '11:30',
      durationMinutes: 25,
      priority: 'Medium',
      kind: 'Revision',
    },
  },
];

export const INITIAL_ANALYSIS: AnalysisResult = {
  id: 'ana-quantum-01',
  title: 'Wave-Particle Duality & Quantum Superposition',
  subject: 'Quantum Physics',
  mode: 'deep',
  createdAt: '2026-11-30',
  sourcePreview:
    'De Broglie wavelength, double-slit interference with single electrons, Heisenberg uncertainty principle, and the time-independent Schrödinger equation.',
  summary:
    'Matter and radiation exhibit both wave-like interference and particle-like discrete energy exchange depending on how a quantum system is measured. The wavefunction encodes probability amplitudes whose squared modulus yields detection probability.',
  simpleExplanation:
    'Think of an electron traveling through space like a ripple spreading across a quiet pond—it passes through both slits at once as a wave of possibilities. Only at the exact moment a detector asks "where are you?" does that ripple snap into a single sharp dot on the screen.',
  stepByStep: [
    'Light arrives in discrete energy packets called photons with energy proportional to frequency (E = hf).',
    'Louis de Broglie extended this duality to matter: every particle with momentum p carries an associated wavelength λ = h / p.',
    'In the double-slit experiment, even single electrons build an interference pattern over time because each electron’s probability amplitude traverses both paths.',
    'Attempting to measure which slit the electron enters destroys phase coherence and collapses the interference pattern into two classical bands.',
    'Because position and momentum are Fourier-conjugate wave properties, narrowing spatial spread Δx necessarily broadens momentum spread Δp.',
  ],
  keyConcepts: [
    {
      id: 'c1',
      label: 'Wavefunction (Ψ)',
      summary: 'Complex probability amplitude describing the quantum state of a particle.',
      importance: 'Core',
    },
    {
      id: 'c2',
      label: 'De Broglie Wavelength',
      summary: 'Matter wavelength inversely proportional to momentum.',
      importance: 'Core',
    },
    {
      id: 'c3',
      label: 'Superposition & Coherence',
      summary: 'Linear combination of states maintaining fixed relative phase.',
      importance: 'Core',
    },
    {
      id: 'c4',
      label: 'Heisenberg Uncertainty',
      summary: 'Fundamental lower bound on simultaneous position and momentum precision.',
      importance: 'Application',
    },
    {
      id: 'c5',
      label: 'Born Rule',
      summary: 'Probability density equals the squared magnitude of the wavefunction.',
      importance: 'Supporting',
    },
  ],
  definitions: [
    {
      term: 'Quantum Decoherence',
      definition:
        'Loss of phase coherence between quantum states caused by entanglement with the surrounding environment, suppressing interference.',
    },
    {
      term: 'Eigenstate',
      definition:
        'A quantum state with a definite, repeatable measurement value (eigenvalue) for a given observable operator.',
    },
    {
      term: 'Complementary Observables',
      definition:
        'Pairs of physical properties (such as position and momentum) whose operators do not commute.',
    },
  ],
  formulas: [
    {
      name: 'De Broglie Matter Wavelength',
      expression: 'λ = h / p = h / (mv)',
      meaning: 'Relates particle momentum p to its interference wavelength λ via Planck’s constant h.',
    },
    {
      name: 'Heisenberg Uncertainty Principle',
      expression: 'σ_x · σ_p ≥ ℏ / 2',
      meaning: 'Minimum product of standard deviations in position and momentum.',
    },
    {
      name: 'Born Probability Density',
      expression: 'P(x) = |Ψ(x, t)|²',
      meaning: 'Probability per unit length of detecting a particle at position x.',
    },
  ],
  revisionNotes: [
    'Remember: Uncertainty is an intrinsic wave property (Fourier limit), not merely clumsy measurement equipment.',
    'Constructive interference occurs when path difference ΔL = nλ; destructive occurs at (n + 1/2)λ.',
    'Always convert kinetic energy eV to Joules (1 eV = 1.602 × 10^-19 J) before computing de Broglie wavelength.',
  ],
  relationships: [
    { from: 'Wavefunction (Ψ)', to: 'Born Rule', relation: 'squared modulus yields' },
    { from: 'Wavefunction (Ψ)', to: 'Superposition & Coherence', relation: 'evolves linearly as' },
    { from: 'De Broglie Wavelength', to: 'Heisenberg Uncertainty', relation: 'Fourier spread enforces' },
    { from: 'Superposition & Coherence', to: 'Heisenberg Uncertainty', relation: 'measurement trades off' },
  ],
  chapterGuide: [
    {
      chapter: 'Part 1: Origins of Quantization',
      takeaway: 'Blackbody radiation and the photoelectric effect proved energy exchanges occur in discrete quanta.',
      keyPoints: [
        'Planck’s E = nhf resolved the ultraviolet catastrophe.',
        'Einstein’s stopping-potential curve showed kinetic energy depends on frequency, not intensity.',
      ],
    },
    {
      chapter: 'Part 2: Matter Waves & Interference',
      takeaway: 'Electrons diffract through crystals and double slits just like optical waves.',
      keyPoints: [
        'Davisson–Germer nickel diffraction confirmed λ = h / p.',
        'Single-particle buildup proves self-interference of individual probability amplitudes.',
      ],
    },
  ],
  practiceQuestions: [
    {
      question: 'Why does placing a which-path detector at one slit erase the electron interference fringes?',
      answer:
        'Entangling the electron with the detector introduces a random relative phase between the two paths (decoherence), destroying constructive and destructive interference.',
      difficulty: 'Medium',
    },
    {
      question: 'If an electron’s kinetic energy is quadrupled, what happens to its de Broglie wavelength?',
      answer:
        'Since p = √(2mK), quadrupling kinetic energy K doubles momentum p, which halves the de Broglie wavelength λ.',
      difficulty: 'Hard',
    },
  ],
  flashcards: [
    {
      front: 'What physical quantity does |Ψ(x)|² represent?',
      back: 'The probability density of finding the particle at position x upon measurement.',
    },
    {
      front: 'How does doubling a particle’s momentum affect its de Broglie wavelength?',
      back: 'It halves the wavelength, because λ = h / p.',
    },
  ],
  revisionGaps: [
    'Practice normalizing 1D infinite-well wavefunctions over [0, L].',
    'Review the distinction between phase velocity and group velocity of a wave packet.',
  ],
};

export const INITIAL_NOTES: SmartNote[] = [
  {
    id: 'note-1',
    title: 'Synaptic Plasticity & Long-Term Potentiation',
    subject: 'Cognitive Neuroscience',
    folder: 'Neurobiology',
    tags: ['Memory', 'NMDA', 'Hippocampus'],
    content:
      'Long-term potentiation (LTP) strengthens synaptic transmission following high-frequency stimulation in hippocampal CA1 circuits.\n\nKey Mechanism:\n1. Glutamate binds AMPA and NMDA receptors on the postsynaptic spine.\n2. Sufficient AMPA-driven depolarization expels the voltage-dependent Mg²⁺ block from NMDA channels.\n3. Ca²⁺ influx activates CaMKII, driving insertion of additional AMPA receptors into the postsynaptic membrane.',
    equations: ['ΔG_syn ∝ [Ca²⁺]_spine · Δt', 'V_m > -30 mV (Mg²⁺ unblock threshold)'],
    highlights: [
      'NMDA receptors act as molecular coincidence detectors requiring both presynaptic glutamate and postsynaptic depolarization.',
    ],
    aiSummary:
      'LTP underpins associative memory formation by coupling glutamate binding with postsynaptic depolarization via NMDA calcium signaling.',
    attachmentNames: ['CA1_Pathway_Diagram.png'],
    pinned: true,
    updatedAt: '2026-11-30T19:40:00Z',
  },
  {
    id: 'note-2',
    title: 'Eigenvalues, Diagonalization & Spectral Theorem',
    subject: 'Linear Algebra',
    folder: 'Applied Mathematics',
    tags: ['Matrices', 'Spectral', 'Exam Prep'],
    content:
      'A square matrix A has eigenvalue λ and eigenvector v ≠ 0 when Av = λv. Finding eigenvalues reduces to solving the characteristic polynomial det(A - λI) = 0.\n\nSpectral Theorem (Real Symmetric Matrices):\nEvery real symmetric matrix A = Aᵀ has strictly real eigenvalues and admits an orthogonal diagonalization A = QΛQᵀ where eigenvectors from distinct eigenspaces are orthogonal.',
    equations: ['Av = λv', 'det(A − λI) = 0', 'A = QΛQᵀ'],
    highlights: [
      'Symmetric matrices always diagonalize cleanly with orthogonal eigenvectors—critical for PCA and quantum observables.',
    ],
    attachmentNames: [],
    updatedAt: '2026-11-29T16:15:00Z',
  },
  {
    id: 'note-3',
    title: 'Schrödinger Wave Mechanics Summary',
    subject: 'Quantum Physics',
    folder: 'Quantum Mechanics',
    tags: ['Wavefunction', 'Operators', 'Midterm'],
    content:
      'The time-independent Schrödinger equation ĤΨ = EΨ identifies stationary energy eigenstates. In an infinite potential well of width L, boundary conditions Ψ(0) = Ψ(L) = 0 quantize allowed wavevectors to k_n = nπ / L.',
    equations: ['ĤΨ = EΨ', 'E_n = (n²π²ℏ²) / (2mL²)'],
    highlights: ['Zero-point energy E_1 > 0 arises directly from Heisenberg confinement.'],
    attachmentNames: ['Lecture_07_Transcript.txt'],
    updatedAt: '2026-11-28T21:05:00Z',
  },
];

export const INITIAL_FLASHCARDS: Flashcard[] = [
  {
    id: 'fc-1',
    subject: 'Quantum Physics',
    deck: 'Wave Mechanics',
    front: 'Why is the ground-state energy of a particle in a box non-zero?',
    back: 'Confining the particle to width L restricts Δx, so the Heisenberg uncertainty principle requires non-zero momentum spread and kinetic energy (E₁ = π²ℏ² / 2mL²).',
    difficultyLabel: 'Review',
    repetitions: 2,
    intervalDays: 6,
    easeFactor: 2.5,
    nextReviewDate: '2026-11-30',
  },
  {
    id: 'fc-2',
    subject: 'Cognitive Neuroscience',
    deck: 'Synaptic Memory',
    front: 'What ion removes the Mg²⁺ block from NMDA receptors during LTP?',
    back: 'No ion removes it directly—postsynaptic depolarization (via Na⁺ influx through AMPA receptors) electrostatically repels Mg²⁺ out of the NMDA pore.',
    difficultyLabel: 'Learning',
    repetitions: 1,
    intervalDays: 1,
    easeFactor: 2.4,
    nextReviewDate: '2026-11-30',
  },
  {
    id: 'fc-3',
    subject: 'Linear Algebra',
    deck: 'Spectral Theory',
    front: 'What guarantees that a real n×n matrix is orthogonally diagonalizable?',
    back: 'It must be symmetric (A = Aᵀ), per the Real Spectral Theorem.',
    difficultyLabel: 'Mastered',
    repetitions: 4,
    intervalDays: 16,
    easeFactor: 2.65,
    nextReviewDate: '2026-12-08',
  },
  {
    id: 'fc-4',
    subject: 'Quantum Physics',
    deck: 'Wave Mechanics',
    front: 'State the Born interpretation of the wavefunction Ψ(x, t).',
    back: '|Ψ(x, t)|² dx gives the probability of finding the particle in the interval [x, x + dx] at time t.',
    difficultyLabel: 'New',
    repetitions: 0,
    intervalDays: 0,
    easeFactor: 2.5,
    nextReviewDate: '2026-11-30',
  },
  {
    id: 'fc-5',
    subject: 'Cognitive Neuroscience',
    deck: 'Synaptic Memory',
    front: 'Which kinase is activated by Ca²⁺ influx to drive AMPA receptor insertion?',
    back: 'Ca²⁺/calmodulin-dependent protein kinase II (CaMKII).',
    difficultyLabel: 'New',
    repetitions: 0,
    intervalDays: 0,
    easeFactor: 2.5,
    nextReviewDate: '2026-11-30',
  },
];

export const INITIAL_QUIZ_QUESTIONS: QuizQuestion[] = [
  {
    id: 'qq-1',
    format: 'mcq',
    prompt: 'In the double-slit experiment with single electrons, what happens if a detector identifies which slit each electron traverses?',
    options: [
      'The interference fringes sharpen due to higher resolution',
      'The interference pattern disappears into two classical bands',
      'Electron wavelength doubles after passing the slit',
      'Electrons stop reaching the phosphor screen',
    ],
    correctAnswer: 'The interference pattern disappears into two classical bands',
    explanation:
      'Acquiring which-path information entangles the electron with the detector, collapsing phase coherence between paths and eliminating interference.',
  },
  {
    id: 'qq-2',
    format: 'true_false',
    prompt: 'Every real symmetric matrix has strictly real eigenvalues and orthogonal eigenvectors for distinct eigenvalues.',
    options: ['True', 'False'],
    correctAnswer: 'True',
    explanation:
      'The Real Spectral Theorem guarantees real eigenvalues and an orthonormal eigenbasis for any real symmetric matrix.',
  },
  {
    id: 'qq-3',
    format: 'fill_blank',
    prompt: 'During long-term potentiation, NMDA receptors act as molecular coincidence detectors because they require both glutamate binding and postsynaptic _____.',
    correctAnswer: 'depolarization',
    explanation:
      'Postsynaptic depolarization is required to expel the Mg²⁺ ion blocking the NMDA receptor pore.',
  },
  {
    id: 'qq-4',
    format: 'short_answer',
    prompt: 'Explain in one concise sentence why a particle confined to a 1D box cannot have zero energy.',
    correctAnswer: 'Confining position creates momentum uncertainty and nonzero kinetic energy',
    explanation:
      'By Heisenberg uncertainty (σ_x σ_p ≥ ℏ/2), finite spatial confinement forces nonzero momentum spread and minimum kinetic energy.',
  },
];

export const INITIAL_QUIZ_ATTEMPTS: QuizAttempt[] = [
  {
    id: 'qa-1',
    title: 'Quantum Interference & Operators',
    subject: 'Quantum Physics',
    difficulty: 'Intermediate',
    scorePercent: 72,
    correctCount: 5,
    totalCount: 7,
    durationSeconds: 310,
    completedAt: '2026-11-28',
    weakTopics: ['Group vs Phase Velocity', 'Commutator Algebra'],
    missedQuestions: [
      {
        prompt: 'What velocity determines the speed of energy transport for a localized matter wave packet?',
        userAnswer: 'Phase velocity v_p = ω/k',
        correctAnswer: 'Group velocity v_g = dω/dk',
        explanation: 'A dispersive de Broglie wave packet transports probability density and energy at its group velocity dω/dk.',
        topic: 'Group vs Phase Velocity',
      },
      {
        prompt: 'Evaluate the canonical commutator [x̂, p̂_x].',
        userAnswer: '0',
        correctAnswer: 'iℏ',
        explanation: 'Position and momentum operators do not commute: [x̂, p̂_x] = iℏ, underpinning Heisenberg uncertainty.',
        topic: 'Commutator Algebra',
      },
    ],
  },
  {
    id: 'qa-2',
    title: 'Hippocampal Plasticity Check',
    subject: 'Cognitive Neuroscience',
    difficulty: 'Intermediate',
    scorePercent: 92,
    correctCount: 11,
    totalCount: 12,
    durationSeconds: 420,
    completedAt: '2026-11-29',
    weakTopics: ['Late-phase gene transcription'],
    missedQuestions: [
      {
        prompt: 'Which transcription factor drives late-phase LTP protein synthesis?',
        userAnswer: 'AMPA',
        correctAnswer: 'CREB',
        explanation: 'PKA and MAPK phosphorylate CREB in the nucleus to initiate structural spine protein synthesis.',
        topic: 'Late-phase gene transcription',
      },
    ],
  },
];

export const INITIAL_TASKS: StudyTask[] = [
  {
    id: 'task-1',
    title: 'Derive 1D Harmonic Oscillator Ladder Operators',
    subject: 'Quantum Physics',
    day: 'Mon',
    timeSlot: '09:00',
    dueDate: '2026-11-30',
    durationMinutes: 50,
    priority: 'High',
    completed: false,
    kind: 'Study',
  },
  {
    id: 'task-2',
    title: 'Review 15 Synaptic Plasticity Flashcards',
    subject: 'Cognitive Neuroscience',
    day: 'Mon',
    timeSlot: '11:30',
    dueDate: '2026-11-30',
    durationMinutes: 25,
    priority: 'Medium',
    completed: true,
    kind: 'Revision',
  },
  {
    id: 'task-3',
    title: 'Orthogonal Diagonalization Problem Set 4',
    subject: 'Linear Algebra',
    day: 'Tue',
    timeSlot: '14:00',
    dueDate: '2026-12-01',
    durationMinutes: 60,
    priority: 'High',
    completed: false,
    kind: 'Assignment',
  },
  {
    id: 'task-4',
    title: 'Synthesize Seminar Readings into Podcast Review',
    subject: 'Cognitive Neuroscience',
    day: 'Wed',
    timeSlot: '16:30',
    dueDate: '2026-12-02',
    durationMinutes: 40,
    priority: 'Medium',
    completed: false,
    kind: 'Revision',
  },
  {
    id: 'task-5',
    title: 'Timed Midterm Practice Simulation',
    subject: 'Quantum Physics',
    day: 'Thu',
    timeSlot: '10:00',
    dueDate: '2026-12-03',
    durationMinutes: 75,
    priority: 'High',
    completed: false,
    kind: 'Revision',
  },
];

export const INITIAL_EXAMS: ExamCountdown[] = [
  {
    id: 'ex-1',
    subject: 'Quantum Physics',
    title: 'Quantum Mechanics Midterm II',
    examDate: '2026-12-08',
    priority: 'High',
    chapters: ['Wave-Particle Duality', 'Schrödinger Equation', 'Heisenberg Uncertainty'],
    revisionTargetHours: 12,
    readinessPercent: 78,
  },
  {
    id: 'ex-2',
    subject: 'Cognitive Neuroscience',
    title: 'Memory & Plasticity Colloquium',
    examDate: '2026-12-12',
    priority: 'Medium',
    chapters: ['Hippocampal LTP', 'NMDA / AMPA Dynamics'],
    revisionTargetHours: 8,
    readinessPercent: 86,
  },
  {
    id: 'ex-3',
    subject: 'Linear Algebra',
    title: 'Spectral Theory Final Exam',
    examDate: '2026-12-18',
    priority: 'High',
    chapters: ['Spectral Theorem', 'Orthogonal Diagonalization', 'SVD'],
    revisionTargetHours: 14,
    readinessPercent: 71,
  },
];

export const INITIAL_FOCUS_SESSIONS: FocusSessionRecord[] = [
  {
    id: 'fs-1',
    subject: 'Quantum Physics',
    taskLabel: 'Schrödinger Equation Problem Drill',
    minutes: 50,
    completedAt: '2026-11-29T18:00:00Z',
    soundscape: 'Soft Rain',
  },
  {
    id: 'fs-2',
    subject: 'Cognitive Neuroscience',
    taskLabel: 'LTP Cascade Diagramming',
    minutes: 25,
    completedAt: '2026-11-30T10:20:00Z',
    soundscape: 'Alpha Waves 10Hz',
  },
];

export const INITIAL_PODCASTS: PodcastEpisode[] = [
  {
    id: 'pod-1',
    title: 'Why Electrons Behave Like Ripples Until You Look',
    subject: 'Quantum Physics',
    durationLabel: '03:45',
    summary:
      'Alex and Maya unpack the double-slit experiment, de Broglie matter waves, and how decoherence bridges the quantum and classical worlds.',
    createdAt: '2026-11-30',
    script: [
      {
        speaker: 'Alex',
        timestamp: '00:00',
        text: 'Welcome back to LUMINA FOCUS! Today we are tackling a question that breaks classical intuition: how can a single electron pass through two slits at once?',
      },
      {
        speaker: 'Maya',
        timestamp: '00:18',
        text: 'The secret is that between emission and detection, the electron travels as a complex probability wave, not a tiny billiard ball. Its wavefunction spreads through both openings simultaneously.',
      },
      {
        speaker: 'Alex',
        timestamp: '00:42',
        text: 'And when those two wave paths overlap on the far side, they interfere—building bright stripes where crests align and dark gaps where they cancel.',
      },
      {
        speaker: 'Maya',
        timestamp: '01:05',
        text: 'Right! Yet the moment we place a detector at one slit to ask which path it took, entanglement scrambles the relative phase, and the interference vanishes instantly.',
      },
    ],
  },
  {
    id: 'pod-2',
    title: 'How Synapses Remember: The NMDA Coincidence Gate',
    subject: 'Cognitive Neuroscience',
    durationLabel: '03:10',
    summary:
      'An audio walkthrough of Long-Term Potentiation, magnesium gating, and how spaced repetition mirrors biological consolidation.',
    createdAt: '2026-11-29',
    script: [
      {
        speaker: 'Alex',
        timestamp: '00:00',
        text: 'We talk a lot about spaced repetition in LUMINA FOCUS, but what actually changes inside a neuron when a memory sticks?',
      },
      {
        speaker: 'Maya',
        timestamp: '00:16',
        text: 'Picture the NMDA receptor as a two-key vault. Key one is glutamate from the sending neuron; key two is strong depolarization that pops out a blocking magnesium ion.',
      },
    ],
  },
];

export const INITIAL_LIBRARY: LibraryItem[] = [
  {
    id: 'lib-1',
    title: 'Wave-Particle Duality & Quantum Foundations',
    subject: 'Quantum Physics',
    kind: 'PDF',
    pageCount: 28,
    addedAt: '2026-11-27',
    coverImage: ASSETS.quantumCover,
    excerpt: 'Planck quantization, photoelectric effect, de Broglie wavelength, and the double-slit formalism.',
    content:
      'Chapter 3: Wave-Particle Duality. In 1924, Louis de Broglie proposed that matter possesses wave properties with wavelength λ = h / p. When electrons of kinetic energy K pass through a crystal lattice or double slit, the resulting probability distribution P(x) = |Ψ₁(x) + Ψ₂(x)|² exhibits cross-term interference 2 Re(Ψ₁* Ψ₂). Observing the slit introduces environmental entanglement, eliminating the cross-term. Concurrently, Heisenberg uncertainty σ_x · σ_p ≥ ℏ / 2 emerges directly from Fourier analysis of localized wave packets.',
  },
  {
    id: 'lib-2',
    title: 'Cellular Mechanisms of Memory Consolidation',
    subject: 'Cognitive Neuroscience',
    kind: 'Study Guide',
    pageCount: 19,
    addedAt: '2026-11-28',
    coverImage: ASSETS.neuroCover,
    excerpt: 'AMPA/NMDA receptor dynamics, calcium-calmodulin signaling, and structural spine remodeling.',
    content:
      'Long-term potentiation (LTP) in hippocampal Schaffer collateral synapses requires coincident presynaptic glutamate release and postsynaptic depolarization. Depolarization relieves the voltage-dependent Mg²⁺ block of NMDA channels, admitting Ca²⁺ ions. Intracellular Ca²⁺ activates CaMKII, phosphorylating existing AMPA receptors and promoting trafficking of new GluA1-containing AMPA receptors to the postsynaptic density, increasing synaptic conductance for hours to weeks.',
  },
  {
    id: 'lib-3',
    title: 'Spectral Decomposition & Principal Axes',
    subject: 'Linear Algebra',
    kind: 'Transcript',
    pageCount: 14,
    addedAt: '2026-11-29',
    coverImage: ASSETS.mathCover,
    excerpt: 'Symmetric matrices, Rayleigh quotients, orthogonal diagonalization, and SVD geometry.',
    content:
      'Lecture 14 Transcript: Suppose A is an n×n real symmetric matrix (A = Aᵀ). If v₁ and v₂ are eigenvectors corresponding to distinct eigenvalues λ₁ ≠ λ₂, then (λ₁ - λ₂)(v₁ · v₂) = 0, forcing v₁ ⊥ v₂. Consequently, we can assemble an orthonormal matrix Q whose columns are unit eigenvectors such that A = QΛQᵀ. Geometrically, symmetric linear maps stretch space purely along perpendicular principal axes.',
  },
];

export const WEEKLY_PROGRESS_DATA = [
  { day: 'Mon', hours: 2.4, target: 3.0 },
  { day: 'Tue', hours: 3.2, target: 3.0 },
  { day: 'Wed', hours: 2.8, target: 3.0 },
  { day: 'Thu', hours: 3.6, target: 3.0 },
  { day: 'Fri', hours: 2.1, target: 3.0 },
  { day: 'Sat', hours: 3.9, target: 3.0 },
  { day: 'Sun', hours: 2.9, target: 3.0 },
];

export const INITIAL_XP = 195;

export const INITIAL_ACHIEVEMENTS: UnlockedAchievement[] = [
  { id: 'first_steps', unlockedAt: '2026-11-28' },
  { id: 'focus_starter', unlockedAt: '2026-11-29' },
  { id: 'consistent_learner', unlockedAt: '2026-11-30' },
];

export function buildInitialGamification(todayIso: string): GamificationState {
  const studyDates: string[] = [];
  for (let i = 13; i >= 1; i--) {
    studyDates.push(addDaysToIso(todayIso, -i));
  }
  return {
    xp: INITIAL_XP,
    currentStreak: 13,
    longestStreak: 13,
    studyDates,
    unlockedAchievements: INITIAL_ACHIEVEMENTS,
    awardedEventKeys: [
      'task:task-4',
      'focus:fs-1',
      'focus:fs-2',
      'quiz:qa-1',
      'quiz:qa-2',
    ],
    stats: {
      tasksCompleted: 1,
      focusSessionsCompleted: 2,
      totalFocusMinutes: 75,
      quizzesCompleted: 2,
      perfectQuizzes: 0,
      flashcardsReviewed: 3,
      dailyGoalsCompleted: 1,
      notesCreated: 3,
      analysesCompleted: 1,
    },
  };
}

export const INITIAL_TUTOR_SESSIONS: SavedTutorSession[] = [
  {
    id: 'tut-seed-1',
    title: 'Quantum Uncertainty Intuition',
    subject: 'Quantum Physics',
    gradeLevel: 'Undergraduate Honours',
    updatedAt: '2026-11-30T19:00:00Z',
    messages: [
      {
        id: 'ts-1',
        role: 'user',
        content: 'Why can we not measure exact position and momentum of an electron simultaneously?',
        timestamp: '19:00',
      },
      {
        id: 'ts-2',
        role: 'assistant',
        content:
          'Think of a wave packet made by adding many pure sine waves together.\n\n• A single pure wave has an exact wavelength (hence exact momentum p = h/λ), so it stretches evenly everywhere.\n• To localize that wave into a sharp pulse at position x, you must superpose many different wavelengths—creating a spread in momentum Δp.\n\nQuick check: if you squeeze Δx in half, what happens to the required range of wavelengths?',
        timestamp: '19:01',
      },
    ],
  },
];

