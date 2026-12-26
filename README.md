# 💸 MoneyTwin — Your Financial Life. Simulated.

### Your money. Your future. Your decisions — simulated.

MoneyTwin is an interactive **Financial Digital Twin** that helps you understand your financial health, simulate real-life financial decisions, forecast your future, and prepare for unexpected financial situations.

Instead of simply tracking where your money goes, MoneyTwin lets you explore where your financial decisions could take you.

> **Don't just manage your money. Simulate your financial future.**

---

## ✨ What is MoneyTwin?

MoneyTwin creates a digital representation of your financial life using your income, expenses, assets, liabilities, savings, and financial goals.

It uses deterministic financial engines and AI-powered assistance to help you:

- Understand your current financial position.
- Simulate hypothetical purchases and financial decisions.
- Visualize your financial future.
- Stress-test your finances against unexpected events.
- Track financial goals and discover actionable recommendations.
- Ask questions about your financial situation using an AI Copilot.

## 🚀 Features

### 1. 📊 Financial Twin — Your Financial Overview

Get a complete picture of your financial health through an interactive dashboard.

- Income and expense tracking.
- Asset and liability management.
- Net worth calculation.
- Monthly cash flow analysis.
- Savings rate and emergency fund coverage.
- Centralized financial profile.

### 2. 🧪 Simulation Lab — What If?

Explore hypothetical financial decisions before making them in real life.

- Simulate major purchases.
- Evaluate loans and EMI commitments.
- Compare financial scenarios.
- Analyze changes in monthly cash flow.
- Save, edit, and revisit simulations.

### 3. 🔮 Future Vision — See What's Ahead

Visualize how your financial situation could evolve over time.

- Long-term financial projections.
- Income and expense growth assumptions.
- Investment growth simulations.
- Financial goal projections.
- Compare different financial futures.

### 4. 🛡️ Financial Stress Testing — Prepare for the Unexpected

Understand how financially resilient you are when life doesn't go according to plan.

Simulate situations such as:

- Job loss.
- Salary reductions.
- Unexpected medical expenses.
- Increased living expenses.
- Delayed freelance payments.
- Custom financial emergencies.

Analyze potential savings depletion, funding shortfalls, and financial recovery.

### 5. 🤖 AI Financial Copilot

An AI-powered assistant that helps you understand your financial data and explore financial decisions.

- Ask questions about your financial health.
- Understand financial metrics.
- Explore hypothetical scenarios.
- Receive contextual financial explanations.
- Configure financial context permissions.
- Customize response and explanation styles.

Supports an optional Gemini integration with a deterministic fallback mode.

### 6. 🎯 Financial Goals & Smart Recommendations

Turn financial ambitions into structured plans.

- Create and manage financial goals.
- Track progress toward targets.
- Estimate required monthly contributions.
- Explore goal feasibility.
- Receive recommendations based on your financial position.

### 7. ⚙️ Settings & Data Management

Personalize your MoneyTwin experience.

- Currency preferences.
- Theme and accessibility settings.
- Financial preferences.
- AI context permissions.
- Data import and export.
- Local account data management.

---

## 🧠 How MoneyTwin Works

MoneyTwin follows a modular architecture built around a centralized financial profile and shared financial calculation engine.

```text
                 ┌─────────────────────┐
                 │   Financial Profile │
                 │ Income • Expenses   │
                 │ Assets • Liabilities│
                 │ Goals               │
                 └──────────┬──────────┘
                            │
                 ┌──────────▼──────────┐
                 │ Financial Engine    │
                 │ Shared Calculations │
                 └──────────┬──────────┘
                            │
        ┌───────────────────┼───────────────────┐
        │                   │                   │
   ┌────▼─────┐       ┌─────▼─────┐       ┌─────▼─────┐
   │Simulation│       │Future     │       │Stress     │
   │Lab       │       │Vision     │       │Testing    │
   └────┬─────┘       └─────┬─────┘       └─────┬─────┘
        │                   │                   │
        └───────────────────┼───────────────────┘
                            │
                 ┌──────────▼──────────┐
                 │    AI Copilot       │
                 │ Context & Tools     │
                 └─────────────────────┘
```

### Architecture principles

