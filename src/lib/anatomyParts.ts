// Every structure in Visual Study. Ids match the mesh names written by scripts/build-anatomy.py.

export type Layer = "bones" | "muscles" | "tissue";
export type View = "front" | "back" | "side" | "inner" | "below" | "above" | "corner" | "back-corner";

export interface Part {
  id: string;
  name: string;
  layer: Layer;
  /** Where the camera looks from. */
  view: View;
  what: string;
  /** Why a nurse cares. */
  why: string;
  /** Other answers that count as right. */
  also: string[];
}

const list: Part[] = [];
const add =
  (layer: Layer) =>
  (id: string, name: string, view: View, what: string, why: string, also: string[] = []) => {
    list.push({ id, name, layer, view, what, why, also });
  };

const bone = add("bones");
bone("frontal", "frontal bone", "front", "Forms the forehead and the roof of the eye sockets.", "A hard hit here can injure the frontal lobe: watch for changes in personality or judgment.");
bone("parietal", "parietal bone", "side", "The pair that forms the top and sides of the skull.", "In newborns they meet the frontal bone at the anterior fontanelle. Sunken can mean dehydration, bulging can mean raised pressure.");
bone("temporal", "temporal bone", "side", "Forms the side of the skull around the ear.", "Bruising behind the ear (Battle sign) points to a basilar skull fracture.");
bone("occipital", "occipital bone", "back", "Forms the back and base of the skull. The spinal cord passes through its large opening, the foramen magnum.", "A common pressure injury site in patients lying on their back, especially infants.");
bone("zygomatic", "zygomatic bone", "corner", "The cheekbone.", "Often broken in falls and assaults. Check vision and eye movement too.", ["zygoma", "cheekbone", "cheek bone"]);
bone("maxilla", "maxilla", "front", "The upper jaw. It holds the upper teeth and forms most of the hard palate.", "If its two halves don't fuse before birth, the baby has a cleft palate, which affects feeding.", ["upper jaw"]);
bone("mandible", "mandible", "corner", "The lower jaw, and the only skull bone that moves freely.", "Lifting it forward (jaw thrust) opens the airway when a neck injury is suspected.", ["lower jaw", "jawbone"]);
bone("nasal", "nasal bone", "front", "Two small bones that form the bridge of the nose.", "The most commonly fractured facial bones.");
bone("sphenoid", "sphenoid bone", "front", "A butterfly-shaped bone across the middle of the skull. It touches every other cranial bone.", "It cradles the pituitary gland. After surgery through it, clear nasal drainage may be a CSF leak.");
bone("ethmoid", "ethmoid bone", "corner", "A light, spongy bone between the eyes that forms the roof of the nose.", "If it may be fractured, never pass a tube through the nose: it could enter the skull.");
bone("vomer", "vomer", "front", "A thin blade that forms the lower back part of the nasal septum.", "Together with the ethmoid and cartilage, it divides the nose in two.");
bone("lacrimal", "lacrimal bone", "corner", "The smallest facial bone, in the inner corner of each eye socket.", "Tears drain past it into the nose, which is why your nose runs when you cry.");
bone("palatine", "palatine bone", "below", "Forms the back of the hard palate.", "Check the hard palate when you assess for jaundice in patients with darker skin.");
bone("concha", "inferior nasal concha", "front", "A curled shelf on the side wall of the nose that warms and moistens air.", "Aim nasal tubes along the floor of the nose, under this shelf, to avoid bleeding.", ["inferior concha", "inferior turbinate", "inferior nasal turbinate", "inferior nasal conchae"]);
bone("teeth", "teeth", "front", "Adults have up to 32.", "Check for loose teeth and dentures before any airway procedure.", ["tooth"]);
bone("hyoid", "hyoid bone", "corner", "A U-shaped bone in the neck that touches no other bone.", "It anchors the tongue and moves when you swallow.");

