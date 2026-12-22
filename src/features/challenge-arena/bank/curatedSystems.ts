import { SIM_BY_ID } from "@/features/living-human/content";
import type { SimId } from "@/features/living-human/simStore";
import { simSystem } from "@/data/topics";
import { os, set } from "./build";

/**
 * Hand-written questions for the systems shown in the 3D model and the Living Human simulations.
 * Each was checked against the source it names. The right option is always written first.
 */
const NEURON = set("nervous", os("12.1 Basic Structure and Function of the Nervous System", "12-1-basic-structure-and-function-of-the-nervous-system"));
const CNS = set("nervous", os("13.2 The Central Nervous System", "13-2-the-central-nervous-system"));
const CSF = set("nervous", os("13.3 Circulation and the Central Nervous System", "13-3-circulation-and-the-central-nervous-system"));
const MOTOR = set("nervous", os("14.3 Motor Responses", "14-3-motor-responses"));
const AUTONOMIC = set("nervous", os("15.1 Divisions of the Autonomic Nervous System", "15-1-divisions-of-the-autonomic-nervous-system"));
const BRAIN = { structure: "brain" };
const NERVOUS = [
  NEURON.choice("ner-cns", "b", "terminology", "Which two parts make up the central nervous system?", ["The brain and the spinal cord", "The brain and the heart", "The nerves of the arms and legs", "The eyes and the ears"], "Everything else, including the nerves of the limbs, belongs to the peripheral nervous system.", BRAIN),
  CNS.tf("ner-cerebellum", "b", "function", "The cerebellum compares what the brain has planned with what the body senses.", true, "This lets movements be corrected as they happen. In the 3D model the cerebellum is part of the brain and can’t be selected on its own.", BRAIN),
  NEURON.choice("ner-dendrite", "i", "function", "Which part of a neuron receives most of the input from other neurons?", ["The dendrites", "The axon terminal", "The myelin sheath", "The nucleus"], "Dendrites receive signals. The axon carries the signal away from the cell body.", { structure: "brain", topic: "simulation:neural" }),
  NEURON.choice("ner-white", "i", "relationships", "Why does white matter look white?", ["Its axons are insulated by fatty myelin", "It contains no cells", "It is filled with air", "It has no blood supply"], "Myelin is rich in lipids. Grey matter holds many cell bodies and dendrites instead.", BRAIN),
  CNS.choice("ner-occipital", "i", "function", "Which lobe of the cerebral cortex is responsible for primary visual perception?", ["The occipital lobe", "The frontal lobe", "The parietal lobe", "The temporal lobe"], "The occipital lobe is the posterior region of the cortex.", BRAIN),
  AUTONOMIC.choice("ner-sympathetic", "i", "physiology", "Which division is associated with the fight-or-flight response?", ["The sympathetic division", "The parasympathetic division", "The somatic nervous system", "The spinal reflexes"], "The parasympathetic division is linked to “rest and digest” instead."),
  CNS.match("ner-lobes", "a", "function", "Match each lobe with the function most associated with it.", [["Frontal lobe", "Movement"], ["Parietal lobe", "General body sensation"], ["Occipital lobe", "Vision"], ["Temporal lobe", "Hearing"]], "Each lobe has many functions. These are the primary cortical areas found there.", BRAIN),
  CSF.order("ner-meninges", "a", "relationships", "Order the meninges from the skull inwards.", ["Dura mater", "Arachnoid mater", "Pia mater"], "The tough dura mater lies against the inner surface of the cranium. The thin pia mater lies directly on the brain.", BRAIN),
  CSF.choice("ner-choroid", "a", "physiology", "Where is cerebrospinal fluid produced?", ["In the choroid plexuses of the ventricles", "In the pituitary gland", "In the marrow of the skull", "In the spinal nerves"], "The choroid plexuses filter blood to make CSF, which circulates through the ventricles and then the subarachnoid space.", BRAIN),
  CNS.choice("ner-callosum", "a", "relationships", "Which structure is the main pathway between the two hemispheres of the cerebral cortex?", ["The corpus callosum", "The brain stem", "The cerebellum", "The hypothalamus"], "It is a large band of white matter deep within the cerebrum.", BRAIN),
  MOTOR.choice("ner-decussation", "a", "physiology", "Where do most fibres of the corticospinal tract cross to the other side?", ["At the pyramidal decussation", "In the corpus callosum", "In the lumbar spinal cord", "In the cerebellum"], "They cross at the border of the medulla and the spinal cord, so each side of the brain mainly controls the opposite side of the body.", { structure: "brain", topic: "simulation:neural" }),
];

