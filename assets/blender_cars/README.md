# Palm City Drift — Editable Blender Master Cars

Every playable vehicle and the police interceptor now has a clean, standalone, organized **Blender 5.3.1 master `.blend` file** in this folder so you can edit paint, wheels, calipers, glass, wings, lights, or liveries anytime and re-export straight back into the game.

## Master Files

| Master `.blend` File | In-Game Vehicle | Export Target GLB |
|---|---|---|
| `car_redwing_master.blend` | **RED WING RS** (hero starter) | `public/models/car_redwing.glb` |
| `car_cyber_master.blend` | **CYBER WEDGE** (electric prototype) | `public/models/car_cyber.glb` |
| `car_gt3r_master.blend` | **APEX 992 GT3** (manthey #91 GT3 R) | `public/models/car_gt3r.glb` |
| `car_155ti_master.blend` | **MILANO 155 TI** (DTM #8 touring) | `public/models/car_155ti.glb` |
| `car_gtam_master.blend` | **GIULIA GTAM** (#87 track sedan) | `public/models/car_gtam.glb` |
| `police_cvpi_master.blend` | **Ford Crown Victoria Police Interceptor** | `public/models/police_cvpi.glb` |

## Consistent Collection Structure Inside Every `.blend`

- `01_BODY_PAINT` — Main body panels with clearcoat Principled BSDF materials (`Coat Weight = 1.0`)
- `02_GLASS` — Windshield, side windows & headlight glass (`Roughness = 0.04`)
- `03_WHEELS_TIRES` — Wheels, tires, rims, brake discs & calipers
- `04_AERO_TRIM` — Wings, spoilers, splitters, diffusers, bumpers, push-bars & grilles
- `05_LIGHTS_DETAILS` — Headlights, taillights, mirrors, badges & cockpit interior
- `06_STUDIO_RIG` — 3-point automotive key/fill/cyan/pink rim lights + showroom camera (press `F12` for an instant preview!)

## How to Customize & Re-Export to the Game

1. Open any `*_master.blend` file in **Blender 5.3+**.
2. Select parts from `01_BODY_PAINT`, `03_WHEELS_TIRES`, `04_AERO_TRIM`, or `02_GLASS` to change materials, colors, metallic/roughness, spoilers, or geometry.
   - To enable **live in-game paint / tint / rim customization** on any car, keep clean semantic material names such as `paint_red`, `rim_gold`, `caliper`, `glass_clear`, `emit_white`, `emit_red` (see `src/game3d/CarModel3D.js`).
3. **Hide or deselect `06_STUDIO_RIG`** before exporting!
4. `File → Export → glTF 2.0 (.glb)`:
   - Format: `glTF Binary (.glb)`
   - Include: `Selected Objects` (select collections `01`–`05` only)
   - Transform: `+Y Up` enabled
   - Materials: `Export` (JPEG quality `85–88` to stay fast on web & mobile)
   - Save over `public/models/<car_name>.glb`
5. Run `npm run build` (and copy `dist/` to `UPLOAD_TO_CRAZYGAMES/GAME_BUILD/` if publishing to CrazyGames).

## Attribution Note

- `police_cvpi_master.blend` derives from **Ford Crown Victoria Police Interceptor 2005** (BlendSwap #89245, **CC-BY 3.0**), re-finished with original Palm City PD black-and-white PBR materials (third-party Highway Patrol skin removed).
