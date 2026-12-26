import type { ScenarioPresetKey } from "../future/types";
import type { ProfileSnapshot, SimulationInput } from "../simulation/types";
import type { StressInput, StressSnapshot } from "../stress/types";

export type CopilotToolName =
  | "get_financial_profile"
  | "get_financial_summary"
  | "simulate_purchase"
  | "simulate_income_change"
  | "simulate_expense_change"
  | "calculate_loan_emi"
  | "generate_future_projection"
  | "run_stress_test"
  | "compare_scenarios"
  | "get_goal_progress";

export interface CopilotMetric {
  label: string;
  value: string;
  tone?: "neutral" | "positive" | "negative" | "warning";
}

export interface CopilotChartPoint {
  label: string;
  primary: number;
  secondary?: number;
}

export interface CopilotActionProposal {
  id: string;
  label: string;
  kind: "save-simulation" | "save-stress" | "navigate";
  targetPage?: string;
  simulationToSave?: {
    name: string;
    input: SimulationInput;
    snapshot: ProfileSnapshot;
  };
  stressToSave?: {
    name: string;
    input: StressInput;
    snapshot: StressSnapshot;
  };
}

export interface CopilotStructuredBlock {
  type: "summary" | "simulation" | "projection" | "stress" | "comparison";
  title: string;
  dataTag: "Actual Profile Data" | "Calculated Result" | "Hypothetical Scenario";
  metrics: CopilotMetric[];
  rows?: {
    label: string;
    col1: string;
    col2: string;
    col3?: string;
  }[];
  rowHeaders?: [string, string, string, string?];
  chart?: {
    primaryName: string;
    secondaryName?: string;
    points: CopilotChartPoint[];
  };
  assumptions?: string[];
}

export interface CopilotConversationContext {
  lastPurchaseAmount?: number;
  lastPurchaseName?: string;
  lastSimulationInput?: SimulationInput;
  lastScenarioPreset?: ScenarioPresetKey;
}

export interface CopilotMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  createdAt: string;
  isSample?: boolean;
  toolsUsed?: CopilotToolName[];
  blocks?: CopilotStructuredBlock[];
  actions?: CopilotActionProposal[];
  followUpSuggestions?: string[];
}

export interface CopilotThread {
  id: string;
  title: string;
  createdAt: string;
  updatedAt: string;
  useSampleDemo: boolean;
  context: CopilotConversationContext;
  messages: CopilotMessage[];
}