const HEART = set("cardiovascular", os("19.1 Heart Anatomy", "19-1-heart-anatomy"));
const CONDUCTION = set("cardiovascular", os("19.2 Cardiac Muscle and Electrical Activity", "19-2-cardiac-muscle-and-electrical-activity"));
const VESSELS = set("cardiovascular", os("20.1 Structure and Function of Blood Vessels", "20-1-structure-and-function-of-blood-vessels"));
const IN_HEART = { structure: "heart" };
const CARDIOVASCULAR = [
  HEART.choice("car-chambers", "b", "terminology", "How many chambers does the heart have?", ["Four", "Two", "Three", "Six"], "Each side has one atrium and one ventricle.", IN_HEART),
  VESSELS.choice("car-arteries", "b", "function", "What do arteries do?", ["Carry blood away from the heart", "Carry blood back to the heart", "Filter waste from the blood", "Make red blood cells"], "Veins bring blood back. Most arteries carry oxygen-rich blood, but the pulmonary arteries do not.", { structure: "aorta" }),
  HEART.choice("car-coronary", "i", "relationships", "Which vessels supply the heart muscle itself?", ["The coronary arteries", "The pulmonary arteries", "The venae cavae", "The pulmonary veins"], "The coronary arteries branch from the first part of the aorta.", IN_HEART),
  CONDUCTION.choice("car-sa", "i", "physiology", "What is known as the pacemaker of the heart?", ["The sinoatrial (SA) node", "The aortic valve", "The apex", "The pericardium"], "The SA node has the highest rate of depolarisation, so it sets the rhythm.", { structure: "heart", topic: "simulation:heartbeat" }),
  VESSELS.choice("car-valves", "i", "relationships", "Why do many veins of the limbs contain valves?", ["To keep blood moving towards the heart", "To raise the pressure in the arteries", "To add oxygen to the blood", "To filter the blood"], "Pressure in veins is low. One-way valves stop blood from flowing back.", { topic: "simulation:circulation" }),
  VESSELS.choice("car-capillaries", "i", "function", "In which vessels are nutrients and wastes exchanged with the tissues?", ["Capillaries", "Arteries", "Veins", "The aorta"], "The smallest arteries branch into tiny capillaries, where the exchange happens.", { topic: "simulation:circulation" }),
  HEART.choice("car-lv", "i", "relationships", "Why is the muscle of the left ventricle thicker than the right?", ["It pumps against the greater resistance of the systemic circuit", "It holds air as well as blood", "It pumps more blood per beat", "It beats more often"], "Both ventricles pump the same amount of blood, but the left one must generate a much greater pressure.", IN_HEART),
  CONDUCTION.order("car-conduction", "a", "physiology", "Put the path of the heart’s electrical signal in order.", ["SA node", "AV node", "AV bundle", "Bundle branches", "Purkinje fibres"], "The signal is delayed at the AV node, then spreads quickly through the ventricles.", { structure: "heart", topic: "simulation:heartbeat" }),
  HEART.choice("car-chordae", "a", "function", "What connects the flaps of the atrioventricular valves to the papillary muscles?", ["The chordae tendineae", "The coronary arteries", "The Purkinje fibres", "The pericardium"], "These “heart strings” are put under tension when the ventricles contract, which prevents backflow.", IN_HEART),
];

