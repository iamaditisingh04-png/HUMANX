import { openVariant } from "@/lib/openVariant";
import { baseId } from "../layers";

/**
 * Dissection notes for every structure in the model, keyed without the side ("femur").
 * Checked against OpenStax Anatomy & Physiology 2e (CC BY 4.0), section named in `source`.
 * Name, system, location, functions and related structures come from the shared organ data.
 */
export interface Source {
  title: string;
  url: string;
}
export interface StructureNotes {
  beginner: string;
  advanced: string;
  /** Where it sits relative to its neighbours: what a dissector would find around it. */
  relations: string;
  terms: { term: string; def: string }[];
  source: Source;
  /** Where the model simplifies or leaves something out. */
  modelNote?: string;
}

const os = (title: string, slug: string): Source => ({
  title: `OpenStax A&P 2e, ${title}`,
  url: `https://openstax.org/books/anatomy-and-physiology-2e/pages/${slug}`,
});

export const OS = {
  planes: os("1.6 Anatomical Terminology", "1-6-anatomical-terminology"),
  skin: os("5.1 Layers of the Skin", "5-1-layers-of-the-skin"),
  skull: os("7.2 The Skull", "7-2-the-skull"),
  spine: os("7.3 The Vertebral Column", "7-3-the-vertebral-column"),
  thorax: os("7.4 The Thoracic Cage", "7-4-the-thoracic-cage"),
  girdle: os("8.1 The Pectoral Girdle", "8-1-the-pectoral-girdle"),
  upperLimb: os("8.2 Bones of the Upper Limb", "8-2-bones-of-the-upper-limb"),
  pelvis: os("8.3 The Pelvic Girdle and Pelvis", "8-3-the-pelvic-girdle-and-pelvis"),
  lowerLimb: os("8.4 Bones of the Lower Limb", "8-4-bones-of-the-lower-limb"),
  armMuscles: os("11.5 Muscles of the Pectoral Girdle and Upper Limbs", "11-5-muscles-of-the-pectoral-girdle-and-upper-limbs"),
  legMuscles: os("11.6 Appendicular Muscles of the Pelvic Girdle and Lower Limbs", "11-6-appendicular-muscles-of-the-pelvic-girdle-and-lower-limbs"),
  cns: os("13.2 The Central Nervous System", "13-2-the-central-nervous-system"),
  thyroid: os("17.4 The Thyroid Gland", "17-4-the-thyroid-gland"),
  heart: os("19.1 Heart Anatomy", "19-1-heart-anatomy"),
  vessels: os("20.5 Circulatory Pathways", "20-5-circulatory-pathways"),
  lymph: os("21.1 Anatomy of the Lymphatic and Immune Systems", "21-1-anatomy-of-the-lymphatic-and-immune-systems"),
  airways: os("22.1 Organs and Structures of the Respiratory System", "22-1-organs-and-structures-of-the-respiratory-system"),
  lungs: os("22.2 The Lungs", "22-2-the-lungs"),
  mouth: os("23.3 The Mouth, Pharynx, and Esophagus", "23-3-the-mouth-pharynx-and-esophagus"),
  stomach: os("23.4 The Stomach", "23-4-the-stomach"),
  intestines: os("23.5 The Small and Large Intestines", "23-5-the-small-and-large-intestines"),
  accessory: os("23.6 Accessory Organs in Digestion", "23-6-accessory-organs-in-digestion-the-liver-pancreas-and-gallbladder"),
  bladder: os("25.2 Gross Anatomy of Urine Transport", "25-2-gross-anatomy-of-urine-transport"),
  kidney: os("25.3 Gross Anatomy of the Kidney", "25-3-gross-anatomy-of-the-kidney"),
  testicular: os("27.1 Anatomy and Physiology of the Testicular Reproductive System", "27-1-anatomy-and-physiology-of-the-testicular-reproductive-system"),
  ovarian: os("27.2 Anatomy and Physiology of the Ovarian Reproductive System", "27-2-anatomy-and-physiology-of-the-ovarian-reproductive-system"),
};

