// Where story characters stand, so scenery keeps clear of them.
const spots = {};
export function noteSpot(area, x, z) { if (Number.isFinite(x) && Number.isFinite(z)) (spots[area] ||= []).push([x, z]); }
export const spotsIn = (area) => spots[area] || [];