const AIRWAYS = set("respiratory", os("22.1 Organs and Structures of the Respiratory System", "22-1-organs-and-structures-of-the-respiratory-system"));
const LUNGS = set("respiratory", os("22.2 The Lungs", "22-2-the-lungs"));
const IN_LUNG = { structure: "lung" };
const RESPIRATORY = [
  AIRWAYS.choice("res-alveoli", "b", "function", "Where in the lungs does gas exchange take place?", ["In the tiny air sacs (alveoli)", "In the trachea", "In the larynx", "In the nose"], "Oxygen passes through the thin walls of the alveoli into the blood, and carbon dioxide passes out.", IN_LUNG),
  LUNGS.choice("res-diaphragm", "b", "location", "Which muscle lies at the base of the lungs?", ["The diaphragm", "The biceps brachii", "The quadriceps", "The heart"], "The diaphragm is dome-shaped. Its movement drives breathing.", { structure: "lung", topic: "simulation:breathing" }),
  AIRWAYS.order("res-path", "b", "physiology", "Follow a breath of air on its way in.", ["Nose", "Pharynx (throat)", "Larynx (voice box)", "Trachea", "Bronchi", "Alveoli"], "The larynx connects the pharynx to the trachea, which divides into the bronchi.", { structure: "trachea" }),
  AIRWAYS.choice("res-cilia", "i", "function", "What do the cilia lining the nasal cavity do?", ["Sweep mucus and debris towards the throat", "Absorb oxygen", "Make the voice", "Produce red blood cells"], "Their constant beating clears trapped particles, which are then swallowed."),
  LUNGS.choice("res-notch", "i", "relationships", "Why does the left lung have an indentation, the cardiac notch?", ["It leaves space for the heart", "It leaves space for the liver", "It lets food pass", "It holds the trachea"], "The left lung also has a smaller volume than the right.", IN_LUNG),
  LUNGS.choice("res-pleura", "a", "relationships", "What is the space between the visceral and parietal pleurae called?", ["The pleural cavity", "The pericardial cavity", "The hilum", "The alveolar duct"], "It holds pleural fluid, which lubricates the two surfaces.", IN_LUNG),
  AIRWAYS.choice("res-surfactant", "a", "physiology", "Which cells of the alveoli secrete pulmonary surfactant?", ["Type II alveolar cells", "Type I alveolar cells", "Alveolar macrophages", "Ciliated cells"], "Surfactant reduces the surface tension of the alveoli.", IN_LUNG),
];

const MOUTH = set("digestive", os("23.3 The Mouth, Pharynx, and Esophagus", "23-3-the-mouth-pharynx-and-esophagus"));
const STOMACH = set("digestive", os("23.4 The Stomach", "23-4-the-stomach"));
const BOWEL = set("digestive", os("23.5 The Small and Large Intestines", "23-5-the-small-and-large-intestines"));
const ACCESSORY = set("digestive", os("23.6 Accessory Organs in Digestion", "23-6-accessory-organs-in-digestion-the-liver-pancreas-and-gallbladder"));
const DIGESTIVE = [
  BOWEL.order("dig-path", "b", "physiology", "Follow a mouthful of food.", ["Mouth", "Esophagus", "Stomach", "Small intestine", "Large intestine"], "Food never passes through the liver or pancreas. They add their secretions to the small intestine.", { structure: "small_intestine" }),
  BOWEL.choice("dig-villi", "i", "function", "How do the villi of the small intestine help?", ["They increase the surface that absorbs nutrients", "They make bile", "They grind food", "They release stomach acid"], "Circular folds, villi and microvilli together increase the absorbing surface more than 600-fold.", { structure: "small_intestine" }),
  ACCESSORY.choice("dig-gallbladder", "i", "relationships", "The liver makes bile. Where is bile stored and concentrated?", ["In the gallbladder", "In the stomach", "In the pancreas", "In the spleen"], "The gallbladder stores, concentrates and releases bile. It can’t be selected on its own in the 3D model.", { structure: "liver" }),
  MOUTH.choice("dig-epiglottis", "i", "relationships", "What stops food from entering the airway when you swallow?", ["The epiglottis folds down over the opening of the larynx", "The trachea moves behind the spine", "The lungs fill with air", "The diaphragm closes the esophagus"], "The larynx is pulled up at the same time, and the epiglottis covers its opening.", { structure: "esophagus" }),
  STOMACH.choice("dig-parietal", "a", "physiology", "Which cells of the gastric glands produce hydrochloric acid?", ["Parietal cells", "Chief cells", "Mucous neck cells", "Enteroendocrine cells"], "Parietal cells also make intrinsic factor, needed to absorb vitamin B12. Chief cells secrete pepsinogen.", { structure: "stomach" }),
  STOMACH.choice("dig-pepsin", "a", "physiology", "Which protein-digesting enzyme does hydrochloric acid activate in the stomach?", ["Pepsin", "Bile", "Insulin", "Gastrin"], "Chief cells secrete it in an inactive form, pepsinogen, which hydrochloric acid converts to pepsin.", { structure: "stomach" }),
];

