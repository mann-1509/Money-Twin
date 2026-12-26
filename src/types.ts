export type Kind = "income" | "expenses" | "assets" | "liabilities" | "goals";

export type GoalPriority = "Low" | "Medium" | "High";

export interface GoalContribution {
  id: string;
  date: string;
  amount: number;
  note?: string;
}

export interface Entry {
  id: string;
  name: string;
  category: string;
  amount: number;
  frequency?: string;
  emi?: number;
  contribution?: number;
  saved?: number;
  date?: string;
  priority?: GoalPriority;
  paused?: boolean;
  completed?: boolean;
  description?: string;
  contributions?: GoalContribution[];
}

export type Profile = Record<Kind, Entry[]>;
