// Approximate town centres, for "how far from home was this?" Good enough for a fraud signal.
export const TOWN_COORDS: Record<string, [number, number]> = {
  Nairobi: [-1.286, 36.817],
  Mombasa: [-4.043, 39.668],
  Kisumu: [-0.092, 34.768],
  Nakuru: [-0.303, 36.08],
  Eldoret: [0.514, 35.27],
  Thika: [-1.033, 37.069],
  Nyeri: [-0.42, 36.947],
  Machakos: [-1.517, 37.263],
  Kakamega: [0.282, 34.752],
  Meru: [0.047, 37.649],
  Malindi: [-3.217, 40.117],
  Naivasha: [-0.717, 36.433],
  Kitale: [1.016, 35.006],
  Kericho: [-0.368, 35.284],
  Embu: [-0.531, 37.45],
  Garissa: [-0.453, 39.646],
  Kisii: [-0.677, 34.78],
  Kiambu: [-1.171, 36.835],
  Kilifi: [-3.63, 39.85],
  Nanyuki: [0.006, 37.073],
  Karatina: [-0.483, 37.128],
};

export function km(a: string, b: string): number | null {
  const p = TOWN_COORDS[a];
  const q = TOWN_COORDS[b];
  if (!p || !q) return null;
  const R = 6371;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(q[0] - p[0]);
  const dLon = toRad(q[1] - p[1]);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(p[0])) * Math.cos(toRad(q[0])) * Math.sin(dLon / 2) ** 2;
  return Math.round(2 * R * Math.asin(Math.sqrt(h)));
}

export function distanceNote(home: string, where: string): string {
  if (home === where) return `in ${where}, the subscriber's home town`;
  const d = km(home, where);
  return d === null ? `in ${where} (home: ${home})` : `in ${where}, ${d} km from home (${home})`;
}