bone("atlas", "atlas", "back-corner", "C1, the ring that holds up the skull. It lets you nod yes.", "Suspected neck injury: keep the head and neck still until it is cleared.", ["c1", "atlas c1"]);
bone("axis", "axis", "back-corner", "C2. Its peg (the dens) lets the head turn to say no.", "A break here can threaten breathing, so the airway comes first.", ["c2", "axis c2"]);
bone("cervical", "cervical vertebrae", "side", "The neck has 7: C1 to C7. C3 to C7 are highlighted here.", "C3, C4 and C5 keep the diaphragm alive. Injuries at or above C4 often need a ventilator.", ["cervical vertebra", "cervical spine", "c spine"]);
bone("thoracic", "thoracic vertebrae", "side", "T1 to T12. Each one joins a pair of ribs.", "Injuries at T6 or above put patients at risk for autonomic dysreflexia.", ["thoracic vertebra", "thoracic spine", "t spine"]);
bone("lumbar", "lumbar vertebrae", "side", "L1 to L5, the largest vertebrae. They carry most of the body's weight.", "Lumbar punctures are done around L3 to L4, below the end of the spinal cord.", ["lumbar vertebra", "lumbar spine", "l spine"]);
bone("sacrum", "sacrum", "back", "Five fused vertebrae that lock the spine to the pelvis.", "A top pressure injury site in patients lying on their back.", ["sacral vertebrae", "sacral spine"]);

bone("manubrium", "manubrium", "front", "The top part of the breastbone.", "Where it meets the body of the sternum (angle of Louis) marks the 2nd rib. Count down from there for heart sounds.");
bone("sternum", "body of the sternum", "front", "The long middle part of the breastbone.", "CPR compressions go on its lower half.", ["sternum", "body of sternum", "sternal body", "breastbone", "gladiolus"]);
bone("xiphoid", "xiphoid process", "front", "The small tip at the bottom of the breastbone.", "Never press on it during CPR: it can break off and cut the liver.", ["xiphoid"]);
bone("true-ribs", "true ribs", "corner", "Ribs 1 to 7. Each joins the sternum through its own cartilage.", "Painful broken ribs cause shallow breathing, which can lead to pneumonia. Control pain and encourage deep breaths.", ["true rib"]);
bone("false-ribs", "false ribs", "corner", "Ribs 8 to 10 share the cartilage of rib 7. (Ribs 11 and 12 also count as false ribs.)", "Fractures here can injure the liver on the right or the spleen on the left.", ["false rib"]);
bone("floating-ribs", "floating ribs", "back", "Ribs 11 and 12. Their front ends attach to nothing.", "The kidneys sit just under them. Tap here to check for CVA tenderness.", ["floating rib"]);

bone("clavicle", "clavicle", "front", "The collarbone. It props the shoulder away from the chest.", "The bone most often broken at birth. Look for an arm that does not move like the other.", ["collarbone", "collar bone"]);
bone("scapula", "scapula", "back", "The shoulder blade.", "A winged scapula suggests injury to the long thoracic nerve.", ["shoulder blade"]);
bone("humerus", "humerus", "front", "The long bone of the upper arm.", "A mid-shaft break can injure the radial nerve: check for wrist drop.");
bone("radius", "radius", "front", "The forearm bone on the thumb side.", "The radial pulse is felt over its lower end. A fall on an outstretched hand can break it (Colles fracture).");
bone("ulna", "ulna", "back", "The forearm bone on the little-finger side. Its top end is the point of the elbow.", "The elbow tip is a pressure injury site in patients on bed rest.");

bone("scaphoid", "scaphoid", "front", "The boat-shaped wrist bone below the thumb.", "The most often fractured wrist bone. Pain in the anatomical snuffbox is treated as a fracture until ruled out.");
bone("lunate", "lunate", "front", "A moon-shaped bone in the middle of the near row of the wrist.", "The wrist bone that dislocates most often.");
bone("triquetrum", "triquetrum", "back", "A three-sided bone on the little-finger side of the wrist.", "It sits right behind the pisiform.", ["triquetral"]);
bone("pisiform", "pisiform", "front", "A pea-shaped bone you can feel on the little-finger side of the palm.", "The ulnar nerve and artery run beside it.");
bone("trapezium", "trapezium", "front", "The wrist bone at the base of the thumb.", "Remember: trapezium supports the thumb. It is a classic spot for arthritis.");
bone("trapezoid", "trapezoid", "front", "A small wedge at the base of the index finger.", "It sits between the trapezium and the capitate.");
bone("capitate", "capitate", "front", "The largest wrist bone, right in the center.", "It lines up with the middle finger.");
bone("hamate", "hamate", "front", "The wrist bone with a hook, at the base of the ring and little fingers.", "Its hook can break when gripping a bat or racket.");
bone("metacarpals", "metacarpals", "front", "The five bones of the palm.", "A boxer's fracture is a break near the head of the 5th one.", ["metacarpal"]);
bone("finger-phalanges", "phalanges", "front", "The finger bones: two in the thumb, three in each other finger.", "Check capillary refill here after any arm cast or injury.", ["phalanx", "finger phalanges", "phalanges of the hand"]);