- Centralized financial profile.
- Shared deterministic calculation logic.
- Independent modular feature architecture.
- Reproducible financial scenario snapshots.
- Browser-based persistence.
- Configurable AI context permissions.

---

## 🛠️ Tech Stack

| Technology | Purpose |
|---|---|
| React 18 | Frontend application |
| TypeScript | Type safety |
| Vite | Development and build tooling |
| Tailwind CSS | Styling |
| Recharts | Financial data visualization |
| Vitest | Automated testing |
| Gemini API | Optional AI Copilot integration |
| localStorage | Financial profile and application persistence |
| sessionStorage | Session-scoped AI API key |

---

## 📂 Project Structure

```text
src/
├── assets/
├── copilot/
│   ├── Copilot.tsx
│   ├── orchestrator.ts
│   ├── tools.ts
│   └── useCopilot.ts
│
├── future/
│   ├── engine.ts
│   ├── FutureVision.tsx
│   └── useFutureVision.ts
│
├── goals/
│   ├── planning.ts
│   ├── recommendations.ts
│   └── FinancialGoals.tsx
│
├── settings/
│   ├── dataTransfer.ts
│   ├── Settings.tsx
│   └── useSettings.ts
│
├── simulation/
│   ├── engine.ts
│   ├── SimulationLab.tsx
│   └── useSimulations.ts
│
├── stress/
│   ├── engine.ts
│   ├── StressTesting.tsx
│   └── useStressScenarios.ts
│
├── __tests__/
│   ├── financialAudit.test.ts
│   └── bugFixesRegression.test.ts
│
├── App.tsx
├── finance.ts
├── schema.ts
├── types.ts
└── useProfile.ts
```

---

## ⚡ Getting Started

### Prerequisites

Make sure you have installed:

- [Node.js](https://nodejs.org/)
- npm
- Git

### 1. Clone the repository

```bash
git clone YOUR_REPOSITORY_URL
```

### 2. Navigate to the project

```bash
cd GIFT
```

### 3. Install dependencies

```bash
npm install
```

### 4. Start the development server

```bash
npm run dev
```

Open the local URL provided by Vite in your browser.

### 5. Build for production

```bash
npm run build
```

---

## 🧪 Testing

MoneyTwin includes automated tests for financial calculations, simulation logic, and bug regression coverage.

Run the test suite:

```bash
npm test
```

### Latest verification

| Check | Result |
|---|---|
| Financial audit tests | 14 passed |
| Bug regression tests | 11 passed |
| Total automated tests | **25 passed** |
| TypeScript check | Passed |
| Production build | Passed |

<sub>Verification results from the development environment on December 26, 2026.</sub>

---

## 🔐 Privacy & Data Handling

MoneyTwin currently operates as a client-side application.

- Financial profile and application data are stored in browser localStorage.
- The optional Gemini API key is stored in sessionStorage.
- AI context permissions control which financial categories can be shared with the Copilot.
- No backend database or server-side account system is currently included.

**Important:** Clearing browser data can remove locally stored financial information. Export your data regularly if you want to retain a backup.

When using the optional Gemini integration, financial context may be sent to Google's API according to your enabled permissions and the application's AI workflow. Avoid entering sensitive information you do not want processed by an external service.

---

## 🗺️ Future Scope

MoneyTwin is an evolving project. Potential future improvements include:

- Secure backend and database integration.
- Multi-device financial synchronization.
- Authentication and user accounts.
- Advanced financial forecasting.
- More sophisticated AI-powered financial insights.
- Interactive scenario comparison.
- Automated financial data integrations.
- Improved financial reporting and analytics.

---

## 🎯 Project Vision

MoneyTwin explores a different approach to personal finance.

Traditional financial tools tell you what happened to your money.

MoneyTwin helps you explore what *could* happen next.

The goal is to make financial planning more interactive, understandable, and forward-looking — allowing people to experiment with financial decisions in a simulated environment before making them in real life.

---

## 👨‍💻 Built With

Created as a fintech project exploring financial simulations, digital twins, deterministic financial modelling, and AI-assisted decision support.

**MoneyTwin — Your Financial Life. Simulated.**

---

<sub>MoneyTwin is an educational financial simulation tool, not a licensed financial advisory service. Its projections are estimates based on user-provided information and assumptions.</sub>
