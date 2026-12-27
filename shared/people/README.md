# Shared people

`people.js` loads one clothed body and makes any number of different people from it: skin, hair, hats, clothes. `pose()` takes the hips and where the hands and feet should be, and works out the joints. `moves` has ready-made poses (walk, run, aim, crouch, hands up, dive, fall). Used by `crosstown/` and `quickfire/`.

`people.bin` is made by `tools/make-people.py` and `tools/slim.mjs`. Body: MakeHuman base mesh, CC0.