bone("hip-bone", "hip bone", "corner", "The ilium, ischium and pubis fused into one.", "Pelvic fractures can hide massive bleeding: watch for falling blood pressure and a fast pulse.", ["hip", "coxal bone", "os coxae", "innominate bone", "pelvis", "pelvic bone"]);
bone("femur", "femur", "front", "The thigh bone, the longest and strongest bone in the body.", "Hip fracture clue: the leg is shortened and turned outward. Watch for fat embolism after a break.", ["thigh bone", "thighbone"]);
bone("patella", "patella", "front", "The kneecap. It sits inside the quadriceps tendon.", "Tap the tendon just below it to test the knee-jerk reflex.", ["kneecap", "knee cap"]);
bone("tibia", "tibia", "front", "The shinbone. It carries the weight of the lower leg.", "A main site for intraosseous access. Fractures here are a leading cause of compartment syndrome.", ["shinbone", "shin bone"]);
bone("fibula", "fibula", "side", "The thin bone on the outside of the lower leg.", "Pressure on the nerve near its top, such as from a tight cast, causes foot drop.");

bone("talus", "talus", "corner", "The ankle bone that passes the weight of the leg onto the foot.", "It has a poor blood supply, so fractures heal slowly.", ["ankle bone"]);
bone("calcaneus", "calcaneus", "side", "The heel bone, the largest bone in the foot.", "Float the heels off the bed: this is a top pressure injury site.", ["heel bone"]);
bone("navicular", "navicular", "inner", "The boat-shaped bone on the inner side of the foot.", "The dorsalis pedis pulse is felt near it, on top of the foot.");
bone("cuboid", "cuboid", "side", "The cube-shaped bone on the outer side of the foot.", "It sits between the heel bone and the 4th and 5th metatarsals.");
bone("cuneiform-medial", "medial cuneiform", "above", "The largest cuneiform, in line with the big toe.", "There are three cuneiforms: medial, intermediate, lateral.", ["first cuneiform"]);
bone("cuneiform-intermediate", "intermediate cuneiform", "above", "The smallest cuneiform, in line with the 2nd toe.", "It sits back from its neighbors, which locks the 2nd metatarsal in place.", ["middle cuneiform", "second cuneiform"]);
bone("cuneiform-lateral", "lateral cuneiform", "above", "The cuneiform in line with the 3rd toe.", "It sits right beside the cuboid.", ["third cuneiform"]);
bone("metatarsals", "metatarsals", "above", "The five long bones of the foot.", "The 5th one often breaks when an ankle rolls inward.", ["metatarsal"]);
bone("toe-phalanges", "phalanges", "above", "The toe bones: two in the big toe, three in each other toe.", "Teach patients with diabetes to check their feet, and between the toes, every day.", ["phalanx", "toe phalanges", "phalanges of the foot"]);

