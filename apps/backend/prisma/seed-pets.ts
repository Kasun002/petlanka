import type { PrismaClient } from '../generated/prisma/client';

// Made-up test clients. Log in by OTP with the email; the code is printed in the backend log.
const OWNERS = [
  {
    email: 'kasun.test@example.com',
    fullName: 'Kasun Perera',
    province: 'Western',
    district: 'Colombo',
    city: 'Dehiwala',
  },
  {
    email: 'amali.test@example.com',
    fullName: 'Amali Silva',
    province: 'Central',
    district: 'Kandy',
    city: 'Kandy',
  },
  {
    email: 'ruwan.test@example.com',
    fullName: 'Ruwan Bandara',
    province: 'Southern',
    district: 'Galle',
    city: 'Galle',
  },
  // has no pets: for the empty state
  {
    email: 'nimal.test@example.com',
    fullName: 'Nimal Fernando',
    province: 'Western',
    district: 'Gampaha',
    city: 'Gampaha',
  },
];

// [owner index, name, species, breed, sex, sterilised, licence expiry in days from today or null]
const PETS = [
  [0, 'Simba', 'Cat', 'Domestic Shorthair', 'Female', true, 200],
  [0, 'Rocky', 'Dog', 'Sri Lankan Mix', 'Male', false, 21],
  [0, 'Milo', 'Dog', 'Labrador', 'Male', false, null],
  [0, 'Luna', 'Cat', 'Persian', 'Female', true, -40],
  [1, 'Tiger', 'Dog', 'Rottweiler', 'Male', false, 44],
  [1, 'Bella', 'Cat', 'Persian', 'Female', true, -120],
  [1, 'Buddy', 'Dog', 'Beagle', 'Male', true, 300],
  [1, 'Coco', 'Cat', 'Domestic Shorthair', 'Female', false, 90],
  [2, 'Max', 'Dog', 'Sri Lankan Mix', 'Male', false, -200],
  [2, 'Kitty', 'Cat', 'Domestic Shorthair', 'Female', true, 150],
  [2, 'Daisy', 'Dog', 'Poodle', 'Female', true, 12],
  [2, 'Pearl', 'Cat', 'Siamese', 'Female', false, null],
] as const;

const daysFromToday = (days: number): Date => {
  const today = new Date(new Date().toISOString().slice(0, 10));
  return new Date(today.getTime() + days * 24 * 60 * 60 * 1000);
};

/** Safe to rerun: rows are matched by email and fixed id, and existing rows are left as they are. */
export async function seedPets(prisma: PrismaClient): Promise<void> {
  const owners: { id: string; district: string; city: string }[] = [];
  for (const owner of OWNERS) {
    const { email, district, city } = owner;
    const user = await prisma.user.upsert({
      where: { email },
      update: {},
      create: { ...owner, streetAddress: '1 Test Road', isVerified: true },
    });
    owners.push({ id: user.id, district, city });
  }

  for (const [index, [owner, name, species, breed, sex, sterilised, expiresIn]] of PETS.entries()) {
    const number = String(index + 1).padStart(5, '0');
    const { id: ownerId, district, city } = owners[owner]!;
    const licence =
      expiresIn === null
        ? {}
        : {
            licenceNumber: `PL-TEST-${number}`,
            licenceType: 'ONE_YEAR' as const,
            licenceIssuedAt: daysFromToday(expiresIn - 365),
            licenceExpiresAt: daysFromToday(expiresIn),
          };
    await prisma.pet.upsert({
      where: { id: `seed-pet-${number}` },
      update: {},
      create: {
        id: `seed-pet-${number}`,
        ownerId,
        name,
        species,
        breed,
        sex,
        sterilised,
        dob: daysFromToday(-365 * (2 + (index % 5)) - index * 17),
        microchip: `LK90000000${number}`,
        district,
        city,
        ...licence,
      },
    });
  }
  console.log(`Seeded ${OWNERS.length} test clients and ${PETS.length} pets (existing rows kept)`);
}
