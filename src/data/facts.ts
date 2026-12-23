import type { SystemId } from "@/types/anatomy";
import { OS, type Source } from "@/features/dissection/content/structures";

/**
 * Short teaching facts behind the tutor and the quizzes, keyed by structure without its side.
 * They follow the OpenStax section listed for each structure in dissection/content/structures.ts.
 *
 * - `clue` fits exactly one structure in HUMANX, so it can be used as a question.
 * - `myth` is a wrong statement and `fix` corrects it (true-or-false questions).
 * - `likeness` is an analogy for beginners. The interface always says it is one.
 */
export interface Fact {
  clue: string;
  myth: string;
  fix: string;
  likeness?: string;
  /** Other accepted answers when the student types the name. */
  also?: string[];
}

export const FACTS: Record<string, Fact> = {
  skin: { clue: "Covers the outside of the body and helps control its temperature", myth: "The outer layer of the skin, the epidermis, is full of blood vessels.", fix: "The epidermis has no blood vessels. They lie in the dermis beneath it.", likeness: "Think of a raincoat that can also sweat to cool you down." },
  skull: { clue: "Encloses and protects the brain", myth: "Most of the bones of an adult skull move freely against each other.", fix: "Only the lower jaw moves freely. Sutures hold most of the others still.", likeness: "Think of a helmet with a face built into the front.", also: ["cranium"] },
  teeth: { clue: "Cut, tear and grind food before it is swallowed", myth: "Dentin is the hard outer surface of a tooth's crown.", fix: "Enamel covers the crown. Dentin lies beneath it.", also: ["tooth"] },
  vertebral_column: { clue: "A stack of 24 bones that surrounds the spinal cord and supports the head and trunk", myth: "The lower back (lumbar spine) has seven vertebrae.", fix: "There are five lumbar vertebrae. The neck has seven.", likeness: "Think of a stack of cotton reels with a cable running through the middle.", also: ["spine", "backbone", "spinal column", "vertebrae"] },
  rib_cage: { clue: "Surrounds the heart and lungs, and moves with each breath", myth: "All twelve pairs of ribs are attached to the sternum.", fix: "The floating ribs, pairs 11 and 12, do not attach to the sternum.", likeness: "Think of a basket that can widen a little.", also: ["ribs", "ribcage", "thoracic cage"] },
  pelvis: { clue: "A ring of bone that links the spine to the legs", myth: "The pelvis is one single bone.", fix: "It is formed by the two hip bones, the sacrum and the coccyx.", also: ["pelvic bones", "hip bones"] },
  clavicle: { clue: "Holds the shoulder away from the chest like a strut", myth: "The clavicle joins directly onto the humerus.", fix: "Its ends meet the sternum and the scapula.", also: ["collarbone", "collar bone"] },
  scapula: { clue: "A flat triangular bone that carries the socket of the shoulder joint", myth: "The scapula lies on the front of the rib cage.", fix: "It lies on the back of the rib cage.", also: ["shoulder blade"] },
  humerus: { clue: "The single bone of the upper arm", myth: "The upper arm contains two bones.", fix: "The upper arm has one bone, the humerus. The forearm has two.", also: ["upper arm bone"] },
  forearm_bones: { clue: "Two parallel bones between the elbow and the wrist", myth: "The ulna is on the thumb side of the forearm.", fix: "The radius is on the thumb side. The ulna is on the little-finger side.", also: ["radius and ulna", "ulna and radius", "radius", "ulna", "forearm"] },
  hand_bones: { clue: "A set of 27 small bones that allow fine grip", myth: "The base of the hand contains five carpal bones.", fix: "There are eight carpal bones, and five metacarpals in the palm.", also: ["hand", "hands", "hand bones"] },
  femur: { clue: "The longest and strongest bone in the body", myth: "The femur meets the tibia at the hip.", fix: "It meets the pelvis at the hip, and the tibia at the knee.", also: ["thigh bone", "thighbone"] },
  patella: { clue: "Sits inside the tendon in front of the knee", myth: "The patella is a part of the femur.", fix: "It is a separate sesamoid bone inside the quadriceps tendon.", also: ["kneecap", "knee cap"] },
  tibia_fibula: { clue: "Two bones between the knee and the ankle", myth: "The slender fibula carries most of the body's weight.", fix: "The tibia carries the weight. The fibula lies beside it.", also: ["tibia and fibula", "fibula and tibia", "tibia", "fibula", "shin bone"] },
  foot_bones: { clue: "Forms the arches that absorb shock when you walk", myth: "Each foot has only five toe bones in total.", fix: "Each foot has 14 toe bones (phalanges).", also: ["foot", "feet", "foot bones"] },
  biceps_brachii: { clue: "Bends the elbow and turns the palm up", myth: "The biceps straightens the elbow by pushing the forearm away.", fix: "Muscles can only pull. The biceps bends the elbow, and the triceps straightens it.", likeness: "Think of a rope that can pull a lever but never push it.", also: ["biceps", "bicep"] },
  quadriceps: { clue: "Straightens the knee", myth: "The quadriceps is one single muscle.", fix: "It is a group of four muscles that share a tendon.", likeness: "Think of four ropes tied to the same hook.", also: ["quads", "quad"] },
  brain: { clue: "Processes what you sense and controls voluntary movement", myth: "The right side of the brain mainly controls the right side of the body.", fix: "Most motor fibres cross over, so each side mainly controls the opposite side.", likeness: "Think of a control room that reads messages and sends out instructions." },
  spinal_cord: { clue: "Carries signals between the brain and the rest of the body, inside the spine", myth: "In adults the spinal cord reaches all the way down to the coccyx.", fix: "It ends at about the first or second lumbar vertebra.", likeness: "Think of a thick cable running through a protective pipe." },
  thyroid: { clue: "Makes the hormones that set how fast the body uses energy", myth: "The thyroid lies behind the trachea.", fix: "It lies in front of the trachea, just below the larynx.", likeness: "Think of a thermostat setting the pace.", also: ["thyroid"] },
  trachea: { clue: "Carries air from the voice box towards the lungs", myth: "The trachea lies behind the esophagus.", fix: "It lies in front of the esophagus.", likeness: "Think of a hose held open by stiff rings.", also: ["windpipe", "wind pipe"] },
  lung: { clue: "Exchange oxygen and carbon dioxide between air and blood", myth: "Both lungs have three lobes.", fix: "The right lung has three lobes and the left has two.", likeness: "Think of two sponges with an enormous number of tiny air pockets.", also: ["lung"] },
  heart: { clue: "Pumps blood to the lungs and around the whole body", myth: "The right ventricle pumps blood into the aorta.", fix: "The left ventricle pumps into the aorta. The right ventricle pumps to the lungs.", likeness: "Think of two pumps working side by side in one case." },
  aorta: { clue: "The largest artery, carrying blood away from the left ventricle", myth: "The aorta brings blood back to the heart.", fix: "It carries blood away from the heart. Veins bring blood back.", likeness: "Think of the main pipe that all the smaller pipes branch from." },
  esophagus: { clue: "Carries swallowed food from the throat to the stomach", myth: "Food only reaches the stomach because gravity pulls it down.", fix: "Waves of muscle contraction (peristalsis) push it along.", likeness: "Think of squeezing toothpaste along a tube.", also: ["oesophagus", "gullet", "food pipe"] },
  liver: { clue: "The largest gland in the body, which makes bile", myth: "Most of the liver lies on the left side of the abdomen.", fix: "It lies mainly in the right upper part of the abdomen, under the diaphragm.", likeness: "Think of a processing plant that handles what the gut has absorbed." },
  stomach: { clue: "Stores food, churns it with acid and starts digesting protein", myth: "Most nutrients are absorbed in the stomach.", fix: "Most are absorbed in the small intestine.", likeness: "Think of a stretchy mixing bag." },
  pancreas: { clue: "Sits behind the stomach and makes digestive enzymes as well as insulin", myth: "The pancreas makes hormones but plays no part in digestion.", fix: "It also releases digestive enzymes into the duodenum." },
  small_intestine: { clue: "Absorbs most of the nutrients from food", myth: "The small intestine is called small because it is shorter than the large intestine.", fix: "“Small” describes its width. It is much longer than the large intestine.", likeness: "Think of a long towel with a looped surface, soaking up as much as it can.", also: ["small bowel", "small intestines"] },
  large_intestine: { clue: "Absorbs water and forms faeces", myth: "The large intestine is where most nutrients are absorbed.", fix: "The small intestine absorbs most nutrients. The large intestine absorbs water and forms faeces.", also: ["colon", "large bowel", "large intestines"] },
  spleen: { clue: "The largest lymphatic organ, which filters the blood", myth: "The spleen lies on the right side of the abdomen.", fix: "It lies on the left, beside the stomach." },
  kidney: { clue: "Filter the blood to make urine", myth: "The left kidney usually sits lower than the right.", fix: "The right one usually sits slightly lower, because the liver lies above it.", likeness: "Think of a filter that first takes almost everything out, then puts the useful parts back.", also: ["kidney"] },
  urinary_bladder: { clue: "Stores urine until it is released", myth: "The bladder makes urine.", fix: "The kidneys make urine. The bladder only stores it.", likeness: "Think of a balloon that fills slowly and empties when you decide.", also: ["bladder"] },
  uterus: { clue: "A muscular organ that nourishes and supports a growing embryo", myth: "The uterus releases the egg cell each month.", fix: "The ovaries release it. The uterus is where an embryo implants and grows.", also: ["womb"] },
  cervix: { clue: "The narrow lower end of the uterus, which opens into the vagina", myth: "The cervix is the upper part of the uterus.", fix: "It is the narrow lower part. The upper part is the fundus.", also: ["neck of the uterus", "uterine cervix"] },
  ovary: { clue: "Releases egg cells and makes estrogen and progesterone", myth: "Each ovary is directly connected to a uterine tube.", fix: "The tube opens close to the ovary, but the two are not directly connected.", also: ["ovaries"] },
  uterine_tube: { clue: "Carries the egg cell towards the uterus, and is where fertilisation usually happens", myth: "Fertilisation usually takes place in the vagina.", fix: "It often occurs in the ampulla of the uterine tube.", also: ["fallopian tube", "oviduct", "uterine tubes", "fallopian tubes"] },
  vagina: { clue: "A muscular canal about 10 cm long between the cervix and the outside of the body", myth: "A healthy vagina needs to be washed out regularly.", fix: "It is self-cleansing. Douching can disturb its normal bacteria and raise the risk of infection." },
  uterine_ligaments: { clue: "Bands and folds that hold the uterus and ovaries in position", myth: "The broad ligament is a muscle.", fix: "It is a fold of peritoneum.", also: ["uterine ligaments", "broad ligament", "ligaments of the uterus"] },
  breast: { clue: "Can produce milk, which leaves through ducts that open at the nipple", myth: "Larger breasts produce more milk.", fix: "Fat sets the size of the breast. It does not affect how much milk is made.", also: ["breasts", "mammary gland", "mammary glands"] },
  testis: { clue: "Makes sperm and testosterone", myth: "Sperm are made best at normal core body temperature.", fix: "Sperm production works better at 2 to 4 °C below it, which is why the testes lie in the scrotum.", also: ["testes", "testicle", "testicles"] },
  epididymis: { clue: "A tightly coiled tube where sperm mature and gain the ability to move", myth: "Sperm can already swim when they leave the testis.", fix: "They cannot move by themselves yet. They mature in the epididymis.", also: ["epididymides"] },
  prostate: { clue: "A walnut-sized gland around the first part of the urethra, below the bladder", myth: "The prostate makes sperm.", fix: "The testes make sperm. The prostate adds fluid to semen.", also: ["prostate"] },
  seminal_vesicle: { clue: "Adds the fructose-rich fluid that makes up most of semen", myth: "Seminal vesicles store sperm.", fix: "They are glands that add fluid to semen. Sperm mature in the epididymis.", also: ["seminal vesicles", "seminal gland", "seminal glands"] },
  penis: { clue: "Contains three columns of erectile tissue and carries urine and semen out of the body", myth: "The penis contains a bone.", fix: "The human penis has no bone. Its columns of erectile tissue fill with blood." },
};