const NOTES: Record<string, StructureNotes> = {
  skin: {
    beginner: "Skin is the body's outer covering. It has two main layers: a thin outer epidermis and a thicker dermis underneath.",
    advanced: "The epidermis is closely packed epithelium without blood vessels. The dermis is dense, irregular connective tissue that houses vessels, hair follicles and sweat glands. Beneath it lies the hypodermis (superficial fascia), mainly loose connective and fatty tissue.",
    relations: "The first layer met in any dissection. The hypodermis connects it to the fascia of the muscles and bones below.",
    terms: [
      { term: "Epidermis", def: "Outer epithelial layer; it has no blood vessels." },
      { term: "Dermis", def: "Connective-tissue layer holding vessels, follicles and glands." },
      { term: "Hypodermis", def: "Subcutaneous layer, also called superficial fascia." },
    ],
    source: OS.skin,
    modelNote: "The model has the body surface only. Skin layers and superficial fascia are not modelled.",
  },
  skull: {
    beginner: "The skull supports the face and protects the brain. An adult skull has 22 bones, and only one of them, the lower jaw, moves freely.",
    advanced: "The skull is divided into the facial bones and the brain case (cranial vault). Immobile joints called sutures unite most of its bones. The spinal cord leaves through the foramen magnum in the occipital bone.",
    relations: "Encloses the brain, holds the teeth in the jaws, and rests on the first cervical vertebra (the atlas).",
    terms: [
      { term: "Cranial vault", def: "The brain case: the rounded part that encloses the brain." },
      { term: "Suture", def: "Immobile joint between skull bones." },
      { term: "Foramen magnum", def: "Large opening in the occipital bone for the spinal cord." },
    ],
    source: OS.skull,
  },
  teeth: {
    beginner: "Teeth tear, grind and break down food. Each shape has a job: sharp incisors at the front cut, and broad molars at the back grind.",
    advanced: "A full permanent set has 32 teeth. In the crown, dentin is covered by enamel, the hardest substance in the body. In the root, it is covered by cementum.",
    relations: "Set in the upper and lower jaws at the front of the skull, at the entrance to the digestive tract.",
    terms: [
      { term: "Enamel", def: "The hard outer layer of the crown." },
      { term: "Dentin", def: "The tissue beneath the enamel and cementum." },
      { term: "Incisor", def: "Sharp front tooth used for biting into food." },
    ],
    source: OS.mouth,
    modelNote: "Third molars are not modelled, so fewer than 32 teeth are shown.",
  },
  vertebral_column: {
    beginner: "The spine is a flexible stack of 24 vertebrae that supports the head, neck and body. The spinal cord runs through a canal inside it.",
    advanced: "There are 7 cervical, 12 thoracic and 5 lumbar vertebrae above the sacrum and coccyx. Their vertebral foramina line up to form the vertebral canal. The thoracic and sacrococcygeal curves are primary; the cervical and lumbar curves develop after birth.",
    relations: "Lies behind the thoracic and abdominal organs. The descending aorta runs close to its vertebral bodies, and the kidneys lie on either side of it.",
    terms: [
      { term: "Vertebral canal", def: "Passage formed by the aligned vertebral foramina; holds the spinal cord." },
      { term: "Intervertebral disc", def: "Separates and unites neighbouring vertebral bodies." },
      { term: "Primary curve", def: "A curve kept from the fetal position (thoracic, sacrococcygeal)." },
    ],
    source: OS.spine,
    modelNote: "The discs, ligaments and spinal cord are not modelled, so the canal appears empty.",
  },
  rib_cage: {
    beginner: "The rib cage is a bony basket of 12 pairs of ribs and the breastbone. It protects the heart and lungs and moves when you breathe.",
    advanced: "All ribs join the thoracic vertebrae at the back. Ribs 1–7 are true ribs and 8–12 are false ribs; 11 and 12 are also called floating ribs. The sternum has three parts: manubrium, body and xiphoid process.",
    relations: "Surrounds the lungs and heart. Its lower ribs also shield the liver and the upper parts of the kidneys.",
    terms: [
      { term: "Costal cartilage", def: "Hyaline cartilage at the front end of a rib." },
      { term: "Sternal angle", def: "Bend where the manubrium meets the body of the sternum; the second rib attaches here." },
      { term: "Floating ribs", def: "Ribs 11 and 12, which do not attach to the sternum." },
    ],
    source: OS.thorax,
  },
  pelvis: {
    beginner: "The pelvis is a ring of bone that links the spine to the legs and carries the weight of the upper body.",
    advanced: "It consists of the two hip bones, the sacrum and the coccyx. Each hip bone is an ilium, ischium and pubis fused together; they meet at the acetabulum, the socket of the hip joint. The two pubic bones join at the pubic symphysis.",
    relations: "Holds the urinary bladder behind the pubic bones. Joins the spine above and a femur on each side.",
    terms: [
      { term: "Acetabulum", def: "Cup-shaped socket for the head of the femur." },
      { term: "Sacroiliac joint", def: "Largely immobile joint between sacrum and ilium." },
      { term: "Pubic symphysis", def: "Joint uniting the two pubic bones in front." },
    ],
    source: OS.pelvis,
  },
  clavicle: {
    beginner: "The clavicle, or collarbone, is the strut that holds the shoulder away from the chest. It is the most commonly fractured bone in the body.",
    advanced: "Its triangular medial end joins the manubrium at the sternoclavicular joint, the only bony articulation between the pectoral girdle and the axial skeleton. Its lateral end meets the acromion of the scapula.",
    relations: "Lies just under the skin at the top of the chest, between the sternum and the scapula.",
    terms: [
      { term: "Pectoral girdle", def: "Clavicle and scapula, which attach the arm to the trunk." },
      { term: "Sternoclavicular joint", def: "Joint between clavicle and manubrium." },
    ],
    source: OS.girdle,
  },
  scapula: {
    beginner: "The scapula, or shoulder blade, is a flat triangular bone on the upper back. It carries the socket of the shoulder joint.",
    advanced: "The shallow glenoid cavity articulates with the humerus. The supraglenoid tubercle just above it and the hook-like coracoid process give attachment to the two heads of biceps brachii.",
    relations: "Lies on the back of the rib cage and meets the clavicle and the humerus at the shoulder.",
    terms: [
      { term: "Glenoid cavity", def: "Shallow socket for the humerus." },
      { term: "Coracoid process", def: "Hook-like projection pointing forwards." },
      { term: "Acromion", def: "Bony tip of the shoulder that meets the clavicle." },
    ],
    source: OS.girdle,
  },
  humerus: {
    beginner: "The humerus is the single bone of the upper arm, running from the shoulder to the elbow.",
    advanced: "The surgical neck, where the expanded upper end joins the narrow shaft, is a common fracture site. At the elbow, the trochlea articulates with the ulna and the capitulum with the radius.",
    relations: "Lies deep to the biceps brachii. A biceps tendon runs in its intertubercular groove.",
    terms: [
      { term: "Intertubercular groove", def: "Channel at the top of the humerus for a biceps tendon." },
      { term: "Trochlea", def: "Pulley-shaped surface for the ulna." },
      { term: "Capitulum", def: "Rounded knob for the radius." },
    ],
    source: OS.upperLimb,
  },
  forearm_bones: {
    beginner: "The forearm has two bones: the radius on the thumb side and the ulna on the little-finger side. They let you turn your palm up and down.",
    advanced: "An interosseous membrane unites the two shafts. The radial tuberosity, just below the neck of the radius, is where biceps brachii inserts. The distal radius meets two carpal bones at the wrist.",
    relations: "Meets the humerus at the elbow and the carpal bones at the wrist.",
    terms: [
      { term: "Supination", def: "Turning the palm to face forwards." },
      { term: "Pronation", def: "Turning the palm to face backwards." },
      { term: "Radial tuberosity", def: "Bump on the radius where the biceps inserts." },
    ],
    source: OS.upperLimb,
  },
  hand_bones: {
    beginner: "Each hand has 27 bones: 8 at its base, 5 in the palm and 14 in the fingers and thumb. So many small bones allow very fine movement.",
    advanced: "The groups are the carpals, metacarpals and phalanges. The thumb has two phalanges and each finger has three: proximal, middle and distal.",
    relations: "Continues from the radius and ulna at the wrist.",
    terms: [
      { term: "Carpals", def: "The eight bones at the base of the hand." },
      { term: "Metacarpals", def: "The five bones of the palm." },
      { term: "Phalanges", def: "The bones of the fingers and thumb." },
    ],
    source: OS.upperLimb,
  },
  femur: {
    beginner: "The femur, or thigh bone, is the longest and strongest bone in the body. It makes up about a quarter of a person's height.",
    advanced: "Its rounded head sits in the acetabulum of the hip bone. The linea aspera, a rough ridge along the back of the shaft, anchors several hip and thigh muscles.",
    relations: "Lies deep to the quadriceps. Meets the pelvis at the hip, and the patella and tibia at the knee.",
    terms: [
      { term: "Head of the femur", def: "Ball of the hip joint." },
      { term: "Linea aspera", def: "\"Rough line\" for muscle attachment on the back of the shaft." },
    ],
    source: OS.lowerLimb,
  },
  patella: {
    beginner: "The patella, or kneecap, sits in front of the knee, inside the tendon of the thigh muscles.",
    advanced: "It is the body's largest sesamoid bone: a bone incorporated into a tendon where the tendon crosses a joint. It articulates with the distal femur.",
    relations: "The quadriceps tendon inserts into it from above, and the patellar ligament continues from it to the tibia.",
    terms: [
      { term: "Sesamoid bone", def: "Bone embedded in a tendon." },
      { term: "Patellar ligament", def: "Continuation of the quadriceps tendon to the tibial tuberosity." },
    ],
    source: OS.lowerLimb,
  },
  tibia_fibula: {
    beginner: "The lower leg has two bones. The tibia (shin bone) carries your weight, and the slender fibula lies beside it on the outer side.",
    advanced: "The tibia is the second longest bone, after the femur, and its medial side lies directly under the skin. The medial malleolus of the tibia forms the inner ankle bump. The fibula does not bear weight.",
    relations: "Meets the femur at the knee and the talus at the ankle. The patellar ligament attaches to the tibial tuberosity.",
    terms: [
      { term: "Tibial tuberosity", def: "Bump below the knee where the patellar ligament attaches." },
      { term: "Medial malleolus", def: "Bony bump on the inner side of the ankle." },
    ],
    source: OS.lowerLimb,
  },
  foot_bones: {
    beginner: "Each foot is built from 7 bones in its back half, 5 long bones in the middle and 14 toe bones.",
    advanced: "The groups are the tarsals, metatarsals and phalanges. The talus is the most superior tarsal and forms the ankle joint with the tibia and fibula.",
    relations: "Continues from the tibia and fibula at the ankle.",
    terms: [
      { term: "Tarsals", def: "The seven bones of the back half of the foot." },
      { term: "Metatarsals", def: "The five long bones of the mid-foot." },
      { term: "Talus", def: "The tarsal bone of the ankle joint." },
    ],
    source: OS.lowerLimb,
  },
  biceps_brachii: {
    beginner: "The biceps is the muscle that bulges at the front of your upper arm. It bends the elbow and turns the palm up.",
    advanced: "Biceps brachii has two heads, from the supraglenoid tubercle (long head) and the coracoid process (short head) of the scapula, and inserts on the radial tuberosity. It crosses both the shoulder and the elbow, so it also helps flex the arm at the shoulder.",
    relations: "Lies at the front of the arm. In the body, the brachialis lies deep to it, against the humerus.",
    terms: [
      { term: "Origin", def: "The attachment that usually stays still when a muscle contracts." },
      { term: "Insertion", def: "The attachment that usually moves." },
      { term: "Flexion", def: "Movement that decreases the angle at a joint." },
    ],
    source: OS.armMuscles,
    modelNote: "The brachialis, triceps and other arm muscles are not in the model.",
  },
  quadriceps: {
    beginner: "The quadriceps is a group of four muscles on the front of the thigh. Together they straighten the knee.",
    advanced: "The group is rectus femoris, vastus lateralis, vastus medialis and vastus intermedius; the last lies deep to rectus femoris. All four share the quadriceps tendon, which inserts into the patella and continues as the patellar ligament to the tibial tuberosity.",
    relations: "Covers the front of the femur and ends at the patella.",
    terms: [
      { term: "Extension", def: "Movement that increases the angle at a joint." },
      { term: "Quadriceps tendon", def: "The tendon shared by all four muscles." },
    ],
    source: OS.legMuscles,
    modelNote: "All four muscles form one selectable structure. Other thigh muscles are not in the model.",
  },
  brain: {
    beginner: "The brain is the control centre of the body. Its largest part, the wrinkled cerebrum, is split into a left and a right half.",
    advanced: "The adult brain has four major regions: cerebrum, diencephalon, brain stem and cerebellum. The corpus callosum links the two hemispheres. The central sulcus separates the frontal lobe, with the primary motor cortex, from the parietal lobe, with the primary somatosensory cortex.",
    relations: "Fills the cranial cavity. The brain stem connects to the spinal cord, which leaves through the foramen magnum.",
    terms: [
      { term: "Cerebral cortex", def: "Folded outer layer of the cerebrum." },
      { term: "Cerebellum", def: "Separate region attached to the brain stem, below the back of the cerebrum." },
      { term: "Brain stem", def: "Midbrain, pons and medulla; connects brain and spinal cord." },
    ],
    source: OS.cns,
    modelNote: "Shows the outer surface of the cerebral cortex, the cerebellum and the brain stem as one structure. Deep parts (thalamus, basal ganglia, ventricles) and the meninges are not included.",
  },
  spinal_cord: {
    beginner: "The spinal cord carries signals between the brain and the rest of the body.",
    advanced: "It runs in the vertebral canal but is shorter than the vertebral column. Below it, the nerve roots continue as the cauda equina.",
    relations: "Lies inside the vertebral canal.",
    terms: [{ term: "Cauda equina", def: "Bundle of nerve roots below the end of the cord." }],
    source: OS.cns,
  },
  thyroid: {
    beginner: "The thyroid is a butterfly-shaped gland at the front of the neck. Its hormones set how fast the body uses energy.",
    advanced: "Two lateral lobes are joined by the isthmus. The gland secretes T3 and T4, and its parafollicular cells secrete calcitonin.",
    relations: "Lies in front of the trachea, just below the larynx.",
    terms: [
      { term: "Isthmus", def: "The middle part joining the two lobes." },
      { term: "Parafollicular cells", def: "Cells that secrete calcitonin." },
    ],
    source: OS.thyroid,
  },
  trachea: {
    beginner: "The trachea, or windpipe, carries air from the voice box towards the lungs. Stacked pieces of cartilage hold it open.",
    advanced: "It is formed by 16 to 20 C-shaped pieces of hyaline cartilage. The trachealis muscle and elastic tissue close it at the back. It divides into the right and left primary bronchi at the carina.",
    relations: "Lies in front of the esophagus. The thyroid lies in front of its upper part.",
    terms: [
      { term: "Carina", def: "Raised ridge where the trachea divides." },
      { term: "Trachealis", def: "Muscle that closes the back of the trachea." },
    ],
    source: OS.airways,
    modelNote: "The larynx and the bronchi are not in the model.",
  },
  lung: {
    beginner: "The lungs bring oxygen into the blood and remove carbon dioxide. The right lung has three lobes and the left has two.",
    advanced: "The right lung is shorter and wider; the left has a smaller volume and a cardiac notch for the heart. Visceral pleura covers each lung, and parietal pleura lines the chest wall, mediastinum and diaphragm. Blood vessels pass through the hilum.",
    relations: "Fill the sides of the thoracic cavity inside the ribs, with the heart between them in the mediastinum and the diaphragm below.",
    terms: [
      { term: "Hilum", def: "Region on the medial surface where vessels and nerves enter." },
      { term: "Pleura", def: "Two-layered serous membrane around each lung." },
      { term: "Cardiac notch", def: "Indentation of the left lung for the heart." },
    ],
    source: OS.lungs,
    modelNote: "Surface shape of the lobes only. Bronchi, pleura and diaphragm are not modelled.",
  },
  heart: {
    beginner: "The heart is a muscular pump about the size of your fist. It sits between the lungs, with its tip pointing down and to the left.",
    advanced: "The broad base faces up and the apex lies just left of the sternum, near the junction of the fourth and fifth ribs. The left ventricle's muscle is much thicker than the right's, because it pumps into the high-resistance systemic circuit.",
    relations: "Lies in the mediastinum, between the lungs and between the sternum and the vertebrae. The aorta leaves its left ventricle.",
    terms: [
      { term: "Mediastinum", def: "Space in the thorax between the lungs." },
      { term: "Apex", def: "The tapered lower tip of the heart." },
      { term: "Base", def: "The broad upper part of the heart." },
    ],
    source: OS.heart,
    modelNote: "Shows the four chambers. Valves, coronary vessels and the pericardium are not modelled.",
  },
  aorta: {
    beginner: "The aorta is the body's largest artery. It leaves the heart, arches over it and runs down in front of the spine.",
    advanced: "It has an ascending part, an arch and a descending part. The descending aorta is thoracic above the diaphragm and abdominal below it, and divides into the common iliac arteries at the fourth lumbar vertebra.",
    relations: "Begins at the left ventricle, arches to the left, then stays close to the vertebral bodies down to L4.",
    terms: [
      { term: "Aortic arch", def: "Curve to the left between the ascending and descending aorta." },
      { term: "Aortic hiatus", def: "Opening in the diaphragm for the aorta." },
    ],
    source: OS.vessels,
    modelNote: "Only the aorta itself is modelled, without its branches.",
  },
  esophagus: {
    beginner: "The esophagus is the muscular tube that carries food from the throat to the stomach.",
    advanced: "It is about 25 cm long and stays collapsed when not in use. It runs through the mediastinum and enters the abdomen through the esophageal hiatus of the diaphragm. The lower esophageal sphincter limits reflux.",
    relations: "Lies behind the trachea in the neck and upper chest, and joins the stomach just below the diaphragm.",
    terms: [
      { term: "Esophageal hiatus", def: "Opening in the diaphragm for the esophagus." },
      { term: "Peristalsis", def: "Waves of muscle contraction that move food along." },
    ],
    source: OS.mouth,
  },
  liver: {
    beginner: "The liver is the largest gland in the body, weighing about three pounds (1.4 kg) in an adult. It makes bile and processes nutrients from food.",
    advanced: "It has a large right lobe and a much smaller left lobe. The hepatic artery and the hepatic portal vein enter at the porta hepatis. All blood from the alimentary canal passes through the liver.",
    relations: "Lies under the diaphragm in the right upper quadrant, shielded by the ribs. It displaces the right kidney slightly downwards.",
    terms: [
      { term: "Porta hepatis", def: "\"Gate to the liver\", where its vessels enter." },
      { term: "Hepatic portal vein", def: "Brings nutrient-rich blood from the digestive tract." },
      { term: "Bile", def: "Fluid made by the liver that helps digest fats." },
    ],
    source: OS.accessory,
    modelNote: "The gallbladder and bile ducts are not in the model.",
  },
  stomach: {
    beginner: "The stomach is a stretchy muscular bag that stores food, churns it and starts digesting protein.",
    advanced: "Its regions are the cardia, fundus, body and pylorus. An inner oblique muscle layer, in addition to the circular and longitudinal ones, lets it churn. The pyloric sphincter controls emptying into the duodenum.",
    relations: "Lies below the diaphragm on the left, between the liver and the spleen, with the pancreas behind it.",
    terms: [
      { term: "Fundus", def: "Dome-shaped region above and left of the cardia." },
      { term: "Pylorus", def: "Funnel-shaped region that joins the duodenum." },
      { term: "Ruga", def: "Large fold of the lining of an empty stomach." },
    ],
    source: OS.stomach,
  },
  pancreas: {
    beginner: "The pancreas hides behind the stomach. It makes digestive juices and the hormones that control blood sugar.",
    advanced: "It lies transversely in the retroperitoneum. Exocrine acini make pancreatic juice; the islets of Langerhans secrete insulin, glucagon, somatostatin and pancreatic polypeptide. Its main duct joins the bile duct at the hepatopancreatic ampulla.",
    relations: "Behind the stomach, with its head inside the C-shaped curve of the duodenum and its body extending to the left.",
    terms: [
      { term: "Retroperitoneal", def: "Behind the peritoneum, against the back wall of the abdomen." },
      { term: "Islets of Langerhans", def: "Clusters of hormone-secreting cells." },
    ],
    source: OS.accessory,
  },
  small_intestine: {
    beginner: "The small intestine is a long coiled tube where most nutrients are absorbed. \"Small\" describes its width, about 2.5 cm, not its length.",
    advanced: "Its regions are the duodenum, jejunum and ileum. The duodenum, about 25 cm long, curves around the head of the pancreas and runs partly behind the peritoneum. Circular folds increase the absorbing surface.",
    relations: "Fills the centre of the abdomen, framed by the colon. It begins at the pyloric sphincter of the stomach.",
    terms: [
      { term: "Duodenum", def: "First and shortest part; receives bile and pancreatic juice." },
      { term: "Jejunum", def: "Middle part." },
      { term: "Ileum", def: "Last part; joins the cecum." },
    ],
    source: OS.intestines,
    modelNote: "The model shows the duodenum and jejunum. The ileum is not in the model.",
  },
  large_intestine: {
    beginner: "The large intestine frames the small intestine like a picture frame. It absorbs water and forms faeces.",
    advanced: "The ascending colon bends at the right colic flexure below the liver, crosses as the transverse colon, then turns down at the left colic flexure below the spleen. The descending colon leads to the S-shaped sigmoid colon.",
    relations: "Surrounds the small intestine. The ascending and descending colon lie against the back wall of the abdomen.",
    terms: [
      { term: "Right colic flexure", def: "Bend below the liver (hepatic flexure)." },
      { term: "Left colic flexure", def: "Bend below the spleen (splenic flexure)." },
      { term: "Appendix", def: "Winding tube attached to the cecum." },
    ],
    source: OS.intestines,
    modelNote: "The cecum and rectum are not in the model.",
  },
  spleen: {
    beginner: "The spleen filters the blood and helps fight infection. It is a fragile organ, dark red because it holds so much blood.",
    advanced: "It is about 12 cm long and has no strong capsule. Red pulp consists mostly of red blood cells, while white pulp resembles the lymphoid follicles of lymph nodes.",
    relations: "Attached to the lateral border of the stomach, on the left side of the abdomen.",
    terms: [
      { term: "Red pulp", def: "Region made mostly of red blood cells." },
      { term: "White pulp", def: "Lymphoid tissue, similar to the follicles of lymph nodes." },
    ],
    source: OS.lymph,
  },
  kidney: {
    beginner: "The two kidneys filter the blood and make urine. Each is about the size of your fist.",
    advanced: "They lie retroperitoneally on either side of the spine. The left is at about T12–L3 and the right slightly lower, displaced by the liver. Vessels and the renal pelvis pass through the medial-facing hilum.",
    relations: "Behind the other abdominal organs, against the back wall, partly protected by the eleventh and twelfth ribs.",
    terms: [
      { term: "Nephron", def: "The functional, blood-filtering unit of the kidney." },
      { term: "Renal hilum", def: "Entry and exit site for vessels, nerves and ureter." },
      { term: "Renal pelvis", def: "Funnel that collects urine into the ureter." },
    ],
    source: OS.kidney,
    modelNote: "The ureters, renal vessels and adrenal glands are not in the model.",
  },
  urinary_bladder: {
    beginner: "The bladder is a stretchy bag that stores urine until you are ready to release it.",
    advanced: "Its wall is the detrusor muscle, irregular crossing bands of smooth muscle. The two ureteral openings and the urethral opening mark out the trigone.",
    relations: "Lies low in the pelvis, behind the pubic bones.",
    terms: [
      { term: "Detrusor", def: "The smooth muscle of the bladder wall." },
      { term: "Trigone", def: "Triangular area at the base of the bladder." },
    ],
    source: OS.bladder,
    modelNote: "The ureters and urethra are not in the model.",
  },
  uterus: {
    beginner: "The uterus is a hollow, muscular organ. It nourishes and supports a growing embryo.",
    advanced: "Its wall has three layers: the outer perimetrium, the thick smooth muscle of the myometrium, and the inner endometrium. The fundus lies above the openings of the tubes, the body is the middle section, and the cervix is the narrow lower part.",
    relations: "In the midline of the pelvic cavity, behind and above the bladder and in front of the rectum. A tube leaves each upper side.",
    terms: [
      { term: "Fundus", def: "The part above the openings of the uterine tubes." },
      { term: "Myometrium", def: "Thick layer of smooth muscle, responsible for contractions." },
      { term: "Endometrium", def: "Inner lining, part of which is shed during menses." },
    ],
    source: OS.ovarian,
    modelNote: "The outer shape only: wall layers and the cavity are not separate. Size and tilt differ between people and change with age and pregnancy.",
  },
  cervix: {
    beginner: "The cervix is the narrow lower end of the uterus. It opens into the vagina.",
    advanced: "It produces mucus that becomes thin and stringy when estrogen is high, which helps sperm move through. Infection with high-risk types of HPV can lead to cervical cancer.",
    relations: "It projects into the upper vagina. The uterosacral ligaments run from here to the back wall of the pelvis.",
    terms: [
      { term: "External os", def: "The opening of the cervix into the vagina." },
      { term: "Fornix", def: "The upper part of the vagina that meets the cervix." },
    ],
    source: OS.ovarian,
    modelNote: "Part of the uterus, selectable on its own for study.",
  },
  ovary: {
    beginner: "The ovaries are the female gonads. They release egg cells (oocytes) and make hormones.",
    advanced: "Oocytes develop inside follicles in the outer cortex. A surge of luteinising hormone triggers ovulation, and the emptied follicle becomes the corpus luteum, which secretes progesterone.",
    relations: "One on each side of the pelvic cavity. The ovarian ligament ties each one to the uterus, and the open end of a tube lies close by.",
    terms: [
      { term: "Follicle", def: "An oocyte with its supporting cells." },
      { term: "Ovulation", def: "Release of an oocyte from the ovary." },
      { term: "Corpus luteum", def: "What a follicle becomes after ovulation; it secretes progesterone." },
    ],
    source: OS.ovarian,
    modelNote: "The outer shape only. The model comes from a 59-year-old woman, and ovaries become smaller after menopause.",
  },
  uterine_tube: {
    beginner: "Each uterine tube carries the egg cell from near an ovary to the uterus.",
    advanced: "The isthmus joins the uterus, the ampulla is the middle region where fertilisation often occurs, and the infundibulum opens near the ovary with finger-like fimbriae. Cilia and smooth muscle move the oocyte along.",
    relations: "It arches sideways from the upper corner of the uterus and ends close to the ovary, but is not directly connected to it.",
    terms: [
      { term: "Isthmus", def: "Narrow medial end, joined to the uterus." },
      { term: "Ampulla", def: "Middle region, where fertilisation often occurs." },
      { term: "Fimbriae", def: "Finger-like projections at the open end." },
    ],
    source: OS.ovarian,
  },
  vagina: {
    beginner: "The vagina is a muscular canal about 10 cm long. It leads from the uterus to the outside of the body.",
    advanced: "Its wall has an outer fibrous adventitia, a middle layer of smooth muscle and an inner stratified squamous epithelium with folds called rugae. Resident Lactobacillus bacteria keep it acidic.",
    relations: "It runs downwards from the cervix, behind the bladder and the urethra and in front of the rectum.",
    terms: [
      { term: "Rugae", def: "Transverse folds that let the wall stretch." },
      { term: "Fornix", def: "The upper part, which meets the cervix." },
    ],
    source: OS.ovarian,
    modelNote: "The external organs (vulva), including the clitoris, are not separate structures in this model.",
  },
  uterine_ligaments: {
    beginner: "These bands and folds hold the uterus and ovaries in place.",
    advanced: "The broad ligament is a fold of peritoneum from the sides of the uterus to the pelvic wall. The round ligament runs from near the tubes towards the labia majora, and the uterosacral ligament from the cervix to the back of the pelvis. The suspensory ligament carries the ovarian vessels.",
    relations: "They spread from the uterus to the side and back walls of the pelvis.",
    terms: [
      { term: "Broad ligament", def: "Fold of peritoneum that is a primary support of the uterus." },
      { term: "Suspensory ligament", def: "Contains the ovarian blood and lymph vessels." },
      { term: "Mesovarium", def: "Part of the peritoneum that joins the ovary to the broad ligament." },
    ],
    source: OS.ovarian,
    modelNote: "Six kinds of ligament are shown as one selectable structure.",
  },
  breast: {
    beginner: "The breasts can make milk to feed a baby. They are accessory organs of the female reproductive system.",
    advanced: "Glandular lobes contain clusters of milk-secreting alveoli. Fifteen to twenty lactiferous ducts carry the milk to the nipple, which is surrounded by the areola. Fat around the lobes sets the size, which does not affect how much milk is made.",
    relations: "They lie on the front of the chest, just beneath the skin and in front of the ribs.",
    terms: [
      { term: "Areola", def: "Pigmented skin around the nipple." },
      { term: "Lactiferous duct", def: "Carries milk to the surface of the nipple." },
      { term: "Alveoli", def: "Clusters of milk-secreting cells." },
    ],
    source: OS.ovarian,
    modelNote: "Fat, lobes, ducts, areola and nipple are shown as one structure. Everyone has breast tissue; this model shows adult female breasts.",
  },
  testis: {
    beginner: "The testes are the male gonads. They make sperm and hormones such as testosterone.",
    advanced: "Septa divide each testis into 300 to 400 lobules, which contain the seminiferous tubules where sperm develop. Leydig cells between the tubules secrete testosterone.",
    relations: "They hang in the scrotum, behind and below the penis, where it is 2 to 4 °C cooler than the body core.",
    terms: [
      { term: "Seminiferous tubules", def: "Coiled tubes where sperm develop." },
      { term: "Leydig cells", def: "Cells that secrete testosterone." },
      { term: "Tunica albuginea", def: "Tough white covering of the testis." },
    ],
    source: OS.testicular,
    modelNote: "The outer shape only. The scrotum is part of the skin surface, and the spermatic cord is not modelled.",
  },
  epididymis: {
    beginner: "The epididymis is a coiled tube on the testis where sperm finish maturing.",
    advanced: "Uncoiled, it would be about 6 m long. Sperm take about 12 days on average to pass through it, and they gain the ability to move. They leave through its tail into the ductus deferens.",
    relations: "It is attached to the testis inside the scrotum.",
    terms: [
      { term: "Ductus deferens", def: "Muscular tube that carries sperm onwards from the epididymis." },
    ],
    source: OS.testicular,
    modelNote: "The ductus deferens is not modelled.",
  },
  prostate: {
    beginner: "The prostate is a gland about the size of a walnut. It adds fluid to semen.",
    advanced: "It is made of muscular and glandular tissue. Its alkaline, milky fluid first thickens semen and then makes it fluid again. The ejaculatory ducts open into it.",
    relations: "It sits at the base of the bladder, in front of the rectum, and surrounds the first part of the urethra.",
    terms: [
      { term: "Prostatic urethra", def: "The part of the urethra that runs through the prostate." },
      { term: "Ejaculatory duct", def: "Formed by the ductus deferens and the duct of the seminal vesicle." },
    ],
    source: OS.testicular,
    modelNote: "The outer shape only.",
  },
  seminal_vesicle: {
    beginner: "The two seminal vesicles are glands that make most of the fluid in semen.",
    advanced: "They contribute about 60 percent of semen volume. The fluid is rich in fructose, which sperm use to make ATP.",
    relations: "They lie behind the bladder, just above the prostate.",
    terms: [
      { term: "Semen", def: "Sperm together with fluid from the accessory glands." },
    ],
    source: OS.testicular,
  },
  penis: {
    beginner: "The penis carries urine and semen out of the body.",
    advanced: "Its shaft contains three columns of erectile tissue: two corpora cavernosa and, around the urethra, the corpus spongiosum, whose end forms the glans.",
    relations: "It is attached to the pubic arch, in front of the scrotum.",
    terms: [
      { term: "Corpus cavernosum", def: "One of two columns that make up most of the erectile tissue." },
      { term: "Corpus spongiosum", def: "Column around the urethra; its end forms the glans." },
    ],
    source: OS.testicular,
    modelNote: "Shows the erectile tissue. The skin belongs to the body surface, and the urethra is not modelled.",
  },
};

