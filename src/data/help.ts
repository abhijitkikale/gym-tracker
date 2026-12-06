export interface HelpTopic {
  title: string
  steps: string[]
}

/** Plain-language help for each page. Keys match the page ids used by the help button. */
export const HELP: Record<string, HelpTopic> = {
  today: {
    title: 'Today',
    steps: [
      'The ring shows calories eaten today. Tap a tile to log water, sleep, steps or mood.',
      'The week streak shows which days you trained and how many weeks in a row you hit your weekly target.',
      "Today's workout shows the type of day (Push, Pull, Legs...) and its exercises. Tap Start workout to begin it.",
      'Log a free workout lets you log any exercise without a plan. Start a walk tracks distance with GPS.',
      'Weight and food are logged further down the page.',
    ],
  },
  calendar: {
    title: 'Calendar',
    steps: [
      'Every day with a logged workout, food or other entry is marked.',
      'Tap a date to open it. You can log or review a workout for any day, including past days.',
    ],
  },
  gym: {
    title: 'Gym mode',
    steps: [
      'Start a day (Push, Pull, Legs...) from your plan. Every exercise is listed with its sets. Weight and reps are filled in from last time: if you did the same, just tick each set (or tap Tick all as shown). If you did more, change the numbers first, then tick.',
      'Today I am doing lets you switch to another day. Skip today hides an exercise, + Set and - Set change the number of sets, and Add another exercise today adds one that is not in the routine.',
      'You can also pick a muscle group and an exercise yourself below. Say exercise lets you speak the name.',
      'In the manual logger, enter weight and reps, then tap Add set. Tick Warm-up set, add an RPE (effort from 1 to 10) or a note if you want.',
      'Same as last time fills in your previous weight and reps. The plate calculator shows which plates to load on each side.',
      'How to do it opens the exercise guide with the muscle diagram, steps, tips and precautions.',
      'The rep counter counts reps for you out loud. Tap Start, then save the counted set.',
      'Finish workout (in a routine) shows your time, volume and new records.',
      'Save as routine turns the day into a routine you can repeat.',
    ],
  },
  health: {
    title: 'Health',
    steps: [
      'Log readings such as blood pressure, sugar and others, and see them against healthy ranges.',
      'Tap a reading to see its history and trend.',
    ],
  },
  more: {
    title: 'More',
    steps: [
      'Progress, Body sizes, Photos, Routines, Analytics, Profile, Exercise library, Settings and this guide all start here.',
      'Set-up guide runs the short question list again to suggest a plan.',
    ],
  },
  progress: {
    title: 'Progress',
    steps: ['See your lifts and body measurements over time.', 'Pick a muscle group to filter the exercises shown.'],
  },
  body: {
    title: 'Body sizes',
    steps: ['Log weight and body measurements (chest, waist, arms and more).', 'Each part keeps its own history and chart so you can see changes.'],
  },
  photos: {
    title: 'Photos',
    steps: ['Keep a private photo log to compare your progress. Photos stay on this phone.'],
  },
  routines: {
    title: 'Routines and programs',
    steps: [
      'At the top, name your plan and write your goal, for example Reach 80 kg. It is shown above your days in Gym mode.',
      'A routine is one training day (Push, Pull, Legs...): a list of exercises with sets and rep ranges.',
      'To create a plan: tap Create a plan, name it, choose how many weeks and how many days per week, pick the type of each day (Push, Pull, Legs, Cardio and so on), then add exercises to each day with the sets and the minimum and maximum reps. Tap Save plan on the last day.',
      'Add a single day creates one extra routine on its own.',
      'If an exercise is missing, use Can\'t find it? Add your own exercise.',
      'Tap How to create a routine on the Routines page for a full step-by-step page with an example.',
      'Or tap Add to my routines on a template and edit it.',
      'Start as a program lays a template over 8 weeks. Each time you finish the day it expects, the program moves on.',
      'Start a routine from here or from Today. Routines are also listed in Gym mode.',
    ],
  },
  analytics: {
    title: 'Analytics',
    steps: [
      'Lifetime totals and your latest records are at the top. Use 7D, 30D, 90D, 1Y or All to change the range.',
      'The charts show training volume and estimated one-rep max for any exercise.',
      'The muscle tracker shows how many sets each muscle got. Export sets as CSV saves your data as a spreadsheet.',
    ],
  },
  library: {
    title: 'Exercise library',
    steps: [
      'Search by name, or filter by muscle group and equipment.',
      'Tap an exercise to see the muscle diagram, steps, tips, precautions, your history and records.',
      'Use in workout opens gym mode with that exercise. You can also add your own exercise at the bottom.',
    ],
  },
  profile: {
    title: 'Profile',
    steps: [
      'Set the name or nickname shown on Today.',
      'Choose a dark or light theme and switch on reminders for training days or weekly weight.',
      'Reminders show when you open the app. A web app cannot send notifications while it is closed.',
    ],
  },
  settings: {
    title: 'Settings',
    steps: [
      'Choose your units, voice and walk options.',
      'Back up saves all your data to a file. Restore replaces everything with a backup file.',
      'Practice data adds sample entries you can delete later.',
      'Reset all data deletes everything on this phone and starts again. Back up first.',
    ],
  },
  about: { title: 'About and privacy', steps: ['Your data stays on this phone. There are no accounts and nothing is sent anywhere.'] },
  walk: {
    title: 'Walk tracker',
    steps: ['Tap start to track a walk or run with GPS. Pause and resume any time.', 'Keep the screen on while tracking for best accuracy.'],
  },
  guide: { title: 'User guide', steps: ['Every page is explained here. Tap a section to open it.'] },
}

export const GUIDE_ORDER = ['today', 'calendar', 'gym', 'routines', 'analytics', 'library', 'progress', 'body', 'photos', 'health', 'profile', 'settings', 'walk', 'about']

export const helpFor = (id: string): HelpTopic => HELP[id] ?? { title: 'Help', steps: ['Open More, then User guide, to read how every page works.'] }
