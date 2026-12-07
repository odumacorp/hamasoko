export const CATEGORIES: [string, string, string, string, string][] = [
  ["furniture", "Furniture", "Fanicha", "Sofa", "#E3F2F0"],
  ["beds-mattresses", "Beds and mattresses", "Vitanda na magodoro", "BedDouble", "#EAEAF8"],
  ["kitchen", "Kitchen", "Jikoni", "CookingPot", "#FCEBE4"],
  ["appliances", "Appliances", "Vifaa vya umeme", "Refrigerator", "#E5F0FA"],
  ["electronics", "Electronics", "Elektroniki", "Tv", "#EFEAF6"],
  ["home-decor", "Home décor", "Mapambo ya nyumba", "Lamp", "#FBF1DA"],
  ["plants", "Plants", "Mimea", "Flower2", "#E6F3E4"],
  ["baby-kids", "Baby and kids", "Watoto", "Baby", "#FBE8F0"],
  ["books-study", "Books and study", "Vitabu na masomo", "BookOpen", "#F1EDE4"],
  ["outdoor", "Outdoor", "Nje ya nyumba", "Tent", "#E4F1EA"],
];

export const SYNONYMS: [string, string][] = [
  ["kitanda", "bed"], ["godoro", "mattress"], ["meza", "table"], ["kiti", "chair"], ["viti", "chair"], ["friji", "fridge"],
  ["jokofu", "fridge"], ["jiko", "cooker"], ["sufuria", "pot"], ["kabati", "wardrobe"], ["zulia", "carpet"], ["pazia", "curtain"],
  ["kioo", "mirror"], ["taa", "lamp"], ["runinga", "tv"], ["televisheni", "tv"], ["television", "tv"], ["redio", "radio"],
  ["baiskeli", "bicycle"], ["kitabu", "book"], ["vitabu", "book"], ["mmea", "plant"], ["maua", "plant"], ["feni", "fan"],
  ["rafu", "shelf"], ["dawati", "desk"], ["birika", "kettle"], ["couch", "sofa"], ["refrigerator", "fridge"],
];

export const PROHIBITED: [string, string][] = [
  ["Weapons", "gun,pistol,rifle,ammunition,weapon,bullet,panga"],
  ["Drugs", "drugs,bhang,cocaine,heroin,miraa"],
  ["Stolen goods", "stolen"],
  ["Landlord's fittings", "water meter,electricity meter,toilet seat,kitchen sink,door frame,window grill,instant shower"],
];

export const PEOPLE: { key: string; first: string; last: string; county: string; area: string; verified?: boolean; pending?: boolean }[] = [
  { key: "admin", first: "Wanja", last: "Odhiambo", county: "Nairobi", area: "Westlands" },
  { key: "achieng", first: "Achieng", last: "Otieno", county: "Nairobi", area: "Kilimani" },
  { key: "brian", first: "Brian", last: "Mwangi", county: "Kiambu", area: "Juja" },
  { key: "fatuma", first: "Fatuma", last: "Ali", county: "Mombasa", area: "Nyali" },
  { key: "kevin", first: "Kevin", last: "Kiprop", county: "Kiambu", area: "Ruaka" },
  { key: "grace", first: "Grace", last: "Wanjiku", county: "Kajiado", area: "Rongai" },
  { key: "okello", first: "Mzee", last: "Okello", county: "Nairobi", area: "Kasarani" },
  { key: "wambui", first: "Wambui", last: "Kamau", county: "Nairobi", area: "Westlands" },
  { key: "mutua", first: "Mutua", last: "Musyoka", county: "Nairobi", area: "Kileleshwa" },
  { key: "njeri", first: "Njeri", last: "Karanja", county: "Kiambu", area: "Ruaka" },
  { key: "hassan", first: "Hassan", last: "Noor", county: "Nairobi", area: "South B" },
  { key: "atieno", first: "Atieno", last: "Ouma", county: "Kisumu", area: "Milimani" },
  { key: "cheruiyot", first: "Cheruiyot", last: "Bett", county: "Nakuru", area: "Nakuru town" },
  { key: "peter", first: "Peter", last: "Nyaga", county: "Kajiado", area: "Rongai", verified: false },
  { key: "mercy", first: "Mercy", last: "Chebet", county: "Nairobi", area: "Lavington" },
  { key: "otieno", first: "Dennis", last: "Owino", county: "Nairobi", area: "South C" },
  { key: "zawadi", first: "Zawadi", last: "Mwakio", county: "Mombasa", area: "Bamburi", verified: false, pending: true },
  { key: "kamau", first: "James", last: "Kamau", county: "Nairobi", area: "Roysambu", verified: false, pending: true },
];

type SeedItem = {
  name: string; art: string; category: string; price: number; type?: "fixed" | "offers" | "free"; condition?: string;
  status?: string; was?: number; brand?: string; size?: string; quantity?: number; photos?: number;
};
type SeedSale = { seller: string; county: string; area: string; landmark: string; moveIn: number; times: string; note: string; bundle?: number; items: SeedItem[] };