const muscle = add("muscles");
muscle("temporalis", "temporalis", "side", "A fan on the side of the head that closes the jaw.", "Clench your teeth and you can feel it at your temple. Testing it checks cranial nerve V.", ["temporal"]);
muscle("masseter", "masseter", "side", "The strong chewing muscle at the angle of the jaw.", "A rigid jaw after anesthesia can be an early sign of malignant hyperthermia.");
muscle("sternocleidomastoid", "sternocleidomastoid", "corner", "Turns the head to the opposite side.", "If you see it working at rest, the patient is struggling to breathe. It also tests cranial nerve XI.", ["scm"]);
muscle("platysma", "platysma", "corner", "A thin sheet just under the skin of the neck. It pulls the corners of the mouth down.", "It is supplied by the facial nerve (VII).");
muscle("scalenes", "scalenes", "corner", "Three muscles on the side of the neck that lift the first two ribs.", "Another accessory breathing muscle: seeing it work is a sign of respiratory distress.", ["scalene"]);
muscle("sternohyoid", "sternohyoid", "front", "A strap from the breastbone to the hyoid that pulls the hyoid down after a swallow.", "One of the strap muscles in front of the thyroid gland.");
muscle("digastric", "digastric", "corner", "A two-bellied muscle under the chin that opens the mouth.", "It also lifts the hyoid during a swallow.");
muscle("mylohyoid", "mylohyoid", "below", "Forms the floor of the mouth.", "It lifts the floor of the mouth at the start of a swallow.");
muscle("splenius-capitis", "splenius capitis", "back", "A strap at the back of the neck that turns and extends the head.", "Often tight and sore with poor posture.", ["splenius"]);

muscle("pectoralis-major", "pectoralis major", "front", "The large chest muscle. It pulls the arm in and across.", "Removed in a radical mastectomy, which limits arm movement.", ["pec major"]);
muscle("pectoralis-minor", "pectoralis minor", "front", "A smaller muscle under pec major that pulls the shoulder blade forward and down.", "Surgeons use it to number the levels of the armpit lymph nodes.", ["pec minor"]);
muscle("serratus-anterior", "serratus anterior", "side", "The saw-toothed muscle on the side of the ribs. It holds the shoulder blade against the chest.", "If its nerve is hurt, the shoulder blade wings out.");
muscle("external-intercostals", "external intercostals", "corner", "Muscles between the ribs that lift them to breathe in.", "Skin pulling in between the ribs (retractions) means hard work of breathing.", ["external intercostal", "intercostals"]);
muscle("diaphragm", "diaphragm", "front", "The dome under the lungs, and the main muscle of breathing.", "Its nerve comes from C3 to C5: C3, 4, 5 keep the diaphragm alive.");
muscle("rectus-abdominis", "rectus abdominis", "front", "The two straight columns of the abs. They bend the trunk forward.", "They can separate in pregnancy (diastasis recti). Teach patients to splint with a pillow when coughing after surgery.", ["abs", "rectus abdominus"]);
muscle("external-oblique", "external oblique", "corner", "The outer layer on the side of the abdomen. It twists and bends the trunk.", "Its lower edge forms the inguinal ligament, near where hernias appear.", ["external obliques", "external abdominal oblique"]);

muscle("trapezius", "trapezius", "back", "The kite-shaped muscle of the upper back. It shrugs the shoulders.", "Ask for a shoulder shrug against your hands to test cranial nerve XI.", ["traps", "trap"]);
muscle("latissimus-dorsi", "latissimus dorsi", "back", "The widest back muscle. It pulls the arm down and back.", "It does the work when a patient pushes up on crutches.", ["lats", "lat"]);
muscle("rhomboids", "rhomboids", "back", "Two muscles that pull the shoulder blades together.", "They sit under the trapezius.", ["rhomboid"]);
muscle("levator-scapulae", "levator scapulae", "back", "Lifts the shoulder blade.", "A usual suspect in a stiff neck from stress or screens.", ["levator scapula"]);
muscle("erector-spinae", "erector spinae", "back", "Long columns beside the spine that keep you upright.", "Lift with your legs, not these: back strain is a common nursing injury.");

