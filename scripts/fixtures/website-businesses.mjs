// Small, deterministic examples of business descriptions versus displayed content.
// Descriptions exercise general business-model rules, not a domain-specific override.
export const websiteBusinesses = [
  {
    name: "Awwwards", domain: "awwwards.com", type: "Portfolio/showcase platform",
    description: "Awwwards recognizes and promotes outstanding website design through website awards for designers, developers and web agencies.",
    about: "Our website awards celebrate digital design. A meeting point where design professionals find inspiration, connect and share critiques.",
    body: '<a href="/submit/">Submit your website</a><h2>Directory</h2>',
    category: /web design.*awards/i,
  },
  {
    name: "PlanGarden", domain: "plangarden.com", type: "SaaS product",
    description: "PlanGarden is project management software for teams to plan projects, assign tasks and track delivery.",
    about: "Our cloud software helps teams coordinate project work and automate recurring tasks.",
    body: '<h2>Project management</h2><p>Plan projects and manage tasks in one workspace.</p>', category: /project management/i,
  },
  {
    name: "Cedar Goods", domain: "cedargoods.com", type: "E-commerce store",
    description: "Cedar Goods is an online store selling handcrafted home products. Shop our ceramics and gifts.",
    about: "We sell handmade homeware directly to customers through our online shop.",
    body: '<section class="product-grid"><div class="product-card"><h2>Gold Front vase</h2><a href="/products/gold-vase">Buy this vase</a></div></section>', category: /retail/i,
  },
  {
    name: "ForgeBase", domain: "forgebase.com", type: "Developer tool",
    description: "ForgeBase is a developer tool with a Postgres database, user authentication, data APIs and edge functions.",
    about: "We help developers build applications with a managed backend platform.",
    body: '<h2>Postgres database</h2><p>Manage user authentication and edge functions.</p>', category: /backend|development/i,
  },
  {
    name: "LensLink", domain: "lenslink.com", type: "Marketplace",
    description: "LensLink is a marketplace connecting buyers and sellers of photography services.",
    about: "Browse photographers, contact providers and book their work through the marketplace.",
    body: '<section class="listing-item"><h2>Gold Front Studio</h2><p>We offer an AI notetaker and Postgres database.</p></section>', category: /marketplace/i,
  },
  {
    name: "FindWorks", domain: "findworks.com", type: "Directory",
    description: "FindWorks is a curated directory of creative agencies and independent professionals. Find and compare businesses.",
    about: "Our directory helps clients find and compare listed agencies and professionals.",
    body: '<article><h2>Ethiack</h2><p>A developer tool with user authentication.</p></article>', category: /discovery/i,
  },
  {
    name: "Northstar", domain: "northstar.com", type: "Agency/service business",
    description: "Northstar is a digital agency. We provide design and development services, consulting and strategy.",
    about: "We are a creative agency helping clients with web design, engineering and consulting services.",
    body: '<section class="portfolio-item"><h2>Gold Front</h2><p>A cloud software platform we designed for a client.</p></section>', category: /services/i,
  },
  {
    name: "SkillHarbor", domain: "skillharbor.com", type: "Educational platform",
    description: "SkillHarbor is an educational platform with online courses and lessons for learners.",
    about: "Our online school helps students develop practical skills through courses and training.",
    body: '<div class="course-card"><h2>Ethiack Security Bootcamp</h2></div>', category: /education|training/i,
  },
  {
    name: "SignalJournal", domain: "signaljournal.com", type: "Media/publication",
    description: "SignalJournal is an independent publication. We publish technology journalism and editorial stories for readers.",
    about: "Our newsroom publishes independent news and editorial articles.",
    body: '<article><h2>Gold Front launches an AI notetaker</h2></article>', category: /publication/i,
  },
  {
    name: "MakerCircle", domain: "makercircle.com", type: "Community",
    description: "MakerCircle is a community for independent makers to exchange knowledge and join discussions.",
    about: "Our discussion forum brings members together to share experiences and constructive feedback.",
    body: '<div class="listing-item"><h2>Gold Front: our latest member</h2></div>', category: /community/i,
  },
  {
    name: "TrailPocket", domain: "trailpocket.com", type: "Consumer application",
    description: "TrailPocket is a mobile app for tracking hikes and saving personal outdoor routes.",
    about: "Our Android app helps individuals record their own hiking routes.",
    body: '<div class="testimonial"><h2>Gold Front recommends us</h2></div>', category: /consumer software/i,
  },
  {
    name: "PixelHonors", domain: "pixelhonors.com", type: "Portfolio/showcase platform",
    description: "PixelHonors runs website awards that recognize and promote the work of digital designers.",
    about: "Find website design inspiration, submit your website and meet our community of digital creators.",
    body: '<div class="featured-site"><h1>Gold Front</h1></div>', category: /web design.*awards/i,
  },
];

export function businessPages(site) {
  const domain = `https://${site.domain}`;
  const contamination = `<nav><ul><li>Latest</li><li>Nominees</li><li>Gold Front</li></ul></nav><section class="featured-sites"><h1>Ethiack</h1><div class="card-slide"><h3>fitlab</h3><p>Unrelated SaaS software with user authentication.</p></div><h3>Gold Front</h3></section>`;
  return [
    { url: `${domain}/`, html: `<html><head><title>${site.name}</title><meta property="og:site_name" content="${site.name}"><meta name="description" content="${site.description}"><script type="application/ld+json">${JSON.stringify({ "@type": "ItemList", itemListElement: [{ "@type": "Product", name: "Gold Front", description: "A Postgres database SaaS product." }] })}</script></head><body>${contamination}<main>${site.body}</main><footer><p>Cloud software company Latest Nominees Ethiack.</p></footer></body></html>` },
    { url: `${domain}/about-us/`, html: `<html><head><title>About ${site.name}</title><meta name="description" content="${site.about}"></head><body><main><h1>About ${site.name}</h1><p>${site.about}</p></main></body></html>` },
  ];
}
