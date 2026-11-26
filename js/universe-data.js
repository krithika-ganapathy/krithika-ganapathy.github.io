/*
 * The data behind the galaxy on the home page, the small method graphs on the work page,
 * and the list view. Edit this file to add or change anything in the sky.
 *
 * clusters  Constellations: curated domains, ordered so neighbouring colours stay distinguishable.
 *           Colours live in tokens.css as --c-<id> and follow the constellation, never its rank.
 * methods   Skills, methods and tools: the faint stars. `home` is the constellation a method sits
 *           in; null means a general tool. `key` keeps its label visible when a constellation is open.
 * work      Roles, projects and causes: the bright stars. `cluster` is the constellation it belongs
 *           to, `also` the others it genuinely touches, `uses` the method ids it draws on.
 *
 * Every line between a star and a method is one entry in a `uses` list, sourced from the CV
 * (Nov 2026), LinkedIn, or a document in pdfs/. The constellations are a hand-made grouping,
 * not a computed clustering, and the caption in the galaxy says so.
 */
window.UNIVERSE = {
  clusters: [
    { id: "commercial", name: "Commercial analytics", short: "Commercial" },
    { id: "ml", name: "Machine learning & AI", short: "ML & AI" },
    { id: "experiment", name: "Experimentation & causal", short: "Experiments" },
    { id: "research", name: "Research & human-AI", short: "Research" },
    { id: "story", name: "Data storytelling", short: "Storytelling" },
    { id: "community", name: "Community & leadership", short: "Community" }
  ],

  methods: [
    { id: "retention", name: "Retention analysis", home: "commercial" },
    { id: "segmentation", name: "Customer segmentation", home: "commercial", key: true },
    { id: "lifecycle", name: "Customer lifecycle analytics", home: "commercial" },
    { id: "personalisation", name: "Personalisation", home: "commercial" },
    { id: "propensity", name: "Propensity-based decisioning", home: "commercial" },
    { id: "adobe", name: "Adobe Target and Analytics", home: "commercial" },
    { id: "validation", name: "Data quality validation", home: "commercial" },

    { id: "abtest", name: "A/B testing", home: "experiment", key: true },
    { id: "causal", name: "Causal inference", home: "experiment", key: true },
    { id: "mmm", name: "Marketing mix modelling", home: "experiment", key: true },
    { id: "bayes", name: "Bayesian modelling (PyMC, Robyn)", home: "experiment" },
    { id: "stats", name: "Statistical modelling", home: "experiment" },

    { id: "predictive", name: "Predictive modelling", home: "ml", key: true },
    { id: "clustering", name: "Clustering", home: "ml", key: true },
    { id: "mlpipelines", name: "ML environments and pipelines", home: "ml" },
    { id: "agents", name: "AI agents (Google ADK)", home: "ml", key: true },
    { id: "finetuning", name: "LLM fine-tuning (SFT, DPO)", home: "ml" },
    { id: "synthetic", name: "Synthetic data generation", home: "ml" },
    { id: "coding", name: "Arithmetic coding", home: "ml" },

    { id: "mixed", name: "Mixed-methods research", home: "research", key: true },
    { id: "survey", name: "Surveys", home: "research" },
    { id: "interviews", name: "Interviews", home: "research" },
    { id: "thematic", name: "Thematic analysis", home: "research" },
    { id: "literature", name: "Literature synthesis", home: "research" },

    { id: "dashboards", name: "Dashboards and simulators", home: "story", key: true },
    { id: "readouts", name: "Stakeholder readouts", home: "story" },
    { id: "charts", name: "Tableau and Flourish", home: "story" },
    { id: "scraping", name: "Web scraping", home: "story" },
    { id: "reporting", name: "Reporting and editing", home: "story" },

    { id: "representation", name: "Representation and governance", home: "community" },
    { id: "facilitation", name: "Facilitation and events", home: "community" },
    { id: "teaching", name: "Teaching and mentoring", home: "community", key: true },
    { id: "comms", name: "Communications", home: "community" },

    { id: "python", name: "Python", home: null, key: true },
    { id: "sql", name: "SQL and BigQuery", home: null, key: true },
    { id: "gcp", name: "GCP", home: null }
  ],

  work: [
    {
      id: "churn-model", name: "Customer downgrade prediction", short: "Downgrade prediction",
      cluster: "commercial", also: ["ml"], org: "Sky", sky: true,
      start: "2025-09", end: null, href: "work.html#case-churn",
      summary: "Downgrade prediction models and end-to-end ML pipelines that identify at-risk customers and the key drivers of churn, to inform targeted retention strategies.",
      uses: ["predictive", "mlpipelines", "retention"]
    },
    {
      id: "vip-retention", name: "Sky VIP incremental retention", short: "VIP retention value",
      cluster: "commercial", also: ["experiment"], org: "Sky", sky: true,
      start: "2025-09", end: null, href: "work.html#case-retention",
      summary: "Statistical modelling and causal inference to quantify the incremental retention benefit of Sky VIP's loyalty programme, across segments and products.",
      uses: ["causal", "stats", "retention", "segmentation"]
    },
    {
      id: "vip-segments", name: "Sky VIP customer segmentation", short: "VIP segmentation",
      cluster: "commercial", also: ["ml"], org: "Sky", sky: true,
      start: "2025-09", end: null, href: "work.html#case-segments",
      summary: "Clustering and statistical modelling across 10M+ Sky VIP customers, loyalty tiers and products, finding behavioural patterns and lifecycle trends.",
      uses: ["clustering", "stats", "segmentation", "lifecycle"]
    },
    {
      id: "loyalty-tests", name: "Loyalty rewards impact and A/B tests", short: "Loyalty tests",
      cluster: "experiment", also: ["commercial"], org: "Sky", sky: true,
      start: "2025-09", end: null, href: "work.html#case-loyalty",
      summary: "Impact analysis and A/B tests on loyalty rewards and interventions, informing targeting and reward optimisation.",
      uses: ["abtest", "causal", "retention"]
    },
    {
      id: "adk-dashboard", name: "AI-powered VIP analytics dashboard", short: "ADK analytics agent",
      cluster: "ml", also: ["commercial", "story"], org: "Sky", sky: true,
      start: "2025-09", end: null, href: "work.html#case-adk",
      summary: "An automated dashboard built with Google's Agent Development Kit and BigQuery, for AI-powered analysis and monitoring of key Sky VIP metrics.",
      uses: ["agents", "sql", "dashboards"]
    },
    {
      id: "personalisation-tests", name: "Personalisation A/B tests", short: "Personalisation tests",
      cluster: "experiment", also: ["commercial"], org: "Sky", sky: true,
      start: "2025-09", end: null, href: "work.html#case-abtests",
      summary: "A/B tests across Sky.com and the Sky app for 200K+ weekly users, on 10M+ customer records, evaluating personalisation and customer journeys.",
      uses: ["abtest", "sql", "gcp", "personalisation"]
    },
    {
      id: "decisioning", name: "Offer decisioning and ML migration", short: "Offer decisioning",
      cluster: "commercial", also: ["ml"], org: "Sky", sky: true,
      start: "2025-09", end: null, href: "work.html#case-decisioning",
      summary: "Targeting attributes from propensity scores, offer evaluation in Adobe, and validation behind moving 90% of decisioning traffic to a cloud ML environment.",
      uses: ["propensity", "adobe", "validation", "mlpipelines", "personalisation"]
    },
    {
      id: "mmm-pipeline", name: "Sky Mobile Bayesian marketing mix model", short: "Bayesian MMM",
      cluster: "commercial", also: ["experiment"], org: "Sky", sky: true,
      start: "2025-09", end: null, href: "work.html#case-mmm",
      summary: "An end-to-end Bayesian MMM pipeline in Python and BigQuery that saves 10+ hours a week, with Robyn and PyMC evaluated as alternatives.",
      uses: ["mmm", "bayes", "python", "sql"]
    },
    {
      id: "budget-simulator", name: "Marketing budget simulator", short: "Budget simulator",
      cluster: "commercial", also: ["story"], org: "Sky", sky: true,
      start: "2025-09", end: null, href: "work.html#case-simulator",
      summary: "An interactive dashboard where marketing stakeholders adjust channel spend, forecast ROI and compare scenarios, used for quarterly planning.",
      uses: ["dashboards", "mmm", "readouts"]
    },
    {
      id: "minicrunch", name: "MiniCrunch: LLM text compression", short: "MiniCrunch",
      cluster: "ml", also: [], org: "Mistral Hackathon", when: "2026",
      start: "2026-02", end: "2026-03", href: "work.html#case-minicrunch",
      summary: "Lossless text compression using a language model's token predictions and arithmetic coding.",
      uses: ["coding", "python"]
    },
    {
      id: "tavgen", name: "Text-to-educational-video generation", short: "Text-to-video model",
      cluster: "ml", also: ["story"], org: "Anna University",
      start: "2024-01", end: "2024-04", href: "work.html#case-tavgen",
      summary: "Fine-tuned Mistral-7B to write Manim animation code from maths prompts, then narrated the result.",
      uses: ["finetuning", "synthetic", "python"]
    },
    {
      id: "genai-study", name: "How students use generative AI", short: "GenAI learning study",
      cluster: "research", also: ["story", "experiment"], org: "LSE Changemakers",
      start: "2024-11", end: "2025-07", href: "research.html#genai",
      summary: "A mixed-methods study with the LSE Data Science Institute on GenAI adoption, trust and risk, informing LSE's GenAI policy.",
      uses: ["mixed", "survey", "thematic", "stats", "readouts"]
    },
    {
      id: "hiring-thesis", name: "Tactical authenticity: algorithmic hiring", short: "Algorithmic hiring thesis",
      cluster: "research", also: [], org: "LSE",
      start: "2025-01", end: "2025-08", href: "research.html#thesis",
      summary: "Twelve interviews on how graduates navigate hiring algorithms. MSc dissertation, awarded Distinction.",
      uses: ["interviews", "thematic"]
    },
    {
      id: "systems-survey", name: "Distributed computing survey", short: "Distributed systems paper",
      cluster: "research", also: [], org: "Anna University", when: "2023 to 2024",
      start: "2023-06", end: "2024-05", href: "research.html#publications",
      summary: "First author on a survey of distributed computing techniques, presented at a conference in 2024.",
      uses: ["literature"]
    },
    {
      id: "lse-essays", name: "LSE data and society essays", short: "Data and society essays",
      cluster: "research", also: ["story"], org: "LSE", when: "2024 to 2025",
      start: "2024-09", end: "2025-09", href: "research.html#publications",
      summary: "Critical analyses of the EU AI Act, applicant tracking systems and smart borders.",
      uses: ["literature"]
    },
    {
      id: "the-hindu", name: "Data journalism at The Hindu", short: "The Hindu data desk",
      cluster: "story", also: [], org: "The Hindu",
      start: "2023-07", end: "2023-08", href: "research.html#journalism",
      summary: "Scraped, cleaned and analysed data for the Data Point section, built visuals in Flourish and Tableau, and wrote daily News in Numbers briefs.",
      uses: ["scraping", "charts", "stats"]
    },
    {
      id: "times-of-india", name: "Reporting at The Times of India", short: "Times of India reporting",
      cluster: "story", also: ["research"], org: "The Times of India",
      start: "2023-02", end: "2023-05", href: "research.html#journalism",
      summary: "Eight bylined pieces across the Bureau, City and Features desks, including an exclusive through investigative reporting.",
      uses: ["reporting", "interviews"]
    },
    {
      id: "guindy-times", name: "Deputy Editor, The Guindy Times", short: "The Guindy Times",
      cluster: "story", also: ["community"], org: "Anna University",
      start: "2022-08", end: "2023-05", href: "experience.html#exp-guindy",
      summary: "Wrote and edited bilingual English and Tamil content for Anna University's official magazine and its 10.6k-follower Instagram, and co-produced podcasts and videos.",
      uses: ["reporting", "comms"]
    },
    {
      id: "pgt-officer", name: "Postgraduate Taught Officer, LSESU", short: "PGT Officer",
      cluster: "community", also: ["research"], org: "LSE Students' Union",
      start: "2024-10", end: "2025-06", href: "experience.html#exp-pgt",
      summary: "Represented 6k+ postgraduates, advised the SU Executive Committee, and sat on LSE's Education Committee and two sub-committees. Overall Individual Excellence Award, LSESU 2025.",
      uses: ["representation", "facilitation"]
    },
    {
      id: "lsesu-admin", name: "Administrator to the General Secretary and CEO", short: "LSESU administrator",
      cluster: "community", also: [], org: "LSE Students' Union",
      start: "2025-01", end: "2025-07", href: "experience.html#exp-admin",
      summary: "Managed diaries and event schedules for the General Secretary and acting CEO, and supported governance processes.",
      uses: ["representation", "comms"]
    },
    {
      id: "consent-ed", name: "Consent Ed Facilitator, LSESU", short: "Consent Ed",
      cluster: "community", also: [], org: "LSE Students' Union",
      start: "2024-09", end: "2024-11", href: "experience.html#exp-consent",
      summary: "Organised 15+ in-person sessions and reached 500+ incoming students on support, reporting systems and policy.",
      uses: ["facilitation", "teaching"]
    },
    {
      id: "sky-etn", name: "Sky Emerging Talent Committee", short: "Sky Emerging Talent",
      cluster: "community", also: [], org: "Sky", sky: true,
      start: "2026-01", end: null, href: "experience.html#exp-etn",
      summary: "Communication Lead for Sky's early-careers network, and early careers support.",
      uses: ["comms", "facilitation"]
    },
    {
      id: "ems-mentor", name: "Ethnic Minority Scheme Mentor, LSESU", short: "EMS mentor",
      cluster: "community", also: [], org: "LSE Students' Union",
      start: "2025-11", end: "2026-06", href: "experience.html#exp-ems",
      summary: "Mentoring through the LSESU Ethnic Minority Scheme.",
      uses: ["teaching"]
    },
    {
      id: "teach-for-india", name: "Teaching Volunteer, Teach For India", short: "Teach For India",
      cluster: "community", also: [], org: "Teach For India", when: "Summers of 2022 and 2023",
      start: "2022-07", end: "2023-08", href: "experience.html#exp-tfi",
      summary: "Taught mathematics to a batch of 90 seventh-graders and to a small group of fourth-graders at Chennai schools.",
      uses: ["teaching"]
    },
    {
      id: "nss", name: "Student Volunteer, National Service Scheme", short: "National Service Scheme",
      cluster: "community", also: [], org: "National Service Scheme",
      start: "2021-02", end: "2022-08", href: "experience.html#exp-nss",
      summary: "Clean-ups and service activities across Chennai, and a three-day service camp in Keelameni village.",
      uses: ["facilitation"]
    }
  ]
};
