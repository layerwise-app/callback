/**
 * Everything a new owner changes first lives here: the name, the colors, the
 * fonts, the limits, and which parts are switched on.
 */
export const config = {
  name: 'Callback',
  description:
    'A hiring app for small teams: a careers page people enjoy reading, 1 board for every candidate, and scorecards nobody can copy from each other.',

  /** Hex colors. Text pairs were checked for 4.5:1 contrast. */
  colors: {
    wall: '#ffffff',
    board: '#e8eeea',
    paper: '#faf7ef',
    ink: '#151613',
    pencil: '#555b54',
    line: '#c9d1ca',
    green: '#0e4632',
    red: '#bf2f1a'
  },

  /** Font files are imported in src/styles/design-system.css. */
  fonts: {
    poster: "'League Gothic', 'Arial Narrow', sans-serif",
    text: "'Atkinson Hyperlegible Next Variable', 'Helvetica Neue', Arial, sans-serif"
  },

  /** A new company starts with these. The owner changes them in Settings. */
  defaults: {
    answerDays: 7,
    keepMonths: 12,
    timezone: 'America/Chicago',
    workFrom: 9 * 60,
    workTo: 17 * 60
  },

  limits: {
    emailsPerDay: 100,
    resumeMegabytes: 10,
    questionsPerJob: 4,
    criteriaMin: 3,
    criteriaMax: 6,
    invitationDays: 7,
    /** From 1 address on the internet, counted with a scrambled key. */
    applicationsPerHour: 8,
    /** From 1 email address, across all jobs of a company. */
    applicationsPerEmailPerDay: 6,
    candidateActionsPerHour: 40,
    bulkMove: 60,
    boardRefreshSeconds: 10
  },

  /** Switch parts of the app off by setting them to false. */
  parts: {
    demo: true,
    numbers: true,
    firstLook: true,
    csvExport: true,
    layerwiseBadge: true,
    /** The sample company is made up, so search engines are asked to skip it. */
    sampleInSearch: false
  }
} as const;
