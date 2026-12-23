import bcrypt from 'bcryptjs';
import { connectDatabase, disconnectDatabase } from '../config/db.js';
import {
  Article,
  ArticleRevision,
  ArticleStatusHistory,
  Category,
  Location,
  ReporterProfile,
  SiteSetting,
  User,
} from '../models/index.js';
import { ACCOUNT_STATUS, ARTICLE_STATUS, CO_ADMIN_PERMISSIONS, ROLES } from '../constants/index.js';
import { createSlug, normalizeSearchText } from '../utils/strings.js';
import { seedLocationCatalog } from './seedLocationCatalog.js';

const CATEGORIES = [
  { name: 'Local News', nameHindi: 'स्थानीय समाचार', slug: 'local', displayOrder: 1 },
  { name: 'Uttar Pradesh', nameHindi: 'उत्तर प्रदेश', slug: 'uttar-pradesh', displayOrder: 2 },
  { name: 'India', nameHindi: 'देश', slug: 'india', displayOrder: 3 },
  { name: 'World', nameHindi: 'विदेश', slug: 'world', displayOrder: 4 },
  { name: 'Politics', nameHindi: 'राजनीति', slug: 'politics', displayOrder: 5 },
  { name: 'Business', nameHindi: 'व्यापार', slug: 'business', displayOrder: 6 },
  { name: 'Sports', nameHindi: 'खेल', slug: 'sports', displayOrder: 7 },
  { name: 'Education', nameHindi: 'शिक्षा', slug: 'education', displayOrder: 8 },
  { name: 'Entertainment', nameHindi: 'मनोरंजन', slug: 'entertainment', displayOrder: 9 },
  { name: 'Technology', nameHindi: 'टेक्नोलॉजी', slug: 'technology', displayOrder: 10 },
  { name: 'Health', nameHindi: 'स्वास्थ्य', slug: 'health', displayOrder: 11 },
  { name: 'Crime', nameHindi: 'अपराध', slug: 'crime', displayOrder: 12 },
];

