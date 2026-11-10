/* A stand-in for src/data/bio.js with obviously fake values.

   Component tests swap this in so they can prove a component READS the
   profile rather than carrying its own typed-in copy: if Hero still had the
   real LinkedIn URL hard-coded, it could never render the fake one below.

   Mirrors every export and field of the real file — keep the two in step. */

export const bio = {
  name: 'Test Person',
  school: 'Test University',
  degree: 'B.S. Testing, Fixtures concentration',
  minor: 'Assertions',
  gpa: '3.0 / 4.0',
  standing: 'Ranked somewhere in the class',
  graduation: 'June 2099',
  location: 'Testville, TS',
  seeking: 'Test internships',
  interests: 'Writing tests.',
  email: 'person@test.example',
  phone: '555-010-0199',
  linkedin: 'https://linkedin.example/in/test-person',
  github: 'https://github.example/test-person',
  site: 'https://test.example',
  resume: '/files/test-resume.pdf',
}

export const experience = [
  {
    role: 'Test Intern',
    org: 'Fixture Co',
    duration: '1 year',
    work: ['Wrote a fixture.'],
  },
]

export const notes = ['A test note.']