/** What differs in the female model, where the note above describes the male one. */
const FEMALE_NOTE: Record<string, string | null> = {
  vertebral_column: "Shows 25 vertebrae: this woman has a sixth lumbar vertebra, a normal variant. Discs and ligaments are not shown.",
  rib_cage: "Bones only, from a CT scan. The costal cartilages are not in the data, so the ribs appear detached from the sternum.",
  humerus: "The CT scan did not capture the elbow, so the lower end of the bone is incomplete.",
  forearm_bones: "The CT scan did not capture the elbow, so the upper ends of the radius and ulna are incomplete.",
  biceps_brachii: "Adapted from a male model and fitted to this skeleton. The brachialis, triceps and other arm muscles are not in the model.",
  quadriceps: "Adapted from a male model and fitted to this skeleton. All four muscles form one selectable structure.",
  spinal_cord: "Shows the cord itself. The spinal nerves and the coverings are not modelled.",
  esophagus: "Adapted from a male model and fitted to this body.",
  stomach: "Adapted from a male model and fitted to this body.",
  small_intestine: null,
  kidney: "The ureters, renal vessels and adrenal glands are not shown.",
};
const isFemale = () => openVariant.current === "female";

/** Notes for the open body model; the text about what is modelled depends on it. */
export function notesFor(id: string, female = isFemale()): StructureNotes | null {
  const base = baseId(id);
  const n = Object.hasOwn(NOTES, base) ? NOTES[base] : null;
  return n && female && Object.hasOwn(FEMALE_NOTE, base) ? { ...n, modelNote: FEMALE_NOTE[base] ?? undefined } : n;
}