muscle("deltoid", "deltoid", "side", "The cap of the shoulder. It lifts the arm out to the side.", "IM vaccine site: 2 to 3 finger widths below the acromion, usually 1 mL or less.", ["delt", "delts"]);
muscle("supraspinatus", "supraspinatus", "back", "Sits above the spine of the shoulder blade and starts lifting the arm sideways.", "The rotator cuff muscle that tears most often.");
muscle("infraspinatus", "infraspinatus", "back", "Sits below the spine of the shoulder blade and turns the arm outward.", "Part of the rotator cuff. Remember SITS: supraspinatus, infraspinatus, teres minor, subscapularis.");
muscle("teres-minor", "teres minor", "back", "A narrow rotator cuff muscle that turns the arm outward.", "The T in SITS.");
muscle("subscapularis", "subscapularis", "front", "Covers the front of the shoulder blade and turns the arm inward.", "The only rotator cuff muscle on the front side.");
muscle("teres-major", "teres major", "back", "Pulls the arm in and turns it inward.", "Not part of the rotator cuff, although it sits next to teres minor.");
muscle("biceps-brachii", "biceps brachii", "front", "Bends the elbow and turns the palm up.", "Feel the brachial pulse just to the inner side of its tendon. Reflex: C5 to C6.", ["biceps", "bicep"]);
muscle("brachialis", "brachialis", "front", "Lies under the biceps. The strongest elbow bender.", "The brachial artery runs along it.");
muscle("triceps-brachii", "triceps brachii", "back", "The three-headed muscle that straightens the elbow.", "Crutch walking and wheelchair transfers need strong triceps. Reflex: C6 to C7.", ["triceps", "tricep"]);

muscle("brachioradialis", "brachioradialis", "front", "Runs down the thumb side of the forearm and helps bend the elbow.", "Its reflex is tested just above the wrist: C5 to C6.");
muscle("pronator-teres", "pronator teres", "front", "Turns the palm down.", "The median nerve passes between its two heads.");
muscle("flexor-carpi-radialis", "flexor carpi radialis", "front", "Bends the wrist toward the thumb side.", "Feel the radial pulse just to the thumb side of its tendon.", ["fcr"]);
muscle("palmaris-longus", "palmaris longus", "front", "A thin muscle with a long tendon down the middle of the wrist.", "Some people are born without it. Surgeons can use it as a tendon graft.");
muscle("flexor-carpi-ulnaris", "flexor carpi ulnaris", "inner", "Bends the wrist toward the little-finger side.", "The ulnar pulse is felt beside its tendon.", ["fcu"]);
muscle("extensor-digitorum", "extensor digitorum", "back", "Straightens the fingers.", "Weakness here with wrist drop points to a radial nerve injury.");
muscle("supinator", "supinator", "back", "Wraps the upper radius and turns the palm up.", "Remember: you supinate to hold a bowl of soup.");

muscle("gluteus-maximus", "gluteus maximus", "back", "The largest muscle in the body. It powers standing up and climbing.", "Avoid IM injections here: the sciatic nerve runs underneath.", ["glute max"]);
muscle("gluteus-medius", "gluteus medius", "side", "Keeps the pelvis level when you stand on one leg.", "The ventrogluteal site is here: a preferred IM site for adults, away from big nerves and vessels.", ["glute med"]);
muscle("gluteus-minimus", "gluteus minimus", "side", "The deepest of the three glutes.", "It sits under gluteus medius, also part of the ventrogluteal site.", ["glute min"]);
muscle("piriformis", "piriformis", "back", "Crosses from the sacrum to the femur and turns the hip outward.", "When tight, it can press on the sciatic nerve and send pain down the leg.");
muscle("tensor-fasciae-latae", "tensor fasciae latae", "side", "A small muscle at the front of the hip that tightens the iliotibial band.", "It helps flex and steady the hip.", ["tfl", "tensor fascia lata", "tensor fascia latae"]);
muscle("psoas-major", "psoas major", "front", "Runs from the lower spine to the femur and lifts the thigh.", "Pain when the right hip is stretched back (psoas sign) can mean appendicitis.", ["psoas"]);
muscle("iliacus", "iliacus", "front", "Fills the inside of the hip bone. It joins the psoas to form the iliopsoas.", "Long bed rest and sitting shorten it, causing hip flexion contractures.");
muscle("levator-ani", "levator ani", "below", "The main muscle of the pelvic floor.", "Kegel exercises strengthen it to help with leaking urine after childbirth.", ["pelvic floor"]);

