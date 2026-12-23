// The four planetary gearsets of the ZF 8-speed. LOCKED lists the three shift elements closed in each gear (9 is reverse).
// MEMBER is the speed of each sun (S), carrier (C) and ring (R) relative to the output shaft, solved from the tooth
// counts: C2 is the input, C4 the output, and S1-S2, C1-R4, R2-S3 and R3-S4 are permanently joined.
// Brake A holds S1, brake B holds R1, clutch C joins the input to R3, D joins C3 to the output, and E joins R2 to R3.
export const LOCKED = { 1: 'ABC', 2: 'ABE', 3: 'BCE', 4: 'BDE', 5: 'BCD', 6: 'CDE', 7: 'ACD', 8: 'ADE', 9: 'ABD' };
export const MEMBER = {
  1: { S1: -0.0, C1: -0.0, R1: -0.0, S2: -0.0, C2: 5.0, R2: 7.8125, S3: 7.8125, C3: 6.08173, R3: 5.0, S4: 5.0, C4: 1.0, R4: 0.0 },
  2: { S1: 0.0, C1: 0.0, R1: -0.0, S2: 0.0, C2: 3.2, R2: 5.0, S3: 5.0, C3: 5.0, R3: 5.0, S4: 5.0, C4: 1.0, R4: -0.0 },
  3: {
    S1: 2.14286,
    C1: 0.71429,
    R1: 0.0,
    S2: 2.14286,
    C2: 2.14286,
    R2: 2.14286,
    S3: 2.14286,
    C3: 2.14286,
    R3: 2.14286,
    S4: 2.14286,
    C4: 1.0,
    R4: 0.71429,
  },
  4: { S1: 3.0, C1: 1.0, R1: -0.0, S2: 3.0, C2: 1.72, R2: 1.0, S3: 1.0, C3: 1.0, R3: 1.0, S4: 1.0, C4: 1.0, R4: 1.0 },
  5: {
    S1: 2.7646,
    C1: 0.92153,
    R1: -0.0,
    S2: 2.7646,
    C2: 1.31386,
    R2: 0.49782,
    S3: 0.49782,
    C3: 1.0,
    R3: 1.31386,
    S4: 1.31386,
    C4: 1.0,
    R4: 0.92153,
  },
  6: { S1: 1.0, C1: 1.0, R1: 1.0, S2: 1.0, C2: 1.0, R2: 1.0, S3: 1.0, C3: 1.0, R3: 1.0, S4: 1.0, C4: 1.0, R4: 1.0 },
  7: {
    S1: 0.0,
    C1: 1.04447,
    R1: 1.5667,
    S2: 0.0,
    C2: 0.82213,
    R2: 1.28458,
    S3: 1.28458,
    C3: 1.0,
    R3: 0.82213,
    S4: 0.82213,
    C4: 1.0,
    R4: 1.04447,
  },
  8: { S1: -0.0, C1: 1.0, R1: 1.5, S2: -0.0, C2: 0.64, R2: 1.0, S3: 1.0, C3: 1.0, R3: 1.0, S4: 1.0, C4: 1.0, R4: 1.0 },
  9: { S1: 0.0, C1: 0.0, R1: 0.0, S2: 0.0, C2: -3.456, R2: -5.4, S3: -5.4, C3: 1.0, R3: 5.0, S4: 5.0, C4: 1.0, R4: 0.0 },
};
export const TEETH = { 1: [48, 96], 2: [54, 96], 3: [60, 96], 4: [24, 96] };
export const MEMBERS = Object.keys(MEMBER[1]);
