import { os, set } from "./build";

/**
 * Hand-written questions for the systems the 3D model shows least of: endocrine, lymphatic,
 * integumentary, urinary and reproductive. Each was checked against the OpenStax section named
 * as its source. The right option is always written first.
 */
const HORMONES = set("endocrine", os("17.1 An Overview of the Endocrine System", "17-1-an-overview-of-the-endocrine-system"));
const ACTION = set("endocrine", os("17.2 Hormones", "17-2-hormones"));
const PITUITARY = set("endocrine", os("17.3 The Pituitary Gland and Hypothalamus", "17-3-the-pituitary-gland-and-hypothalamus"));
const THYROID = set("endocrine", os("17.4 The Thyroid Gland", "17-4-the-thyroid-gland"));
const PARATHYROID = set("endocrine", os("17.5 The Parathyroid Glands", "17-5-the-parathyroid-glands"));
const ADRENAL = set("endocrine", os("17.6 The Adrenal Glands", "17-6-the-adrenal-glands"));
const ISLETS = set("endocrine", os("17.9 The Endocrine Pancreas", "17-9-the-endocrine-pancreas"));
const PANCREAS = { structure: "pancreas" };

const ENDOCRINE = [
  HORMONES.choice("endo-travel", "b", "physiology", "How do hormones mainly reach the cells they act on?", ["In the bloodstream", "Along nerve fibres", "Through the airways", "Through the digestive tract"], "Hormones travel mostly in the blood and bind to receptors on their target cells."),
  HORMONES.tf("endo-speed", "b", "physiology", "Hormones usually act faster than nerve signals.", false, "The endocrine system is usually slower. Nerve signals act within milliseconds, while hormones have to travel in the blood first."),
  HORMONES.tf("endo-receptor", "b", "physiology", "A hormone acts only on cells that have receptors for it.", true, "Hormones travel all over the body, but only target cells carry the matching receptor."),
  ISLETS.choice("endo-insulin", "b", "function", "Which organ makes insulin?", ["The pancreas", "The thyroid gland", "The spleen", "The urinary bladder"], "Clusters of cells in the pancreas, the pancreatic islets, release insulin into the blood.", PANCREAS),
  ADRENAL.choice("endo-adrenal-site", "b", "location", "Where are the adrenal glands?", ["On top of the kidneys", "In front of the trachea", "Behind the stomach", "At the base of the brain"], "One adrenal gland sits on top of each kidney. They are not in the 3D model.", { structure: "kidney", topic: "system:endocrine" }),
  THYROID.choice("endo-iodine", "i", "physiology", "Which mineral does the thyroid gland need to make its hormones?", ["Iodine", "Iron", "Potassium", "Zinc"], "Iodine atoms are built into the thyroid hormones T3 and T4.", { structure: "thyroid" }),
  ACTION.match("endo-glands", "i", "function", "Match each gland with a hormone it makes.", [["Thyroid gland", "Thyroxine (T4)"], ["Adrenal cortex", "Cortisol"], ["Pancreas", "Insulin"], ["Parathyroid glands", "Parathyroid hormone"]], "Each gland releases its own hormones into the blood."),
  ISLETS.choice("endo-glucagon", "i", "physiology", "What does glucagon do to the level of glucose in the blood?", ["It raises it", "It lowers it", "It has no effect on it", "It removes glucose in the urine"], "Glucagon makes the liver release glucose when the blood level falls. Insulin has the opposite effect.", PANCREAS),
  ACTION.choice("endo-feedback", "i", "physiology", "There is enough of a hormone in the blood, so its gland stops releasing more. What is this called?", ["Negative feedback", "Positive feedback", "Active transport", "A reflex arc"], "In a negative feedback loop, the result of a process holds the process back. It is the most common way hormones are controlled."),
  PARATHYROID.choice("endo-pth", "i", "physiology", "Which hormone is released when blood calcium is too low?", ["Parathyroid hormone", "Calcitonin", "Insulin", "Cortisol"], "Parathyroid hormone raises blood calcium. Calcitonin, from the thyroid, is released when calcium is high."),
  PITUITARY.tf("endo-adh-made", "a", "physiology", "The posterior pituitary makes the antidiuretic hormone (ADH) that it releases.", false, "ADH is made by neurons in the hypothalamus. The posterior pituitary stores and releases it."),
  ISLETS.choice("endo-alpha", "a", "physiology", "Which cells of the pancreatic islets secrete glucagon?", ["Alpha cells", "Beta cells", "Delta cells", "PP cells"], "Alpha cells secrete glucagon, beta cells insulin, delta cells somatostatin and PP cells pancreatic polypeptide.", PANCREAS),
  ADRENAL.choice("endo-aldosterone", "a", "physiology", "Which adrenal hormone makes the body keep sodium and excrete potassium?", ["Aldosterone", "Epinephrine", "Cortisol", "Norepinephrine"], "Aldosterone increases sodium retention and potassium excretion, which raises blood volume and blood pressure."),
  ADRENAL.order("endo-hpa", "a", "physiology", "Put the steps that lead to cortisol release in order.", ["The hypothalamus releases CRH", "The anterior pituitary releases ACTH", "The adrenal cortex releases cortisol"], "This chain is called the hypothalamic–pituitary–adrenal (HPA) axis."),
  ADRENAL.choice("endo-medulla", "a", "physiology", "Which part of the body releases epinephrine in the fight-or-flight response?", ["The adrenal medulla", "The adrenal cortex", "The anterior pituitary", "The thyroid follicles"], "The adrenal medulla releases epinephrine and norepinephrine when the sympathetic nervous system stimulates it."),
];

