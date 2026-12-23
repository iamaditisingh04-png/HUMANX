# HUMANX anatomy integration report

23 December 2026. Tested on a local production build. Nothing here has been pushed or deployed.

## Verdict: v1.0 is not complete yet

Both bodies work across HUMANX and no licence problem is known. Two things stand in the way:

1. **The vulva and the clitoris are missing as separate structures.** The brief requires them, and no usable source was found.
2. **Some features have not been tried under real conditions:** two people in a classroom, live AI answers, AR and frame rate.

No anatomist has reviewed either model.

## 1. Male model: Complete and verified

53 structures, 5.6 MB, 446,000 vertices, CC BY-SA 4.0. Fixed in this work: every left-side bone and muscle had been inside out.
The skin is an open surface with a seam down the middle, as in the source.

## 2. Female model: Implemented but requires further validation

54 structures, 6.2 MB, 497,000 vertices, CC BY 4.0. Organs and bones come from one woman (59 years old, 157 cm, 88 kg).
Four things are adapted from other people: the brain (scaled to 91 %), and the stomach, esophagus, biceps and quadriceps (male-derived).

## 3. Structure counts

| | Male | Female |
|---|---|---|
| Exported | 53 | 54 |
| Shared by both | 43 | 43 |
| Only in this body | 10: testes, epididymides, prostate, seminal vesicles, penis, thyroid, teeth | 11: uterus, cervix, vagina, ovaries, uterine tubes, ligaments, breasts, spinal cord |

Left and right count separately. `npm run build:manifest` measures the files and records for each structure its system, source, size, box
and dissection offset. Tests fail if a file and its manifest differ, or if two meshes share a name.

## 4. Reproductive anatomy

| Structure | Status |
|---|---|
| Uterus, cervix, ovaries, uterine tubes, vagina, supporting ligaments, breasts | Complete and verified. The uterus lies between bladder and rectum and tips forwards; the cervix enters the vagina; each tube ends near an ovary without joining it |
| Vulva, clitoris | **Blocked.** Visible only as part of the skin. Never listed as available |
| Testes, epididymides, prostate, seminal vesicles, penis | Complete and verified |
| Ductus deferens, scrotal layers, bulbourethral glands | Not in the source |

Checked against OpenStax Anatomy & Physiology 2e, sections [8.3](https://openstax.org/books/anatomy-and-physiology-2e/pages/8-3-the-pelvic-girdle-and-pelvis),
[27.1](https://openstax.org/books/anatomy-and-physiology-2e/pages/27-1-anatomy-and-physiology-of-the-testicular-reproductive-system) and
[27.2](https://openstax.org/books/anatomy-and-physiology-2e/pages/27-2-anatomy-and-physiology-of-the-ovarian-reproductive-system).

## 5. Joints and skin (female): Implemented but requires further validation

The CT was taken lying down, so limbs were turned at their joints. No bone was stretched or scaled. Measure again with
`npm run validate:models`.

| Joint | Smallest gap, left / right (mm) |
|---|---|
| Shoulder | 2.8 / 2.4 |
| Elbow | 0.3 / **46.6** |
| Wrist | 0.3 / 0.3 |
| Hip | 0.3 / 0.2 |
| Knee | 0.6 / 1.2 |
| Ankle | 0.2 / 0.2 |

- **Right elbow:** the CT did not capture it, so the bone ends are missing. It was left open rather than filled in. The app says so.
- **Skin:** the first version had 30 % of the hands and up to 20 % of the forearms outside the skin. Now the forearms are at about 1 %, and
  legs and feet at 2 % or less (at most 6 mm).
- **Hands:** 7 % (left) and 14 % (right) still show, by up to 16 mm at the fingertips. Each finger is one curled piece in the source and
  cannot be straightened without distorting it.
- **Chest:** the rib bones touch the lung surface (13–17 % of rib points). The two come from different segmentations. Costal cartilages are missing.
- **Male:** all joints are within 3.6 mm. The skin measurement needs a closed surface, so it could not be used on the male body.

## 6. Kidneys: Complete and verified

The non-commercial kidney model was never in HUMANX. The shipped kidneys lay on average 0.05–0.06 mm from the BodyParts3D 4.0 originals
(FJ3145, FJ3147; CC BY 4.0). The originals are now used directly, with the same ids.

## 7. Licences: Complete and verified

| Asset | Licence | Commercial use | Condition |
|---|---|---|---|
| Male model (Z-Anatomy, BodyParts3D) | CC BY-SA 4.0 | Yes | Credit; changed versions of the file keep the same licence |
| Female model (HuBMAP, BoneHub, BodyParts3D) | CC BY 4.0, all three | Yes | Credit, licence link, note of changes |

The female file contains no share-alike material, so the two licences do not mix. Full credits: `LICENSE.txt` beside each model,
[ASSETS.md](../ASSETS.md) and [FEMALE_MODEL_SOURCES.md](FEMALE_MODEL_SOURCES.md). This is not legal advice.

## 8. Worlds

| World | Status | What was checked |
|---|---|---|
| Body Explorer, Journey | Complete and verified | Selection, labels, links, tours, switching, both bodies |
| Living Human | Complete and verified | All five simulations on the female body, three on the male; every needed structure exists on both |
| Dissection Lab | Complete and verified | Guides on both bodies; exploded view and cross-section on the female |
| Pathology Lab | Complete and verified | Every condition has its main organ on both bodies (test); two opened in the browser. No reproductive conditions exist |
| Challenge Arena | Complete and verified | Every 3D question is rendered on each body it can be asked on |
| HUMANX Intelligence | Implemented but requires further validation | Context and demo answers. No AI key here, so no live answers |
| Immersive Mode | Implemented but requires further validation | Loading and focus on both bodies. Gestures and AR not tried with a camera |
| Faculty Studio | Implemented but requires further validation | A lesson can name its body (test). Not tried with an account |
| Classroom | Implemented but requires further validation | Database rules and shared state in Postgres. Not tried with two browsers. Needs migration 7 |

The remembered body, saved progress and XP are kept separately. Ten switches left the saved record unchanged.

## 9. Comparison: Complete and verified

`/compare`: both bodies at one scale, turned together by one camera, with six topics. Averages are kept apart from individual variation.

## 10. Performance

Measured in the desktop app's browser on a laptop with AMD Radeon graphics. Files came from the same computer, so a real network is slower.

| Measure | Result |
|---|---|
| Download, compressed | Male 4.7 MB, female 5.2 MB |
| Switching body | 0.9 to 1.7 s, with a loading indicator |
| Comparison ready | 1.1 s after opening the page |
| JavaScript memory | About 83 MB with one body, 143 MB with two. Graphics memory not measured |
| Frame rate | **Not measured.** The window was covered, and the browser slows hidden pages |

Only one body stays in memory outside the comparison; the other is freed.

## 11. Tests

- 184 of 184 automated tests pass. Type check clean. Production build passes.
- Failed download: tried by hiding the model file. HUMANX says so, shows placeholder shapes, and "Try again" loads the model without a page reload.
- Phone width (375 px): no sideways scrolling. Not tried on a real phone.
- The hand-tracking panel no longer covers the model credit, and its close button is free.

## 12. Remaining limitations

- Vulva, clitoris, thyroid and teeth are missing from the female model.
- The female body is one individual after menopause, not a standard. Its uterus and ovaries are small for that reason.
- The two bodies come from different sources and differ in style as well as anatomy.
- Simulations are simplified teaching aids drawn on the models, and are labelled so.
