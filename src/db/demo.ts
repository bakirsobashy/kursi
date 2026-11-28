/*
 * The fixed IDs and logins of the demo data that src/db/seed.ts inserts. They live apart from
 * the seed, which connects to the database, so the API docs can use them as examples: on a
 * seeded database, "Try it out" works with the values it is pre-filled with.
 *
 * The demo is a made-up drug company, Medvia Pharma, that runs scientific events for doctors
 * and pharmacists. The company, its products and every person here are invented.
 */

export const DEMO_PASSWORD = 'demo-password';

export const DEMO_EMAILS = {
  admin: 'admin@kursi.test',
  medvia: 'events@kursi.test',
  sara: 'sara@kursi.test',
} as const;

export const DEMO_IDS = {
  admin: '0199a3c2-0000-7000-8000-000000000001',
  medvia: '0199a3c2-0000-7000-8000-000000000002',
  sara: '0199a3c2-0000-7000-8000-000000000003',
  launch: '0199a3c2-0000-7000-8000-000000000101',
  masterclass: '0199a3c2-0000-7000-8000-000000000102',
  webinar: '0199a3c2-0000-7000-8000-000000000103',
  symposium: '0199a3c2-0000-7000-8000-000000000104',
  painEvening: '0199a3c2-0000-7000-8000-000000000105',
  inhaler: '0199a3c2-0000-7000-8000-000000000106',
  hypertension: '0199a3c2-0000-7000-8000-000000000107',
  dosing: '0199a3c2-0000-7000-8000-000000000108',
  saraAtLaunch: '0199a3c2-0000-7000-8000-000000000201',
  saraAtWebinar: '0199a3c2-0000-7000-8000-000000000202',
  saraAtPainEvening: '0199a3c2-0000-7000-8000-000000000203',
} as const;

/**
 * The doctors, pharmacists and nurses who fill the other seats. They can log in with the demo
 * password too, but nothing points at them: they are there so the events look booked.
 */
export const DEMO_ATTENDEES = [
  'Dr. Omar Hadi',
  'Zainab Ali',
  'Dr. Mustafa Jasim',
  'Huda Salman',
  'Dr. Ali Hassan',
  'Rusul Fadhil',
  'Noor Abbas',
  'Dr. Hassan Kadhim',
  'Maryam Saleh',
  'Dr. Ahmed Mahdi',
  'Fatima Jaafar',
  'Yousif Kareem',
  'Dr. Sajjad Hamid',
  'Ruqaya Hussein',
  'Karrar Majeed',
  'Dr. Zahraa Naji',
  'Haider Lateef',
  'Shahad Qasim',
  'Dr. Mohammed Abdullah',
  'Aya Sabah',
  'Murtadha Fakhri',
  'Dr. Tabarak Adnan',
  'Abbas Jawad',
  'Dalia Raad',
  'Dr. Hussein Talib',
  'Lina Faisal',
  'Muntadhar Shakir',
  'Dr. Ban Waleed',
  'Saif Najm',
  'Hiba Kamal',
  'Dr. Ammar Yaseen',
  'Rana Hamza',
  'Firas Ghazi',
  'Dr. Sura Imad',
  'Bilal Raheem',
  'Israa Sattar',
  'Dr. Taha Mohsin',
  'Nada Basim',
  'Ibrahim Khalil',
  'Dr. Duaa Haitham',
  'Qasim Wahab',
  'Mais Riyadh',
  'Dr. Laith Amer',
  'Raghad Muhannad',
  'Yasir Nabeel',
].map((name, index) => ({
  // 0199a3c2-0000-7000-8000-000000000301 and up.
  id: `0199a3c2-0000-7000-8000-${String(301 + index).padStart(12, '0')}`,
  name,
  email: `${name
    .replace(/^Dr\. /, '')
    .toLowerCase()
    .replace(/ /g, '.')}@kursi.test`,
}));