const LYMPH = set("lymphatic", os("21.1 Anatomy of the Lymphatic and Immune Systems", "21-1-anatomy-of-the-lymphatic-and-immune-systems"));
const LYMPHATIC = [
  LYMPH.tf("lym-return", "b", "function", "Lymphatic vessels return excess fluid from the tissues to the bloodstream.", true, "Tissue fluid that enters the lymphatic vessels is called lymph. It is drained back into large veins."),
  LYMPH.choice("lym-nodes", "b", "function", "What do lymph nodes do?", ["Remove debris and pathogens from lymph", "Make bile", "Pump blood to the skin", "Store urine"], "They are sometimes called the “filters of the lymph”. Immune cells inside them deal with many of the pathogens."),
  LYMPH.choice("lym-tonsils", "b", "location", "Where are the tonsils?", ["In the wall of the throat (pharynx)", "In the wall of the stomach", "Beside the kidneys", "Beneath the diaphragm"], "Tonsils lie along the inner surface of the pharynx and help develop immunity to pathogens that enter by mouth."),
  LYMPH.choice("lym-spleen", "b", "function", "Which organ is sometimes called the “filter of the blood”?", ["The spleen", "The stomach", "The pancreas", "The thyroid gland"], "The spleen removes microbes and dying red blood cells from the blood.", { structure: "spleen" }),
  LYMPH.choice("lym-marrow", "b", "location", "Where do the immune system’s B cells and T cells first develop?", ["In bone marrow", "In the stomach", "In the lungs", "In the kidneys"], "Both start in the bone marrow. B cells mature there, and T cells move on to the thymus."),
  LYMPH.choice("lym-tcells", "i", "physiology", "Where do T cells mature?", ["In the thymus", "In the spleen", "In the liver", "In the tonsils"], "T cells start in the bone marrow, then move to the thymus to mature. B cells mature in the bone marrow."),
  LYMPH.tf("lym-pump", "i", "physiology", "The heart pumps lymph through the lymphatic vessels.", false, "Lymph is moved by the body’s own movements, by contracting skeletal muscles and by breathing."),
  LYMPH.choice("lym-primary", "i", "terminology", "Which two are the primary lymphoid organs, where lymphocytes mature?", ["Bone marrow and thymus", "Spleen and lymph nodes", "Tonsils and spleen", "Liver and lymph nodes"], "Lymphocytes mature in the bone marrow (B cells) and the thymus (T cells). The spleen and lymph nodes are secondary lymphoid organs."),
  LYMPH.order("lym-path", "i", "physiology", "Follow a drop of tissue fluid back to the blood.", ["It enters a lymphatic capillary", "It flows through larger lymphatic vessels", "It reaches a lymphatic duct", "It drains into a subclavian vein"], "The ducts empty near the junction of the jugular and subclavian veins, returning the fluid to the circulation."),
  LYMPH.choice("lym-thoracic", "a", "relationships", "Into which vessel does the thoracic duct drain?", ["The left subclavian vein", "The right subclavian vein", "The aorta", "The hepatic portal vein"], "The thoracic duct drains most of the body. The smaller right lymphatic duct drains into the right subclavian vein."),
  LYMPH.choice("lym-right-duct", "a", "relationships", "Which region does the right lymphatic duct drain?", ["The right side of the head and thorax, and the right upper limb", "Both lower limbs", "The whole right half of the body", "The abdomen and pelvis"], "Everything else drains through the thoracic duct, so the two sides are not symmetrical."),
  LYMPH.choice("lym-lacteals", "a", "physiology", "What do the lacteals of the small intestine carry?", ["Fats and fat-soluble vitamins from food", "Bile from the liver", "Urine from the kidneys", "Air from swallowing"], "Lacteals are lymphatic capillaries. Dietary fats travel through them to the bloodstream.", { structure: "small_intestine", topic: "system:lymphatic" }),
  LYMPH.short("lym-cisterna", "a", "terminology", "The thoracic duct begins as a sac-like chamber just beneath the diaphragm. What is the chamber called?", ["Cisterna chyli"], "The cisterna chyli receives lymph from the lower abdomen, pelvis and lower limbs."),
];

