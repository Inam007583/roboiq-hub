// End-of-term survey (Creative IQ, Spring Term 2027). Shared by the parent
// page and the submit API so the options are validated server-side.
export const SURVEY_TITLE = "Help Shape Your Child's Creative IQ Journey!"

export const SURVEY_INTRO = [
  "We're preparing for an exciting Spring Term 2027, with new learning experiences, exciting challenges and our annual Robotics and Coding Competition.",
  "We'd love your feedback to help us plan the upcoming term.",
]

export const SURVEY_QUESTIONS: { question: string; options: string[]; note?: string }[] = [
  {
    question: 'Would your child be interested in participating in our Robotics Competition on 27th February 2027? (Open to ages 5+)',
    options: [
      'Yes, definitely!',
      "Possibly – we'd love to know more.",
      'Unsure at this stage.',
      'No, not at the moment.',
    ],
  },
  {
    question: "How do you feel about your child's Creative IQ experience so far?",
    options: [
      'Enjoying the course and progressing well.',
      'Enjoying the course but ready for new challenges.',
      'Would like to explore something different.',
      'Would welcome a discussion with the team.',
    ],
  },
  {
    question: 'Which learning experience would you prefer for your child next term?',
    options: [
      'Continue with the current Robotics and Coding curriculum.',
      'Continue with Robotics only.',
      'Switch to Video Game Design (ages 7+, no Robotics).',
      "Unsure – we'd love to know more.",
    ],
    note: 'Both courses, if offered, would run during the existing club day and time.',
  },
]
