# Rock Tunnel B1F

- `layout.js`: floor plan and the passage reserved for Flash.
- `index.js`: people and pickups. The floor has no healing spot, only ordinary item pickups. The light choice comes from `lightOffer()` in `../../story/tunnel.js`.
- `scene.js`: reuses `tunnelScene()` from `../../scene/tunnel.js` with its own plan and dressing.
- `scene/steps.js`: steps between floors and painted floor numbers, also used on 1F.