const LAYERS = set("integumentary", os("5.1 Layers of the Skin", "5-1-layers-of-the-skin"));
const GLANDS = set("integumentary", os("5.2 Accessory Structures of the Skin", "5-2-accessory-structures-of-the-skin"));
const SKIN = set("integumentary", os("5.3 Functions of the Integumentary System", "5-3-functions-of-the-integumentary-system"));
const ON_SKIN = { structure: "skin" };
const INTEGUMENTARY = [
  SKIN.tf("int-vitd", "b", "function", "Sunlight on the skin helps the body make vitamin D.", true, "The epidermis synthesises vitamin D when it is exposed to UV radiation.", ON_SKIN),
  SKIN.choice("int-sweat", "b", "function", "How does sweating help when you are hot?", ["Evaporating sweat cools the body", "It brings oxygen into the skin", "It warms the blood", "It makes the skin thicker"], "As sweat evaporates from the surface of the skin, it carries heat away from the body.", ON_SKIN),
  LAYERS.order("int-layers", "b", "location", "Order the layers from the surface inwards.", ["Epidermis", "Dermis", "Hypodermis"], "The epidermis is outermost. The hypodermis lies beneath the dermis and is mainly loose connective and fatty tissue.", ON_SKIN),
  LAYERS.choice("int-melanin", "b", "function", "What does melanin help to protect the skin from?", ["Ultraviolet (UV) radiation", "Cold air", "Bacteria in sweat", "Loss of hair"], "Melanin gives skin and hair their colour and helps protect living cells from UV damage.", ON_SKIN),
  LAYERS.choice("int-melanocyte", "i", "terminology", "Which cells make melanin?", ["Melanocytes", "Keratinocytes", "Merkel cells", "Red blood cells"], "Melanocytes are scattered through the stratum basale, the deepest layer of the epidermis.", ON_SKIN),
  GLANDS.choice("int-sebaceous", "i", "function", "Which glands release the oil (sebum) that lubricates skin and hair?", ["Sebaceous glands", "Eccrine sweat glands", "Salivary glands", "Adrenal glands"], "Most sebaceous glands are associated with hair follicles. Sebum keeps the surface layer pliable and helps waterproof it.", ON_SKIN),
  SKIN.choice("int-dilate", "i", "physiology", "What happens to the small arteries of the dermis when the body is too warm?", ["They dilate, so heat can leave through the skin", "They constrict, to keep heat inside", "They close permanently", "They fill with sweat"], "More warm blood flows near the surface and loses its heat to the surroundings. In the cold, the vessels constrict.", ON_SKIN),
  LAYERS.choice("int-thick", "i", "location", "Where on the body is “thick skin”, with its fifth layer, found?", ["On the palms and soles", "On the eyelids", "On the scalp", "On the abdomen"], "Thick skin has an extra layer, the stratum lucidum. Most of the body is covered by thin skin.", ON_SKIN),
  LAYERS.order("int-strata", "a", "relationships", "Order the layers of thin skin’s epidermis from deep to superficial.", ["Stratum basale", "Stratum spinosum", "Stratum granulosum", "Stratum corneum"], "New cells form in the stratum basale and are pushed towards the surface.", ON_SKIN),
  LAYERS.choice("int-merkel", "a", "physiology", "Which cells in the epidermis act as touch receptors?", ["Merkel cells", "Melanocytes", "Langerhans cells", "Keratinocytes"], "Merkel cells stimulate sensory nerves, and the brain perceives this as touch. Langerhans cells engulf bacteria and damaged cells.", ON_SKIN),
  GLANDS.choice("int-eccrine", "a", "physiology", "Which sweat glands mainly serve temperature control?", ["Eccrine glands", "Apocrine glands", "Sebaceous glands", "Salivary glands"], "Eccrine glands produce a watery (hypotonic) sweat. Apocrine glands are usually associated with hair follicles in the armpits and genital regions.", ON_SKIN),
  LAYERS.choice("int-reticular", "a", "relationships", "Which layer of the dermis lies deeper, with dense bundles of collagen fibres?", ["The reticular layer", "The papillary layer", "The stratum lucidum", "The stratum granulosum"], "The papillary layer lies above it and reaches into the epidermis with its papillae.", ON_SKIN),
  LAYERS.choice("int-langerhans", "a", "physiology", "Which cells in the epidermis engulf bacteria and damaged cells?", ["Langerhans cells", "Melanocytes", "Merkel cells", "Red blood cells"], "Langerhans cells are a type of dendritic cell that works as a macrophage in the stratum spinosum.", ON_SKIN),
  LAYERS.short("int-lucidum", "a", "terminology", "Thick skin has one layer that thin skin does not. Name it.", ["Stratum lucidum", "Lucidum"], "The stratum lucidum lies between the stratum corneum and the stratum granulosum.", ON_SKIN),
];

