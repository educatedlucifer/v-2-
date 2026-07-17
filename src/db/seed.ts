import { db, sqlite } from './index';
import { products, groups, shops, users } from './schema';
import { v4 as uuidv4 } from 'uuid';
import { eq } from 'drizzle-orm';

async function runSeed() {
  console.log('Starting DB inspection and seeding...');

  // 1. Get or create a default group
  let groupRows = await db.select().from(groups);
  let groupId = '';
  if (groupRows.length === 0) {
    groupId = 'default_group_id';
    console.log('No groups found. Creating default group:', groupId);
    await db.insert(groups).values({
      id: groupId,
      name: 'शिव शक्ति ग्रुप',
      ownerId: 'admin',
      createdAt: Date.now(),
    });
  } else {
    groupId = groupRows[0].id;
    console.log('Using existing group:', groupId);
  }

  // 2. Ensure we have at least one shop
  let shopRows = await db.select().from(shops);
  if (shopRows.length === 0) {
    console.log('No shops found. Creating default shop...');
    await db.insert(shops).values({
      id: 'default_shop_id',
      groupId: groupId,
      name: 'वीरवाडा',
      location: 'सिरोही',
      createdAt: Date.now(),
    });
  } else {
    console.log('Found existing shops:', shopRows.map(s => s.name));
  }

  // 3. Clear existing products to prevent duplicates and load clean list
  console.log('Deleting existing products...');
  await db.delete(products);

  const productList = [
    // --- ENGLISH CATEGORY ---
    { name: 'ब्लेक डॉग 12 Year', category: 'English', priceBottle: 2200, priceHalf: 1100, priceQuarter: 600 },
    { name: 'ब्लेक डॉग 8 Year', category: 'English', priceBottle: 1800, priceHalf: 900, priceQuarter: 500 },
    { name: 'जेमसन', category: 'English', priceBottle: 2400, priceHalf: 1200, priceQuarter: 650 },
    { name: 'टीचर्स हाईलैंड', category: 'English', priceBottle: 2000, priceHalf: 1000, priceQuarter: 550 },
    { name: 'टीचर्स 50', category: 'English', priceBottle: 2200, priceHalf: 1100, priceQuarter: 600 },
    { name: '100 पाईपर्स 12 Year', category: 'English', priceBottle: 2400, priceHalf: 1200, priceQuarter: 650 },
    { name: '100 पाईपर्स डी०एक्स', category: 'English', priceBottle: 2000, priceHalf: 1000, priceQuarter: 550 },
    { name: 'वेटिक 69 ब्लैक & व्हाइट', category: 'English', priceBottle: 1600, priceHalf: 800, priceQuarter: 450 },
    { name: 'रेड लेबल', category: 'English', priceBottle: 1800, priceHalf: 900, priceQuarter: 500 },
    { name: 'वेटिक 69', category: 'English', priceBottle: 1600, priceHalf: 800, priceQuarter: 450 },
    { name: 'बैलेन्टाइन', category: 'English', priceBottle: 1800, priceHalf: 900, priceQuarter: 500 },
    { name: 'रॉकफोर्ड क्लासिक', category: 'English', priceBottle: 900, priceHalf: 450, priceQuarter: 240 },
    { name: 'एण्टीक्युटी ब्लू', category: 'English', priceBottle: 1000, priceHalf: 500, priceQuarter: 270 },
    { name: 'एण्टीक्युटी रेयर', category: 'English', priceBottle: 800, priceHalf: 400, priceQuarter: 220 },
    { name: 'ऑल सिजन्स', category: 'English', priceBottle: 750, priceHalf: 380, priceQuarter: 200 },
    { name: 'ओकस्mith गोल्ड', category: 'English', priceBottle: 800, priceHalf: 400, priceQuarter: 220 },
    { name: 'ओकस्mith प्राईड', category: 'English', priceBottle: 700, priceHalf: 350, priceQuarter: 190 },
    { name: 'सिगनेचर प्रीमीयम', category: 'English', priceBottle: 900, priceHalf: 450, priceQuarter: 240 },
    { name: 'सिगनेचर रेयर', category: 'English', priceBottle: 800, priceHalf: 400, priceQuarter: 220 },
    { name: 'रॉयल चेलेंज', category: 'English', priceBottle: 750, priceHalf: 380, priceQuarter: 200 },
    { name: 'रॉयल स्टैग बैरल', category: 'English', priceBottle: 800, priceHalf: 400, priceQuarter: 220 },
    { name: 'स्टर्लिंग बी 7', category: 'English', priceBottle: 650, priceHalf: 330, priceQuarter: 180 },
    { name: 'रॉयल स्टैग डी०एक्स', category: 'English', priceBottle: 750, priceHalf: 380, priceQuarter: 210 },
    { name: 'मैक डॉवल नं० 1', category: 'English', priceBottle: 650, priceHalf: 330, priceQuarter: 180 },
    { name: 'अमेरिकन प्राईड', category: 'English', priceBottle: 700, priceHalf: 350, priceQuarter: 190 },
    { name: 'मैक डॉवल लग्जरी', category: 'English', priceBottle: 700, priceHalf: 350, priceQuarter: 190 },
    { name: 'इम्पीरियल ब्लू', category: 'English', priceBottle: 600, priceHalf: 300, priceQuarter: 170 },
    { name: 'ग्रीन लेबल', category: 'English', priceBottle: 550, priceHalf: 280, priceQuarter: 150 },
    { name: '8 पी.एम.', category: 'English', priceBottle: 500, priceHalf: 260, priceQuarter: 140 },
    { name: 'बैग पाईपर', category: 'English', priceBottle: 550, priceHalf: 280, priceQuarter: 150 },
    { name: 'ऑफिसर चॉइस', category: 'English', priceBottle: 500, priceHalf: 260, priceQuarter: 140 },
    { name: 'गोल्ड रिबन', category: 'English', priceBottle: 500, priceHalf: 260, priceQuarter: 140 },
    { name: 'महारानी सोड़ास', category: 'English', priceBottle: 450, priceHalf: 230, priceQuarter: 120 },
    { name: 'महारानी विन्टेज', category: 'English', priceBottle: 450, priceHalf: 230, priceQuarter: 120 },
    { name: 'महारानी ब्लू रिबन', category: 'English', priceBottle: 450, priceHalf: 230, priceQuarter: 120 },
    { name: 'ओढ 9', category: 'English', priceBottle: 400, priceHalf: 200, priceQuarter: 110 },
    { name: 'मैक डॉवल 90 ML', category: 'English', priceBottle: 150, priceHalf: 0, priceQuarter: 0 },
    { name: 'R.S. 90 ML', category: 'English', priceBottle: 160, priceHalf: 0, priceQuarter: 0 },
    { name: 'G.L. 90 ML', category: 'English', priceBottle: 130, priceHalf: 0, priceQuarter: 0 },
    { name: 'Black Label', category: 'English', priceBottle: 3500, priceHalf: 1800, priceQuarter: 950 },
    { name: 'Bombay Saphire', category: 'English', priceBottle: 3200, priceHalf: 1600, priceQuarter: 900 },
    { name: 'Jagermeister', category: 'English', priceBottle: 3000, priceHalf: 1500, priceQuarter: 800 },
    { name: 'Jack Daniel', category: 'English', priceBottle: 3500, priceHalf: 1800, priceQuarter: 950 },
    { name: 'J & B', category: 'English', priceBottle: 2200, priceHalf: 1100, priceQuarter: 600 },
    { name: 'P/S 180 ml', category: 'English', priceBottle: 200, priceHalf: 0, priceQuarter: 0 },
    { name: 'Iconic', category: 'English', priceBottle: 600, priceHalf: 300, priceQuarter: 170 },
    { name: 'Godawan', category: 'English', priceBottle: 4500, priceHalf: 2300, priceQuarter: 1200 },
    { name: 'Chivas', category: 'English', priceBottle: 4000, priceHalf: 2100, priceQuarter: 1100 },
    { name: 'रॉयल स्टैग सामान्य', category: 'English', priceBottle: 700, priceHalf: 350, priceQuarter: 190 },

    // --- RUM CATEGORY ---
    { name: 'बकार्डी व्हाईट रम', category: 'Rum', priceBottle: 1200, priceHalf: 600, priceQuarter: 320 },
    { name: 'बकार्डी फ्लेवर', category: 'Rum', priceBottle: 1300, priceHalf: 650, priceQuarter: 350 },
    { name: 'मैक डॉवल रम', category: 'Rum', priceBottle: 600, priceHalf: 300, priceQuarter: 160 },
    { name: 'ओल्ड मोंक रम', category: 'Rum', priceBottle: 600, priceHalf: 300, priceQuarter: 160 },
    { name: 'ओल्ड मोंक गोल्ड', category: 'Rum', priceBottle: 700, priceHalf: 350, priceQuarter: 190 },

    // --- VODKA CATEGORY ---
    { name: 'एब्सोल्यूट फ्लेवर', category: 'Vodka', priceBottle: 2500, priceHalf: 1300, priceQuarter: 700 },
    { name: 'एब्सोल्यूट सादा', category: 'Vodka', priceBottle: 2400, priceHalf: 1200, priceQuarter: 650 },
    { name: 'स्मिरन ऑफ ऑरेंज / ग्रीन एपल', category: 'Vodka', priceBottle: 1400, priceHalf: 700, priceQuarter: 380 },
    { name: 'स्मिरन सादा', category: 'Vodka', priceBottle: 1300, priceHalf: 650, priceQuarter: 350 },
    { name: 'स्मिरन एप्पल', category: 'Vodka', priceBottle: 1400, priceHalf: 700, priceQuarter: 380 },
    { name: 'आईस वोदका सादा', category: 'Vodka', priceBottle: 900, priceHalf: 450, priceQuarter: 250 },
    { name: 'आईस वोदका फ्लेवर', category: 'Vodka', priceBottle: 950, priceHalf: 480, priceQuarter: 260 },
    { name: 'एम. 2 वर्ड सादा', category: 'Vodka', priceBottle: 800, priceHalf: 400, priceQuarter: 220 },
    { name: 'एम. 2 वर्ड फ्लेवर', category: 'Vodka', priceBottle: 850, priceHalf: 430, priceQuarter: 230 },
    { name: 'फ्युज वोदका सादा', category: 'Vodka', priceBottle: 800, priceHalf: 400, priceQuarter: 220 },
    { name: 'फ्युज वोदका फ्लेवर', category: 'Vodka', priceBottle: 850, priceHalf: 430, priceQuarter: 230 },
    { name: 'मैजिक मोमेन्ट सादा', category: 'Vodka', priceBottle: 900, priceHalf: 460, priceQuarter: 250 },
    { name: 'मैजिक एप्पल', category: 'Vodka', priceBottle: 950, priceHalf: 480, priceQuarter: 260 },
    { name: 'मैजिक ऑरेंज', category: 'Vodka', priceBottle: 950, priceHalf: 480, priceQuarter: 260 },
    { name: 'प्रीमीयम रोमन सादा', category: 'Vodka', priceBottle: 800, priceHalf: 400, priceQuarter: 220 },
    { name: 'प्रीमीयम रोमन ऑरेंज', category: 'Vodka', priceBottle: 850, priceHalf: 430, priceQuarter: 230 },
    { name: 'जेकव रेड', category: 'Vodka', priceBottle: 1500, priceHalf: 750, priceQuarter: 400 },
    { name: 'जेकव व्हाईट', category: 'Vodka', priceBottle: 1500, priceHalf: 750, priceQuarter: 400 },
    { name: 'सूला रेड वाइन', category: 'Vodka', priceBottle: 1200, priceHalf: 600, priceQuarter: 320 },
    { name: 'मिस्टर फ्लेवर 60 ML', category: 'Vodka', priceBottle: 150, priceHalf: 0, priceQuarter: 0 },
    { name: 'बकार्डी ब्रीजर सादा', category: 'Vodka', priceBottle: 200, priceHalf: 0, priceQuarter: 0 },

    // --- BEER CATEGORY (PriceBottle = 650ml, PriceHalf = 500ml, PriceQuarter = 330ml) ---
    { name: 'किंगफिशर स्ट्रोंग', category: 'Beer', priceBottle: 210, priceHalf: 160, priceQuarter: 130 },
    { name: 'किंगफिशर अल्ट्रा कैन', category: 'Beer', priceBottle: 0, priceHalf: 180, priceQuarter: 0 },
    { name: 'किंगफिशर अल्ट्रा', category: 'Beer', priceBottle: 240, priceHalf: 0, priceQuarter: 150 },
    { name: 'किंगफिशर लेजर', category: 'Beer', priceBottle: 200, priceHalf: 0, priceQuarter: 120 },
    { name: 'किंगफिशर स्ट्रोंग कैन', category: 'Beer', priceBottle: 0, priceHalf: 160, priceQuarter: 0 },
    { name: 'किंगफिशर अल्ट्रा मैक्स', category: 'Beer', priceBottle: 250, priceHalf: 190, priceQuarter: 0 },
    { name: 'बुलेट', category: 'Beer', priceBottle: 180, priceHalf: 0, priceQuarter: 110 },
    { name: 'फोस्टर स्ट्रोंग', category: 'Beer', priceBottle: 180, priceHalf: 0, priceQuarter: 110 },
    { name: 'फोस्टर लेजर', category: 'Beer', priceBottle: 180, priceHalf: 0, priceQuarter: 110 },
    { name: 'मेग्नम', category: 'Beer', priceBottle: 220, priceHalf: 0, priceQuarter: 140 },
    { name: 'बियर लेजर', category: 'Beer', priceBottle: 180, priceHalf: 0, priceQuarter: 110 },
    { name: 'टुबोर्ग क्लासिक', category: 'Beer', priceBottle: 210, priceHalf: 160, priceQuarter: 0 },
    { name: 'टुबोर्ग स्ट्रोंग', category: 'Beer', priceBottle: 200, priceHalf: 150, priceQuarter: 120 },
    { name: 'टुबोर्ग लेजर', category: 'Beer', priceBottle: 180, priceHalf: 0, priceQuarter: 110 },
    { name: 'कार्लसबर्ग एलिफेंट', category: 'Beer', priceBottle: 250, priceHalf: 190, priceQuarter: 0 },
    { name: 'कार्लसबर्ग लेजर', category: 'Beer', priceBottle: 220, priceHalf: 0, priceQuarter: 140 },
    { name: 'गॉड फादर स्ट्रोंग', category: 'Beer', priceBottle: 180, priceHalf: 140, priceQuarter: 0 },
    { name: 'गॉड फादर केन', category: 'Beer', priceBottle: 0, priceHalf: 140, priceQuarter: 0 },
    { name: 'गॉड फादर लेजर', category: 'Beer', priceBottle: 170, priceHalf: 0, priceQuarter: 100 },
    { name: 'हेनीकेन', category: 'Beer', priceBottle: 280, priceHalf: 0, priceQuarter: 180 },
    { name: 'कोरोना', category: 'Beer', priceBottle: 320, priceHalf: 0, priceQuarter: 220 },

    // --- DESI CATEGORY (PriceBottle = बोतल, PriceQuarter = पव्वा) ---
    { name: 'देशी काँच 40 UP', category: 'Desi', priceBottle: 90, priceHalf: 0, priceQuarter: 70 },
    { name: 'देशी प्लास्टिक 50 UP', category: 'Desi', priceBottle: 80, priceHalf: 0, priceQuarter: 60 },
    { name: 'RML', category: 'Desi', priceBottle: 100, priceHalf: 0, priceQuarter: 80 },
    { name: 'रॉयल', category: 'Desi', priceBottle: 120, priceHalf: 0, priceQuarter: 90 },

    // --- PAGE 4 PRINTED SHEET PRODUCTS (Desi Category or similar) ---
    { name: 'केसर कस्तूरी बोतल', category: 'DesiPrint', priceBottle: 200, priceHalf: 0, priceQuarter: 0 },
    { name: 'केसर कस्तूरी पव्वा', category: 'DesiPrint', priceBottle: 0, priceHalf: 0, priceQuarter: 70 },
    { name: 'GSM पव्वा काँच 40 U.P', category: 'DesiPrint', priceBottle: 0, priceHalf: 0, priceQuarter: 70 },
    { name: 'GSM पव्वा पेट 40 U.P', category: 'DesiPrint', priceBottle: 0, priceHalf: 0, priceQuarter: 65 },
    { name: 'GSM पव्वा पेट 50 U.P', category: 'DesiPrint', priceBottle: 0, priceHalf: 0, priceQuarter: 60 },
    { name: 'प्राईड पव्वा काँच 40 U.P', category: 'DesiPrint', priceBottle: 0, priceHalf: 0, priceQuarter: 80 },
    { name: 'प्राईड पव्वा पेट 40 U.P', category: 'DesiPrint', priceBottle: 0, priceHalf: 0, priceQuarter: 75 },
    { name: 'प्राईड पव्वा पेट 50 U.P', category: 'DesiPrint', priceBottle: 0, priceHalf: 0, priceQuarter: 70 },
    { name: 'प्राईड पव्वा', category: 'DesiPrint', priceBottle: 0, priceHalf: 0, priceQuarter: 70 },
  ];

  console.log(`Inserting ${productList.length} products...`);
  for (const prod of productList) {
    await db.insert(products).values({
      id: uuidv4(),
      groupId: groupId,
      category: prod.category,
      name: prod.name,
      priceBottle: prod.priceBottle,
      priceHalf: prod.priceHalf,
      priceQuarter: prod.priceQuarter,
      createdAt: Date.now(),
    });
  }

  console.log('Product seeding completed successfully!');
  sqlite.close();
}

runSeed().catch((err) => {
  console.error('Error during seeding:', err);
  process.exit(1);
});