const i = (name: string, art: string, category: string, price: number, extra: Partial<SeedItem> = {}): SeedItem => ({ name, art, category, price, ...extra });

export const SALES: SeedSale[] = [
  {
    seller: "achieng", county: "Nairobi", area: "Kilimani", landmark: "Near Yaya Centre", moveIn: 4, times: "weekday_evenings,weekends",
    note: "Moving to Kisumu. Everything must go.",
    items: [
      i("5-seater sofa set", "sofa", "furniture", 28000, { type: "offers", photos: 10, size: "3-seater and two singles" }),
      i("Double-door fridge", "fridge", "appliances", 21000, { type: "offers", brand: "Ramtons", condition: "like_new" }),
      i("Bed 5x6 with mattress", "bed", "beds-mattresses", 14000, { was: 17500, size: "5 x 6 feet" }),
      i("6-seater dining table", "table", "furniture", 18000, { photos: 5 }),
      i("Coffee table", "table", "furniture", 3500),
      i("Curtains for two windows", "curtain", "home-decor", 1500, { condition: "fair" }),
      i("Potted snake plant", "plant", "plants", 0, { type: "free" }),
    ],
  },
  {
    seller: "brian", county: "Kiambu", area: "Juja", landmark: "Gate C hostels, near JKUAT", moveIn: 3, times: "weekday_evenings",
    note: "Leaving the hostel at the end of the semester.",
    items: [
      i("Study desk with drawers", "desk", "furniture", 4500, { type: "offers" }),
      i("Mini fridge", "fridge", "appliances", 8500, { condition: "good" }),
      i("Two-burner gas cooker", "cooker", "kitchen", 3000, { type: "offers" }),
      i("Single mattress 3x6", "mattress", "beds-mattresses", 2500, { was: 3000, condition: "fair" }),
      i("Engineering textbooks", "books", "books-study", 1200, { quantity: 8 }),
      i("Plastic chair", "chair", "furniture", 0, { type: "free" }),
      i("Reading lamp", "lamp", "home-decor", 500, { status: "draft" }),
    ],
  },
  {
    seller: "fatuma", county: "Mombasa", area: "Nyali", landmark: "Off Links Road, near City Mall", moveIn: 12, times: "weekends,weekday_mornings",
    note: "Relocating abroad. Buy everything together or item by item.", bundle: 85000,
    items: [
      i("L-shaped sofa", "sofa", "furniture", 35000, { type: "offers", condition: "like_new" }),
      i("King size bed 6x6", "bed", "beds-mattresses", 26000),
      i("Washing machine 7 kg", "washer", "appliances", 19000, { type: "offers", brand: "LG" }),
      i("Flat screen TV 43 inch", "tv", "electronics", 18000, { brand: "TCL" }),
      i("Wardrobe with mirror", "wardrobe", "furniture", 12000),
      i("Persian style carpet", "carpet", "home-decor", 6000, { size: "5 x 8 feet" }),
      i("Cooking pots set", "pots", "kitchen", 3500, { quantity: 6 }),
      i("Baby stroller", "stroller", "baby-kids", 5000, { condition: "like_new" }),
    ],
  },
  {
    seller: "okello", county: "Nairobi", area: "Kasarani", landmark: "Near the stadium gate 12", moveIn: 9, times: "any_time",
    note: "Moving back to the village.",
    items: [
      i("Wooden stools (set of 3)", "chair", "furniture", 2000, { type: "offers", quantity: 3 }),
      i("Charcoal jiko", "gas", "kitchen", 800),
      i("Wall mirror", "mirror", "home-decor", 1500),
      i("Black Mamba bicycle", "bicycle", "outdoor", 6500, { type: "offers", condition: "fair" }),
      i("Old radio set", "speaker", "electronics", 0, { type: "free", condition: "needs_repair" }),
    ],
  },
  {
    seller: "wambui", county: "Nairobi", area: "Westlands", landmark: "Rhapta Road", moveIn: 2, times: "weekday_evenings,weekends",
    note: "Flying out in two days.",
    items: [
      i("Two-seater sofa", "sofa", "furniture", 9000, { was: 12000, condition: "fair" }),
      i("Microwave oven 20 L", "microwave", "kitchen", 5500),
      i("Electric kettle", "kettle", "kitchen", 900),
      i("Standing fan", "fan", "appliances", 2000),
      i("Indoor palm", "plant", "plants", 1800, { type: "offers" }),
      i("Floor lamp", "lamp", "home-decor", 2200),
      i("Camping tent for four", "tent", "outdoor", 4500, { condition: "like_new" }),
    ],
  },
  {
    seller: "mutua", county: "Nairobi", area: "Kileleshwa", landmark: "Near Kileleshwa police station", moveIn: 20, times: "weekends",
    note: "Downsizing to a smaller flat.",
    items: [
      i("Recliner armchair", "armchair", "furniture", 11000, { type: "offers" }),
      i("Office chair", "chair", "books-study", 4000),
      i("Bookshelf", "shelf", "books-study", 3800),
      i("Home theatre speakers", "speaker", "electronics", 9500, { brand: "Sony" }),
      i("Laptop for study", "laptop", "electronics", 16000, { type: "offers", brand: "HP" }),
      i("Gas cylinder 13 kg with burner", "gas", "kitchen", 4200, { status: "pending" }),
    ],
  },
  {
    seller: "njeri", county: "Kiambu", area: "Ruaka", landmark: "Behind Quickmart", moveIn: 6, times: "weekday_evenings,weekends",
    note: "Moving to Eldoret next week.",
    items: [
      i("3-seater sofa in grey", "sofa", "furniture", 9500, { type: "offers" }),
      i("Bunk bed", "cot", "beds-mattresses", 10500),
      i("TV stand with shelves", "shelf", "furniture", 3200),
      i("Blender", "kettle", "kitchen", 1500),
      i("Kids toy box", "toys", "baby-kids", 0, { type: "free" }),
      i("Baby cot with mattress", "cot", "baby-kids", 6000),
    ],
  },
  {
    seller: "hassan", county: "Nairobi", area: "South B", landmark: "Near Hazina trade centre", moveIn: 15, times: "any_time",
    note: "",
    items: [
      i("Chest freezer 100 L", "washer", "appliances", 17000),
      i("Prayer rug and floor mats", "carpet", "home-decor", 0, { type: "free", quantity: 3 }),
      i("Box of storybooks", "books", "books-study", 700, { quantity: 15 }),
      i("Wooden ladder", "ladder", "outdoor", 1600),
      i("Iron box", "kettle", "appliances", 800, { status: "removed" }),
    ],
  },
  {
    seller: "atieno", county: "Kisumu", area: "Milimani", landmark: "Near Jomo Kenyatta grounds", moveIn: 7, times: "weekends",
    note: "Transferred to Nairobi.",
    items: [
      i("4-seater dining set", "table", "furniture", 13000, { type: "offers" }),
      i("Queen mattress 5x6", "mattress", "beds-mattresses", 6500),
      i("Solar security light", "lamp", "outdoor", 2500),
      i("Aloe and succulent pots", "plant", "plants", 600, { quantity: 6 }),
    ],
  },
  {
    seller: "cheruiyot", county: "Nakuru", area: "Nakuru town", landmark: "Section 58", moveIn: 25, times: "weekday_mornings",
    note: "No rush, but collect from the house.",
    items: [
      i("Charcoal grill", "grill", "outdoor", 3000),
      i("Wardrobe two-door", "wardrobe", "furniture", 8000, { type: "offers" }),
      i("Children's bicycle", "bicycle", "baby-kids", 3500),
    ],
  },
  {
    seller: "peter", county: "Kajiado", area: "Rongai", landmark: "Near Tumaini stage", moveIn: 10, times: "weekends",
    note: "Shifting house this month.",
    items: [
      i("Wooden bed 4x6", "bed", "beds-mattresses", 7500, { status: "pending" }),
      i("Kitchen cabinet", "wardrobe", "kitchen", 5000, { status: "pending", type: "offers" }),
      i("Water dispenser", "fridge", "appliances", 3500, { status: "pending" }),
    ],
  },
  {
    // A sale whose last pickup day has passed: its unsold items stay hidden.
    seller: "achieng", county: "Nairobi", area: "Kilimani", landmark: "Argwings Kodhek Road", moveIn: -6, times: "weekends",
    note: "Clear-out of the spare room.",
    items: [i("Spare room dresser", "shelf", "furniture", 4000)],
  },
];

