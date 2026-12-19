import type { Rubric } from "./schemas";

export const SAMPLE_JD = `AI-First Software Engineer (Remote)
Lumen Growth Studio - a digital marketing agency helping financial advisors win clients online

About the role
We are looking for a rockstar developer to join our young and energetic team. You will be a ninja who ships AI-powered tools that automate how our account managers create content, manage CRM data and report on campaigns. He will own features from idea to production.

What you'll do
- Build and ship AI features with LLMs (prompting, structured outputs, RAG) inside our client-facing web apps
- Take products from 0 to 1: scope, build, deploy, iterate
- Automate marketing workflows with tools like n8n or Zapier and glue them to our CRM
- Work directly with account managers to understand their real workflow

What we're looking for
- 3+ years of professional software engineering experience
- Strong TypeScript with React / Next.js in production
- Hands-on experience building LLM-powered features (OpenAI, Gemini or Claude APIs)
- Track record of shipping complete products end-to-end
- Native English speaker and digital native who thrives in a work-hard-play-hard culture

Nice to have
- Node.js or Python backends
- Workflow automation (n8n, Zapier, Make)
- Marketing, CRM or SEO tooling experience
- CI/CD and deployment on Vercel, Docker or GitHub Actions

Beware of: a history of repeated very short stints, or resumes full of buzzwords with no shipped work.`;

/** Pre-built scorecard for the sample JD. Lets the demo work with no API key. */
export const SAMPLE_RUBRIC: Rubric = {
  roleTitle: "AI-First Software Engineer",
  company: "Lumen Growth Studio",
  experienceLevel: "Mid-level, 3+ years",
  summary:
    "Ship AI-powered web tools for a marketing agency, owning features from idea to production.",
  criteria: [
    {
      id: "m1",
      type: "must",
      label: "Production TypeScript / React / Next.js",
      weight: 5,
      keywords: ["typescript", "react", "next.js", "nextjs"],
      weakKeywords: ["javascript", "vue", "angular"],
    },
    {
      id: "m2",
      type: "must",
      label: "Built LLM-powered features (prompting, structured outputs, RAG)",
      weight: 5,
      keywords: [
        "llm",
        "openai",
        "gemini",
        "claude",
        "rag",
        "prompt",
        "langchain",
        "embeddings",
        "structured output",
        "function calling",
      ],
      weakKeywords: ["machine learning", "ml", "ai", "chatbot", "nlp"],
    },
    {
      id: "m3",
      type: "must",
      label: "Shipped complete products end-to-end (0 to 1)",
      weight: 4,
      keywords: ["shipped", "launched", "from scratch", "end-to-end", "mvp", "0 to 1", "built and deployed"],
      weakKeywords: ["contributed", "assisted", "supported"],
    },
    {
      id: "m4",
      type: "must",
      label: "3+ years of professional experience",
      weight: 3,
      keywords: [],
      minYears: 3,
    },
    {
      id: "n1",
      type: "nice",
      label: "Node.js or Python backends",
      weight: 3,
      keywords: ["node", "node.js", "python", "fastapi", "express", "django"],
    },
    {
      id: "n2",
      type: "nice",
      label: "Workflow automation (n8n, Zapier, Make)",
      weight: 3,
      keywords: ["n8n", "zapier", "make.com", "workflow automation"],
      weakKeywords: ["automation", "automated"],
    },
    {
      id: "n3",
      type: "nice",
      label: "Marketing / CRM / SEO tooling",
      weight: 2,
      keywords: ["marketing", "crm", "seo", "hubspot", "campaign", "lead generation"],
    },
    {
      id: "n4",
      type: "nice",
      label: "CI/CD and deployment (Vercel, Docker, GitHub Actions)",
      weight: 2,
      keywords: ["ci/cd", "github actions", "docker", "vercel", "aws"],
    },
    {
      id: "r1",
      type: "red_flag",
      label: "Repeated very short stints (under 7 months)",
      weight: 3,
      keywords: ["3 months", "4 months", "5 months", "6 months"],
      minHits: 2,
    },
    {
      id: "r2",
      type: "red_flag",
      label: "Buzzword-heavy profile with little shipped work",
      weight: 3,
      keywords: ["thought leader", "visionary", "synergy", "rockstar", "passionate about ai", "ai enthusiast"],
      minHits: 2,
    },
  ],
};

