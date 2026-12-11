export const ALEX = "Alex R.";
export const SAM = "Sam K.";
export const JORDAN = "Jordan P.";

export const PEOPLE = [ALEX, SAM, JORDAN] as const;

export type PersonName = (typeof PEOPLE)[number];
export type HolderName = typeof ALEX | typeof SAM;

/** Open seeded checkouts: CD-07 Alex, HD-05 Sam, PT-04 Sam, LL-03 Jordan, ID-08 Sam. */
export const SEED_OPEN = ["CD-07", "HD-05", "PT-04", "LL-03", "ID-08"] as const;

/** Past due on the day the demo seed is applied: CD-07 (−3d), HD-05 (−2d). */
export const SEED_OVERDUE = ["CD-07", "HD-05"] as const;

/** Seeded tools that are not past due while their demo checkouts are unchanged. */
export const NOT_OVERDUE = ["PT-04", "LL-03", "ID-08", "HS-02", "AG-02", "CS-11", "IW-12", "OM-01"] as const;

export const OTHER_THAN: Record<PersonName, PersonName[]> = {
  [ALEX]: [SAM, JORDAN],
  [SAM]: [ALEX, JORDAN],
  [JORDAN]: [ALEX, SAM],
};