muscle("rectus-femoris", "rectus femoris", "front", "The front quad muscle. It crosses both the hip and the knee.", "An IM site on the front of the thigh that patients can reach themselves.");
muscle("vastus-lateralis", "vastus lateralis", "side", "The outer quad muscle.", "The preferred IM site for infants. Epinephrine auto-injectors go here too.");
muscle("vastus-medialis", "vastus medialis", "front", "The teardrop-shaped inner quad muscle above the knee.", "It wastes quickly after knee injury or surgery.");
muscle("vastus-intermedius", "vastus intermedius", "front", "The quad muscle hidden under rectus femoris.", "Quad sets on bed rest keep all four quads working and help blood return.");
muscle("sartorius", "sartorius", "front", "The longest muscle in the body. It crosses the thigh like a sash.", "It forms one edge of the femoral triangle, where you find the femoral pulse.");
muscle("gracilis", "gracilis", "inner", "A thin strap down the inner thigh.", "Often used as a graft in reconstructive surgery.");
muscle("adductors", "adductors", "front", "A group that pulls the thighs together.", "After a posterior hip replacement, patients must not cross their legs.", ["adductor", "adductor group", "hip adductors"]);
muscle("biceps-femoris", "biceps femoris", "back", "The outer hamstring.", "All hamstrings bend the knee, and they help extend the hip.");
muscle("semitendinosus", "semitendinosus", "back", "An inner hamstring with a long, cord-like tendon.", "Its tendon is often used to rebuild a torn ACL.");
muscle("semimembranosus", "semimembranosus", "back", "The deeper inner hamstring.", "A Baker cyst forms behind the knee beside its tendon.");

muscle("gastrocnemius", "gastrocnemius", "back", "The two-headed calf muscle.", "Calf pain, warmth and swelling on one side can be a DVT. Do not massage it.", ["gastroc"]);
muscle("soleus", "soleus", "back-corner", "A flat calf muscle under gastrocnemius.", "It pumps blood back to the heart. Ankle pumps help prevent clots.");
muscle("tibialis-anterior", "tibialis anterior", "front", "Runs beside the shin and lifts the foot.", "Weakness causes foot drop, a fall risk.", ["tib anterior", "anterior tibialis"]);
muscle("tibialis-posterior", "tibialis posterior", "back", "The deepest calf muscle. It supports the arch of the foot.", "The posterior tibial pulse is felt behind the inner ankle, near its tendon.", ["tib posterior", "posterior tibialis"]);
muscle("fibularis-longus", "fibularis longus", "side", "Runs down the outer leg and turns the sole outward.", "Also called peroneus longus. It helps protect against ankle sprains.", ["peroneus longus"]);
muscle("extensor-digitorum-longus", "extensor digitorum longus", "front", "Lifts the four smaller toes.", "The dorsalis pedis pulse lies between its tendons and the big toe tendon.", ["edl"]);

const tissue = add("tissue");
tissue("costal-cartilage", "costal cartilage", "front", "Joins the ribs to the breastbone and lets the chest expand.", "When inflamed (costochondritis) it causes chest pain that gets worse when you press on it.");
tissue("intervertebral-discs", "intervertebral discs", "side", "Cushions between the vertebrae, with a soft center and a tough ring.", "A herniated disc can press on a nerve. Numbness in the saddle area is an emergency.", ["intervertebral disk", "spinal discs", "spinal disks", "disc", "disk", "discs", "disks"]);
tissue("pubic-symphysis", "pubic symphysis", "front", "The cartilage joint between the two pubic bones.", "Hormones loosen it in pregnancy. Fundal height is measured from here.", ["symphysis pubis"]);
tissue("interosseous-forearm", "interosseous membrane", "front", "A strong sheet that ties the radius to the ulna.", "It helps divide the forearm into compartments, where swelling can trap pressure.", ["interosseous membrane of the forearm"]);
tissue("interosseous-leg", "interosseous membrane of the leg", "front", "A strong sheet that ties the tibia to the fibula.", "It separates the front and back compartments of the leg.", ["interosseous membrane"]);
tissue("flexor-retinaculum", "flexor retinaculum", "front", "The band across the wrist that forms the roof of the carpal tunnel.", "It is cut in carpal tunnel surgery to take pressure off the median nerve.", ["transverse carpal ligament"]);
tissue("iliotibial-band", "iliotibial band", "side", "A long, thick band of fascia down the outside of the thigh.", "A common cause of outer knee pain in runners.", ["it band", "itb", "iliotibial tract", "it tract"]);
tissue("achilles-tendon", "Achilles tendon", "back", "The thickest tendon in the body. It joins the calf to the heel.", "Fluoroquinolones such as ciprofloxacin can rupture it: teach patients to report heel pain.", ["achilles", "calcaneal tendon"]);
tissue("long-plantar-ligament", "long plantar ligament", "inner", "A strong ligament under the foot that helps hold up the arch.", "It runs from the heel bone to the metatarsals.", ["plantar ligament"]);