const SPINE = set("skeletal", os("7.3 The Vertebral Column", "7-3-the-vertebral-column"));
const SHOULDER = set("skeletal", os("8.1 The Pectoral Girdle", "8-1-the-pectoral-girdle"));
const KNEE = set("skeletal", os("8.4 Bones of the Lower Limb", "8-4-bones-of-the-lower-limb"));
const SKELETAL = [
  SPINE.match("ske-vertebrae", "i", "terminology", "Match each region of the spine with its number of vertebrae.", [["Cervical (neck)", "7"], ["Thoracic (chest)", "12"], ["Lumbar (lower back)", "5"]], "That makes 24 vertebrae above the sacrum and coccyx.", { structure: "vertebral_column" }),
  SHOULDER.choice("ske-fracture", "i", "function", "Which bone is the most commonly fractured in the body?", ["The clavicle", "The femur", "The skull", "The patella"], "The clavicle passes forces on the upper limb to the trunk, and it often breaks in a fall onto outstretched arms.", { structure: "clavicle" }),
  SHOULDER.choice("ske-girdle", "i", "relationships", "The scapula and the clavicle together form which structure?", ["The pectoral girdle", "The pelvic girdle", "The thoracic cage", "The vertebral column"], "The pectoral girdle attaches the upper limb to the axial skeleton.", { structure: "scapula" }),
  KNEE.choice("ske-sesamoid", "i", "relationships", "How is the patella related to the tendon of the quadriceps?", ["It sits within the tendon", "It is where the muscles begin", "It lies behind the femur", "They are unrelated"], "The patella is a sesamoid bone: a bone built into a tendon where the tendon crosses a joint.", { structure: "patella" }),
  SPINE.choice("ske-disc", "a", "pathology", "In a herniated disc, what protrudes through the weakened anulus fibrosus?", ["The nucleus pulposus", "The spinal cord", "The vertebral body", "The costal cartilage"], "The soft centre of the disc is pushed out, usually backwards.", { structure: "vertebral_column" }),
];

const TISSUE = set("muscular", os("4.4 Muscle Tissue and Motion", "4-4-muscle-tissue-and-motion"));
const THIGH = set("muscular", os("11.6 Appendicular Muscles of the Pelvic Girdle and Lower Limbs", "11-6-appendicular-muscles-of-the-pelvic-girdle-and-lower-limbs"));
const FIBRE = set("muscular", os("10.3 Muscle Fiber Contraction and Relaxation", "10-3-muscle-fiber-contraction-and-relaxation"));
const MUSCULAR = [
  TISSUE.tf("mus-voluntary", "b", "function", "You can control your heart muscle at will, like the muscles of your arm.", false, "Cardiac muscle is under involuntary control. Skeletal muscle is attached to bones and makes voluntary movements."),
  TISSUE.match("mus-types", "i", "terminology", "Match each type of muscle with where it is found.", [["Skeletal muscle", "Attached to bones"], ["Cardiac muscle", "In the heart"], ["Smooth muscle", "In the walls of hollow organs"]], "Smooth and cardiac muscle contract without conscious control."),
  THIGH.choice("mus-under", "i", "relationships", "Which bone lies beneath the quadriceps?", ["The femur", "The tibia", "The humerus", "The fibula"], "The quadriceps covers the front of the femur, the single bone of the thigh.", { structure: "quadriceps" }),
  THIGH.choice("mus-rectus", "a", "relationships", "Which of these belongs to the quadriceps group?", ["Rectus femoris", "Biceps femoris", "Biceps brachii", "Gluteus maximus"], "The group is rectus femoris and the three vastus muscles: lateralis, medialis and intermedius.", { structure: "quadriceps" }),
  FIBRE.choice("mus-rigor", "a", "physiology", "Muscles stiffen after death (rigor mortis). What has been lost?", ["ATP, which myosin heads need to detach from actin", "Calcium, which keeps muscles relaxed", "Blood, which fills the tendons", "Bone, which the muscles pull on"], "Without ATP the cross-bridges stay attached, so the filaments stay locked together.", { topic: "simulation:muscle" }),
];