export const SAMPLE_RESUMES: { fileName: string; text: string }[] = [
  {
    fileName: "aarav_menon.txt",
    text: `Aarav Menon
Full-Stack AI Engineer | aarav.menon@example.com
5 years of professional experience building web products.

Experience
Senior Engineer, PromptLoop (2022-2026)
- Built and deployed a Next.js + TypeScript lead-scoring app used by 40 agencies, from scratch to production in 10 weeks.
- Designed Gemini structured-output pipelines and a RAG search over client knowledge bases.
- Automated report delivery with n8n workflows connected to HubSpot CRM and email campaigns.
- Set up CI/CD with GitHub Actions and Vercel preview deploys.
Engineer, Pixelcraft (2021-2022)
- Shipped React dashboards and Node.js APIs for marketing analytics.`,
  },
  {
    fileName: "priya_nair.txt",
    text: `Priya Nair
Software Engineer | priya.nair@example.com
4 years of experience in product engineering.

Experience
Software Engineer, Fintrail (2022-2026)
- Launched an AI document assistant using the OpenAI API with function calling and prompt evaluation harnesses.
- Wrote the TypeScript and React front end and a Python FastAPI backend.
- Built Zapier automations that sync onboarding data into the CRM.
- Shipped three MVPs end-to-end for internal teams, deployed with Docker on AWS.
Skills: TypeScript, React, Python, FastAPI, Docker, AWS, SQL`,
  },
  {
    fileName: "daniel_okafor.txt",
    text: `Daniel Okafor
Senior Frontend Engineer | daniel.okafor@example.com
6 years of experience.

Experience
Lead Engineer, Brightlane (2020-2026)
- Led a Next.js and TypeScript rewrite of a customer portal, shipped to 200k users.
- Integrated the Claude API for summarising support tickets with structured output validation.
- Built an end-to-end content generation tool for the marketing team, launched in 6 weeks.
- Owns CI/CD with GitHub Actions and Vercel.
Education: B.Tech Computer Science`,
  },
  {
    fileName: "meera_krishnan.txt",
    text: `Meera Krishnan
AI Engineer | meera.krishnan@example.com
3 years of experience in applied AI.

Experience
AI Engineer, Vectorly (2023-2026)
- Shipped a RAG assistant using LangChain, embeddings and the OpenAI API for 15 enterprise clients.
- Built prompt templates and LLM evaluation pipelines in Python and FastAPI.
- Launched a Vue.js admin console for the assistant.
- Deployed services with Docker on AWS.
Skills: Python, FastAPI, Vue, JavaScript, Docker`,
  },
  {
    fileName: "rohan_das.txt",
    text: `Rohan Das
Full-Stack Developer | rohan.das@example.com
4 years of experience building web apps.

Experience
Developer, Shopline (2022-2026)
- Shipped a Next.js and TypeScript storefront builder used by 3,000 merchants.
- Built Node.js services and deployed with Vercel and GitHub Actions.
- Created SEO landing page generators for marketing teams.
Education: B.E. Computer Science, with a machine learning elective and coursework in NLP.`,
  },
  {
    fileName: "sana_sheikh.txt",
    text: `Sana Sheikh
Junior Full-Stack Engineer | sana.sheikh@example.com
2 years of experience.

Experience
Software Engineer, Craftly (2024-2026)
- Built a React and TypeScript recommendation widget using the Gemini API with structured outputs.
- Contributed to a Next.js marketing site and supported campaign launches.
- Wrote Python scripts to automate weekly reports.
Projects: AI resume tailor (Gemini + Next.js), deployed on Vercel.`,
  },
  {
    fileName: "liam_carter.txt",
    text: `Liam Carter
AI Visionary and Thought Leader | liam.carter@example.com
7 years of experience across many exciting roles.

Summary
Passionate about AI. A visionary rockstar driving synergy between people and technology.

Skills: TypeScript, React, Next.js, LLM, OpenAI, Gemini, RAG, prompt engineering, n8n, Zapier, Python, Node.js, Docker, AWS, CRM, SEO

Experience
Consultant, StartupFuel (4 months)
Product Lead, NovaWorks (5 months)
Strategist, GrowthHive (3 months)`,
  },
  {
    fileName: "ananya_iyer.txt",
    text: `Ananya Iyer
Data Scientist | ananya.iyer@example.com
5 years of experience in data science.

Experience
Data Scientist, Quantiva (2021-2026)
- Trained machine learning models for churn prediction using Python and scikit-learn.
- Built dashboards in Tableau and wrote SQL pipelines.
- Presented NLP experiments on customer reviews to leadership.
Skills: Python, SQL, scikit-learn, Tableau, Pandas`,
  },
  {
    fileName: "kevin_brooks.txt",
    text: `Kevin Brooks
Senior Java Engineer | kevin.brooks@example.com
10 years of experience in enterprise software.

Experience
Principal Engineer, Banksys (2016-2026)
- Maintained Java Spring services for core banking transactions.
- Led migration of Oracle databases and Jenkins pipelines.
- Mentored 8 engineers and supported quarterly releases.
Skills: Java, Spring, Oracle, Jenkins, Kubernetes`,
  },
  {
    fileName: "fatima_zahra.txt",
    text: `Fatima Zahra
Final-year Computer Science Student | fatima.zahra@example.com

Projects
- Launched an AI recruiter assistant from scratch with Next.js, TypeScript and the Gemini API, using structured outputs and RAG over resumes; 300 active users.
- Shipped a Chrome extension that drafts LinkedIn outreach with the OpenAI API, deployed on Vercel.
- Built a Node.js and Python backend with GitHub Actions CI/CD.
Achievements: Winner of 4 national hackathons; led a 30-member developer community.
Internship: Web developer intern at BlueRiver (3 months).`,
  },
  {
    fileName: "vikram_rao.txt",
    text: `Vikram Rao
Marketing Technology Engineer | vikram.rao@example.com
4 years of experience in marketing technology.

Experience
Marketing Engineer, ReachOut (2022-2026)
- Built an LLM copywriting assistant with the OpenAI API and prompt libraries, launched to 60 account managers.
- Created 40+ n8n and Zapier workflow automations connected to HubSpot CRM.
- Developed React and TypeScript dashboards for campaign reporting.
- Shipped a lead generation microsite end-to-end with Next.js, deployed on Vercel.`,
  },
  {
    fileName: "tom_becker.txt",
    text: `Tom Becker
Full-Stack Developer | tom.becker@example.com
5 years of experience as a contractor.

Experience
Contract Developer, Appwise (4 months)
- Built a React and TypeScript admin panel.
Contract Developer, Cloudnine (5 months)
- Shipped an OpenAI-powered chatbot with prompt chaining and Node.js APIs, end-to-end.
Contract Developer, Mapleleaf (3 months)
- Launched a Next.js marketing site with SEO tooling.`,
  },
];
