// Where the later campaign joins the first chapter's overworld. `yaw` faces away from the portal.
export const ANCHORS = {
  south: { at: [299, -140], yaw: Math.PI, label: 'Travel to Route 5', locked: 'The road south leads to Vermilion City. Bill, out on the cape, might know more about it.' },
  east: { at: [356, -233], yaw: -0.6, label: 'Travel to Route 9', locked: 'A thicket blocks the road east. Earn the Thunder Badge in Vermilion first.' },
  dig_w: { at: [10, -40], yaw: -Math.PI / 2, label: "Enter Diglett's Cave", locked: 'The tunnel is caved in from the other side.' },
  sea_n: { at: [-4, 194], yaw: Math.PI, label: 'Surf to Cinnabar Island', locked: 'The sea stretches south toward Cinnabar Island. You would need Surf to cross it.' },
  league: { at: [-104, 10], yaw: Math.PI / 2, label: 'Enter the Pokémon League gate', locked: 'Only trainers with all eight badges may pass.' },
  unknown: { at: [262, -222], yaw: 1.2, label: 'Enter Cerulean Cave', locked: 'A sign reads: "Danger! Only League Champions may enter."' },
  vir_gym: { at: [12, -6], yaw: -Math.PI / 2, label: 'Enter Viridian Gym', locked: "The Viridian Gym is locked. Nobody knows who its leader is.", gate: 'blaine' },
};