const DEMO_ARTICLES = [
  {
    headline: '[डेमो समाचार] लखनऊ में नई मेट्रो विस्तार परियोजना के पहले चरण की समीक्षा बैठक संपन्न',
    summary:
      'यह एक स्पष्ट रूप से चिह्नित डेमो समाचार है। राजधानी लखनऊ में सार्वजनिक परिवहन को सुदृढ़ करने के लिए प्रस्तावित विस्तार मार्ग पर विस्तृत समीक्षा हुई।',
    content:
      '<p><strong>[डेमो समाचार — केवल स्थानीय परीक्षण के लिए]</strong></p><p>लखनऊ में शहरी यातायात को सुगम बनाने और मेट्रो नेटवर्क को नए आवासीय क्षेत्रों से जोड़ने के उद्देश्य से स्थानीय प्रशासन और परिवहन विभाग के अधिकारियों ने संयुक्त समीक्षा बैठक आयोजित की।</p><p>बैठक में स्टेशन निर्माण की समय-सीमा, मल्टी-मॉडल कनेक्टिविटी और यात्री सुरक्षा मानकों पर विस्तार से चर्चा की गई।</p><blockquote>अधिकारियों के अनुसार, परियोजना का अंतिम प्रस्ताव सभी तकनीकी और पर्यावरणीय जांचों के बाद ही स्वीकृति के लिए भेजा जाएगा।</blockquote><p>स्थानीय निवासियों और दैनिक यात्रियों ने बेहतर सार्वजनिक परिवहन की दिशा में इस पहल का स्वागत किया है।</p>',
    categorySlug: 'uttar-pradesh',
    districtSlug: 'lucknow',
    reportingLocation: 'लखनऊ',
    isFeatured: true,
    isBreaking: true,
    priority: 100,
    breakingPriority: 10,
    tags: ['लखनऊ', 'परिवहन', 'मेट्रो', 'डेमो'],
  },
  {
    headline: '[डेमो समाचार] प्रदेश के सरकारी विद्यालयों में डिजिटल पुस्तकालय विस्तार योजना की शुरुआत',
    summary:
      'छात्रों को गुणवत्तापूर्ण पठन सामग्री उपलब्ध कराने के लिए माध्यमिक विद्यालयों में हिंदी और अंग्रेजी ई-पुस्तकालय केंद्र बनाए जा रहे हैं।',
    content:
      '<p><strong>[डेमो समाचार — केवल स्थानीय परीक्षण के लिए]</strong></p><p>शिक्षा विभाग द्वारा ग्रामीण और अर्ध-शहरी क्षेत्रों के छात्रों को आधुनिक संसाधनों से जोड़ने हेतु डिजिटल पुस्तकालय विस्तार कार्यक्रम प्रारंभ किया गया है।</p><ul><li>प्रत्येक चयनित विद्यालय में कंप्यूटर रीडिंग कॉर्नर</li><li>हिंदी माध्यम की संदर्भ पुस्तकों का संग्रह</li><li>शिक्षकों के लिए नियमित प्रशिक्षण सत्र</li></ul><p>प्रधानाचार्यों का कहना है कि इससे बोर्ड परीक्षा की तैयारी करने वाले विद्यार्थियों को विशेष लाभ मिलेगा।</p>',
    categorySlug: 'education',
    districtSlug: 'prayagraj',
    reportingLocation: 'प्रयागराज',
    isFeatured: true,
    priority: 90,
    tags: ['शिक्षा', 'डिजिटल पुस्तकालय', 'डेमो'],
  },
  {
    headline: '[डेमो समाचार] वाराणसी में स्थानीय हस्तशिल्प कारीगरों के लिए तीन दिवसीय प्रदर्शनी',
    summary:
      'बुनकरों और पारंपरिक कारीगरों को सीधे बाजार से जोड़ने के उद्देश्य से क्षेत्रीय व्यापार मेले का आयोजन किया गया।',
    content:
      '<p><strong>[डेमो समाचार — केवल स्थानीय परीक्षण के लिए]</strong></p><p>वाराणसी में पारंपरिक बुनकर समुदाय और स्थानीय हस्तशिल्प उत्पादों को बढ़ावा देने के लिए तीन दिवसीय क्षेत्रीय प्रदर्शनी शुरू हुई।</p><p>प्रदर्शनी में बनारसी वस्त्र, लकड़ी के खिलौने और हस्तनिर्मित सजावटी उत्पादों के स्टॉल लगाए गए हैं, जहां देशभर से आए व्यापारियों ने सीधा संवाद किया।</p>',
    categorySlug: 'business',
    districtSlug: 'varanasi',
    reportingLocation: 'वाराणसी',
    isFeatured: true,
    priority: 80,
    tags: ['वाराणसी', 'हस्तशिल्प', 'व्यापार', 'डेमो'],
  },
  {
    headline: '[डेमो समाचार] जिला स्वास्थ्य केंद्रों में मौसमी बीमारियों की रोकथाम हेतु विशेष जागरूकता अभियान',
    summary:
      'साफ-सफाई, पेयजल जांच और समय पर जांच के लिए स्वास्थ्य टीमों ने शहरी व ग्रामीण वार्डों में संपर्क बढ़ाया।',
    content:
      '<p><strong>[डेमो समाचार — केवल स्थानीय परीक्षण के लिए]</strong></p><p>मौसम में बदलाव के साथ स्वास्थ्य विभाग ने सभी प्राथमिक और सामुदायिक स्वास्थ्य केंद्रों पर आवश्यक दवाओं की उपलब्धता की समीक्षा की है।</p><p>चिकित्सकों ने नागरिकों से उबला या स्वच्छ पानी पीने और किसी भी लक्षण की स्थिति में तुरंत नजदीकी स्वास्थ्य केंद्र से परामर्श लेने की अपील की है।</p>',
    categorySlug: 'health',
    districtSlug: 'kanpur-nagar',
    reportingLocation: 'कानपुर नगर',
    tags: ['स्वास्थ्य', 'जागरूकता', 'कानपुर', 'डेमो'],
  },
  {
    headline: '[डेमो समाचार] अंतर-जनपदीय युवा एथलेटिक्स प्रतियोगिता में 200 से अधिक खिलाड़ियों की भागीदारी',
    summary:
      'खेल परिसर में दौड़, लंबी कूद और भाला फेंक स्पर्धाओं में स्थानीय युवा प्रतिभाओं ने शानदार प्रदर्शन किया।',
    content:
      '<p><strong>[डेमो समाचार — केवल स्थानीय परीक्षण के लिए]</strong></p><p>मेरठ में आयोजित अंतर-जनपदीय एथलेटिक्स प्रतियोगिता के पहले दिन विभिन्न आयु वर्गों की प्रारंभिक दौड़ और फील्ड स्पर्धाएं हुईं।</p><p>खेल प्रशिक्षकों ने बताया कि विजेता खिलाड़ियों को आगामी राज्य स्तरीय शिविर के लिए चुना जाएगा।</p>',
    categorySlug: 'sports',
    districtSlug: 'meerut',
    reportingLocation: 'मेरठ',
    tags: ['खेल', 'एथलेटिक्स', 'मेरठ', 'डेमो'],
  },
  {
    headline: '[डेमो समाचार] स्थानीय नगर निकाय में ऑनलाइन नागरिक सेवाओं का दायरा बढ़ा',
    summary:
      'अब प्रमाण-पत्र, जलकर और संपत्ति संबंधी अनेक आवेदन एक ही पोर्टल के माध्यम से ट्रैक किए जा सकेंगे।',
    content:
      '<p><strong>[डेमो समाचार — केवल स्थानीय परीक्षण के लिए]</strong></p><p>नागरिक सुविधाओं को अधिक पारदर्शी बनाने के लिए स्थानीय निकाय ने अपनी ऑनलाइन सेवा प्रणाली को अपडेट किया है।</p><p>अधिकारियों के अनुसार, आवेदक अब अपने आवेदन की वर्तमान स्थिति डिजिटल रूप से देख सकेंगे।</p>',
    categorySlug: 'local',
    districtSlug: 'gorakhpur',
    reportingLocation: 'गोरखपुर',
    tags: ['स्थानीय', 'नागरिक सेवाएं', 'डेमो'],
  },
  {
    headline: '[डेमो समाचार] साइबर सुरक्षा को लेकर कॉलेज छात्रों के लिए कार्यशाला आयोजित',
    summary:
      'विशेषज्ञों ने डिजिटल भुगतान सुरक्षा, दो-स्तरीय सत्यापन और ऑनलाइन धोखाधड़ी से बचाव के व्यावहारिक उपाय बताए।',
    content:
      '<p><strong>[डेमो समाचार — केवल स्थानीय परीक्षण के लिए]</strong></p><p>नोएडा स्थित एक शैक्षणिक संस्थान में छात्रों और शिक्षकों के लिए साइबर सुरक्षा जागरूकता कार्यशाला का आयोजन किया गया।</p><p>सत्र के दौरान सुरक्षित पासवर्ड प्रबंधन, संदिग्ध लिंक की पहचान और आधिकारिक शिकायत चैनलों के उपयोग पर जानकारी दी गई।</p>',
    categorySlug: 'technology',
    districtSlug: 'noida',
    reportingLocation: 'नोएडा',
    tags: ['टेक्नोलॉजी', 'साइबर सुरक्षा', 'डेमो'],
  },
  {
    headline: '[डेमो समाचार] राष्ट्रीय स्तर पर स्वच्छ ऊर्जा और सौर परियोजनाओं की प्रगति पर रिपोर्ट जारी',
    summary:
      'नवीकरणीय ऊर्जा क्षमता के विस्तार और ग्रामीण सौर माइक्रोग्रिड मॉडलों पर केंद्रित वार्षिक समीक्षा सामने आई।',
    content:
      '<p><strong>[डेमो समाचार — केवल स्थानीय परीक्षण के लिए]</strong></p><p>देश में स्वच्छ ऊर्जा उत्पादन बढ़ाने की दिशा में सौर और पवन ऊर्जा परियोजनाओं के योगदान पर विस्तृत समीक्षा प्रकाशित की गई है।</p><p>रिपोर्ट में बताया गया है कि विकेन्द्रीकृत सौर इकाइयां दूरदराज के क्षेत्रों में विश्वसनीय बिजली आपूर्ति में सहायक बन रही हैं।</p>',
    categorySlug: 'india',
    districtSlug: 'lucknow',
    reportingLocation: 'नई दिल्ली / लखनऊ',
    tags: ['देश', 'ऊर्जा', 'सौर', 'डेमो'],
  },
];