const TRANSPORT = set("urinary", os("25.2 Gross Anatomy of Urine Transport", "25-2-gross-anatomy-of-urine-transport"));
const KIDNEY = set("urinary", os("25.3 Gross Anatomy of the Kidney", "25-3-gross-anatomy-of-the-kidney"));
const BALANCE = set("urinary", os("25.10 The Urinary System and Homeostasis", "25-10-the-urinary-system-and-homeostasis"));
const IN_KIDNEY = { structure: "kidney" };
const IN_BLADDER = { structure: "urinary_bladder" };
const URINARY = [
  TRANSPORT.order("uri-path", "b", "physiology", "Follow urine out of the body.", ["Kidney", "Ureter", "Bladder", "Urethra"], "The kidneys make urine, the ureters carry it to the bladder, and it leaves through the urethra.", IN_BLADDER),
  TRANSPORT.choice("uri-ureter", "b", "function", "What does a ureter do?", ["Carries urine from a kidney to the bladder", "Carries blood to a kidney", "Filters the blood", "Carries urine out of the body"], "The bladder collects urine from both ureters. The urethra is the tube that leads out of the body.", IN_KIDNEY),
  TRANSPORT.choice("uri-peristalsis", "i", "physiology", "How does urine move down the ureters?", ["Waves of muscle contraction push it", "Only gravity pulls it", "The heart pumps it", "Each breath pushes it"], "Peristalsis propels urine into the bladder, without the aid of gravity.", IN_KIDNEY),
  TRANSPORT.short("uri-micturition", "i", "terminology", "“Micturition” is the proper term for which everyday process?", ["Urination", "Voiding", "Urinating", "Passing urine", "Peeing"], "Stretch receptors in the bladder wall start the micturition reflex.", IN_BLADDER),
  BALANCE.choice("uri-epo", "i", "relationships", "The kidneys release erythropoietin (EPO). What does it do?", ["Stimulates red blood cell formation in bone marrow", "Raises the blood glucose level", "Makes the stomach release acid", "Slows the heart"], "The kidneys make about 85 percent of the EPO in the blood.", IN_KIDNEY),
  KIDNEY.choice("uri-cortex", "i", "location", "In a section through a kidney, what is the outer region called?", ["The renal cortex", "The renal medulla", "The renal pelvis", "The hilum"], "The cortex is the outer region and the medulla the inner one.", IN_KIDNEY),
  KIDNEY.order("uri-drain", "a", "physiology", "Follow urine from the kidney tissue to the ureter.", ["Papilla", "Calyces", "Renal pelvis", "Ureter"], "The papillae release urine into the calyces, which form the renal pelvis. The pelvis funnels it into the ureter.", IN_KIDNEY),
  TRANSPORT.choice("uri-reflex", "a", "physiology", "Stretch receptors in the bladder wall signal which region of the spinal cord to start the reflex?", ["The sacral region", "The cervical region", "The upper thoracic region", "The upper lumbar region"], "The sacral spinal cord generates the spinal reflex for urination.", IN_BLADDER),
  BALANCE.order("uri-raas", "a", "physiology", "Blood pressure falls. Put the hormone response in order.", ["The kidneys release renin", "Angiotensin II forms and narrows blood vessels", "The adrenal cortex releases aldosterone", "The kidneys reabsorb more sodium and water"], "This renin–angiotensin–aldosterone system raises blood pressure and blood volume.", IN_KIDNEY),
  BALANCE.choice("uri-adh", "a", "physiology", "Where in the kidney does antidiuretic hormone (ADH) regulate water recovery?", ["In the collecting ducts", "In the renal artery", "In the renal pelvis", "In the capsule"], "ADH acts on water channels (aquaporins) in the collecting ducts, so less water is lost in the urine.", IN_KIDNEY),
  TRANSPORT.tf("uri-sphincter", "a", "physiology", "The external urinary sphincter is skeletal muscle under voluntary control.", true, "The internal sphincter is smooth muscle and involuntary. The external one, below it, can be controlled at will.", IN_BLADDER),
];