/** Ordering questions about processes that really run in the Living Human, with its own sources. */
const sim = (id: SimId, source = 0) => {
  const s = SIM_BY_ID[id].sources[source];
  return set(simSystem(id), { label: `${s.publisher}, ${s.title}`, url: s.url });
};
const SIMULATED = [
  sim("heartbeat").order("sim-heart-b", "b", "physiology", "Order one heartbeat, starting with the electrical signal.", ["The SA node sends a signal", "The atria contract", "The ventricles contract and blood leaves the heart", "The ventricles relax and fill again"], "You can watch this cycle in the Living Human heartbeat simulation.", { topic: "simulation:heartbeat", structure: "heart" }),
  sim("heartbeat").order("sim-heart-a", "a", "physiology", "Order the phases of the cardiac cycle, starting with atrial systole.", ["Atrial systole", "Isovolumetric contraction", "Ventricular ejection", "Isovolumetric relaxation", "Ventricular filling"], "In both isovolumetric phases all four valves are closed, so pressure changes while volume does not.", { topic: "simulation:heartbeat", structure: "heart" }),
  sim("circulation").order("sim-circ-i", "i", "physiology", "Follow blood returning from the body, starting where it enters the heart.", ["Right atrium", "Right ventricle", "Lungs", "Left atrium", "Left ventricle", "Aorta"], "The right side of the heart serves the lungs and the left side serves the rest of the body.", { topic: "simulation:circulation", structure: "heart" }),
  sim("breathing").order("sim-breath-b", "b", "physiology", "Order what happens when you breathe in.", ["The diaphragm contracts and moves down", "The chest gets bigger", "The pressure inside the lungs drops", "Air flows in"], "Breathing out quietly is mostly passive: the muscles relax and the lungs spring back.", { topic: "simulation:breathing", structure: "lung" }),
  sim("breathing", 1).order("sim-gas-i", "i", "physiology", "Follow oxygen from the air to a muscle.", ["Air reaches the alveoli", "Oxygen diffuses into the lung capillaries", "The left side of the heart pumps the blood out", "Oxygen diffuses from capillaries into the muscle"], "Oxygen always diffuses from where its partial pressure is higher to where it is lower.", { topic: "simulation:breathing", structure: "lung" }),
  sim("neural", 1).order("sim-neural-b", "b", "physiology", "Order how a signal passes from one neuron to the next.", ["The signal travels along the axon", "Neurotransmitters are released into the gap", "They attach to the next cell", "A new signal can start there"], "Most synapses work with chemical messengers.", { topic: "simulation:neural", structure: "brain" }),
  sim("neural", 1).order("sim-neural-a", "a", "physiology", "Order the events at a chemical synapse.", ["The action potential reaches the axon terminal", "Voltage-gated calcium channels open", "Calcium enters the terminal", "Vesicles release neurotransmitter", "Neurotransmitter binds to receptors on the next cell"], "Calcium entry is the trigger for the release of neurotransmitter.", { topic: "simulation:neural", structure: "brain" }),
  sim("neural", 3).order("sim-reflex-a", "a", "physiology", "Put the knee-jerk reflex in order.", ["The quadriceps is stretched", "A sensory neuron carries the signal to the spinal cord", "Motor neurons are activated", "The quadriceps contracts"], "The signal does not need to reach the brain first.", { topic: "simulation:neural", structure: "quadriceps" }),
  sim("muscle").order("sim-muscle-b", "b", "physiology", "Order how a muscle moves a bone.", ["A nerve signal arrives at the muscle", "The muscle fibres shorten", "The muscle pulls on its tendon", "The bone moves at the joint"], "Muscles only pull. A partner muscle moves the joint back.", { topic: "simulation:muscle", structure: "biceps_brachii" }),
  sim("muscle").order("sim-muscle-a", "a", "physiology", "Order the events that start a contraction.", ["Acetylcholine depolarises the muscle fibre", "The sarcoplasmic reticulum releases calcium", "Calcium binds to troponin", "Tropomyosin uncovers the binding sites on actin", "Myosin heads form cross-bridges"], "Relaxation begins when calcium is pumped back into the sarcoplasmic reticulum.", { topic: "simulation:muscle", structure: "biceps_brachii" }),
];

export const CURATED_SYSTEMS = [...NERVOUS, ...CARDIOVASCULAR, ...RESPIRATORY, ...DIGESTIVE, ...SKELETAL, ...MUSCULAR, ...SIMULATED];