export const WANTED: { user: string; title: string; category: string; max: number; county: string; area: string; km: number; inDays?: number }[] = [
  { user: "kevin", title: "3-seater sofa", category: "furniture", max: 10000, county: "Kiambu", area: "Ruaka", km: 5, inDays: 14 },
  { user: "kevin", title: "Bed with mattress", category: "beds-mattresses", max: 15000, county: "Kiambu", area: "Ruaka", km: 25, inDays: 10 },
  { user: "kevin", title: "Jiko or gas cooker", category: "kitchen", max: 3500, county: "Kiambu", area: "Ruaka", km: 10 },
  { user: "grace", title: "Friji ndogo (mini fridge)", category: "appliances", max: 9000, county: "Kajiado", area: "Rongai", km: 25, inDays: 21 },
  { user: "mercy", title: "Washing machine", category: "appliances", max: 15000, county: "Nairobi", area: "Lavington", km: 10 },
  { user: "otieno", title: "Wardrobe", category: "furniture", max: 9000, county: "Nairobi", area: "South C", km: 10 },
  { user: "mercy", title: "Water tank", category: "outdoor", max: 8000, county: "Nairobi", area: "Lavington", km: 10 },
  { user: "otieno", title: "Study desk", category: "furniture", max: 5000, county: "Nairobi", area: "Roysambu", km: 25 },
];