/** Text questions. Questions on the models themselves are made in fromContent.ts, for the body that has the structure. */
const TESTES = set("reproductive", os("27.1 Anatomy and Physiology of the Testicular Reproductive System", "27-1-anatomy-and-physiology-of-the-testicular-reproductive-system"));
const OVARIES = set("reproductive", os("27.2 Anatomy and Physiology of the Ovarian Reproductive System", "27-2-anatomy-and-physiology-of-the-ovarian-reproductive-system"));
const REPRODUCTIVE = [
  TESTES.choice("rep-sperm", "b", "function", "Where are sperm made?", ["In the testes", "In the prostate gland", "In the urinary bladder", "In the seminal vesicles"], "The testes make both sperm and hormones such as testosterone."),
  OVARIES.choice("rep-ovulation", "b", "terminology", "What is ovulation?", ["The release of an oocyte (egg cell) from the ovary", "The shedding of the lining of the uterus", "The joining of egg and sperm", "The growth of the placenta"], "Ovulation occurs roughly once every 28 days during the reproductive years."),
  OVARIES.choice("rep-ovaries", "b", "function", "Which organs release oocytes (egg cells)?", ["The ovaries", "The kidneys", "The uterus", "The adrenal glands"], "The ovaries are the female gonads. They also secrete hormones, including estrogen."),
  OVARIES.choice("rep-uterus", "b", "function", "Which organ nourishes and supports a growing embryo?", ["The uterus", "The ovary", "The bladder", "The small intestine"], "The uterus is a muscular organ. Its lowest, narrow part is the cervix."),
  TESTES.tf("rep-testosterone", "b", "function", "The testes make testosterone as well as sperm.", true, "Testosterone is produced by cells that lie between the sperm-forming tubules."),
  OVARIES.tf("rep-cervix", "b", "location", "The cervix is the narrow lower part of the uterus.", true, "It projects into the vagina."),
  TESTES.choice("rep-epididymis", "i", "function", "Where do newly formed sperm continue to mature?", ["In the epididymis", "In the prostate gland", "In the urethra", "In the seminal vesicle"], "Sperm cannot yet move by themselves when they leave the testis. They mature in the epididymis, a coiled tube attached to it."),
  OVARIES.choice("rep-fertilisation", "i", "location", "Where does fertilisation usually take place?", ["In the uterine tube", "In the ovary", "In the cervix", "In the vagina"], "It often happens in the middle region of the tube, the ampulla."),
  OVARIES.choice("rep-endometrium", "i", "terminology", "What is the innermost layer of the uterus called?", ["The endometrium", "The myometrium", "The perimetrium", "The epidermis"], "Part of the endometrium is shed during menstruation. The myometrium is the muscular middle layer."),
  OVARIES.match("rep-uterus-layers", "i", "relationships", "Match each layer of the uterus with its description.", [["Perimetrium", "Outer covering"], ["Myometrium", "Thick smooth muscle that contracts"], ["Endometrium", "Innermost lining"]], "From outside to inside: perimetrium, myometrium, endometrium."),
  TESTES.choice("rep-semen", "i", "function", "Which glands add fluid to sperm to create semen?", ["The seminal vesicles and the prostate gland", "The kidneys and the bladder", "The thyroid and parathyroid glands", "The adrenal glands"], "The seminal vesicles, the prostate and the small bulbourethral glands produce the bulk of semen."),
  TESTES.tf("rep-temperature", "i", "physiology", "Sperm production works best slightly below core body temperature.", true, "It is more efficient at 2 to 4 °C below core temperature, which is why the testes are held in the scrotum."),
  TESTES.order("rep-sperm-path", "a", "physiology", "Follow sperm from where they form.", ["Seminiferous tubules", "Epididymis", "Ductus deferens", "Ejaculatory duct"], "Sperm form in the seminiferous tubules, mature in the epididymis and leave through the ductus deferens."),
  TESTES.choice("rep-leydig", "a", "physiology", "Which cells of the testis produce testosterone?", ["Leydig cells", "Sertoli cells", "Spermatogonia", "Spermatids"], "Leydig (interstitial) cells lie between the seminiferous tubules. Sertoli cells support the developing sperm."),
  OVARIES.choice("rep-lh", "a", "physiology", "A surge of which hormone triggers ovulation?", ["Luteinising hormone (LH)", "Insulin", "Thyroxine", "Antidiuretic hormone (ADH)"], "The LH surge leads to ovulation of the dominant follicle."),
  OVARIES.order("rep-cycle", "a", "physiology", "Put these events in the ovary in order.", ["A dominant follicle matures", "LH surges", "The oocyte is released", "The empty follicle becomes the corpus luteum"], "The corpus luteum then produces large amounts of progesterone."),
  OVARIES.choice("rep-corpus", "a", "physiology", "Which hormone does the corpus luteum produce in large amounts?", ["Progesterone", "Luteinising hormone (LH)", "Insulin", "Oxytocin"], "Progesterone is critical for establishing and maintaining pregnancy."),
  OVARIES.short("rep-myometrium", "a", "terminology", "Name the thick smooth-muscle layer of the uterus responsible for its contractions.", ["Myometrium"], "The myometrium lies between the perimetrium and the endometrium."),
];

export const CURATED_GLANDS = [...ENDOCRINE, ...LYMPHATIC, ...INTEGUMENTARY, ...URINARY, ...REPRODUCTIVE];