const os = (title: string, slug: string): Source => ({ title: `OpenStax A&P 2e, ${title}`, url: `https://openstax.org/books/anatomy-and-physiology-2e/pages/${slug}` });

/** How two systems or organs work together. Each was written from the section named in `sources`. */
export interface Link {
  id: string;
  title: string;
  systems: [SystemId, SystemId];
  organs: string[];
  /** Words that point at this link when the question names only one side of it. */
  words?: RegExp;
  simple: string;
  steps: string[];
  mechanism: string[];
  sources: Source[];
}

export const LINKS: Link[] = [
  {
    id: "heart-lungs",
    title: "How the heart and lungs work together",
    systems: ["cardiovascular", "respiratory"],
    organs: ["heart", "lung", "aorta", "trachea"],
    simple: "The lungs put oxygen into the blood, and the heart moves that blood around. Neither is useful without the other.",
    steps: [
      "Blood that has given up its oxygen returns to the right side of the heart.",
      "The right ventricle pumps it to the lungs, where it picks up oxygen and gives up carbon dioxide.",
      "It returns to the left side of the heart.",
      "The left ventricle pumps it through the aorta to the rest of the body.",
    ],
    mechanism: [
      "The two circuits are in series: right ventricle → pulmonary arteries → alveolar capillaries → pulmonary veins → left atrium.",
      "Oxygen and carbon dioxide cross the alveolar wall by diffusion, each down its own partial-pressure gradient.",
      "The pulmonary circuit runs at a much lower pressure than the systemic circuit.",
    ],
    sources: [OS.vessels, os("22.4 Gas Exchange", "22-4-gas-exchange")],
  },
  {
    id: "kidneys-pressure",
    title: "How the kidneys help control blood pressure",
    systems: ["urinary", "cardiovascular"],
    organs: ["kidney", "heart", "aorta"],
    words: /blood pressure|renin|angiotensin|fluid balance/i,
    simple: "The kidneys decide how much water and salt stay in the blood. More fluid in the blood vessels means more pressure.",
    steps: [
      "When blood pressure falls, the kidneys release an enzyme called renin.",
      "Renin starts a chain that makes the hormone angiotensin II, which narrows the blood vessels.",
      "Salt, and water with it, is kept in the blood instead of leaving in the urine.",
      "Both effects raise blood pressure.",
    ],
    mechanism: [
      "Juxtaglomerular cells secrete renin when blood pressure falls.",
      "Angiotensin II raises pressure quickly by widespread vasoconstriction.",
      "Aldosterone increases the reabsorption of Na⁺ by the kidneys, which helps maintain pressure over a longer time.",
      "ADH makes the kidneys reabsorb more water, so less fluid is lost in the urine.",
    ],
    sources: [os("25.10 The Urinary System and Homeostasis", "25-10-the-urinary-system-and-homeostasis"), os("20.4 Homeostatic Regulation of the Vascular System", "20-4-homeostatic-regulation-of-the-vascular-system")],
  },
  {
    id: "nerve-muscle",
    title: "How nerves make muscles move",
    systems: ["nervous", "muscular"],
    organs: ["brain", "spinal_cord", "biceps_brachii", "quadriceps"],
    simple: "A muscle waits for a message. A nerve delivers it, and the muscle pulls.",
    steps: [
      "The brain sends a signal down the spinal cord.",
      "A motor neuron carries it from the spinal cord to the muscle.",
      "The nerve ending releases a chemical messenger, acetylcholine.",
      "The muscle fibre responds by shortening. When the signals stop, it relaxes.",
    ],
    mechanism: [
      "Upper motor neurons descend in the corticospinal tract and synapse on lower motor neurons in the spinal cord.",
      "Acetylcholine released at the neuromuscular junction depolarises the muscle fibre.",
      "The sarcoplasmic reticulum releases Ca²⁺, which lets myosin bind actin, so the filaments slide past each other.",
      "Contraction usually stops when signalling from the motor neuron ends.",
    ],
    sources: [os("10.3 Muscle Fiber Contraction and Relaxation", "10-3-muscle-fiber-contraction-and-relaxation"), os("14.3 Motor Responses", "14-3-motor-responses")],
  },
  {
    id: "muscle-bone",
    title: "How muscles and bones create movement",
    systems: ["muscular", "skeletal"],
    organs: ["biceps_brachii", "quadriceps", "humerus", "forearm_bones", "femur", "patella", "tibia_fibula", "scapula"],
    simple: "Bones are levers, joints are hinges and muscles are the ropes that pull.",
    steps: ["A muscle crosses a joint and is attached to the bones on either side.", "When it contracts, it pulls on one of those bones.", "The bone turns around the joint.", "A muscle on the other side pulls it back."],
    mechanism: ["Bones act as levers and joints serve as fulcrums.", "The biceps brachii pulls on the radius to flex the elbow; the quadriceps pulls on the tibia, through the patella, to extend the knee."],
    sources: [os("6.1 The Functions of the Skeletal System", "6-1-the-functions-of-the-skeletal-system"), OS.armMuscles, OS.legMuscles],
  },
  {
    id: "gut-blood",
    title: "How nutrients get from the gut into the blood",
    systems: ["digestive", "cardiovascular"],
    organs: ["small_intestine", "liver", "heart"],
    simple: "The small intestine lets nutrients through its wall into tiny blood vessels. That blood visits the liver first.",
    steps: ["Food is broken down into small molecules.", "The small intestine absorbs most of them.", "Water-soluble nutrients enter the blood and travel to the liver.", "Most fats enter lymphatic vessels first and join the blood later."],
    mechanism: [
      "Water-soluble nutrients enter the capillaries of the villi and reach the liver through the hepatic portal vein.",
      "Chylomicrons are too big for blood capillaries, so they enter the lacteals and reach the circulation through the thoracic duct.",
    ],
    sources: [os("23.7 Chemical Digestion and Absorption: A Closer Look", "23-7-chemical-digestion-and-absorption-a-closer-look")],
  },
  {
    id: "kidney-bone",
    title: "How the kidneys affect bones and red blood cells",
    systems: ["urinary", "skeletal"],
    organs: ["kidney"],
    simple: "The kidneys also send messages. One tells bone marrow to make red blood cells, and another helps the body use calcium.",
    steps: ["The kidneys release a hormone (erythropoietin) that stimulates red blood cell production in bone marrow.", "They also finish activating vitamin D, which the gut needs to absorb calcium."],
    mechanism: ["The kidney produces about 85 percent of circulating erythropoietin (EPO).", "A hydroxylation step in the kidney turns calcidiol into calcitriol, the active form of vitamin D."],
    sources: [os("25.10 The Urinary System and Homeostasis", "25-10-the-urinary-system-and-homeostasis")],
  },
];

/** Section to read for a whole system. */
export const SYSTEM_SOURCE: Partial<Record<SystemId, Source>> = {
  skeletal: os("6.1 The Functions of the Skeletal System", "6-1-the-functions-of-the-skeletal-system"),
  muscular: os("10.2 Skeletal Muscle", "10-2-skeletal-muscle"),
  nervous: OS.cns,
  cardiovascular: OS.vessels,
  respiratory: OS.airways,
  digestive: os("23.1 Overview of the Digestive System", "23-1-overview-of-the-digestive-system"),
  urinary: os("25.10 The Urinary System and Homeostasis", "25-10-the-urinary-system-and-homeostasis"),
  endocrine: OS.thyroid,
  lymphatic: OS.lymph,
  integumentary: OS.skin,
  reproductive: OS.ovarian,
};
