// Explicit synthetic fixtures, including the user's five examples. Never live results.
export const audienceScenarios = [
  {
    name: "TryMacApps", domain: "trymacapps.com", type: "Directory",
    description: "Discover a curated collection of useful Mac apps and independent macOS software. Mac users, developers, designers and productivity enthusiasts share useful applications and showcase indie projects.",
    positive: [
      "First Mac after 10+ years on Windows. What's the first app you install?",
      "10 Free Apps That Should Be Built Into macOS",
      "Best Mac Apps of Reddit",
      "What are your favourite lesser-known Mac applications?",
      "Where do you discover new independent Mac apps?",
      "I built a Mac utility to organize my desktop",
    ],
    negative: "A photo of a cat asleep on a sofa",
  },
  {
    name: "Awwwards", domain: "awwwards.com", type: "Portfolio/showcase platform",
    description: "Awwwards recognizes and promotes website design through website awards. Web designers and creative agencies discover design inspiration, share portfolios, showcase websites and exchange creative critiques.",
    positive: ["Share your favourite web design inspiration resources", "I built a portfolio website and would love design feedback", "Creative agency website design workflow"],
    negative: "Which Mac app should I install to clean disk space?",
  },
  {
    name: "PlanGarden", domain: "plangarden.com", type: "SaaS product",
    description: "Project management software for teams to plan projects, assign tasks, coordinate delivery and automate recurring work. Team leads share project planning workflows, productivity tools and collaboration practices.",
    positive: ["Share your project planning workflow for small teams", "Our favourite project management tools", "How we automate recurring project tasks"],
    negative: "Best photography lenses for wildlife",
  },
  {
    name: "Supabase", domain: "supabase.com", type: "Developer tool",
    description: "Supabase is an open source backend platform for developers. Build applications with a Postgres database, user authentication, realtime subscriptions and data APIs. Developers share database workflows and backend projects.",
    positive: ["Favourite Postgres database tools", "Sharing realtime database workflows", "I built a backend with user authentication"],
    negative: "Best photography lenses for wildlife",
  },
];