tissue("acl", "anterior cruciate ligament", "front", "The ACL. It stops the shin from sliding forward under the thigh.", "Often torn with a pop during a sudden stop or twist.", ["acl"]);
tissue("pcl", "posterior cruciate ligament", "back", "The PCL. It stops the shin from sliding backward.", "Often injured when the knee hits a dashboard.", ["pcl"]);
tissue("mcl", "medial collateral ligament", "inner", "The MCL. It supports the inner side of the knee.", "Injured by a blow to the outside of the knee.", ["mcl", "tibial collateral ligament"]);
tissue("lcl", "lateral collateral ligament", "side", "The LCL, a cord on the outer side of the knee.", "The nerve that lifts the foot runs close by, so check for foot drop.", ["lcl", "fibular collateral ligament"]);
tissue("meniscus", "meniscus", "corner", "Two C-shaped cartilage pads that cushion the knee.", "A torn one can make the knee lock or click.", ["menisci", "meniscuses"]);
tissue("patellar-ligament", "patellar ligament", "corner", "Joins the kneecap to the shinbone.", "This is what the reflex hammer taps. Reflex: L2 to L4.", ["patellar tendon", "patella tendon", "patella ligament"]);

tissue("epiglottis", "epiglottis", "back-corner", "A leaf-shaped flap that covers the airway when you swallow.", "Epiglottitis (drooling, leaning forward, high fever) is an emergency: never put a tongue blade in the mouth.");
tissue("thyroid-cartilage", "thyroid cartilage", "corner", "The largest cartilage of the voice box. It forms the Adam's apple.", "It is your landmark for finding the cricothyroid ligament below it.", ["adams apple"]);
tissue("cricoid-cartilage", "cricoid cartilage", "corner", "The only full ring of cartilage in the airway.", "A young child's airway is narrow near this level, so a little swelling matters a lot.", ["cricoid"]);
tissue("cricothyroid-ligament", "cricothyroid ligament", "front", "Joins the thyroid and cricoid cartilages at the front.", "An emergency airway (cricothyrotomy) is made through it.", ["cricothyroid membrane", "median cricothyroid ligament"]);
tissue("arytenoid-cartilage", "arytenoid cartilage", "back", "Two small pyramids that open and close the vocal cords.", "A breathing tube can injure them and leave the patient hoarse.", ["arytenoid"]);
tissue("thyrohyoid-membrane", "thyrohyoid membrane", "corner", "A sheet that hangs the voice box from the hyoid bone.", "It lets the voice box rise when you swallow.");
tissue("vocal-ligament", "vocal ligament", "above", "The elastic band inside each vocal cord.", "A new hoarse voice after thyroid surgery can mean nerve damage.", ["vocal cord"]);
tissue("stylohyoid-ligament", "stylohyoid ligament", "side", "A thin cord from the skull to the hyoid bone.", "It helps hang the hyoid in place.");
tissue("septal-cartilage", "septal cartilage", "corner", "The cartilage wall between the nostrils.", "Most nosebleeds start at its front. Lean forward and pinch the soft part of the nose.", ["nasal septal cartilage", "septal nasal cartilage", "nasal septum", "septum"]);
tissue("alar-cartilage", "alar cartilage", "corner", "Shapes the tip and wings of the nose.", "Nasal flaring here is a sign of respiratory distress, especially in infants.", ["major alar cartilage"]);

export const PARTS = list;
export const PART = new Map(PARTS.map((p) => [p.id, p]));
