# Female anatomy model: source and licence investigation

Checked 23 December 2026. The first three sources below were downloaded that day with permission and are
used in `public/models/female/humanx-female.glb`. The fourth was not used.

## Suitable sources (commercial use allowed)

| Source | Licence | What was checked | Gives |
|---|---|---|---|
| [HRA 3D Reference Organ Set, united female v1.10](https://cdn.humanatlas.io/digital-objects/ref-organ/united-female/latest/assets/3d-vh-f-united.glb) (HuBMAP; Visible Human female), 374.5 MB | CC BY 4.0, from the [release metadata](https://cdn.humanatlas.io/digital-objects/ref-organ/united-female/latest/metadata.json) | The file's own mesh list: 956 meshes, 10.7 million vertices | Skin, breast, uterus, cervix, ovaries, uterine tubes, vagina, uterine and ovarian ligaments, heart, vessels, lungs, larynx, liver, pancreas, intestines, kidneys, bladder, spleen, brain, spinal cord, vertebrae, pelvis, lower limbs |
| [BoneHub Visible Human bones](https://huggingface.co/datasets/BoneHub/visible-human-3d-models), female, 143 STL files, 303.5 MB | CC BY 4.0, from the dataset card | File list and dataset card | Whole skeleton of the same woman, from CT |
| [BodyParts3D 4.0](https://dbarchive.biosciencedbc.jp/en/bodyparts3d/download.html), IS-A set, 142.7 MB | [CC BY 4.0](https://dbarchive.biosciencedbc.jp/en/bodyparts3d/lic.html) since 27 February 2025 | Licence page and parts list | Stomach, oesophagus, biceps, quadriceps, kidneys. Male-derived: only for shared structures, and labelled so |
| [Bony Pelvis and Pelvic Organs from MRI](https://sketchfab.com/3d-models/ad38f2971a054b4db2cd05e3efce9c59) (audreybyrd) | CC BY, from the Sketchfab listing | Description only; the geometry has not been seen | Vulva, from an MRI of a 25-year-old woman. A different person, so it needs careful fitting. Needs a Sketchfab sign-in |

CC BY asks for credit, a licence link and a note of the changes. It allows modification,
redistribution and commercial use, and has no share-alike condition.

## Known gaps and limits

- **Clitoris: no usable source found.** See the rejected models below.
- **Vulva:** not in the three main sources; one unverified candidate.
- **Thyroid:** not in the HRA set or the BodyParts3D parts lists. Z-Anatomy has one, but using it would put the
  whole female file under share-alike terms.
- **Teeth:** the HRA set has them, but they do not meet the jaws of this CT, so they were left out.
- The HRA bony pelvis has the ilium, sacrum and coccyx only; the BoneHub set is needed for a full pelvis.
- The Visible Human female was 59 years old, 157 cm and 88 kg, and has a sixth lumbar vertebra. She is one
  person, not a standard for all women, and this has to be said in the app.
- BoneHub reports incomplete elbows (a gap in the CT) and no costal cartilages.
- The HRA set also contains a full-term placenta, which must be left out of a non-pregnant body.

## Rejected

| Source | Reason |
|---|---|
| Sketchfab "Clitoris d'après Odile Fillod" and "Clitoris 3d" | Uploaded by others as CC BY, but the original files are published as [non-commercial](https://cyberweb.cite-sciences.fr/wiki/doku.php?id=projets%3Aclitoris) (CC BY-NC-SA) |
| Bioscope and noosfera clitoris models (Thingiverse) | Non-commercial |
| University of Dundee "Ligaments of the Female Pelvis" | Listed as CC BY, but its description says CC BY-NC-SA 4.0 |
| Z-Anatomy | Its female reproductive collections are empty |

## Kidneys in the male model: resolved

[Z-Anatomy's credits](https://github.com/Z-Anatomy/Models-of-human-anatomy) list "Kidney, by Lissie Cowley, CC BY-NC 4.0"
among models used as reference or adapted. HUMANX's two exported kidneys were compared with BodyParts3D 4.0
(FJ3145 and FJ3147, CC BY 4.0): their vertices lie on average 0.05 and 0.06 mm from the BodyParts3D ones. They were
BodyParts3D geometry, not the non-commercial model, and have been replaced with the BodyParts3D files themselves.

## Replacing or adding a model

1. Put the file in `public/models/`, add it to `MODELS` and `VARIANT_MODEL` in `src/lib/modelConfig.ts` and to
   `FILES` in `scripts/build-model-manifest.mjs`.
2. Run `npm run build:manifest`, then `npm test`. `tests/model-variants.test.ts` fails if a structure has no
   geometry, description, credit or exploded-view position; `tests/arena-model.test.ts` if a question cannot be seen.
3. Add its credit to `ASSETS.md` and a `LICENSE.txt` beside it.