const seedDemo = async () => {
  await connectDatabase();

  // Site Settings
  await SiteSetting.findOneAndUpdate(
    { key: 'main' },
    { $setOnInsert: { key: 'main', showDemoBanner: true } },
    { upsert: true }
  );

  // Categories
  const categoryMap = {};
  for (const cat of CATEGORIES) {
    const doc = await Category.findOneAndUpdate(
      { slug: cat.slug },
      { $setOnInsert: { ...cat, isActive: true, showInNavigation: true } },
      { upsert: true, new: true }
    );
    categoryMap[cat.slug] = doc;
  }

  // Locations
  const locationCatalog = await seedLocationCatalog();
  const upState = locationCatalog.statesBySlug.get('uttar-pradesh');
  const districtMap = Object.fromEntries(locationCatalog.demoDistricts);

  // Demo Users (local development credentials clearly logged)
  const ensureUser = async ({ fullName, email, role, password, permissions = [] }) => {
    let user = await User.findOne({ email });
    if (!user) {
      user = await User.create({
        fullName,
        email,
        passwordHash: await bcrypt.hash(password, 12),
        role,
        permissions,
        accountStatus: ACCOUNT_STATUS.ACTIVE,
        emailVerified: true,
      });
    }
    return user;
  };

  const admin = await ensureUser({
    fullName: 'मुख्य संपादक (डेमो Admin)',
    email: 'admin@shabdban.local',
    role: ROLES.ADMIN,
    password: 'Admin@ShabdBan123',
  });
  const coAdmin = await ensureUser({
    fullName: 'समीक्षा संपादक (डेमो Co-Admin)',
    email: 'coadmin@shabdban.local',
    role: ROLES.CO_ADMIN,
    permissions: [CO_ADMIN_PERMISSIONS.REVIEW_ARTICLES, CO_ADMIN_PERMISSIONS.MANAGE_REPORTERS],
    password: 'CoAdmin@ShabdBan123',
  });
  const reporter = await ensureUser({
    fullName: 'राजेश शर्मा (डेमो संवाददाता)',
    email: 'reporter@shabdban.local',
    role: ROLES.REPORTER,
    password: 'Reporter@ShabdBan123',
  });
  await ensureUser({
    fullName: 'अनन्या वर्मा (डेमो पाठक)',
    email: 'reader@shabdban.local',
    role: ROLES.READER,
    password: 'Reader@ShabdBan123',
  });

  await ReporterProfile.findOneAndUpdate(
    { userId: reporter._id },
    {
      $setOnInsert: {
        userId: reporter._id,
        displayName: 'राजेश शर्मा',
        designation: 'वरिष्ठ संवाददाता (डेमो)',
        bio: 'उत्तर प्रदेश के स्थानीय प्रशासन, शिक्षा और विकास से जुड़े विषयों पर रिपोर्टिंग।',
        stateId: upState._id,
        districtId: districtMap['lucknow']._id,
        reportingArea: 'लखनऊ एवं मध्य उत्तर प्रदेश',
        status: ACCOUNT_STATUS.ACTIVE,
        approvedBy: admin._id,
        approvedAt: new Date(),
      },
    },
    { upsert: true }
  );

  // Seed demo published articles idempotently
  let createdCount = 0;
  for (let i = 0; i < DEMO_ARTICLES.length; i += 1) {
    const item = DEMO_ARTICLES[i];
    const slug = createSlug(`demo-${item.categorySlug}-${i + 1}`);
    const exists = await Article.findOne({ slug });
    if (exists) continue;

    const category = categoryMap[item.categorySlug];
    const district = districtMap[item.districtSlug];
    const publishedAt = new Date(Date.now() - i * 3600 * 1000 * 3);

    const article = await Article.create({
      slug,
      authorId: reporter._id,
      categoryId: category._id,
      stateId: upState._id,
      locationId: district._id,
      status: ARTICLE_STATUS.PUBLISHED,
      isBreaking: Boolean(item.isBreaking),
      breakingPriority: item.breakingPriority || 0,
      isFeatured: Boolean(item.isFeatured),
      priority: item.priority || 0,
      isDemo: true,
      everSubmitted: true,
      submittedAt: new Date(publishedAt.getTime() - 3600 * 1000),
      verifiedAt: new Date(publishedAt.getTime() - 1800 * 1000),
      verifiedBy: coAdmin._id,
      publishedAt,
      publishedBy: admin._id,
      searchText: normalizeSearchText(
        [item.headline, item.summary, item.reportingLocation, ...item.tags].join(' ')
      ),
    });

    const rev = await ArticleRevision.create({
      articleId: article._id,
      revisionNumber: 1,
      headline: item.headline,
      summary: item.summary,
      content: item.content,
      categoryId: category._id,
      stateId: upState._id,
      locationId: district._id,
      reportingLocation: item.reportingLocation,
      sourceReferences: [
        {
          title: 'ShabdBan Demo Data (Local MVP)',
          url: '',
          note: 'स्पष्ट रूप से चिह्नित स्थानीय परीक्षण समाचार',
        },
      ],
      tags: item.tags,
      isImmutable: true,
      editedBy: reporter._id,
    });

    article.currentRevisionId = rev._id;
    article.verifiedRevisionId = rev._id;
    article.publishedRevisionId = rev._id;
    await article.save();

    await ArticleStatusHistory.create({
      articleId: article._id,
      revisionId: rev._id,
      fromStatus: ARTICLE_STATUS.VERIFIED,
      toStatus: ARTICLE_STATUS.PUBLISHED,
      changedBy: admin._id,
      note: 'डेमो डेटा सीड स्क्रिप्ट द्वारा प्रकाशित',
    });

    createdCount += 1;
  }

  console.log(
    `Seed complete: ${CATEGORIES.length} categories, ${locationCatalog.stateCount} states/UTs, ${locationCatalog.districtCount} districts, ${createdCount} new demo articles.`
  );
  console.log('Demo accounts (LOCAL DEV ONLY):');
  console.log('  Admin:    admin@shabdban.local / Admin@ShabdBan123');
  console.log('  Co-Admin: coadmin@shabdban.local / CoAdmin@ShabdBan123');
  console.log('  Reporter: reporter@shabdban.local / Reporter@ShabdBan123');
  console.log('  Reader:   reader@shabdban.local / Reader@ShabdBan123');

  await disconnectDatabase();
};

seedDemo().catch((err) => {
  console.error('Demo seed failed:', err);
  process.exit(1);
});
